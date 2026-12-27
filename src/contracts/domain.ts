import { z } from 'zod';

/**
 * Contract C1: Shared Domain Models & Validation Schemas
 * Owner: Wave 0 (Foundation)
 * Consumers: M1 (Engine), M2 (Server & Ingest), M3 (Planner & Report UI), M4 (Marketplace & Admin UI)
 */

export const TierIdSchema = z.union([z.literal(1), z.literal(2), z.literal(3)]);
export type TierId = z.infer<typeof TierIdSchema>; // 1: The Vault, 2: Steady Cruise, 3: Growth Turbo

export const TIER_META: Record<
  TierId,
  {
    name: string;
    shortTitle: string;
    tagline: string;
    horizonLabel: string;
    targetMin: number;
    targetMax: number | null;
    planningReturn: number | null;
  }
> = {
  1: {
    name: 'The Vault · Safety Base',
    shortTitle: 'The Vault',
    tagline: 'Protect essentials & 1–3 yr dates',
    horizonLabel: '1–3 yrs · Lowest Risk',
    targetMin: 0.08,
    targetMax: 0.12,
    planningReturn: 0.08,
  },
  2: {
    name: 'Steady Cruise · Inflation Beater',
    shortTitle: 'Steady Cruise',
    tagline: 'Outgrow rising costs (3–5 yrs)',
    horizonLabel: '3–5 yrs · Near-Zero Risk',
    targetMin: 0.1,
    targetMax: 0.15,
    planningReturn: 0.12,
  },
  3: {
    name: 'Growth Turbo · Surplus Engine',
    shortTitle: 'Growth Turbo',
    tagline: 'Multiply surplus (5+ yrs)',
    horizonLabel: '5+ yrs · Surplus Only',
    targetMin: 0.2,
    targetMax: null,
    planningReturn: null,
  },
};

export const GoalBucketSchema = z.enum([
  'BASIC_NEEDS',
  'BUCKET_A_MILESTONE',
  'BUCKET_B_LIFESTYLE',
  'BUCKET_C_WEALTH',
]);
export type GoalBucket = z.infer<typeof GoalBucketSchema>;

export const InstrumentTypeSchema = z.enum([
  'PP_MLD',
  'SINGLE_STOCK_MLD',
  'SOCIAL_IMPACT_DEBT',
  'DEBT_PMS_AIF',
  'SIF',
  'MUTUAL_FUND',
  'REAL_ASSETS_INFRA',
  'COMMODITIES',
  'PERFORMING_CREDIT',
  'EQUITY_PMS_AIF',
  'GLOBAL_USD',
]);
export type InstrumentType = z.infer<typeof InstrumentTypeSchema>;

export const ShareAccessModeSchema = z.enum(['PRIVATE', 'RESTRICTED', 'PUBLIC']);
export type ShareAccessMode = z.infer<typeof ShareAccessModeSchema>;

export const RiskLevelSchema = z.enum([
  'ZERO_LOWEST',
  'NEAR_ZERO',
  'MODERATE_CREDIT',
  'HIGH',
]);
export type RiskLevel = z.infer<typeof RiskLevelSchema>;

export const MfDistributionChannelSchema = z.enum(['CENTRICITY', 'NJ', 'BOTH']);
export type MfDistributionChannel = z.infer<typeof MfDistributionChannelSchema>;

export const HistoricalReturnsSchema = z.object({
  y1: z.number().optional(),
  y3: z.number().optional(),
  y5: z.number().optional(),
  si: z.number().optional(),
});
export type HistoricalReturns = z.infer<typeof HistoricalReturnsSchema>;

export const OfferingSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  partner: z.string().min(1),
  tier: TierIdSchema,
  instrumentType: InstrumentTypeSchema,
  currency: z.enum(['INR', 'USD']),
  minTicket: z.number().nonnegative(),
  expectedReturnMin: z.number(),
  expectedReturnMax: z.number().nullable(),
  historicalReturns: HistoricalReturnsSchema,
  lockinMonths: z.number().int().nonnegative(),
  liquidityNote: z.string(),
  riskLevel: RiskLevelSchema,
  feeSummary: z.string(),
  taxSummary: z.string(),
  isMldPreferred: z.boolean(),
  isSocialImpact: z.boolean(),
  mfDistributionChannel: MfDistributionChannelSchema.optional(),
  amfiSchemeCode: z.string().optional(),
  latestNav: z.number().positive().optional(),
  navUpdatedAt: z.string().optional(),
  navChange1dPct: z.number().optional(),
  navDrawdownFromHighPct: z.number().optional(),
  underlyingTicker: z.string().optional(),
  underlyingLabel: z.string().optional(),
  underlyingPrice: z.number().positive().optional(),
  underlyingDrawdownPct: z.number().optional(),
  isDipOpportunity: z.boolean().optional(),
  subCategory: z.string().optional(),
  strategyThesis: z.string().optional(),
  benchmark: z.string().optional(),
  aumCr: z.number().nonnegative().nullable().optional(),
  returnMetric: z.string().optional(),
  pros: z.array(z.string()).optional(),
  risks: z.array(z.string()).optional(),
  asOfDate: z.string().min(1),
  verifiedSource: z.string().min(1),
  isActive: z.boolean(),
});
export type Offering = z.infer<typeof OfferingSchema>;

export const UserFinanceProfileSchema = z.object({
  investableCapitalInr: z.number().nonnegative(),
  existingSafeReservesInr: z.number().nonnegative(),
  basicNeedsSecured: z.boolean(),
  monthlyInvestableInr: z.number().nonnegative(),
  riskComfort: z.enum(['CONSERVATIVE', 'BALANCED', 'GROWTH']),
  isNri: z.boolean(),
  isAccredited: z.boolean(),
  allowTier3Acceleration: z.boolean(),
  tier3AccelerationCapPct: z.number().min(0).max(1).optional(),
});
export type UserFinanceProfile = z.infer<typeof UserFinanceProfileSchema>;

export const GoalCategorySchema = z.enum([
  'BASIC_NEEDS',
  'EDUCATION',
  'WEDDING',
  'HOME',
  'TRAVEL',
  'FI',
  'ENTREPRENEURSHIP',
  'WEALTH',
]);
export type GoalCategory = z.infer<typeof GoalCategorySchema>;

export const LifeGoalSchema = z.object({
  id: z.string().min(1),
  title: z.string().min(1),
  category: GoalCategorySchema,
  bucket: GoalBucketSchema,
  costTodayInr: z.number().positive(),
  targetYear: z.number().int(),
});
export type LifeGoal = z.infer<typeof LifeGoalSchema>;

export const UserPreferencesSchema = z.object({
  preferredOfferingIds: z.array(z.string()).default([]),
  preferredInstrumentTypes: z.array(InstrumentTypeSchema).default([]),
  preferredPartners: z.array(z.string()).default([]),
  updatedAt: z.string().optional(),
});
export type UserPreferences = z.infer<typeof UserPreferencesSchema>;

export const RationaleBadgeSchema = z.enum([
  'PREFERRED_MLD',
  'SOCIAL_IMPACT_PRIORITY',
  'USER_PREFERENCE',
  'BASIC_NEEDS_RESERVE',
]);
export type RationaleBadge = z.infer<typeof RationaleBadgeSchema>;

export const SelectedInstrumentSchema = z.object({
  offeringId: z.string().min(1),
  allocatedInr: z.number().nonnegative(),
  selectionMode: z.enum(['AI_OPENROUTER', 'RULE_BASED', 'USER_PREFERENCE']),
  rationale: z.string().min(1),
  badges: z.array(RationaleBadgeSchema),
});
export type SelectedInstrument = z.infer<typeof SelectedInstrumentSchema>;

export const TierAllocationSchema = z.object({
  tier: TierIdSchema,
  label: z.string().min(1),
  allocatedInr: z.number().nonnegative(),
  expectedReturnMin: z.number(),
  expectedReturnMax: z.number().nullable(),
  instruments: z.array(SelectedInstrumentSchema),
});
export type TierAllocation = z.infer<typeof TierAllocationSchema>;

export const RoadmapEventTypeSchema = z.enum([
  'MATURITY',
  'HARVEST_SURPLUS',
  'RECOVER_SEED',
  'GOAL_FUNDED',
  'REVIEW',
]);
export type RoadmapEventType = z.infer<typeof RoadmapEventTypeSchema>;

export const RoadmapEventSchema = z.object({
  year: z.number().int(),
  type: RoadmapEventTypeSchema,
  title: z.string().min(1),
  summary: z.string().min(1),
  estimatedValueInr: z.number().nonnegative().optional(),
  valueLabel: z.string().optional(),
  projectedPortfolioValueInr: z.number().nonnegative().optional(),
  actionNote: z.string().optional(),
});
export type RoadmapEvent = z.infer<typeof RoadmapEventSchema>;

export const GoalBreakdownSchema = z.object({
  goalId: z.string(),
  title: z.string(),
  bucket: GoalBucketSchema,
  costTodayInr: z.number().nonnegative(),
  futureNeedInr: z.number().nonnegative(),
  yearsLeft: z.number().nonnegative(),
  requiredReturn: z.number(),
  assignedTier: TierIdSchema,
  usedTier3Acceleration: z.boolean(),
  note: z.string(),
});
export type GoalBreakdown = z.infer<typeof GoalBreakdownSchema>;

export const Tier3StressPreviewSchema = z.object({
  drawdownPct: z.number(),
  tier3AllocatedInr: z.number().nonnegative(),
  year1CrashLossInr: z.number().nonnegative(),
  portfolioValueAfterCrashInr: z.number().nonnegative(),
  protectedFoundationInr: z.number().nonnegative(),
  summary: z.string(),
});
export type Tier3StressPreview = z.infer<typeof Tier3StressPreviewSchema>;

export const ZeroInvestPlanSchema = z.object({
  id: z.string().min(1),
  userId: z.string().min(1),
  profile: UserFinanceProfileSchema,
  goals: z.array(LifeGoalSchema),
  inflationRate: z.number().min(0).max(0.3),
  basicNeedsReserveInr: z.number().nonnegative(),
  tiers: z.array(TierAllocationSchema),
  roadmapEvents: z.array(RoadmapEventSchema),
  goalBreakdowns: z.array(GoalBreakdownSchema).optional(),
  tier3StressPreview: Tier3StressPreviewSchema.optional(),
  preferenceWarnings: z.array(z.string()).optional(),
  updatedAt: z.string().min(1),
});
export type ZeroInvestPlan = z.infer<typeof ZeroInvestPlanSchema>;

export const ReportShareConfigSchema = z.object({
  reportId: z.string().min(1),
  shareSlug: z.string().min(1),
  accessMode: ShareAccessModeSchema,
  allowedEmails: z.array(z.string().email()),
});
export type ReportShareConfig = z.infer<typeof ReportShareConfigSchema>;

export const RepresentativeSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  email: z.string().email(),
  roleTitle: z.string().optional(),
  calIdUrl: z.string().url(),
  isDefault: z.boolean(),
  isActive: z.boolean(),
});
export type Representative = z.infer<typeof RepresentativeSchema>;

export const PlatformSettingsSchema = z.object({
  defaultInflationRate: z.number().min(0.01).max(0.2),
  socialImpactPriorityEnabled: z.boolean(),
  socialImpactTieBreakerPct: z.number().min(0).max(0.05),
  defaultCalIdUrl: z.string().url(),
  adminEmails: z.array(z.string().email()).optional(),
  updatedAt: z.string(),
});
export type PlatformSettings = z.infer<typeof PlatformSettingsSchema>;

export const AuthUserSessionSchema = z.object({
  id: z.string().min(1),
  email: z.string().email(),
  name: z.string().optional(),
  isAdmin: z.boolean(),
});
export type AuthUserSession = z.infer<typeof AuthUserSessionSchema>;

export const MANDATORY_RISK_DISCLAIMER =
  'Investing involves risk. Past performance does not guarantee future results.';
