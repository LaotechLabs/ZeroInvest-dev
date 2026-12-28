'use client';

import React, { useEffect } from 'react';
import clsx from 'clsx';
import {
  Building2,
  CalendarClock,
  Check,
  CheckCircle2,
  AlertTriangle,
  GitCompareArrows,
  Layers,
  ShieldCheck,
  Star,
  X,
} from 'lucide-react';
import {
  InstrumentType,
  MANDATORY_RISK_DISCLAIMER,
  Offering,
} from '@/contracts/domain';
import { PriceHistoryChart } from './PriceHistoryChart';
import {
  Badge,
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

export interface OfferingDetailModalProps {
  offering: Offering | null;
  isPreferredOffering: boolean;
  isPreferredPartner: boolean;
  isPreferredCategory: boolean;
  isCompared: boolean;
  compareDisabled: boolean;
  onClose: () => void;
  onTogglePreferOffering: (id: string) => void;
  onTogglePreferPartner: (partner: string) => void;
  onTogglePreferCategory: (type: InstrumentType) => void;
  onToggleCompare: (id: string) => void;
}

export function OfferingDetailModal({
  offering,
  isPreferredOffering,
  isPreferredPartner,
  isPreferredCategory,
  isCompared,
  compareDisabled,
  onClose,
  onTogglePreferOffering,
  onTogglePreferPartner,
  onTogglePreferCategory,
  onToggleCompare,
}: OfferingDetailModalProps) {
  useEffect(() => {
    if (!offering) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [offering, onClose]);

  if (!offering) return null;

  const friendlyMeta = INSTRUMENT_FRIENDLY_META[offering.instrumentType];
  const hasHistorical =
    offering.historicalReturns.y1 !== undefined ||
    offering.historicalReturns.y3 !== undefined ||
    offering.historicalReturns.y5 !== undefined ||
    offering.historicalReturns.si !== undefined;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-royal/65 p-3 backdrop-blur-sm sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-labelledby="offering-detail-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="max-h-[90dvh] w-full max-w-3xl overflow-y-auto overscroll-contain rounded-[24px] border border-hairline bg-canvas p-4 shadow-zen sm:rounded-hero sm:p-8">
        {/* Top Header */}
        <div className="flex items-start justify-between gap-4 border-b border-hairline pb-5">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <TierBadge tier={offering.tier} />
              <RiskBadge risk={offering.riskLevel} />
              {offering.isMldPreferred ? <RationaleBadgePill badge="PREFERRED_MLD" /> : null}
              {offering.isSocialImpact ? (
                <RationaleBadgePill badge="SOCIAL_IMPACT_PRIORITY" />
              ) : null}
            </div>
            <h2
              id="offering-detail-modal-title"
              className="mt-3 font-heading text-2xl font-extrabold text-royal sm:text-3xl"
            >
              {offering.name}
            </h2>
            <p className="mt-1 text-sm font-medium text-plum">
              {offering.partner}
              {offering.subCategory ? ` · ${offering.subCategory}` : ''}
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close offering details"
            className="rounded-full border border-hairline-md p-2.5 text-ink-muted transition hover:bg-soft hover:text-royal"
          >
            <X className="h-5 w-5 stroke-[1.5]" />
          </button>
        </div>

        {/* Friendly Role Explainer */}
        <div className="mt-5 rounded-callout border border-plum/25 bg-mist/60 p-4">
          <p className="text-xs font-semibold uppercase tracking-eyebrow text-plum">
            PLAIN-ENGLISH ROLE · {friendlyMeta.label}
          </p>
          <p className="mt-1.5 text-sm leading-relaxed text-ink-body">
            {friendlyMeta.explainer}
          </p>
          {offering.strategyThesis ? (
            <p className="mt-2 text-sm font-medium leading-relaxed text-royal">
              {offering.strategyThesis}
            </p>
          ) : null}
        </div>

        {/* Key Numbers Grid */}
        <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
          <div className="rounded-2xl border border-hairline bg-soft p-3.5">
            <p className="text-[11px] font-medium uppercase tracking-wider text-ink-muted">
              Min Ticket
            </p>
            <p className="mt-1 text-base font-bold text-ink">
              <TabularInr amount={offering.minTicket} currency={offering.currency} />
            </p>
          </div>
          <div className="rounded-2xl border border-hairline bg-soft p-3.5">
            <p className="text-[11px] font-medium uppercase tracking-wider text-ink-muted">
              Design Aim
            </p>
            <p className="mt-1 font-mono text-sm font-bold tabular-nums text-positive-bold">
              {formatReturnRange(offering.expectedReturnMin, offering.expectedReturnMax)}
            </p>
          </div>
          <div className="rounded-2xl border border-hairline bg-soft p-3.5">
            <p className="text-[11px] font-medium uppercase tracking-wider text-ink-muted">
              Lock-In
            </p>
            <p className="mt-1 font-mono text-xs font-semibold tabular-nums text-ink">
              {formatLockin(offering.lockinMonths)}
            </p>
          </div>
          <div className="rounded-2xl border border-hairline bg-soft p-3.5">
            <p className="text-[11px] font-medium uppercase tracking-wider text-ink-muted">
              AUM / NAV
            </p>
            <p className="mt-1 font-mono text-xs font-semibold tabular-nums text-ink">
              {offering.latestNav !== undefined
                ? `NAV ₹${offering.latestNav.toFixed(2)}`
                : offering.aumCr !== undefined && offering.aumCr !== null
                ? `₹${offering.aumCr.toLocaleString('en-IN')} Cr`
                : offering.returnMetric ?? 'Structured'}
            </p>
          </div>
        </div>

        {/* Interactive NAV / MLD Underlying Graph */}
        <PriceHistoryChart offering={offering} />

        {/* Historical Returns Strip */}
        {hasHistorical ? (
          <div className="mt-4 rounded-2xl border border-hairline bg-white p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs font-semibold uppercase tracking-wider text-ink-muted">
                Trailing Performance ({offering.returnMetric ?? 'CAGR'})
              </p>
              {offering.benchmark ? (
                <span className="text-xs text-ink-muted">Benchmark: {offering.benchmark}</span>
              ) : null}
            </div>
            <div className="mt-3 grid grid-cols-2 gap-2.5 text-center sm:grid-cols-4 sm:gap-3">
              {(
                [
                  { label: '1Y', value: offering.historicalReturns.y1 },
                  { label: '3Y', value: offering.historicalReturns.y3 },
                  { label: '5Y', value: offering.historicalReturns.y5 },
                  { label: 'Since Inc.', value: offering.historicalReturns.si },
                ] as const
              ).map((metric) => (
                <div key={metric.label} className="rounded-xl bg-soft py-2.5">
                  <p className="text-[11px] text-ink-muted">{metric.label}</p>
                  <p className="mt-0.5 text-sm">
                    <SignedReturn value={metric.value} isDecimal={false} />
                  </p>
                </div>
              ))}
            </div>
          </div>
        ) : null}

        {/* Liquidity, Fees & Tax Details */}
        <div className="mt-4 grid gap-3 sm:grid-cols-3">
          <div className="rounded-2xl border border-hairline bg-soft p-4">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-ink-muted">
              Liquidity Note
            </p>
            <p className="mt-1.5 text-xs leading-relaxed text-ink-body">
              {offering.liquidityNote || 'Check partner terms for redemption cadence.'}
            </p>
          </div>
          <div className="rounded-2xl border border-hairline bg-soft p-4">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-ink-muted">
              Fee Summary
            </p>
            <p className="mt-1.5 text-xs leading-relaxed text-ink-body">{offering.feeSummary}</p>
          </div>
          <div className="rounded-2xl border border-hairline bg-soft p-4">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-ink-muted">
              Taxation Snapshot
            </p>
            <p className="mt-1.5 text-xs leading-relaxed text-ink-body">{offering.taxSummary}</p>
          </div>
        </div>

        {/* Pros & Watchouts */}
        {(offering.pros && offering.pros.length > 0) ||
        (offering.risks && offering.risks.length > 0) ? (
          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            {offering.pros && offering.pros.length > 0 ? (
              <div className="rounded-2xl border border-positive/20 bg-positive/5 p-4">
                <p className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-positive">
                  <CheckCircle2 className="h-3.5 w-3.5 stroke-[1.5]" />
                  <span>Why We Like It</span>
                </p>
                <ul className="mt-2 space-y-1.5 text-xs text-ink-body">
                  {offering.pros.map((pro) => (
                    <li key={pro}>• {pro}</li>
                  ))}
                </ul>
              </div>
            ) : null}
            {offering.risks && offering.risks.length > 0 ? (
              <div className="rounded-2xl border border-warning/25 bg-warning/5 p-4">
                <p className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-warning">
                  <AlertTriangle className="h-3.5 w-3.5 stroke-[1.5]" />
                  <span>Things to Keep in Mind</span>
                </p>
                <ul className="mt-2 space-y-1.5 text-xs text-ink-body">
                  {offering.risks.map((risk) => (
                    <li key={risk}>• {risk}</li>
                  ))}
                </ul>
              </div>
            ) : null}
          </div>
        ) : null}

        {/* MF Distribution Channel & Freshness */}
        <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-hairline pt-4 text-xs text-ink-muted">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1 font-mono font-medium tabular-nums text-ink">
              <CalendarClock className="h-3.5 w-3.5 stroke-[1.5]" />
              <span>As of {offering.asOfDate}</span>
            </span>
            {offering.mfDistributionChannel ? (
              <Badge tone="neutral">
                {offering.mfDistributionChannel === 'BOTH'
                  ? 'Centricity & NJ MF'
                  : `${offering.mfDistributionChannel} MF`}
              </Badge>
            ) : null}
            {offering.amfiSchemeCode ? (
              <Badge tone="neutral">AMFI #{offering.amfiSchemeCode}</Badge>
            ) : null}
          </div>
          <span className="inline-flex items-center gap-1">
            <ShieldCheck className="h-3.5 w-3.5 text-positive stroke-[1.5]" />
            <span>{offering.verifiedSource}</span>
          </span>
        </div>

        {/* Preference & Compare Controls */}
        <div className="mt-5 flex flex-wrap items-center gap-2.5">
          <PillButton
            variant={isPreferredOffering ? 'primary' : 'outline'}
            size="sm"
            leftIcon={
              <Star
                className={clsx('h-3.5 w-3.5 stroke-[1.5]', isPreferredOffering && 'fill-current')}
              />
            }
            onClick={() => onTogglePreferOffering(offering.id)}
          >
            {isPreferredOffering ? 'Offering Saved' : 'Prefer This Offering'}
          </PillButton>

          <PillButton
            variant={isPreferredPartner ? 'secondary' : 'outline'}
            size="sm"
            leftIcon={<Building2 className="h-3.5 w-3.5 stroke-[1.5]" />}
            onClick={() => onTogglePreferPartner(offering.partner)}
          >
            {isPreferredPartner ? `★ Prefer ${offering.partner}` : `Prefer ${offering.partner}`}
          </PillButton>

          <PillButton
            variant={isPreferredCategory ? 'secondary' : 'outline'}
            size="sm"
            leftIcon={<Layers className="h-3.5 w-3.5 stroke-[1.5]" />}
            onClick={() => onTogglePreferCategory(offering.instrumentType)}
          >
            {isPreferredCategory ? `★ Prefer Category` : `Prefer ${friendlyMeta.label}`}
          </PillButton>

          <PillButton
            variant={isCompared ? 'primary' : 'secondary'}
            size="sm"
            disabled={!isCompared && compareDisabled}
            leftIcon={
              isCompared ? (
                <Check className="h-3.5 w-3.5 stroke-[1.5]" />
              ) : (
                <GitCompareArrows className="h-3.5 w-3.5 stroke-[1.5]" />
              )
            }
            onClick={() => onToggleCompare(offering.id)}
          >
            {isCompared ? 'In Compare Tray' : 'Add to Compare'}
          </PillButton>
        </div>

        <p className="mt-5 text-[11px] text-ink-muted">{MANDATORY_RISK_DISCLAIMER}</p>
      </div>
    </div>
  );
}
