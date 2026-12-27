'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import {
  Download,
  Edit3,
  Globe,
  Lock,
  Printer,
  Share2,
  Users,
} from 'lucide-react';
import {
  MANDATORY_RISK_DISCLAIMER,
  Offering,
  ReportShareConfig,
  Representative,
  ShareAccessMode,
  TIER_META,
  ZeroInvestPlan,
} from '@/contracts/domain';
import {
  Badge,
  DataCard,
  formatReturnRange,
  PillButton,
  RationaleBadgePill,
  RoyalHero,
  SignedReturn,
  TabularInr,
  TierBadge,
} from '@/components/ui';
import { SharePermissionsModal } from './SharePermissionsModal';
import { AdvisorConnectCard } from './AdvisorConnectCard';

export interface ReportViewProps {
  plan: ZeroInvestPlan;
  share: ReportShareConfig;
  offerings: Offering[];
  representatives: Representative[];
  defaultCalIdUrl: string;
  pdfUrl: string;
  ownerEmail?: string;
  isOwner: boolean;
  onUpdateShare?: (accessMode: ShareAccessMode, allowedEmails: string[]) => Promise<void>;
}

export function ReportView({
  plan,
  share,
  offerings,
  representatives,
  defaultCalIdUrl,
  pdfUrl,
  ownerEmail,
  isOwner,
  onUpdateShare,
}: ReportViewProps) {
  const [shareOpen, setShareOpen] = useState(false);
  const [pdfStatus, setPdfStatus] = useState<'idle' | 'loading' | 'error'>('idle');

  const offeringMap = new Map(offerings.map((o) => [o.id, o]));

  const handleExportPdf = async () => {
    setPdfStatus('loading');
    try {
      const res = await fetch(pdfUrl, { credentials: 'include' });
      if (!res.ok) throw new Error('PDF download failed');
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'ZeroInvest-Passive-Investment-Plan.pdf';
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      setPdfStatus('idle');
    } catch {
      setPdfStatus('error');
    }
  };

  const handleGrantAdvisorAccess = async (email: string) => {
    if (!onUpdateShare) return;
    const nextEmails = Array.from(new Set([...share.allowedEmails, email.toLowerCase()]));
    const nextMode: ShareAccessMode =
      share.accessMode === 'PUBLIC' ? 'PUBLIC' : 'RESTRICTED';
    await onUpdateShare(nextMode, nextEmails);
  };

  const accessBadge =
    share.accessMode === 'PUBLIC'
      ? { label: 'Public Link', Icon: Globe, tone: 'warning' as const }
      : share.accessMode === 'RESTRICTED'
      ? {
          label: `Restricted (${share.allowedEmails.length} invited)`,
          Icon: Users,
          tone: 'plum' as const,
        }
      : { label: 'Private (Only me)', Icon: Lock, tone: 'positive' as const };

  return (
    <div className="mx-auto max-w-page px-4 pt-6 pb-16 sm:px-8 space-y-8">
      <RoyalHero
        eyebrow="ZEROINVEST PASSIVE INVESTMENT PLAN"
        title="Your Personalised Wealth Roadmap."
        subtitle={
          <p>
            {ownerEmail ? `Prepared for ${ownerEmail} · ` : ''}
            Last updated{' '}
            <span className="font-mono text-cream">
              {new Date(plan.updatedAt).toLocaleString('en-IN', {
                day: 'numeric',
                month: 'short',
                year: 'numeric',
                hour: 'numeric',
                minute: '2-digit',
              })}
            </span>{' '}
            · Secure your foundation first, then move upwards with minimal intervention.
          </p>
        }
        className="py-10 md:py-12"
        actions={
          <div className="flex flex-wrap items-center gap-3 print:hidden">
            <PillButton
              variant="hero"
              size="md"
              disabled={pdfStatus === 'loading'}
              leftIcon={<Download className="h-4 w-4 stroke-[1.5]" />}
              onClick={() => void handleExportPdf()}
            >
              {pdfStatus === 'loading' ? 'Preparing your PDF...' : 'Export PDF'}
            </PillButton>

            {isOwner && onUpdateShare ? (
              <PillButton
                variant="outline"
                size="md"
                className="border-violet/40 bg-royal-slate/50 text-cream hover:bg-royal-slate hover:text-cream"
                leftIcon={<Share2 className="h-4 w-4 stroke-[1.5]" />}
                onClick={() => setShareOpen(true)}
              >
                Share Report
              </PillButton>
            ) : null}

            {isOwner ? (
              <Link
                href="/planner"
                className="inline-flex items-center gap-2 rounded-full border border-cream/25 bg-white/10 px-5 py-2.5 text-sm font-medium text-cream hover:bg-white/20"
              >
                <Edit3 className="h-4 w-4 stroke-[1.5]" />
                <span>Edit Plan</span>
              </Link>
            ) : null}

            <Badge
              tone={accessBadge.tone}
              icon={<accessBadge.Icon className="h-3.5 w-3.5 stroke-[1.5]" />}
            >
              {accessBadge.label}
            </Badge>
          </div>
        }
      >
        {/* Snapshot KPIs */}
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
          <div className="rounded-2xl border border-hairline-dark bg-royal-slate/50 p-4">
            <p className="text-[11px] uppercase tracking-wider text-violet">Investable Capital</p>
            <p className="mt-1 text-xl font-bold text-cream">
              <TabularInr amount={plan.profile.investableCapitalInr} />
            </p>
          </div>
          <div className="rounded-2xl border border-hairline-dark bg-royal-slate/50 p-4">
            <p className="text-[11px] uppercase tracking-wider text-violet">Monthly Surplus</p>
            <p className="mt-1 text-xl font-bold text-cream">
              <TabularInr amount={plan.profile.monthlyInvestableInr} />
            </p>
          </div>
          <div className="rounded-2xl border border-hairline-dark bg-royal-slate/50 p-4">
            <p className="text-[11px] uppercase tracking-wider text-violet">Basic Needs Reserve</p>
            <p className="mt-1 text-xl font-bold text-cream">
              <TabularInr amount={plan.basicNeedsReserveInr} />
            </p>
          </div>
          <div className="rounded-2xl border border-hairline-dark bg-royal-slate/50 p-4">
            <p className="text-[11px] uppercase tracking-wider text-violet">Inflation Assumption</p>
            <p className="mt-1 text-xl font-bold text-cream">
              <SignedReturn value={plan.inflationRate} />
            </p>
          </div>
        </div>
      </RoyalHero>

      {pdfStatus === 'error' ? (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-warning/30 bg-warning/10 px-5 py-3.5 text-sm text-warning print:hidden">
          <span>Could not download the PDF right now. You can retry or use your browser’s print-friendly view.</span>
          <div className="flex gap-2">
            <PillButton variant="outline" size="sm" onClick={() => void handleExportPdf()}>
              Retry PDF
            </PillButton>
            <PillButton
              variant="secondary"
              size="sm"
              leftIcon={<Printer className="h-3.5 w-3.5 stroke-[1.5]" />}
              onClick={() => window.print()}
            >
              Print View
            </PillButton>
          </div>
        </div>
      ) : null}

      {plan.profile.isAccredited || plan.profile.isNri ? (
        <DataCard variant="elevated" data-testid="investor-eligibility-notice">
          <p className="text-xs font-semibold uppercase tracking-eyebrow text-plum">
            ELIGIBILITY DETECTED
          </p>
          <h2 className="mt-1 font-heading text-xl font-extrabold text-royal">
            Specialised Investor Routes Unlocked
          </h2>
          <div className="mt-3 space-y-2 text-sm text-ink-body">
            {plan.profile.isAccredited ? (
              <p>
                <strong className="text-ink-dark">SEBI Accredited Investor Eligibility:</strong>{' '}
                Based on your declared income/liquid assets, ZeroInvest automatically enabled{' '}
                <strong className="text-ink-dark">SEBI Accredited Investor</strong> status,
                unlocking lower <strong className="text-ink-dark">₹1 L minimum entry</strong> for
                Specialised Investment Funds (SIFs) in your plan (subject to standard SEBI
                accreditation KYC at onboarding).
              </p>
            ) : null}
            {plan.profile.isNri ? (
              <p>
                <strong className="text-ink-dark">NRI / Global Indian Route:</strong> Based on
                your residency status, <strong className="text-ink-dark">GIFT City and USD-denominated sleeves</strong>{' '}
                are unlocked alongside domestic INR allocations (subject to FEMA/NRE/NRO documentation).
                Market-Linked Debentures (MLDs) are automatically excluded because they are
                unavailable to NRIs irrespective of NRE or NRO status.
              </p>
            ) : null}
          </div>
        </DataCard>
      ) : null}

      {/* Instrument & Ticket-Size Plain-English Guide */}
      <DataCard variant="soft" data-testid="report-instrument-guide">
        <p className="text-xs font-semibold uppercase tracking-eyebrow text-plum">
          INSTRUMENT & TICKET-SIZE GUIDE
        </p>
        <h2 className="mt-1 font-heading text-lg font-extrabold text-royal">
          How each instrument type fits your ticket size
        </h2>
        <div className="mt-3 grid gap-3 text-xs leading-relaxed text-ink-body sm:grid-cols-2">
          <p>
            <strong className="text-ink-dark">Under ₹1 Lakh (Mutual Funds &amp; ETFs):</strong>{' '}
            Daily liquidity with low minimums (₹1,000–₹5,000) for emergency reserves, steady debt, or index exposure.
          </p>
          <p>
            <strong className="text-ink-dark">₹1 Lakh – ₹25 Lakh (PP-MLDs &amp; Social Impact):</strong>{' '}
            Structured Principal-Protected MLDs (for Resident Indians) and Northern Arc Social Impact fixed-income sleeves.
          </p>
          <p>
            <strong className="text-ink-dark">₹10 Lakh+ (SIFs · ₹1 L if Accredited):</strong>{' '}
            Specialised Investment Funds combining hedged long-short downside smoothing with 12.5% LTCG tax efficiency.
          </p>
          <p>
            <strong className="text-ink-dark">₹50 Lakh – ₹1 Crore+ (PMS &amp; AIFs):</strong>{' '}
            Institutional private credit, real assets, and concentrated equity mandates for long-term wealth compounding.
          </p>
        </div>
      </DataCard>

      {/* Section 1: Life Goals Breakdown */}
      <DataCard variant="elevated">
        <p className="text-xs font-semibold uppercase tracking-eyebrow text-plum">
          01 · OBJECTIVES & INFLATION MATH
        </p>
        <h2 className="mt-1 font-heading text-2xl font-extrabold text-royal">
          What this plan is built to fund
        </h2>
        <div className="comparison-table-shell mt-5 overflow-x-auto">
          <table className="w-full min-w-[640px] text-left text-xs">
            <thead>
              <tr className="text-[11px] uppercase tracking-wider text-ink-muted">
                <th className="px-4 py-3">Goal</th>
                <th className="px-4 py-3">Cost Today</th>
                <th className="px-4 py-3">Future Need</th>
                <th className="px-4 py-3">Years</th>
                <th className="px-4 py-3">Assigned Tier</th>
              </tr>
            </thead>
            <tbody>
              {(plan.goalBreakdowns ?? []).map((gb) => (
                <tr key={gb.goalId}>
                  <td className="px-4 py-3 font-semibold text-ink">{gb.title}</td>
                  <td className="px-4 py-3">
                    <TabularInr amount={gb.costTodayInr} />
                  </td>
                  <td className="px-4 py-3 font-bold text-royal">
                    <TabularInr amount={gb.futureNeedInr} />
                  </td>
                  <td className="px-4 py-3 font-mono tabular-nums">{gb.yearsLeft} yrs</td>
                  <td className="px-4 py-3">
                    <TierBadge tier={gb.assignedTier} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </DataCard>

      {/* Section 2: Three-Tier Allocation & Underlying Instruments */}
      <div className="space-y-4">
        <p className="text-xs font-semibold uppercase tracking-eyebrow text-plum">
          02 · THREE-TIER ALLOCATION & SELECTED INSTRUMENTS
        </p>
        {plan.tiers.map((tier) => (
          <DataCard key={tier.tier} variant="elevated">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-hairline pb-4">
              <div>
                <span className="inline-flex items-center rounded-full border border-plum/25 bg-plum/10 px-3 py-1 font-mono text-xs font-bold uppercase tracking-wider text-plum">
                  Tier {tier.tier}
                </span>
                <h3 className="mt-2 font-heading text-xl font-extrabold text-royal">
                  {tier.label} · {TIER_META[tier.tier].tagline}
                </h3>
              </div>
              <div className="text-right">
                <p className="text-2xl font-extrabold text-ink">
                  <TabularInr amount={tier.allocatedInr} />
                </p>
                <p className="font-mono text-xs font-semibold tabular-nums text-positive-bold">
                  {formatReturnRange(tier.expectedReturnMin, tier.expectedReturnMax)}
                </p>
              </div>
            </div>

            {tier.instruments.length === 0 ? (
              <p className="mt-4 text-sm text-ink-muted">
                No funds assigned to this tier under your current foundation settings.
              </p>
            ) : (
              <div className="mt-4 grid gap-3 md:grid-cols-2">
                {tier.instruments.map((inst) => {
                  const off = offeringMap.get(inst.offeringId);
                  return (
                    <div
                      key={inst.offeringId}
                      className="rounded-2xl border border-hairline bg-soft p-4"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <p className="font-heading text-sm font-extrabold text-ink">
                            {off?.name ?? inst.offeringId}
                          </p>
                          <p className="text-xs text-plum">{off?.partner ?? 'ZeroInvest Partner'}</p>
                        </div>
                        <TabularInr amount={inst.allocatedInr} className="text-sm font-bold text-royal" />
                      </div>
                      <div className="mt-2 flex flex-wrap gap-1.5">
                        {inst.badges.map((b) => (
                          <RationaleBadgePill key={b} badge={b} />
                        ))}
                      </div>
                      <p className="mt-2 text-xs leading-relaxed text-ink-body">{inst.rationale}</p>
                    </div>
                  );
                })}
              </div>
            )}
          </DataCard>
        ))}
      </div>

      {/* Section 3: Projected Roadmap */}
      <DataCard variant="elevated">
        <p className="text-xs font-semibold uppercase tracking-eyebrow text-plum">
          03 · YOUR YEAR-BY-YEAR MONEY ROADMAP
        </p>
        <h2 className="mt-1 font-heading text-2xl font-extrabold text-royal">
          What happens each year — and what to do
        </h2>
        <p className="mt-1 text-sm text-ink-body">
          Think of this as your simple yearly checklist. Each card separates the specific amount for that one event from all your money combined in that year.
        </p>
        <div className="mt-5 space-y-3.5">
          {plan.roadmapEvents.map((ev, idx) => (
            <div
              key={`${ev.year}-${idx}`}
              className="flex flex-col gap-3 rounded-2xl border border-hairline bg-soft p-4 sm:flex-row sm:items-start"
            >
              <div className="flex shrink-0 items-center gap-2 sm:w-24 sm:flex-col sm:items-start">
                <span className="rounded-full bg-royal px-3 py-0.5 font-mono text-xs font-bold text-cream">
                  {ev.year}
                </span>
                <Badge tone={ev.type === 'GOAL_FUNDED' || ev.type === 'RECOVER_SEED' ? 'positive' : 'plum'}>
                  {ev.type === 'REVIEW'
                    ? 'Once-a-Year Check'
                    : ev.type === 'MATURITY'
                      ? 'Money Comes Due'
                      : ev.type === 'HARVEST_SURPLUS'
                        ? 'Move Extra Profits'
                        : ev.type === 'RECOVER_SEED'
                          ? 'Take Back Starting Cash'
                          : 'Goal Ready'}
                </Badge>
              </div>
              <div className="flex-1">
                <p className="font-heading text-sm font-extrabold text-ink">{ev.title}</p>
                <p className="mt-1 text-xs leading-relaxed text-ink-body">{ev.summary}</p>
                {ev.actionNote ? (
                  <p className="mt-2 rounded-xl border border-hairline bg-white px-3 py-1.5 text-xs text-ink-body">
                    <strong className="text-royal">What to do:</strong> {ev.actionNote}
                  </p>
                ) : null}
                <div className="mt-2.5 flex flex-wrap gap-3 text-xs">
                  {ev.estimatedValueInr !== undefined ? (
                    <span className="rounded-lg border border-hairline bg-white px-2.5 py-1 font-mono font-semibold text-royal">
                      {ev.valueLabel ?? 'Milestone Amount'}: <TabularInr amount={ev.estimatedValueInr} />
                    </span>
                  ) : null}
                  {ev.projectedPortfolioValueInr !== undefined ? (
                    <span className="rounded-lg border border-positive/25 bg-positive/5 px-2.5 py-1 font-mono font-semibold text-positive-bold">
                      {ev.type === 'GOAL_FUNDED'
                        ? `Left Across All 3 Tiers After Goal (${ev.year}): `
                        : `Total Money Projected (${ev.year}): `}
                      <TabularInr amount={ev.projectedPortfolioValueInr} />
                    </span>
                  ) : null}
                </div>
              </div>
            </div>
          ))}
        </div>
      </DataCard>

      {/* Section 4: Cal.id Representative Handoff */}
      <AdvisorConnectCard
        representatives={representatives}
        defaultCalIdUrl={defaultCalIdUrl}
        grantedEmails={share.allowedEmails}
        isOwner={isOwner}
        onGrantAdvisorAccess={onUpdateShare ? handleGrantAdvisorAccess : undefined}
      />

      <p className="text-xs text-ink-muted">{MANDATORY_RISK_DISCLAIMER}</p>

      {isOwner && onUpdateShare ? (
        <SharePermissionsModal
          open={shareOpen}
          share={share}
          onClose={() => setShareOpen(false)}
          onSaveShare={onUpdateShare}
        />
      ) : null}
    </div>
  );
}
