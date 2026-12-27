import { z } from 'zod';
import {
  GoalBreakdown,
  LifeGoal,
  Offering,
  RationaleBadge,
  RoadmapEvent,
  SelectedInstrument,
  TIER_META,
  TierAllocation,
  TierId,
  Tier3StressPreview,
  UserFinanceProfile,
  UserPreferences,
  ZeroInvestPlan,
} from '@/contracts/domain';
import {
  ComputeDeterministicPlanFn,
  EngineComputeOptions,
  EnhancePlanWithOpenRouterFn,
  OpenRouterEnhanceOptions,
  OpenRouterEnhanceResult,
} from '@/contracts/engine';

/**
 * Pure ZeroInvest Financial Formulas (ZeroInvest_Philosophy.md Section 9)
 */

export function calculateFutureNeed(
  costTodayInr: number,
  inflationRate: number,
  yearsLeft: number
): number {
  if (!Number.isFinite(costTodayInr) || costTodayInr <= 0) return 0;
  const safeYears = Math.max(0, yearsLeft);
  const safeInflation = Math.max(0, inflationRate);
  return Math.round(costTodayInr * Math.pow(1 + safeInflation, safeYears));
}

export function calculateRequiredReturn(
  futureNeedInr: number,
  currentValueInr: number,
  yearsLeft: number
): number {
  if (
    !Number.isFinite(futureNeedInr) ||
    !Number.isFinite(currentValueInr) ||
    futureNeedInr <= 0 ||
    currentValueInr <= 0 ||
    yearsLeft <= 0
  ) {
    return 0;
  }
  return Math.pow(futureNeedInr / currentValueInr, 1 / yearsLeft) - 1;
}

export function calculateFloor(
  principalInr: number,
  inflationRate: number,
  yearsElapsed: number
): number {
  if (!Number.isFinite(principalInr) || principalInr <= 0) return 0;
  const safeYears = Math.max(0, yearsElapsed);
  const safeInflation = Math.max(0, inflationRate);
  return Math.round(principalInr * Math.pow(1 + safeInflation, safeYears));
}

export function calculateSurplus(valueAfterTaxInr: number, floorInr: number): number {
  if (!Number.isFinite(valueAfterTaxInr) || !Number.isFinite(floorInr)) return 0;
  return Math.max(0, Math.round(valueAfterTaxInr - floorInr));
}

export function isLockinMismatch(lockinMonths: number, yearsLeft: number): boolean {
  if (lockinMonths <= 0) return false;
  return lockinMonths > Math.max(0, yearsLeft) * 12;
}

// ============================================================================
// HELPERS FOR RANKING, TICKETS, AND EDUCATIONAL RATIONALES
// ============================================================================

function getEffectiveMinTicket(offering: Offering, profile: UserFinanceProfile): number {
  // Per ZeroInvest_Philosophy.md, accredited investors can enter SIFs at ₹1 Lakh
  if (offering.instrumentType === 'SIF' && profile.isAccredited && offering.currency === 'INR') {
    return Math.min(offering.minTicket, 100_000);
  }
  return offering.minTicket;
}

function getExpectedMidpoint(offering: Offering): number {
  if (offering.expectedReturnMax === null || offering.expectedReturnMax === undefined) {
    return offering.expectedReturnMin + 0.03;
  }
  return (offering.expectedReturnMin + offering.expectedReturnMax) / 2;
}

function isPreferredByUser(
  offering: Offering,
  preferences?: UserPreferences
): { exact: boolean; soft: boolean } {
  if (!preferences) return { exact: false, soft: false };
  const exact = preferences.preferredOfferingIds.includes(offering.id);
  const soft =
    preferences.preferredPartners.some(
      (p) => p.toLowerCase() === offering.partner.toLowerCase()
    ) || preferences.preferredInstrumentTypes.includes(offering.instrumentType);
  return { exact, soft };
}

function buildFriendlyRationale(
  offering: Offering,
  tier: TierId,
  badges: RationaleBadge[]
): string {
  const parts: string[] = [];

  if (badges.includes('BASIC_NEEDS_RESERVE')) {
    parts.push(
      'Ring-fenced first so everyday essentials (food, housing, schooling) stay calm and untouched.'
    );
  }

  if (badges.includes('USER_PREFERENCE')) {
    parts.push(`Matched straight from your saved Marketplace preference for ${offering.partner}.`);
  }

  if (badges.includes('PREFERRED_MLD')) {
    parts.push(
      'Think of this as an FD with a built-in safety floor plus market-linked upside — minimal intervention needed.'
    );
  } else if (badges.includes('SOCIAL_IMPACT_PRIORITY')) {
    parts.push(
      `Prioritized under ZeroInvest’s Social Impact rule — backing inclusive livelihoods through ${offering.partner} on comparable expected yields.`
    );
  } else if (offering.instrumentType === 'MUTUAL_FUND') {
    parts.push(
      `Accessible, liquid ${offering.mfDistributionChannel === 'BOTH' ? 'Centricity & NJ' : offering.mfDistributionChannel ?? 'partner'} Mutual Fund built so you can treat your money like an upgraded FD and start below ₹1 Lakh.`
    );
  } else if (offering.instrumentType === 'SIF') {
    parts.push(
      'Hedged long-short design aiming for FD-like smoothness paired with equity-style 12.5% LTCG tax efficiency.'
    );
  } else if (offering.instrumentType === 'REAL_ASSETS_INFRA') {
    parts.push(
      'Operational highways, power grids, and REITs/InvITs whose rents and tolls naturally pace inflation.'
    );
  } else if (offering.instrumentType === 'COMMODITIES') {
    parts.push('A non-correlated precious-metals seatbelt that historically shines in bumpy headlines.');
  } else if (offering.instrumentType === 'GLOBAL_USD') {
    parts.push('USD-denominated global/GIFT City lane built for smooth cross-border compounding.');
  } else if (offering.strategyThesis) {
    parts.push(offering.strategyThesis);
  } else {
    const meta = TIER_META[tier];
    parts.push(
      `Hand-picked for ${meta.shortTitle} to grow patiently while respecting your ticket size and timeline.`
    );
  }

  if (
    (offering.instrumentType === 'PP_MLD' || offering.instrumentType === 'SINGLE_STOCK_MLD') &&
    (offering.isDipOpportunity || (offering.underlyingDrawdownPct ?? 0) <= -3)
  ) {
    const label = offering.underlyingLabel ?? offering.underlyingTicker ?? 'underlying stock/index';
    const dd = offering.underlyingDrawdownPct?.toFixed(1) ?? '-3.0';
    parts.push(
      `Dip Entry Signal: Underlying ${label} is ${dd}% below its recent high — structured MLD participation captures rebound upside.`
    );
  } else if (
    (offering.instrumentType === 'MUTUAL_FUND' ||
      /etf/i.test(offering.name) ||
      /etf/i.test(offering.subCategory ?? '')) &&
    offering.latestNav !== undefined
  ) {
    const dipNote =
      offering.navDrawdownFromHighPct !== undefined && offering.navDrawdownFromHighPct <= -3
        ? ` (${offering.navDrawdownFromHighPct.toFixed(1)}% off recent high — attractive entry)`
        : '';
    const label = offering.instrumentType === 'MUTUAL_FUND' ? 'AMFI NAV' : 'ETF price/NAV';
    parts.push(`Tracked at live ${label} ₹${offering.latestNav.toFixed(2)}${dipNote}.`);
  }

  return parts.join(' ');
}

function compareCandidates(
  a: Offering,
  b: Offering,
  tier: TierId,
  tierBudget: number,
  preferences: UserPreferences | undefined,
  socialImpactEnabled: boolean,
  tieBreakerPct: number
): number {
  const prefA = isPreferredByUser(a, preferences);
  const prefB = isPreferredByUser(b, preferences);

  // 1. Exact offering preference wins first
  if (prefA.exact !== prefB.exact) return prefA.exact ? -1 : 1;
  // 2. Partner or instrument type preference next
  if (prefA.soft !== prefB.soft) return prefA.soft ? -1 : 1;

  // 3. Principal-Protected MLD preference for eligible >= ₹1 Lakh Tier 1 / Tier 2 slots
  if ((tier === 1 || tier === 2) && tierBudget >= 100_000) {
    if (a.isMldPreferred !== b.isMldPreferred) {
      return a.isMldPreferred ? -1 : 1;
    }
  }

  // 3b. Prioritize MLD underlying dip opportunities & attractive MF NAV pullbacks
  const aDip = Boolean(a.isDipOpportunity);
  const bDip = Boolean(b.isDipOpportunity);
  if (aDip !== bDip) {
    return aDip ? -1 : 1;
  }

  const midA = getExpectedMidpoint(a);
  const midB = getExpectedMidpoint(b);
  const diff = Math.abs(midA - midB);

  // 4. Social Impact Priority tie-breaker within ±tieBreakerPct (default ±0.5%)
  if (socialImpactEnabled && diff <= tieBreakerPct && a.isSocialImpact !== b.isSocialImpact) {
    return a.isSocialImpact ? -1 : 1;
  }

  // 5. Higher expected midpoint return
  if (diff > 0.0001) {
    return midB - midA;
  }

  // 6. If tied on return, prefer Social Impact when enabled, then lower minTicket
  if (socialImpactEnabled && a.isSocialImpact !== b.isSocialImpact) {
    return a.isSocialImpact ? -1 : 1;
  }

  return a.minTicket - b.minTicket;
}

function distributeAcrossInstruments(
  candidates: Offering[],
  tierBudget: number,
  profile: UserFinanceProfile
): Array<{ offering: Offering; allocatedInr: number }> {
  if (tierBudget <= 0 || candidates.length === 0) return [];

  // Choose up to 3 eligible instruments ensuring each meets its effective minTicket
  const chosen: Offering[] = [];
  for (const candidate of candidates) {
    const minReq = getEffectiveMinTicket(candidate, profile);
    if (minReq > tierBudget) continue;
    const tentativeCount = chosen.length + 1;
    const minSumIfAdded =
      chosen.reduce((acc, item) => acc + getEffectiveMinTicket(item, profile), 0) + minReq;
    if (tentativeCount <= 3 && minSumIfAdded <= tierBudget) {
      chosen.push(candidate);
    }
    if (chosen.length >= 3) break;
  }

  // Ensure at least the top eligible single offering is picked if multi-pick couldn't fit
  if (chosen.length === 0) {
    const single = candidates.find((c) => getEffectiveMinTicket(c, profile) <= tierBudget);
    return single ? [{ offering: single, allocatedInr: tierBudget }] : [];
  }

  // Start by granting each chosen instrument its effective minimum ticket
  const minimums = chosen.map((c) => getEffectiveMinTicket(c, profile));
  const totalMinimums = minimums.reduce((sum, v) => sum + v, 0);
  const leftover = Math.max(0, tierBudget - totalMinimums);

  // Distribute leftover proportionally favoring the first (highest-priority) instrument slightly
  const weights = chosen.map((_, idx) => (idx === 0 ? 1.4 : idx === 1 ? 1.0 : 0.8));
  const weightSum = weights.reduce((a, b) => a + b, 0);

  const allocations = chosen.map((offering, idx) => ({
    offering,
    allocatedInr: minimums[idx] + Math.round((leftover * weights[idx]) / weightSum),
  }));

  // Correct rounding drift so sum === tierBudget exactly
  const currentSum = allocations.reduce((sum, item) => sum + item.allocatedInr, 0);
  const drift = tierBudget - currentSum;
  if (drift !== 0 && allocations.length > 0) {
    allocations[0].allocatedInr += drift;
  }

  return allocations;
}

// ============================================================================
// CONTRACT C3: DETERMINISTIC PLAN COMPUTATION
// ============================================================================

export const computeDeterministicPlan: ComputeDeterministicPlanFn = (
  profile,
  goals,
  offerings,
  preferences,
  inflationRateArg,
  options
): ZeroInvestPlan => {
  const inflationRate = options?.inflationRate ?? inflationRateArg ?? 0.06;
  const socialImpactPriorityEnabled = options?.socialImpactPriorityEnabled ?? true;
  const socialImpactTieBreakerPct = options?.socialImpactTieBreakerPct ?? 0.005;
  const referenceYear = options?.referenceYear ?? 2026;
  const capital = Math.max(0, Math.round(profile.investableCapitalInr));
  const safeReserves = Math.max(0, Math.round(profile.existingSafeReservesInr));
  const accelerationCapPct = Math.max(0, Math.min(0.6, profile.tier3AccelerationCapPct ?? 0.35));

  const activeGoals = goals.length > 0 ? goals : [];
  const preferenceWarnings: string[] = [];

  // 1. Basic Needs Foundation Safeguard
  const basicNeedsGoals = activeGoals.filter((g) => g.bucket === 'BASIC_NEEDS');
  const explicitBasicNeedsInr = basicNeedsGoals.reduce(
    (sum, g) => sum + Math.max(0, Math.round(g.costTodayInr)),
    0
  );

  let basicNeedsReserveInr = 0;
  if (capital > 0) {
    if (explicitBasicNeedsInr > 0) {
      basicNeedsReserveInr = Math.min(
        capital,
        Math.max(0, explicitBasicNeedsInr - (profile.basicNeedsSecured ? safeReserves : 0))
      );
    } else if (!profile.basicNeedsSecured) {
      // Ring-fence a meaningful Vault reserve before routing capital upwards
      const floorGap = Math.max(0, 300_000 - safeReserves);
      const proportionalReserve = Math.round(capital * 0.25);
      basicNeedsReserveInr = Math.min(capital, Math.max(floorGap, proportionalReserve));
      if (basicNeedsReserveInr === 0) {
        basicNeedsReserveInr = Math.min(capital, Math.round(capital * 0.25));
      }
    }
  }

  const postBasicNeedsCapital = Math.max(0, capital - basicNeedsReserveInr);

  // 2. Per-Goal Math & Bucket Routing (ZeroInvest_Philosophy.md Section 9)
  const nonBasicGoals = activeGoals.filter((g) => g.bucket !== 'BASIC_NEEDS');
  const totalNonBasicPresentCost = nonBasicGoals.reduce(
    (sum, g) => sum + Math.max(1, g.costTodayInr),
    0
  );

  const goalBreakdowns: GoalBreakdown[] = activeGoals.map((goal) => {
    const yearsLeft = Math.max(1, goal.targetYear - referenceYear);
    const futureNeedInr = calculateFutureNeed(goal.costTodayInr, inflationRate, yearsLeft);

    if (goal.bucket === 'BASIC_NEEDS') {
      return {
        goalId: goal.id,
        title: goal.title,
        bucket: goal.bucket,
        costTodayInr: goal.costTodayInr,
        futureNeedInr,
        yearsLeft,
        requiredReturn: 0.07,
        assignedTier: 1,
        usedTier3Acceleration: false,
        note: 'Ring-fenced inside Tier 1 (The Vault) before exposing capital to higher tiers.',
      };
    }

    const goalShareWeight =
      totalNonBasicPresentCost > 0
        ? Math.max(1, goal.costTodayInr) / totalNonBasicPresentCost
        : 1 / Math.max(1, nonBasicGoals.length);

    const assignedPresentValue = Math.max(1, Math.round(postBasicNeedsCapital * goalShareWeight));
    const requiredReturn = calculateRequiredReturn(futureNeedInr, assignedPresentValue, yearsLeft);

    if (goal.bucket === 'BUCKET_A_MILESTONE') {
      if (requiredReturn <= 0.08) {
        return {
          goalId: goal.id,
          title: goal.title,
          bucket: goal.bucket,
          costTodayInr: goal.costTodayInr,
          futureNeedInr,
          yearsLeft,
          requiredReturn,
          assignedTier: 1,
          usedTier3Acceleration: false,
          note: 'Fixed-date milestone easily paced inside The Vault (≤8% p.a. needed).',
        };
      }
      if (requiredReturn <= 0.12) {
        return {
          goalId: goal.id,
          title: goal.title,
          bucket: goal.bucket,
          costTodayInr: goal.costTodayInr,
          futureNeedInr,
          yearsLeft,
          requiredReturn,
          assignedTier: 2,
          usedTier3Acceleration: false,
          note: 'Routed to Steady Cruise (8%–12% p.a.) to outgrow inflation calmly.',
        };
      }
      // Strict Tier 3 Acceleration Gate
      const gateOpen = yearsLeft >= 5 && profile.allowTier3Acceleration;
      if (gateOpen) {
        return {
          goalId: goal.id,
          title: goal.title,
          bucket: goal.bucket,
          costTodayInr: goal.costTodayInr,
          futureNeedInr,
          yearsLeft,
          requiredReturn,
          assignedTier: 3,
          usedTier3Acceleration: true,
          note: `Conscious Tier 3 Acceleration enabled (≥5 yr horizon, capped at ${Math.round(accelerationCapPct * 100)}% of post-foundation capital). Recover seed once Tier 1 can carry this date.`,
        };
      }
      return {
        goalId: goal.id,
        title: goal.title,
        bucket: goal.bucket,
        costTodayInr: goal.costTodayInr,
        futureNeedInr,
        yearsLeft,
        requiredReturn,
        assignedTier: 2,
        usedTier3Acceleration: false,
        note:
          yearsLeft < 5
            ? 'Horizon < 5 yrs keeps Tier 3 gate shut — add monthly savings, extend timeline, or trim target slightly.'
            : 'Tier 3 acceleration opt-in is off — staying calmly in Steady Cruise. Enable opt-in if you accept a −30% Year-1 stress dip.',
      };
    }

    if (goal.bucket === 'BUCKET_B_LIFESTYLE') {
      const assignedTier: TierId = yearsLeft <= 2 ? 1 : 2;
      return {
        goalId: goal.id,
        title: goal.title,
        bucket: goal.bucket,
        costTodayInr: goal.costTodayInr,
        futureNeedInr,
        yearsLeft,
        requiredReturn,
        assignedTier,
        usedTier3Acceleration: false,
        note:
          assignedTier === 1
            ? 'Coming up within 2 years — parked safely in The Vault.'
            : 'Flexible lifestyle goal paced smoothly in Steady Cruise.',
      };
    }

    // BUCKET_C_WEALTH
    const assignedTier: TierId =
      profile.riskComfort === 'CONSERVATIVE' && !profile.allowTier3Acceleration ? 2 : 3;
    return {
      goalId: goal.id,
      title: goal.title,
      bucket: goal.bucket,
      costTodayInr: goal.costTodayInr,
      futureNeedInr,
      yearsLeft,
      requiredReturn,
      assignedTier,
      usedTier3Acceleration: false,
      note:
        assignedTier === 3
          ? 'Long-horizon surplus compounding in Growth Turbo with seed-recovery checkpoints.'
          : 'Kept in Steady Cruise to honor your Conservative comfort setting.',
    };
  });

  // 3. Route Capital Across Tiers 1, 2, 3
  const tierWeights: Record<TierId, number> = { 1: 0, 2: 0, 3: 0 };
  for (const gb of goalBreakdowns) {
    if (gb.bucket === 'BASIC_NEEDS') continue;
    tierWeights[gb.assignedTier] += Math.max(1, gb.costTodayInr);
  }

  const totalGoalWeight = tierWeights[1] + tierWeights[2] + tierWeights[3];
  let tier1Remaining = 0;
  let tier2Alloc = 0;
  let tier3Alloc = 0;

  if (postBasicNeedsCapital > 0) {
    if (totalGoalWeight > 0) {
      tier1Remaining = Math.round((postBasicNeedsCapital * tierWeights[1]) / totalGoalWeight);
      tier2Alloc = Math.round((postBasicNeedsCapital * tierWeights[2]) / totalGoalWeight);
      tier3Alloc = Math.max(0, postBasicNeedsCapital - tier1Remaining - tier2Alloc);
    } else {
      // Fallback split based on risk comfort if only Basic Needs goals exist
      const t1 = profile.riskComfort === 'CONSERVATIVE' ? 0.55 : profile.riskComfort === 'BALANCED' ? 0.35 : 0.25;
      const t3 =
        profile.allowTier3Acceleration || profile.basicNeedsSecured
          ? profile.riskComfort === 'CONSERVATIVE'
            ? 0.1
            : profile.riskComfort === 'BALANCED'
            ? 0.25
            : 0.4
          : 0;
      const t2 = Math.max(0, 1 - t1 - t3);
      tier1Remaining = Math.round(postBasicNeedsCapital * t1);
      tier2Alloc = Math.round(postBasicNeedsCapital * t2);
      tier3Alloc = Math.max(0, postBasicNeedsCapital - tier1Remaining - tier2Alloc);
    }

    // Cap conscious Tier 3 acceleration when Bucket A goals trigger it
    const hasBucketAAcceleration = goalBreakdowns.some((gb) => gb.usedTier3Acceleration);
    const hasBucketC = goalBreakdowns.some((gb) => gb.bucket === 'BUCKET_C_WEALTH');
    if (hasBucketAAcceleration && !hasBucketC) {
      const capInr = Math.round(postBasicNeedsCapital * accelerationCapPct);
      if (tier3Alloc > capInr) {
        const overflow = tier3Alloc - capInr;
        tier3Alloc = capInr;
        tier2Alloc += overflow;
      }
    }

    // If user explicitly turned off Tier 3 acceleration and has no secured foundation, move Tier 3 down
    if (!profile.basicNeedsSecured && !profile.allowTier3Acceleration && tier3Alloc > 0) {
      tier2Alloc += tier3Alloc;
      tier3Alloc = 0;
    }

    // Honor Conservative risk comfort by keeping Tier 3 capped at 15% of post-basic-needs capital
    if (profile.riskComfort === 'CONSERVATIVE' && tier3Alloc > Math.round(postBasicNeedsCapital * 0.15)) {
      const cap = Math.round(postBasicNeedsCapital * 0.15);
      const overflow = tier3Alloc - cap;
      tier3Alloc = cap;
      tier1Remaining += Math.round(overflow * 0.5);
      tier2Alloc += overflow - Math.round(overflow * 0.5);
    }
  }

  const tierAmounts: Record<TierId, number> = {
    1: basicNeedsReserveInr + tier1Remaining,
    2: tier2Alloc,
    3: Math.max(0, capital - (basicNeedsReserveInr + tier1Remaining) - tier2Alloc),
  };

  // Determine shortest goal horizon per tier for lockin_mismatch check
  const getMinHorizonYearsForTier = (tier: TierId): number => {
    const matching = goalBreakdowns.filter((gb) => gb.assignedTier === tier);
    if (matching.length > 0) {
      return Math.min(...matching.map((gb) => gb.yearsLeft));
    }
    if (tier === 1) return 2;
    if (tier === 2) return 4;
    return 7;
  };

  // 4. Audit Preferred Offerings for Warnings (minTicket, lock-in, currency mismatch)
  if (preferences && preferences.preferredOfferingIds.length > 0) {
    for (const prefId of preferences.preferredOfferingIds) {
      const found = offerings.find((o) => o.id === prefId && o.isActive);
      if (!found) continue;
      const tierBudget = tierAmounts[found.tier];
      const minHorizonYears = getMinHorizonYearsForTier(found.tier);
      const effMin = getEffectiveMinTicket(found, profile);

      if (
        profile.isNri &&
        (found.instrumentType === 'PP_MLD' || found.instrumentType === 'SINGLE_STOCK_MLD')
      ) {
        preferenceWarnings.push(
          `"${found.name}" is a Market-Linked Debenture (MLD), which is unavailable to NRIs irrespective of NRE or NRO status.`
        );
      } else if (found.currency === 'USD' && !profile.isNri) {
        preferenceWarnings.push(
          `"${found.name}" is a USD sleeve typically designed for NRI/LRS investors — toggle NRI status if you want it prioritized.`
        );
      } else if (tierBudget > 0 && effMin > tierBudget) {
        preferenceWarnings.push(
          `"${found.name}" needs a minimum ticket of ₹${effMin.toLocaleString('en-IN')}, above your current Tier ${found.tier} allocation (₹${tierBudget.toLocaleString('en-IN')}).`
        );
      } else if (isLockinMismatch(found.lockinMonths, minHorizonYears)) {
        preferenceWarnings.push(
          `"${found.name}" has a ${found.lockinMonths}-month lock-in, which exceeds your nearest Tier ${found.tier} goal horizon (${minHorizonYears} yrs).`
        );
      }
    }
  }

  // 5. Select & Allocate Instruments per Tier
  const tiers: TierAllocation[] = ([1, 2, 3] as const).map((tier) => {
    const meta = TIER_META[tier];
    const amount = tierAmounts[tier];
    if (amount <= 0) {
      return {
        tier,
        label: meta.name,
        allocatedInr: 0,
        expectedReturnMin: meta.targetMin,
        expectedReturnMax: meta.targetMax,
        instruments: [],
      };
    }

    const minHorizonYears = getMinHorizonYearsForTier(tier);
    const tierOfferings = offerings.filter((o) => {
      if (!o.isActive || o.tier !== tier) return false;
      // MLDs are unavailable to NRIs irrespective of NRE or NRO status
      if (profile.isNri && (o.instrumentType === 'PP_MLD' || o.instrumentType === 'SINGLE_STOCK_MLD')) {
        return false;
      }
      const explicitlyPreferred = preferences?.preferredOfferingIds.includes(o.id) ?? false;
      if (o.currency === 'USD' && !profile.isNri && !explicitlyPreferred) return false;
      if (o.currency === 'USD' && !profile.isNri) return false;
      if (getEffectiveMinTicket(o, profile) > amount) return false;
      if (isLockinMismatch(o.lockinMonths, minHorizonYears)) return false;
      return true;
    });

    // If strict lock-in filtering excluded everything (e.g. very short horizon), relax to nil-lockin or shortest lock-in MFs/debt
    const fallbackPool =
      tierOfferings.length > 0
        ? tierOfferings
        : offerings
            .filter(
              (o) =>
                o.isActive &&
                o.tier === tier &&
                o.currency === 'INR' &&
                !(
                  profile.isNri &&
                  (o.instrumentType === 'PP_MLD' || o.instrumentType === 'SINGLE_STOCK_MLD')
                ) &&
                getEffectiveMinTicket(o, profile) <= amount
            )
            .sort((a, b) => a.lockinMonths - b.lockinMonths);

    const ranked = [...fallbackPool].sort((a, b) =>
      compareCandidates(
        a,
        b,
        tier,
        amount,
        preferences,
        socialImpactPriorityEnabled,
        socialImpactTieBreakerPct
      )
    );

    const picked = distributeAcrossInstruments(ranked, amount, profile);

    const instruments: SelectedInstrument[] = picked.map(({ offering, allocatedInr }, idx) => {
      const pref = isPreferredByUser(offering, preferences);
      const badges: RationaleBadge[] = [];

      if (tier === 1 && idx === 0 && basicNeedsReserveInr > 0) {
        badges.push('BASIC_NEEDS_RESERVE');
      }
      if (offering.isMldPreferred && tier !== 3) {
        badges.push('PREFERRED_MLD');
      }
      if (offering.isSocialImpact && socialImpactPriorityEnabled) {
        badges.push('SOCIAL_IMPACT_PRIORITY');
      }
      if (pref.exact || pref.soft) {
        badges.push('USER_PREFERENCE');
      }

      return {
        offeringId: offering.id,
        allocatedInr,
        selectionMode: pref.exact || pref.soft ? 'USER_PREFERENCE' : 'RULE_BASED',
        rationale: buildFriendlyRationale(offering, tier, badges),
        badges,
      };
    });

    // Compute realistic weighted return bounds from selected instruments when available
    let expectedReturnMin = meta.targetMin;
    let expectedReturnMax = meta.targetMax;
    if (picked.length > 0) {
      const totalAlloc = picked.reduce((s, p) => s + p.allocatedInr, 0);
      if (totalAlloc > 0) {
        const wMin =
          picked.reduce((s, p) => s + p.offering.expectedReturnMin * p.allocatedInr, 0) / totalAlloc;
        const wMax =
          picked.reduce(
            (s, p) =>
              s + (p.offering.expectedReturnMax ?? p.offering.expectedReturnMin + 0.05) * p.allocatedInr,
            0
          ) / totalAlloc;
        expectedReturnMin = Number(wMin.toFixed(4));
        expectedReturnMax = tier === 3 ? null : Number(Math.max(wMin, wMax).toFixed(4));
      }
    }

    return {
      tier,
      label: meta.name,
      allocatedInr: amount,
      expectedReturnMin,
      expectedReturnMax,
      instruments,
    };
  });

  // 6. Tier 3 Downside Stress Preview (-30% Year-1 Crash)
  const tier3StressPreview: Tier3StressPreview | undefined =
    tierAmounts[3] > 0
      ? (() => {
          const year1CrashLossInr = Math.round(tierAmounts[3] * 0.3);
          const protectedFoundationInr = tierAmounts[1] + tierAmounts[2];
          return {
            drawdownPct: -0.3,
            tier3AllocatedInr: tierAmounts[3],
            year1CrashLossInr,
            portfolioValueAfterCrashInr: Math.max(0, capital - year1CrashLossInr),
            protectedFoundationInr,
            summary: `If equities drop −30% in Year 1, your Tier 3 slice dips by ₹${year1CrashLossInr.toLocaleString('en-IN')}, while ₹${protectedFoundationInr.toLocaleString('en-IN')} in Tiers 1 & 2 stays calmly shielded.`,
          };
        })()
      : undefined;

  // 7. Projected Step 5 Monitoring & Rebalancing Roadmap
  const roadmapEvents: RoadmapEvent[] = [];

  const formatSimpleInr = (amt: number): string => {
    const abs = Math.abs(amt);
    if (abs >= 10_000_000) return `₹${(amt / 10_000_000).toFixed(2).replace(/\.00$/, '')} crore`;
    if (abs >= 100_000) return `₹${(amt / 100_000).toFixed(1).replace(/\.0$/, '')} lakh`;
    return `₹${Math.round(amt).toLocaleString('en-IN')}`;
  };

  const totalAllocated = tiers.reduce((s, t) => s + t.allocatedInr, 0);
  const blendedRate =
    totalAllocated > 0
      ? tiers.reduce((s, t) => s + t.expectedReturnMin * t.allocatedInr, 0) / totalAllocated
      : 0.1;

  // Simulate year-by-year net portfolio across all 3 tiers so every goal withdrawal
  // is subtracted chronologically and reflected in both that goal card and later years.
  const annualSip = Math.max(0, profile.monthlyInvestableInr) * 12;
  const sortedGoalBreakdowns = [...goalBreakdowns].sort((a, b) => a.yearsLeft - b.yearsLeft);
  const goalsByYearsOffset = new Map<number, typeof goalBreakdowns>();
  let maxGoalOffset = 4;
  for (const gb of sortedGoalBreakdowns) {
    const offset = Math.max(1, gb.yearsLeft);
    if (offset > maxGoalOffset) maxGoalOffset = offset;
    const list = goalsByYearsOffset.get(offset) ?? [];
    list.push(gb);
    goalsByYearsOffset.set(offset, list);
  }

  const netPortfolioBeforeYearGoals = new Map<number, number>();
  const netPortfolioAfterYear = new Map<number, number>();
  const goalWithdrawalSnapshots = new Map<
    string,
    { beforeInr: number; withdrawInr: number; afterInr: number }
  >();

  let runningBalance = capital;
  for (let yr = 1; yr <= maxGoalOffset + 2; yr++) {
    runningBalance = Math.round(runningBalance * (1 + blendedRate) + annualSip);
    netPortfolioBeforeYearGoals.set(yr, runningBalance);
    const dueGoals = goalsByYearsOffset.get(yr) ?? [];
    for (const gb of dueGoals) {
      const beforeInr = runningBalance;
      const withdrawInr = gb.futureNeedInr;
      const afterInr = Math.max(0, beforeInr - withdrawInr);
      goalWithdrawalSnapshots.set(gb.goalId, { beforeInr, withdrawInr, afterInr });
      runningBalance = afterInr;
    }
    netPortfolioAfterYear.set(yr, runningBalance);
  }

  const projectTotalPortfolio = (yearsFromNow: number): number => {
    const yrs = Math.max(1, yearsFromNow);
    const cached = netPortfolioBeforeYearGoals.get(yrs);
    if (cached !== undefined) return cached;
    const lumpGrowth = calculateFloor(capital, blendedRate, yrs);
    const sipGrowth =
      annualSip > 0 && blendedRate > 0
        ? Math.round(annualSip * ((Math.pow(1 + blendedRate, yrs) - 1) / blendedRate))
        : Math.round(annualSip * yrs);
    return lumpGrowth + sipGrowth;
  };

  const year1Total = projectTotalPortfolio(1);
  roadmapEvents.push({
    year: referenceYear + 1,
    type: 'REVIEW',
    title: 'First-year safety & price-rise check',
    summary: `The ${formatSimpleInr(capital)} you started with stays on track to reach ${formatSimpleInr(year1Total)} in 1 year (growing ahead of ${Math.round(inflationRate * 100)}% yearly price rises).`,
    estimatedValueInr: calculateFloor(capital, inflationRate, 1),
    valueLabel: `Minimum Safe Amount Needed (${referenceYear + 1})`,
    projectedPortfolioValueInr: year1Total,
    actionNote:
      "Spend 10 minutes once a year looking at your summary. If your family's goals haven't changed, you don't need to buy or sell anything.",
  });

  // Maturity checkpoint driven by longest locked Tier 1 / Tier 2 pick
  const selectedIds = new Set(tiers.flatMap((t) => t.instruments.map((i) => i.offeringId)));
  const lockedOfferings = offerings.filter(
    (o) => selectedIds.has(o.id) && o.tier !== 3 && o.lockinMonths >= 12
  );
  const maturityMonths =
    lockedOfferings.length > 0 ? Math.max(...lockedOfferings.map((o) => o.lockinMonths)) : 24;
  const maturityYears = Math.max(2, Math.ceil(maturityMonths / 12));
  const lockedInstruments = tiers
    .filter((t) => t.tier !== 3)
    .flatMap((t) => t.instruments)
    .filter((i) => lockedOfferings.some((o) => o.id === i.offeringId));
  const lockedAmount = lockedInstruments.reduce((s, i) => s + i.allocatedInr, 0);
  const lockedNames =
    lockedOfferings.length > 0
      ? lockedOfferings.map((o) => o.name).slice(0, 2).join(' & ')
      : 'fixed-term savings';
  const lockedRate =
    lockedOfferings.length > 0
      ? lockedOfferings.reduce((s, o) => s + o.expectedReturnMin, 0) / lockedOfferings.length
      : 0.1;
  const maturingValue =
    lockedAmount > 0
      ? calculateFloor(lockedAmount, Math.max(0.08, lockedRate), maturityYears)
      : projectTotalPortfolio(maturityYears);
  const maturityGainPct =
    lockedAmount > 0 ? Math.round(((maturingValue - lockedAmount) / lockedAmount) * 100) : 0;

  roadmapEvents.push({
    year: referenceYear + maturityYears,
    type: 'MATURITY',
    title:
      lockedOfferings.length > 0
        ? 'Fixed-term savings mature — decide what to do next'
        : 'Two-year check-in on your savings & goals',
    summary:
      lockedAmount > 0
        ? `The ${formatSimpleInr(lockedAmount)} invested in ${lockedNames} matures into ${formatSimpleInr(maturingValue)}. Return of ${maturityGainPct}% over ${maturityYears} years.`
        : `Your ${formatSimpleInr(capital)} starting amount plus monthly savings grows to about ${formatSimpleInr(maturingValue)} by ${referenceYear + maturityYears}.`,
    estimatedValueInr: maturingValue,
    valueLabel:
      lockedAmount > 0
        ? 'Money Coming Back from Fixed-Term Plans'
        : `Expected Total Money (${referenceYear + maturityYears})`,
    projectedPortfolioValueInr: projectTotalPortfolio(maturityYears),
    actionNote:
      'Keep your core safety money in a safe, easy-to-withdraw account. Only put the extra profits toward medium-term or long-term goals.',
  });

  if (tierAmounts[1] + tierAmounts[2] > 0) {
    const harvestYear = referenceYear + 3;
    const t12Base = tierAmounts[1] + tierAmounts[2];
    const floorAtHarvest = calculateFloor(t12Base, inflationRate, 3);
    const estValue = calculateFloor(t12Base, 0.11, 3);
    const surplus = calculateSurplus(estValue, floorAtHarvest);
    const t12GainPct = Math.round(((estValue - t12Base) / Math.max(t12Base, 1)) * 100);
    roadmapEvents.push({
      year: harvestYear,
      type: 'HARVEST_SURPLUS',
      title: 'Move extra profits toward your bigger goals',
      summary: `The ${formatSimpleInr(t12Base)} in your safe & steady savings grows into ${formatSimpleInr(estValue)} (a ${t12GainPct}% return over 3 years). Keep ${formatSimpleInr(floorAtHarvest)} for safety and move the extra ${formatSimpleInr(surplus)} toward bigger goals.`,
      estimatedValueInr: surplus,
      valueLabel: `Extra Profit You Can Move (${harvestYear})`,
      projectedPortfolioValueInr: projectTotalPortfolio(3),
      actionNote: `Leave the ${formatSimpleInr(floorAtHarvest)} safety base untouched so your basics stay protected, and shift only the extra ${formatSimpleInr(surplus)} into your longer-term growth plans.`,
    });
  }

  if (tierAmounts[3] > 0) {
    const t3Amt = tierAmounts[3];
    const t3Future = Math.round(t3Amt * 1.9);
    const t3GainPct = Math.round(((t3Future - t3Amt) / Math.max(t3Amt, 1)) * 100);
    const t3Offerings = tiers
      .find((t) => t.tier === 3)
      ?.instruments.map((i) => offerings.find((o) => o.id === i.offeringId)?.name)
      .filter((n): n is string => Boolean(n));
    const t3Names =
      t3Offerings && t3Offerings.length > 0
        ? t3Offerings.slice(0, 2).join(' & ')
        : 'higher-risk growth investments';

    roadmapEvents.push({
      year: referenceYear + 4,
      type: 'RECOVER_SEED',
      title: 'Take back your original cash from higher-risk growth',
      summary: `The ${formatSimpleInr(t3Amt)} invested in ${t3Names} grows into ${formatSimpleInr(t3Future)}. Return of ${t3GainPct}%. Take back your original ${formatSimpleInr(t3Amt)} to safety and let the remaining ${formatSimpleInr(t3Future - t3Amt)} profit keep growing.`,
      estimatedValueInr: t3Future,
      valueLabel: `Expected Value of Your Growth Slice (${referenceYear + 4})`,
      projectedPortfolioValueInr: projectTotalPortfolio(4),
      actionNote: `Move your original ${formatSimpleInr(t3Amt)} back into safe savings. Let the remaining ${formatSimpleInr(t3Future - t3Amt)} profit stay invested for the long run.`,
    });
  }

  for (const gb of sortedGoalBreakdowns) {
    const goalYear = Math.max(referenceYear + 1, referenceYear + gb.yearsLeft);
    const snap = goalWithdrawalSnapshots.get(gb.goalId) ?? {
      beforeInr: projectTotalPortfolio(Math.max(1, gb.yearsLeft)),
      withdrawInr: gb.futureNeedInr,
      afterInr: Math.max(0, projectTotalPortfolio(Math.max(1, gb.yearsLeft)) - gb.futureNeedInr),
    };
    const calculationNote =
      snap.beforeInr >= snap.withdrawInr
        ? `Once you take out ${formatSimpleInr(snap.withdrawInr)} for "${gb.title}" from your ${formatSimpleInr(snap.beforeInr)} across all 3 tiers (${formatSimpleInr(snap.beforeInr)} − ${formatSimpleInr(snap.withdrawInr)}), you still have ${formatSimpleInr(snap.afterInr)} left invested.`
        : `Your projected total across all 3 tiers is ${formatSimpleInr(snap.beforeInr)}, so taking out ${formatSimpleInr(snap.withdrawInr)} (${formatSimpleInr(snap.beforeInr)} − ${formatSimpleInr(snap.withdrawInr)}) leaves ₹0 with a ${formatSimpleInr(snap.withdrawInr - snap.beforeInr)} gap — consider adding monthly savings or extending the timeline.`;

    roadmapEvents.push({
      year: goalYear,
      type: 'GOAL_FUNDED',
      title: `Ready to pay for: ${gb.title}`,
      summary: `Your "${gb.title}" goal costs ${formatSimpleInr(gb.costTodayInr)} today and grows to ${formatSimpleInr(gb.futureNeedInr)} needed in ${goalYear} (after ${Math.round(inflationRate * 100)}% yearly price rise over ${gb.yearsLeft} year${gb.yearsLeft === 1 ? '' : 's'}). ${calculationNote}`,
      estimatedValueInr: gb.futureNeedInr,
      valueLabel: `Amount Taken Out for "${gb.title}"`,
      projectedPortfolioValueInr: snap.afterInr,
      actionNote: `About 6 to 12 months before you need to pay for "${gb.title}", move ${formatSimpleInr(gb.futureNeedInr)} into a regular bank account or instant-withdrawal fund so a sudden market dip never affects your plans. The remaining ${formatSimpleInr(snap.afterInr)} stays invested across your tiers.`,
    });
  }

  // Within the same year, place check-ins/maturities/seed-recovery BEFORE goal payouts
  // so the balance shown before withdrawal matches the subtraction on the Goal Ready card.
  roadmapEvents.sort((a, b) => {
    if (a.year !== b.year) return a.year - b.year;
    const aIsGoal = a.type === 'GOAL_FUNDED' ? 1 : 0;
    const bIsGoal = b.type === 'GOAL_FUNDED' ? 1 : 0;
    return aIsGoal - bIsGoal;
  });

  return {
    id: options?.planId ?? `plan-${Date.now()}`,
    userId: options?.userId ?? 'anonymous',
    profile,
    goals: activeGoals,
    inflationRate,
    basicNeedsReserveInr,
    tiers,
    roadmapEvents,
    goalBreakdowns,
    tier3StressPreview,
    ...(preferenceWarnings.length > 0 ? { preferenceWarnings } : {}),
    updatedAt: new Date().toISOString(),
  };
};

// ============================================================================
// ZEROINVEST PHILOSOPHY HEURISTIC (DEV-MODE SUBSTITUTE FOR OPENROUTER)
// ============================================================================

function buildPhilosophyHeuristicRationale(
  offering: Offering,
  tier: TierId,
  badges: RationaleBadge[],
  roleTag: string
): string {
  const base = buildFriendlyRationale(offering, tier, badges);
  return `${roleTag} ${base}`;
}

/**
 * Deterministic ZeroInvest Philosophy Heuristic substituting OpenRouter in dev mode.
 * Applies:
 * - Habit #3 (Stagger Maturities): pairs a liquid/short anchor with a PP-MLD in Tier 1 when >= ₹2L
 * - Section 9 Crisis Seatbelt: blends a 10%–15% precious-metals hedge in Tier 2 when eligible
 * - Rule #1 & Rule #3: enriches rationales with ZeroInvest Philosophy coaching & seed-recovery framing
 */
export function enhancePlanWithPhilosophyHeuristic(
  deterministicPlan: ZeroInvestPlan,
  eligibleOfferings: Offering[],
  preferences?: UserPreferences
): ZeroInvestPlan {
  const offeringMap = new Map(eligibleOfferings.map((o) => [o.id, o]));
  const profile = deterministicPlan.profile;

  const enhancedTiers: TierAllocation[] = deterministicPlan.tiers.map((tierAlloc) => {
    if (tierAlloc.allocatedInr <= 0 || tierAlloc.instruments.length === 0) {
      return tierAlloc;
    }

    // Tier 1: Habit #3 — Stagger Maturities (ensure liquid/short anchor alongside locked PP-MLD when >= ₹2L)
    if (tierAlloc.tier === 1 && tierAlloc.allocatedInr >= 200_000) {
      const currentOfferings = tierAlloc.instruments
        .map((i) => offeringMap.get(i.offeringId))
        .filter((o): o is Offering => Boolean(o));
      const hasLiquidAnchor = currentOfferings.some((o) => o.lockinMonths <= 3);
      const hasLockedMld = currentOfferings.some((o) => o.isMldPreferred && o.lockinMonths > 3);

      if (hasLockedMld && !hasLiquidAnchor) {
        const liquidCandidate = eligibleOfferings
          .filter(
            (o) =>
              o.isActive &&
              o.tier === 1 &&
              o.currency === 'INR' &&
              o.lockinMonths <= 3 &&
              getEffectiveMinTicket(o, profile) <= Math.round(tierAlloc.allocatedInr * 0.35)
          )
          .sort((a, b) => {
            if (a.isSocialImpact !== b.isSocialImpact) return a.isSocialImpact ? -1 : 1;
            return b.expectedReturnMin - a.expectedReturnMin;
          })[0];

        if (liquidCandidate) {
          const primaryInst = tierAlloc.instruments[0];
          const primaryOff = offeringMap.get(primaryInst.offeringId);
          const primaryMin = primaryOff ? getEffectiveMinTicket(primaryOff, profile) : 100_000;
          const liquidTarget = Math.max(
            getEffectiveMinTicket(liquidCandidate, profile),
            Math.round(tierAlloc.allocatedInr * 0.25)
          );

          if (tierAlloc.allocatedInr - liquidTarget >= primaryMin) {
            const primaryNewAmt = tierAlloc.allocatedInr - liquidTarget;
            const pref = isPreferredByUser(liquidCandidate, preferences);
            const liquidBadges: RationaleBadge[] = [
              ...(liquidCandidate.isSocialImpact ? (['SOCIAL_IMPACT_PRIORITY'] as const) : []),
              ...(pref.exact || pref.soft ? (['USER_PREFERENCE'] as const) : []),
            ];
            return {
              ...tierAlloc,
              instruments: [
                {
                  ...primaryInst,
                  allocatedInr: primaryNewAmt,
                  rationale: buildPhilosophyHeuristicRationale(
                    primaryOff ?? liquidCandidate,
                    1,
                    primaryInst.badges,
                    '[Rule #1 · Guard the Root]'
                  ),
                },
                {
                  offeringId: liquidCandidate.id,
                  allocatedInr: liquidTarget,
                  selectionMode: pref.exact || pref.soft ? 'USER_PREFERENCE' : 'RULE_BASED',
                  badges: liquidBadges,
                  rationale: buildPhilosophyHeuristicRationale(
                    liquidCandidate,
                    1,
                    liquidBadges,
                    '[Habit #3 · Staggered Liquidity Sleeve]'
                  ),
                },
              ],
            };
          }
        }
      }
    }

    // Tier 2: Section 9 Crisis Seatbelt — blend 12% precious-metals hedge if eligible & not already present
    if (tierAlloc.tier === 2 && tierAlloc.allocatedInr >= 100_000) {
      const currentOfferings = tierAlloc.instruments
        .map((i) => offeringMap.get(i.offeringId))
        .filter((o): o is Offering => Boolean(o));
      const hasCommodityHedge = currentOfferings.some((o) => o.instrumentType === 'COMMODITIES');

      if (!hasCommodityHedge) {
        const hedgeTarget = Math.round(tierAlloc.allocatedInr * 0.12);
        const hedgeCandidate = eligibleOfferings
          .filter(
            (o) =>
              o.isActive &&
              o.tier === 2 &&
              o.instrumentType === 'COMMODITIES' &&
              o.currency === 'INR' &&
              getEffectiveMinTicket(o, profile) <= hedgeTarget
          )
          .sort((a, b) => a.minTicket - b.minTicket)[0];

        if (hedgeCandidate && tierAlloc.instruments.length < 3) {
          const primaryInst = tierAlloc.instruments[0];
          const primaryOff = offeringMap.get(primaryInst.offeringId);
          const primaryMin = primaryOff ? getEffectiveMinTicket(primaryOff, profile) : 5_000;

          if (primaryInst.allocatedInr - hedgeTarget >= primaryMin) {
            const pref = isPreferredByUser(hedgeCandidate, preferences);
            const hedgeBadges: RationaleBadge[] = pref.exact || pref.soft ? ['USER_PREFERENCE'] : [];
            const updatedExisting = tierAlloc.instruments.map((inst, idx) => {
              const off = offeringMap.get(inst.offeringId);
              const nextAmt = idx === 0 ? inst.allocatedInr - hedgeTarget : inst.allocatedInr;
              return {
                ...inst,
                allocatedInr: nextAmt,
                rationale: off
                  ? buildPhilosophyHeuristicRationale(
                      off,
                      2,
                      inst.badges,
                      '[Rule #2 · Outgrow Inflation]'
                    )
                  : inst.rationale,
              };
            });

            return {
              ...tierAlloc,
              instruments: [
                ...updatedExisting,
                {
                  offeringId: hedgeCandidate.id,
                  allocatedInr: hedgeTarget,
                  selectionMode: pref.exact || pref.soft ? 'USER_PREFERENCE' : 'RULE_BASED',
                  badges: hedgeBadges,
                  rationale: buildPhilosophyHeuristicRationale(
                    hedgeCandidate,
                    2,
                    hedgeBadges,
                    '[Habit #4 · 12% Crisis Seatbelt]'
                  ),
                },
              ],
            };
          }
        }
      }
    }

    // Enrich existing Tier instruments with Philosophy Role Tags
    return {
      ...tierAlloc,
      instruments: tierAlloc.instruments.map((inst) => {
        const off = offeringMap.get(inst.offeringId);
        if (!off) return inst;
        const roleTag =
          tierAlloc.tier === 1
            ? '[Rule #1 · Guard the Root]'
            : tierAlloc.tier === 2
            ? '[Rule #2 · Outgrow Inflation]'
            : '[Rule #3 · Surplus & Seed Recovery]';
        return {
          ...inst,
          rationale: inst.rationale.startsWith('[')
            ? inst.rationale
            : buildPhilosophyHeuristicRationale(off, tierAlloc.tier, inst.badges, roleTag),
        };
      }),
    };
  });

  return {
    ...deterministicPlan,
    tiers: enhancedTiers,
    updatedAt: new Date().toISOString(),
  };
}

// ============================================================================
// CONTRACT C3: OPENROUTER AI ENHANCEMENT WITH DEV-MODE PHILOSOPHY HEURISTIC
// ============================================================================

const OpenRouterSelectionSchema = z.object({
  tiers: z.array(
    z.object({
      tier: z.union([z.literal(1), z.literal(2), z.literal(3)]),
      instruments: z.array(
        z.object({
          offeringId: z.string().min(1),
          allocatedInr: z.number().nonnegative(),
          rationale: z.string().min(5).max(500),
        })
      ),
    })
  ),
});

function isPlaceholderApiKey(key?: string): boolean {
  if (!key || !key.trim()) return true;
  const trimmed = key.trim();
  return (
    trimmed.startsWith('sk-or-v1-your-') ||
    trimmed === 'changeme' ||
    trimmed === 'placeholder'
  );
}

function isDevModeActive(options?: OpenRouterEnhanceOptions): boolean {
  if (options?.devMode !== undefined) return options.devMode;
  const mode = process.env.ZEROINVEST_MODE?.trim().toLowerCase();
  if (mode === 'prod' || mode === 'production') return false;
  if (mode === 'dev' || mode === 'development') return true;
  if (process.env.ZEROINVEST_DEV_MODE === 'true' || process.env.DISABLE_OPENROUTER === 'true') {
    return true;
  }
  if (process.env.OPENROUTER_FORCE_LIVE === 'true') {
    return false;
  }
  return false;
}

export const enhancePlanWithOpenRouter: EnhancePlanWithOpenRouterFn = async (
  deterministicPlan,
  eligibleOfferings,
  preferences,
  options?: OpenRouterEnhanceOptions
): Promise<OpenRouterEnhanceResult> => {
  const filteredOfferings = deterministicPlan.profile.isNri
    ? eligibleOfferings.filter(
        (o) => o.instrumentType !== 'PP_MLD' && o.instrumentType !== 'SINGLE_STOCK_MLD'
      )
    : eligibleOfferings;

  if (isDevModeActive(options)) {
    const heuristicPlan = enhancePlanWithPhilosophyHeuristic(
      deterministicPlan,
      filteredOfferings,
      preferences
    );
    return {
      plan: heuristicPlan,
      aiFallbackUsed: false,
      fallbackReason: 'ZEROINVEST_DEV_MODE (ZeroInvest Philosophy Heuristic)',
    };
  }

  const apiKey = options?.apiKey ?? process.env.OPENROUTER_API_KEY;
  if (isPlaceholderApiKey(apiKey)) {
    const heuristicPlan = enhancePlanWithPhilosophyHeuristic(
      deterministicPlan,
      filteredOfferings,
      preferences
    );
    return {
      plan: heuristicPlan,
      aiFallbackUsed: true,
      fallbackReason: 'OPENROUTER_API_KEY not configured (Philosophy Heuristic applied)',
    };
  }

  const fetchImpl = options?.fetchImpl ?? fetch;
  const model = options?.model ?? process.env.OPENROUTER_MODEL ?? 'google/gemini-2.5-flash';
  const timeoutMs = options?.timeoutMs ?? 4500;

  const offeringMap = new Map(filteredOfferings.map((o) => [o.id, o]));
  const compactCatalog = filteredOfferings.slice(0, 60).map((o) => ({
    id: o.id,
    name: o.name,
    partner: o.partner,
    tier: o.tier,
    type: o.instrumentType,
    minTicket: o.minTicket,
    lockinMonths: o.lockinMonths,
    expectedMin: o.expectedReturnMin,
    expectedMax: o.expectedReturnMax,
    isMldPreferred: o.isMldPreferred,
    isSocialImpact: o.isSocialImpact,
    ...(o.latestNav !== undefined ? { latestNav: o.latestNav } : {}),
    ...(o.navDrawdownFromHighPct !== undefined
      ? { navDrawdownFromHighPct: o.navDrawdownFromHighPct }
      : {}),
    ...(o.underlyingLabel ? { underlyingLabel: o.underlyingLabel } : {}),
    ...(o.underlyingPrice !== undefined ? { underlyingPrice: o.underlyingPrice } : {}),
    ...(o.underlyingDrawdownPct !== undefined
      ? { underlyingDrawdownPct: o.underlyingDrawdownPct }
      : {}),
    ...(o.isDipOpportunity ? { isDipOpportunity: true } : {}),
  }));

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const response = await fetchImpl('https://openrouter.ai/api/v1/chat/completions', {
      method: 'POST',
      signal: controller.signal,
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
        'HTTP-Referer': 'https://zeroinvest.in',
        'X-Title': 'ZeroInvest Passive Investment Engine',
      },
      body: JSON.stringify({
        model,
        temperature: 0.2,
        response_format: { type: 'json_object' },
        messages: [
          {
            role: 'system',
            content:
              'You are ZeroInvest’s lively, friendly, playfully educational wealth engine. ' +
              'Return STRICT JSON ONLY with shape {"tiers":[{"tier":1|2|3,"instruments":[{"offeringId":"...","allocatedInr":123,"rationale":"..."}]}]}. ' +
              'Use ONLY offeringIds present in the provided catalog. Preserve each tier’s exact allocatedInr total. ' +
              'Prioritize Principal-Protected MLDs (isMldPreferred) for eligible >= ₹1L Tier 1/2 slots, ' +
              'consider each Mutual Fund’s live NAV & drawdown (navDrawdownFromHighPct) and each MLD’s underlying stock/index dip status (underlyingDrawdownPct, isDipOpportunity) — actively favor MLDs during underlying dips, ' +
              'Northern Arc Social Impact (isSocialImpact) when returns are within ±0.5%, and user preferences. ' +
              'Write punchy, warm, plain-English rationales (no guaranteed-return claims, no rocket emojis).',
          },
          {
            role: 'user',
            content: JSON.stringify({
              tierTargets: deterministicPlan.tiers.map((t) => ({
                tier: t.tier,
                allocatedInr: t.allocatedInr,
                currentSelection: t.instruments.map((i) => ({
                  offeringId: i.offeringId,
                  allocatedInr: i.allocatedInr,
                })),
              })),
              preferences: preferences ?? null,
              basicNeedsReserveInr: deterministicPlan.basicNeedsReserveInr,
              catalog: compactCatalog,
            }),
          },
        ],
      }),
    });

    if (!response.ok) {
      return {
        plan: deterministicPlan,
        aiFallbackUsed: true,
        fallbackReason: `OpenRouter returned HTTP ${response.status}`,
      };
    }

    const payload = (await response.json()) as {
      choices?: Array<{ message?: { content?: string } }>;
    };
    const rawContent = payload.choices?.[0]?.message?.content;
    if (!rawContent) {
      return {
        plan: deterministicPlan,
        aiFallbackUsed: true,
        fallbackReason: 'OpenRouter returned empty content',
      };
    }

    const parsedJson = JSON.parse(rawContent) as unknown;
    const validated = OpenRouterSelectionSchema.safeParse(parsedJson);
    if (!validated.success) {
      return {
        plan: deterministicPlan,
        aiFallbackUsed: true,
        fallbackReason: 'OpenRouter response failed schema validation',
      };
    }

    // Verify all offeringIds exist & preserve tier sums
    const updatedTiers: TierAllocation[] = deterministicPlan.tiers.map((existingTier) => {
      if (existingTier.allocatedInr <= 0) return existingTier;
      const aiTier = validated.data.tiers.find((t) => t.tier === existingTier.tier);
      if (!aiTier || aiTier.instruments.length === 0) return existingTier;

      const allValid = aiTier.instruments.every((inst) => {
        const off = offeringMap.get(inst.offeringId);
        return Boolean(off && off.isActive && off.tier === existingTier.tier);
      });
      if (!allValid) {
        throw new Error('AI selected an ineligible or unknown offering ID');
      }

      const sumAlloc = aiTier.instruments.reduce((s, i) => s + Math.round(i.allocatedInr), 0);
      if (Math.abs(sumAlloc - existingTier.allocatedInr) > Math.max(5, existingTier.allocatedInr * 0.01)) {
        throw new Error('AI tier allocation total mismatch');
      }

      const drift = existingTier.allocatedInr - sumAlloc;
      const enhancedInstruments: SelectedInstrument[] = aiTier.instruments.map((inst, idx) => {
        const offering = offeringMap.get(inst.offeringId)!;
        const pref = isPreferredByUser(offering, preferences);
        const badges: RationaleBadge[] = [];
        if (existingTier.tier === 1 && idx === 0 && deterministicPlan.basicNeedsReserveInr > 0) {
          badges.push('BASIC_NEEDS_RESERVE');
        }
        if (offering.isMldPreferred && existingTier.tier !== 3) badges.push('PREFERRED_MLD');
        if (offering.isSocialImpact) badges.push('SOCIAL_IMPACT_PRIORITY');
        if (pref.exact || pref.soft) badges.push('USER_PREFERENCE');

        return {
          offeringId: inst.offeringId,
          allocatedInr: Math.round(inst.allocatedInr) + (idx === 0 ? drift : 0),
          selectionMode: pref.exact || pref.soft ? 'USER_PREFERENCE' : 'AI_OPENROUTER',
          rationale: inst.rationale,
          badges,
        };
      });

      return {
        ...existingTier,
        instruments: enhancedInstruments,
      };
    });

    return {
      plan: {
        ...deterministicPlan,
        tiers: updatedTiers,
        updatedAt: new Date().toISOString(),
      },
      aiFallbackUsed: false,
    };
  } catch (err) {
    return {
      plan: deterministicPlan,
      aiFallbackUsed: true,
      fallbackReason:
        err instanceof Error ? err.message : 'OpenRouter request failed or timed out',
    };
  } finally {
    clearTimeout(timer);
  }
};
