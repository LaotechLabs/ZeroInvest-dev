import fs from 'node:fs';
import path from 'node:path';
import { Offering, OfferingSchema } from '../../src/contracts/domain';
import { DEFAULT_OUTPUT_JSON_PATH, upsertOfferingsToSupabase } from './ingest-partners';

export const AMFI_NAV_ALL_URL = 'https://www.amfiindia.com/spages/NAVAll.txt';
export const MFAPI_BASE_URL = 'https://api.mfapi.in/mf';

export interface ParsedAmfiNavEntry {
  schemeCode: string;
  isinDivPayoutOrGrowth?: string;
  isinDivReinvestment?: string;
  schemeName: string;
  nav: number;
  asOfDate: string; // ISO YYYY-MM-DD
}

const AMFI_MONTH_MAP: Record<string, string> = {
  jan: '01',
  feb: '02',
  mar: '03',
  apr: '04',
  may: '05',
  jun: '06',
  jul: '07',
  aug: '08',
  sep: '09',
  oct: '10',
  nov: '11',
  dec: '12',
};

export function parseAmfiDateToIso(rawDate: string): string | null {
  const trimmed = rawDate.trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
    return trimmed;
  }
  // AMFI format: "18-Dec-2026" or "05-Jan-2026"
  const mAlpha = trimmed.match(/^(\d{1,2})-([A-Za-z]{3})-(\d{4})$/);
  if (mAlpha) {
    const day = mAlpha[1].padStart(2, '0');
    const month = AMFI_MONTH_MAP[mAlpha[2].toLowerCase()];
    if (month) {
      return `${mAlpha[3]}-${month}-${day}`;
    }
  }
  // MFAPI format: "18-12-2026" (DD-MM-YYYY)
  const mNum = trimmed.match(/^(\d{1,2})-(\d{1,2})-(\d{4})$/);
  if (mNum) {
    const day = mNum[1].padStart(2, '0');
    const month = mNum[2].padStart(2, '0');
    return `${mNum[3]}-${month}-${day}`;
  }
  return null;
}

/**
 * Pure parser for AMFI's semicolon-delimited NAVAll.txt feed.
 * Format: Scheme Code;ISIN Div Payout/ ISIN Growth;ISIN Div Reinvestment;Scheme Name;Net Asset Value;Date
 */
export function parseAmfiNavAllText(
  rawText: string,
  allowedSchemeCodes?: Set<string>
): Map<string, ParsedAmfiNavEntry> {
  const navMap = new Map<string, ParsedAmfiNavEntry>();
  if (!rawText) return navMap;

  const lines = rawText.split(/\r?\n/);
  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line || !line.includes(';')) continue;
    const parts = line.split(';');
    if (parts.length < 6) continue;

    const schemeCode = parts[0].trim();
    if (!/^\d+$/.test(schemeCode)) continue;
    if (allowedSchemeCodes && !allowedSchemeCodes.has(schemeCode)) continue;

    const navNum = Number(parts[4].trim());
    if (!Number.isFinite(navNum) || navNum <= 0) continue;

    const isoDate = parseAmfiDateToIso(parts[5]);
    if (!isoDate) continue;

    navMap.set(schemeCode, {
      schemeCode,
      isinDivPayoutOrGrowth: parts[1].trim() || undefined,
      isinDivReinvestment: parts[2].trim() || undefined,
      schemeName: parts[3].trim(),
      nav: Number(navNum.toFixed(4)),
      asOfDate: isoDate,
    });
  }

  return navMap;
}

export function isPartnerApprovedMutualFund(offering: Offering): boolean {
  return (
    offering.instrumentType === 'MUTUAL_FUND' &&
    (offering.mfDistributionChannel === 'CENTRICITY' ||
      offering.mfDistributionChannel === 'NJ' ||
      offering.mfDistributionChannel === 'BOTH') &&
    Boolean(offering.amfiSchemeCode)
  );
}

/**
 * Pure updater applying parsed AMFI / MFAPI NAV entries strictly to Centricity & NJ
 * MUTUAL_FUND entries while leaving all non-partner or non-MF records untouched.
 */
export function applyNavUpdatesToOfferings(
  offerings: Offering[],
  navBySchemeCode: Map<string, ParsedAmfiNavEntry>
): { offerings: Offering[]; updatedCount: number; updatedIds: string[] } {
  let updatedCount = 0;
  const updatedIds: string[] = [];

  const nextOfferings = offerings.map((offering) => {
    if (!isPartnerApprovedMutualFund(offering) || !offering.amfiSchemeCode) {
      return offering;
    }
    const navEntry = navBySchemeCode.get(offering.amfiSchemeCode);
    if (!navEntry) {
      return offering;
    }

    const next: Offering = OfferingSchema.parse({
      ...offering,
      latestNav: navEntry.nav,
      asOfDate: navEntry.asOfDate,
    });
    updatedCount += 1;
    updatedIds.push(offering.id);
    return next;
  });

  return {
    offerings: nextOfferings,
    updatedCount,
    updatedIds,
  };
}

async function fetchWithTimeout(
  url: string,
  timeoutMs: number,
  fetchImpl: typeof fetch = fetch
): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetchImpl(url, { signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

export async function fetchMfApiBackfillEntry(
  schemeCode: string,
  options?: { timeoutMs?: number; fetchImpl?: typeof fetch }
): Promise<ParsedAmfiNavEntry | null> {
  const timeoutMs = options?.timeoutMs ?? 6000;
  const fetchImpl = options?.fetchImpl ?? fetch;
  try {
    const res = await fetchWithTimeout(`${MFAPI_BASE_URL}/${encodeURIComponent(schemeCode)}`, timeoutMs, fetchImpl);
    if (!res.ok) return null;
    const payload = (await res.json()) as {
      meta?: { scheme_name?: string; scheme_code?: number | string };
      data?: Array<{ date?: string; nav?: string }>;
    };
    const latest = payload.data?.[0];
    if (!latest?.nav || !latest?.date) return null;
    const navNum = Number(latest.nav);
    const isoDate = parseAmfiDateToIso(latest.date);
    if (!Number.isFinite(navNum) || navNum <= 0 || !isoDate) return null;
    return {
      schemeCode,
      schemeName: payload.meta?.scheme_name ?? `AMFI ${schemeCode}`,
      nav: Number(navNum.toFixed(4)),
      asOfDate: isoDate,
    };
  } catch {
    return null;
  }
}

export async function syncMutualFundNavs(options?: {
  catalogPath?: string;
  timeoutMs?: number;
  fetchImpl?: typeof fetch;
}): Promise<{
  updatedCount: number;
  updatedIds: string[];
  preservedCachedOnNetworkFallback: boolean;
  upsertedToSupabase: boolean;
}> {
  const catalogPath = options?.catalogPath ?? DEFAULT_OUTPUT_JSON_PATH;
  const timeoutMs = options?.timeoutMs ?? 8000;
  const fetchImpl = options?.fetchImpl ?? fetch;

  if (!fs.existsSync(catalogPath)) {
    throw new Error(`Verified offerings catalog not found at ${catalogPath}. Run pnpm ingest:partners first.`);
  }

  const rawOfferings = JSON.parse(fs.readFileSync(catalogPath, 'utf8')) as Offering[];
  const offerings = rawOfferings.map((o) => OfferingSchema.parse(o));

  const targetSchemeCodes = new Set<string>();
  for (const offering of offerings) {
    if (isPartnerApprovedMutualFund(offering) && offering.amfiSchemeCode) {
      targetSchemeCodes.add(offering.amfiSchemeCode);
    }
  }

  if (targetSchemeCodes.size === 0) {
    return {
      updatedCount: 0,
      updatedIds: [],
      preservedCachedOnNetworkFallback: false,
      upsertedToSupabase: false,
    };
  }

  let navMap = new Map<string, ParsedAmfiNavEntry>();
  let preservedCachedOnNetworkFallback = false;

  // Primary source: AMFI NAVAll.txt
  try {
    const res = await fetchWithTimeout(AMFI_NAV_ALL_URL, timeoutMs, fetchImpl);
    if (res.ok) {
      const text = await res.text();
      navMap = parseAmfiNavAllText(text, targetSchemeCodes);
    } else {
      preservedCachedOnNetworkFallback = true;
    }
  } catch {
    preservedCachedOnNetworkFallback = true;
  }

  // Secondary backfill: MFAPI per missing Centricity / NJ scheme code
  for (const code of targetSchemeCodes) {
    if (navMap.has(code)) continue;
    const backfilled = await fetchMfApiBackfillEntry(code, {
      timeoutMs: Math.min(timeoutMs, 5000),
      fetchImpl,
    });
    if (backfilled) {
      navMap.set(code, backfilled);
    }
  }

  if (navMap.size === 0) {
    return {
      updatedCount: 0,
      updatedIds: [],
      preservedCachedOnNetworkFallback: true,
      upsertedToSupabase: false,
    };
  }

  const applied = applyNavUpdatesToOfferings(offerings, navMap);
  if (applied.updatedCount > 0) {
    fs.writeFileSync(catalogPath, `${JSON.stringify(applied.offerings, null, 2)}\n`, 'utf8');
  }

  const upsertedToSupabase =
    applied.updatedCount > 0 ? await upsertOfferingsToSupabase(applied.offerings) : false;

  return {
    updatedCount: applied.updatedCount,
    updatedIds: applied.updatedIds,
    preservedCachedOnNetworkFallback,
    upsertedToSupabase,
  };
}

const isCliEntry =
  typeof process !== 'undefined' &&
  Array.isArray(process.argv) &&
  process.argv[1] &&
  path.basename(process.argv[1]).startsWith('sync-mf-nav');

if (isCliEntry) {
  syncMutualFundNavs()
    .then((res) => {
      console.log(
        `[ZeroInvest MF Sync] Updated ${res.updatedCount} Centricity/NJ Mutual Fund NAVs ` +
          `(networkFallback=${res.preservedCachedOnNetworkFallback}, supabase=${res.upsertedToSupabase})`
      );
    })
    .catch((err) => {
      console.error('[ZeroInvest MF Sync] Failed:', err);
      process.exit(1);
    });
}
