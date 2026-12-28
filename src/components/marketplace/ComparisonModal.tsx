'use client';

import React, { useEffect } from 'react';
import clsx from 'clsx';
import { CalendarClock, Sparkles, Star, Trash2, X } from 'lucide-react';
import {
  MANDATORY_RISK_DISCLAIMER,
  Offering,
  TIER_META,
  UserPreferences,
} from '@/contracts/domain';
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
import { pickHighlightedComparisonId } from './filterUtils';

export interface ComparisonModalProps {
  open: boolean;
  offerings: Offering[];
  preferences: UserPreferences;
  onClose: () => void;
  onRemoveOffering: (offeringId: string) => void;
  onTogglePreferOffering: (offeringId: string) => void;
}

export function ComparisonModal({
  open,
  offerings,
  preferences,
  onClose,
  onRemoveOffering,
  onTogglePreferOffering,
}: ComparisonModalProps) {
  useEffect(() => {
    if (!open) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [open, onClose]);

  if (!open || offerings.length === 0) return null;

  const highlightedId = pickHighlightedComparisonId(offerings, preferences);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-royal/65 p-3 backdrop-blur-sm sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-labelledby="cross-category-comparison-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="max-h-[90dvh] w-full max-w-page overflow-y-auto overscroll-contain rounded-[24px] border border-hairline bg-canvas p-4 shadow-zen sm:rounded-hero sm:p-8">
        {/* Top Modal Header */}
        <div className="flex flex-wrap items-start justify-between gap-4 pb-6">
          <div>
            <p className="text-xs font-medium uppercase tracking-eyebrow text-plum">
              UNIFIED CROSS-CATEGORY COMPARISON
            </p>
            <h2
              id="cross-category-comparison-title"
              className="mt-1.5 font-heading text-2xl font-extrabold text-ink sm:text-3xl"
            >
              Side-by-Side Across Every Asset Class
            </h2>
            <p className="mt-1 text-sm text-ink-body">
              Compare Principal-Protected MLDs, Social Impact Debt, Mutual Funds, SIFs, and PMS/AIFs on one level playing field.
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close comparison view"
            className="rounded-full border border-hairline-md p-2.5 text-ink-muted transition hover:bg-soft hover:text-royal"
          >
            <X className="h-5 w-5 stroke-[1.5]" />
          </button>
        </div>

        {/* Brand-Compliant .comparison-table-shell */}
        <div className="comparison-table-shell overflow-x-auto">
          <table
            className="w-full min-w-[760px] border-collapse text-left text-sm"
            aria-label="Cross-category investment comparison table"
          >
            <thead>
              <tr>
                <th className="w-48 px-5 py-5 text-xs font-semibold uppercase tracking-wider text-ink-muted">
                  Dimension
                </th>
                {offerings.map((o) => {
                  const isHighlighted = o.id === highlightedId;
                  return (
                    <th
                      key={o.id}
                      className={clsx(
                        'min-w-[220px] px-5 py-5 align-top',
                        isHighlighted && 'comparison-table-col-highlight'
                      )}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          {isHighlighted ? (
                            <span className="mb-2 inline-flex items-center gap-1 rounded-full bg-plum px-2.5 py-0.5 text-[11px] font-medium text-white">
                              <Sparkles className="h-3 w-3 stroke-[1.5]" />
                              <span>Foundation Anchor Pick</span>
                            </span>
                          ) : null}
                          <p className="text-xs font-medium text-plum">{o.partner}</p>
                          <p className="mt-0.5 font-heading text-base font-extrabold leading-snug text-ink">
                            {o.name}
                          </p>
                        </div>
                        {offerings.length > 2 ? (
                          <button
                            type="button"
                            onClick={() => onRemoveOffering(o.id)}
                            aria-label={`Remove ${o.name} from comparison`}
                            title="Remove column"
                            className="rounded-full p-1 text-ink-muted transition hover:bg-mist hover:text-negative"
                          >
                            <Trash2 className="h-3.5 w-3.5 stroke-[1.5]" />
                          </button>
                        ) : null}
                      </div>
                    </th>
                  );
                })}
              </tr>
            </thead>

            <tbody>
              {/* 1. Tier */}
              <tr>
                <td className="px-5 py-4 text-xs font-semibold uppercase tracking-wider text-ink-muted">
                  ZeroInvest Tier
                </td>
                {offerings.map((o) => (
                  <td
                    key={o.id}
                    className={clsx(
                      'px-5 py-4 align-top',
                      o.id === highlightedId && 'comparison-table-col-highlight'
                    )}
                  >
                    <TierBadge tier={o.tier} />
                    <p className="mt-1 text-xs text-ink-muted">{TIER_META[o.tier].tagline}</p>
                  </td>
                ))}
              </tr>

              {/* 2. Category & Friendly Role */}
              <tr>
                <td className="px-5 py-4 text-xs font-semibold uppercase tracking-wider text-ink-muted">
                  Category & Friendly Role
                </td>
                {offerings.map((o) => {
                  const meta = INSTRUMENT_FRIENDLY_META[o.instrumentType];
                  return (
                    <td
                      key={o.id}
                      className={clsx(
                        'px-5 py-4 align-top',
                        o.id === highlightedId && 'comparison-table-col-highlight'
                      )}
                    >
                      <p className="font-semibold text-ink">{meta.label}</p>
                      <p className="mt-1 text-xs leading-relaxed text-ink-body">{meta.explainer}</p>
                    </td>
                  );
                })}
              </tr>

              {/* 3. Risk Level */}
              <tr>
                <td className="px-5 py-4 text-xs font-semibold uppercase tracking-wider text-ink-muted">
                  Risk Profile
                </td>
                {offerings.map((o) => (
                  <td
                    key={o.id}
                    className={clsx(
                      'px-5 py-4 align-top',
                      o.id === highlightedId && 'comparison-table-col-highlight'
                    )}
                  >
                    <RiskBadge risk={o.riskLevel} />
                  </td>
                ))}
              </tr>

              {/* 4. Minimum Ticket */}
              <tr>
                <td className="px-5 py-4 text-xs font-semibold uppercase tracking-wider text-ink-muted">
                  Minimum Ticket
                </td>
                {offerings.map((o) => (
                  <td
                    key={o.id}
                    className={clsx(
                      'px-5 py-4 align-top text-base font-bold text-ink',
                      o.id === highlightedId && 'comparison-table-col-highlight'
                    )}
                  >
                    <TabularInr amount={o.minTicket} currency={o.currency} />
                    {o.latestNav !== undefined ? (
                      <p className="mt-1 font-mono text-xs font-normal tabular-nums text-ink-muted">
                        Latest NAV: ₹{o.latestNav.toFixed(2)}
                      </p>
                    ) : null}
                  </td>
                ))}
              </tr>

              {/* 5. Expected Return Aim */}
              <tr>
                <td className="px-5 py-4 text-xs font-semibold uppercase tracking-wider text-ink-muted">
                  Expected Return Aim
                </td>
                {offerings.map((o) => (
                  <td
                    key={o.id}
                    className={clsx(
                      'px-5 py-4 align-top font-mono text-sm font-bold tabular-nums text-positive-bold',
                      o.id === highlightedId && 'comparison-table-col-highlight'
                    )}
                  >
                    {formatReturnRange(o.expectedReturnMin, o.expectedReturnMax)}
                  </td>
                ))}
              </tr>

              {/* 6. Historical Returns + Metric Basis */}
              <tr>
                <td className="px-5 py-4 text-xs font-semibold uppercase tracking-wider text-ink-muted">
                  Historical Returns (1Y / 3Y / 5Y / SI)
                </td>
                {offerings.map((o) => (
                  <td
                    key={o.id}
                    className={clsx(
                      'px-5 py-4 align-top',
                      o.id === highlightedId && 'comparison-table-col-highlight'
                    )}
                  >
                    <div className="grid grid-cols-2 gap-x-3 gap-y-1.5 text-xs">
                      <div>
                        <span className="text-ink-muted">1Y: </span>
                        <SignedReturn value={o.historicalReturns.y1} isDecimal={false} />
                      </div>
                      <div>
                        <span className="text-ink-muted">3Y: </span>
                        <SignedReturn value={o.historicalReturns.y3} isDecimal={false} />
                      </div>
                      <div>
                        <span className="text-ink-muted">5Y: </span>
                        <SignedReturn value={o.historicalReturns.y5} isDecimal={false} />
                      </div>
                      <div>
                        <span className="text-ink-muted">SI: </span>
                        <SignedReturn value={o.historicalReturns.si} isDecimal={false} />
                      </div>
                    </div>
                    <p className="mt-1.5 text-[11px] text-ink-muted">
                      Basis: <span className="font-mono">{o.returnMetric ?? 'CAGR'}</span>
                    </p>
                  </td>
                ))}
              </tr>

              {/* 7. Lock-in & Liquidity */}
              <tr>
                <td className="px-5 py-4 text-xs font-semibold uppercase tracking-wider text-ink-muted">
                  Lock-In & Liquidity
                </td>
                {offerings.map((o) => (
                  <td
                    key={o.id}
                    className={clsx(
                      'px-5 py-4 align-top',
                      o.id === highlightedId && 'comparison-table-col-highlight'
                    )}
                  >
                    <p className="font-mono text-xs font-semibold tabular-nums text-ink">
                      {formatLockin(o.lockinMonths)}
                    </p>
                    <p className="mt-1 text-xs leading-relaxed text-ink-body">{o.liquidityNote}</p>
                  </td>
                ))}
              </tr>

              {/* 8. Fee Summary */}
              <tr>
                <td className="px-5 py-4 text-xs font-semibold uppercase tracking-wider text-ink-muted">
                  Fee Summary
                </td>
                {offerings.map((o) => (
                  <td
                    key={o.id}
                    className={clsx(
                      'px-5 py-4 align-top text-xs leading-relaxed text-ink-body',
                      o.id === highlightedId && 'comparison-table-col-highlight'
                    )}
                  >
                    {o.feeSummary}
                  </td>
                ))}
              </tr>

              {/* 9. Tax Efficiency */}
              <tr>
                <td className="px-5 py-4 text-xs font-semibold uppercase tracking-wider text-ink-muted">
                  Tax Efficiency
                </td>
                {offerings.map((o) => (
                  <td
                    key={o.id}
                    className={clsx(
                      'px-5 py-4 align-top text-xs leading-relaxed text-ink-body',
                      o.id === highlightedId && 'comparison-table-col-highlight'
                    )}
                  >
                    {o.taxSummary}
                  </td>
                ))}
              </tr>

              {/* 10. Social Impact / MLD Floor Status */}
              <tr>
                <td className="px-5 py-4 text-xs font-semibold uppercase tracking-wider text-ink-muted">
                  Social Impact & MLD Floor
                </td>
                {offerings.map((o) => (
                  <td
                    key={o.id}
                    className={clsx(
                      'px-5 py-4 align-top',
                      o.id === highlightedId && 'comparison-table-col-highlight'
                    )}
                  >
                    <div className="flex flex-wrap gap-1.5">
                      {o.isMldPreferred ? <RationaleBadgePill badge="PREFERRED_MLD" /> : null}
                      {o.isSocialImpact ? (
                        <RationaleBadgePill badge="SOCIAL_IMPACT_PRIORITY" />
                      ) : null}
                      {o.mfDistributionChannel ? (
                        <Badge tone="neutral">
                          {o.mfDistributionChannel === 'BOTH'
                            ? 'Centricity & NJ MF'
                            : `${o.mfDistributionChannel} MF`}
                        </Badge>
                      ) : null}
                      {!o.isMldPreferred && !o.isSocialImpact && !o.mfDistributionChannel ? (
                        <span className="text-xs text-ink-muted">Standard Vetted Sleeve</span>
                      ) : null}
                    </div>
                  </td>
                ))}
              </tr>

              {/* 11. As of Date + Verified Source */}
              <tr>
                <td className="px-5 py-4 text-xs font-semibold uppercase tracking-wider text-ink-muted">
                  Data Freshness & Source
                </td>
                {offerings.map((o) => (
                  <td
                    key={o.id}
                    className={clsx(
                      'px-5 py-4 align-top text-xs text-ink-muted',
                      o.id === highlightedId && 'comparison-table-col-highlight'
                    )}
                  >
                    <p className="inline-flex items-center gap-1 font-mono font-medium tabular-nums text-ink">
                      <CalendarClock className="h-3.5 w-3.5 stroke-[1.5]" />
                      <span>As of {o.asOfDate}</span>
                    </p>
                    <p className="mt-1 leading-relaxed">{o.verifiedSource}</p>
                  </td>
                ))}
              </tr>

              {/* 12. Direct Save to My Preferences Row */}
              <tr>
                <td className="px-5 py-4 text-xs font-semibold uppercase tracking-wider text-ink-muted">
                  Plan Preference
                </td>
                {offerings.map((o) => {
                  const isSaved = preferences.preferredOfferingIds.includes(o.id);
                  return (
                    <td
                      key={o.id}
                      className={clsx(
                        'px-5 py-4 align-top',
                        o.id === highlightedId && 'comparison-table-col-highlight'
                      )}
                    >
                      <PillButton
                        variant={isSaved ? 'primary' : 'outline'}
                        size="sm"
                        className="w-full"
                        leftIcon={<Star className="h-3.5 w-3.5 stroke-[1.5]" />}
                        onClick={() => onTogglePreferOffering(o.id)}
                      >
                        {isSaved ? 'Saved in Preferences' : 'Save to My Preferences'}
                      </PillButton>
                    </td>
                  );
                })}
              </tr>
            </tbody>
          </table>
        </div>

        <p className="mt-5 text-xs text-ink-muted">{MANDATORY_RISK_DISCLAIMER}</p>
      </div>
    </div>
  );
}
