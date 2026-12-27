import {
  InstrumentType,
  Offering,
  RiskLevel,
  TIER_META,
  TierId,
  UserPreferences,
} from '@/contracts/domain';
import { INSTRUMENT_FRIENDLY_META } from '@/components/ui';

export type TicketPreset =
  | 'ALL'
  | 'UNDER_1L'
  | 'UP_TO_1L'
  | 'UP_TO_10L'
  | 'UP_TO_50L'
  | 'INSTITUTIONAL_1CR';

export type LockinPreset = 'ANY' | 'NIL' | 'LE_18' | 'LE_24' | 'LE_36';

export interface MarketplaceFilters {
  q: string;
  tier: 'ALL' | TierId;
  ticketPreset: TicketPreset;
  risk: 'ALL' | RiskLevel;
  lockinPreset: LockinPreset;
  instrumentTypes: InstrumentType[]; // empty array = ALL categories
  partner: string; // 'ALL' or exact partner name
  socialImpactOnly: boolean;
  currency: 'ALL' | 'INR' | 'USD';
}

export const DEFAULT_MARKETPLACE_FILTERS: MarketplaceFilters = {
  q: '',
  tier: 'ALL',
  ticketPreset: 'ALL',
  risk: 'ALL',
  lockinPreset: 'ANY',
  instrumentTypes: [],
  partner: 'ALL',
  socialImpactOnly: false,
  currency: 'ALL',
};

export const TICKET_PRESET_OPTIONS: Array<{
  value: TicketPreset;
  label: string;
}> = [
  { value: 'ALL', label: 'All Tickets' },
  { value: 'UNDER_1L', label: 'Under ₹1 Lakh' },
  { value: 'UP_TO_1L', label: 'Up to ₹1 Lakh' },
  { value: 'UP_TO_10L', label: 'Up to ₹10 Lakh' },
  { value: 'UP_TO_50L', label: 'Up to ₹50 Lakh' },
  { value: 'INSTITUTIONAL_1CR', label: '₹1 Crore+' },
];

export const LOCKIN_PRESET_OPTIONS: Array<{
  value: LockinPreset;
  label: string;
}> = [
  { value: 'ANY', label: 'Any' },
  { value: 'NIL', label: 'Nil Lock-in (Liquid)' },
  { value: 'LE_18', label: '≤ 18 Months' },
  { value: 'LE_24', label: '≤ 24 Months' },
  { value: 'LE_36', label: '≤ 36 Months' },
];

export const RISK_FILTER_OPTIONS: Array<{
  value: 'ALL' | RiskLevel;
  label: string;
}> = [
  { value: 'ALL', label: 'All Risk Levels' },
  { value: 'ZERO_LOWEST', label: 'Zero / Lowest Risk' },
  { value: 'NEAR_ZERO', label: 'Near-Zero Risk' },
  { value: 'MODERATE_CREDIT', label: 'Performing Credit' },
  { value: 'HIGH', label: 'High Risk (Surplus)' },
];

export const ALL_INSTRUMENT_TYPES: InstrumentType[] = [
  'PP_MLD',
  'MUTUAL_FUND',
  'SOCIAL_IMPACT_DEBT',
  'SIF',
  'DEBT_PMS_AIF',
  'REAL_ASSETS_INFRA',
  'COMMODITIES',
  'PERFORMING_CREDIT',
  'EQUITY_PMS_AIF',
  'SINGLE_STOCK_MLD',
  'GLOBAL_USD',
];

/**
 * Preset cross-category mix:
 * Abans PP-MLD vs Northern Arc Social Impact Debt vs Centricity/NJ Mutual Fund vs Equity PMS
 */
export const POPULAR_CROSS_CATEGORY_MIX_IDS = [
  'abans-mld-series-175',
  'northern-arc-money-market-alpha-fund',
  'mf-kotak-equity-arbitrage-nj-centricity',
  'motilal-oswal-founders-pms',
] as const;

const USD_TO_INR_REFERENCE = 85;

export function getEffectiveInrTicket(offering: Offering): number {
  return offering.currency === 'USD'
    ? offering.minTicket * USD_TO_INR_REFERENCE
    : offering.minTicket;
}

export function matchesTicketPreset(offering: Offering, preset: TicketPreset): boolean {
  if (preset === 'ALL') return true;
  // MLDs show up across all Ticket Size categories
  if (offering.instrumentType === 'PP_MLD' || offering.instrumentType === 'SINGLE_STOCK_MLD') {
    return true;
  }
  const inrTicket = getEffectiveInrTicket(offering);
  switch (preset) {
    case 'UNDER_1L':
      return inrTicket < 100_000;
    case 'UP_TO_1L':
      return inrTicket <= 100_000;
    case 'UP_TO_10L':
      return inrTicket <= 1_000_000;
    case 'UP_TO_50L':
      return inrTicket <= 5_000_000;
    case 'INSTITUTIONAL_1CR':
      return inrTicket >= 10_000_000;
    default:
      return true;
  }
}

export function matchesLockinPreset(offering: Offering, preset: LockinPreset): boolean {
  switch (preset) {
    case 'ANY':
      return true;
    case 'NIL':
      return offering.lockinMonths === 0;
    case 'LE_18':
      return offering.lockinMonths <= 18;
    case 'LE_24':
      return offering.lockinMonths <= 24;
    case 'LE_36':
      return offering.lockinMonths <= 36;
    default:
      return true;
  }
}

export function applyMarketplaceFilters(
  catalog: Offering[],
  filters: MarketplaceFilters
): Offering[] {
  const query = filters.q.trim().toLowerCase();

  return catalog.filter((o) => {
    if (!o.isActive) return false;
    if (filters.tier !== 'ALL' && o.tier !== filters.tier) return false;
    if (!matchesTicketPreset(o, filters.ticketPreset)) return false;
    if (filters.risk !== 'ALL' && o.riskLevel !== filters.risk) return false;
    if (!matchesLockinPreset(o, filters.lockinPreset)) return false;
    if (
      filters.instrumentTypes.length > 0 &&
      !filters.instrumentTypes.includes(o.instrumentType)
    ) {
      return false;
    }
    if (filters.partner !== 'ALL' && o.partner !== filters.partner) return false;
    if (filters.socialImpactOnly && !o.isSocialImpact) return false;
    if (filters.currency !== 'ALL' && o.currency !== filters.currency) return false;

    if (query) {
      const haystack = [
        o.name,
        o.partner,
        o.subCategory ?? '',
        o.strategyThesis ?? '',
        INSTRUMENT_FRIENDLY_META[o.instrumentType]?.label ?? '',
      ]
        .join(' ')
        .toLowerCase();
      if (!haystack.includes(query)) return false;
    }

    return true;
  });
}

export function countActiveFilters(filters: MarketplaceFilters): number {
  let count = 0;
  if (filters.q.trim() !== '') count += 1;
  if (filters.tier !== 'ALL') count += 1;
  if (filters.ticketPreset !== 'ALL') count += 1;
  if (filters.risk !== 'ALL') count += 1;
  if (filters.lockinPreset !== 'ANY') count += 1;
  if (filters.instrumentTypes.length > 0) count += 1;
  if (filters.partner !== 'ALL') count += 1;
  if (filters.socialImpactOnly) count += 1;
  if (filters.currency !== 'ALL') count += 1;
  return count;
}

export function explainZeroMatchFilters(filters: MarketplaceFilters): string {
  const reasons: string[] = [];

  if (
    (filters.ticketPreset === 'UNDER_1L' || filters.ticketPreset === 'UP_TO_1L') &&
    filters.socialImpactOnly
  ) {
    reasons.push(
      'Northern Arc Social Impact Debt & Performing Credit AIFs carry SEBI Category II/III ₹1 Crore minimums, whereas your Ticket Size filter is capped at ₹1 Lakh or below.'
    );
  } else if (
    (filters.ticketPreset === 'UNDER_1L' ||
      filters.ticketPreset === 'UP_TO_1L' ||
      filters.ticketPreset === 'UP_TO_10L') &&
    filters.instrumentTypes.length > 0 &&
    filters.instrumentTypes.every(
      (t) =>
        t === 'EQUITY_PMS_AIF' ||
        t === 'DEBT_PMS_AIF' ||
        t === 'PERFORMING_CREDIT' ||
        t === 'SOCIAL_IMPACT_DEBT'
    )
  ) {
    const typeLabels = filters.instrumentTypes
      .map((t) => INSTRUMENT_FRIENDLY_META[t].label)
      .join(', ');
    reasons.push(
      `${typeLabels} strategies require SEBI statutory minimums of ₹50 Lakh (PMS) to ₹1 Crore (AIF), which is above your selected ticket ceiling.`
    );
  }

  if (filters.currency === 'USD' && (filters.ticketPreset === 'UNDER_1L' || filters.ticketPreset === 'UP_TO_1L')) {
    reasons.push(
      'Global / GIFT City USD sleeves start from USD 10,000–150,000, so they sit above sub-₹1 Lakh INR ticket brackets.'
    );
  }

  if (filters.tier !== 'ALL' && filters.risk !== 'ALL') {
    reasons.push(
      `Filtering for ${TIER_META[filters.tier].name} together with "${
        RISK_FILTER_OPTIONS.find((r) => r.value === filters.risk)?.label ?? filters.risk
      }" leaves no overlapping strategies.`
    );
  }

  if (filters.partner !== 'ALL') {
    reasons.push(`Partner filter "${filters.partner}" has no active match with the other active constraints.`);
  }

  if (filters.q.trim() !== '') {
    reasons.push(`Search phrase "${filters.q.trim()}" didn't match any offering under your current filters.`);
  }

  if (reasons.length === 0) {
    const activeParts: string[] = [];
    if (filters.ticketPreset !== 'ALL') {
      const label = TICKET_PRESET_OPTIONS.find((t) => t.value === filters.ticketPreset)?.label;
      if (label) activeParts.push(`Ticket Size (${label})`);
    }
    if (filters.lockinPreset !== 'ANY') {
      const label = LOCKIN_PRESET_OPTIONS.find((l) => l.value === filters.lockinPreset)?.label;
      if (label) activeParts.push(`Horizon (${label})`);
    }
    if (filters.instrumentTypes.length > 0) {
      const labels = filters.instrumentTypes
        .map((t) => INSTRUMENT_FRIENDLY_META[t].label)
        .join(', ');
      activeParts.push(`Instrument (${labels})`);
    }
    if (filters.socialImpactOnly) {
      activeParts.push('Social Impact Priority');
    }
    return `Combining ${activeParts.join(' + ') || 'these narrow filters'} excluded every catalog strategy. Widen your ticket size or switch directly to accessible Mutual Funds & Principal-Protected MLDs.`;
  }

  return reasons.join(' ');
}

const RISK_ORDER: Record<RiskLevel, number> = {
  ZERO_LOWEST: 0,
  NEAR_ZERO: 1,
  MODERATE_CREDIT: 2,
  HIGH: 3,
};

/**
 * Selects strictly ONE recommended/lowest-risk foundation column to highlight
 * with `.comparison-table-col-highlight` per zeroinvest-brand v2.0.
 */
export function pickHighlightedComparisonId(
  items: Offering[],
  preferences: UserPreferences
): string | null {
  if (items.length === 0) return null;
  const sorted = [...items].sort((a, b) => {
    const riskDiff = RISK_ORDER[a.riskLevel] - RISK_ORDER[b.riskLevel];
    if (riskDiff !== 0) return riskDiff;

    const aSaved = preferences.preferredOfferingIds.includes(a.id) ? 1 : 0;
    const bSaved = preferences.preferredOfferingIds.includes(b.id) ? 1 : 0;
    if (aSaved !== bSaved) return bSaved - aSaved;

    if (a.isMldPreferred !== b.isMldPreferred) return a.isMldPreferred ? -1 : 1;
    if (a.isSocialImpact !== b.isSocialImpact) return a.isSocialImpact ? -1 : 1;

    return getEffectiveInrTicket(a) - getEffectiveInrTicket(b);
  });

  return sorted[0]?.id ?? null;
}

export function countUserPreferences(prefs: UserPreferences): number {
  return (
    prefs.preferredOfferingIds.length +
    prefs.preferredInstrumentTypes.length +
    prefs.preferredPartners.length
  );
}
