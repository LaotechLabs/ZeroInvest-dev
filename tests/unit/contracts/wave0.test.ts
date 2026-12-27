import { describe, expect, it } from 'vitest';
import {
  MANDATORY_RISK_DISCLAIMER,
  OfferingSchema,
  RepresentativeSchema,
} from '@/contracts/domain';
import {
  EXAMPLE_LIFE_GOALS,
  EXAMPLE_USER_PROFILE,
  resetMockPlatformClient,
  SEED_OFFERINGS,
  SEED_REPRESENTATIVES,
} from '@/contracts/mocks';
import { formatInrCompact, formatSignedPct } from '@/components/ui/format';

describe('Wave 0 Contracts & Foundation', () => {
  it('validates all seeded pitch-deck, Northern Arc, and Centricity/NJ MF offerings against Contract C1', () => {
    expect(SEED_OFFERINGS.length).toBeGreaterThanOrEqual(30);

    for (const offering of SEED_OFFERINGS) {
      const parsed = OfferingSchema.safeParse(offering);
      expect(parsed.success, `Failed schema for ${offering.id}`).toBe(true);
    }

    // Northern Arc offerings must be tagged isSocialImpact = true
    const northernArc = SEED_OFFERINGS.filter((o) => o.partner === 'Northern Arc');
    expect(northernArc.length).toBeGreaterThanOrEqual(3);
    expect(northernArc.every((o) => o.isSocialImpact)).toBe(true);

    // Sub-1-Lakh Mutual Funds exist across all 3 tiers
    for (const tier of [1, 2, 3] as const) {
      const lowTicketMfs = SEED_OFFERINGS.filter(
        (o) => o.tier === tier && o.instrumentType === 'MUTUAL_FUND' && o.minTicket < 100000
      );
      expect(lowTicketMfs.length).toBeGreaterThan(0);
    }
  });

  it('seeds default Cal.id representative and enforces mandatory disclaimer', () => {
    for (const rep of SEED_REPRESENTATIVES) {
      expect(RepresentativeSchema.safeParse(rep).success).toBe(true);
    }
    const defaultRep = SEED_REPRESENTATIVES.find((r) => r.isDefault);
    expect(defaultRep?.calIdUrl).toBe('https://cal.id/divyam/discovery-call');
    expect(MANDATORY_RISK_DISCLAIMER).toContain('Investing involves risk.');
  });

  it('formats INR figures and signed percentages per zeroinvest-brand v2.0', () => {
    expect(formatInrCompact(100000)).toBe('₹1 L');
    expect(formatInrCompact(12500000)).toBe('₹1.25 Cr');
    expect(formatInrCompact(5000, 'INR')).toBe('₹5,000');
    expect(formatInrCompact(150000, 'USD')).toBe('USD 150k');
    expect(formatSignedPct(0.125)).toBe('+12.5%');
    expect(formatSignedPct(-0.3)).toBe('−30.0%');
  });

  it('enforces Docs-style PRIVATE / RESTRICTED / PUBLIC report permissions in mock client', async () => {
    const client = resetMockPlatformClient();
    await client.signInWithEmail('owner@example.com', 'Owner');
    const computed = await client.computePlan({
      profile: EXAMPLE_USER_PROFILE,
      goals: EXAMPLE_LIFE_GOALS,
      useAi: false,
    });

    expect(computed.share?.accessMode).toBe('PRIVATE');
    const slug = computed.share!.shareSlug;

    // Owner can read
    const ownerView = await client.getReportBySlug(slug);
    expect(ownerView.isOwner).toBe(true);

    // Sign out -> PRIVATE blocks guest
    await client.signOut();
    await expect(client.getReportBySlug(slug)).rejects.toMatchObject({ code: 'FORBIDDEN' });

    // Owner switches to RESTRICTED for advisor@example.com
    await client.signInWithEmail('owner@example.com');
    await client.updateReportShare(computed.plan.id, {
      accessMode: 'RESTRICTED',
      allowedEmails: ['advisor@example.com'],
    });

    // Unauthorized email gets 403
    await client.signInWithEmail('stranger@example.com');
    await expect(client.getReportBySlug(slug)).rejects.toMatchObject({ code: 'FORBIDDEN' });

    // Authorized email succeeds
    await client.signInWithEmail('advisor@example.com');
    const restrictedView = await client.getReportBySlug(slug);
    expect(restrictedView.isOwner).toBe(false);
    expect(restrictedView.plan.id).toBe(computed.plan.id);
  });
});
