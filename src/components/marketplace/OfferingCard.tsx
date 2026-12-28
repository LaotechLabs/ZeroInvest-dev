'use client';

import React from 'react';
import clsx from 'clsx';
import {
  Building2,
  CalendarClock,
  Check,
  Eye,
  GitCompareArrows,
  HelpCircle,
  Sparkles,
  Star,
} from 'lucide-react';
import { Offering } from '@/contracts/domain';
import {
  Badge,
  DataCard,
  formatLockin,
  formatReturnRange,
  INSTRUMENT_FRIENDLY_META,
  PillButton,
  RationaleBadgePill,
  RiskBadge,
  SignedReturn,
  TabularInr,
  TierBadge,
} from '@/components/ui';

export interface OfferingCardProps {
  offering: Offering;
  isPreferredOffering: boolean;
  isPreferredPartner: boolean;
  isPreferredCategory: boolean;
  isCompared: boolean;
  compareDisabled: boolean;
  onTogglePreferOffering: (offeringId: string) => void;
  onTogglePreferPartner: (partner: string) => void;
  onInspect: (offering: Offering) => void;
  onToggleCompare: (offeringId: string) => void;
}

function formatChannelLabel(channel?: Offering['mfDistributionChannel']): string | null {
  if (!channel) return null;
  if (channel === 'BOTH') return 'Centricity & NJ Approved MF';
  if (channel === 'CENTRICITY') return 'Centricity Approved MF';
  return 'NJ Approved MF';
}

export function OfferingCard({
  offering,
  isPreferredOffering,
  isPreferredPartner,
  isPreferredCategory,
  isCompared,
  compareDisabled,
  onTogglePreferOffering,
  onTogglePreferPartner,
  onInspect,
  onToggleCompare,
}: OfferingCardProps) {
  const friendlyMeta = INSTRUMENT_FRIENDLY_META[offering.instrumentType];
  const mfChannelLabel = formatChannelLabel(offering.mfDistributionChannel);
  const hasHistorical =
    offering.historicalReturns.y1 !== undefined ||
    offering.historicalReturns.y3 !== undefined ||
    offering.historicalReturns.y5 !== undefined ||
    offering.historicalReturns.si !== undefined;

  return (
    <DataCard
      padding="md"
      className={clsx(
        'flex h-full flex-col justify-between transition-all',
        isCompared && 'ring-2 ring-plum/50'
      )}
      data-testid={`offering-card-${offering.id}`}
    >
      <div>
        {/* Top Badges & Preference Star */}
        <div className="flex items-start justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <TierBadge tier={offering.tier} />
            <RiskBadge risk={offering.riskLevel} />
            {offering.isMldPreferred ? <RationaleBadgePill badge="PREFERRED_MLD" /> : null}
            {offering.isSocialImpact ? (
              <RationaleBadgePill badge="SOCIAL_IMPACT_PRIORITY" />
            ) : null}
          </div>

          <button
            type="button"
            onClick={() => onTogglePreferOffering(offering.id)}
            aria-pressed={isPreferredOffering}
            aria-label={
              isPreferredOffering
                ? `Remove ${offering.name} from saved preferences`
                : `Save ${offering.name} to preferences`
            }
            title={
              isPreferredOffering
                ? 'Saved to My Preferences — click to remove'
                : 'Save this offering to My Preferences'
            }
            className={clsx(
              'inline-flex shrink-0 items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium transition',
              isPreferredOffering
                ? 'border-plum bg-plum text-white shadow-sm'
                : 'border-hairline-md bg-white text-ink-body hover:border-plum hover:bg-mist hover:text-royal'
            )}
          >
            <Star
              className={clsx(
                'h-3.5 w-3.5 stroke-[1.5]',
                isPreferredOffering && 'fill-current'
              )}
            />
            <span>{isPreferredOffering ? 'Saved' : 'Save'}</span>
          </button>
        </div>

        {/* Educational Instrument Pill & Partner Pill */}
        <div className="mt-4 flex flex-wrap items-center gap-2">
          <span
            title={friendlyMeta.explainer}
            className={clsx(
              'inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium',
              isPreferredCategory
                ? 'border border-plum/40 bg-lilac/60 text-royal'
                : 'border border-hairline-md bg-soft text-ink-body'
            )}
          >
            <HelpCircle className="h-3.5 w-3.5 text-plum stroke-[1.5]" />
            <span>{friendlyMeta.label}</span>
          </span>

          <button
            type="button"
            onClick={() => onTogglePreferPartner(offering.partner)}
            aria-pressed={isPreferredPartner}
            title={
              isPreferredPartner
                ? `${offering.partner} is a preferred partner — click to remove`
                : `Prefer ${offering.partner} across your ZeroInvest Plan`
            }
            className={clsx(
              'inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium transition',
              isPreferredPartner
                ? 'border-plum/40 bg-mist text-plum'
                : 'border-hairline bg-white text-ink-muted hover:border-plum/30 hover:text-royal'
            )}
          >
            <Building2 className="h-3.5 w-3.5 stroke-[1.5]" />
            <span>{offering.partner}</span>
            {isPreferredPartner ? <Sparkles className="h-3 w-3 stroke-[1.5]" /> : null}
          </button>

          {mfChannelLabel ? <Badge tone="neutral">{mfChannelLabel}</Badge> : null}
        </div>

        {/* Title, Subcategory & Concise Thesis */}
        <div className="mt-4">
          <h3 className="font-heading text-xl font-extrabold leading-snug text-ink">
            {offering.name}
          </h3>
          {offering.subCategory ? (
            <p className="mt-1 text-xs font-medium text-plum">{offering.subCategory}</p>
          ) : null}
          <p className="mt-2 line-clamp-2 text-sm leading-relaxed text-ink-body">
            {offering.strategyThesis ?? friendlyMeta.explainer}
          </p>
        </div>

        {/* Core Financial Metrics (Single unified surface — no nested card clutter) */}
        <div className="mt-4 grid grid-cols-2 gap-2.5 rounded-2xl bg-soft p-3.5 sm:mt-5 sm:grid-cols-3 sm:gap-3 sm:p-4">
          <div className="min-w-0">
            <p className="text-[11px] font-medium uppercase tracking-wider text-ink-muted">
              Min Ticket
            </p>
            <p className="mt-1 text-sm font-bold text-ink sm:text-base">
              <TabularInr amount={offering.minTicket} currency={offering.currency} />
            </p>
          </div>
          <div className="min-w-0">
            <p className="text-[11px] font-medium uppercase tracking-wider text-ink-muted">
              Design Aim
            </p>
            <p className="mt-1 font-mono text-xs font-semibold tabular-nums text-positive-bold sm:text-sm">
              {formatReturnRange(offering.expectedReturnMin, offering.expectedReturnMax)}
            </p>
          </div>
          <div className="col-span-2 min-w-0 border-t border-hairline/70 pt-2 sm:col-span-1 sm:border-t-0 sm:pt-0">
            <p className="text-[11px] font-medium uppercase tracking-wider text-ink-muted">
              Lock-In
            </p>
            <p className="mt-1 font-mono text-xs font-medium tabular-nums text-ink">
              {formatLockin(offering.lockinMonths)}
            </p>
          </div>
        </div>

        {/* Trailing Historical Returns & MF NAV Line */}
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 px-1 text-xs">
          {hasHistorical ? (
            <div className="flex flex-wrap items-center gap-3">
              <span className="text-[11px] font-medium text-ink-muted">
                Trailing ({offering.returnMetric ?? 'CAGR'}):
              </span>
              <span>
                <span className="text-ink-muted">1Y </span>
                <SignedReturn value={offering.historicalReturns.y1} isDecimal={false} />
              </span>
              <span>
                <span className="text-ink-muted">3Y </span>
                <SignedReturn value={offering.historicalReturns.y3} isDecimal={false} />
              </span>
              <span>
                <span className="text-ink-muted">5Y </span>
                <SignedReturn value={offering.historicalReturns.y5} isDecimal={false} />
              </span>
              <span>
                <span className="text-ink-muted">SI </span>
                <SignedReturn value={offering.historicalReturns.si} isDecimal={false} />
              </span>
            </div>
          ) : (
            <span className="line-clamp-1 text-xs text-ink-muted">
              {offering.returnMetric ?? 'Payoff CAGR'} · {offering.liquidityNote}
            </span>
          )}

          {offering.latestNav !== undefined ? (
            <span className="font-mono text-xs font-medium tabular-nums text-royal">
              AMFI NAV: ₹{offering.latestNav.toFixed(2)}
            </span>
          ) : null}
          {offering.underlyingLabel && offering.underlyingDrawdownPct !== undefined ? (
            <span
              className={`font-mono text-xs font-medium tabular-nums ${
                offering.isDipOpportunity ? 'text-plum' : 'text-ink-muted'
              }`}
            >
              {offering.underlyingLabel}: {offering.underlyingDrawdownPct.toFixed(1)}%
              {offering.isDipOpportunity ? ' (Dip Entry)' : ''}
            </span>
          ) : null}
        </div>
      </div>

      {/* Freshness Stamp & Card Actions */}
      <div className="mt-5 border-t border-hairline pt-4">
        <div className="mb-3 flex items-center justify-between gap-2 text-[11px] text-ink-muted">
          <span className="inline-flex items-center gap-1 font-mono tabular-nums">
            <CalendarClock className="h-3.5 w-3.5 stroke-[1.5]" />
            <span>As of {offering.asOfDate}</span>
          </span>
          <span className="truncate" title={offering.verifiedSource}>
            {offering.verifiedSource}
          </span>
        </div>

        <div className="flex items-center justify-between gap-2.5">
          <PillButton
            variant="outline"
            size="sm"
            className="flex-1"
            leftIcon={<Eye className="h-3.5 w-3.5 stroke-[1.5]" />}
            onClick={() => onInspect(offering)}
          >
            Inspect Details
          </PillButton>

          <PillButton
            variant={isCompared ? 'primary' : 'secondary'}
            size="sm"
            className="flex-1"
            disabled={!isCompared && compareDisabled}
            title={
              !isCompared && compareDisabled
                ? 'Compare up to 4 offerings side-by-side'
                : 'Add or remove from Cross-Category Comparison Tray'
            }
            leftIcon={
              isCompared ? (
                <Check className="h-3.5 w-3.5 stroke-[1.5]" />
              ) : (
                <GitCompareArrows className="h-3.5 w-3.5 stroke-[1.5]" />
              )
            }
            onClick={() => onToggleCompare(offering.id)}
          >
            {isCompared ? 'In Compare' : 'Compare'}
          </PillButton>
        </div>
      </div>
    </DataCard>
  );
}
