import { describe, expect, it, vi } from 'vitest';
import { Offering, UserFinanceProfile, LifeGoal } from '@/contracts/domain';
import { SEED_OFFERINGS } from '@/contracts/mocks';
import {
  calculateFloor,
  calculateFutureNeed,
  calculateRequiredReturn,
  calculateSurplus,
  computeDeterministicPlan,
  enhancePlanWithOpenRouter,
  isLockinMismatch,
} from '@/engine';

describe('Module M1: ZeroInvest Financial & AI Engine', () => {
  it('computes core ZeroInvest Philosophy formulas accurately', () => {
    // Meera's college example: ₹20L today, 6% inflation, 8 years -> ~₹31.88L
    const futureNeed = calculateFutureNeed(2_000_000, 0.06, 8);
    expect(futureNeed).toBeGreaterThan(3_180_000);
    expect(futureNeed).toBeLessThan(3_195_000);

    // Required return from ₹10L to ₹31.88L over 8 years -> ~15.6%
    const reqRet = calculateRequiredReturn(futureNeed, 1_000_000, 8);
    expect(reqRet).toBeCloseTo(0.156, 2);

    // Honest surplus example: principal 100 at 6% for 2 years -> floor 112.4, value 121 -> surplus 8.6
    expect(calculateFloor(100, 0.06, 2)).toBe(112);
    expect(calculateSurplus(121, 112)).toBe(9);
    expect(calculateSurplus(105, 112)).toBe(0);

    // Lock-in mismatch check
    expect(isLockinMismatch(24, 1)).toBe(true);
    expect(isLockinMismatch(18, 2)).toBe(false);
    expect(isLockinMismatch(0, 1)).toBe(false);
  });

  it('supports sub-₹1 Lakh portfolios using Centricity & NJ Mutual Funds across Tiers 1–3', () => {
    const profile: UserFinanceProfile = {
      investableCapitalInr: 45_000,
      existingSafeReservesInr: 100_000,
      basicNeedsSecured: true,
      monthlyInvestableInr: 5_000,
      riskComfort: 'BALANCED',
      isNri: false,
      isAccredited: false,
      allowTier3Acceleration: true,
      tier3AccelerationCapPct: 0.35,
    };

    const goals: LifeGoal[] = [
      {
        id: 'g1',
        title: 'Short Buffer',
        category: 'EDUCATION',
        bucket: 'BUCKET_A_MILESTONE',
        costTodayInr: 15_000,
        targetYear: 2028,
      },
      {
        id: 'g2',
        title: 'Weekend Trip',
        category: 'TRAVEL',
        bucket: 'BUCKET_B_LIFESTYLE',
        costTodayInr: 15_000,
        targetYear: 2030,
      },
      {
        id: 'g3',
        title: 'Starter Wealth Seed',
        category: 'WEALTH',
        bucket: 'BUCKET_C_WEALTH',
        costTodayInr: 15_000,
        targetYear: 2036,
      },
    ];

    const plan = computeDeterministicPlan(profile, goals, SEED_OFFERINGS, undefined, 0.06, {
      referenceYear: 2026,
    });

    const totalAllocated = plan.tiers.reduce((s, t) => s + t.allocatedInr, 0);
    expect(totalAllocated).toBe(45_000);

    const allPicked = plan.tiers.flatMap((t) =>
      t.instruments.map((inst) => SEED_OFFERINGS.find((o) => o.id === inst.offeringId)!)
    );
    expect(allPicked.length).toBeGreaterThan(0);
    expect(allPicked.every((o) => o.minTicket <= 45_000)).toBe(true);
    expect(allPicked.some((o) => o.instrumentType === 'MUTUAL_FUND')).toBe(true);
  });

  it('ring-fences Basic Needs in Tier 1 when basicNeedsSecured is false', () => {
    const profile: UserFinanceProfile = {
      investableCapitalInr: 1_000_000,
      existingSafeReservesInr: 0,
      basicNeedsSecured: false,
      monthlyInvestableInr: 25_000,
      riskComfort: 'GROWTH',
      isNri: false,
      isAccredited: false,
      allowTier3Acceleration: false,
    };

    const goals: LifeGoal[] = [
      {
        id: 'g-edu',
        title: 'Child College',
        category: 'EDUCATION',
        bucket: 'BUCKET_A_MILESTONE',
        costTodayInr: 2_000_000,
        targetYear: 2034,
      },
    ];

    const plan = computeDeterministicPlan(profile, goals, SEED_OFFERINGS, undefined, 0.06, {
      referenceYear: 2026,
    });

    expect(plan.basicNeedsReserveInr).toBeGreaterThanOrEqual(250_000);
    const tier1 = plan.tiers.find((t) => t.tier === 1)!;
    const tier3 = plan.tiers.find((t) => t.tier === 3)!;
    expect(tier1.allocatedInr).toBeGreaterThanOrEqual(plan.basicNeedsReserveInr);
    expect(tier1.instruments[0].badges).toContain('BASIC_NEEDS_RESERVE');
    // Without allowTier3Acceleration & unsecured basics, Tier 3 remains 0
    expect(tier3.allocatedInr).toBe(0);
  });

  it('applies conscious Tier 3 acceleration gate and computes -30% Year-1 stress preview', () => {
    const profile: UserFinanceProfile = {
      investableCapitalInr: 1_000_000,
      existingSafeReservesInr: 500_000,
      basicNeedsSecured: true,
      monthlyInvestableInr: 20_000,
      riskComfort: 'BALANCED',
      isNri: false,
      isAccredited: false,
      allowTier3Acceleration: true,
      tier3AccelerationCapPct: 0.4,
    };

    const goals: LifeGoal[] = [
      {
        id: 'g-college',
        title: "Daughter's Higher Education",
        category: 'EDUCATION',
        bucket: 'BUCKET_A_MILESTONE',
        costTodayInr: 2_000_000,
        targetYear: 2034, // 8 years >= 5 year gate
      },
    ];

    const plan = computeDeterministicPlan(profile, goals, SEED_OFFERINGS, undefined, 0.06, {
      referenceYear: 2026,
    });

    expect(plan.goalBreakdowns?.[0].usedTier3Acceleration).toBe(true);
    expect(plan.tier3StressPreview).toBeDefined();
    expect(plan.tier3StressPreview?.drawdownPct).toBe(-0.3);
    const tier3Alloc = plan.tiers.find((t) => t.tier === 3)!.allocatedInr;
    expect(tier3Alloc).toBeGreaterThan(0);
    expect(tier3Alloc).toBeLessThanOrEqual(400_000);
    expect(plan.roadmapEvents.some((e) => e.type === 'RECOVER_SEED')).toBe(true);
  });

  it('prefers Principal-Protected MLDs for >= ₹1L Tier 1 slots and applies Social Impact ±0.5% tie-breaker', () => {
    // 1. Verify PP-MLD preference in Tier 1 with ₹5L (target ₹4.9L today -> ~3.8% req return <= 8% stays in Tier 1)
    const mldPlan = computeDeterministicPlan(
      {
        investableCapitalInr: 500_000,
        existingSafeReservesInr: 500_000,
        basicNeedsSecured: true,
        monthlyInvestableInr: 10_000,
        riskComfort: 'CONSERVATIVE',
        isNri: false,
        isAccredited: false,
        allowTier3Acceleration: false,
      },
      [
        {
          id: 'g1',
          title: 'Safe Corpus',
          category: 'HOME',
          bucket: 'BUCKET_A_MILESTONE',
          costTodayInr: 490_000,
          targetYear: 2029,
        },
      ],
      SEED_OFFERINGS,
      undefined,
      0.06,
      { referenceYear: 2026 }
    );
    const t1 = mldPlan.tiers.find((t) => t.tier === 1)!;
    expect(t1.instruments.some((i) => i.badges.includes('PREFERRED_MLD'))).toBe(true);

    // 2. Verify ±0.5% Social Impact tie-breaker with two comparable debt offerings
    const socialCandidate: Offering = {
      ...SEED_OFFERINGS.find((o) => o.id === 'northern-arc-money-market-alpha-fund')!,
      id: 'social-debt-test',
      minTicket: 1_000_000,
      expectedReturnMin: 0.095,
      expectedReturnMax: 0.105, // midpoint 10.0%
      isSocialImpact: true,
      isMldPreferred: false,
    };
    const regularCandidate: Offering = {
      ...socialCandidate,
      id: 'regular-debt-test',
      partner: 'Other Debt Partner',
      expectedReturnMin: 0.099,
      expectedReturnMax: 0.109, // midpoint 10.4% (0.4% higher, within ±0.5%!)
      isSocialImpact: false,
      isMldPreferred: false,
    };

    const tiePlan = computeDeterministicPlan(
      {
        investableCapitalInr: 1_500_000,
        existingSafeReservesInr: 500_000,
        basicNeedsSecured: true,
        monthlyInvestableInr: 0,
        riskComfort: 'CONSERVATIVE',
        isNri: false,
        isAccredited: false,
        allowTier3Acceleration: false,
      },
      [
        {
          id: 'g-vault',
          title: 'Vault Reserve',
          category: 'BASIC_NEEDS',
          bucket: 'BASIC_NEEDS',
          costTodayInr: 1_500_000,
          targetYear: 2029,
        },
      ],
      [regularCandidate, socialCandidate],
      undefined,
      0.06,
      { referenceYear: 2026, socialImpactPriorityEnabled: true, socialImpactTieBreakerPct: 0.005 }
    );
    const chosen = tiePlan.tiers.find((t) => t.tier === 1)!.instruments;
    expect(chosen[0].offeringId).toBe('social-debt-test');
    expect(chosen[0].badges).toContain('SOCIAL_IMPACT_PRIORITY');
  });

  it('emits preferenceWarnings when preferred offerings violate minTicket or lock-in', () => {
    const plan = computeDeterministicPlan(
      {
        investableCapitalInr: 200_000,
        existingSafeReservesInr: 200_000,
        basicNeedsSecured: true,
        monthlyInvestableInr: 5_000,
        riskComfort: 'BALANCED',
        isNri: false,
        isAccredited: false,
        allowTier3Acceleration: false,
      },
      [
        {
          id: 'g-short',
          title: 'Short Goal',
          category: 'HOME',
          bucket: 'BUCKET_A_MILESTONE',
          costTodayInr: 195_000,
          targetYear: 2027, // 1 year = 12 months, req return <= 8% -> Tier 1
        },
      ],
      SEED_OFFERINGS,
      {
        preferredOfferingIds: ['northern-arc-money-market-alpha-fund', 'abans-mld-series-175'],
        preferredInstrumentTypes: [],
        preferredPartners: [],
      },
      0.06,
      { referenceYear: 2026 }
    );

    expect(plan.preferenceWarnings?.length).toBeGreaterThanOrEqual(2);
    expect(plan.preferenceWarnings?.some((w) => w.includes('minimum ticket'))).toBe(true);
    expect(plan.preferenceWarnings?.some((w) => w.includes('lock-in'))).toBe(true);
  });

  it('handles enhancePlanWithOpenRouter missing key, valid JSON success, and timeout fallback', async () => {
    const basePlan = computeDeterministicPlan(
      {
        investableCapitalInr: 500_000,
        existingSafeReservesInr: 500_000,
        basicNeedsSecured: true,
        monthlyInvestableInr: 10_000,
        riskComfort: 'BALANCED',
        isNri: false,
        isAccredited: false,
        allowTier3Acceleration: true,
      },
      [
        {
          id: 'g1',
          title: 'Milestone',
          category: 'EDUCATION',
          bucket: 'BUCKET_A_MILESTONE',
          costTodayInr: 600_000,
          targetYear: 2030,
        },
      ],
      SEED_OFFERINGS,
      undefined,
      0.06,
      { referenceYear: 2026 }
    );

    // 1. Missing/placeholder API key -> immediate Philosophy Heuristic fallback
    const noKeyRes = await enhancePlanWithOpenRouter(basePlan, SEED_OFFERINGS, undefined, {
      apiKey: 'sk-or-v1-your-openrouter-key',
    });
    expect(noKeyRes.aiFallbackUsed).toBe(true);
    expect(noKeyRes.plan.tiers.some((t) => t.instruments.some((i) => i.rationale.includes('[')))).toBe(true);

    // 1b. Dev mode -> NEVER calls OpenRouter fetch, applies ZeroInvest Philosophy Heuristic cleanly
    const neverCalledFetch = vi.fn();
    const devRes = await enhancePlanWithOpenRouter(basePlan, SEED_OFFERINGS, undefined, {
      devMode: true,
      apiKey: 'sk-or-v1-live-test-key',
      fetchImpl: neverCalledFetch as unknown as typeof fetch,
    });
    expect(neverCalledFetch).not.toHaveBeenCalled();
    expect(devRes.aiFallbackUsed).toBe(false);
    expect(devRes.fallbackReason).toContain('Philosophy Heuristic');
    const devTotal = devRes.plan.tiers.reduce((s, t) => s + t.allocatedInr, 0);
    expect(devTotal).toBe(500_000);

    // 1c. ZEROINVEST_MODE='prod' allows live OpenRouter fetch, while 'dev' blocks it
    const prevMode = process.env.ZEROINVEST_MODE;
    try {
      process.env.ZEROINVEST_MODE = 'dev';
      const envDevRes = await enhancePlanWithOpenRouter(basePlan, SEED_OFFERINGS, undefined, {
        apiKey: 'sk-or-v1-live-test-key',
        fetchImpl: neverCalledFetch as unknown as typeof fetch,
      });
      expect(neverCalledFetch).not.toHaveBeenCalled();
      expect(envDevRes.aiFallbackUsed).toBe(false);
    } finally {
      if (prevMode === undefined) delete process.env.ZEROINVEST_MODE;
      else process.env.ZEROINVEST_MODE = prevMode;
    }

    // 2. Valid mocked OpenRouter response
    const mockFetchOk = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        choices: [
          {
            message: {
              content: JSON.stringify({
                tiers: basePlan.tiers
                  .filter((t) => t.allocatedInr > 0)
                  .map((t) => ({
                    tier: t.tier,
                    instruments: t.instruments.map((i) => ({
                      offeringId: i.offeringId,
                      allocatedInr: i.allocatedInr,
                      rationale: 'Calmly selected by AI to beat inflation like an upgraded FD.',
                    })),
                  })),
              }),
            },
          },
        ],
      }),
    });

    const okRes = await enhancePlanWithOpenRouter(basePlan, SEED_OFFERINGS, undefined, {
      apiKey: 'sk-or-v1-live-test-key',
      fetchImpl: mockFetchOk as unknown as typeof fetch,
    });
    expect(okRes.aiFallbackUsed).toBe(false);
    const activeTier = okRes.plan.tiers.find((t) => t.allocatedInr > 0)!;
    expect(activeTier.instruments[0].selectionMode).toBe('AI_OPENROUTER');
    expect(activeTier.instruments[0].rationale).toContain('upgraded FD');

    // 3. Invalid JSON / network failure -> graceful fallback
    const mockFetchFail = vi.fn().mockRejectedValue(new Error('Network timeout'));
    const failRes = await enhancePlanWithOpenRouter(basePlan, SEED_OFFERINGS, undefined, {
      apiKey: 'sk-or-v1-live-test-key',
      fetchImpl: mockFetchFail as unknown as typeof fetch,
    });
    expect(failRes.aiFallbackUsed).toBe(true);
    expect(failRes.fallbackReason).toContain('Network timeout');
  });

  it('applies ZeroInvest Philosophy Heuristic (Habit #3 staggered liquidity & Habit #4 12% Tier 2 crisis seatbelt)', async () => {
    const plan = computeDeterministicPlan(
      {
        investableCapitalInr: 1_500_000,
        existingSafeReservesInr: 0,
        basicNeedsSecured: false,
        monthlyInvestableInr: 30_000,
        riskComfort: 'BALANCED',
        isNri: false,
        isAccredited: false,
        allowTier3Acceleration: false,
      },
      [
        {
          id: 'g-edu',
          title: 'College Fund',
          category: 'EDUCATION',
          bucket: 'BUCKET_A_MILESTONE',
          costTodayInr: 1_200_000,
          targetYear: 2031,
        },
        {
          id: 'g-travel',
          title: 'Family Trip',
          category: 'TRAVEL',
          bucket: 'BUCKET_B_LIFESTYLE',
          costTodayInr: 400_000,
          targetYear: 2030,
        },
      ],
      SEED_OFFERINGS,
      undefined,
      0.06,
      { referenceYear: 2026 }
    );

    const result = await enhancePlanWithOpenRouter(plan, SEED_OFFERINGS, undefined, {
      devMode: true,
    });

    const t1 = result.plan.tiers.find((t) => t.tier === 1)!;
    const t2 = result.plan.tiers.find((t) => t.tier === 2)!;

    // Tier 1 should preserve exact sum and include Philosophy coaching tags
    expect(t1.instruments.reduce((s, i) => s + i.allocatedInr, 0)).toBe(t1.allocatedInr);
    expect(t1.instruments.some((i) => i.rationale.includes('Rule #1'))).toBe(true);

    // Tier 2 should include 12% crisis seatbelt (COMMODITIES) when >= ₹1L
    if (t2.allocatedInr >= 100_000) {
      expect(t2.instruments.reduce((s, i) => s + i.allocatedInr, 0)).toBe(t2.allocatedInr);
      const t2Types = t2.instruments.map(
        (i) => SEED_OFFERINGS.find((o) => o.id === i.offeringId)?.instrumentType
      );
      expect(t2Types).toContain('COMMODITIES');
    }
  });

  it('excludes all MLDs (PP_MLD and SINGLE_STOCK_MLD) for NRIs irrespective of NRE/NRO status', () => {
    const plan = computeDeterministicPlan(
      {
        investableCapitalInr: 2_500_000,
        existingSafeReservesInr: 500_000,
        basicNeedsSecured: true,
        monthlyInvestableInr: 40_000,
        riskComfort: 'BALANCED',
        isNri: true,
        isAccredited: false,
        allowTier3Acceleration: true,
        tier3AccelerationCapPct: 0.25,
      },
      [
        {
          id: 'g-edu',
          title: 'University Fund',
          category: 'EDUCATION',
          bucket: 'BUCKET_A_MILESTONE',
          costTodayInr: 1_500_000,
          targetYear: 2030,
        },
      ],
      SEED_OFFERINGS,
      {
        preferredOfferingIds: ['abans-mld-series-175'],
        preferredInstrumentTypes: ['PP_MLD'],
        preferredPartners: [],
      },
      0.06,
      { referenceYear: 2026 }
    );

    const allSelectedTypes = plan.tiers
      .flatMap((t) => t.instruments)
      .map((i) => SEED_OFFERINGS.find((o) => o.id === i.offeringId)?.instrumentType);

    expect(allSelectedTypes).not.toContain('PP_MLD');
    expect(allSelectedTypes).not.toContain('SINGLE_STOCK_MLD');
    expect(plan.preferenceWarnings?.some((w) => w.includes('unavailable to NRIs'))).toBe(true);
  });

  it('factors MF live NAVs and prioritizes MLD entries during underlying stock/index dips', () => {
    const dipCatalog = SEED_OFFERINGS.map((o) => {
      if (o.id === 'abans-mld-series-173') {
        return {
          ...o,
          underlyingTicker: '^NSEI',
          underlyingLabel: 'Nifty 50',
          underlyingPrice: 23100,
          underlyingDrawdownPct: -6.4,
          isDipOpportunity: true,
        };
      }
      if (o.id === 'mf-hdfc-liquid-fund-centricity-nj') {
        return {
          ...o,
          latestNav: 5012.34,
          navDrawdownFromHighPct: -3.5,
          isDipOpportunity: true,
        };
      }
      return o;
    });

    const plan = computeDeterministicPlan(
      {
        investableCapitalInr: 500_000,
        existingSafeReservesInr: 200_000,
        basicNeedsSecured: true,
        monthlyInvestableInr: 20_000,
        riskComfort: 'BALANCED',
        isNri: false,
        isAccredited: false,
        allowTier3Acceleration: false,
      },
      [
        {
          id: 'g-short',
          title: 'Short-Term Cushion',
          category: 'TRAVEL',
          bucket: 'BUCKET_A_MILESTONE',
          costTodayInr: 450_000,
          targetYear: 2028,
        },
      ],
      dipCatalog,
      undefined,
      0.06,
      { referenceYear: 2026 }
    );

    const t1 = plan.tiers.find((t) => t.tier === 1)!;
    const pickedDipMld = t1.instruments.find((i) => i.offeringId === 'abans-mld-series-173');
    expect(pickedDipMld).toBeDefined();
    expect(pickedDipMld?.rationale).toContain('Dip Entry Signal');
  });
});
