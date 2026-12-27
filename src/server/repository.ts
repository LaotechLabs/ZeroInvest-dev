import fs from 'node:fs';
import path from 'node:path';
import { createClient, SupabaseClient } from '@supabase/supabase-js';
import { NextRequest, NextResponse } from 'next/server';
import {
  AdminToggleOfferingRequest,
  CreateRepresentativeRequest,
  OfferingsQuery,
  UpdatePlatformSettingsRequest,
  UpdateReportShareRequest,
  UpdateRepresentativeRequest,
} from '@/contracts/api';
import {
  AuthUserSession,
  Offering,
  OfferingSchema,
  PlatformSettings,
  ReportShareConfig,
  Representative,
  UserPreferences,
  ZeroInvestPlan,
} from '@/contracts/domain';
import { createApiError, PlatformError } from '@/contracts/errors';
import {
  filterOfferingsCatalog,
  mergeUserPreferences,
  SEED_OFFERINGS,
  SEED_PLATFORM_SETTINGS,
  SEED_REPRESENTATIVES,
} from '@/contracts/mocks';
import { enrichOfferingsWithMarketData } from '@/server/market-data';
import { getVerifiedSupabaseSession } from '@/lib/supabase/server';
import {
  getAdminEmails,
  getDefaultCalIdUrl,
  getSupabaseAnonKey,
  getSupabaseServiceRoleKey,
  getSupabaseUrl,
  hasLiveSupabaseConfig,
  PRIMARY_ADMIN_EMAIL,
} from './env';

export const SESSION_COOKIE_NAME = 'zi_session';

interface ServerShareRecord extends ReportShareConfig {
  ownerUserId: string;
  ownerEmail: string;
}

interface ServerStore {
  offerings: Offering[];
  preferencesByUser: Map<string, UserPreferences>;
  plansByUser: Map<string, ZeroInvestPlan>;
  plansById: Map<string, ZeroInvestPlan>;
  sharesByReportId: Map<string, ServerShareRecord>;
  sharesBySlug: Map<string, ServerShareRecord>;
  representatives: Representative[];
  settings: PlatformSettings;
}

declare global {
  // eslint-disable-next-line no-var
  var __zeroinvestServerStore: ServerStore | undefined;
}

function loadVerifiedOfferingsSeed(): Offering[] {
  try {
    const filePath = path.resolve(process.cwd(), 'src/data/verified-offerings.json');
    if (fs.existsSync(filePath)) {
      const parsed = JSON.parse(fs.readFileSync(filePath, 'utf8')) as unknown[];
      if (Array.isArray(parsed) && parsed.length > 0) {
        return parsed.map((item) => OfferingSchema.parse(item));
      }
    }
  } catch {
    // Fall back safely to SEED_OFFERINGS
  }
  return [...SEED_OFFERINGS];
}

export function getServerStore(): ServerStore {
  if (!globalThis.__zeroinvestServerStore) {
    globalThis.__zeroinvestServerStore = {
      offerings: loadVerifiedOfferingsSeed(),
      preferencesByUser: new Map(),
      plansByUser: new Map(),
      plansById: new Map(),
      sharesByReportId: new Map(),
      sharesBySlug: new Map(),
      representatives: [...SEED_REPRESENTATIVES],
      settings: {
        ...SEED_PLATFORM_SETTINGS,
        defaultCalIdUrl: getDefaultCalIdUrl(),
      },
    };
  }
  return globalThis.__zeroinvestServerStore;
}

export function resetServerStore(): ServerStore {
  globalThis.__zeroinvestServerStore = undefined;
  return getServerStore();
}

function getSupabaseAdminClient(): SupabaseClient | null {
  if (!hasLiveSupabaseConfig()) return null;
  const url = getSupabaseUrl();
  const key = getSupabaseServiceRoleKey() || getSupabaseAnonKey();
  if (!url || !key) return null;
  return createClient(url, key, { auth: { persistSession: false } });
}

// ============================================================================
// SESSION ENCODING & AUTH GUARDS
// ============================================================================

export function encodeSessionCookie(session: AuthUserSession): string {
  return Buffer.from(JSON.stringify(session), 'utf8').toString('base64url');
}

export function decodeSessionCookie(raw?: string | null): AuthUserSession | null {
  if (!raw) return null;
  try {
    const decoded = JSON.parse(Buffer.from(raw, 'base64url').toString('utf8')) as AuthUserSession;
    if (decoded && decoded.id && decoded.email) {
      return {
        ...decoded,
        isAdmin: Boolean(decoded.isAdmin || getAdminEmails().has(decoded.email.toLowerCase())),
      };
    }
  } catch {
    return null;
  }
  return null;
}

export function isDemoAuthAllowed(): boolean {
  return (
    process.env.NODE_ENV !== 'production' ||
    process.env.NEXT_PUBLIC_ENABLE_DEMO_PROFILES === 'true'
  );
}

export function normalizeAdminEmails(list?: string[] | null): string[] {
  const merged = new Set<string>([PRIMARY_ADMIN_EMAIL]);
  for (const email of getAdminEmails()) {
    merged.add(email.trim().toLowerCase());
  }
  for (const raw of list ?? []) {
    const cleaned = raw.trim().toLowerCase();
    if (cleaned && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleaned)) {
      merged.add(cleaned);
    }
  }
  return Array.from(merged);
}

export async function isAdminEmailAsync(email: string): Promise<boolean> {
  const normalized = email.trim().toLowerCase();
  if (!normalized) return false;
  if (normalized === PRIMARY_ADMIN_EMAIL || getAdminEmails().has(normalized)) {
    return true;
  }
  const settings = await repoGetSettingsAsync();
  const list = settings.adminEmails ?? [PRIMARY_ADMIN_EMAIL];
  return list.some((e) => e.trim().toLowerCase() === normalized);
}

export async function getRequestSession(req: NextRequest): Promise<AuthUserSession | null> {
  const verified = await getVerifiedSupabaseSession(req);
  if (verified) {
    return {
      ...verified,
      isAdmin: await isAdminEmailAsync(verified.email),
    };
  }
  if (isDemoAuthAllowed()) {
    const cookieVal = req.cookies.get(SESSION_COOKIE_NAME)?.value;
    if (cookieVal) {
      const decoded = decodeSessionCookie(cookieVal);
      if (decoded) {
        return {
          ...decoded,
          isAdmin: await isAdminEmailAsync(decoded.email),
        };
      }
    }
  }
  return null;
}

export async function requireAuthSession(req: NextRequest): Promise<AuthUserSession> {
  const session = await getRequestSession(req);
  if (!session) {
    throw new PlatformError({
      code: 'UNAUTHORIZED',
      message: 'Please sign in to access your private ZeroInvest plan.',
      status: 401,
    });
  }
  return session;
}

export async function requireAdminSession(req: NextRequest): Promise<AuthUserSession> {
  const session = await requireAuthSession(req);
  if (!session.isAdmin) {
    throw new PlatformError({
      code: 'FORBIDDEN',
      message: 'Admin privileges are required to access this workspace.',
      status: 403,
    });
  }
  return session;
}

export function buildUserSession(email: string, name?: string): AuthUserSession {
  const normalized = email.trim().toLowerCase();
  if (!normalized || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalized)) {
    throw new PlatformError({
      code: 'VALIDATION_ERROR',
      message: 'Please provide a valid email address.',
      status: 400,
    });
  }
  return {
    id: `user-${normalized.replace(/[^a-z0-9]/g, '-')}`,
    email: normalized,
    name: name?.trim() || normalized.split('@')[0],
    isAdmin: getAdminEmails().has(normalized),
  };
}

export function handleRouteError(err: unknown): NextResponse {
  if (err instanceof PlatformError) {
    return NextResponse.json(err.toPayload(), { status: err.status });
  }
  const msg = err instanceof Error ? err.message : 'Unexpected server error';
  return NextResponse.json(createApiError('INTERNAL_ERROR', msg, { retryable: true }), {
    status: 500,
  });
}

// ============================================================================
// REPOSITORY OPERATIONS (Offerings, Prefs, Plans, Shares, Reps, Settings)
// ============================================================================

export async function repoListOfferings(query?: OfferingsQuery): Promise<{
  offerings: Offering[];
  total: number;
  asOfSummary: string;
}> {
  const supabase = getSupabaseAdminClient();
  if (supabase) {
    const { data, error } = await supabase
      .from('offerings')
      .select('*')
      .eq('is_active', true);
    if (!error && Array.isArray(data) && data.length > 0) {
      const mapped: Offering[] = data.map((row) => ({
        id: String(row.id),
        name: String(row.name),
        partner: String(row.partner),
        tier: row.tier as 1 | 2 | 3,
        instrumentType: row.instrument_type,
        currency: row.currency,
        minTicket: Number(row.min_ticket),
        expectedReturnMin: Number(row.expected_return_min),
        expectedReturnMax: row.expected_return_max === null ? null : Number(row.expected_return_max),
        historicalReturns: row.historical_returns ?? {},
        lockinMonths: Number(row.lockin_months ?? 0),
        liquidityNote: String(row.liquidity_note ?? ''),
        riskLevel: row.risk_level,
        feeSummary: String(row.fee_summary ?? ''),
        taxSummary: String(row.tax_summary ?? ''),
        isMldPreferred: Boolean(row.is_mld_preferred),
        isSocialImpact: Boolean(row.is_social_impact),
        mfDistributionChannel: row.mf_distribution_channel ?? undefined,
        amfiSchemeCode: row.amfi_scheme_code ?? undefined,
        latestNav: row.latest_nav ? Number(row.latest_nav) : undefined,
        subCategory: row.sub_category ?? undefined,
        strategyThesis: row.strategy_thesis ?? undefined,
        benchmark: row.benchmark ?? undefined,
        aumCr: row.aum_cr !== null && row.aum_cr !== undefined ? Number(row.aum_cr) : undefined,
        returnMetric: row.return_metric ?? undefined,
        pros: Array.isArray(row.pros) ? row.pros : undefined,
        risks: Array.isArray(row.risks) ? row.risks : undefined,
        asOfDate: String(row.as_of_date),
        verifiedSource: String(row.verified_source),
        isActive: Boolean(row.is_active),
      }));
      const filtered = filterOfferingsCatalog(enrichOfferingsWithMarketData(mapped), query);
      return {
        offerings: filtered,
        total: filtered.length,
        asOfSummary: filtered[0]?.asOfDate ?? '2026-12-18',
      };
    }
  }

  const store = getServerStore();
  const filtered = filterOfferingsCatalog(enrichOfferingsWithMarketData(store.offerings), query);
  return {
    offerings: filtered,
    total: filtered.length,
    asOfSummary: '2026-12-18',
  };
}

export function repoGetAllOfferingsIncludingInactive(): Offering[] {
  return [...getServerStore().offerings];
}

export function repoGetPreferences(userId: string): UserPreferences {
  const store = getServerStore();
  return (
    store.preferencesByUser.get(userId) ?? {
      preferredOfferingIds: [],
      preferredInstrumentTypes: [],
      preferredPartners: [],
    }
  );
}

export function repoSavePreferences(
  userId: string,
  preferences: UserPreferences
): UserPreferences {
  const store = getServerStore();
  const saved: UserPreferences = {
    preferredOfferingIds: Array.from(new Set(preferences.preferredOfferingIds)),
    preferredInstrumentTypes: Array.from(new Set(preferences.preferredInstrumentTypes)),
    preferredPartners: Array.from(new Set(preferences.preferredPartners)),
    updatedAt: new Date().toISOString(),
  };
  store.preferencesByUser.set(userId, saved);
  return saved;
}

export function repoMergeGuestPreferences(
  userId: string,
  guest?: UserPreferences
): UserPreferences {
  if (!guest) return repoGetPreferences(userId);
  const existing = repoGetPreferences(userId);
  const merged = mergeUserPreferences(existing, guest);
  return repoSavePreferences(userId, merged);
}

export function repoSavePlan(
  session: AuthUserSession,
  plan: ZeroInvestPlan
): { plan: ZeroInvestPlan; share: ReportShareConfig } {
  const store = getServerStore();
  const planId = plan.id || `plan-${session.id}`;
  const savedPlan: ZeroInvestPlan = {
    ...plan,
    id: planId,
    userId: session.id,
    updatedAt: new Date().toISOString(),
  };

  store.plansByUser.set(session.id, savedPlan);
  store.plansById.set(planId, savedPlan);

  let share = store.sharesByReportId.get(planId);
  if (!share) {
    const slug = `zi-${session.id.replace(/[^a-z0-9]/g, '').slice(0, 12)}-${planId
      .replace(/[^a-z0-9]/g, '')
      .slice(-6)}`;
    share = {
      reportId: planId,
      shareSlug: slug,
      accessMode: 'PRIVATE',
      allowedEmails: [],
      ownerUserId: session.id,
      ownerEmail: session.email,
    };
    store.sharesByReportId.set(planId, share);
    store.sharesBySlug.set(slug, share);
  }

  return {
    plan: savedPlan,
    share: {
      reportId: share.reportId,
      shareSlug: share.shareSlug,
      accessMode: share.accessMode,
      allowedEmails: [...share.allowedEmails],
    },
  };
}

export function repoGetCurrentPlan(userId: string): {
  plan: ZeroInvestPlan | null;
  share: ReportShareConfig | null;
} {
  const store = getServerStore();
  const plan = store.plansByUser.get(userId) ?? null;
  if (!plan) return { plan: null, share: null };
  const share = store.sharesByReportId.get(plan.id) ?? null;
  return {
    plan,
    share: share
      ? {
          reportId: share.reportId,
          shareSlug: share.shareSlug,
          accessMode: share.accessMode,
          allowedEmails: [...share.allowedEmails],
        }
      : null,
  };
}

export function repoResolveAuthorizedReport(
  reportKey: string,
  viewer: AuthUserSession | null
): {
  plan: ZeroInvestPlan;
  share: ReportShareConfig;
  offerings: Offering[];
  ownerEmail: string;
  isOwner: boolean;
} {
  const store = getServerStore();
  const share =
    store.sharesBySlug.get(reportKey) ?? store.sharesByReportId.get(reportKey) ?? null;

  if (!share) {
    throw new PlatformError({
      code: 'NOT_FOUND',
      message: 'Report link not found.',
      status: 404,
    });
  }

  const isOwner = Boolean(viewer && viewer.id === share.ownerUserId);

  if (!isOwner) {
    if (share.accessMode === 'PRIVATE') {
      throw new PlatformError({
        code: 'FORBIDDEN',
        message: 'Access restricted — this report is currently Private to its owner.',
        status: 403,
      });
    }
    if (share.accessMode === 'RESTRICTED') {
      if (!viewer) {
        throw new PlatformError({
          code: 'UNAUTHORIZED',
          message: 'Sign in with an invited email address to view this restricted report.',
          status: 401,
        });
      }
      const allowedLower = share.allowedEmails.map((e) => e.toLowerCase());
      if (!allowedLower.includes(viewer.email.toLowerCase())) {
        throw new PlatformError({
          code: 'FORBIDDEN',
          message: 'Access restricted — ask the report owner to add your email.',
          status: 403,
        });
      }
    }
  }

  const plan = store.plansById.get(share.reportId);
  if (!plan) {
    throw new PlatformError({
      code: 'NOT_FOUND',
      message: 'Underlying plan not found.',
      status: 404,
    });
  }

  return {
    plan,
    share: {
      reportId: share.reportId,
      shareSlug: share.shareSlug,
      accessMode: share.accessMode,
      allowedEmails: [...share.allowedEmails],
    },
    offerings: store.offerings.filter((o) => o.isActive),
    ownerEmail: share.ownerEmail,
    isOwner,
  };
}

export function repoUpdateReportShare(
  reportKey: string,
  owner: AuthUserSession,
  update: UpdateReportShareRequest
): ReportShareConfig {
  const store = getServerStore();
  const share =
    store.sharesByReportId.get(reportKey) ?? store.sharesBySlug.get(reportKey) ?? null;

  if (!share) {
    throw new PlatformError({
      code: 'NOT_FOUND',
      message: 'Report share record not found.',
      status: 404,
    });
  }
  if (share.ownerUserId !== owner.id) {
    throw new PlatformError({
      code: 'FORBIDDEN',
      message: 'Only the report owner can update sharing permissions.',
      status: 403,
    });
  }

  share.accessMode = update.accessMode;
  share.allowedEmails = Array.from(
    new Set(update.allowedEmails.map((e) => e.trim().toLowerCase()).filter(Boolean))
  );

  return {
    reportId: share.reportId,
    shareSlug: share.shareSlug,
    accessMode: share.accessMode,
    allowedEmails: [...share.allowedEmails],
  };
}

export function repoListActiveRepresentatives(): {
  representatives: Representative[];
  defaultCalIdUrl: string;
} {
  const store = getServerStore();
  const active = store.representatives.filter((r) => r.isActive);
  const def = active.find((r) => r.isDefault) ?? active[0];
  return {
    representatives: active,
    defaultCalIdUrl: def?.calIdUrl ?? store.settings.defaultCalIdUrl,
  };
}

export function repoAdminListRepresentatives(): Representative[] {
  return [...getServerStore().representatives];
}

export function repoAdminCreateRepresentative(
  input: CreateRepresentativeRequest
): Representative {
  const store = getServerStore();
  if (input.isDefault) {
    store.representatives = store.representatives.map((r) => ({ ...r, isDefault: false }));
  }
  const created: Representative = {
    id: `rep-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
    name: input.name.trim(),
    email: input.email.trim().toLowerCase(),
    roleTitle: input.roleTitle,
    calIdUrl: input.calIdUrl.trim(),
    isDefault: input.isDefault,
    isActive: input.isActive,
  };
  store.representatives.push(created);
  return created;
}

export function repoAdminUpdateRepresentative(
  input: UpdateRepresentativeRequest
): Representative {
  const store = getServerStore();
  const idx = store.representatives.findIndex((r) => r.id === input.id);
  if (idx === -1) {
    throw new PlatformError({
      code: 'NOT_FOUND',
      message: 'Representative not found.',
      status: 404,
    });
  }

  const current = store.representatives[idx];
  const nextIsActive = input.isActive ?? current.isActive;
  const nextIsDefault = input.isDefault ?? current.isDefault;

  if (!nextIsActive && current.isDefault) {
    const otherActiveDefaults = store.representatives.filter(
      (r) => r.id !== current.id && r.isActive && r.isDefault
    );
    if (otherActiveDefaults.length === 0) {
      throw new PlatformError({
        code: 'CONFLICT',
        message:
          'Assign another active default representative before deactivating the default advisor.',
        status: 409,
      });
    }
  }

  if (nextIsDefault) {
    store.representatives = store.representatives.map((r) =>
      r.id === current.id ? r : { ...r, isDefault: false }
    );
  }

  const updated: Representative = {
    ...current,
    ...input,
    isActive: nextIsActive,
    isDefault: nextIsDefault,
  };
  store.representatives[idx] = updated;
  return updated;
}

export function repoAdminDeleteRepresentative(id: string): void {
  const store = getServerStore();
  const target = store.representatives.find((r) => r.id === id);
  if (!target) {
    throw new PlatformError({
      code: 'NOT_FOUND',
      message: 'Representative not found.',
      status: 404,
    });
  }

  const remainingActive = store.representatives.filter((r) => r.id !== id && r.isActive);
  if (target.isDefault || remainingActive.length === 0) {
    throw new PlatformError({
      code: 'CONFLICT',
      message:
        'Cannot remove the active default representative. Set another representative as default first.',
      status: 409,
    });
  }

  store.representatives = store.representatives.filter((r) => r.id !== id);
}

export function repoGetSettings(): PlatformSettings {
  const current = getServerStore().settings;
  return {
    ...current,
    adminEmails: normalizeAdminEmails(current.adminEmails),
  };
}

export async function repoGetSettingsAsync(): Promise<PlatformSettings> {
  const store = getServerStore();
  const supabase = getSupabaseAdminClient();
  if (supabase) {
    try {
      const { data, error } = await supabase
        .from('platform_settings')
        .select(
          'default_inflation_rate, social_impact_priority_enabled, social_impact_tie_breaker_pct, default_cal_id_url, admin_emails, updated_at'
        )
        .eq('id', 1)
        .maybeSingle();

      if (!error && data) {
        const synced: PlatformSettings = {
          defaultInflationRate: Number(data.default_inflation_rate ?? store.settings.defaultInflationRate),
          socialImpactPriorityEnabled: Boolean(
            data.social_impact_priority_enabled ?? store.settings.socialImpactPriorityEnabled
          ),
          socialImpactTieBreakerPct: Number(
            data.social_impact_tie_breaker_pct ?? store.settings.socialImpactTieBreakerPct
          ),
          defaultCalIdUrl: String(data.default_cal_id_url ?? store.settings.defaultCalIdUrl),
          adminEmails: normalizeAdminEmails(
            Array.isArray(data.admin_emails) ? (data.admin_emails as string[]) : undefined
          ),
          updatedAt: String(data.updated_at ?? store.settings.updatedAt),
        };
        store.settings = synced;
        return { ...synced };
      }
    } catch {
      // Fall back to in-memory settings
    }
  }
  return repoGetSettings();
}

export function repoUpdateSettings(input: UpdatePlatformSettingsRequest): PlatformSettings {
  const store = getServerStore();
  const nextAdminEmails =
    input.adminEmails !== undefined
      ? normalizeAdminEmails(input.adminEmails)
      : normalizeAdminEmails(store.settings.adminEmails);

  store.settings = {
    ...store.settings,
    ...input,
    adminEmails: nextAdminEmails,
    updatedAt: new Date().toISOString(),
  };
  return { ...store.settings };
}

export async function repoUpdateSettingsAsync(
  input: UpdatePlatformSettingsRequest
): Promise<PlatformSettings> {
  const updated = repoUpdateSettings(input);
  const supabase = getSupabaseAdminClient();
  if (supabase) {
    try {
      await supabase
        .from('platform_settings')
        .upsert(
          {
            id: 1,
            default_inflation_rate: updated.defaultInflationRate,
            social_impact_priority_enabled: updated.socialImpactPriorityEnabled,
            social_impact_tie_breaker_pct: updated.socialImpactTieBreakerPct,
            default_cal_id_url: updated.defaultCalIdUrl,
            admin_emails: updated.adminEmails ?? [PRIMARY_ADMIN_EMAIL],
            updated_at: updated.updatedAt,
          },
          { onConflict: 'id' }
        );
    } catch {
      // Non-fatal in-memory cache already updated
    }
  }
  return updated;
}

export function repoUpdateOfferingFlags(input: AdminToggleOfferingRequest): Offering {
  const store = getServerStore();
  const idx = store.offerings.findIndex((o) => o.id === input.offeringId);
  if (idx === -1) {
    throw new PlatformError({
      code: 'NOT_FOUND',
      message: 'Offering not found.',
      status: 404,
    });
  }
  const updated: Offering = {
    ...store.offerings[idx],
    ...(input.isSocialImpact !== undefined ? { isSocialImpact: input.isSocialImpact } : {}),
    ...(input.isMldPreferred !== undefined ? { isMldPreferred: input.isMldPreferred } : {}),
    ...(input.isActive !== undefined ? { isActive: input.isActive } : {}),
  };
  store.offerings[idx] = updated;
  return updated;
}
