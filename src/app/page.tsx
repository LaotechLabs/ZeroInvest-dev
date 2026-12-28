'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import {
  ArrowRight,
  CheckCircle2,
  Compass,
  HeartHandshake,
  HelpCircle,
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
        note: 'Built-in maturity floor plus market upside from ₹1 L.',
      },
      {
        name: 'Northern Arc Social Impact Debt',
        note: 'Inclusive credit prioritized whenever expected yields are comparable.',
      },
      {
        name: 'SIFs & Liquid/Arbitrage MFs',
        note: 'Start from ₹5,000. SIFs and Arbitrage MFs carry 12.5% LTCG tax efficiency.',
      },
    ],
  },
  2: {
    tier: 2,
    summary: 'Outpaces 6%–8% inflation steadily without daily stock market swings.',
    entryLabel: '₹5,000 → ₹1 Cr+',
    picks: [
      {
        name: '150% Nifty Booster PP-MLDs',
        note: '1.5x Nifty upside participation backed by a 100% principal floor.',
      },
      {
        name: 'Real Assets & Performing Credit',
        note: 'Operational highways, REITs/InvITs, and Northern Arc private credit.',
      },
      {
        name: 'Balanced Advantage & Gold MFs/ETFs',
        note: 'Precious-metal crisis hedges and hybrid compounding from ₹5,000.',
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
        note: 'Motilal Oswal, Alchemy, ITUS, Aionios, and NJ factor portfolios.',
      },
      {
        name: 'Flexi, Mid & Small-Cap MFs',
        note: 'Curated Centricity and NJ equity funds starting at ₹1,000.',
      },
      {
        name: 'GIFT City IFSC & Global USD',
        note: 'USD-in, USD-out India exposure built for NRIs and global families.',
      },
    ],
  },
};

const VERIFIED_PARTNERS = [
  { name: 'Abans Investment Managers', src: '/partners/abans.png', width: 247, height: 86 },
  { name: 'Dezerv', src: '/partners/dezerv.png', width: 247, height: 56 },
  { name: 'Northern Arc', src: '/partners/northern-arc.png', width: 247, height: 153 },
  { name: 'Neo', src: '/partners/neo.png', width: 246, height: 99 },
  { name: 'Centricity', src: '/partners/centricity.png', width: 247, height: 68 },
  { name: 'Jio BlackRock', src: '/partners/jioblackrock.png', width: 246, height: 64 },
  { name: 'Motilal Oswal', src: '/partners/motilal-oswal.png', width: 247, height: 134 },
  { name: 'Alchemy Capital', src: '/partners/alchemy.png', width: 247, height: 66 },
  { name: 'NJ Asset Management', src: '/partners/nj-amc.png', width: 247, height: 76 },
  { name: 'ITUS Capital', src: '/partners/itus-capital.png', width: 248, height: 98 },
  { name: 'Aionios Alpha', src: '/partners/aionios-alpha.png', width: 247, height: 154 },
] as const;

const OBJECTION_FAQS = [
  {
    q: 'Do I need ₹50 Lakh to use ZeroInvest?',
    a: 'No. Tier-mapped Mutual Funds via Centricity and NJ start at ₹1,000 to ₹5,000, Principal-Protected MLDs start at ₹1 Lakh, and institutional PMS/AIFs scale from ₹50 Lakh to ₹1 Cr+.',
  },
  {
    q: 'What happens if stock markets fall 30%?',
    a: 'Your Basic Needs and near-term dates stay in The Vault (Safety Base), shielded from equity drawdowns. Only bounded surplus enters Growth Turbo, and we show the −30% Year-1 stress impact upfront.',
  },
  {
    q: 'How is my personal financial data shared?',
    a: 'Every generated plan and shareable report defaults to Private (owner only). You choose if and when to invite specific email IDs or enable a read-only link.',
  },
] as const;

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
            eyebrow="PASSIVE WEALTH PLANNING · INDIA & NRI"
            title="Beat markets passively. Treat your funds like an FD."
            subtitle={
              <p>
                <strong className="font-medium text-cream">
                  Secure your foundation first, then move upwards.
                </strong>{' '}
                Turn life goals into a 3-tier passive plan with minimal intervention, from{' '}
                <span className="font-mono tabular-nums text-cream">₹1,000</span> Mutual Funds to{' '}
                <span className="font-mono tabular-nums text-cream">₹1 Cr+</span> MLDs, Social Impact credit, and PMS/AIFs.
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

        {/* 2. VERIFIED PARTNERS STRIP */}
        <section className="mx-auto mt-8 max-w-page px-4 sm:px-8" aria-label="Verified partners">
          <div className="flex flex-col gap-4 rounded-[24px] border border-hairline bg-white px-4 py-5 shadow-zen-light sm:rounded-card sm:px-7 sm:py-6 xl:flex-row xl:items-center xl:gap-6">
            <span className="shrink-0 text-center text-[11px] font-medium uppercase tracking-eyebrow text-ink-muted xl:text-left">
              Verified Partners
            </span>
            <div className="flex flex-1 flex-wrap items-center justify-center gap-x-4 gap-y-3.5 sm:gap-x-6 sm:gap-y-4 xl:justify-between">
              {VERIFIED_PARTNERS.map((partner) => (
                <div
                  key={partner.name}
                  className="flex h-9 items-center justify-center sm:h-10"
                  title={partner.name}
                >
                  <img
                    src={partner.src}
                    alt={partner.name}
                    width={partner.width}
                    height={partner.height}
                    className="max-h-7 w-auto max-w-[82px] object-contain sm:max-h-9 sm:max-w-[100px]"
                    loading="lazy"
                  />
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* 3. LOSS AVERSION & BARBELL CONTRAST */}
        <section className="mx-auto mt-14 max-w-page px-4 sm:px-8" aria-labelledby="why-heading">
          <div className="max-w-2xl">
            <h2
              id="why-heading"
              className="font-heading text-3xl font-extrabold tracking-heading text-ink sm:text-4xl"
            >
              Bank FDs lose buying power. Naked stocks risk your dates.
            </h2>
          </div>

          <div className="mt-6 grid gap-5 lg:grid-cols-3">
            <DataCard variant="soft" padding="sm">
              <Badge tone="warning" icon={<TrendingDown className="h-3.5 w-3.5 stroke-[1.5]" />}>
                Bank FD · ~<SignedReturn value={0.045} /> post-tax
              </Badge>
              <h3 className="mt-3 font-heading text-lg font-extrabold text-ink">
                Inflation shrinks idle cash
              </h3>
              <p className="mt-1.5 text-sm text-ink-body">
                A 6.5% FD nets roughly 4.5% after 30% tax, trailing 6%–8% education and living costs.
              </p>
            </DataCard>

            <DataCard variant="soft" padding="sm">
              <Badge tone="negative" icon={<ShieldAlert className="h-3.5 w-3.5 stroke-[1.5]" />}>
                Unhedged Equity · −20% to −30% dips
              </Badge>
              <h3 className="mt-3 font-heading text-lg font-extrabold text-ink">
                Drawdowns hit fixed family dates
              </h3>
              <p className="mt-1.5 text-sm text-ink-body">
                A <TabularInr amount={2500000} /> college corpus drops to{' '}
                <TabularInr amount={1750000} className="font-semibold text-negative" /> if a 30% crash lands before admission year.
              </p>
            </DataCard>

            <DataCard variant="highlight" padding="sm">
              <Badge tone="positive" icon={<ShieldCheck className="h-3.5 w-3.5 stroke-[1.5]" />}>
                ZeroInvest Barbell · Foundation first
              </Badge>
              <h3 className="mt-3 font-heading text-lg font-extrabold text-royal">
                Protect the base, compound the surplus
              </h3>
              <p className="mt-1.5 text-sm text-ink-body">
                Ring-fence basic needs in The Vault first, pace inflation in Steady Cruise, and grow only extra capital in Growth Turbo.
              </p>
            </DataCard>
          </div>
        </section>

        {/* 4. INTERACTIVE 3-BUCKET ENGINE */}
        <section className="mx-auto mt-14 max-w-page px-4 sm:px-8" aria-labelledby="tiers-heading">
          <div className="flex flex-col justify-between gap-4 md:flex-row md:items-end">
            <div>
              <h2
                id="tiers-heading"
                className="font-heading text-3xl font-extrabold tracking-heading text-ink sm:text-4xl"
              >
                Every rupee gets one clear job.
              </h2>
              <p className="mt-1.5 text-sm text-ink-body">
                Click a lane to see what goes inside it and when you use it.
              </p>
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
                <span>Browse {activeMeta.shortTitle} Offerings</span>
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

        {/* 5. OBJECTION HANDLING (3 concise investor questions) */}
        <section className="mx-auto mt-14 max-w-page px-4 sm:px-8" aria-labelledby="faq-heading">
          <h2
            id="faq-heading"
            className="font-heading text-2xl font-extrabold tracking-heading text-ink sm:text-3xl"
          >
            Common questions before you start
          </h2>
          <div className="mt-5 grid gap-5 md:grid-cols-3">
            {OBJECTION_FAQS.map((item) => (
              <DataCard key={item.q} variant="elevated" padding="sm">
                <p className="flex items-start gap-2 font-heading text-base font-extrabold text-royal">
                  <HelpCircle className="mt-0.5 h-4 w-4 shrink-0 text-plum stroke-[1.5]" />
                  <span>{item.q}</span>
                </p>
                <p className="mt-2 text-xs leading-relaxed text-ink-body">{item.a}</p>
              </DataCard>
            ))}
          </div>
        </section>

        {/* 6. SINGLE DARK ANCHOR — 3-step summary + action */}
        <section className="mx-auto mt-14 max-w-page px-4 sm:px-8">
          <DataCard variant="dark-anchor" padding="lg">
            <div className="flex flex-col justify-between gap-6 lg:flex-row lg:items-center">
              <div className="max-w-2xl">
                <h2 className="font-heading text-2xl font-extrabold text-cream sm:text-3xl">
                  Build your passive plan in about 3 minutes.
                </h2>
                <div className="mt-4 flex flex-wrap gap-x-6 gap-y-2 text-xs text-cream/85">
                  <span className="inline-flex items-center gap-1.5">
                    <CheckCircle2 className="h-3.5 w-3.5 text-positive-dark stroke-[1.5]" />
                    <span>1. Compare 195 offerings openly</span>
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
