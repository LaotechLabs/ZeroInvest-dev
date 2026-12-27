import fs from 'node:fs';
import path from 'node:path';
import { NextRequest } from 'next/server';
import { beforeEach, describe, expect, it } from 'vitest';
import { OfferingSchema } from '@/contracts/domain';
import { EXAMPLE_LIFE_GOALS, EXAMPLE_USER_PROFILE } from '@/contracts/mocks';
import {
  applyNavUpdatesToOfferings,
  parseAmfiNavAllText,
} from '../../../scripts/ingest/sync-mf-nav';
import {
  encodeSessionCookie,
  resetServerStore,
  SESSION_COOKIE_NAME,
} from '@/server/repository';
import { GET as getOfferings } from '@/app/api/offerings/route';
import { POST as postSession } from '@/app/api/auth/session/route';
import { POST as computePlan } from '@/app/api/plans/compute/route';
import { GET as getReport } from '@/app/api/reports/[reportKey]/route';
import { PUT as putShare } from '@/app/api/reports/[reportKey]/share/route';
import { GET as getReportPdf } from '@/app/api/reports/[reportKey]/pdf/route';
import {
  DELETE as deleteAdminRep,
  POST as postAdminRep,
} from '@/app/api/admin/representatives/route';

function makeAuthCookie(email: string, isAdmin = false): string {
  const session = {
    id: `user-${email.toLowerCase().replace(/[^a-z0-9]/g, '-')}`,
    email: email.toLowerCase(),
    name: email.split('@')[0],
    isAdmin,
  };
  return `${SESSION_COOKIE_NAME}=${encodeSessionCookie(session)}`;
}

describe('Module M2: Ingestion, MF NAV Sync, APIs & PDF Export', () => {
  beforeEach(() => {
    resetServerStore();
  });

  it('validates generated verified-offerings.json schema and Northern Arc social-impact tagging', () => {
    const catalogPath = path.resolve(process.cwd(), 'src/data/verified-offerings.json');
    expect(fs.existsSync(catalogPath)).toBe(true);
    const offerings = JSON.parse(fs.readFileSync(catalogPath, 'utf8')) as unknown[];
    expect(offerings.length).toBeGreaterThanOrEqual(30);

    for (const item of offerings) {
      const parsed = OfferingSchema.safeParse(item);
      expect(parsed.success).toBe(true);
    }

    const northernArc = offerings.filter((o: any) => o.partner === 'Northern Arc');
    expect(northernArc.length).toBeGreaterThanOrEqual(3);
    expect(northernArc.every((o: any) => o.isSocialImpact === true)).toBe(true);
  });

  it('parses AMFI NAVAll.txt and updates only partner-approved Centricity/NJ Mutual Funds', () => {
    const sampleNavText = [
      'Scheme Code;ISIN Div Payout/ ISIN Growth;ISIN Div Reinvestment;Scheme Name;Net Asset Value;Date',
      '119091;INF179K01YM1;-;HDFC Liquid Fund - Growth;5123.4567;26-Dec-2026',
      '999999;INF000X00001;-;Unrelated External Fund;10.00;26-Dec-2026',
    ].join('\n');

    const navMap = parseAmfiNavAllText(sampleNavText, new Set(['119091']));
    expect(navMap.size).toBe(1);
    expect(navMap.get('119091')?.nav).toBe(5123.4567);
    expect(navMap.get('119091')?.asOfDate).toBe('2026-12-26');

    const catalogPath = path.resolve(process.cwd(), 'src/data/verified-offerings.json');
    const offerings = JSON.parse(fs.readFileSync(catalogPath, 'utf8'));
    const updated = applyNavUpdatesToOfferings(offerings, navMap);
    expect(updated.updatedCount).toBeGreaterThanOrEqual(1);
    const hdfcLiquid = updated.offerings.find((o) => o.amfiSchemeCode === '119091');
    expect(hdfcLiquid?.latestNav).toBe(5123.4567);
    expect(hdfcLiquid?.asOfDate).toBe('2026-12-26');
  });

  it('enforces offerings filtering, guest preference merge, report sharing permissions, and PDF bytes', async () => {
    // 1. Offerings filter
    const offRes = await getOfferings(
      new NextRequest('http://localhost/api/offerings?socialImpactOnly=true')
    );
    expect(offRes.status).toBe(200);
    const offJson = await offRes.json();
    expect(offJson.offerings.length).toBeGreaterThanOrEqual(3);
    expect(offJson.offerings.every((o: any) => o.isSocialImpact)).toBe(true);

    // 2. Sign in & merge guest preferences
    const loginRes = await postSession(
      new NextRequest('http://localhost/api/auth/session', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          provider: 'email',
          email: 'owner@example.com',
          guestPreferences: {
            preferredOfferingIds: ['abans-mld-series-175'],
            preferredInstrumentTypes: [],
            preferredPartners: ['Northern Arc'],
          },
        }),
      })
    );
    expect(loginRes.status).toBe(200);
    const loginJson = await loginRes.json();
    expect(loginJson.preferences.preferredOfferingIds).toContain('abans-mld-series-175');

    // 3. Compute plan
    const ownerCookie = makeAuthCookie('owner@example.com');
    const compRes = await computePlan(
      new NextRequest('http://localhost/api/plans/compute', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          cookie: ownerCookie,
        },
        body: JSON.stringify({
          profile: EXAMPLE_USER_PROFILE,
          goals: EXAMPLE_LIFE_GOALS,
          useAi: false,
        }),
      })
    );
    expect(compRes.status).toBe(200);
    const compJson = await compRes.json();
    const slug = compJson.share.shareSlug;
    expect(compJson.share.accessMode).toBe('PRIVATE');

    // 4. PRIVATE blocks guest (403)
    const privateGuest = await getReport(
      new NextRequest(`http://localhost/api/reports/${slug}`),
      { params: Promise.resolve({ reportKey: slug }) }
    );
    expect(privateGuest.status).toBe(403);

    // 5. Switch to RESTRICTED -> 401 when signed out, 403 wrong email, 200 invited email
    await putShare(
      new NextRequest(`http://localhost/api/reports/${compJson.plan.id}/share`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', cookie: ownerCookie },
        body: JSON.stringify({
          accessMode: 'RESTRICTED',
          allowedEmails: ['advisor@example.com'],
        }),
      }),
      { params: Promise.resolve({ reportKey: compJson.plan.id }) }
    );

    const unauthRes = await getReport(
      new NextRequest(`http://localhost/api/reports/${slug}`),
      { params: Promise.resolve({ reportKey: slug }) }
    );
    expect(unauthRes.status).toBe(401);

    const wrongUserRes = await getReport(
      new NextRequest(`http://localhost/api/reports/${slug}`, {
        headers: { cookie: makeAuthCookie('stranger@example.com') },
      }),
      { params: Promise.resolve({ reportKey: slug }) }
    );
    expect(wrongUserRes.status).toBe(403);

    const invitedRes = await getReport(
      new NextRequest(`http://localhost/api/reports/${slug}`, {
        headers: { cookie: makeAuthCookie('advisor@example.com') },
      }),
      { params: Promise.resolve({ reportKey: slug }) }
    );
    expect(invitedRes.status).toBe(200);

    // 6. PDF endpoint streams valid %PDF- bytes
    const pdfRes = await getReportPdf(
      new NextRequest(`http://localhost/api/reports/${compJson.plan.id}/pdf`, {
        headers: { cookie: ownerCookie },
      }),
      { params: Promise.resolve({ reportKey: compJson.plan.id }) }
    );
    expect(pdfRes.status).toBe(200);
    expect(pdfRes.headers.get('content-type')).toBe('application/pdf');
    const bytes = new Uint8Array(await pdfRes.arrayBuffer());
    const header = Buffer.from(bytes.slice(0, 5)).toString('ascii');
    expect(header).toBe('%PDF-');
  });

  it('enforces Admin 403 and 409 default representative deletion guard', async () => {
    const nonAdminRes = await postAdminRep(
      new NextRequest('http://localhost/api/admin/representatives', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          cookie: makeAuthCookie('user@example.com', false),
        },
        body: JSON.stringify({
          name: 'Test Rep',
          email: 'rep@zeroinvest.in',
          calIdUrl: 'https://cal.id/test/call',
        }),
      })
    );
    expect(nonAdminRes.status).toBe(403);

    const delDefaultRes = await deleteAdminRep(
      new NextRequest('http://localhost/api/admin/representatives?id=rep-divyam-shah', {
        method: 'DELETE',
        headers: { cookie: makeAuthCookie('divyam096@gmail.com', true) },
      })
    );
    expect(delDefaultRes.status).toBe(409);
  });
});
