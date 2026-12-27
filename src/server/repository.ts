import crypto from 'node:crypto';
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

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function isUuid(value?: string | null): boolean {
  return Boolean(value && UUID_REGEX.test(value));
}

function mapSupabasePlanRow(row: Record<string, unknown>): ZeroInvestPlan {
  return {
    id: String(row.id),
    userId: String(row.user_id),
    profile: row.profile as ZeroInvestPlan['profile'],
    goals: (Array.isArray(row.goals) ? row.goals : []) as ZeroInvestPlan['goals'],
    inflationRate: Number(row.inflation_rate ?? 0.06),
    basicNeedsReserveInr: Number(row.basic_needs_reserve_inr ?? 0),
    tiers: (Array.isArray(row.tiers) ? row.tiers : []) as ZeroInvestPlan['tiers'],
    roadmapEvents: (Array.isArray(row.roadmap_events)
      ? row.roadmap_events
      : []) as ZeroInvestPlan['roadmapEvents'],
    goalBreakdowns: Array.isArray(row.goal_breakdowns)
      ? (row.goal_breakdowns as ZeroInvestPlan['goalBreakdowns'])
      : undefined,
    tier3StressPreview: (row.tier3_stress_preview ??
      undefined) as ZeroInvestPlan['tier3StressPreview'],
    updatedAt: String(row.updated_at ?? row.created_at ?? new Date().toISOString()),
  };
}

function mapSupabaseShareRow(row: Record<string, unknown>): ServerShareRecord {
  return {
    reportId: String(row.report_id),
    shareSlug: String(row.share_slug),
    accessMode: (row.access_mode as ReportShareConfig['accessMode']) ?? 'PRIVATE',
    allowedEmails: Array.isArray(row.allowed_emails)
      ? (row.allowed_emails as string[]).map((e) => e.trim().toLowerCase()).filter(Boolean)
      : [],
    ownerUserId: String(row.owner_user_id),
    ownerEmail: typeof row.owner_email === 'string' && row.owner_email ? row.owner_email : 'owner@zeroinvest.in',
  };
}

export async function repoSavePlanAsync(
  session: AuthUserSession,
  plan: ZeroInvestPlan,
  options?: { createNew?: boolean }
): Promise<{ plan: ZeroInvestPlan; share: ReportShareConfig }> {
  const store = getServerStore();
  const createNew = Boolean(options?.createNew);
  const now = new Date().toISOString();

  const planId =
    !createNew && plan.id && (!isUuid(session.id) || isUuid(plan.id))
      ? plan.id
      : isUuid(session.id)
      ? crypto.randomUUID()
      : `plan-${session.id}-${Date.now()}`;

  const savedPlan: ZeroInvestPlan = {
    ...plan,
    id: planId,
    userId: session.id,
    updatedAt: now,
  };

  store.plansByUser.set(session.id, savedPlan);
  store.plansById.set(planId, savedPlan);

  let share = store.sharesByReportId.get(planId);
  if (!share) {
    const slug = `zi-${planId.replace(/[^a-z0-9]/g, '').slice(0, 8)}-${crypto
      .randomBytes(3)
      .toString('hex')}`;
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

  const supabase = getSupabaseAdminClient();
  if (supabase && isUuid(session.id) && isUuid(planId)) {
    try {
      // Clear previous is_current flag so the unique partial index allows this plan to become current
      await supabase
        .from('plans')
        .update({ is_current: false })
        .eq('user_id', session.id)
        .eq('is_current', true)
        .neq('id', planId);

      const { error: planErr } = await supabase.from('plans').upsert(
        {
          id: planId,
          user_id: session.id,
          profile: savedPlan.profile,
          goals: savedPlan.goals,
          inflation_rate: savedPlan.inflationRate,
          basic_needs_reserve_inr: savedPlan.basicNeedsReserveInr,
          tiers: savedPlan.tiers,
          roadmap_events: savedPlan.roadmapEvents,
          goal_breakdowns: savedPlan.goalBreakdowns ?? [],
          tier3_stress_preview: savedPlan.tier3StressPreview ?? null,
          is_current: true,
          updated_at: now,
        },
        { onConflict: 'id' }
      );

      if (!planErr) {
        const { data: existingShare } = await supabase
          .from('report_shares')
          .select('report_id, owner_user_id, owner_email, share_slug, access_mode, allowed_emails')
          .eq('report_id', planId)
          .maybeSingle();

        if (existingShare) {
          const mapped = mapSupabaseShareRow(existingShare as Record<string, unknown>);
          share = mapped;
          store.sharesByReportId.set(planId, mapped);
          store.sharesBySlug.set(mapped.shareSlug, mapped);
        } else {
          await supabase.from('report_shares').insert({
            report_id: planId,
            owner_user_id: session.id,
            owner_email: session.email,
            share_slug: share.shareSlug,
            access_mode: share.accessMode,
            allowed_emails: share.allowedEmails,
            updated_at: now,
          });
        }
      }
    } catch {
      // Non-fatal: in-memory copy already persisted
    }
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

export async function repoListUserReportsAsync(
  userId: string
): Promise<Array<{ plan: ZeroInvestPlan; share: ReportShareConfig }>> {
  const store = getServerStore();
  const supabase = getSupabaseAdminClient();

  if (supabase && isUuid(userId)) {
    try {
      const { data: planRows, error } = await supabase
        .from('plans')
        .select('*')
        .eq('user_id', userId)
        .order('updated_at', { ascending: false })
        .limit(25);

      if (!error && Array.isArray(planRows) && planRows.length > 0) {
        const planIds = planRows.map((r) => String(r.id));
        const { data: shareRows } = await supabase
          .from('report_shares')
          .select('report_id, owner_user_id, owner_email, share_slug, access_mode, allowed_emails')
          .in('report_id', planIds);

        const shareMap = new Map<string, ServerShareRecord>();
        for (const sr of shareRows ?? []) {
          const mapped = mapSupabaseShareRow(sr as Record<string, unknown>);
          shareMap.set(mapped.reportId, mapped);
          store.sharesByReportId.set(mapped.reportId, mapped);
          store.sharesBySlug.set(mapped.shareSlug, mapped);
        }

        const results: Array<{ plan: ZeroInvestPlan; share: ReportShareConfig }> = [];
        for (const pr of planRows) {
          const plan = mapSupabasePlanRow(pr as Record<string, unknown>);
          store.plansById.set(plan.id, plan);
          let share = shareMap.get(plan.id);
          if (!share) {
            const slug = `zi-${plan.id.replace(/[^a-z0-9]/g, '').slice(0, 8)}-${crypto
              .randomBytes(3)
              .toString('hex')}`;
            share = {
              reportId: plan.id,
              shareSlug: slug,
              accessMode: 'PRIVATE',
              allowedEmails: [],
              ownerUserId: userId,
              ownerEmail: 'owner@zeroinvest.in',
            };
            await supabase.from('report_shares').upsert(
              {
                report_id: plan.id,
                owner_user_id: userId,
                owner_email: share.ownerEmail,
                share_slug: slug,
                access_mode: 'PRIVATE',
                allowed_emails: [],
              },
              { onConflict: 'report_id' }
            );
            store.sharesByReportId.set(plan.id, share);
            store.sharesBySlug.set(slug, share);
          }
          results.push({
            plan,
            share: {
              reportId: share.reportId,
              shareSlug: share.shareSlug,
              accessMode: share.accessMode,
              allowedEmails: [...share.allowedEmails],
            },
          });
        }
        if (results[0]) {
          store.plansByUser.set(userId, results[0].plan);
        }
        return results;
      }
    } catch {
      // Fall back to in-memory store
    }
  }

  // Fallback to in-memory plans for this user
  const memPlans = Array.from(store.plansById.values())
    .filter((p) => p.userId === userId)
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));

  return memPlans
    .map((plan) => {
      const share = store.sharesByReportId.get(plan.id);
      if (!share) return null;
      return {
        plan,
        share: {
          reportId: share.reportId,
          shareSlug: share.shareSlug,
          accessMode: share.accessMode,
          allowedEmails: [...share.allowedEmails],
        },
      };
    })
    .filter((item): item is { plan: ZeroInvestPlan; share: ReportShareConfig } => item !== null);
}

export async function repoGetCurrentPlanAsync(userId: string): Promise<{
  plan: ZeroInvestPlan | null;
  share: ReportShareConfig | null;
}> {
  const reports = await repoListUserReportsAsync(userId);
  if (reports.length > 0) {
    return reports[0];
  }
  return repoGetCurrentPlan(userId);
}

export async function repoResolveAuthorizedReportAsync(
  reportKey: string,
  viewer: AuthUserSession | null
): Promise<{
  plan: ZeroInvestPlan;
  share: ReportShareConfig;
  offerings: Offering[];
  ownerEmail: string;
  isOwner: boolean;
}> {
  const store = getServerStore();
  let share =
    store.sharesBySlug.get(reportKey) ?? store.sharesByReportId.get(reportKey) ?? null;
  let plan = share ? store.plansById.get(share.reportId) ?? null : null;

  const supabase = getSupabaseAdminClient();
  if (supabase && (!share || !plan)) {
    try {
      const query = supabase
        .from('report_shares')
        .select('report_id, owner_user_id, owner_email, share_slug, access_mode, allowed_emails');
      const { data: shareRow } = isUuid(reportKey)
        ? await query.eq('report_id', reportKey).maybeSingle()
        : await query.eq('share_slug', reportKey).maybeSingle();

      if (shareRow) {
        const mappedShare = mapSupabaseShareRow(shareRow as Record<string, unknown>);
        share = mappedShare;
        store.sharesByReportId.set(mappedShare.reportId, mappedShare);
        store.sharesBySlug.set(mappedShare.shareSlug, mappedShare);

        const { data: planRow } = await supabase
          .from('plans')
          .select('*')
          .eq('id', mappedShare.reportId)
          .maybeSingle();

        if (planRow) {
          plan = mapSupabasePlanRow(planRow as Record<string, unknown>);
          store.plansById.set(plan.id, plan);
        }
      }
    } catch {
      // Fall back to in-memory lookup
    }
  }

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

  if (!plan) {
    throw new PlatformError({
      code: 'NOT_FOUND',
      message: 'Underlying plan not found.',
      status: 404,
    });
  }

  const catalog = await repoListOfferings();
  return {
    plan,
    share: {
      reportId: share.reportId,
      shareSlug: share.shareSlug,
      accessMode: share.accessMode,
      allowedEmails: [...share.allowedEmails],
    },
    offerings: catalog.offerings.filter((o) => o.isActive),
    ownerEmail: share.ownerEmail,
    isOwner,
  };
}

export async function repoUpdateReportShareAsync(
  reportKey: string,
  owner: AuthUserSession,
  update: UpdateReportShareRequest
): Promise<{ share: ReportShareConfig; newlyAddedEmails: string[] }> {
  const store = getServerStore();
  let share =
    store.sharesByReportId.get(reportKey) ?? store.sharesBySlug.get(reportKey) ?? null;

  const supabase = getSupabaseAdminClient();
  if (supabase && !share) {
    try {
      const query = supabase
        .from('report_shares')
        .select('report_id, owner_user_id, owner_email, share_slug, access_mode, allowed_emails');
      const { data: shareRow } = isUuid(reportKey)
        ? await query.eq('report_id', reportKey).maybeSingle()
        : await query.eq('share_slug', reportKey).maybeSingle();
      if (shareRow) {
        share = mapSupabaseShareRow(shareRow as Record<string, unknown>);
        store.sharesByReportId.set(share.reportId, share);
        store.sharesBySlug.set(share.shareSlug, share);
      }
    } catch {
      // Fall back to in-memory lookup
    }
  }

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

  const previousEmails = new Set(share.allowedEmails.map((e) => e.trim().toLowerCase()));
  const nextEmails = Array.from(
    new Set(update.allowedEmails.map((e) => e.trim().toLowerCase()).filter(Boolean))
  );
  const newlyAddedEmails = nextEmails.filter((e) => !previousEmails.has(e));

  const now = new Date().toISOString();
  share.accessMode = update.accessMode;
  share.allowedEmails = nextEmails;
  share.ownerEmail = owner.email;

  const existingPlan = store.plansById.get(share.reportId);
  if (existingPlan) {
    existingPlan.updatedAt = now;
  }

  if (supabase && isUuid(share.reportId)) {
    try {
      await Promise.all([
        supabase
          .from('report_shares')
          .update({
            access_mode: share.accessMode,
            allowed_emails: share.allowedEmails,
            owner_email: owner.email,
            updated_at: now,
          })
          .eq('report_id', share.reportId),
        supabase
          .from('plans')
          .update({ updated_at: now })
          .eq('id', share.reportId),
      ]);
    } catch {
      // Non-fatal: in-memory copy already updated
    }
  }

  return {
    share: {
      reportId: share.reportId,
      shareSlug: share.shareSlug,
      accessMode: share.accessMode,
      allowedEmails: [...share.allowedEmails],
    },
    newlyAddedEmails,
  };
}

export async function repoDeleteReportAsync(
  reportKey: string,
  owner: AuthUserSession
): Promise<{ deletedReportId: string }> {
  const store = getServerStore();
  let share =
    store.sharesByReportId.get(reportKey) ?? store.sharesBySlug.get(reportKey) ?? null;

  const supabase = getSupabaseAdminClient();
  if (supabase && !share) {
    try {
      const query = supabase
        .from('report_shares')
        .select('report_id, owner_user_id, owner_email, share_slug, access_mode, allowed_emails');
      const { data: shareRow } = isUuid(reportKey)
        ? await query.eq('report_id', reportKey).maybeSingle()
        : await query.eq('share_slug', reportKey).maybeSingle();
      if (shareRow) {
        share = mapSupabaseShareRow(shareRow as Record<string, unknown>);
      }
    } catch {
      // fall through
    }
  }

  const reportId = share?.reportId ?? (store.plansById.has(reportKey) ? reportKey : null);
  const ownerUserId = share?.ownerUserId ?? store.plansById.get(reportKey)?.userId ?? null;

  if (!reportId || !ownerUserId) {
    throw new PlatformError({
      code: 'NOT_FOUND',
      message: 'This report no longer exists.',
      status: 404,
    });
  }

  if (ownerUserId !== owner.id) {
    throw new PlatformError({
      code: 'FORBIDDEN',
      message: 'Only the report owner can delete this report.',
      status: 403,
    });
  }

  // Delete from Supabase first (report_shares cascades on delete of plans)
  if (supabase && isUuid(reportId)) {
    const { error } = await supabase
      .from('plans')
      .delete()
      .eq('id', reportId)
      .eq('user_id', owner.id);
    if (error) {
      throw new PlatformError({
        code: 'INTERNAL_ERROR',
        message: 'Could not delete report from database. Please try again.',
        status: 500,
      });
    }

    // Ensure the newest remaining plan (if any) is marked as current
    const { data: latestRemaining } = await supabase
      .from('plans')
      .select('id')
      .eq('user_id', owner.id)
      .order('updated_at', { ascending: false })
      .limit(1)
      .maybeSingle();

    if (latestRemaining?.id) {
      await supabase
        .from('plans')
        .update({ is_current: true })
        .eq('id', latestRemaining.id);
    }
  }

  // Remove from in-memory store
  store.plansById.delete(reportId);
  if (share) {
    store.sharesByReportId.delete(share.reportId);
    store.sharesBySlug.delete(share.shareSlug);
  }
  const currentInMem = store.plansByUser.get(owner.id);
  if (currentInMem?.id === reportId) {
    const remaining = Array.from(store.plansById.values())
      .filter((p) => p.userId === owner.id)
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
    if (remaining[0]) {
      store.plansByUser.set(owner.id, remaining[0]);
    } else {
      store.plansByUser.delete(owner.id);
    }
  }

  return { deletedReportId: reportId };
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
