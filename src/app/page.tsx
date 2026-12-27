'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import {
  ArrowRight,
  CheckCircle2,
  Compass,
  HeartHandshake,
  Lock,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  TrendingDown,
  TrendingUp,
} from 'lucide-react';
import { TIER_META, TierId } from '@/contracts/domain';
import {
  Badge,
  DataCard,
  DisclaimerFooter,
  Header,
  RoyalHero,
  SignedReturn,
  TabularInr,
  TierBadge,
  formatReturnRange,
} from '@/components/ui';

interface TierShowcaseDetail {
  tier: TierId;
  summary: string;
  entryLabel: string;
  picks: Array<{
    name: string;
    note: string;
  }>;
}

const TIER_SHOWCASE: Record<TierId, TierShowcaseDetail> = {
  1: {
    tier: 1,
    summary: 'Guards household basics and near-term dates with principal-first floors.',
    entryLabel: '₹5,000 → ₹1 Cr+',
    picks: [
      {
        name: 'Principal-Protected MLDs (Abans & Neo)',
        note: 'Built-in maturity floor + market upside from ₹1 L.',
      },
      {
        name: 'Northern Arc Social Impact Debt',
        note: 'Inclusive credit prioritized on comparable yields.',
      },
      {
        name: 'SIFs & Liquid/Arbitrage MFs',
        note: 'Start from ₹5,000; 12.5% LTCG tax edge on SIFs/Arbitrage.',
      },
    ],
  },
  2: {
    tier: 2,
    summary: 'Outpaces 6%–8% inflation steadily without daily stock market noise.',
    entryLabel: '₹5,000 → ₹1 Cr+',
    picks: [
      {
        name: '150% Nifty Booster PP-MLDs',
        note: '1.5x Nifty rally upside with a 100% principal floor.',
      },
      {
        name: 'Real Assets & Performing Credit',
        note: 'Highways, REITs/InvITs & Northern Arc credit yields.',
      },
      {
        name: 'Balanced Advantage & Gold MFs/ETFs',
        note: 'Crisis seatbelts and hybrid compounding from ₹5,000.',
      },
    ],
  },
  3: {
    tier: 3,
    summary: 'Compounds true surplus with automatic seed-recovery checkpoints.',
    entryLabel: '₹1,000 → ₹1 Cr+',
    picks: [
      {
        name: 'Equity PMS & Cat III AIFs',
        note: 'Motilal Oswal, Alchemy, ITUS, Aionios & NJ factor books.',
      },
      {
        name: 'Flexi, Mid & Small-Cap MFs',
        note: 'Curated Centricity & NJ funds starting at ₹1,000.',
      },
      {
        name: 'GIFT City IFSC & Global USD',
        note: 'Clean USD routes for NRIs and global families.',
      },
    ],
  },
};

export default function HomePage() {
  const [activeTier, setActiveTier] = useState<TierId>(1);
  const activeDetail = TIER_SHOWCASE[activeTier];
  const activeMeta = TIER_META[activeTier];

  return (
    <div className="min-h-screen flex flex-col bg-canvas">
      <Header overHero />

      <main className="flex-1">
        {/* 1. ROYAL HERO (#2D1B4E) — What it is, what you get, where to act */}
        <div className="mx-auto max-w-page px-4 pt-6 sm:px-8">
          <RoyalHero
            eyebrow="CALM WEALTH · ZERO COMPROMISE"
            title="Beat markets passively. Treat your funds like an FD."
            subtitle={
              <p>
                <strong className="font-medium text-cream">
                  Secure your foundation first, then move upwards.
                </strong>{' '}
                Get your financial needs sorted with minimal effort — from{' '}
                <span className="font-mono tabular-nums text-cream">₹5,000</span> Mutual Funds to{' '}
                <span className="font-mono tabular-nums text-cream">₹10 Cr+</span> MLDs, Social Impact credit, and PMS/AIFs.
              </p>
            }
            actions={
              <>
                <Link
                  href="/planner"
                  className="inline-flex items-center justify-center gap-2.5 rounded-full bg-plum px-7 py-3.5 text-base font-medium text-cream shadow-zen-dark transition hover:bg-plum-hover-dark focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet"
                >
                  <Sparkles className="h-4 w-4 stroke-[1.5]" />
                  <span>Start My ZeroInvest Plan</span>
                  <ArrowRight className="h-4 w-4 stroke-[1.5]" />
                </Link>
                <Link
                  href="/marketplace"
                  className="inline-flex items-center justify-center gap-2.5 rounded-full border border-violet/40 bg-royal-slate/50 px-7 py-3.5 text-base font-medium text-cream transition hover:bg-royal-slate focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet"
                >
                  <Compass className="h-4 w-4 stroke-[1.5]" />
                  <span>Explore Marketplace</span>
                </Link>
              </>
            }
            aside={
              <div className="rounded-callout border border-hairline-dark bg-royal-slate/55 p-6 shadow-zen-dark backdrop-blur-sm">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium uppercase tracking-eyebrow text-violet">
                    THREE-TIER LADDER
                  </span>
                  <Badge tone="dark">Keep seed · Sow extra</Badge>
                </div>

                <div className="mt-4 space-y-3">
                  {([1, 2, 3] as const).map((t) => {
                    const meta = TIER_META[t];
                    return (
                      <div
                        key={t}
                        className="flex items-center justify-between rounded-2xl border border-hairline-dark bg-royal/65 px-4 py-3"
                      >
                        <div>
                          <p className="font-heading text-sm font-extrabold text-cream">
                            {meta.name}
                          </p>
                          <p className="text-xs text-cream/70">{meta.tagline}</p>
                        </div>
                        <p className="font-mono text-sm font-medium tabular-nums text-positive-dark">
                          {formatReturnRange(meta.targetMin, meta.targetMax)}
                        </p>
                      </div>
                    );
                  })}
                </div>
              </div>
            }
          />
        </div>

        {/* 2. WHY ZEROINVEST — Concise 3-card contrast */}
        <section className="mx-auto mt-14 max-w-page px-4 sm:px-8" aria-labelledby="why-heading">
          <div className="max-w-2xl">
            <p className="text-xs font-semibold uppercase tracking-eyebrow text-plum">
              WHY ZEROINVEST
            </p>
            <h2
              id="why-heading"
              className="mt-2 font-heading text-3xl font-extrabold tracking-heading text-ink sm:text-4xl"
            >
              Skip sleepy FDs and stock market panic.
            </h2>
          </div>

          <div className="mt-6 grid gap-5 lg:grid-cols-3">
            <DataCard variant="soft" padding="sm">
              <Badge tone="warning" icon={<TrendingDown className="h-3.5 w-3.5 stroke-[1.5]" />}>
                Bank FD · ~<SignedReturn value={0.045} /> post-tax
              </Badge>
              <h3 className="mt-3 font-heading text-lg font-extrabold text-ink">
                Quietly shrinks behind inflation
              </h3>
              <p className="mt-1.5 text-sm text-ink-body">
                Balance looks safe on paper, while 6%–8% rising costs erode what it buys.
              </p>
            </DataCard>

            <DataCard variant="soft" padding="sm">
              <Badge tone="negative" icon={<ShieldAlert className="h-3.5 w-3.5 stroke-[1.5]" />}>
                Naked Equity · −20% to −30% dips
              </Badge>
              <h3 className="mt-3 font-heading text-lg font-extrabold text-ink">
                Crashes hit right before milestones
              </h3>
              <p className="mt-1.5 text-sm text-ink-body">
                A <TabularInr amount={2500000} /> college fund drops to{' '}
                <TabularInr amount={1750000} className="font-semibold text-negative" /> when timing turns sour.
              </p>
            </DataCard>

            <DataCard variant="highlight" padding="sm">
              <Badge tone="positive" icon={<ShieldCheck className="h-3.5 w-3.5 stroke-[1.5]" />}>
                ZeroInvest · Keep seed, sow extra
              </Badge>
              <h3 className="mt-3 font-heading text-lg font-extrabold text-royal">
                FD-like calm, smarter compounding
              </h3>
              <p className="mt-1.5 text-sm text-ink-body">
                Protect basic needs in Tier 1 first. Let vetted partners grow your surplus.
              </p>
            </DataCard>
          </div>
        </section>

        {/* 3. INTERACTIVE 3-TIER ENGINE + PRIORITY HIGHLIGHTS */}
        <section className="mx-auto mt-14 max-w-page px-4 sm:px-8" aria-labelledby="tiers-heading">
          <div className="flex flex-col justify-between gap-4 md:flex-row md:items-end">
            <div>
              <p className="text-xs font-semibold uppercase tracking-eyebrow text-plum">
                THREE LANES · ONE UNIFIED ENGINE
              </p>
              <h2
                id="tiers-heading"
                className="mt-2 font-heading text-3xl font-extrabold tracking-heading text-ink sm:text-4xl"
              >
                Click any tier to see how it works.
              </h2>
            </div>
            <div className="flex flex-wrap gap-2">
              <Badge tone="plum" icon={<Lock className="h-3.5 w-3.5 stroke-[1.5]" />}>
                PP-MLDs Preferred (₹1 L+)
              </Badge>
              <Badge tone="positive" icon={<HeartHandshake className="h-3.5 w-3.5 stroke-[1.5]" />}>
                Northern Arc Social Impact Priority
              </Badge>
            </div>
          </div>

          <div className="mt-6 grid gap-5 md:grid-cols-3">
            {([1, 2, 3] as const).map((t) => {
              const meta = TIER_META[t];
              const detail = TIER_SHOWCASE[t];
              const isSelected = activeTier === t;
              return (
                <button
                  key={t}
                  type="button"
                  onClick={() => setActiveTier(t)}
                  className="text-left focus:outline-none"
                >
                  <DataCard
                    variant={isSelected ? 'highlight' : 'elevated'}
                    padding="sm"
                    className="h-full"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <TierBadge tier={t} />
                      <span className="font-mono text-sm font-semibold tabular-nums text-positive-bold">
                        {formatReturnRange(meta.targetMin, meta.targetMax)}
                      </span>
                    </div>
                    <h3 className="mt-3 font-heading text-xl font-extrabold text-royal">
                      {meta.name}
                    </h3>
                    <p className="mt-1 text-sm text-ink-body">{detail.summary}</p>
                    <p className="mt-3 font-mono text-xs text-ink-muted">{detail.entryLabel}</p>
                  </DataCard>
                </button>
              );
            })}
          </div>

          {/* Selected Tier Snapshot */}
          <DataCard variant="soft" padding="md" className="mt-5">
            <div className="flex flex-wrap items-center justify-between gap-3 pb-4">
              <div className="flex items-center gap-2.5">
                <TierBadge tier={activeTier} />
                <span className="font-heading text-lg font-extrabold text-royal">
                  {activeMeta.tagline}
                </span>
              </div>
              <Link
                href={`/marketplace?tier=${activeTier}`}
                className="inline-flex items-center gap-1.5 text-sm font-semibold text-plum hover:underline"
              >
                <span>Browse Tier {activeTier} Offerings</span>
                <ArrowRight className="h-4 w-4 stroke-[1.5]" />
              </Link>
            </div>

            <div className="grid gap-4 md:grid-cols-3">
              {activeDetail.picks.map((pick) => (
                <div key={pick.name} className="rounded-2xl bg-white p-4">
                  <p className="font-heading text-sm font-extrabold text-ink">{pick.name}</p>
                  <p className="mt-1 text-xs leading-relaxed text-ink-body">{pick.note}</p>
                </div>
              ))}
            </div>
          </DataCard>
        </section>

        {/* 4. SINGLE DARK ANCHOR — 3-step summary + action */}
        <section className="mx-auto mt-14 max-w-page px-4 sm:px-8">
          <DataCard variant="dark-anchor" padding="lg">
            <div className="flex flex-col justify-between gap-6 lg:flex-row lg:items-center">
              <div className="max-w-2xl">
                <p className="text-xs font-medium uppercase tracking-eyebrow text-violet">
                  READY IN 3 MINUTES
                </p>
                <h2 className="mt-2 font-heading text-2xl font-extrabold text-cream sm:text-3xl">
                  Get your goals sorted — with minimal intervention.
                </h2>
                <div className="mt-4 flex flex-wrap gap-x-6 gap-y-2 text-xs text-cream/85">
                  <span className="inline-flex items-center gap-1.5">
                    <CheckCircle2 className="h-3.5 w-3.5 text-positive-dark stroke-[1.5]" />
                    <span>1. Explore open Marketplace</span>
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <CheckCircle2 className="h-3.5 w-3.5 text-positive-dark stroke-[1.5]" />
                    <span>2. Protect Basic Needs in Vault</span>
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <CheckCircle2 className="h-3.5 w-3.5 text-positive-dark stroke-[1.5]" />
                    <span>3. Export PDF & book Cal.id</span>
                  </span>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <Link
                  href="/planner"
                  className="inline-flex items-center gap-2 rounded-full bg-plum px-6 py-3 text-sm font-medium text-cream shadow-zen-dark transition hover:bg-plum-hover-dark"
                >
                  <TrendingUp className="h-4 w-4 stroke-[1.5]" />
                  <span>Start My ZeroInvest Plan</span>
                </Link>
                <Link
                  href="/marketplace"
                  className="inline-flex items-center gap-2 rounded-full border border-violet/40 bg-royal-slate/50 px-6 py-3 text-sm font-medium text-cream transition hover:bg-royal-slate"
                >
                  <Compass className="h-4 w-4 stroke-[1.5]" />
                  <span>Explore Marketplace</span>
                </Link>
              </div>
            </div>
          </DataCard>
        </section>
      </main>

      <DisclaimerFooter />
    </div>
  );
}
