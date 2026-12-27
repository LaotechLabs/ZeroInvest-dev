import fs from 'node:fs';
import path from 'node:path';
import { createClient } from '@supabase/supabase-js';
import {
  HistoricalReturns,
  InstrumentType,
  MfDistributionChannel,
  Offering,
  OfferingSchema,
  RiskLevel,
  TIER_META,
  TierId,
} from '../../src/contracts/domain';
import { SEED_OFFERINGS } from '../../src/contracts/mocks';

export const DEFAULT_PARTNERS_DATA_DIR =
  '/Users/divyam/.gemini/antigravity/brain/766b3342-5f42-4316-bc13-b979943bd735/scratch/analysis';

export const DEFAULT_OUTPUT_JSON_PATH = path.resolve(
  process.cwd(),
  'src/data/verified-offerings.json'
);

export const KNOWN_PARTNER_FILES = [
  'abans_aionios.json',
  'dezerv.json',
  'itus_jioblackrock.json',
  'centricity.json',
  'nj.json',
  'northern_arc.json',
] as const;

export interface RawPartnerFund {
  id?: string;
  name?: string;
  partner?: string | null;
  amc?: string | null;
  instrumentType?: string | null;
  subCategory?: string | null;
  asOfDate?: string | null;
  aumCr?: number | null;
  minInvestment?: string | number | null;
  benchmark?: string | null;
  feeStructure?: string | null;
  amfiSchemeCode?: string | null;
  latestNav?: number | null;
  conflict?: boolean;
  hasConflict?: boolean;
  returns?: {
    '1M'?: number | null;
    '3M'?: number | null;
    '6M'?: number | null;
    '1Y'?: number | null;
    '2Y'?: number | null;
    '3Y'?: number | null;
    '5Y'?: number | null;
    SI?: number | null;
  } | null;
  strategyThesis?: string | null;
  pros?: string[] | null;
  risks?: string[] | null;
  sourceFile?: string | null;
}

export interface SkippedPartnerEntry {
  id: string;
  name: string;
  sourceFile: string;
  reason:
    | 'DUPLICATE_OF_PITCH_DECK_SEED'
    | 'MISSING_TRAILING_RETURNS'
    | 'MISSING_PARTNER_OR_MIN_TICKET'
    | 'CROSS_PARTNER_METRIC_CONFLICT'
    | 'SCHEMA_VALIDATION_FAILED';
  detail: string;
}

export interface IngestPartnersResult {
  offerings: Offering[];
  skipped: SkippedPartnerEntry[];
  stats: {
    seedCount: number;
    ingestedAdditionalNonMfCount: number;
    ingestedAdditionalMfCount: number;
    totalVerifiedCount: number;
    skippedCount: number;
    upsertedToSupabase: boolean;
  };
}

const MONTH_LAST_DAY: Record<string, { month: string; lastDay: string }> = {
  jan: { month: '01', lastDay: '31' },
  january: { month: '01', lastDay: '31' },
  feb: { month: '02', lastDay: '28' },
  february: { month: '02', lastDay: '28' },
  mar: { month: '03', lastDay: '31' },
  march: { month: '03', lastDay: '31' },
  apr: { month: '04', lastDay: '30' },
  april: { month: '04', lastDay: '30' },
  may: { month: '05', lastDay: '31' },
  jun: { month: '06', lastDay: '30' },
  june: { month: '06', lastDay: '30' },
  jul: { month: '07', lastDay: '31' },
  july: { month: '07', lastDay: '31' },
  aug: { month: '08', lastDay: '31' },
  august: { month: '08', lastDay: '31' },
  sep: { month: '09', lastDay: '30' },
  sept: { month: '09', lastDay: '30' },
  september: { month: '09', lastDay: '30' },
  oct: { month: '10', lastDay: '31' },
  october: { month: '10', lastDay: '31' },
  nov: { month: '11', lastDay: '30' },
  november: { month: '11', lastDay: '30' },
  dec: { month: '12', lastDay: '31' },
  december: { month: '12', lastDay: '31' },
};

const KNOWN_AMFI_SCHEME_CODES: Record<string, string> = {
  'hdfc large cap': '119063',
  'nippon india large cap': '118632',
  'icici prudential bluechip': '120586',
  'icici prudential large cap': '120586',
  'invesco india largecap': '120348',
  'bandhan large cap': '118482',
  'hdfc flexi cap': '118955',
  'parag parikh flexi cap': '122639',
  'jm flexicap': '120492',
  'hdfc mid cap opportunities': '118989',
  'motilal oswal midcap': '127042',
  'nippon india growth': '118668',
  'invesco india midcap': '120354',
  'nippon india small cap': '118778',
  'bandhan small cap': '147946',
  'quant small cap': '120828',
  'nippon india multi cap': '118650',
  'icici prudential multi asset': '120334',
  'nippon india multi asset allocation': '148490',
  'hdfc balanced advantage': '118968',
  'icici prudential balanced advantage': '120377',
  'nj balanced advantage': '149247',
  'nj flexi cap': '151912',
  'kotak equity arbitrage': '119771',
  'invesco india arbitrage': '120339',
  'sbi arbitrage opportunities': '119835',
  'hdfc liquid': '119091',
  'icici prudential short term': '120594',
  'hdfc corporate bond': '119099',
};

export function normalizeAsOfDate(raw?: string | null): string {
  if (!raw || !raw.trim()) {
    return '2026-11-30';
  }
  const s = raw.trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) {
    return s;
  }
  // e.g. "30 Nov 2026" or "16 Dec 2026"
  const dmy = s.match(/^(\d{1,2})\s+([A-Za-z]+)\s+(\d{4})$/);
  if (dmy) {
    const day = dmy[1].padStart(2, '0');
    const m = MONTH_LAST_DAY[dmy[2].toLowerCase()];
    if (m) return `${dmy[3]}-${m.month}-${day}`;
  }
  // e.g. "Nov 2026" or "October 2026"
  const my = s.match(/^([A-Za-z]+)\s+(\d{4})$/);
  if (my) {
    const m = MONTH_LAST_DAY[my[1].toLowerCase()];
    if (m) return `${my[2]}-${m.month}-${m.lastDay}`;
  }
  return '2026-11-30';
}

export function parseMinTicket(
  raw?: string | number | null
): { minTicket: number; currency: 'INR' | 'USD' } | null {
  if (typeof raw === 'number' && Number.isFinite(raw) && raw > 0) {
    return { minTicket: raw, currency: 'INR' };
  }
  if (typeof raw !== 'string' || !raw.trim()) {
    return null;
  }
  const s = raw.trim();
  const isUsd = /us\$|usd|\$/i.test(s) && !/₹/.test(s.split('(')[0]);

  if (isUsd) {
    const usdMatch = s.match(/(?:us\$|usd|\$)\s*([\d,]+(?:\.\d+)?)\s*(k|m|mio)?/i);
    if (!usdMatch) return null;
    let val = Number(usdMatch[1].replace(/,/g, ''));
    const unit = (usdMatch[2] ?? '').toLowerCase();
    if (unit === 'k') val *= 1_000;
    if (unit === 'm' || unit === 'mio') val *= 1_000_000;
    return val > 0 ? { minTicket: Math.round(val), currency: 'USD' } : null;
  }

  const crMatch = s.match(/([\d,]+(?:\.\d+)?)\s*(?:cr|crore|crores)\b/i);
  if (crMatch) {
    const val = Number(crMatch[1].replace(/,/g, '')) * 10_000_000;
    return val > 0 ? { minTicket: Math.round(val), currency: 'INR' } : null;
  }

  const lakhMatch = s.match(/([\d,]+(?:\.\d+)?)\s*(?:l|lac|lacs|lakh|lakhs)\b/i);
  if (lakhMatch) {
    const val = Number(lakhMatch[1].replace(/,/g, '')) * 100_000;
    return val > 0 ? { minTicket: Math.round(val), currency: 'INR' } : null;
  }

  const numMatch = s.match(/₹?\s*([\d,]+(?:\.\d+)?)/);
  if (numMatch) {
    const val = Number(numMatch[1].replace(/,/g, ''));
    return val > 0 ? { minTicket: Math.round(val), currency: 'INR' } : null;
  }

  return null;
}

export function normalizeStrategyKey(name: string): string {
  return name
    .toLowerCase()
    .replace(/\([^)]*(?:via\s+(?:centricity|nj)|vcc\s+sub-fund|gold,\s*silver|nri|large\s*&\s*mid\s*cap)[^)]*\)/gi, ' ')
    .replace(/\(centricity\s*&?\s*nj\)|\(centricity\)|\(nj\)/gi, ' ')
    .replace(/\babsl\b/g, 'aditya birla sun life')
    .replace(/\baditya birla sl\b/g, 'aditya birla sun life')
    .replace(/\bicici pru(?:dential)?\b/g, 'icici prudential')
    .replace(/\bwhite\s*oak\b/g, 'whiteoak')
    .replace(/\bmotilal oswal\b/g, 'motilal oswal')
    .replace(/\bindian entrepreneur portfolio\s*\(iep\)/g, 'indian entrepreneur')
    .replace(/\biep\b/g, 'indian entrepreneur')
    .replace(/\ball[\s-]*weather\s+fundamental\s+value/g, 'fundamental value')
    .replace(/\bconstellation\s+of\s+sif/g, 'csif curated')
    .replace(/\bstrategic\s+holdings\s+in\s+natural\s+elements\s*\(shine\)/g, 'shine commodities')
    .replace(/\bshine\s+strategy/g, 'shine commodities')
    .replace(/\brule[\s-]*based\s+equity\b/g, ' ')
    .replace(/\bshort[\s-]*term\b/g, ' ')
    .replace(
      /\b(fund|pms|aif|sif|mld|strategy|portfolio|approach|scheme|cat\s*iii|cat\s*ii|category\s*iii|category\s*ii|regular|direct|plan|growth|gr|capital|management|managers|asset|private|limited|ltd|llp|amc)\b/g,
      ' '
    )
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

export function canonicalizePartnerName(
  rawAmc?: string | null,
  rawPartner?: string | null,
  isMf = false
): string {
  const source = (rawAmc && rawAmc.trim() ? rawAmc : rawPartner ?? '').trim();
  if (!source) return '';

  const lower = source.toLowerCase();
  if (lower.includes('northern arc')) return 'Northern Arc';
  if (lower.includes('abans')) return 'Abans';
  if (lower.includes('aionios')) return 'Aionios';
  if (lower.includes('dezerv')) return 'Dezerv';
  if (lower.includes('jioblackrock') || lower.includes('jio blackrock')) return 'JioBlackRock';
  if (lower.includes('itus')) return 'ITUS Capital';
  if (lower.includes('motilal oswal')) return isMf ? 'Motilal Oswal MF' : 'Motilal Oswal';
  if (lower.includes('alchemy')) return 'Alchemy Capital';
  if (lower.includes('abakkus')) return 'Abakkus';
  if (lower.includes('ask ')) return 'ASK Investment Managers';
  if (lower.includes('white oak') || lower.includes('whiteoak')) return 'White Oak Capital';
  if (lower.includes('aditya birla') || lower.includes('absl')) {
    return isMf ? 'Aditya Birla Sun Life MF' : 'Aditya Birla Sun Life';
  }
  if (lower.includes('icici pru')) {
    return isMf ? 'ICICI Prudential MF' : 'ICICI Prudential';
  }
  if (lower.includes('hdfc')) return isMf ? 'HDFC Mutual Fund' : 'HDFC AMC';
  if (lower.includes('kotak')) return isMf ? 'Kotak Mutual Fund' : 'Kotak';
  if (lower.includes('sbi')) return isMf ? 'SBI Mutual Fund' : 'SBI';
  if (lower.includes('nippon')) return isMf ? 'Nippon India MF' : 'Nippon India';
  if (lower.includes('bandhan')) return isMf ? 'Bandhan Mutual Fund' : 'Bandhan';
  if (lower.includes('invesco')) return isMf ? 'Invesco Mutual Fund' : 'Invesco';
  if (lower.includes('parag parikh') || lower.includes('ppfas')) return 'PPFAS Mutual Fund';
  if (lower.startsWith('nj')) return isMf ? 'NJ Mutual Fund' : 'NJ Asset Management';
  if (lower.includes('buoyant')) return 'Buoyant Capital';
  if (lower.includes('carnelian')) return 'Carnelian';
  if (lower.includes('sageone')) return 'SageOne';
  if (lower.includes('unifi')) return 'UNIFI Capital';
  if (lower.includes('sundaram')) return isMf ? 'Sundaram Mutual Fund' : 'Sundaram Alternates';
  if (lower.includes('edelweiss')) return isMf ? 'Edelweiss Mutual Fund' : 'Edelweiss';

  if (isMf && !/mutual fund|\bmf\b/i.test(source)) {
    return `${source} Mutual Fund`;
  }
  return source
    .replace(/\s*(Private Limited|Pvt\.?\s*Ltd\.?|Limited|Ltd\.?|LLP)\s*$/i, '')
    .trim();
}

export function extractHistoricalReturns(raw?: RawPartnerFund['returns']): HistoricalReturns {
  const out: HistoricalReturns = {};
  if (!raw) return out;
  if (typeof raw['1Y'] === 'number' && Number.isFinite(raw['1Y'])) out.y1 = raw['1Y'];
  if (typeof raw['3Y'] === 'number' && Number.isFinite(raw['3Y'])) out.y3 = raw['3Y'];
  if (typeof raw['5Y'] === 'number' && Number.isFinite(raw['5Y'])) out.y5 = raw['5Y'];
  if (typeof raw.SI === 'number' && Number.isFinite(raw.SI)) out.si = raw.SI;
  return out;
}

export function hasVerifiedTrailingReturns(hist: HistoricalReturns): boolean {
  return (
    hist.y1 !== undefined ||
    hist.y3 !== undefined ||
    hist.y5 !== undefined ||
    hist.si !== undefined
  );
}

export function hasCrossPartnerReturnConflict(
  a: HistoricalReturns,
  b: HistoricalReturns,
  thresholdPctPoints = 2.0
): boolean {
  const keys: Array<keyof HistoricalReturns> = ['y1', 'y3', 'y5', 'si'];
  for (const key of keys) {
    const va = a[key];
    const vb = b[key];
    if (va !== undefined && vb !== undefined && Math.abs(va - vb) > thresholdPctPoints) {
      return true;
    }
  }
  return false;
}

function classifyMutualFundTier(subCategory: string): {
  tier: TierId;
  riskLevel: RiskLevel;
  expectedReturnMin: number;
  expectedReturnMax: number;
} {
  const sub = subCategory.toLowerCase();
  if (
    sub.includes('arbitrage') ||
    sub.includes('liquid') ||
    sub.includes('overnight') ||
    sub.includes('short duration') ||
    sub.includes('corporate bond') ||
    sub.includes('money market') ||
    sub.includes('ultra short')
  ) {
    return {
      tier: 1,
      riskLevel: 'ZERO_LOWEST',
      expectedReturnMin: 0.07,
      expectedReturnMax: 0.085,
    };
  }

  if (
    sub.includes('balanced advantage') ||
    sub.includes('multi asset') ||
    sub.includes('multi-asset') ||
    sub.includes('hybrid') ||
    sub.includes('equity savings') ||
    sub.includes('gold') ||
    sub.includes('silver')
  ) {
    return {
      tier: 2,
      riskLevel: 'NEAR_ZERO',
      expectedReturnMin: 0.1,
      expectedReturnMax: 0.145,
    };
  }

  return {
    tier: 3,
    riskLevel: 'HIGH',
    expectedReturnMin: 0.15,
    expectedReturnMax: 0.23,
  };
}

function classifyPartnerStrategy(
  fund: RawPartnerFund,
  currency: 'INR' | 'USD',
  partnerName: string
): {
  tier: TierId;
  instrumentType: InstrumentType;
  riskLevel: RiskLevel;
  isMldPreferred: boolean;
  isSocialImpact: boolean;
  lockinMonths: number;
} {
  const rawType = (fund.instrumentType ?? '').toUpperCase();
  const sub = (fund.subCategory ?? '').toLowerCase();
  const nameLower = (fund.name ?? '').toLowerCase();
  const isNorthernArc = partnerName.toLowerCase().includes('northern arc');

  if (rawType === 'MLD') {
    const isPp =
      sub.includes('principal protected') ||
      sub.includes('principal-protected') ||
      nameLower.includes('pp mld') ||
      nameLower.includes('pp-mld') ||
      nameLower.includes('dual advantage');
    if (isPp) {
      const isTier2Booster = sub.includes('150%') || nameLower.includes('maximizer');
      return {
        tier: isTier2Booster ? 2 : 1,
        instrumentType: 'PP_MLD',
        riskLevel: isTier2Booster ? 'NEAR_ZERO' : 'ZERO_LOWEST',
        isMldPreferred: true,
        isSocialImpact: isNorthernArc,
        lockinMonths: isTier2Booster ? 24 : 18,
      };
    }
    return {
      tier: 3,
      instrumentType: 'SINGLE_STOCK_MLD',
      riskLevel: 'HIGH',
      isMldPreferred: false,
      isSocialImpact: isNorthernArc,
      lockinMonths: 30,
    };
  }

  if (rawType === 'SIF') {
    return {
      tier: 1,
      instrumentType: 'SIF',
      riskLevel: 'ZERO_LOWEST',
      isMldPreferred: false,
      isSocialImpact: isNorthernArc,
      lockinMonths: 0,
    };
  }

  if (currency === 'USD' || sub.includes('offshore') || sub.includes('gift city')) {
    const isArbitrage = sub.includes('arbitrage') || nameLower.includes('arbitrage');
    return {
      tier: isArbitrage ? 2 : 3,
      instrumentType: 'GLOBAL_USD',
      riskLevel: isArbitrage ? 'NEAR_ZERO' : 'HIGH',
      isMldPreferred: false,
      isSocialImpact: isNorthernArc,
      lockinMonths: isArbitrage ? 0 : 12,
    };
  }

  if (
    sub.includes('debt') ||
    sub.includes('credit') ||
    sub.includes('liquid') ||
    nameLower.includes('credit') ||
    nameLower.includes('liquid')
  ) {
    const isShortVault =
      sub.includes('short term') ||
      sub.includes('money market') ||
      sub.includes('liquid') ||
      rawType === 'PMS';
    if (isNorthernArc) {
      return {
        tier: isShortVault ? 1 : 2,
        instrumentType: isShortVault ? 'SOCIAL_IMPACT_DEBT' : 'PERFORMING_CREDIT',
        riskLevel: isShortVault ? 'ZERO_LOWEST' : 'MODERATE_CREDIT',
        isMldPreferred: false,
        isSocialImpact: true,
        lockinMonths: isShortVault ? 1 : 24,
      };
    }
    return {
      tier: isShortVault ? 1 : 2,
      instrumentType: isShortVault ? 'DEBT_PMS_AIF' : 'PERFORMING_CREDIT',
      riskLevel: isShortVault ? 'ZERO_LOWEST' : 'MODERATE_CREDIT',
      isMldPreferred: false,
      isSocialImpact: false,
      lockinMonths: rawType === 'AIF' ? 24 : 0,
    };
  }

  if (sub.includes('hybrid')) {
    return {
      tier: 2,
      instrumentType: 'EQUITY_PMS_AIF',
      riskLevel: 'NEAR_ZERO',
      isMldPreferred: false,
      isSocialImpact: isNorthernArc,
      lockinMonths: 0,
    };
  }

  return {
    tier: 3,
    instrumentType: 'EQUITY_PMS_AIF',
    riskLevel: 'HIGH',
    isMldPreferred: false,
    isSocialImpact: isNorthernArc,
    lockinMonths: rawType === 'AIF' ? 12 : 0,
  };
}

function deriveExpectedReturnBounds(
  tier: TierId,
  hist: HistoricalReturns,
  currency: 'INR' | 'USD'
): { expectedReturnMin: number; expectedReturnMax: number | null } {
  const anchorPct = hist.y3 ?? hist.si ?? hist.y5 ?? hist.y1;
  const meta = TIER_META[tier];

  if (currency === 'USD') {
    const base = anchorPct !== undefined ? Math.max(0.06, Math.min(0.22, anchorPct / 100)) : 0.08;
    return {
      expectedReturnMin: Number(Math.max(0.06, base - 0.005).toFixed(4)),
      expectedReturnMax: Number(Math.min(0.25, base + 0.025).toFixed(4)),
    };
  }

  if (anchorPct === undefined) {
    return {
      expectedReturnMin: meta.targetMin,
      expectedReturnMax: meta.targetMax ?? 0.24,
    };
  }

  const rate = anchorPct / 100;
  if (tier === 1) {
    const min = Math.max(0.065, Math.min(0.115, rate - 0.005));
    const max = Math.max(min + 0.008, Math.min(0.135, rate + 0.01));
    return {
      expectedReturnMin: Number(min.toFixed(4)),
      expectedReturnMax: Number(max.toFixed(4)),
    };
  }
  if (tier === 2) {
    const min = Math.max(0.095, Math.min(0.15, rate - 0.01));
    const max = Math.max(min + 0.02, Math.min(0.185, rate + 0.02));
    return {
      expectedReturnMin: Number(min.toFixed(4)),
      expectedReturnMax: Number(max.toFixed(4)),
    };
  }

  const min = Math.max(0.13, Math.min(0.22, rate > 0.14 ? rate - 0.02 : 0.14));
  const max = Math.max(min + 0.04, Math.min(0.3, Math.max(0.2, rate + 0.03)));
  return {
    expectedReturnMin: Number(min.toFixed(4)),
    expectedReturnMax: Number(max.toFixed(4)),
  };
}

function lookupAmfiSchemeCode(name: string, explicitCode?: string | null): string | undefined {
  if (explicitCode && explicitCode.trim()) return explicitCode.trim();
  const norm = normalizeStrategyKey(name);
  for (const [pattern, code] of Object.entries(KNOWN_AMFI_SCHEME_CODES)) {
    if (norm.includes(pattern)) {
      return code;
    }
  }
  return undefined;
}

function discoverPartnerJsonFiles(sourceDir?: string): string[] {
  if (!sourceDir || !fs.existsSync(sourceDir)) {
    return [];
  }
  const entries = fs.readdirSync(sourceDir);
  const knownSet = new Set<string>(KNOWN_PARTNER_FILES);
  const prioritized = KNOWN_PARTNER_FILES.filter((f) => entries.includes(f)).map((f) =>
    path.join(sourceDir, f)
  );

  // Also allow custom fixture .json files when --source-dir points to a test fixture directory
  const extras = entries
    .filter(
      (f) =>
        f.endsWith('.json') &&
        !knownSet.has(f) &&
        !f.startsWith('high_risk_') &&
        f !== 'web_raw_summary.json'
    )
    .sort()
    .map((f) => path.join(sourceDir, f));

  return [...prioritized, ...extras];
}

export function buildVerifiedOfferingsCatalog(options?: {
  sourceDir?: string;
}): Omit<IngestPartnersResult, 'stats'> & {
  stats: Omit<IngestPartnersResult['stats'], 'upsertedToSupabase'>;
} {
  const sourceDir = options?.sourceDir ?? DEFAULT_PARTNERS_DATA_DIR;
  const skipped: SkippedPartnerEntry[] = [];

  // 1. Seed catalog from Pitch Deck + core Northern Arc + core Centricity/NJ MFs
  const verifiedMap = new Map<string, Offering>();
  const seedNormalizedKeys = new Set<string>();

  for (const seed of SEED_OFFERINGS) {
    const normalized: Offering = {
      ...seed,
      isSocialImpact:
        seed.isSocialImpact || seed.partner.toLowerCase().includes('northern arc'),
      isMldPreferred:
        seed.instrumentType === 'PP_MLD' ? true : seed.isMldPreferred,
      asOfDate: normalizeAsOfDate(seed.asOfDate),
    };
    const parsed = OfferingSchema.parse(normalized);
    verifiedMap.set(parsed.id, parsed);
    seedNormalizedKeys.add(normalizeStrategyKey(parsed.name));
  }

  const jsonFiles = discoverPartnerJsonFiles(sourceDir);
  interface AnnotatedRaw {
    fund: RawPartnerFund;
    fileBase: string;
    distributorChannel?: 'CENTRICITY' | 'NJ';
  }
  const rawRecords: AnnotatedRaw[] = [];

  for (const filePath of jsonFiles) {
    const fileBase = path.basename(filePath);
    try {
      const parsedJson = JSON.parse(fs.readFileSync(filePath, 'utf8')) as {
        funds?: RawPartnerFund[];
      };
      const funds = Array.isArray(parsedJson.funds) ? parsedJson.funds : [];
      const distributorChannel: 'CENTRICITY' | 'NJ' | undefined =
        fileBase === 'centricity.json'
          ? 'CENTRICITY'
          : fileBase === 'nj.json'
          ? 'NJ'
          : undefined;
      for (const fund of funds) {
        rawRecords.push({ fund, fileBase, distributorChannel });
      }
    } catch {
      // ignore unreadable non-partner JSON
    }
  }

  // Separate Mutual Funds vs PMS/AIF/SIF/MLD partner strategies
  const nonMfCandidates = rawRecords.filter(
    (r) => (r.fund.instrumentType ?? '').toUpperCase() !== 'MF'
  );
  const mfCandidates = rawRecords.filter(
    (r) => (r.fund.instrumentType ?? '').toUpperCase() === 'MF'
  );

  // 2. Pre-scan non-MF strategies for cross-partner conflicts (scoped by wrapper family PMS/AIF/SIF/MLD)
  const nonMfByNormKey = new Map<string, AnnotatedRaw[]>();
  for (const item of nonMfCandidates) {
    const name = (item.fund.name ?? '').trim();
    if (!name) continue;
    const wrapper = (item.fund.instrumentType ?? 'OTHER').toUpperCase();
    const key = `${wrapper}:${normalizeStrategyKey(name)}`;
    const list = nonMfByNormKey.get(key) ?? [];
    list.push(item);
    nonMfByNormKey.set(key, list);
  }

  const conflictedKeys = new Set<string>();
  for (const [key, group] of nonMfByNormKey.entries()) {
    if (group.some((g) => Boolean(g.fund.conflict || g.fund.hasConflict))) {
      conflictedKeys.add(key);
      continue;
    }
    if (group.length > 1) {
      for (let i = 0; i < group.length; i++) {
        for (let j = i + 1; j < group.length; j++) {
          const histA = extractHistoricalReturns(group[i].fund.returns);
          const histB = extractHistoricalReturns(group[j].fund.returns);
          if (hasCrossPartnerReturnConflict(histA, histB)) {
            conflictedKeys.add(key);
          }
        }
      }
    }
  }

  let ingestedAdditionalNonMfCount = 0;
  const processedNonMfKeys = new Set<string>();

  for (const item of nonMfCandidates) {
    const { fund, fileBase, distributorChannel } = item;
    const rawId = (fund.id ?? '').trim();
    const rawName = (fund.name ?? '').trim();
    if (!rawId || !rawName) continue;

    const normKey = normalizeStrategyKey(rawName);
    const wrapperKey = `${(fund.instrumentType ?? 'OTHER').toUpperCase()}:${normKey}`;

    // Deduplicate against Pitch Deck seed catalog
    if (verifiedMap.has(rawId) || seedNormalizedKeys.has(normKey)) {
      skipped.push({
        id: rawId,
        name: rawName,
        sourceFile: fund.sourceFile ?? fileBase,
        reason: 'DUPLICATE_OF_PITCH_DECK_SEED',
        detail: 'Already represented in authoritative ZeroInvest Pitch Deck seed catalog.',
      });
      continue;
    }

    // Check explicit or detected cross-partner return conflict
    if (conflictedKeys.has(wrapperKey)) {
      skipped.push({
        id: rawId,
        name: rawName,
        sourceFile: fund.sourceFile ?? fileBase,
        reason: 'CROSS_PARTNER_METRIC_CONFLICT',
        detail: 'Conflicting trailing returns across partner feeds; omitted per PDP 5.3 hygiene rule.',
      });
      continue;
    }

    // Deduplicate non-conflicting multi-distributor entries (keep fresher asOfDate)
    if (processedNonMfKeys.has(wrapperKey)) {
      continue;
    }

    const hist = extractHistoricalReturns(fund.returns);
    if (!hasVerifiedTrailingReturns(hist)) {
      skipped.push({
        id: rawId,
        name: rawName,
        sourceFile: fund.sourceFile ?? fileBase,
        reason: 'MISSING_TRAILING_RETURNS',
        detail: 'Missing verified 1Y/3Y/5Y/SI trailing return history; omitted per PDP 5.1 & 5.3.',
      });
      continue;
    }

    const partnerName = canonicalizePartnerName(fund.amc, fund.partner, false);
    const parsedTicket = parseMinTicket(fund.minInvestment);
    if (!partnerName || !parsedTicket) {
      skipped.push({
        id: rawId,
        name: rawName,
        sourceFile: fund.sourceFile ?? fileBase,
        reason: 'MISSING_PARTNER_OR_MIN_TICKET',
        detail: 'Missing verified partner or minimum investment ticket.',
      });
      continue;
    }

    // Pick freshest record if non-conflicting group has >1 entry
    const group = nonMfByNormKey.get(wrapperKey) ?? [item];
    const bestItem = [...group].sort((a, b) =>
      normalizeAsOfDate(b.fund.asOfDate).localeCompare(normalizeAsOfDate(a.fund.asOfDate))
    )[0];
    const chosenFund = bestItem.fund;
    const chosenHist = extractHistoricalReturns(chosenFund.returns);
    const chosenTicket = parseMinTicket(chosenFund.minInvestment) ?? parsedTicket;
    const chosenPartner = canonicalizePartnerName(chosenFund.amc, chosenFund.partner, false);

    const classification = classifyPartnerStrategy(
      chosenFund,
      chosenTicket.currency,
      chosenPartner
    );
    const bounds = deriveExpectedReturnBounds(
      classification.tier,
      chosenHist,
      chosenTicket.currency
    );

    const viaLabel =
      group.length > 1
        ? 'via Centricity & NJ'
        : bestItem.distributorChannel === 'CENTRICITY'
        ? 'via Centricity'
        : bestItem.distributorChannel === 'NJ'
        ? 'via NJ'
        : '';

    const displayName =
      viaLabel && !chosenFund.name!.toLowerCase().includes('via ')
        ? `${chosenFund.name!.trim()} (${viaLabel})`
        : chosenFund.name!.trim();

    const candidateOffering: Offering = {
      id: (chosenFund.id ?? rawId).trim(),
      name: displayName,
      partner: chosenPartner,
      tier: classification.tier,
      instrumentType: classification.instrumentType,
      currency: chosenTicket.currency,
      minTicket: chosenTicket.minTicket,
      expectedReturnMin: bounds.expectedReturnMin,
      expectedReturnMax: bounds.expectedReturnMax,
      historicalReturns: chosenHist,
      lockinMonths: classification.lockinMonths,
      liquidityNote:
        classification.lockinMonths > 0
          ? `${classification.lockinMonths}-month initial tenure/lock-in per partner terms.`
          : 'Open-ended strategy liquidity per partner disclosure.',
      riskLevel: classification.riskLevel,
      feeSummary:
        chosenFund.feeStructure && chosenFund.feeStructure !== 'Not disclosed in factsheet'
          ? chosenFund.feeStructure
          : `Standard SEBI ${(chosenFund.instrumentType ?? 'PMS').toUpperCase()} net-of-fees reporting`,
      taxSummary:
        classification.instrumentType === 'GLOBAL_USD'
          ? 'Offshore / LRS USD capital gains per applicable holding period'
          : (chosenFund.instrumentType ?? '').toUpperCase() === 'AIF'
          ? 'SEBI AIF category tax treatment (fund-level for Cat III; pass-through for Cat II)'
          : 'Investor-level direct demat capital gains & dividend/coupon taxation',
      isMldPreferred: classification.isMldPreferred,
      isSocialImpact: classification.isSocialImpact,
      subCategory: chosenFund.subCategory ?? undefined,
      strategyThesis: chosenFund.strategyThesis ?? undefined,
      benchmark: chosenFund.benchmark ?? undefined,
      aumCr: typeof chosenFund.aumCr === 'number' ? chosenFund.aumCr : undefined,
      returnMetric: chosenTicket.currency === 'USD' ? 'USD CAGR' : 'TWRR (CAGR)',
      pros: Array.isArray(chosenFund.pros) && chosenFund.pros.length > 0 ? chosenFund.pros : undefined,
      risks:
        Array.isArray(chosenFund.risks) && chosenFund.risks.length > 0 ? chosenFund.risks : undefined,
      asOfDate: normalizeAsOfDate(chosenFund.asOfDate),
      verifiedSource: `Partners Data (${bestItem.fileBase}${
        chosenFund.sourceFile ? ` · ${chosenFund.sourceFile}` : ''
      })`,
      isActive: true,
    };

    const validated = OfferingSchema.safeParse(candidateOffering);
    if (!validated.success) {
      skipped.push({
        id: rawId,
        name: rawName,
        sourceFile: chosenFund.sourceFile ?? fileBase,
        reason: 'SCHEMA_VALIDATION_FAILED',
        detail: validated.error.message,
      });
      continue;
    }

    verifiedMap.set(validated.data.id, validated.data);
    processedNonMfKeys.add(wrapperKey);
    ingestedAdditionalNonMfCount += 1;
  }

  // 3. Ingest & merge Centricity & NJ Mutual Funds across Tiers 1, 2, and 3
  const mfByNormKey = new Map<string, AnnotatedRaw[]>();
  for (const item of mfCandidates) {
    const name = (item.fund.name ?? '').trim();
    if (!name) continue;
    const key = normalizeStrategyKey(name);
    const list = mfByNormKey.get(key) ?? [];
    list.push(item);
    mfByNormKey.set(key, list);
  }

  let ingestedAdditionalMfCount = 0;

  for (const [normKey, group] of mfByNormKey.entries()) {
    if (seedNormalizedKeys.has(normKey)) {
      continue;
    }

    const sorted = [...group].sort((a, b) =>
      normalizeAsOfDate(b.fund.asOfDate).localeCompare(normalizeAsOfDate(a.fund.asOfDate))
    );
    const primary = sorted[0];
    const fund = primary.fund;
    const rawId = (fund.id ?? '').trim();
    const rawName = (fund.name ?? '').trim();
    if (!rawId || !rawName) continue;

    const hist = extractHistoricalReturns(fund.returns);
    if (!hasVerifiedTrailingReturns(hist)) {
      skipped.push({
        id: rawId,
        name: rawName,
        sourceFile: fund.sourceFile ?? primary.fileBase,
        reason: 'MISSING_TRAILING_RETURNS',
        detail: 'Mutual Fund missing trailing return metrics.',
      });
      continue;
    }

    const ticket = parseMinTicket(fund.minInvestment) ?? { minTicket: 5000, currency: 'INR' as const };
    const partnerName = canonicalizePartnerName(fund.amc, fund.partner, true);

    const channels = new Set<'CENTRICITY' | 'NJ'>();
    for (const g of group) {
      if (g.distributorChannel) channels.add(g.distributorChannel);
      else if ((g.fund.partner ?? '').toLowerCase().includes('centricity')) channels.add('CENTRICITY');
      else if ((g.fund.partner ?? '').toLowerCase().includes('nj')) channels.add('NJ');
    }

    const mfChannel: MfDistributionChannel =
      channels.has('CENTRICITY') && channels.has('NJ')
        ? 'BOTH'
        : channels.has('NJ')
        ? 'NJ'
        : 'CENTRICITY';

    const tierInfo = classifyMutualFundTier(fund.subCategory ?? '');
    const bounds = deriveExpectedReturnBounds(tierInfo.tier, hist, 'INR');
    const cleanBaseName = rawName
      .replace(/\s*-\s*(Regular\s*Plan\s*-\s*)?(Gr|Growth)\s*$/i, '')
      .trim();
    const channelBadge =
      mfChannel === 'BOTH' ? 'Centricity & NJ' : mfChannel === 'NJ' ? 'NJ' : 'Centricity';
    const isElss = (fund.subCategory ?? '').toLowerCase().includes('elss');

    const mfOffering: Offering = {
      id: rawId,
      name: `${cleanBaseName} — Growth (${channelBadge})`,
      partner: partnerName,
      tier: tierInfo.tier,
      instrumentType: 'MUTUAL_FUND',
      currency: 'INR',
      minTicket: ticket.minTicket,
      expectedReturnMin: bounds.expectedReturnMin,
      expectedReturnMax: bounds.expectedReturnMax,
      historicalReturns: hist,
      lockinMonths: isElss ? 36 : 0,
      liquidityNote: isElss
        ? '36-month statutory ELSS tax-saver lock-in.'
        : 'Open-ended SEBI Mutual Fund liquidity (T+1 / T+2 settlement).',
      riskLevel: tierInfo.riskLevel,
      feeSummary: fund.feeStructure ?? 'Standard SEBI Mutual Fund TER',
      taxSummary:
        tierInfo.tier === 1 && !(fund.subCategory ?? '').toLowerCase().includes('arbitrage')
          ? 'Debt MF capital gains taxed at slab rate only on redemption'
          : 'Equity-oriented taxation (12.5% LTCG >12 months above ₹1.25L annual exemption)',
      isMldPreferred: false,
      isSocialImpact: partnerName.toLowerCase().includes('northern arc'),
      mfDistributionChannel: mfChannel,
      amfiSchemeCode: lookupAmfiSchemeCode(cleanBaseName, fund.amfiSchemeCode),
      latestNav:
        typeof fund.latestNav === 'number' && fund.latestNav > 0 ? fund.latestNav : undefined,
      subCategory: `${fund.subCategory ?? 'Diversified'} Mutual Fund`,
      strategyThesis: fund.strategyThesis ?? undefined,
      benchmark: fund.benchmark ?? undefined,
      aumCr: typeof fund.aumCr === 'number' ? fund.aumCr : undefined,
      returnMetric: 'CAGR',
      pros: Array.isArray(fund.pros) && fund.pros.length > 0 ? fund.pros : undefined,
      risks: Array.isArray(fund.risks) && fund.risks.length > 0 ? fund.risks : undefined,
      asOfDate: normalizeAsOfDate(fund.asOfDate),
      verifiedSource: `Partners Data (${channelBadge} Approved MF List${
        fund.sourceFile ? ` · ${fund.sourceFile}` : ''
      })`,
      isActive: true,
    };

    const validated = OfferingSchema.safeParse(mfOffering);
    if (!validated.success) {
      skipped.push({
        id: rawId,
        name: rawName,
        sourceFile: fund.sourceFile ?? primary.fileBase,
        reason: 'SCHEMA_VALIDATION_FAILED',
        detail: validated.error.message,
      });
      continue;
    }

    if (!verifiedMap.has(validated.data.id)) {
      verifiedMap.set(validated.data.id, validated.data);
      ingestedAdditionalMfCount += 1;
    }
  }

  const offerings = Array.from(verifiedMap.values());

  return {
    offerings,
    skipped,
    stats: {
      seedCount: SEED_OFFERINGS.length,
      ingestedAdditionalNonMfCount,
      ingestedAdditionalMfCount,
      totalVerifiedCount: offerings.length,
      skippedCount: skipped.length,
    },
  };
}

function hasLiveSupabaseEnv(): boolean {
  const url = process.env.SUPABASE_URL ?? process.env.NEXT_PUBLIC_SUPABASE_URL ?? '';
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY ?? '';
  return (
    Boolean(url && serviceKey) &&
    !url.includes('your-project-ref') &&
    !serviceKey.includes('your-supabase-service-role-key')
  );
}

export async function upsertOfferingsToSupabase(offerings: Offering[]): Promise<boolean> {
  if (!hasLiveSupabaseEnv()) {
    return false;
  }
  const url = (process.env.SUPABASE_URL ?? process.env.NEXT_PUBLIC_SUPABASE_URL)!;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY!;
  const supabase = createClient(url, serviceKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  const rows = offerings.map((o) => ({
    id: o.id,
    name: o.name,
    partner: o.partner,
    tier: o.tier,
    instrument_type: o.instrumentType,
    currency: o.currency,
    min_ticket: o.minTicket,
    expected_return_min: o.expectedReturnMin,
    expected_return_max: o.expectedReturnMax,
    historical_returns: o.historicalReturns,
    lockin_months: o.lockinMonths,
    liquidity_note: o.liquidityNote,
    risk_level: o.riskLevel,
    fee_summary: o.feeSummary,
    tax_summary: o.taxSummary,
    is_mld_preferred: o.isMldPreferred,
    is_social_impact: o.isSocialImpact,
    mf_distribution_channel: o.mfDistributionChannel ?? null,
    amfi_scheme_code: o.amfiSchemeCode ?? null,
    latest_nav: o.latestNav ?? null,
    sub_category: o.subCategory ?? null,
    strategy_thesis: o.strategyThesis ?? null,
    benchmark: o.benchmark ?? null,
    aum_cr: o.aumCr ?? null,
    return_metric: o.returnMetric ?? null,
    pros: o.pros ?? [],
    risks: o.risks ?? [],
    as_of_date: o.asOfDate,
    verified_source: o.verifiedSource,
    is_active: o.isActive,
    updated_at: new Date().toISOString(),
  }));

  const { error } = await supabase.from('offerings').upsert(rows, { onConflict: 'id' });
  if (error) {
    throw new Error(`Supabase offerings upsert failed: ${error.message}`);
  }
  return true;
}

export async function runPartnersIngestion(options?: {
  sourceDir?: string;
  outputPath?: string;
}): Promise<IngestPartnersResult> {
  const outputPath = options?.outputPath ?? DEFAULT_OUTPUT_JSON_PATH;
  const built = buildVerifiedOfferingsCatalog({ sourceDir: options?.sourceDir });

  fs.mkdirSync(path.dirname(outputPath), { recursive: true });
  fs.writeFileSync(outputPath, `${JSON.stringify(built.offerings, null, 2)}\n`, 'utf8');

  const upsertedToSupabase = await upsertOfferingsToSupabase(built.offerings);

  return {
    offerings: built.offerings,
    skipped: built.skipped,
    stats: {
      ...built.stats,
      upsertedToSupabase,
    },
  };
}

function parseCliArgs(argv: string[]): { sourceDir?: string; outputPath?: string } {
  let sourceDir: string | undefined;
  let outputPath: string | undefined;
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === '--source-dir' && argv[i + 1]) {
      sourceDir = path.resolve(argv[i + 1]);
      i += 1;
    } else if (argv[i].startsWith('--source-dir=')) {
      sourceDir = path.resolve(argv[i].slice('--source-dir='.length));
    } else if (argv[i] === '--output' && argv[i + 1]) {
      outputPath = path.resolve(argv[i + 1]);
      i += 1;
    }
  }
  return { sourceDir, outputPath };
}

const isCliEntry =
  typeof process !== 'undefined' &&
  Array.isArray(process.argv) &&
  process.argv[1] &&
  path.basename(process.argv[1]).startsWith('ingest-partners');

if (isCliEntry) {
  const cliOptions = parseCliArgs(process.argv.slice(2));
  runPartnersIngestion(cliOptions)
    .then((result) => {
      console.log(
        `[ZeroInvest Ingest] Wrote ${result.stats.totalVerifiedCount} verified offerings ` +
          `(seed=${result.stats.seedCount}, +partnerStrategies=${result.stats.ingestedAdditionalNonMfCount}, ` +
          `+mutualFunds=${result.stats.ingestedAdditionalMfCount}, skipped=${result.stats.skippedCount}, ` +
          `supabase=${result.stats.upsertedToSupabase})`
      );
    })
    .catch((err) => {
      console.error('[ZeroInvest Ingest] Failed:', err);
      process.exit(1);
    });
}
