'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import clsx from 'clsx';
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  Compass,
  Edit3,
  FileText,
  Loader2,
  Lock,
  Plus,
  RefreshCw,
  RotateCcw,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import { PlatformApiClient } from '@/contracts/api';
import {
  AuthUserSession,
  GoalBucket,
  GoalCategory,
  LifeGoal,
  Offering,
  TIER_META,
  TierAllocation,
  TierId,
  UserFinanceProfile,
  UserPreferences,
  ZeroInvestPlan,
} from '@/contracts/domain';
import {
  EXAMPLE_LIFE_GOALS,
  EXAMPLE_USER_PROFILE,
  getPlatformClient,
} from '@/contracts/mocks';
import {
  Badge,
  DataCard,
  DisclaimerFooter,
  formatReturnRange,
  Header,
  PillButton,
  RoyalHero,
  SignedReturn,
  TabularInr,
  TierBadge,
} from '@/components/ui';
import { TierInstrumentDrawer } from './TierInstrumentDrawer';

export interface PlannerWorkspaceProps {
  client?: PlatformApiClient;
  skipAuthRedirect?: boolean;
}

const DEFAULT_PROFILE: UserFinanceProfile = {
  investableCapitalInr: 1_000_000,
  existingSafeReservesInr: 300_000,
  basicNeedsSecured: false,
  monthlyInvestableInr: 25_000,
  riskComfort: 'BALANCED',
  isNri: false,
  isAccredited: false,
  allowTier3Acceleration: false,
  tier3AccelerationCapPct: 0.35,
};

const CATEGORY_TO_DEFAULT_BUCKET: Record<GoalCategory, GoalBucket> = {
  BASIC_NEEDS: 'BASIC_NEEDS',
  EDUCATION: 'BUCKET_A_MILESTONE',
  WEDDING: 'BUCKET_A_MILESTONE',
  HOME: 'BUCKET_A_MILESTONE',
  TRAVEL: 'BUCKET_B_LIFESTYLE',
  FI: 'BUCKET_C_WEALTH',
  ENTREPRENEURSHIP: 'BUCKET_C_WEALTH',
  WEALTH: 'BUCKET_C_WEALTH',
};

const CATEGORY_LABELS: Record<GoalCategory, string> = {
  BASIC_NEEDS: 'Basic Household Needs',
  EDUCATION: 'Higher Education',
  WEDDING: 'Wedding / Family Milestone',
  HOME: 'Home Purchase',
  TRAVEL: 'Travel / Sabbatical',
  FI: 'Financial Independence',
  ENTREPRENEURSHIP: 'Venture / Business',
  WEALTH: 'Long-Term Wealth',
};

const BUCKET_LABELS: Record<GoalBucket, string> = {
  BASIC_NEEDS: 'Basic Needs (Vault)',
  BUCKET_A_MILESTONE: 'Bucket A · Must-Have',
  BUCKET_B_LIFESTYLE: 'Bucket B · Lifestyle',
  BUCKET_C_WEALTH: 'Bucket C · Big Dream',
};

const CURRENT_YEAR = 2026;

export function PlannerWorkspace({
  client: providedClient,
  skipAuthRedirect = false,
}: PlannerWorkspaceProps) {
  const client = useMemo(() => providedClient ?? getPlatformClient(), [providedClient]);
  const router = useRouter();

  const [session, setSession] = useState<AuthUserSession | null>(null);
  const [loading, setLoading] = useState(true);
  const [offerings, setOfferings] = useState<Offering[]>([]);
  const [preferences, setPreferences] = useState<UserPreferences>({
    preferredOfferingIds: [],
    preferredInstrumentTypes: [],
    preferredPartners: [],
  });

  // View state: intake (S2) vs active plan (S3)
  const [activeView, setActiveView] = useState<'intake' | 'plan'>('intake');
  const [profile, setProfile] = useState<UserFinanceProfile>(DEFAULT_PROFILE);
  const [incomeBracket, setIncomeBracket] = useState<'BELOW_1CR' | '1CR_TO_2CR' | '2CR_PLUS'>('BELOW_1CR');
  const [goals, setGoals] = useState<LifeGoal[]>([]);
  const [useAi, setUseAi] = useState(true);

  // Add Goal mini-form
  const [newGoalTitle, setNewGoalTitle] = useState('');
  const [newGoalCategory, setNewGoalCategory] = useState<GoalCategory>('EDUCATION');
  const [newGoalBucket, setNewGoalBucket] = useState<GoalBucket>('BUCKET_A_MILESTONE');
  const [newGoalCost, setNewGoalCost] = useState('1500000');
  const [newGoalYear, setNewGoalYear] = useState('2034');
  const [goalError, setGoalError] = useState<string | null>(null);

  // Computed plan state
  const [plan, setPlan] = useState<ZeroInvestPlan | null>(null);
  const [previousPlanSnapshot, setPreviousPlanSnapshot] = useState<ZeroInvestPlan | null>(null);
  const [previousPrefsSnapshot, setPreviousPrefsSnapshot] = useState<UserPreferences | null>(null);
  const [aiFallbackUsed, setAiFallbackUsed] = useState(false);
  const [computing, setComputing] = useState(false);
  const [computeError, setComputeError] = useState<string | null>(null);

  // S4 Drawer
  const [activeDrawerTier, setActiveDrawerTier] = useState<TierId | null>(null);

  // 5-second Goal Undo toast
  const [removedGoalToast, setRemovedGoalToast] = useState<{
    goal: LifeGoal;
    index: number;
  } | null>(null);
  const undoTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const clearUndoTimer = useCallback(() => {
    if (undoTimerRef.current) {
      clearTimeout(undoTimerRef.current);
      undoTimerRef.current = null;
    }
  }, []);

  useEffect(() => {
    return () => clearUndoTimer();
  }, [clearUndoTimer]);

  useEffect(() => {
    let mounted = true;
    const bootstrap = async () => {
      setLoading(true);
      try {
        const s = await client.getSession();
        if (!s) {
          if (!skipAuthRedirect) {
            router.push('/auth?next=/planner');
          }
          if (mounted) setLoading(false);
          return;
        }
        if (!mounted) return;
        setSession(s);

        const [catalogRes, userPrefs, current] = await Promise.all([
          client.listOfferings(),
          client.getPreferences(),
          client.getCurrentPlan(),
        ]);

        if (!mounted) return;
        setOfferings(catalogRes.offerings);
        setPreferences(userPrefs);

        if (current.plan) {
          setPlan(current.plan);
          setProfile(current.plan.profile);
          setIncomeBracket(current.plan.profile.isAccredited ? '2CR_PLUS' : 'BELOW_1CR');
          setGoals(current.plan.goals);
          setActiveView('plan');
        }
      } catch (err) {
        if (mounted) {
          setComputeError(
            err instanceof Error ? err.message : 'Could not load your planner workspace.'
          );
        }
      } finally {
        if (mounted) setLoading(false);
      }
    };
    void bootstrap();
    return () => {
      mounted = false;
    };
  }, [client, router, skipAuthRedirect]);

  const handleLoadExampleProfile = () => {
    setProfile({ ...EXAMPLE_USER_PROFILE });
    setIncomeBracket(EXAMPLE_USER_PROFILE.isAccredited ? '2CR_PLUS' : 'BELOW_1CR');
    setGoals(EXAMPLE_LIFE_GOALS.map((g) => ({ ...g })));
    setGoalError(null);
    setComputeError(null);
  };

  const handleAddGoal = (e: React.FormEvent) => {
    e.preventDefault();
    setGoalError(null);

    const title = newGoalTitle.trim();
    const cost = Number(newGoalCost);
    const targetYear = Number(newGoalYear);

    if (title.length < 2) {
      setGoalError('Give this goal a friendly short name (at least 2 characters).');
      return;
    }
    if (!Number.isFinite(cost) || cost <= 0) {
      setGoalError('Enter a valid today’s cost greater than ₹0.');
      return;
    }
    if (!Number.isInteger(targetYear) || targetYear <= CURRENT_YEAR) {
      setGoalError(`Target year must be in the future (after ${CURRENT_YEAR}).`);
      return;
    }

    const goal: LifeGoal = {
      id: `goal-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      title,
      category: newGoalCategory,
      bucket: newGoalBucket,
      costTodayInr: Math.round(cost),
      targetYear,
    };
    setGoals((prev) => [...prev, goal]);
    setNewGoalTitle('');
  };

  const handleRemoveGoal = (goalId: string) => {
    const idx = goals.findIndex((g) => g.id === goalId);
    if (idx === -1) return;
    const goal = goals[idx];
    setGoals((prev) => prev.filter((g) => g.id !== goalId));

    clearUndoTimer();
    setRemovedGoalToast({ goal, index: idx });
    undoTimerRef.current = setTimeout(() => {
      setRemovedGoalToast(null);
      undoTimerRef.current = null;
    }, 5000);
  };

  const handleUndoRemoveGoal = () => {
    if (!removedGoalToast) return;
    clearUndoTimer();
    setGoals((prev) => {
      const next = [...prev];
      const safeIndex = Math.min(removedGoalToast.index, next.length);
      next.splice(safeIndex, 0, removedGoalToast.goal);
      return next;
    });
    setRemovedGoalToast(null);
  };

  const runComputePlan = async (requestedAi: boolean, overridePrefs?: UserPreferences) => {
    setComputeError(null);
    if (goals.length === 0) {
      setComputeError('Add at least one life goal (or click "Try an example profile") before building your plan.');
      return;
    }
    setComputing(true);
    try {
      if (plan) setPreviousPlanSnapshot(plan);
      const resolvedProfile: UserFinanceProfile = {
        ...profile,
        isAccredited:
          incomeBracket === '2CR_PLUS' ||
          profile.investableCapitalInr + profile.existingSafeReservesInr >= 37_500_000,
      };
      setProfile(resolvedProfile);
      const res = await client.computePlan({
        profile: resolvedProfile,
        goals,
        preferences: overridePrefs ?? preferences,
        useAi: requestedAi,
      });
      setPlan(res.plan);
      setAiFallbackUsed(res.aiFallbackUsed);
      setActiveView('plan');
    } catch (err) {
      setComputeError(
        err instanceof Error ? err.message : 'Unable to compute your plan right now.'
      );
    } finally {
      setComputing(false);
    }
  };

  const handleSwapInstrument = async (
    tierId: TierId,
    oldOfferingId: string,
    newOfferingId: string
  ) => {
    if (!plan) return;
    const replacement = offerings.find((o) => o.id === newOfferingId);
    if (!replacement) return;

    const updatedPlan: ZeroInvestPlan = {
      ...plan,
      tiers: plan.tiers.map((t) => {
        if (t.tier !== tierId) return t;
        return {
          ...t,
          instruments: t.instruments.map((inst) =>
            inst.offeringId === oldOfferingId
              ? {
                  ...inst,
                  offeringId: newOfferingId,
                  selectionMode: 'USER_PREFERENCE' as const,
                  badges: Array.from(
                    new Set([
                      ...(replacement.isMldPreferred && tierId !== 3
                        ? (['PREFERRED_MLD'] as const)
                        : []),
                      ...(replacement.isSocialImpact
                        ? (['SOCIAL_IMPACT_PRIORITY'] as const)
                        : []),
                      'USER_PREFERENCE' as const,
                    ])
                  ),
                  rationale:
                    replacement.strategyThesis ??
                    `Swapped by you into ${TIER_META[tierId].shortTitle}.`,
                }
              : inst
          ),
        };
      }),
    };

    setPreviousPlanSnapshot(plan);
    setPlan(updatedPlan);
    try {
      await client.saveCurrentPlan(updatedPlan);
    } catch {
      // keep optimistic selection
    }
  };

  const handleResetPreferences = async () => {
    setPreviousPrefsSnapshot(preferences);
    const cleared: UserPreferences = {
      preferredOfferingIds: [],
      preferredInstrumentTypes: [],
      preferredPartners: [],
    };
    setPreferences(cleared);
    await client.savePreferences(cleared);
    await runComputePlan(useAi, cleared);
  };

  const handleRestorePreviousPreferences = async () => {
    if (!previousPrefsSnapshot) return;
    setPreferences(previousPrefsSnapshot);
    await client.savePreferences(previousPrefsSnapshot);
    if (previousPlanSnapshot) {
      setPlan(previousPlanSnapshot);
      await client.saveCurrentPlan(previousPlanSnapshot);
    }
    setPreviousPrefsSnapshot(null);
  };

  // Preview numbers for Conscious Tier 3 Acceleration Gate inside S2
  const previewT3Cap = profile.tier3AccelerationCapPct ?? 0.35;
  const previewT3Slice = Math.round(profile.investableCapitalInr * previewT3Cap);
  const previewCrashDip = Math.round(previewT3Slice * 0.3);

  const prefCount =
    preferences.preferredOfferingIds.length +
    preferences.preferredInstrumentTypes.length +
    preferences.preferredPartners.length;

  const activeDrawerAllocation: TierAllocation | null =
    activeDrawerTier && plan
      ? plan.tiers.find((t) => t.tier === activeDrawerTier) ?? null
      : null;

  if (loading) {
    return (
      <div className="flex min-h-screen flex-col bg-canvas">
        <Header />
        <main className="mx-auto flex flex-1 max-w-page items-center justify-center px-4 py-20">
          <div className="text-center">
            <Loader2 className="mx-auto h-7 w-7 animate-spin text-plum stroke-[1.5]" />
            <p className="mt-3 text-sm text-ink-muted">Loading your private ZeroInvest Planner...</p>
          </div>
        </main>
        <DisclaimerFooter />
      </div>
    );
  }

  if (!session) {
    return (
      <div className="flex min-h-screen flex-col bg-canvas">
        <Header />
        <main className="mx-auto flex flex-1 max-w-xl items-center px-4 py-20">
          <DataCard variant="soft" className="w-full text-center">
            <Lock className="mx-auto h-8 w-8 text-plum stroke-[1.5]" />
            <h1 className="mt-4 font-heading text-2xl font-extrabold text-royal">
              Sign in to access your ZeroInvest Planner
            </h1>
            <p className="mt-2 text-sm text-ink-body">
              Your financial profile and life goals stay private and saved.
            </p>
            <div className="mt-6">
              <Link
                href="/auth?next=/planner"
                className="inline-flex items-center gap-2 rounded-full bg-plum px-6 py-2.5 text-sm font-medium text-white hover:bg-plum-hover"
              >
                <span>Go to Sign In</span>
                <ArrowRight className="h-4 w-4 stroke-[1.5]" />
              </Link>
            </div>
          </DataCard>
        </main>
        <DisclaimerFooter />
      </div>
    );
  }

  const totalAllocated = plan ? plan.tiers.reduce((sum, t) => sum + t.allocatedInr, 0) : 0;

  return (
    <div className="flex min-h-screen flex-col bg-canvas pb-20">
      <Header overHero />

      <main className="flex-1">
        <div className="mx-auto max-w-page px-4 pt-6 sm:px-8">
          <RoyalHero
            eyebrow="PRIVATE ZEROINVEST PLANNER"
            title={
              activeView === 'intake'
                ? 'Tell us what your money should achieve. We handle the tiers.'
                : 'Your Calm Three-Tier ZeroInvest Plan.'
            }
            subtitle={
              activeView === 'intake'
                ? 'Zero jargon upfront — secure your household basics in The Vault first, then beat markets passively with vetted partners.'
                : 'Click any Tier card to inspect the underlying PP-MLDs, Northern Arc Social Impact funds, Mutual Funds, or PMS/AIFs picked for you.'
            }
            className="py-10 md:py-12"
            actions={
              <div className="flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={() => setActiveView('intake')}
                  className={clsx(
                    'rounded-full px-5 py-2.5 text-sm font-medium transition',
                    activeView === 'intake'
                      ? 'bg-plum text-cream shadow-zen-dark'
                      : 'border border-violet/40 bg-royal-slate/50 text-cream hover:bg-royal-slate'
                  )}
                >
                  1–2. Finances & Goals
                </button>
                <button
                  type="button"
                  disabled={!plan}
                  onClick={() => plan && setActiveView('plan')}
                  className={clsx(
                    'rounded-full px-5 py-2.5 text-sm font-medium transition disabled:opacity-45',
                    activeView === 'plan'
                      ? 'bg-plum text-cream shadow-zen-dark'
                      : 'border border-violet/40 bg-royal-slate/50 text-cream hover:bg-royal-slate'
                  )}
                >
                  3–5. My Three-Tier Plan
                </button>
                {plan ? (
                  <Link
                    href="/reports"
                    className="inline-flex items-center gap-2 rounded-full border border-cream/30 bg-white/10 px-5 py-2.5 text-sm font-medium text-cream hover:bg-white/20"
                  >
                    <FileText className="h-4 w-4 stroke-[1.5]" />
                    <span>View & Share Report</span>
                  </Link>
                ) : null}
              </div>
            }
          />

          {/* Merged Marketplace Preferences Pill */}
          {prefCount > 0 ? (
            <div className="mt-6 flex flex-wrap items-center justify-between gap-3 rounded-callout border border-plum/25 bg-mist px-5 py-3.5 text-xs text-royal sm:text-sm">
              <div className="flex items-center gap-2.5">
                <Sparkles className="h-4 w-4 text-plum stroke-[1.5]" />
                <span>
                  <strong>
                    {prefCount} Marketplace {prefCount === 1 ? 'Preference' : 'Preferences'}
                  </strong>{' '}
                  active — our engine prioritizes your picks wherever ticket size and lock-in fit.
                </span>
              </div>
              <Link
                href="/marketplace?from=planner"
                className="font-semibold text-plum hover:underline"
              >
                Adjust in Marketplace →
              </Link>
            </div>
          ) : null}

          {computeError ? (
            <div
              role="alert"
              className="mt-6 flex items-center gap-2.5 rounded-2xl border border-negative/30 bg-negative/10 px-5 py-3.5 text-sm font-medium text-negative"
            >
              <AlertCircle className="h-4 w-4 shrink-0 stroke-[1.5]" />
              <span>{computeError}</span>
            </div>
          ) : null}

          {/* ================================================================
           * S2: GUIDED JARGON-FREE INTAKE
           * ================================================================ */}
          {activeView === 'intake' ? (
            <div className="mt-8 space-y-6">
              {/* Quick-fill bar */}
              <div className="flex flex-wrap items-center justify-between gap-4 rounded-callout border border-hairline bg-soft px-6 py-4">
                <div>
                  <p className="font-heading text-base font-extrabold text-royal">
                    Want to explore with realistic numbers first?
                  </p>
                  <p className="text-xs text-ink-muted">
                    One click loads a ₹25 Lakh family profile with college, travel, and passive freedom goals.
                  </p>
                </div>
                <PillButton
                  variant="secondary"
                  size="sm"
                  leftIcon={<Sparkles className="h-3.5 w-3.5 stroke-[1.5]" />}
                  onClick={handleLoadExampleProfile}
                >
                  Try an example profile
                </PillButton>
              </div>

              <div className="grid gap-6 lg:grid-cols-12">
                {/* Step 1: Finances & Foundation */}
                <DataCard variant="elevated" className="lg:col-span-6">
                  <p className="text-xs font-semibold uppercase tracking-eyebrow text-plum">
                    STEP 1 · YOUR FINANCES & FOUNDATION
                  </p>
                  <h2 className="mt-1 font-heading text-2xl font-extrabold text-royal">
                    Start where your balance sheet stands today
                  </h2>

                  <div className="mt-5 grid gap-4 sm:grid-cols-2">
                    <div>
                      <label htmlFor="intake-capital" className="block text-xs font-semibold text-ink-body">
                        Investable Capital (₹)
                      </label>
                      <input
                        id="intake-capital"
                        type="number"
                        min={0}
                        step={5000}
                        value={profile.investableCapitalInr}
                        onChange={(e) =>
                          setProfile((p) => ({
                            ...p,
                            investableCapitalInr: Math.max(0, Number(e.target.value) || 0),
                          }))
                        }
                        className="mt-1.5 w-full rounded-xl border border-hairline-md bg-soft px-4 py-2.5 font-mono text-sm text-ink focus:border-plum focus:bg-white focus:outline-none"
                      />
                      <p className="mt-1 text-[11px] text-ink-muted">
                        Works from ₹5,000 Mutual Funds up to ₹10 Cr+.
                      </p>
                    </div>

                    <div>
                      <label htmlFor="intake-reserves" className="block text-xs font-semibold text-ink-body">
                        Existing Safe Reserves (₹)
                      </label>
                      <input
                        id="intake-reserves"
                        type="number"
                        min={0}
                        step={5000}
                        value={profile.existingSafeReservesInr}
                        onChange={(e) =>
                          setProfile((p) => ({
                            ...p,
                            existingSafeReservesInr: Math.max(0, Number(e.target.value) || 0),
                          }))
                        }
                        className="mt-1.5 w-full rounded-xl border border-hairline-md bg-soft px-4 py-2.5 font-mono text-sm text-ink focus:border-plum focus:bg-white focus:outline-none"
                      />
                      <p className="mt-1 text-[11px] text-ink-muted">
                        Bank FDs, liquid cash, or emergency funds you already hold.
                      </p>
                    </div>

                    <div>
                      <label htmlFor="intake-monthly" className="block text-xs font-semibold text-ink-body">
                        Monthly Investable Surplus (₹)
                      </label>
                      <input
                        id="intake-monthly"
                        type="number"
                        min={0}
                        step={1000}
                        value={profile.monthlyInvestableInr}
                        onChange={(e) =>
                          setProfile((p) => ({
                            ...p,
                            monthlyInvestableInr: Math.max(0, Number(e.target.value) || 0),
                          }))
                        }
                        className="mt-1.5 w-full rounded-xl border border-hairline-md bg-soft px-4 py-2.5 font-mono text-sm text-ink focus:border-plum focus:bg-white focus:outline-none"
                      />
                    </div>

                    <div>
                      <label htmlFor="intake-risk" className="block text-xs font-semibold text-ink-body">
                        Risk Comfort
                      </label>
                      <select
                        id="intake-risk"
                        value={profile.riskComfort}
                        onChange={(e) =>
                          setProfile((p) => ({
                            ...p,
                            riskComfort: e.target.value as UserFinanceProfile['riskComfort'],
                          }))
                        }
                        className="mt-1.5 w-full rounded-xl border border-hairline-md bg-soft px-3.5 py-2.5 text-sm font-medium text-ink focus:border-plum focus:bg-white focus:outline-none"
                      >
                        <option value="CONSERVATIVE">Conservative — Maximum Calm</option>
                        <option value="BALANCED">Balanced — Calm + Smart Growth</option>
                        <option value="GROWTH">Growth — More Surplus Upside</option>
                      </select>
                    </div>
                  </div>

                  {/* Basic Needs Foundation Safeguard */}
                  <div className="mt-5 rounded-2xl border border-positive/25 bg-positive/5 p-4">
                    <label className="flex cursor-pointer items-start gap-3">
                      <input
                        type="checkbox"
                        checked={profile.basicNeedsSecured}
                        onChange={(e) =>
                          setProfile((p) => ({ ...p, basicNeedsSecured: e.target.checked }))
                        }
                        className="mt-1 h-4 w-4 rounded border-hairline-md text-positive focus:ring-positive"
                      />
                      <div>
                        <span className="text-sm font-semibold text-royal">
                          My Basic Needs Foundation is already secured
                        </span>
                        <p className="mt-0.5 text-xs leading-relaxed text-ink-body">
                          Household basics — food, housing/rent, living expenses & primary schooling. When unchecked, ZeroInvest automatically ring-fences a Safety Base reserve in The Vault first.
                        </p>
                      </div>
                    </label>
                  </div>

                  {/* Residency & Income/Net Worth Details (auto-determines eligibility) */}
                  <div className="mt-5 grid gap-4 sm:grid-cols-2">
                    <label className="block text-xs font-semibold text-ink-body">
                      <span>Residency Status</span>
                      <select
                        aria-label="Residency Status"
                        value={profile.isNri ? 'NRI' : 'RESIDENT'}
                        onChange={(e) =>
                          setProfile((p) => ({ ...p, isNri: e.target.value === 'NRI' }))
                        }
                        className="mt-1.5 w-full rounded-xl border border-hairline-md bg-white px-3.5 py-2.5 text-sm font-medium text-ink-dark focus:border-plum focus:outline-none"
                      >
                        <option value="RESIDENT">Resident Indian (INR portfolios)</option>
                        <option value="NRI">NRI / Global Indian (also enables USD sleeves)</option>
                      </select>
                    </label>
                    <label className="block text-xs font-semibold text-ink-body">
                      <span>Annual Income or Net Worth</span>
                      <select
                        aria-label="Annual Income or Net Worth"
                        value={incomeBracket}
                        onChange={(e) => {
                          const next = e.target.value as 'BELOW_1CR' | '1CR_TO_2CR' | '2CR_PLUS';
                          setIncomeBracket(next);
                          setProfile((p) => ({
                            ...p,
                            isAccredited:
                              next === '2CR_PLUS' ||
                              p.investableCapitalInr + p.existingSafeReservesInr >= 37_500_000,
                          }));
                        }}
                        className="mt-1.5 w-full rounded-xl border border-hairline-md bg-white px-3.5 py-2.5 text-sm font-medium text-ink-dark focus:border-plum focus:outline-none"
                      >
                        <option value="BELOW_1CR">Below ₹1 Crore annual income</option>
                        <option value="1CR_TO_2CR">₹1 Crore – ₹2 Crore annual income</option>
                        <option value="2CR_PLUS">
                          ₹2 Crore+ annual income or ₹7.5 Crore+ net worth
                        </option>
                      </select>
                      <span className="mt-1 block text-[11px] font-normal text-ink-muted">
                        Used to automatically check institutional minimum eligibility for your report.
                      </span>
                    </label>
                  </div>

                  {/* Conscious Tier 3 Acceleration Gate */}
                  <div className="mt-5 rounded-2xl border border-warning/30 bg-warning/5 p-4">
                    <label className="flex cursor-pointer items-start gap-3">
                      <input
                        type="checkbox"
                        checked={profile.allowTier3Acceleration}
                        onChange={(e) =>
                          setProfile((p) => ({
                            ...p,
                            allowTier3Acceleration: e.target.checked,
                          }))
                        }
                        className="mt-1 h-4 w-4 rounded border-hairline-md text-warning focus:ring-warning"
                      />
                      <div>
                        <span className="text-sm font-semibold text-royal">
                          Allow Conscious Growth Turbo Acceleration (≥ 5 yr milestones)
                        </span>
                        <p className="mt-0.5 text-xs leading-relaxed text-ink-body">
                          Lets a bounded slice step into Growth Turbo after Basic Needs are protected, aiming to reach far-off milestones faster.
                        </p>
                      </div>
                    </label>

                    {profile.allowTier3Acceleration ? (
                      <div className="mt-3 border-t border-warning/20 pt-3">
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-medium text-ink-body">Max Growth Turbo Acceleration Cap</span>
                          <span className="font-mono font-bold tabular-nums text-royal">
                            {Math.round(previewT3Cap * 100)}%
                          </span>
                        </div>
                        <input
                          type="range"
                          min={0.15}
                          max={0.5}
                          step={0.05}
                          value={previewT3Cap}
                          onChange={(e) =>
                            setProfile((p) => ({
                              ...p,
                              tier3AccelerationCapPct: Number(e.target.value),
                            }))
                          }
                          aria-label="Tier 3 acceleration cap percentage"
                          className="mt-1.5 w-full accent-plum"
                        />
                        <div className="mt-2.5 flex items-start gap-2 rounded-xl bg-white p-3 text-xs">
                          <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-negative stroke-[1.5]" />
                          <p className="text-ink-body">
                            <strong>−30% Year-1 Stress Preview:</strong> If stocks drop{' '}
                            <SignedReturn value={-0.3} /> on a{' '}
                            <TabularInr amount={previewT3Slice} /> slice, expect a temporary dip of{' '}
                            <TabularInr amount={previewCrashDip} className="font-semibold text-negative" />.
                            Never put near-term bills here.
                          </p>
                        </div>
                      </div>
                    ) : null}
                  </div>
                </DataCard>

                {/* Step 2: Life Goals */}
                <DataCard variant="elevated" className="lg:col-span-6 flex flex-col justify-between">
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-eyebrow text-plum">
                      STEP 2 · YOUR LIFE GOALS
                    </p>
                    <h2 className="mt-1 font-heading text-2xl font-extrabold text-royal">
                      What should your money sort out?
                    </h2>

                    {/* Existing Goals List */}
                    <div className="mt-5 space-y-2.5">
                      {goals.length === 0 ? (
                        <div className="rounded-2xl border border-dashed border-hairline-md bg-soft p-6 text-center text-sm text-ink-muted">
                          No goals yet — add one below or click{' '}
                          <button
                            type="button"
                            onClick={handleLoadExampleProfile}
                            className="font-semibold text-plum underline"
                          >
                            Try an example profile
                          </button>
                          .
                        </div>
                      ) : (
                        goals.map((g) => (
                          <div
                            key={g.id}
                            className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-hairline bg-soft px-4 py-3"
                          >
                            <div>
                              <p className="font-heading text-sm font-extrabold text-ink">
                                {g.title}
                              </p>
                              <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-ink-muted">
                                <Badge tone="neutral">{BUCKET_LABELS[g.bucket]}</Badge>
                                <span className="font-mono tabular-nums">
                                  <TabularInr amount={g.costTodayInr} /> today
                                </span>
                                <span className="font-mono tabular-nums">
                                  · Target {g.targetYear}
                                </span>
                              </div>
                            </div>
                            <button
                              type="button"
                              onClick={() => handleRemoveGoal(g.id)}
                              aria-label={`Remove goal ${g.title}`}
                              className="inline-flex items-center gap-1 rounded-full border border-hairline-md bg-white px-3 py-1.5 text-xs font-medium text-negative hover:bg-negative/10"
                            >
                              <Trash2 className="h-3.5 w-3.5 stroke-[1.5]" />
                              <span>Remove</span>
                            </button>
                          </div>
                        ))
                      )}
                    </div>

                    {/* Add Goal Form */}
                    <form
                      onSubmit={handleAddGoal}
                      noValidate
                      className="mt-5 rounded-2xl border border-hairline bg-soft p-4"
                    >
                      <p className="text-xs font-semibold uppercase tracking-wider text-royal">
                        Add a Life Goal
                      </p>
                      {goalError ? (
                        <p role="alert" className="mt-2 text-xs font-medium text-negative">
                          {goalError}
                        </p>
                      ) : null}

                      <div className="mt-3 grid gap-3 sm:grid-cols-2">
                        <input
                          type="text"
                          value={newGoalTitle}
                          onChange={(e) => setNewGoalTitle(e.target.value)}
                          placeholder="e.g., Son's Masters, Home Down-Payment"
                          aria-label="Goal title"
                          className="rounded-xl border border-hairline-md bg-white px-3.5 py-2 text-sm text-ink focus:border-plum focus:outline-none sm:col-span-2"
                        />
                        <select
                          aria-label="Goal category"
                          value={newGoalCategory}
                          onChange={(e) => {
                            const cat = e.target.value as GoalCategory;
                            setNewGoalCategory(cat);
                            setNewGoalBucket(CATEGORY_TO_DEFAULT_BUCKET[cat]);
                          }}
                          className="rounded-xl border border-hairline-md bg-white px-3 py-2 text-xs font-medium text-ink focus:border-plum focus:outline-none"
                        >
                          {(Object.keys(CATEGORY_LABELS) as GoalCategory[]).map((cat) => (
                            <option key={cat} value={cat}>
                              {CATEGORY_LABELS[cat]}
                            </option>
                          ))}
                        </select>
                        <select
                          aria-label="Goal bucket"
                          value={newGoalBucket}
                          onChange={(e) => setNewGoalBucket(e.target.value as GoalBucket)}
                          className="rounded-xl border border-hairline-md bg-white px-3 py-2 text-xs font-medium text-ink focus:border-plum focus:outline-none"
                        >
                          {(Object.keys(BUCKET_LABELS) as GoalBucket[]).map((b) => (
                            <option key={b} value={b}>
                              {BUCKET_LABELS[b]}
                            </option>
                          ))}
                        </select>
                        <input
                          type="number"
                          value={newGoalCost}
                          onChange={(e) => setNewGoalCost(e.target.value)}
                          placeholder="Cost today (₹)"
                          aria-label="Goal cost today in INR"
                          className="rounded-xl border border-hairline-md bg-white px-3.5 py-2 font-mono text-xs text-ink focus:border-plum focus:outline-none"
                        />
                        <input
                          type="number"
                          value={newGoalYear}
                          onChange={(e) => setNewGoalYear(e.target.value)}
                          placeholder="Target year"
                          aria-label="Goal target year"
                          className="rounded-xl border border-hairline-md bg-white px-3.5 py-2 font-mono text-xs text-ink focus:border-plum focus:outline-none"
                        />
                      </div>

                      <div className="mt-3">
                        <PillButton
                          type="submit"
                          variant="secondary"
                          size="sm"
                          leftIcon={<Plus className="h-3.5 w-3.5 stroke-[1.5]" />}
                        >
                          Add Goal
                        </PillButton>
                      </div>
                    </form>
                  </div>

                  {/* Build Plan CTA */}
                  <div className="mt-6 border-t border-hairline pt-5">
                    <label className="mb-4 flex cursor-pointer items-center gap-2 text-xs text-ink-body">
                      <input
                        type="checkbox"
                        checked={useAi}
                        onChange={(e) => setUseAi(e.target.checked)}
                        className="rounded border-hairline-md text-plum focus:ring-plum"
                      />
                      <span>
                        Use OpenRouter AI for playful plain-English rationales (falls back cleanly to rules if offline)
                      </span>
                    </label>
                    <PillButton
                      variant="primary"
                      size="lg"
                      disabled={computing}
                      onClick={() => void runComputePlan(useAi)}
                      className="w-full"
                      leftIcon={
                        computing ? (
                          <Loader2 className="h-4 w-4 animate-spin stroke-[1.5]" />
                        ) : (
                          <Sparkles className="h-4 w-4 stroke-[1.5]" />
                        )
                      }
                      rightIcon={<ArrowRight className="h-4 w-4 stroke-[1.5]" />}
                    >
                      {computing ? 'Building Your 3-Tier Plan...' : 'Build My ZeroInvest Plan'}
                    </PillButton>
                  </div>
                </DataCard>
              </div>
            </div>
          ) : plan ? (
            /* ================================================================
             * S3: MY ZEROINVEST THREE-TIER PLAN
             * ================================================================ */
            <div className="mt-8 space-y-8" data-testid="planner-results-view">
              {/* Status Banners: Basic Needs Reserve, AI Fallback, Preference Warnings */}
              {plan.basicNeedsReserveInr > 0 ? (
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-callout border border-positive/30 bg-positive/10 px-6 py-4 text-sm text-positive">
                  <div className="flex items-center gap-2.5">
                    <ShieldCheck className="h-5 w-5 shrink-0 stroke-[1.5]" />
                    <span>
                      <strong>Basic Needs Foundation Ring-Fenced:</strong>{' '}
                      <TabularInr amount={plan.basicNeedsReserveInr} className="font-bold" /> is
                      protected inside The Vault (Safety Base) before stepping upward.
                    </span>
                  </div>
                </div>
              ) : null}

              {aiFallbackUsed ? (
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-callout border border-plum/25 bg-soft px-6 py-3.5 text-xs text-ink-body sm:text-sm">
                  <span>
                    <strong>Standard rule-based selection applied</strong> — Principal-Protected MLD & Northern Arc Social Impact priorities preserved.
                  </span>
                  <PillButton
                    variant="outline"
                    size="sm"
                    disabled={computing}
                    leftIcon={<RefreshCw className="h-3.5 w-3.5 stroke-[1.5]" />}
                    onClick={() => void runComputePlan(true)}
                  >
                    Retry AI Selection
                  </PillButton>
                </div>
              ) : null}

              {plan.preferenceWarnings && plan.preferenceWarnings.length > 0 ? (
                <div className="rounded-callout border border-warning/30 bg-warning/10 px-6 py-4 text-xs text-warning sm:text-sm">
                  <p className="font-semibold">A quick heads-up on saved preferences:</p>
                  <ul className="mt-1 space-y-1">
                    {plan.preferenceWarnings.map((w) => (
                      <li key={w}>• {w}</li>
                    ))}
                  </ul>
                </div>
              ) : null}

              {/* Ascending ZeroInvest Allocation Bar (#F3EFFA -> #E4DAF5 -> #B397D9 -> #7B5FA8) */}
              <DataCard variant="soft" padding="md">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-eyebrow text-plum">
                      CAPITAL ALLOCATION LADDER
                    </p>
                    <p className="mt-1 font-heading text-xl font-extrabold text-royal">
                      Total Planned Capital:{' '}
                      <TabularInr amount={totalAllocated} className="text-royal" />
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-3 text-xs">
                    {plan.tiers.map((t) => {
                      const pct =
                        totalAllocated > 0
                          ? Math.round((t.allocatedInr / totalAllocated) * 100)
                          : 0;
                      const swatch =
                        t.tier === 1
                          ? 'bg-lilac'
                          : t.tier === 2
                          ? 'bg-violet'
                          : 'bg-plum';
                      return (
                        <span key={t.tier} className="inline-flex items-center gap-1.5 text-ink-body">
                          <span className={`h-2.5 w-2.5 rounded-full ${swatch}`} />
                          <span>
                            {TIER_META[t.tier].shortTitle}{' '}
                            <strong className="font-mono tabular-nums">{pct}%</strong>
                          </span>
                        </span>
                      );
                    })}
                  </div>
                </div>
                <div className="mt-4 flex h-4 w-full overflow-hidden rounded-full bg-mist">
                  {plan.tiers.map((t) => {
                    const pct =
                      totalAllocated > 0 ? (t.allocatedInr / totalAllocated) * 100 : 0;
                    const bg =
                      t.tier === 1
                        ? 'bg-lilac'
                        : t.tier === 2
                        ? 'bg-violet'
                        : 'bg-plum';
                    return (
                      <div
                        key={t.tier}
                        style={{ width: `${pct}%` }}
                        className={clsx(bg, 'h-full transition-all duration-500')}
                        title={`${t.label}: ${Math.round(pct)}%`}
                      />
                    );
                  })}
                </div>
              </DataCard>

              {/* 3 Clickable Tier Cards */}
              <div className="grid gap-6 md:grid-cols-3">
                {plan.tiers.map((t) => {
                  const pct =
                    totalAllocated > 0 ? Math.round((t.allocatedInr / totalAllocated) * 100) : 0;
                  return (
                    <button
                      key={t.tier}
                      type="button"
                      data-testid={`tier-card-${t.tier}`}
                      onClick={() => setActiveDrawerTier(t.tier)}
                      className="text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-plum rounded-card"
                    >
                      <DataCard variant="elevated" className="h-full flex flex-col justify-between">
                        <div>
                          <div className="flex items-center justify-between gap-2">
                            <TierBadge tier={t.tier} />
                            <span className="font-mono text-xs font-medium tabular-nums text-ink-muted">
                              {pct}% share
                            </span>
                          </div>
                          <h3 className="mt-4 font-heading text-2xl font-extrabold text-royal">
                            {t.label}
                          </h3>
                          <p className="mt-1 text-xs text-ink-muted">{TIER_META[t.tier].tagline}</p>

                          <p className="mt-5 text-3xl font-extrabold text-ink">
                            <TabularInr amount={t.allocatedInr} />
                          </p>
                          <p className="mt-1 font-mono text-sm font-semibold tabular-nums text-positive-bold">
                            {formatReturnRange(t.expectedReturnMin, t.expectedReturnMax)}
                          </p>
                        </div>

                        <div className="mt-6 flex items-center justify-between border-t border-hairline pt-4 text-xs font-semibold text-plum">
                          <span>
                            {t.instruments.length}{' '}
                            {t.instruments.length === 1 ? 'instrument' : 'instruments'} selected
                          </span>
                          <span className="inline-flex items-center gap-1">
                            <span>Click to inspect selected instruments</span>
                            <ArrowRight className="h-3.5 w-3.5 stroke-[1.5]" />
                          </span>
                        </div>
                      </DataCard>
                    </button>
                  );
                })}
              </div>

              {/* Tier 3 Downside Stress Preview */}
              {plan.tier3StressPreview ? (
                <DataCard variant="soft" className="border-warning/30">
                  <div className="flex flex-wrap items-center justify-between gap-4">
                    <div className="flex items-start gap-3">
                      <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0 text-warning stroke-[1.5]" />
                      <div>
                        <p className="text-xs font-semibold uppercase tracking-eyebrow text-warning">
                          YEAR-1 −30% STRESS TEST
                        </p>
                        <p className="mt-1 text-sm text-ink-body">
                          {plan.tier3StressPreview.summary}
                        </p>
                      </div>
                    </div>
                    <div className="flex gap-5 font-mono text-xs tabular-nums">
                      <div>
                        <span className="text-ink-muted">Temp Dip</span>
                        <p className="text-base font-bold text-negative">
                          <TabularInr amount={-plan.tier3StressPreview.year1CrashLossInr} />
                        </p>
                      </div>
                      <div>
                        <span className="text-ink-muted">Shielded Core</span>
                        <p className="text-base font-bold text-positive-bold">
                          <TabularInr amount={plan.tier3StressPreview.protectedFoundationInr} />
                        </p>
                      </div>
                    </div>
                  </div>
                </DataCard>
              ) : null}

              {/* Per-Goal Inflation-Adjusted Breakdown Table */}
              <DataCard variant="elevated">
                <p className="text-xs font-semibold uppercase tracking-eyebrow text-plum">
                  STEP 3 · INFLATION-ADJUSTED GOAL MATH ({Math.round(plan.inflationRate * 100)}% p.a.)
                </p>
                <h2 className="mt-1 font-heading text-2xl font-extrabold text-royal">
                  Your life goals translated to calm tiers
                </h2>
                <div className="comparison-table-shell mt-5 overflow-x-auto">
                  <table className="w-full min-w-[680px] text-left text-xs">
                    <thead>
                      <tr className="text-[11px] uppercase tracking-wider text-ink-muted">
                        <th className="px-4 py-3">Life Goal</th>
                        <th className="px-4 py-3">Cost Today</th>
                        <th className="px-4 py-3">Future Need</th>
                        <th className="px-4 py-3">Horizon</th>
                        <th className="px-4 py-3">Req. Return</th>
                        <th className="px-4 py-3">Assigned Tier</th>
                      </tr>
                    </thead>
                    <tbody>
                      {(plan.goalBreakdowns ?? []).map((gb) => (
                        <tr key={gb.goalId}>
                          <td className="px-4 py-3">
                            <p className="font-semibold text-ink">{gb.title}</p>
                            <p className="text-ink-muted">{gb.note}</p>
                          </td>
                          <td className="px-4 py-3">
                            <TabularInr amount={gb.costTodayInr} />
                          </td>
                          <td className="px-4 py-3 font-semibold text-royal">
                            <TabularInr amount={gb.futureNeedInr} />
                          </td>
                          <td className="px-4 py-3 font-mono tabular-nums">{gb.yearsLeft} yrs</td>
                          <td className="px-4 py-3">
                            <SignedReturn value={gb.requiredReturn} />
                          </td>
                          <td className="px-4 py-3">
                            <TierBadge tier={gb.assignedTier} />
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </DataCard>

              {/* Step 5: Interactive Projected Maturity & Rebalancing Roadmap */}
              <DataCard variant="elevated">
                <p className="text-xs font-semibold uppercase tracking-eyebrow text-plum">
                  STEP 5 · PROJECTED MONITORING & REBALANCING ROADMAP
                </p>
                <h2 className="mt-1 font-heading text-2xl font-extrabold text-royal">
                  When to review, harvest surplus, and recover your seed
                </h2>
                <div className="mt-5 grid gap-4 md:grid-cols-2 lg:grid-cols-3">
                  {plan.roadmapEvents.map((ev, idx) => (
                    <div
                      key={`${ev.year}-${ev.type}-${idx}`}
                      className="rounded-callout border border-hairline bg-soft p-5"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="rounded-full bg-royal px-3 py-1 font-mono text-xs font-bold tabular-nums text-cream">
                          {ev.year}
                        </span>
                        <Badge tone={ev.type === 'RECOVER_SEED' || ev.type === 'GOAL_FUNDED' ? 'positive' : 'plum'}>
                          {ev.type.replace('_', ' ')}
                        </Badge>
                      </div>
                      <h3 className="mt-3 font-heading text-base font-extrabold text-ink">
                        {ev.title}
                      </h3>
                      <p className="mt-1.5 text-xs leading-relaxed text-ink-body">{ev.summary}</p>
                      {ev.estimatedValueInr ? (
                        <p className="mt-3 font-mono text-xs font-semibold tabular-nums text-royal">
                          Est. Checkpoint Value: <TabularInr amount={ev.estimatedValueInr} />
                        </p>
                      ) : null}
                    </div>
                  ))}
                </div>
              </DataCard>

              {/* Action Bar */}
              <div className="flex flex-wrap items-center justify-between gap-4 rounded-card border border-hairline bg-soft p-6">
                <div className="flex flex-wrap items-center gap-3">
                  <Link
                    href="/reports"
                    className="inline-flex items-center gap-2 rounded-full bg-plum px-6 py-3 text-sm font-medium text-white shadow-sm transition hover:bg-plum-hover"
                  >
                    <FileText className="h-4 w-4 stroke-[1.5]" />
                    <span>View & Share Personalised Report</span>
                  </Link>
                  <PillButton
                    variant="outline"
                    size="md"
                    leftIcon={<Edit3 className="h-4 w-4 stroke-[1.5]" />}
                    onClick={() => setActiveView('intake')}
                  >
                    Edit Finances & Goals
                  </PillButton>
                  <Link
                    href="/marketplace?from=planner"
                    className="inline-flex items-center gap-2 rounded-full border border-hairline-md bg-white px-5 py-2.5 text-sm font-medium text-royal hover:bg-mist"
                  >
                    <Compass className="h-4 w-4 stroke-[1.5]" />
                    <span>Open Marketplace</span>
                  </Link>
                </div>

                <div className="flex items-center gap-2">
                  {previousPrefsSnapshot ? (
                    <PillButton
                      variant="secondary"
                      size="sm"
                      leftIcon={<RotateCcw className="h-3.5 w-3.5 stroke-[1.5]" />}
                      onClick={() => void handleRestorePreviousPreferences()}
                    >
                      Restore previous selection
                    </PillButton>
                  ) : prefCount > 0 ? (
                    <PillButton
                      variant="ghost"
                      size="sm"
                      onClick={() => void handleResetPreferences()}
                    >
                      Reset Custom Preferences
                    </PillButton>
                  ) : null}
                </div>
              </div>
            </div>
          ) : null}
        </div>
      </main>

      {/* 5-second Undo Toast on Goal Removal */}
      {removedGoalToast ? (
        <div
          role="status"
          aria-live="polite"
          data-testid="goal-undo-toast"
          className="fixed bottom-6 right-4 z-50 flex items-center gap-3 rounded-full border border-violet/30 bg-royal px-5 py-3 text-xs font-medium text-cream shadow-zen-dark sm:right-8 sm:text-sm"
        >
          <CheckCircle2 className="h-4 w-4 text-positive-dark stroke-[1.5]" />
          <span>Removed “{removedGoalToast.goal.title}”</span>
          <button
            type="button"
            onClick={handleUndoRemoveGoal}
            className="rounded-full bg-plum px-3.5 py-1 text-xs font-semibold text-white hover:bg-plum-hover-dark"
          >
            Restore Goal
          </button>
          <button
            type="button"
            onClick={() => {
              clearUndoTimer();
              setRemovedGoalToast(null);
            }}
            aria-label="Dismiss notification"
            className="text-cream/70 hover:text-cream"
          >
            <X className="h-4 w-4 stroke-[1.5]" />
          </button>
        </div>
      ) : null}

      {/* S4 Tier Instrument Drawer */}
      <TierInstrumentDrawer
        tierAllocation={activeDrawerAllocation}
        offerings={offerings}
        onClose={() => setActiveDrawerTier(null)}
        onSwapInstrument={(tier, oldId, newId) => void handleSwapInstrument(tier, oldId, newId)}
      />

      <DisclaimerFooter />
    </div>
  );
}
