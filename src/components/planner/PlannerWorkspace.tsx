'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import clsx from 'clsx';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Compass,
  Edit3,
  FileText,
  Loader2,
  Lock,
  MessageSquare,
  Plus,
  RefreshCw,
  RotateCcw,
  Send,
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
  INSTRUMENT_FRIENDLY_META,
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
  const [intakeStep, setIntakeStep] = useState<1 | 2 | 3>(1);
  const [profile, setProfile] = useState<UserFinanceProfile>(DEFAULT_PROFILE);
  const [monthlyExpensesInr, setMonthlyExpensesInr] = useState<number>(65_000);
  const [incomeBracket, setIncomeBracket] = useState<'BELOW_1CR' | '1CR_TO_2CR' | '2CR_PLUS'>('BELOW_1CR');
  const [goals, setGoals] = useState<LifeGoal[]>([]);
  const [useAi, setUseAi] = useState(true);

  // Step 3 & Post-Plan AI Planner Chat state
  const [chatMessages, setChatMessages] = useState<
    Array<{
      role: 'user' | 'assistant';
      content: string;
      appliedChanges?: string[];
    }>
  >([]);
  const [chatInput, setChatInput] = useState('');
  const [chatLoading, setChatLoading] = useState(false);
  const [chatMode, setChatMode] = useState<'heuristic' | 'openrouter'>('heuristic');
  const MAX_POST_PLAN_CHAT_QUERIES = 5;
  const [postPlanQueriesUsed, setPostPlanQueriesUsed] = useState(0);
  const postPlanQueriesRemaining = Math.max(0, MAX_POST_PLAN_CHAT_QUERIES - postPlanQueriesUsed);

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
          const totalPrefs =
            userPrefs.preferredOfferingIds.length +
            userPrefs.preferredInstrumentTypes.length +
            userPrefs.preferredPartners.length;
          const urlParams =
            typeof window !== 'undefined' ? new URLSearchParams(window.location.search) : null;
          const applyRequested = urlParams?.get('applyPrefs') === '1';
          const planOfferingIds = new Set(
            current.plan.tiers.flatMap((t) => t.instruments.map((i) => i.offeringId))
          );
          const hasUnappliedOfferingPref = userPrefs.preferredOfferingIds.some(
            (id) => !planOfferingIds.has(id)
          );

          setProfile(current.plan.profile);
          setIncomeBracket(current.plan.profile.isAccredited ? '2CR_PLUS' : 'BELOW_1CR');
          setGoals(current.plan.goals);

          if (totalPrefs > 0 && (applyRequested || hasUnappliedOfferingPref)) {
            const recomputed = await client.computePlan({
              profile: current.plan.profile,
              goals: current.plan.goals,
              preferences: userPrefs,
              useAi: true,
            });
            if (!mounted) return;
            setPlan(recomputed.plan);
            setAiFallbackUsed(recomputed.aiFallbackUsed);
            setActiveView('plan');
            if (applyRequested && typeof window !== 'undefined') {
              window.history.replaceState({}, '', '/planner');
            }
          } else {
            setPlan(current.plan);
            setActiveView('plan');
          }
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

  const computeBasicNeedsSecured = (safeReserves: number, expenses: number) =>
    expenses > 0 ? safeReserves >= expenses * 6 : safeReserves >= 300_000;

  const requestAiPlannerChat = useCallback(
    async (history: Array<{ role: 'user' | 'assistant'; content: string }>) => {
      setChatLoading(true);
      try {
        const res = await fetch('/api/planner/chat', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            profile: {
              investableCapitalInr: profile.investableCapitalInr,
              existingSafeReservesInr: profile.existingSafeReservesInr,
              monthlyInvestableInr: profile.monthlyInvestableInr,
              monthlyExpensesInr,
              riskComfort: profile.riskComfort,
              isNri: profile.isNri,
              isAccredited:
                incomeBracket === '2CR_PLUS' ||
                profile.investableCapitalInr + profile.existingSafeReservesInr >= 37_500_000,
              allowTier3Acceleration: profile.allowTier3Acceleration,
            },
            goals: goals.map((g) => ({
              title: g.title,
              costTodayInr: g.costTodayInr,
              targetYear: g.targetYear,
              bucket: g.bucket,
            })),
            ...(plan
              ? {
                  postPlanQueryCount: postPlanQueriesUsed + 1,
                  activePlan: {
                    basicNeedsReserveInr: plan.basicNeedsReserveInr,
                    tiers: plan.tiers.map((t) => ({
                      tier: t.tier,
                      allocatedInr: t.allocatedInr,
                      instruments: t.instruments.map((i) => ({
                        offeringId: i.offeringId,
                        allocatedInr: i.allocatedInr,
                      })),
                    })),
                  },
                  catalogSummary: offerings
                    .filter((o) => o.isActive)
                    .slice(0, 35)
                    .map((o) => ({
                      id: o.id,
                      name: o.name,
                      partner: o.partner,
                      tier: o.tier,
                      instrumentType: o.instrumentType,
                      minTicket: o.minTicket,
                      isSocialImpact: o.isSocialImpact,
                      isDipOpportunity: Boolean(o.isDipOpportunity),
                    })),
                }
              : {}),
            messages: history.map((m) => ({ role: m.role, content: m.content })),
          }),
        });
        if (res.ok) {
          const data = (await res.json()) as {
            reply: string;
            mode?: 'heuristic' | 'openrouter';
            readyToBuild?: boolean;
            planChanges?: {
              summaryBullets?: string[];
              riskComfort?: 'CONSERVATIVE' | 'BALANCED' | 'GROWTH';
              allowTier3Acceleration?: boolean;
              tier3AccelerationCapPct?: number;
              addPreferredOfferingIds?: string[];
              addPreferredInstrumentTypes?: Offering['instrumentType'][];
              addPreferredPartners?: string[];
              clearPreferences?: boolean;
            };
          };
          setChatMode(data.mode ?? 'heuristic');

          const appliedBullets: string[] = [];
          if (plan && data.planChanges) {
            const pc = data.planChanges;
            const nextPrefs: UserPreferences = pc.clearPreferences
              ? { preferredOfferingIds: [], preferredInstrumentTypes: [], preferredPartners: [] }
              : {
                  preferredOfferingIds: Array.from(
                    new Set([
                      ...preferences.preferredOfferingIds,
                      ...(pc.addPreferredOfferingIds ?? []),
                    ])
                  ),
                  preferredInstrumentTypes: Array.from(
                    new Set([
                      ...preferences.preferredInstrumentTypes,
                      ...(pc.addPreferredInstrumentTypes ?? []),
                    ])
                  ),
                  preferredPartners: Array.from(
                    new Set([
                      ...preferences.preferredPartners,
                      ...(pc.addPreferredPartners ?? []),
                    ])
                  ),
                };

            const prefsChanged =
              pc.clearPreferences ||
              (pc.addPreferredOfferingIds?.length ?? 0) > 0 ||
              (pc.addPreferredInstrumentTypes?.length ?? 0) > 0 ||
              (pc.addPreferredPartners?.length ?? 0) > 0;

            if (prefsChanged) {
              setPreviousPrefsSnapshot(preferences);
              const savedPrefs = await client.savePreferences(nextPrefs);
              setPreferences(savedPrefs);
            }

            const nextProfile: UserFinanceProfile = {
              ...profile,
              ...(pc.riskComfort ? { riskComfort: pc.riskComfort } : {}),
              ...(pc.allowTier3Acceleration !== undefined
                ? { allowTier3Acceleration: pc.allowTier3Acceleration }
                : {}),
              ...(pc.tier3AccelerationCapPct !== undefined
                ? { tier3AccelerationCapPct: pc.tier3AccelerationCapPct }
                : {}),
              basicNeedsSecured: computeBasicNeedsSecured(
                profile.existingSafeReservesInr,
                monthlyExpensesInr
              ),
              isAccredited:
                incomeBracket === '2CR_PLUS' ||
                profile.investableCapitalInr + profile.existingSafeReservesInr >= 37_500_000,
            };
            setProfile(nextProfile);
            setPreviousPlanSnapshot(plan);

            const recomputed = await client.computePlan({
              profile: nextProfile,
              goals,
              preferences: nextPrefs,
              useAi,
            });
            setPlan(recomputed.plan);
            setAiFallbackUsed(recomputed.aiFallbackUsed);

            if (pc.summaryBullets) appliedBullets.push(...pc.summaryBullets);
            for (const tierId of [1, 2, 3] as const) {
              const prevAmt = plan.tiers.find((t) => t.tier === tierId)?.allocatedInr ?? 0;
              const nextAmt =
                recomputed.plan.tiers.find((t) => t.tier === tierId)?.allocatedInr ?? 0;
              if (prevAmt !== nextAmt) {
                appliedBullets.push(
                  `${TIER_META[tierId].shortTitle}: ₹${prevAmt.toLocaleString('en-IN')} → ₹${nextAmt.toLocaleString('en-IN')}`
                );
              }
            }
          }

          setChatMessages([
            ...history,
            {
              role: 'assistant',
              content: data.reply,
              ...(appliedBullets.length > 0 ? { appliedChanges: appliedBullets } : {}),
            },
          ]);

          const prePlanUserTurns = history.filter((m) => m.role === 'user').length;
          if (!plan && (data.readyToBuild || prePlanUserTurns >= 5)) {
            setTimeout(() => {
              void runComputePlan(useAi);
            }, 600);
          }
          return;
        }
      } catch {
        // Fall through to client-side fallback when API is unreachable (e.g. unit tests)
      } finally {
        setChatLoading(false);
      }

      const userCount = history.filter((m) => m.role === 'user').length;
      const months =
        monthlyExpensesInr > 0
          ? Math.round((profile.existingSafeReservesInr / monthlyExpensesInr) * 10) / 10
          : null;
      const fallbackReply = plan
        ? `Your plan currently keeps ₹${Math.round(plan.basicNeedsReserveInr).toLocaleString('en-IN')} protected in your Safety Cushion and divides the rest across ${plan.tiers.filter((t) => t.allocatedInr > 0).length} buckets based on when you need the money. Ask me to explain any part in simple words, or tell me if you want your plan to feel safer or aim for higher long-term growth.`
        : userCount === 0
          ? `${
              months !== null
                ? `Your existing safe savings cover roughly ${months} months of household expenses, which helps us decide how much emergency cash to keep on hand.`
                : `I see ₹${Math.round(profile.investableCapitalInr).toLocaleString('en-IN')} ready to invest across ${goals.length} goal${goals.length === 1 ? '' : 's'}.`
            } Before I build your plan, could you tell me if anyone depends on your income, whether you need cash for any big expenses in the next 12 months, and if you prefer regular monthly payouts or letting your savings grow quietly over time?`
          : `Thanks for sharing that—I have factored your comfort level into your safety cushion and ${goals.length} goal timeline${goals.length === 1 ? '' : 's'}. Click "Build My ZeroInvest Plan" below whenever you are ready, and I will explain every step in plain English!`;
      setChatMode('heuristic');
      setChatMessages([...history, { role: 'assistant', content: fallbackReply }]);
      if (!plan && userCount >= 2) {
        setTimeout(() => {
          void runComputePlan(useAi);
        }, 600);
      }
    },
    [client, goals, incomeBracket, monthlyExpensesInr, offerings, plan, preferences, profile, useAi]
  );

  useEffect(() => {
    if (activeView === 'intake' && intakeStep === 3 && chatMessages.length === 0 && !chatLoading) {
      void requestAiPlannerChat([]);
    }
  }, [activeView, intakeStep, chatMessages.length, chatLoading, requestAiPlannerChat]);

  const handleSendChat = async (textOverride?: string) => {
    const trimmed = (textOverride ?? chatInput).trim();
    if (!trimmed || chatLoading) return;
    if (activeView === 'plan' && plan) {
      if (postPlanQueriesUsed >= MAX_POST_PLAN_CHAT_QUERIES) return;
      setPostPlanQueriesUsed((prev) => prev + 1);
    }
    if (!textOverride) setChatInput('');
    const nextHistory = [...chatMessages, { role: 'user' as const, content: trimmed }];
    setChatMessages(nextHistory);
    await requestAiPlannerChat(nextHistory);
  };

  const handleLoadExampleProfile = () => {
    setProfile({ ...EXAMPLE_USER_PROFILE });
    setMonthlyExpensesInr(65_000);
    setIncomeBracket(EXAMPLE_USER_PROFILE.isAccredited ? '2CR_PLUS' : 'BELOW_1CR');
    setGoals(EXAMPLE_LIFE_GOALS.map((g) => ({ ...g })));
    setChatMessages([]);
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
        basicNeedsSecured: computeBasicNeedsSecured(
          profile.existingSafeReservesInr,
          monthlyExpensesInr
        ),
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
              <div className="flex flex-wrap items-center gap-3">
                {plan ? (
                  <PillButton
                    variant="secondary"
                    size="sm"
                    disabled={computing}
                    onClick={() => void runComputePlan(useAi, preferences)}
                  >
                    {computing ? 'Applying...' : 'Apply to My Plan Now'}
                  </PillButton>
                ) : null}
                <Link
                  href="/marketplace?from=planner"
                  className="font-semibold text-plum hover:underline"
                >
                  Adjust in Marketplace →
                </Link>
              </div>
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
           * S2: 3-STEP GUIDED JARGON-FREE INTAKE (1 STEP AT A TIME)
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

              {/* 3-Step Wizard Progress Bar */}
              <div
                aria-label="Planner intake steps"
                className="flex flex-wrap items-center gap-2 rounded-2xl border border-hairline bg-white p-2 shadow-card"
              >
                {[
                  { step: 1 as const, label: '1. Your Finances' },
                  { step: 2 as const, label: '2. Your Life Goals' },
                  { step: 3 as const, label: '3. AI Planner Chat' },
                ].map((item) => {
                  const isCurrent = intakeStep === item.step;
                  const isDone = intakeStep > item.step;
                  return (
                    <button
                      key={item.step}
                      type="button"
                      onClick={() => {
                        if (item.step <= intakeStep) setIntakeStep(item.step);
                      }}
                      disabled={item.step > intakeStep}
                      className={clsx(
                        'flex-1 rounded-xl px-4 py-2.5 text-center text-xs font-semibold transition-all',
                        isCurrent
                          ? 'bg-royal text-white shadow-sm'
                          : isDone
                            ? 'bg-positive/10 text-positive hover:bg-positive/15'
                            : 'bg-soft text-ink-muted opacity-70 cursor-not-allowed'
                      )}
                    >
                      {isDone ? '✓ ' : ''}
                      {item.label}
                    </button>
                  );
                })}
              </div>

              {/* Step 1: Plain-English Finances & Comfort */}
              {intakeStep === 1 ? (
                <DataCard variant="elevated" data-testid="planner-step-1">
                  <p className="text-xs font-semibold uppercase tracking-eyebrow text-plum">
                    STEP 1 OF 3 · YOUR FINANCES & COMFORT
                  </p>
                  <h2 className="mt-1 font-heading text-2xl font-extrabold text-royal">
                    Tell us where things stand today — in simple terms
                  </h2>
                  <p className="mt-1 text-sm text-ink-body">
                    Rough estimates are completely fine. ZeroInvest uses these numbers to judge how much emergency cushion you need and which options fit you best.
                  </p>

                  <div className="mt-6 grid gap-5 sm:grid-cols-2">
                    <div>
                      <label htmlFor="intake-capital" className="block text-xs font-semibold text-ink-body">
                        Money Ready to Invest Today (₹)
                      </label>
                      <p className="mt-0.5 text-[11px] leading-relaxed text-ink-muted">
                        Cash or savings you want to put to work right now (works from ₹5,000 up to ₹10 Cr+). Exclude money needed for this month&apos;s bills.
                      </p>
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
                        className="mt-2 w-full rounded-xl border border-hairline-md bg-soft px-4 py-2.5 font-mono text-sm text-ink focus:border-plum focus:bg-white focus:outline-none"
                      />
                    </div>

                    <div>
                      <label htmlFor="intake-reserves" className="block text-xs font-semibold text-ink-body">
                        Existing Safe Savings / Emergency Fund (₹)
                      </label>
                      <p className="mt-0.5 text-[11px] leading-relaxed text-ink-muted">
                        Money you already keep aside in savings accounts, FDs, or liquid funds as a personal safety cushion.
                      </p>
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
                        className="mt-2 w-full rounded-xl border border-hairline-md bg-soft px-4 py-2.5 font-mono text-sm text-ink focus:border-plum focus:bg-white focus:outline-none"
                      />
                    </div>

                    <div>
                      <label htmlFor="intake-monthly" className="block text-xs font-semibold text-ink-body">
                        Monthly Investable Surplus (₹)
                      </label>
                      <p className="mt-0.5 text-[11px] leading-relaxed text-ink-muted">
                        How much you can comfortably set aside every month after paying all your regular household bills.
                      </p>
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
                        className="mt-2 w-full rounded-xl border border-hairline-md bg-soft px-4 py-2.5 font-mono text-sm text-ink focus:border-plum focus:bg-white focus:outline-none"
                      />
                    </div>

                    <div>
                      <label htmlFor="intake-expenses" className="block text-xs font-semibold text-ink-body">
                        Estimated Monthly Household Expenses (₹)
                      </label>
                      <p className="mt-0.5 text-[11px] leading-relaxed text-ink-muted">
                        Rough monthly spend on rent or EMI, groceries, utilities, and school fees. Used to check if your savings cover 6+ months.
                      </p>
                      <input
                        id="intake-expenses"
                        type="number"
                        min={0}
                        step={5000}
                        value={monthlyExpensesInr}
                        onChange={(e) =>
                          setMonthlyExpensesInr(Math.max(0, Number(e.target.value) || 0))
                        }
                        className="mt-2 w-full rounded-xl border border-hairline-md bg-soft px-4 py-2.5 font-mono text-sm text-ink focus:border-plum focus:bg-white focus:outline-none"
                      />
                    </div>
                  </div>

                  {/* Automatic Safety Cushion Assessment (Replaces Basic Needs Checkbox) */}
                  <div className="mt-5 flex items-start gap-3 rounded-2xl border border-positive/25 bg-positive/5 px-4 py-3 text-xs text-ink-body">
                    <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-positive stroke-[1.5]" />
                    <div>
                      <span className="font-semibold text-royal">
                        {computeBasicNeedsSecured(profile.existingSafeReservesInr, monthlyExpensesInr)
                          ? 'Safety cushion looks covered:'
                          : 'Safety cushion will be topped up first:'}
                      </span>{' '}
                      {computeBasicNeedsSecured(profile.existingSafeReservesInr, monthlyExpensesInr)
                        ? 'Your existing safe savings appear to cover at least 6 months of household expenses, so more of your capital can go straight to your goals.'
                        : 'ZeroInvest will automatically set aside an emergency buffer in The Vault before allocating to longer-term goals.'}
                    </div>
                  </div>

                  <div className="mt-6 grid gap-5 sm:grid-cols-3">
                    <div>
                      <label htmlFor="intake-risk" className="block text-xs font-semibold text-ink-body">
                        Comfort with Market Ups & Downs
                      </label>
                      <p className="mt-0.5 text-[11px] leading-relaxed text-ink-muted">
                        Pick how steady or growth-oriented you want your plan to feel.
                      </p>
                      <select
                        id="intake-risk"
                        value={profile.riskComfort}
                        onChange={(e) =>
                          setProfile((p) => ({
                            ...p,
                            riskComfort: e.target.value as UserFinanceProfile['riskComfort'],
                          }))
                        }
                        className="mt-2 w-full rounded-xl border border-hairline-md bg-soft px-3.5 py-2.5 text-sm font-medium text-ink focus:border-plum focus:bg-white focus:outline-none"
                      >
                        <option value="CONSERVATIVE">Steady & Predictable — Minimal swings</option>
                        <option value="BALANCED">Balanced — Calm core + smart growth</option>
                        <option value="GROWTH">Growth-Focused — Higher long-term upside</option>
                      </select>
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-ink-body">
                        <span>Residency Status</span>
                        <p className="mt-0.5 text-[11px] font-normal leading-relaxed text-ink-muted">
                          Tells us whether to include India-only INR options or also USD options.
                        </p>
                        <select
                          aria-label="Residency Status"
                          value={profile.isNri ? 'NRI' : 'RESIDENT'}
                          onChange={(e) =>
                            setProfile((p) => ({ ...p, isNri: e.target.value === 'NRI' }))
                          }
                          className="mt-2 w-full rounded-xl border border-hairline-md bg-white px-3.5 py-2.5 text-sm font-medium text-ink-dark focus:border-plum focus:outline-none"
                        >
                          <option value="RESIDENT">Resident Indian (INR portfolios)</option>
                          <option value="NRI">NRI / Global Indian (also enables USD sleeves)</option>
                        </select>
                      </label>
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-ink-body">
                        <span>Annual Income or Net Worth</span>
                        <p className="mt-0.5 text-[11px] font-normal leading-relaxed text-ink-muted">
                          Used quietly to unlock eligible institutional minimums in your report.
                        </p>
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
                          className="mt-2 w-full rounded-xl border border-hairline-md bg-white px-3.5 py-2.5 text-sm font-medium text-ink-dark focus:border-plum focus:outline-none"
                        >
                          <option value="BELOW_1CR">Below ₹1 Crore annual income</option>
                          <option value="1CR_TO_2CR">₹1 Crore – ₹2 Crore annual income</option>
                          <option value="2CR_PLUS">
                            ₹2 Crore+ annual income or ₹7.5 Crore+ net worth
                          </option>
                        </select>
                      </label>
                    </div>
                  </div>

                  {/* Plain-English Long-Term Growth Boost Selector (Replaces Jargon Checkbox) */}
                  <div className="mt-6 rounded-2xl border border-warning/30 bg-warning/5 p-4">
                    <label className="block">
                      <span className="text-sm font-semibold text-royal">
                        Would you like a small slice of investments aimed at higher long-term growth with much higher risk?
                      </span>
                      <p className="mt-0.5 text-xs leading-relaxed text-ink-body">
                        For goals 5+ years away, putting a small slice into higher-growth ideas can help your wealth grow faster (25%+ annually — and can dip by 30% in the worst of situations).
                      </p>
                      <select
                        aria-label="Long-Term Growth Boost"
                        value={
                          !profile.allowTier3Acceleration
                            ? 'NONE'
                            : previewT3Cap <= 0.15
                              ? '15'
                              : previewT3Cap <= 0.25
                                ? '25'
                                : '40'
                        }
                        onChange={(e) => {
                          const val = e.target.value;
                          if (val === 'NONE') {
                            setProfile((p) => ({ ...p, allowTier3Acceleration: false }));
                          } else {
                            setProfile((p) => ({
                              ...p,
                              allowTier3Acceleration: true,
                              tier3AccelerationCapPct: Number(val) / 100,
                            }));
                          }
                        }}
                        className="mt-3 w-full rounded-xl border border-hairline-md bg-white px-3.5 py-2.5 text-sm font-medium text-ink-dark focus:border-plum focus:outline-none"
                      >
                        <option value="NONE">No — keep everything steady and predictable</option>
                        <option value="15">Yes — allow up to 15% in higher-growth ideas</option>
                        <option value="25">Yes — allow up to 25% in higher-growth ideas</option>
                        <option value="40">Yes — allow up to 40% in higher-growth ideas</option>
                      </select>
                    </label>

                    {profile.allowTier3Acceleration ? (
                      <div className="mt-3 flex items-start gap-2 rounded-xl bg-white p-3 text-xs">
                        <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-negative stroke-[1.5]" />
                        <p className="text-ink-body">
                          <strong>−30% Year-1 Stress Preview:</strong> If markets drop{' '}
                          <SignedReturn value={-0.3} /> on a{' '}
                          <TabularInr amount={previewT3Slice} /> growth slice, expect a temporary dip of{' '}
                          <TabularInr amount={previewCrashDip} className="font-semibold text-negative" />.
                          Near-term bills are never placed here.
                        </p>
                      </div>
                    ) : null}
                  </div>

                  <div className="mt-6 flex justify-end border-t border-hairline pt-5">
                    <PillButton
                      variant="primary"
                      size="lg"
                      onClick={() => {
                        setComputeError(null);
                        setIntakeStep(2);
                      }}
                      rightIcon={<ArrowRight className="h-4 w-4 stroke-[1.5]" />}
                    >
                      Next: Add Your Life Goals
                    </PillButton>
                  </div>
                </DataCard>
              ) : null}

              {/* Step 2: Life Goals */}
              {intakeStep === 2 ? (
                <DataCard variant="elevated" data-testid="planner-step-2">
                  <p className="text-xs font-semibold uppercase tracking-eyebrow text-plum">
                    STEP 2 OF 3 · YOUR LIFE GOALS
                  </p>
                  <h2 className="mt-1 font-heading text-2xl font-extrabold text-royal">
                    What should your money sort out?
                  </h2>
                  <p className="mt-1 text-sm text-ink-body">
                    Add the milestones you are planning for — education, a home, travel, or financial independence.
                  </p>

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

                  <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-hairline pt-5">
                    <PillButton
                      variant="outline"
                      size="md"
                      onClick={() => setIntakeStep(1)}
                      leftIcon={<ArrowLeft className="h-4 w-4 stroke-[1.5]" />}
                    >
                      Back to Finances
                    </PillButton>
                    <PillButton
                      variant="primary"
                      size="lg"
                      onClick={() => {
                        if (goals.length === 0) {
                          setComputeError(
                            'Add at least one life goal (or click "Try an example profile") before continuing.'
                          );
                          return;
                        }
                        setComputeError(null);
                        setIntakeStep(3);
                      }}
                      rightIcon={<ArrowRight className="h-4 w-4 stroke-[1.5]" />}
                    >
                      Next: AI Planner Chat
                    </PillButton>
                  </div>
                </DataCard>
              ) : null}

              {/* Step 3: AI Planner Chat */}
              {intakeStep === 3 ? (
                <DataCard variant="elevated" data-testid="planner-step-3">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <p className="text-xs font-semibold uppercase tracking-eyebrow text-plum">
                        STEP 3 OF 3 · AI PLANNER CHAT
                      </p>
                      <h2 className="mt-1 font-heading text-2xl font-extrabold text-royal">
                        Quick check-in before we build your roadmap
                      </h2>
                      <p className="mt-1 text-sm text-ink-body">
                        Our AI Planner reviews your numbers and asks a couple of quick questions (dependents, near-term cash needs, or tax preferences) before finalizing your 3-tier plan.
                      </p>
                    </div>
                    <Badge tone="plum">
                      <MessageSquare className="mr-1 inline h-3 w-3 stroke-[1.5]" />
                      {chatMode === 'openrouter' ? 'OpenRouter AI' : 'ZeroInvest AI Guide'}
                    </Badge>
                  </div>

                  {/* Conversation Thread */}
                  <div
                    data-testid="ai-planner-chat"
                    className="mt-5 max-h-80 space-y-3 overflow-y-auto rounded-2xl border border-hairline bg-soft p-4"
                  >
                    {chatMessages.map((msg, idx) => (
                      <div
                        key={idx}
                        className={clsx(
                          'flex',
                          msg.role === 'user' ? 'justify-end' : 'justify-start'
                        )}
                      >
                        <div
                          className={clsx(
                            'max-w-[85%] rounded-2xl px-4 py-3 text-sm leading-relaxed',
                            msg.role === 'user'
                              ? 'bg-royal text-white'
                              : 'border border-hairline bg-white text-ink-dark shadow-sm'
                          )}
                        >
                          {msg.content}
                        </div>
                      </div>
                    ))}
                    {chatLoading ? (
                      <div className="flex items-center gap-2 text-xs text-ink-muted">
                        <Loader2 className="h-3.5 w-3.5 animate-spin stroke-[1.5]" />
                        <span>AI Planner is thinking...</span>
                      </div>
                    ) : null}
                  </div>

                  {/* Chat Input */}
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      void handleSendChat();
                    }}
                    className="mt-3 flex gap-2"
                  >
                    <input
                      type="text"
                      value={chatInput}
                      onChange={(e) => setChatInput(e.target.value)}
                      placeholder="Reply to the AI Planner (optional)..."
                      aria-label="Reply to AI Planner"
                      className="min-w-0 flex-1 rounded-xl border border-hairline-md bg-white px-3.5 py-2.5 text-sm text-ink focus:border-plum focus:outline-none sm:px-4"
                    />
                    <PillButton
                      type="submit"
                      variant="secondary"
                      size="md"
                      disabled={chatLoading || !chatInput.trim()}
                      leftIcon={<Send className="h-3.5 w-3.5 stroke-[1.5]" />}
                    >
                      Send
                    </PillButton>
                  </form>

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
                        Use AI engine for personalised instrument rationales (falls back cleanly to rules if offline)
                      </span>
                    </label>
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <PillButton
                        variant="outline"
                        size="md"
                        onClick={() => setIntakeStep(2)}
                        leftIcon={<ArrowLeft className="h-4 w-4 stroke-[1.5]" />}
                      >
                        Back to Goals
                      </PillButton>
                      <PillButton
                        variant="primary"
                        size="lg"
                        disabled={computing}
                        onClick={() => void runComputePlan(useAi)}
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
                  </div>
                </DataCard>
              ) : null}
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

              {prefCount > 0 ? (
                <div
                  data-testid="preference-application-summary"
                  className="rounded-callout border border-plum/25 bg-soft px-6 py-4 text-xs text-ink-body sm:text-sm"
                >
                  <p className="font-heading text-sm font-extrabold text-royal">
                    How your {prefCount} Marketplace{' '}
                    {prefCount === 1 ? 'preference was' : 'preferences were'} handled in this plan:
                  </p>
                  <ul className="mt-2.5 space-y-2">
                    {preferences.preferredOfferingIds.map((id) => {
                      const off = offerings.find((o) => o.id === id);
                      const label = off?.name ?? id;
                      const matchedTier = plan.tiers.find((t) =>
                        t.instruments.some((i) => i.offeringId === id)
                      );
                      const matchedInst = matchedTier?.instruments.find(
                        (i) => i.offeringId === id
                      );
                      if (matchedTier && matchedInst) {
                        return (
                          <li key={`off-${id}`} className="flex flex-wrap items-center gap-2">
                            <Badge tone="positive">Applied</Badge>
                            <span>
                              <strong>{label}</strong> — Included in{' '}
                              <strong>{TIER_META[matchedTier.tier].shortTitle}</strong> with{' '}
                              <TabularInr amount={matchedInst.allocatedInr} className="font-semibold text-royal" />.
                            </span>
                          </li>
                        );
                      }
                      const warning = plan.preferenceWarnings?.find((w) => w.includes(label));
                      return (
                        <li key={`off-${id}`} className="flex flex-wrap items-center gap-2">
                          <Badge tone="warning">Incompatible</Badge>
                          <span>
                            {warning ??
                              `"${label}" could not be included because its Tier ${off?.tier ?? ''} budget was ₹0 or filled by higher-priority picks.`}
                          </span>
                        </li>
                      );
                    })}

                    {preferences.preferredInstrumentTypes.map((type) => {
                      const matchingTiers = plan.tiers.filter((t) =>
                        t.instruments.some(
                          (i) =>
                            offerings.find((o) => o.id === i.offeringId)?.instrumentType === type
                        )
                      );
                      const friendly = INSTRUMENT_FRIENDLY_META[type]?.label ?? type;
                      return matchingTiers.length > 0 ? (
                        <li key={`type-${type}`} className="flex flex-wrap items-center gap-2">
                          <Badge tone="positive">Applied</Badge>
                          <span>
                            <strong>{friendly}</strong> category — Used in{' '}
                            {matchingTiers.map((t) => TIER_META[t.tier].shortTitle).join(', ')}.
                          </span>
                        </li>
                      ) : (
                        <li key={`type-${type}`} className="flex flex-wrap items-center gap-2">
                          <Badge tone="warning">Incompatible</Badge>
                          <span>
                            <strong>{friendly}</strong> category — No eligible offerings matched your current ticket size, lock-in, or residency rules.
                          </span>
                        </li>
                      );
                    })}

                    {preferences.preferredPartners.map((partner) => {
                      const matchingTiers = plan.tiers.filter((t) =>
                        t.instruments.some(
                          (i) => offerings.find((o) => o.id === i.offeringId)?.partner === partner
                        )
                      );
                      return matchingTiers.length > 0 ? (
                        <li key={`partner-${partner}`} className="flex flex-wrap items-center gap-2">
                          <Badge tone="positive">Applied</Badge>
                          <span>
                            <strong>{partner}</strong> — Included in{' '}
                            {matchingTiers.map((t) => TIER_META[t.tier].shortTitle).join(', ')}.
                          </span>
                        </li>
                      ) : (
                        <li key={`partner-${partner}`} className="flex flex-wrap items-center gap-2">
                          <Badge tone="warning">Incompatible</Badge>
                          <span>
                            <strong>{partner}</strong> — No offerings from this partner fit your current tier budgets or lock-in horizons.
                          </span>
                        </li>
                      );
                    })}
                  </ul>
                </div>
              ) : plan.preferenceWarnings && plan.preferenceWarnings.length > 0 ? (
                <div className="rounded-callout border border-warning/30 bg-warning/10 px-6 py-4 text-xs text-warning sm:text-sm">
                  <p className="font-semibold">
                    Your saved preferences are incompatible with your planning needs:
                  </p>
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
                            <span className="inline-flex items-center rounded-full border border-plum/25 bg-plum/10 px-3 py-1 font-mono text-xs font-bold uppercase tracking-wider text-plum">
                              Tier {t.tier}
                            </span>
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

              {/* Step 5: Chronological Monitoring & Rebalancing Roadmap */}
              <DataCard variant="elevated" data-testid="planner-roadmap-section">
                <p className="text-xs font-semibold uppercase tracking-eyebrow text-plum">
                  STEP 5 · YOUR YEAR-BY-YEAR MONEY ROADMAP
                </p>
                <h2 className="mt-1 font-heading text-2xl font-extrabold text-royal">
                  What happens each year — and what you should do
                </h2>
                <p className="mt-1.5 text-sm text-ink-body">
                  Think of this as your simple yearly checklist. On each card, the left box shows the <strong>specific amount for that one event</strong> (for example, how much one goal will cost), while the green box shows <strong>all your money combined</strong> in that year.
                </p>

                <div className="mt-6 space-y-4">
                  {plan.roadmapEvents.map((ev, idx) => {
                    const typeLabels: Record<string, string> = {
                      REVIEW: 'Once-a-Year Check',
                      MATURITY: 'Money Comes Due',
                      HARVEST_SURPLUS: 'Move Extra Profits',
                      RECOVER_SEED: 'Take Back Starting Cash',
                      GOAL_FUNDED: 'Goal Ready',
                    };
                    const defaultValueLabels: Record<string, string> = {
                      REVIEW: 'Minimum Safe Amount Needed',
                      MATURITY: 'Money Coming Back',
                      HARVEST_SURPLUS: 'Extra Profit You Can Move',
                      RECOVER_SEED: 'Expected Value of Growth Slice',
                      GOAL_FUNDED: 'Amount Set Aside for This Goal',
                    };
                    const metricLabel = ev.valueLabel ?? defaultValueLabels[ev.type] ?? 'Event Amount';

                    return (
                      <div
                        key={`${ev.year}-${ev.type}-${idx}`}
                        className="relative flex flex-col gap-4 rounded-callout border border-hairline bg-soft p-5 sm:flex-row sm:items-start"
                      >
                        {/* Left Year Column */}
                        <div className="flex shrink-0 items-center gap-3 sm:w-24 sm:flex-col sm:items-start sm:gap-2">
                          <span className="rounded-full bg-royal px-3.5 py-1 font-mono text-xs font-bold tabular-nums text-cream">
                            {ev.year}
                          </span>
                          <Badge
                            tone={
                              ev.type === 'RECOVER_SEED' || ev.type === 'GOAL_FUNDED'
                                ? 'positive'
                                : 'plum'
                            }
                          >
                            {typeLabels[ev.type] ?? ev.type.replace('_', ' ')}
                          </Badge>
                        </div>

                        {/* Right Details Column */}
                        <div className="flex-1">
                          <h3 className="font-heading text-base font-extrabold text-ink">
                            {ev.title}
                          </h3>
                          <p className="mt-1.5 text-sm leading-relaxed text-ink-body">
                            {ev.summary}
                          </p>

                          {ev.actionNote ? (
                            <p className="mt-2.5 rounded-xl border border-hairline bg-white px-3.5 py-2 text-xs leading-relaxed text-ink-body">
                              <strong className="text-royal">What to do:</strong> {ev.actionNote}
                            </p>
                          ) : null}

                          <div className="mt-3.5 flex flex-wrap gap-3">
                            {ev.estimatedValueInr !== undefined ? (
                              <div className="rounded-xl border border-hairline-md bg-white px-3.5 py-2">
                                <p className="text-[11px] font-medium text-ink-muted">
                                  {metricLabel}
                                </p>
                                <p className="mt-0.5 font-mono text-sm font-bold tabular-nums text-royal">
                                  <TabularInr amount={ev.estimatedValueInr} />
                                </p>
                              </div>
                            ) : null}

                            {ev.projectedPortfolioValueInr !== undefined ? (
                              <div className="rounded-xl border border-positive/25 bg-positive/5 px-3.5 py-2">
                                <p className="text-[11px] font-medium text-ink-muted">
                                  {ev.type === 'GOAL_FUNDED'
                                    ? `Amount Left Across All 3 Tiers After Goal (${ev.year})`
                                    : `Total Money You're Projected to Have (${ev.year})`}
                                </p>
                                <p className="mt-0.5 font-mono text-sm font-bold tabular-nums text-positive-bold">
                                  <TabularInr amount={ev.projectedPortfolioValueInr} />
                                </p>
                              </div>
                            ) : null}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </DataCard>

              {/* Persistent AI Planner Chat (Ask Questions or Modify Plan) */}
              <DataCard variant="elevated" data-testid="post-plan-ai-chat">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-eyebrow text-plum">
                      AI PLANNER ASSISTANT · QUESTIONS &amp; MODIFICATIONS
                    </p>
                    <h2 className="mt-1 font-heading text-xl font-extrabold text-royal">
                      Want to tweak your plan or ask why an instrument was picked?
                    </h2>
                    <p className="mt-1 text-xs text-ink-body">
                      Chat with ZeroInvest AI anytime to adjust risk comfort, enable/disable growth boost, or understand any allocation.
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge tone={postPlanQueriesRemaining > 0 ? 'neutral' : 'warning'}>
                      {postPlanQueriesRemaining} of {MAX_POST_PLAN_CHAT_QUERIES} queries left
                    </Badge>
                    <Badge tone="plum">
                      <MessageSquare className="mr-1 inline h-3 w-3 stroke-[1.5]" />
                      {chatMode === 'openrouter' ? 'OpenRouter AI' : 'ZeroInvest AI Guide'}
                    </Badge>
                  </div>
                </div>

                <div className="mt-4 max-h-72 space-y-3 overflow-y-auto rounded-2xl border border-hairline bg-soft p-4">
                  {chatMessages.length === 0 ? (
                    <p className="text-xs text-ink-muted">
                      Your plan is ready! Ask a question below or tap a quick suggestion to modify your allocation.
                    </p>
                  ) : (
                    chatMessages.map((msg, idx) => (
                      <div
                        key={idx}
                        className={clsx(
                          'flex flex-col',
                          msg.role === 'user' ? 'items-end' : 'items-start'
                        )}
                      >
                        <div
                          className={clsx(
                            'max-w-[85%] whitespace-pre-line rounded-2xl px-4 py-3 text-sm leading-relaxed',
                            msg.role === 'user'
                              ? 'bg-royal text-white'
                              : 'border border-hairline bg-white text-ink-dark shadow-sm'
                          )}
                        >
                          {msg.content}
                        </div>
                        {msg.appliedChanges && msg.appliedChanges.length > 0 ? (
                          <div className="mt-2 max-w-[85%] rounded-xl border border-positive/30 bg-positive/10 px-3.5 py-2.5 text-xs text-positive-bold">
                            <p className="font-semibold">Changes applied to your plan:</p>
                            <ul className="mt-1 space-y-0.5 text-ink-body">
                              {msg.appliedChanges.map((item) => (
                                <li key={item}>• {item}</li>
                              ))}
                            </ul>
                          </div>
                        ) : null}
                      </div>
                    ))
                  )}
                  {chatLoading ? (
                    <div className="flex items-center gap-2 text-xs text-ink-muted">
                      <Loader2 className="h-3.5 w-3.5 animate-spin stroke-[1.5]" />
                      <span>AI Planner is thinking...</span>
                    </div>
                  ) : null}
                </div>

                {postPlanQueriesRemaining <= 0 ? (
                  <div
                    data-testid="post-plan-chat-limit-notice"
                    className="mt-3 rounded-xl border border-warning/30 bg-warning/10 px-4 py-3 text-xs text-warning"
                  >
                    You have used all {MAX_POST_PLAN_CHAT_QUERIES} AI Planner queries for this plan. You can still customize instruments in the Marketplace or book a 1-on-1 advisor call from your report.
                  </div>
                ) : (
                  <>
                    <div className="mt-3 flex flex-wrap gap-2">
                      {[
                        'Make my plan more conservative',
                        'Allow higher long-term growth',
                        'Why were these Tier 1 instruments picked?',
                        'Swap instruments in Marketplace',
                      ].map((chip) => (
                        <button
                          key={chip}
                          type="button"
                          disabled={chatLoading}
                          onClick={() => void handleSendChat(chip)}
                          className="rounded-full border border-hairline-md bg-white px-3 py-1.5 text-xs font-medium text-plum hover:bg-plum/5 disabled:opacity-50"
                        >
                          {chip}
                        </button>
                      ))}
                    </div>

                    <form
                      onSubmit={(e) => {
                        e.preventDefault();
                        void handleSendChat();
                      }}
                      className="mt-3 flex gap-2"
                    >
                      <input
                        type="text"
                        value={chatInput}
                        onChange={(e) => setChatInput(e.target.value)}
                        placeholder="Ask for a plan change or explanation..."
                        aria-label="Ask AI Planner to modify or explain plan"
                        className="min-w-0 flex-1 rounded-xl border border-hairline-md bg-white px-3.5 py-2.5 text-sm text-ink focus:border-plum focus:outline-none sm:px-4"
                      />
                      <PillButton
                        type="submit"
                        variant="secondary"
                        size="md"
                        disabled={chatLoading || !chatInput.trim()}
                        leftIcon={<Send className="h-3.5 w-3.5 stroke-[1.5]" />}
                      >
                        Send
                      </PillButton>
                    </form>
                  </>
                )}
              </DataCard>

              {/* Action Bar */}
              <div className="flex flex-wrap items-center justify-between gap-4 rounded-[24px] border border-hairline bg-soft p-4 sm:rounded-card sm:p-6">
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
