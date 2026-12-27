'use client';

import React, { useMemo, useState } from 'react';
import clsx from 'clsx';
import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  Check,
  Eye,
  GitCompareArrows,
  Star,
} from 'lucide-react';
import { Offering, RiskLevel, UserPreferences } from '@/contracts/domain';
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
import { getEffectiveInrTicket } from './filterUtils';

export type SortField =
  | 'default'
  | 'name'
  | 'tier'
  | 'minTicket'
  | 'expectedReturn'
  | 'y1'
  | 'y3'
  | 'si'
  | 'lockin';

export type SortDirection = 'asc' | 'desc';

export interface OfferingTableProps {
  offerings: Offering[];
  preferences: UserPreferences;
  compareIds: string[];
  onTogglePreferOffering: (offeringId: string) => void;
  onInspect: (offering: Offering) => void;
  onToggleCompare: (offeringId: string) => void;
}

const RISK_RANK: Record<RiskLevel, number> = {
  ZERO_LOWEST: 0,
  NEAR_ZERO: 1,
  MODERATE_CREDIT: 2,
  HIGH: 3,
};

function SortIcon({
  field,
  activeField,
  direction,
}: {
  field: SortField;
  activeField: SortField;
  direction: SortDirection;
}) {
  if (activeField !== field) {
    return <ArrowUpDown className="h-3.5 w-3.5 opacity-45 stroke-[1.5]" aria-hidden="true" />;
  }
  return direction === 'asc' ? (
    <ArrowUp className="h-3.5 w-3.5 text-plum stroke-[1.75]" aria-hidden="true" />
  ) : (
    <ArrowDown className="h-3.5 w-3.5 text-plum stroke-[1.75]" aria-hidden="true" />
  );
}

export function OfferingTable({
  offerings,
  preferences,
  compareIds,
  onTogglePreferOffering,
  onInspect,
  onToggleCompare,
}: OfferingTableProps) {
  const [sortField, setSortField] = useState<SortField>('default');
  const [sortDirection, setSortDirection] = useState<SortDirection>('asc');

  const handleSort = (field: SortField) => {
    if (sortField === field) {
      setSortDirection((prev) => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortField(field);
      setSortDirection(
        field === 'expectedReturn' || field === 'y1' || field === 'y3' || field === 'si'
          ? 'desc'
          : 'asc'
      );
    }
  };

  const sortedOfferings = useMemo(() => {
    if (sortField === 'default') return offerings;
    const mult = sortDirection === 'asc' ? 1 : -1;

    return [...offerings].sort((a, b) => {
      switch (sortField) {
        case 'name':
          return mult * a.name.localeCompare(b.name);
        case 'tier': {
          const diff = a.tier - b.tier;
          return mult * (diff !== 0 ? diff : RISK_RANK[a.riskLevel] - RISK_RANK[b.riskLevel]);
        }
        case 'minTicket':
          return mult * (getEffectiveInrTicket(a) - getEffectiveInrTicket(b));
        case 'expectedReturn': {
          const aMid = (a.expectedReturnMin + (a.expectedReturnMax ?? a.expectedReturnMin)) / 2;
          const bMid = (b.expectedReturnMin + (b.expectedReturnMax ?? b.expectedReturnMin)) / 2;
          return mult * (aMid - bMid);
        }
        case 'y1': {
          const av = a.historicalReturns.y1 ?? -Infinity;
          const bv = b.historicalReturns.y1 ?? -Infinity;
          return mult * (av - bv);
        }
        case 'y3': {
          const av = a.historicalReturns.y3 ?? -Infinity;
          const bv = b.historicalReturns.y3 ?? -Infinity;
          return mult * (av - bv);
        }
        case 'si': {
          const av = a.historicalReturns.si ?? -Infinity;
          const bv = b.historicalReturns.si ?? -Infinity;
          return mult * (av - bv);
        }
        case 'lockin':
          return mult * (a.lockinMonths - b.lockinMonths);
        default:
          return 0;
      }
    });
  }, [offerings, sortField, sortDirection]);

  const compareDisabled = compareIds.length >= 4;

  const renderSortButton = (label: string, field: SortField, alignRight = false) => (
    <button
      type="button"
      onClick={() => handleSort(field)}
      className={clsx(
        'inline-flex items-center gap-1 text-[11px] font-semibold uppercase tracking-wider text-ink-muted transition hover:text-royal',
        alignRight && 'ml-auto justify-end',
        sortField === field && 'text-plum'
      )}
    >
      <span>{label}</span>
      <SortIcon field={field} activeField={sortField} direction={sortDirection} />
    </button>
  );

  return (
    <div className="comparison-table-shell overflow-x-auto" data-testid="marketplace-offering-table">
      <table
        className="w-full min-w-[1040px] border-collapse text-left text-xs"
        aria-label="Marketplace offerings comparison table"
      >
        <thead>
          <tr>
            <th className="px-4 py-4">
              {renderSortButton('Offering & Partner', 'name')}
            </th>
            <th className="px-3 py-4">
              {renderSortButton("Money's Job & Risk", 'tier')}
            </th>
            <th className="px-3 py-4 text-right">
              {renderSortButton('Min Ticket', 'minTicket', true)}
            </th>
            <th className="px-3 py-4 text-right">
              {renderSortButton('Design Aim', 'expectedReturn', true)}
            </th>
            <th className="px-3 py-4 text-right">
              {renderSortButton('1Y', 'y1', true)}
            </th>
            <th className="px-3 py-4 text-right">
              {renderSortButton('3Y', 'y3', true)}
            </th>
            <th className="px-3 py-4 text-right">
              {renderSortButton('SI', 'si', true)}
            </th>
            <th className="px-3 py-4">
              {renderSortButton('Lock-In & Liquidity', 'lockin')}
            </th>
            <th className="px-3 py-4 text-[11px] font-semibold uppercase tracking-wider text-ink-muted">
              As Of
            </th>
            <th className="px-4 py-4 text-right text-[11px] font-semibold uppercase tracking-wider text-ink-muted">
              Actions
            </th>
          </tr>
        </thead>

        <tbody>
          {sortedOfferings.map((o) => {
            const isPreferred = preferences.preferredOfferingIds.includes(o.id);
            const isCompared = compareIds.includes(o.id);
            const friendlyLabel = INSTRUMENT_FRIENDLY_META[o.instrumentType]?.label ?? o.instrumentType;

            return (
              <tr
                key={o.id}
                data-testid={`offering-row-${o.id}`}
                className={clsx(
                  'transition-colors hover:bg-soft/75',
                  isCompared && 'bg-[rgba(123,95,168,0.06)]'
                )}
              >
                {/* Offering & Partner */}
                <td className="max-w-[290px] px-4 py-3.5 align-top">
                  <button
                    type="button"
                    onClick={() => onInspect(o)}
                    className="text-left font-heading text-sm font-extrabold leading-snug text-ink hover:text-plum hover:underline"
                  >
                    {o.name}
                  </button>
                  <p className="mt-0.5 text-[11px] font-medium text-plum">
                    {o.partner} · <span className="text-ink-muted">{friendlyLabel}</span>
                  </p>
                  <div className="mt-1.5 flex flex-wrap gap-1">
                    {o.isMldPreferred ? <RationaleBadgePill badge="PREFERRED_MLD" /> : null}
                    {o.isSocialImpact ? <RationaleBadgePill badge="SOCIAL_IMPACT_PRIORITY" /> : null}
                    {o.mfDistributionChannel ? (
                      <Badge tone="neutral">
                        {o.mfDistributionChannel === 'BOTH'
                          ? 'Centricity & NJ'
                          : o.mfDistributionChannel}
                      </Badge>
                    ) : null}
                  </div>
                </td>

                {/* Tier & Risk */}
                <td className="px-3 py-3.5 align-top whitespace-nowrap">
                  <div className="flex flex-col items-start gap-1.5">
                    <TierBadge tier={o.tier} />
                    <RiskBadge risk={o.riskLevel} />
                  </div>
                </td>

                {/* Min Ticket */}
                <td className="px-3 py-3.5 text-right align-top whitespace-nowrap">
                  <span className="text-sm font-bold text-ink">
                    <TabularInr amount={o.minTicket} currency={o.currency} />
                  </span>
                  {o.latestNav !== undefined ? (
                    <p className="mt-0.5 font-mono text-[11px] tabular-nums text-ink-muted">
                      NAV ₹{o.latestNav.toFixed(2)}
                      {o.navChange1dPct !== undefined ? (
                        <span
                          className={
                            o.navChange1dPct >= 0
                              ? ' ml-1 text-positive-bold'
                              : ' ml-1 text-negative'
                          }
                        >
                          ({o.navChange1dPct >= 0 ? '+' : ''}
                          {o.navChange1dPct.toFixed(2)}%)
                        </span>
                      ) : null}
                    </p>
                  ) : null}
                  {o.underlyingLabel && o.underlyingDrawdownPct !== undefined ? (
                    <p
                      className={`mt-0.5 font-mono text-[11px] tabular-nums ${
                        o.isDipOpportunity ? 'font-semibold text-plum' : 'text-ink-muted'
                      }`}
                    >
                      {o.underlyingLabel}{' '}
                      {o.underlyingDrawdownPct <= -3
                        ? `${o.underlyingDrawdownPct.toFixed(1)}% Dip`
                        : `${o.underlyingDrawdownPct.toFixed(1)}%`}
                    </p>
                  ) : null}
                </td>

                {/* Design Aim */}
                <td className="px-3 py-3.5 text-right align-top whitespace-nowrap font-mono text-xs font-semibold tabular-nums text-positive-bold">
                  {formatReturnRange(o.expectedReturnMin, o.expectedReturnMax)}
                </td>

                {/* 1Y / 3Y / SI */}
                <td className="px-3 py-3.5 text-right align-top whitespace-nowrap">
                  <SignedReturn value={o.historicalReturns.y1} isDecimal={false} />
                </td>
                <td className="px-3 py-3.5 text-right align-top whitespace-nowrap">
                  <SignedReturn value={o.historicalReturns.y3} isDecimal={false} />
                </td>
                <td className="px-3 py-3.5 text-right align-top whitespace-nowrap">
                  <SignedReturn value={o.historicalReturns.si} isDecimal={false} />
                </td>

                {/* Lock-In & Liquidity */}
                <td className="max-w-[200px] px-3 py-3.5 align-top">
                  <p className="font-mono text-xs font-semibold tabular-nums text-ink">
                    {formatLockin(o.lockinMonths)}
                  </p>
                  <p className="mt-0.5 line-clamp-2 text-[11px] leading-relaxed text-ink-muted">
                    {o.liquidityNote}
                  </p>
                </td>

                {/* As Of */}
                <td className="px-3 py-3.5 align-top whitespace-nowrap font-mono text-[11px] tabular-nums text-ink-muted">
                  {o.asOfDate}
                </td>

                {/* Actions */}
                <td className="px-4 py-3.5 text-right align-top whitespace-nowrap">
                  <div className="inline-flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => onTogglePreferOffering(o.id)}
                      aria-pressed={isPreferred}
                      aria-label={
                        isPreferred
                          ? `Remove ${o.name} from saved preferences`
                          : `Save ${o.name} to preferences`
                      }
                      title={isPreferred ? 'Saved in My Preferences' : 'Save to My Preferences'}
                      className={clsx(
                        'inline-flex items-center gap-1 rounded-full border px-2.5 py-1.5 text-[11px] font-medium transition',
                        isPreferred
                          ? 'border-plum bg-plum text-white'
                          : 'border-hairline-md bg-white text-ink-body hover:border-plum'
                      )}
                    >
                      <Star
                        className={clsx('h-3 w-3 stroke-[1.5]', isPreferred && 'fill-current')}
                      />
                      <span>{isPreferred ? 'Saved' : 'Save'}</span>
                    </button>

                    <button
                      type="button"
                      disabled={!isCompared && compareDisabled}
                      onClick={() => onToggleCompare(o.id)}
                      aria-pressed={isCompared}
                      title={
                        !isCompared && compareDisabled
                          ? 'Compare up to 4 offerings side-by-side'
                          : 'Add or remove from Comparison Tray'
                      }
                      className={clsx(
                        'inline-flex items-center gap-1 rounded-full border px-2.5 py-1.5 text-[11px] font-medium transition disabled:opacity-45',
                        isCompared
                          ? 'border-plum bg-mist text-royal'
                          : 'border-hairline-md bg-white text-ink-body hover:border-plum'
                      )}
                    >
                      {isCompared ? (
                        <Check className="h-3 w-3 text-plum stroke-[1.75]" />
                      ) : (
                        <GitCompareArrows className="h-3 w-3 stroke-[1.5]" />
                      )}
                      <span>{isCompared ? 'Added' : 'Compare'}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => onInspect(o)}
                      aria-label={`Inspect details for ${o.name}`}
                      title="Inspect full details"
                      className="inline-flex items-center rounded-full border border-hairline-md bg-white p-1.5 text-ink-muted transition hover:border-plum hover:text-royal"
                    >
                      <Eye className="h-3.5 w-3.5 stroke-[1.5]" />
                    </button>
                  </div>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
