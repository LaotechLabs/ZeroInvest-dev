'use client';

import React, { useEffect } from 'react';
import Link from 'next/link';
import {
  ArrowRight,
  Compass,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  X,
} from 'lucide-react';
import {
  Offering,
  TIER_META,
  TierAllocation,
} from '@/contracts/domain';
import {
  Badge,
  formatLockin,
  formatReturnRange,
  INSTRUMENT_FRIENDLY_META,
  RationaleBadgePill,
  RiskBadge,
  SignedReturn,
  TabularInr,
  TierBadge,
} from '@/components/ui';

export interface TierInstrumentDrawerProps {
  tierAllocation: TierAllocation | null;
  offerings: Offering[];
  onClose: () => void;
  onSwapInstrument: (tier: TierAllocation['tier'], oldOfferingId: string, newOfferingId: string) => void;
}

export function TierInstrumentDrawer({
  tierAllocation,
  offerings,
  onClose,
  onSwapInstrument,
}: TierInstrumentDrawerProps) {
  useEffect(() => {
    if (!tierAllocation) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [tierAllocation, onClose]);

  if (!tierAllocation) return null;

  const meta = TIER_META[tierAllocation.tier];
  const offeringMap = new Map(offerings.map((o) => [o.id, o]));
  const eligibleSwapOptions = offerings.filter(
    (o) =>
      o.isActive &&
      o.tier === tierAllocation.tier &&
      o.currency === 'INR' &&
      o.minTicket <= Math.max(tierAllocation.allocatedInr, 100000)
  );

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-royal/60 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="tier-drawer-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="flex h-full w-full max-w-2xl flex-col overflow-y-auto overscroll-contain bg-canvas p-6 shadow-zen sm:p-8">
        <div className="flex items-start justify-between gap-4 border-b border-hairline pb-5">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <TierBadge tier={tierAllocation.tier} />
              <Badge tone="plum">
                {formatReturnRange(tierAllocation.expectedReturnMin, tierAllocation.expectedReturnMax)}
              </Badge>
            </div>
            <h2 id="tier-drawer-title" className="mt-3 font-heading text-2xl font-extrabold text-royal">
              {meta.name} — Underlying Instruments
            </h2>
            <p className="mt-1 text-sm text-ink-muted">
              Allocated:{' '}
              <TabularInr amount={tierAllocation.allocatedInr} className="font-semibold text-royal" /> ·{' '}
              {meta.tagline}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close tier drawer"
            className="rounded-full border border-hairline-md p-2 text-ink-muted transition hover:bg-soft hover:text-royal"
          >
            <X className="h-5 w-5 stroke-[1.5]" />
          </button>
        </div>

        {/* Selected Instruments List */}
        <div className="mt-6 flex-1 space-y-4">
          {tierAllocation.instruments.length === 0 ? (
            <div className="rounded-card border border-hairline bg-soft p-6 text-center">
              <p className="font-heading text-lg font-extrabold text-royal">
                Nothing parked here yet
              </p>
              <p className="mt-1.5 text-sm text-ink-body">
                {tierAllocation.tier === 3
                  ? 'Your foundation is staying protected first! Turn on Conscious Growth Turbo Acceleration or add a long-horizon wealth goal to activate this lane.'
                  : 'Adjust your goals or investable capital to route funds into this tier.'}
              </p>
            </div>
          ) : (
            tierAllocation.instruments.map((inst) => {
              const off = offeringMap.get(inst.offeringId);
              const friendlyMeta = off ? INSTRUMENT_FRIENDLY_META[off.instrumentType] : null;
              return (
                <div
                  key={inst.offeringId}
                  className="rounded-callout border border-hairline bg-soft p-5"
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <div className="flex flex-wrap items-center gap-1.5">
                        {inst.badges.map((badge) => (
                          <RationaleBadgePill key={badge} badge={badge} />
                        ))}
                        {inst.selectionMode === 'AI_OPENROUTER' ? (
                          <Badge tone="plum" icon={<Sparkles className="h-3 w-3 stroke-[1.5]" />}>
                            AI Picked
                          </Badge>
                        ) : null}
                      </div>
                      <h3 className="mt-2 font-heading text-lg font-extrabold text-ink">
                        {off?.name ?? inst.offeringId}
                      </h3>
                      <p className="text-xs font-medium text-plum">
                        {off?.partner ?? 'ZeroInvest Partner'}
                        {friendlyMeta ? ` · ${friendlyMeta.label}` : ''}
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="text-[11px] uppercase tracking-wider text-ink-muted">Allocated</p>
                      <p className="text-lg font-bold text-royal">
                        <TabularInr amount={inst.allocatedInr} />
                      </p>
                    </div>
                  </div>

                  {/* Lively Educational Rationale */}
                  <p className="mt-3 rounded-2xl border border-hairline bg-white p-3.5 text-sm leading-relaxed text-ink-body">
                    {inst.rationale}
                  </p>

                  {friendlyMeta ? (
                    <p className="mt-2.5 text-xs text-ink-muted">
                      <strong className="text-royal">How this works: </strong>
                      {friendlyMeta.explainer}
                    </p>
                  ) : null}

                  {off ? (
                    <div className="mt-3 flex flex-wrap items-center gap-3 text-xs text-ink-muted">
                      <RiskBadge risk={off.riskLevel} />
                      <span>Lock-in: <strong className="font-mono text-ink">{formatLockin(off.lockinMonths)}</strong></span>
                      {off.historicalReturns.y3 !== undefined ? (
                        <span>
                          3Y: <SignedReturn value={off.historicalReturns.y3} isDecimal={false} />
                        </span>
                      ) : null}
                      <span className="inline-flex items-center gap-1">
                        <ShieldCheck className="h-3.5 w-3.5 text-positive stroke-[1.5]" />
                        <span>As of {off.asOfDate}</span>
                      </span>
                    </div>
                  ) : null}

                  {/* Quick Inline Swap Control */}
                  {eligibleSwapOptions.length > 1 ? (
                    <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-hairline pt-3">
                      <RefreshCw className="h-3.5 w-3.5 text-plum stroke-[1.5]" />
                      <label
                        htmlFor={`swap-${inst.offeringId}`}
                        className="text-xs font-medium text-ink-body"
                      >
                        Quick Swap:
                      </label>
                      <select
                        id={`swap-${inst.offeringId}`}
                        value={inst.offeringId}
                        onChange={(e) => {
                          if (e.target.value !== inst.offeringId) {
                            onSwapInstrument(tierAllocation.tier, inst.offeringId, e.target.value);
                          }
                        }}
                        className="min-w-0 flex-1 rounded-xl border border-hairline-md bg-white px-3 py-1.5 text-xs text-ink focus:border-plum focus:outline-none sm:min-w-[200px]"
                      >
                        {eligibleSwapOptions.map((opt) => (
                          <option key={opt.id} value={opt.id}>
                            {opt.name} ({opt.partner})
                          </option>
                        ))}
                      </select>
                    </div>
                  ) : null}
                </div>
              );
            })
          )}
        </div>

        {/* Footer Bridge to Open Marketplace */}
        <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-hairline pt-5">
          <p className="text-xs text-ink-muted">
            Want to compare alternatives side-by-side?
          </p>
          <Link
            href={`/marketplace?tier=${tierAllocation.tier}&from=planner`}
            className="inline-flex items-center gap-2 rounded-full bg-plum px-5 py-2.5 text-sm font-medium text-white shadow-sm transition hover:bg-plum-hover"
          >
            <Compass className="h-4 w-4 stroke-[1.5]" />
            <span>Customize in Marketplace</span>
            <ArrowRight className="h-4 w-4 stroke-[1.5]" />
          </Link>
        </div>
      </div>
    </div>
  );
}
