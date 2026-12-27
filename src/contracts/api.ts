import { z } from 'zod';
import {
  AuthUserSession,
  InstrumentTypeSchema,
  LifeGoalSchema,
  Offering,
  OfferingSchema,
  PlatformSettings,
  PlatformSettingsSchema,
  ReportShareConfig,
  ReportShareConfigSchema,
  Representative,
  RepresentativeSchema,
  RiskLevelSchema,
  ShareAccessModeSchema,
  TierIdSchema,
  UserFinanceProfileSchema,
  UserPreferences,
  UserPreferencesSchema,
  ZeroInvestPlan,
  ZeroInvestPlanSchema,
} from './domain';

/**
 * Contract C2: Platform HTTP JSON API Schemas & Client Boundary
 * Boundary: M2 (Next.js API Routes) <-> M3 (Planner & Report UI) & M4 (Marketplace & Admin UI)
 */

// 1. GET /api/offerings
export const OfferingsQuerySchema = z.object({
  tier: TierIdSchema.optional(),
  risk: RiskLevelSchema.optional(),
  maxMinTicket: z.number().nonnegative().optional(),
  minTicketFloor: z.number().nonnegative().optional(),
  maxLockinMonths: z.number().int().nonnegative().optional(),
  instrumentType: InstrumentTypeSchema.optional(),
  partner: z.string().optional(),
  socialImpactOnly: z.boolean().optional(),
  currency: z.enum(['INR', 'USD']).optional(),
  q: z.string().optional(),
});
export type OfferingsQuery = z.infer<typeof OfferingsQuerySchema>;

export const OfferingsResponseSchema = z.object({
  offerings: z.array(OfferingSchema),
  total: z.number().int().nonnegative(),
  asOfSummary: z.string().optional(),
});
export type OfferingsResponse = z.infer<typeof OfferingsResponseSchema>;

// 2. POST /api/plans/compute
export const ComputePlanRequestSchema = z.object({
  profile: UserFinanceProfileSchema,
  goals: z.array(LifeGoalSchema).min(1, 'Add at least one life goal to build your plan.'),
  preferences: UserPreferencesSchema.optional(),
  useAi: z.boolean().default(true),
});
export type ComputePlanRequest = z.infer<typeof ComputePlanRequestSchema>;

export const ComputePlanResponseSchema = z.object({
  plan: ZeroInvestPlanSchema,
  aiFallbackUsed: z.boolean(),
  share: ReportShareConfigSchema.optional(),
});
export type ComputePlanResponse = z.infer<typeof ComputePlanResponseSchema>;

// 3. GET / PUT /api/plans/current
export const CurrentPlanResponseSchema = z.object({
  plan: ZeroInvestPlanSchema.nullable(),
  share: ReportShareConfigSchema.nullable(),
});
export type CurrentPlanResponse = z.infer<typeof CurrentPlanResponseSchema>;

export const SavePlanRequestSchema = z.object({
  plan: ZeroInvestPlanSchema,
});
export type SavePlanRequest = z.infer<typeof SavePlanRequestSchema>;

// 4. GET /api/reports/:slug & PUT /api/reports/:id/share
export const SharedReportResponseSchema = z.object({
  plan: ZeroInvestPlanSchema,
  share: ReportShareConfigSchema,
  offerings: z.array(OfferingSchema),
  ownerEmail: z.string().optional(),
  isOwner: z.boolean(),
});
export type SharedReportResponse = z.infer<typeof SharedReportResponseSchema>;

export const UpdateReportShareRequestSchema = z.object({
  accessMode: ShareAccessModeSchema,
  allowedEmails: z.array(z.string().email()).default([]),
});
export type UpdateReportShareRequest = z.infer<typeof UpdateReportShareRequestSchema>;

// 5. GET /api/representatives
export const RepresentativesResponseSchema = z.object({
  representatives: z.array(RepresentativeSchema),
  defaultCalIdUrl: z.string().url(),
});
export type RepresentativesResponse = z.infer<typeof RepresentativesResponseSchema>;

// 6. Admin Endpoints (/api/admin/representatives & /api/admin/settings)
export const CreateRepresentativeRequestSchema = z.object({
  name: z.string().min(2),
  email: z.string().email(),
  roleTitle: z.string().min(2).default('Partner & Advisor'),
  calIdUrl: z
    .string()
    .url('Enter a valid https:// booking URL (e.g., https://cal.id/divyam/discovery-call)')
    .refine((val) => val.startsWith('https://'), 'Booking link must start with https://'),
  isDefault: z.boolean().default(false),
  isActive: z.boolean().default(true),
});
export type CreateRepresentativeRequest = z.infer<typeof CreateRepresentativeRequestSchema>;

export const UpdateRepresentativeRequestSchema = CreateRepresentativeRequestSchema.partial().extend({
  id: z.string().min(1),
});
export type UpdateRepresentativeRequest = z.infer<typeof UpdateRepresentativeRequestSchema>;

export const UpdatePlatformSettingsRequestSchema = PlatformSettingsSchema.omit({
  updatedAt: true,
}).partial();
export type UpdatePlatformSettingsRequest = z.infer<typeof UpdatePlatformSettingsRequestSchema>;

export const AdminToggleOfferingRequestSchema = z.object({
  offeringId: z.string().min(1),
  isSocialImpact: z.boolean().optional(),
  isMldPreferred: z.boolean().optional(),
  isActive: z.boolean().optional(),
});
export type AdminToggleOfferingRequest = z.infer<typeof AdminToggleOfferingRequestSchema>;

/**
 * Unified Typed Client Interface consumed by M3 and M4.
 * Backed by src/contracts/mocks.ts during Wave 1 / isolated tests, and wired to live /api/* routes in Wave 2.
 */
export interface PlatformApiClient {
  // Session & Auth
  getSession(): Promise<AuthUserSession | null>;
  signInWithEmail(email: string, name?: string): Promise<AuthUserSession>;
  signInWithGoogle(): Promise<AuthUserSession>;
  signOut(): Promise<void>;

  // Catalog & Preferences
  listOfferings(query?: OfferingsQuery): Promise<OfferingsResponse>;
  getPreferences(): Promise<UserPreferences>;
  savePreferences(preferences: UserPreferences): Promise<UserPreferences>;

  // Plans
  computePlan(input: ComputePlanRequest): Promise<ComputePlanResponse>;
  getCurrentPlan(): Promise<CurrentPlanResponse>;
  saveCurrentPlan(plan: ZeroInvestPlan): Promise<CurrentPlanResponse>;

  // Reports & Sharing
  getReportBySlug(slug: string): Promise<SharedReportResponse>;
  updateReportShare(reportId: string, update: UpdateReportShareRequest): Promise<ReportShareConfig>;
  getReportPdfUrl(reportId: string): string;

  // Representatives
  listRepresentatives(): Promise<RepresentativesResponse>;

  // Admin
  adminListRepresentatives(): Promise<Representative[]>;
  adminCreateRepresentative(input: CreateRepresentativeRequest): Promise<Representative>;
  adminUpdateRepresentative(input: UpdateRepresentativeRequest): Promise<Representative>;
  adminDeleteRepresentative(id: string): Promise<void>;
  adminGetSettings(): Promise<PlatformSettings>;
  adminUpdateSettings(input: UpdatePlatformSettingsRequest): Promise<PlatformSettings>;
  adminUpdateOfferingFlags(input: AdminToggleOfferingRequest): Promise<Offering>;
}
