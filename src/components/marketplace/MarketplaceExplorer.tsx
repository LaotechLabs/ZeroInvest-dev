'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import clsx from 'clsx';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  ChevronDown,
  Compass,
  FilterX,
  GitCompareArrows,
  HeartHandshake,
  LayoutGrid,
  RotateCcw,
  Search,
  SlidersHorizontal,
  Sparkles,
  Table2,
  Trash2,
  X,
} from 'lucide-react';
import { PlatformApiClient } from '@/contracts/api';
import {
  AuthUserSession,
  InstrumentType,
  Offering,
  RiskLevel,
  TIER_META,
  TierId,
  UserPreferences,
} from '@/contracts/domain';
import { getPlatformClient, subscribeMockState } from '@/contracts/mocks';
import {
  Badge,
  DataCard,
  DisclaimerFooter,
  Header,
  INSTRUMENT_FRIENDLY_META,
  PillButton,
  RoyalHero,
} from '@/components/ui';
import {
  ALL_INSTRUMENT_TYPES,
  applyMarketplaceFilters,
  countActiveFilters,
  countUserPreferences,
  DEFAULT_MARKETPLACE_FILTERS,
  explainZeroMatchFilters,
  LOCKIN_PRESET_OPTIONS,
  LockinPreset,
  MarketplaceFilters,
  POPULAR_CROSS_CATEGORY_MIX_IDS,
  RISK_FILTER_OPTIONS,
  TICKET_PRESET_OPTIONS,
  TicketPreset,
} from './filterUtils';
import { OfferingCard } from './OfferingCard';
import { OfferingTable } from './OfferingTable';
import { OfferingDetailModal } from './OfferingDetailModal';
import { ComparisonModal } from './ComparisonModal';

export interface MarketplaceExplorerProps {
  client?: PlatformApiClient;
  initialTier?: TierId;
  fromPlannerOverride?: boolean;
}

type UndoToastState =
  | {
      kind: 'preferences';
      message: string;
      snapshot: UserPreferences;
    }
  | {
      kind: 'compare';
      message: string;
      snapshot: string[];
    };

const EMPTY_PREFERENCES: UserPreferences = {
  preferredOfferingIds: [],
  preferredInstrumentTypes: [],
  preferredPartners: [],
};

function parseTierParam(raw: string | null | undefined): TierId | null {
  if (raw === '1') return 1;
  if (raw === '2') return 2;
  if (raw === '3') return 3;
  return null;
}

export function MarketplaceExplorer({
  client: providedClient,
  initialTier,
  fromPlannerOverride,
}: MarketplaceExplorerProps) {
  const client = useMemo(() => providedClient ?? getPlatformClient(), [providedClient]);
  const searchParams = useSearchParams();

  const urlTier = parseTierParam(searchParams?.get('tier'));
  const activePlannerTier = initialTier ?? urlTier;
  const isFromPlanner =
    fromPlannerOverride ?? (searchParams?.get('from') === 'planner' || Boolean(urlTier));

  const [catalog, setCatalog] = useState<Offering[]>([]);
  const [asOfSummary, setAsOfSummary] = useState<string>('2026-12-18');
  const [loading, setLoading] = useState<boolean>(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [session, setSession] = useState<AuthUserSession | null>(null);
  const [preferences, setPreferences] = useState<UserPreferences>(EMPTY_PREFERENCES);
  const [showAdvancedFilters, setShowAdvancedFilters] = useState<boolean>(false);
  const [showPrefDrawer, setShowPrefDrawer] = useState<boolean>(false);
  const [viewMode, setViewMode] = useState<'table' | 'cards'>('table');

  // Default to Cards on mobile/handheld (< 768px) and Table on tablet/laptop/desktop (>= 768px)
  useEffect(() => {
    if (typeof window !== 'undefined' && window.innerWidth < 768) {
      setViewMode('cards');
    }
  }, []);

  const [filters, setFilters] = useState<MarketplaceFilters>(() => ({
    ...DEFAULT_MARKETPLACE_FILTERS,
    tier: activePlannerTier ?? 'ALL',
  }));

  // Sync URL tier param if it changes dynamically
  useEffect(() => {
    if (activePlannerTier) {
      setFilters((prev) =>
        prev.tier === activePlannerTier ? prev : { ...prev, tier: activePlannerTier }
      );
    }
  }, [activePlannerTier]);

  const [inspectedOffering, setInspectedOffering] = useState<Offering | null>(null);
  const [compareIds, setCompareIds] = useState<string[]>([]);
  const [isCompareOpen, setIsCompareOpen] = useState<boolean>(false);
  const [instrumentMenuOpen, setInstrumentMenuOpen] = useState<boolean>(false);
  const instrumentMenuRef = useRef<HTMLDivElement | null>(null);
  const [undoToast, setUndoToast] = useState<UndoToastState | null>(null);
  const undoTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (!instrumentMenuOpen) return;
    const handleOutsideClick = (e: MouseEvent) => {
      if (
        instrumentMenuRef.current &&
        !instrumentMenuRef.current.contains(e.target as Node)
      ) {
        setInstrumentMenuOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setInstrumentMenuOpen(false);
    };
    document.addEventListener('mousedown', handleOutsideClick);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleOutsideClick);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [instrumentMenuOpen]);

  const clearUndoTimer = useCallback(() => {
    if (undoTimerRef.current) {
      clearTimeout(undoTimerRef.current);
      undoTimerRef.current = null;
    }
  }, []);

  const triggerUndoToast = useCallback(
    (toast: UndoToastState) => {
      clearUndoTimer();
      setUndoToast(toast);
      undoTimerRef.current = setTimeout(() => {
        setUndoToast(null);
        undoTimerRef.current = null;
      }, 5000);
    },
    [clearUndoTimer]
  );

  useEffect(() => {
    return () => clearUndoTimer();
  }, [clearUndoTimer]);

  const loadMarketplaceData = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const [offeringsRes, currentSession, savedPrefs] = await Promise.all([
        client.listOfferings(),
        client.getSession(),
        client.getPreferences(),
      ]);
      setCatalog(offeringsRes.offerings);
      if (offeringsRes.asOfSummary) {
        setAsOfSummary(offeringsRes.asOfSummary);
      }
      setSession(currentSession);
      setPreferences(savedPrefs);
    } catch (err) {
      setLoadError(
        err instanceof Error
          ? err.message
          : 'Unable to load the Investment Explorer catalog right now.'
      );
    } finally {
      setLoading(false);
    }
  }, [client]);

  useEffect(() => {
    void loadMarketplaceData();
  }, [loadMarketplaceData]);

  useEffect(() => {
    const unsubscribe = subscribeMockState(() => {
      void Promise.all([client.getSession(), client.getPreferences()])
        .then(([s, p]) => {
          setSession(s);
          setPreferences(p);
        })
        .catch(() => {
          // ignore transient sync errors
        });
    });
    return unsubscribe;
  }, [client]);

  // Dynamic Partner List from Catalog
  const partnerOptions = useMemo(() => {
    const partners = Array.from(new Set(catalog.map((o) => o.partner)));
    return partners.sort((a, b) => a.localeCompare(b));
  }, [catalog]);

  // Instant <100ms client-side unified filtering
  const filteredOfferings = useMemo(
    () => applyMarketplaceFilters(catalog, filters),
    [catalog, filters]
  );

  const activeFilterCount = useMemo(() => countActiveFilters(filters), [filters]);
  const prefCount = useMemo(() => countUserPreferences(preferences), [preferences]);

  const comparedOfferings = useMemo(
    () =>
      compareIds
        .map((id) => catalog.find((o) => o.id === id))
        .filter((o): o is Offering => Boolean(o)),
    [catalog, compareIds]
  );

  // Preference mutations
  const persistPreferences = useCallback(
    async (next: UserPreferences) => {
      setPreferences(next);
      try {
        const saved = await client.savePreferences(next);
        setPreferences(saved);
      } catch {
        // retain optimistic UI
      }
    },
    [client]
  );

  const handleTogglePreferOffering = useCallback(
    (offeringId: string) => {
      const exists = preferences.preferredOfferingIds.includes(offeringId);
      const nextIds = exists
        ? preferences.preferredOfferingIds.filter((id) => id !== offeringId)
        : [...preferences.preferredOfferingIds, offeringId];
      void persistPreferences({
        ...preferences,
        preferredOfferingIds: nextIds,
      });
    },
    [persistPreferences, preferences]
  );

  const handleTogglePreferPartner = useCallback(
    (partner: string) => {
      const exists = preferences.preferredPartners.includes(partner);
      const nextPartners = exists
        ? preferences.preferredPartners.filter((p) => p !== partner)
        : [...preferences.preferredPartners, partner];
      void persistPreferences({
        ...preferences,
        preferredPartners: nextPartners,
      });
    },
    [persistPreferences, preferences]
  );

  const handleTogglePreferCategory = useCallback(
    (instrumentType: InstrumentType) => {
      const exists = preferences.preferredInstrumentTypes.includes(instrumentType);
      const nextTypes = exists
        ? preferences.preferredInstrumentTypes.filter((t) => t !== instrumentType)
        : [...preferences.preferredInstrumentTypes, instrumentType];
      void persistPreferences({
        ...preferences,
        preferredInstrumentTypes: nextTypes,
      });
    },
    [persistPreferences, preferences]
  );

  const handleClearPreferences = useCallback(() => {
    const count = countUserPreferences(preferences);
    if (count === 0) return;
    const snapshot: UserPreferences = {
      preferredOfferingIds: [...preferences.preferredOfferingIds],
      preferredInstrumentTypes: [...preferences.preferredInstrumentTypes],
      preferredPartners: [...preferences.preferredPartners],
      updatedAt: preferences.updatedAt,
    };
    void persistPreferences(EMPTY_PREFERENCES);
    triggerUndoToast({
      kind: 'preferences',
      message: `Cleared ${count} saved ${count === 1 ? 'preference' : 'preferences'}.`,
      snapshot,
    });
  }, [persistPreferences, preferences, triggerUndoToast]);

  // Comparison mutations
  const handleToggleCompare = useCallback((offeringId: string) => {
    setCompareIds((prev) => {
      if (prev.includes(offeringId)) {
        return prev.filter((id) => id !== offeringId);
      }
      if (prev.length >= 4) {
        return prev;
      }
      return [...prev, offeringId];
    });
  }, []);

  const handleClearCompareTray = useCallback(() => {
    if (compareIds.length === 0) return;
    const snapshot = [...compareIds];
    setCompareIds([]);
    setIsCompareOpen(false);
    triggerUndoToast({
      kind: 'compare',
      message: `Cleared ${snapshot.length} ${
        snapshot.length === 1 ? 'offering' : 'offerings'
      } from comparison tray.`,
      snapshot,
    });
  }, [compareIds, triggerUndoToast]);

  const handleUndo = useCallback(() => {
    if (!undoToast) return;
    clearUndoTimer();
    if (undoToast.kind === 'preferences') {
      void persistPreferences(undoToast.snapshot);
    } else {
      setCompareIds(undoToast.snapshot);
    }
    setUndoToast(null);
  }, [clearUndoTimer, persistPreferences, undoToast]);

  const handleOpenPopularMix = useCallback(() => {
    const availableIds = POPULAR_CROSS_CATEGORY_MIX_IDS.filter((id) =>
      catalog.some((o) => o.id === id)
    );
    if (availableIds.length >= 2) {
      setCompareIds([...availableIds]);
      setIsCompareOpen(true);
    }
  }, [catalog]);

  const handleShowEligibleMfsAndMlds = useCallback(() => {
    setFilters((prev) => ({
      ...DEFAULT_MARKETPLACE_FILTERS,
      tier: prev.tier,
      ticketPreset: 'UP_TO_1L',
      currency: 'INR',
    }));
  }, []);

  const handleResetAllFilters = useCallback(() => {
    setFilters(DEFAULT_MARKETPLACE_FILTERS);
  }, []);

  const activeJtbdPreset = useMemo(() => {
    if (
      filters.tier === 1 &&
      filters.risk === 'ZERO_LOWEST' &&
      !filters.socialImpactOnly &&
      filters.currency === 'ALL' &&
      filters.ticketPreset === 'ALL'
    ) {
      return 'BEAT_FD';
    }
    if (
      filters.ticketPreset === 'UNDER_1L' &&
      filters.tier === 'ALL' &&
      filters.risk === 'ALL' &&
      !filters.socialImpactOnly
    ) {
      return 'UNDER_1L';
    }
    if (filters.socialImpactOnly && filters.tier === 'ALL' && filters.ticketPreset === 'ALL') {
      return 'SOCIAL_IMPACT';
    }
    if (filters.currency === 'USD' && filters.tier === 'ALL' && filters.ticketPreset === 'ALL') {
      return 'NRI_USD';
    }
    if (activeFilterCount === 0) return 'ALL';
    return null;
  }, [activeFilterCount, filters]);

  const applyJtbdPreset = useCallback(
    (preset: 'ALL' | 'BEAT_FD' | 'UNDER_1L' | 'SOCIAL_IMPACT' | 'NRI_USD') => {
      switch (preset) {
        case 'ALL':
          setFilters(DEFAULT_MARKETPLACE_FILTERS);
          break;
        case 'BEAT_FD':
          setFilters({
            ...DEFAULT_MARKETPLACE_FILTERS,
            tier: 1,
            risk: 'ZERO_LOWEST',
          });
          break;
        case 'UNDER_1L':
          setFilters({
            ...DEFAULT_MARKETPLACE_FILTERS,
            ticketPreset: 'UNDER_1L',
          });
          break;
        case 'SOCIAL_IMPACT':
          setFilters({
            ...DEFAULT_MARKETPLACE_FILTERS,
            socialImpactOnly: true,
          });
          break;
        case 'NRI_USD':
          setFilters({
            ...DEFAULT_MARKETPLACE_FILTERS,
            currency: 'USD',
          });
          break;
      }
    },
    []
  );

  return (
    <div className="flex min-h-screen flex-col bg-canvas pb-28">
      <Header overHero />

      <main className="flex-1">
        <div className="mx-auto max-w-page px-4 pt-6 sm:px-8">
          {/* Persistent Bidirectional Planner Banner (?tier=X&from=planner) */}
          {isFromPlanner ? (
            <div
              role="region"
              aria-label="Planner selection context"
              className="mb-5 flex flex-wrap items-center justify-between gap-4 rounded-callout border border-plum/30 bg-mist px-6 py-4 text-ink"
            >
              <div className="flex items-center gap-3">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-plum text-white">
                  <Sparkles className="h-4 w-4 stroke-[1.5]" />
                </span>
                <div>
                  <p className="font-heading text-base font-extrabold text-royal">
                    {activePlannerTier
                      ? `Selecting for ${TIER_META[activePlannerTier].name}`
                      : 'Customizing for My ZeroInvest Plan'}
                  </p>
                  <p className="text-xs text-ink-body sm:text-sm">
                    {activePlannerTier
                      ? `Selecting for ${TIER_META[activePlannerTier].shortTitle} (${TIER_META[activePlannerTier].tagline}) — Save your preferred offerings and apply straight back to My ZeroInvest Plan.`
                      : 'Save your preferred offerings, categories, or partners and apply straight back to My ZeroInvest Plan.'}
                  </p>
                </div>
              </div>

              <Link
                href="/planner?applyPrefs=1"
                className="inline-flex items-center gap-2 rounded-full bg-plum px-5 py-2.5 text-sm font-medium text-white shadow-sm transition hover:bg-plum-hover"
              >
                <ArrowLeft className="h-4 w-4 stroke-[1.5]" />
                <span>Return & Apply to My Plan</span>
              </Link>
            </div>
          ) : null}

          {/* Compact Deep Royal Purple (#2D1B4E) Hero Anchor */}
          <RoyalHero
            eyebrow="OPEN INVESTMENT EXPLORER · NO SIGN-IN REQUIRED"
            title="Every investment class explained and compared in plain English."
            subtitle="No jargon or hidden minimums. Browse 195 mutual funds, ETFs, principal-protected debentures, social-impact debt, and HNI mandates side by side — investments ranging from ₹1,000 to ₹10 Cr+."
            className="py-9 md:py-11"
            actions={
              <>
                <PillButton
                  variant="hero"
                  size="md"
                  leftIcon={<GitCompareArrows className="h-4 w-4 stroke-[1.5]" />}
                  onClick={handleOpenPopularMix}
                >
                  Compare Popular Cross-Category Mix
                </PillButton>
                <Link
                  href={session ? '/planner' : '/auth?next=/planner'}
                  className="inline-flex items-center gap-2 rounded-full border border-violet/40 bg-royal-slate/60 px-6 py-2.5 text-sm font-medium text-cream transition hover:bg-royal-slate"
                >
                  <span>
                    {session
                      ? 'Open My ZeroInvest Plan'
                      : 'Build My 3-Tier ZeroInvest Plan'}
                  </span>
                  <ArrowRight className="h-4 w-4 stroke-[1.5]" />
                </Link>
              </>
            }
            aside={
              <div className="data-card rounded-callout p-5">
                <p className="text-xs font-medium uppercase tracking-eyebrow text-violet">
                  AT A GLANCE
                </p>
                <div className="mt-3 grid grid-cols-3 gap-3 text-center">
                  <div className="rounded-2xl bg-royal/65 px-2 py-3">
                    <p className="font-mono text-xl font-bold tabular-nums text-cream">
                      {catalog.length || 195}
                    </p>
                    <p className="mt-0.5 text-[11px] text-cream/75">Offerings</p>
                  </div>
                  <div className="rounded-2xl bg-royal/65 px-2 py-3">
                    <p className="font-mono text-xl font-bold tabular-nums text-cream">11</p>
                    <p className="mt-0.5 text-[11px] text-cream/75">Categories</p>
                  </div>
                  <div className="rounded-2xl bg-royal/65 px-2 py-3">
                    <p className="font-mono text-lg font-bold tabular-nums text-positive-dark">
                      ₹1k+
                    </p>
                    <p className="mt-0.5 text-[11px] text-cream/75">Min Entry</p>
                  </div>
                </div>
                <p className="mt-3 text-xs leading-relaxed text-cream/80">
                  Star any offering, partner, or category as a guest. Your picks carry straight into your plan on sign-in.
                </p>
              </div>
            }
          />

          {/* JTBD Intent Quick-Start Bar (Paradox-of-Choice Reduction) */}
          <div
            role="region"
            aria-label="Filter by investment goal"
            className="mt-6 flex flex-wrap items-center gap-2"
          >
            <span className="mr-1 text-xs font-semibold uppercase tracking-wider text-ink-muted">
              Start by goal:
            </span>
            {(
              [
                { key: 'ALL', label: `All ${catalog.length || 195} Offerings` },
                { key: 'BEAT_FD', label: 'Beat Bank FDs Safely' },
                { key: 'UNDER_1L', label: 'Start Under ₹1 Lakh' },
                { key: 'SOCIAL_IMPACT', label: 'Social Impact Credit' },
                { key: 'NRI_USD', label: 'NRI / Global USD' },
              ] as const
            ).map((item) => {
              const active = activeJtbdPreset === item.key;
              return (
                <button
                  key={item.key}
                  type="button"
                  aria-pressed={active}
                  onClick={() => applyJtbdPreset(item.key)}
                  className={clsx(
                    'rounded-full px-4 py-2 text-xs font-medium transition',
                    active
                      ? 'bg-royal text-cream shadow-sm'
                      : 'border border-hairline-md bg-white text-ink-body hover:border-plum hover:text-royal'
                  )}
                >
                  {item.label}
                </button>
              );
            })}
          </div>

          {/* Unified Cross-Category Filter Bar */}
          <section
            aria-label="Unified Marketplace Filters"
            className="mt-6 rounded-[24px] border border-hairline bg-soft p-4 shadow-zen sm:mt-8 sm:rounded-card sm:p-7"
          >
            {/* Row 1: Search + Social Impact Quick Pill + Currency Toggle + Category/Partner Pref Drawer Toggle */}
            <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
              <div className="relative flex-1">
                <Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted stroke-[1.5]" />
                <input
                  type="search"
                  value={filters.q}
                  onChange={(e) => setFilters((prev) => ({ ...prev, q: e.target.value }))}
                  placeholder="Search offering, partner (Abans, Northern Arc, Dezerv...), strategy thesis, or subcategory"
                  aria-label="Search offerings"
                  className="w-full rounded-2xl border border-hairline-md bg-white py-3 pl-11 pr-4 text-sm text-ink placeholder:text-ink-muted focus:border-plum focus:outline-none focus:ring-2 focus:ring-plum/20"
                />
              </div>

              <div className="flex flex-wrap items-center gap-2.5">
                <button
                  type="button"
                  aria-pressed={filters.socialImpactOnly}
                  onClick={() =>
                    setFilters((prev) => ({
                      ...prev,
                      socialImpactOnly: !prev.socialImpactOnly,
                    }))
                  }
                  className={clsx(
                    'inline-flex items-center gap-1.5 rounded-full border px-4 py-2 text-xs font-medium transition',
                    filters.socialImpactOnly
                      ? 'border-positive bg-positive text-white shadow-sm'
                      : 'border-hairline-md bg-white text-ink-body hover:border-positive/50 hover:text-positive'
                  )}
                >
                  <HeartHandshake className="h-4 w-4 stroke-[1.5]" />
                  <span>Social Impact Priority</span>
                </button>

                {/* Currency Segmented Toggle */}
                <div
                  role="group"
                  aria-label="Currency filter"
                  className="inline-flex rounded-full border border-hairline-md bg-white p-1"
                >
                  {(['ALL', 'INR', 'USD'] as const).map((curr) => (
                    <button
                      key={curr}
                      type="button"
                      aria-pressed={filters.currency === curr}
                      onClick={() => setFilters((prev) => ({ ...prev, currency: curr }))}
                      className={clsx(
                        'rounded-full px-3 py-1 text-xs font-medium transition',
                        filters.currency === curr
                          ? 'bg-plum text-white'
                          : 'text-ink-muted hover:text-royal'
                      )}
                    >
                      {curr === 'ALL' ? 'All Currencies' : curr}
                    </button>
                  ))}
                </div>

                <button
                  type="button"
                  aria-expanded={showAdvancedFilters}
                  onClick={() => setShowAdvancedFilters((prev) => !prev)}
                  className={clsx(
                    'inline-flex items-center gap-1.5 rounded-full border px-4 py-2 text-xs font-medium transition',
                    showAdvancedFilters ||
                      filters.risk !== 'ALL' ||
                      filters.lockinPreset !== 'ANY' ||
                      filters.partner !== 'ALL'
                      ? 'border-plum/40 bg-mist text-plum'
                      : 'border-hairline-md bg-white text-ink-body hover:border-plum'
                  )}
                >
                  <SlidersHorizontal className="h-3.5 w-3.5 stroke-[1.5]" />
                  <span>{showAdvancedFilters ? 'Hide Extra Filters' : 'More Filters'}</span>
                </button>

                <button
                  type="button"
                  aria-expanded={showPrefDrawer}
                  onClick={() => setShowPrefDrawer((prev) => !prev)}
                  className={clsx(
                    'inline-flex items-center gap-1.5 rounded-full border px-4 py-2 text-xs font-medium transition',
                    showPrefDrawer ||
                      preferences.preferredInstrumentTypes.length > 0 ||
                      preferences.preferredPartners.length > 0
                      ? 'border-plum/40 bg-mist text-plum'
                      : 'border-hairline-md bg-white text-ink-body hover:border-plum'
                  )}
                >
                  <Sparkles className="h-3.5 w-3.5 stroke-[1.5]" />
                  <span>Prefer Categories & Partners</span>
                </button>
              </div>
            </div>

            {/* Row 2: Ticket Size Presets & Default Instrument Type Filter */}
            <div className="mt-5 flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
              <div className="flex flex-wrap items-center gap-2">
                <span className="mr-1 text-xs font-semibold uppercase tracking-wider text-ink-muted">
                  Ticket Size:
                </span>
                {TICKET_PRESET_OPTIONS.map((opt) => {
                  const active = filters.ticketPreset === opt.value;
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      aria-pressed={active}
                      onClick={() =>
                        setFilters((prev) => ({
                          ...prev,
                          ticketPreset: opt.value as TicketPreset,
                        }))
                      }
                      className={clsx(
                        'rounded-full px-3.5 py-1.5 text-xs font-medium transition',
                        active
                          ? 'bg-plum text-white shadow-sm'
                          : 'border border-hairline-md bg-white text-ink-body hover:border-plum hover:text-royal'
                      )}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>

              <div ref={instrumentMenuRef} className="relative w-full shrink-0 lg:w-80">
                <div className="flex items-center justify-between">
                  <label
                    htmlFor="filter-instrument-type"
                    className="block text-[11px] font-semibold uppercase tracking-wider text-ink-muted"
                  >
                    Instrument Type
                  </label>
                  {filters.instrumentTypes.length > 0 ? (
                    <button
                      type="button"
                      onClick={() =>
                        setFilters((prev) => ({ ...prev, instrumentTypes: [] }))
                      }
                      className="text-[11px] font-semibold text-plum hover:underline"
                    >
                      Clear ({filters.instrumentTypes.length})
                    </button>
                  ) : null}
                </div>

                <button
                  id="filter-instrument-type"
                  type="button"
                  aria-haspopup="listbox"
                  aria-expanded={instrumentMenuOpen}
                  onClick={() => setInstrumentMenuOpen((open) => !open)}
                  className="mt-1 flex w-full items-center justify-between gap-2 rounded-xl border border-hairline-md bg-white px-3.5 py-2 text-left text-xs font-medium text-ink transition hover:border-plum focus:border-plum focus:outline-none focus:ring-2 focus:ring-plum/20"
                >
                  <span className="truncate">
                    {filters.instrumentTypes.length === 0
                      ? 'All 11 Instrument Categories'
                      : filters.instrumentTypes.length === 1
                      ? INSTRUMENT_FRIENDLY_META[filters.instrumentTypes[0]].label
                      : `${INSTRUMENT_FRIENDLY_META[filters.instrumentTypes[0]].label} +${
                          filters.instrumentTypes.length - 1
                        } more`}
                  </span>
                  <ChevronDown
                    className={clsx(
                      'h-4 w-4 shrink-0 text-ink-muted transition-transform stroke-[1.5]',
                      instrumentMenuOpen && 'rotate-180 text-plum'
                    )}
                  />
                </button>

                {instrumentMenuOpen ? (
                  <div
                    role="listbox"
                    aria-multiselectable="true"
                    aria-label="Instrument Type options"
                    className="absolute left-0 right-0 z-30 mt-1.5 w-full rounded-2xl border border-hairline-md bg-white p-2 shadow-zen sm:left-auto sm:min-w-[280px]"
                  >
                    <div className="flex items-center justify-between border-b border-hairline px-2.5 pb-2 pt-1">
                      <span className="text-[11px] font-semibold text-ink-muted">
                        Select one or more categories
                      </span>
                      {filters.instrumentTypes.length > 0 ? (
                        <button
                          type="button"
                          onClick={() =>
                            setFilters((prev) => ({ ...prev, instrumentTypes: [] }))
                          }
                          className="text-[11px] font-semibold text-plum hover:underline"
                        >
                          Select All
                        </button>
                      ) : null}
                    </div>
                    <div className="mt-1 max-h-64 space-y-0.5 overflow-y-auto pr-1">
                      {ALL_INSTRUMENT_TYPES.map((type) => {
                        const checked = filters.instrumentTypes.includes(type);
                        const isPreferred = preferences.preferredInstrumentTypes.includes(type);
                        return (
                          <div
                            key={type}
                            className={clsx(
                              'flex items-center justify-between gap-2 rounded-xl px-2.5 py-1.5 text-xs transition',
                              checked ? 'bg-mist/80 text-royal' : 'text-ink-body hover:bg-soft'
                            )}
                          >
                            <button
                              type="button"
                              role="option"
                              aria-selected={checked}
                              onClick={() =>
                                setFilters((prev) => ({
                                  ...prev,
                                  instrumentTypes: prev.instrumentTypes.includes(type)
                                    ? prev.instrumentTypes.filter((t) => t !== type)
                                    : [...prev.instrumentTypes, type],
                                }))
                              }
                              className="flex flex-1 items-center gap-2.5 text-left"
                            >
                              <span
                                className={clsx(
                                  'flex h-4 w-4 shrink-0 items-center justify-center rounded border transition',
                                  checked
                                    ? 'border-plum bg-plum text-white'
                                    : 'border-hairline-md bg-white'
                                )}
                              >
                                {checked ? <Check className="h-3 w-3 stroke-[2.5]" /> : null}
                              </span>
                              <span className="font-medium">
                                {INSTRUMENT_FRIENDLY_META[type].label}
                              </span>
                            </button>
                            <button
                              type="button"
                              onClick={() => handleTogglePreferCategory(type)}
                              title={
                                isPreferred
                                  ? 'Remove category preference'
                                  : 'Prefer this category in your plan'
                              }
                              className={clsx(
                                'shrink-0 rounded-full px-2 py-0.5 text-[10px] font-semibold transition',
                                isPreferred
                                  ? 'bg-plum/15 text-plum'
                                  : 'text-ink-muted hover:bg-white hover:text-plum'
                              )}
                            >
                              {isPreferred ? '★ Preferred' : '+ Prefer'}
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                ) : null}

                {filters.instrumentTypes.length > 0 ? (
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {filters.instrumentTypes.map((type) => (
                      <span
                        key={type}
                        className="inline-flex items-center gap-1 rounded-full border border-plum/25 bg-mist px-2.5 py-0.5 text-[11px] font-medium text-royal"
                      >
                        <span>{INSTRUMENT_FRIENDLY_META[type].label}</span>
                        <button
                          type="button"
                          aria-label={`Remove ${INSTRUMENT_FRIENDLY_META[type].label}`}
                          onClick={() =>
                            setFilters((prev) => ({
                              ...prev,
                              instrumentTypes: prev.instrumentTypes.filter((t) => t !== type),
                            }))
                          }
                          className="text-ink-muted hover:text-plum"
                        >
                          <X className="h-3 w-3 stroke-[2]" />
                        </button>
                      </span>
                    ))}
                  </div>
                ) : null}
              </div>
            </div>

            {/* Row 3: Progressive Disclosure — Secondary Filters (Risk, Lock-in, Partner) */}
            {showAdvancedFilters ? (
            <div className="mt-5 grid gap-3 sm:grid-cols-3">
              <div>
                <label
                  htmlFor="filter-risk-level"
                  className="block text-[11px] font-semibold uppercase tracking-wider text-ink-muted"
                >
                  Risk Level
                </label>
                <select
                  id="filter-risk-level"
                  value={filters.risk}
                  onChange={(e) =>
                    setFilters((prev) => ({
                      ...prev,
                      risk: e.target.value as 'ALL' | RiskLevel,
                    }))
                  }
                  className="mt-1 w-full rounded-xl border border-hairline-md bg-white px-3.5 py-2.5 text-xs font-medium text-ink focus:border-plum focus:outline-none"
                >
                  {RISK_FILTER_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label
                  htmlFor="filter-lockin"
                  className="block text-[11px] font-semibold uppercase tracking-wider text-ink-muted"
                >
                  Max Lock-in Horizon
                </label>
                <select
                  id="filter-lockin"
                  value={filters.lockinPreset}
                  onChange={(e) =>
                    setFilters((prev) => ({
                      ...prev,
                      lockinPreset: e.target.value as LockinPreset,
                    }))
                  }
                  className="mt-1 w-full rounded-xl border border-hairline-md bg-white px-3.5 py-2.5 text-xs font-medium text-ink focus:border-plum focus:outline-none"
                >
                  {LOCKIN_PRESET_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <div className="flex items-center justify-between">
                  <label
                    htmlFor="filter-partner"
                    className="block text-[11px] font-semibold uppercase tracking-wider text-ink-muted"
                  >
                    Partner Company
                  </label>
                  {filters.partner !== 'ALL' ? (
                    <button
                      type="button"
                      onClick={() => handleTogglePreferPartner(filters.partner)}
                      className="text-[11px] font-semibold text-plum hover:underline"
                    >
                      {preferences.preferredPartners.includes(filters.partner)
                        ? '★ Preferred'
                        : '+ Prefer Partner'}
                    </button>
                  ) : null}
                </div>
                <select
                  id="filter-partner"
                  value={filters.partner}
                  onChange={(e) =>
                    setFilters((prev) => ({ ...prev, partner: e.target.value }))
                  }
                  className="mt-1 w-full rounded-xl border border-hairline-md bg-white px-3.5 py-2.5 text-xs font-medium text-ink focus:border-plum focus:outline-none"
                >
                  <option value="ALL">All Vetted Partners</option>
                  {partnerOptions.map((partner) => (
                    <option key={partner} value={partner}>
                      {partner}
                    </option>
                  ))}
                </select>
              </div>
            </div>
            ) : null}

            {/* Expandable Category & Partner Preference Builder */}
            {showPrefDrawer ? (
              <div className="mt-5 rounded-2xl border border-plum/25 bg-white p-4">
                <p className="text-xs font-semibold uppercase tracking-wider text-plum">
                  Save Category & Partner Preferences for Your ZeroInvest Plan
                </p>
                <p className="mt-1 text-xs text-ink-muted">
                  Tell our engine which instrument types or partner houses you love — ZeroInvest prioritizes them automatically when building your 3-tier allocation.
                </p>

                <div className="mt-3">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-ink-muted">
                    Preferred Instrument Categories
                  </p>
                  <div className="mt-1.5 flex flex-wrap gap-1.5">
                    {ALL_INSTRUMENT_TYPES.map((type) => {
                      const active = preferences.preferredInstrumentTypes.includes(type);
                      return (
                        <button
                          key={type}
                          type="button"
                          aria-pressed={active}
                          onClick={() => handleTogglePreferCategory(type)}
                          className={clsx(
                            'rounded-full border px-3 py-1 text-xs font-medium transition',
                            active
                              ? 'border-plum bg-plum text-white'
                              : 'border-hairline-md bg-soft text-ink-body hover:border-plum'
                          )}
                        >
                          {INSTRUMENT_FRIENDLY_META[type].label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="mt-3">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-ink-muted">
                    Preferred Partner Companies
                  </p>
                  <div className="mt-1.5 flex flex-wrap gap-1.5">
                    {partnerOptions.map((partner) => {
                      const active = preferences.preferredPartners.includes(partner);
                      return (
                        <button
                          key={partner}
                          type="button"
                          aria-pressed={active}
                          onClick={() => handleTogglePreferPartner(partner)}
                          className={clsx(
                            'rounded-full border px-3 py-1 text-xs font-medium transition',
                            active
                              ? 'border-plum bg-plum text-white'
                              : 'border-hairline-md bg-soft text-ink-body hover:border-plum'
                          )}
                        >
                          {partner}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            ) : null}

            {/* Summary Strip */}
            <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-hairline pt-4 text-xs text-ink-muted">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-semibold text-ink">
                  Showing{' '}
                  <span className="font-mono tabular-nums">{filteredOfferings.length}</span> of{' '}
                  <span className="font-mono tabular-nums">{catalog.length}</span> vetted offerings
                </span>
                <Badge tone="neutral">Catalog synced as of {asOfSummary}</Badge>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {activeFilterCount > 0 ? (
                  <button
                    type="button"
                    onClick={handleResetAllFilters}
                    className="inline-flex items-center gap-1 rounded-full border border-hairline-md bg-white px-3 py-1 font-medium text-royal hover:border-plum"
                  >
                    <RotateCcw className="h-3 w-3 stroke-[1.5]" />
                    <span>Reset All Filters ({activeFilterCount})</span>
                  </button>
                ) : null}

                {/* Table / Cards View Switcher (Defaults to Table View for instant comparison) */}
                <div
                  role="group"
                  aria-label="Catalog display mode"
                  className="inline-flex rounded-full border border-hairline-md bg-white p-0.5"
                >
                  <button
                    type="button"
                    aria-pressed={viewMode === 'table'}
                    onClick={() => setViewMode('table')}
                    className={clsx(
                      'inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium transition',
                      viewMode === 'table'
                        ? 'bg-plum text-white'
                        : 'text-ink-muted hover:text-royal'
                    )}
                  >
                    <Table2 className="h-3.5 w-3.5 stroke-[1.5]" />
                    <span>Table</span>
                  </button>
                  <button
                    type="button"
                    aria-pressed={viewMode === 'cards'}
                    onClick={() => setViewMode('cards')}
                    className={clsx(
                      'inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium transition',
                      viewMode === 'cards'
                        ? 'bg-plum text-white'
                        : 'text-ink-muted hover:text-royal'
                    )}
                  >
                    <LayoutGrid className="h-3.5 w-3.5 stroke-[1.5]" />
                    <span>Cards</span>
                  </button>
                </div>
              </div>
            </div>
          </section>

          {/* Sticky / Prominent Saved Preferences Banner (Guest & Signed-In) */}
          {prefCount > 0 ? (
            <div
              role="region"
              aria-label="Saved marketplace preferences"
              data-testid="saved-preferences-bar"
              className="mt-6 flex flex-wrap items-center justify-between gap-4 rounded-callout border border-plum/30 bg-[rgba(123,95,168,0.08)] px-6 py-4 shadow-sm"
            >
              <div className="flex items-center gap-3">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-plum text-white">
                  <Sparkles className="h-4 w-4 stroke-[1.5]" />
                </span>
                <div>
                  {session ? (
                    <>
                      <p className="font-heading text-sm font-extrabold text-royal sm:text-base">
                        {prefCount} {prefCount === 1 ? 'Preference' : 'Preferences'} Synced — Update My ZeroInvest Plan
                      </p>
                      <p className="text-xs text-ink-body">
                        Your preferred offerings, categories, and partners are saved to {session.email}.
                      </p>
                    </>
                  ) : (
                    <>
                      <p className="font-heading text-sm font-extrabold text-royal sm:text-base">
                        {prefCount} {prefCount === 1 ? 'Preference' : 'Preferences'} Saved — Build Plan with My Preferences → Sign In
                      </p>
                      <p className="text-xs text-ink-body">
                        Saved right in your browser — sign in whenever you are ready and we carry every pick into your 3-tier plan.
                      </p>
                    </>
                  )}
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2.5">
                <PillButton
                  variant="outline"
                  size="sm"
                  leftIcon={<Trash2 className="h-3.5 w-3.5 stroke-[1.5]" />}
                  onClick={handleClearPreferences}
                >
                  Clear Preferences
                </PillButton>

                <Link
                  href={session ? '/planner?applyPrefs=1' : '/auth?next=/planner%3FapplyPrefs%3D1'}
                  className="inline-flex items-center gap-2 rounded-full bg-plum px-5 py-2 text-xs font-medium text-white shadow-sm transition hover:bg-plum-hover sm:text-sm"
                >
                  <span>
                    {session
                      ? 'Update My ZeroInvest Plan'
                      : 'Build Plan with My Preferences → Sign In'}
                  </span>
                  <ArrowRight className="h-4 w-4 stroke-[1.5]" />
                </Link>
              </div>
            </div>
          ) : null}

          {/* Catalog Grid, Loading Skeletons, Error Banner, or 0-Match Helpful Empty State */}
          <section aria-label="Offerings Catalog" className="mt-8">
            {loadError ? (
              <DataCard variant="soft" className="text-center">
                <p className="font-heading text-lg font-extrabold text-negative">
                  Could not load catalog
                </p>
                <p className="mt-1 text-sm text-ink-body">{loadError}</p>
                <div className="mt-4">
                  <PillButton variant="primary" size="sm" onClick={() => void loadMarketplaceData()}>
                    Retry Loading Offerings
                  </PillButton>
                </div>
              </DataCard>
            ) : loading ? (
              <div
                className="grid gap-6 md:grid-cols-2 xl:grid-cols-3"
                aria-busy="true"
                aria-label="Loading offerings"
              >
                {[1, 2, 3, 4, 5, 6].map((n) => (
                  <div
                    key={n}
                    className="h-96 animate-pulse rounded-card border border-hairline bg-soft p-7"
                  />
                ))}
              </div>
            ) : filteredOfferings.length === 0 ? (
              <DataCard
                variant="soft"
                padding="lg"
                className="mx-auto max-w-2xl text-center"
                data-testid="zero-match-empty-state"
              >
                <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-mist text-plum">
                  <FilterX className="h-6 w-6 stroke-[1.5]" />
                </div>
                <h2 className="mt-4 font-heading text-2xl font-extrabold text-ink">
                  No offerings match that exact filter combination
                </h2>
                <p className="mt-2 text-sm leading-relaxed text-ink-body">
                  {explainZeroMatchFilters(filters)}
                </p>
                <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
                  <PillButton
                    variant="primary"
                    size="md"
                    leftIcon={<Compass className="h-4 w-4 stroke-[1.5]" />}
                    onClick={handleShowEligibleMfsAndMlds}
                  >
                    Show eligible Mutual Funds & MLDs
                  </PillButton>
                  <PillButton
                    variant="outline"
                    size="md"
                    leftIcon={<RotateCcw className="h-4 w-4 stroke-[1.5]" />}
                    onClick={handleResetAllFilters}
                  >
                    Reset All Filters
                  </PillButton>
                </div>
              </DataCard>
            ) : viewMode === 'table' ? (
              <OfferingTable
                offerings={filteredOfferings}
                preferences={preferences}
                compareIds={compareIds}
                onTogglePreferOffering={handleTogglePreferOffering}
                onInspect={setInspectedOffering}
                onToggleCompare={handleToggleCompare}
              />
            ) : (
              <div className="grid gap-6 md:grid-cols-2 xl:grid-cols-3">
                {filteredOfferings.map((offering) => (
                  <OfferingCard
                    key={offering.id}
                    offering={offering}
                    isPreferredOffering={preferences.preferredOfferingIds.includes(offering.id)}
                    isPreferredPartner={preferences.preferredPartners.includes(offering.partner)}
                    isPreferredCategory={preferences.preferredInstrumentTypes.includes(
                      offering.instrumentType
                    )}
                    isCompared={compareIds.includes(offering.id)}
                    compareDisabled={compareIds.length >= 4}
                    onTogglePreferOffering={handleTogglePreferOffering}
                    onTogglePreferPartner={handleTogglePreferPartner}
                    onInspect={setInspectedOffering}
                    onToggleCompare={handleToggleCompare}
                  />
                ))}
              </div>
            )}
          </section>
        </div>
      </main>

      {/* 5-Second Undo Toast (for Clear Preferences & Clear Comparison Tray) */}
      {undoToast ? (
        <div
          role="status"
          aria-live="polite"
          data-testid="marketplace-undo-toast"
          className="fixed bottom-24 right-4 z-50 flex items-center gap-3 rounded-full border border-violet/30 bg-royal px-5 py-3 text-xs font-medium text-cream shadow-zen-dark sm:right-8 sm:text-sm"
        >
          <span>{undoToast.message}</span>
          <button
            type="button"
            onClick={handleUndo}
            className="rounded-full bg-plum px-3.5 py-1 text-xs font-semibold text-white transition hover:bg-plum-hover-dark"
          >
            Undo
          </button>
          <button
            type="button"
            onClick={() => {
              clearUndoTimer();
              setUndoToast(null);
            }}
            aria-label="Dismiss notification"
            className="text-cream/70 hover:text-cream"
          >
            <X className="h-4 w-4 stroke-[1.5]" />
          </button>
        </div>
      ) : null}

      {/* Sticky Cross-Category Comparison Tray */}
      {comparedOfferings.length > 0 ? (
        <div
          role="region"
          aria-label="Cross-Category Comparison Tray"
          data-testid="comparison-tray"
          className="fixed inset-x-0 bottom-0 z-40 border-t border-hairline-md bg-white/95 px-4 py-3.5 shadow-zen backdrop-blur-md sm:px-8"
        >
          <div className="mx-auto flex max-w-page flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-heading text-sm font-extrabold text-royal">
                Compare Tray ({comparedOfferings.length}/4):
              </span>
              {comparedOfferings.map((item) => (
                <span
                  key={item.id}
                  className="inline-flex items-center gap-1.5 rounded-full border border-plum/30 bg-mist px-3 py-1 text-xs font-medium text-royal"
                >
                  <span className="max-w-[130px] truncate sm:max-w-[180px]">{item.name}</span>
                  <button
                    type="button"
                    onClick={() => handleToggleCompare(item.id)}
                    aria-label={`Remove ${item.name} from compare tray`}
                    className="rounded-full text-ink-muted hover:text-negative"
                  >
                    <X className="h-3.5 w-3.5 stroke-[1.5]" />
                  </button>
                </span>
              ))}
            </div>

            <div className="flex items-center gap-2.5">
              <PillButton
                variant="outline"
                size="sm"
                leftIcon={<Trash2 className="h-3.5 w-3.5 stroke-[1.5]" />}
                onClick={handleClearCompareTray}
              >
                Clear Tray
              </PillButton>

              <PillButton
                variant="primary"
                size="sm"
                disabled={comparedOfferings.length < 2}
                leftIcon={<GitCompareArrows className="h-4 w-4 stroke-[1.5]" />}
                onClick={() => setIsCompareOpen(true)}
              >
                {comparedOfferings.length < 2
                  ? 'Select 1 More to Compare'
                  : `Compare Side-by-Side (${comparedOfferings.length})`}
              </PillButton>
            </div>
          </div>
        </div>
      ) : null}

      {/* Offering Detail Modal / Drawer */}
      <OfferingDetailModal
        offering={inspectedOffering}
        isPreferredOffering={
          inspectedOffering
            ? preferences.preferredOfferingIds.includes(inspectedOffering.id)
            : false
        }
        isPreferredPartner={
          inspectedOffering
            ? preferences.preferredPartners.includes(inspectedOffering.partner)
            : false
        }
        isPreferredCategory={
          inspectedOffering
            ? preferences.preferredInstrumentTypes.includes(inspectedOffering.instrumentType)
            : false
        }
        isCompared={inspectedOffering ? compareIds.includes(inspectedOffering.id) : false}
        compareDisabled={compareIds.length >= 4}
        onClose={() => setInspectedOffering(null)}
        onTogglePreferOffering={handleTogglePreferOffering}
        onTogglePreferPartner={handleTogglePreferPartner}
        onTogglePreferCategory={handleTogglePreferCategory}
        onToggleCompare={handleToggleCompare}
      />

      {/* S6 Cross-Category Comparison Modal */}
      <ComparisonModal
        open={isCompareOpen}
        offerings={comparedOfferings}
        preferences={preferences}
        onClose={() => setIsCompareOpen(false)}
        onRemoveOffering={(id) => {
          setCompareIds((prev) => {
            const next = prev.filter((item) => item !== id);
            if (next.length < 2) setIsCompareOpen(false);
            return next;
          });
        }}
        onTogglePreferOffering={handleTogglePreferOffering}
      />

      <DisclaimerFooter />
    </div>
  );
}
