'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import {
  ArrowRight,
  CheckCircle2,
  Compass,
  HeartHandshake,
  Layers,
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
  purpose: string;
  minEntryInr: number;
  maxInstitutionalInr: number;
  whoItsFor: string;
  heroInstruments: Array<{
    name: string;
    badge?: string;
    punchline: string;
  }>;
  playbookRule: string;
}

const TIER_SHOWCASE: Record<TierId, TierShowcaseDetail> = {
  1: {
    tier: 1,
    purpose:
      'Ring-fences your household basics, emergency buffer, and short-horizon milestones so you never lose sleep when headlines get noisy.',
    minEntryInr: 5000,
    maxInstitutionalInr: 10000000,
    whoItsFor: 'Basic Needs Foundation, 1–3 year family milestones & recovered seed capital.',
    heroInstruments: [
      {
        name: 'Principal-Protected MLDs (Abans & Neo)',
        badge: 'Preferred MLD · From ₹1 L',
        punchline:
          'Think of an FD wearing a jetpack: your principal floor is locked at maturity while you still catch Nifty or G-Sec upside.',
      },
      {
        name: 'Northern Arc Social Impact Debt',
        badge: 'Social Impact Priority · ₹1 Cr+',
        punchline:
          'Zero defaults since Jan 2019 — channels credit into grassroots livelihoods and MSMEs on comparable institutional yields.',
      },
      {
        name: 'Specialised Investment Funds (SIFs) & Tier 1 MFs',
        badge: 'Start from ₹5,000',
        punchline:
          'Liquid & Arbitrage Mutual Funds (Centricity & NJ) below ₹1 Lakh, plus JioBlackRock & Dezerv SIFs with a 12.5% LTCG tax edge.',
      },
    ],
    playbookRule: 'Every basic living need sits safely here before a single rupee touches market volatility.',
  },
  2: {
    tier: 2,
    purpose:
      'Outpaces 6%–8% lifestyle and education inflation smoothly using real tolls, gold seatbelts, index boosters, and collateral-backed credit.',
    minEntryInr: 5000,
    maxInstitutionalInr: 10000000,
    whoItsFor: '3–7 year children’s education, home upgrades, family sabbaticals & steady wealth.',
    heroInstruments: [
      {
        name: '150% Nifty Booster PP-MLDs',
        badge: '100% Principal Floor · From ₹1 L',
        punchline:
          'Captures 1.5x of Nifty 50 gains up to +45% over 24 months — yet hands back 100% of your base even if markets dip.',
      },
      {
        name: 'Northern Arc Performing Credit & Real Assets',
        badge: 'CARE AA (SO) · Quarterly Cashflows',
        punchline:
          'Highways, power grids (REITs/InvITs), and social-impact performing credit paying contractual double-digit yields.',
      },
      {
        name: 'Balanced Advantage, Multi-Asset & Gold MFs/ETFs',
        badge: 'Start from ₹5,000',
        punchline:
          'Automatic buy-low/trim-high hybrid Mutual Funds and precious-metal crisis seatbelts open to every saver.',
      },
    ],
    playbookRule: 'Earns equity-like compounding without naked stock rollercoaster rides.',
  },
  3: {
    tier: 3,
    purpose:
      'Deploys true surplus (and consciously bounded milestone slices) into India’s sharpest compounders — with automatic seed-recovery checkpoints.',
    minEntryInr: 1000,
    maxInstitutionalInr: 10000000,
    whoItsFor: '5–10+ year surplus compounding, financial freedom, entrepreneurship & Global USD sleeves.',
    heroInstruments: [
      {
        name: 'Founder-Led & Factor Equity PMS / Cat III AIFs',
        badge: 'Verified Alpha · ₹50 L–₹1 Cr+',
        punchline:
          'High-conviction portfolios from Motilal Oswal, Dezerv, NJ, and Abans backing high-ROE businesses with promoter skin in the game.',
      },
      {
        name: 'Flexi-Cap, Mid-Cap & Small-Cap Mutual Funds',
        badge: 'Start from ₹1,000',
        punchline:
          'Curated Centricity & NJ equity compounders (PPFAS, HDFC, Bandhan, NJ Factor) accessible at any starting ticket.',
      },
      {
        name: 'GIFT City IFSC & Global USD Routes',
        badge: 'NRIs & Global Families',
        punchline:
          'Clean USD-denominated India & global exposure without cross-border paperwork headaches.',
      },
    ],
    playbookRule: 'When Tier 3 surges, pull your original seed back to The Vault so remaining gains ride risk-free.',
  },
};

const JOURNEY_STEPS = [
  {
    step: '01',
    title: 'Explore Openly or Start Directly',
    copy: 'Browse 30+ vetted Mutual Funds, PP-MLDs, Social Impact funds, SIFs, and PMS/AIFs in the open Marketplace — any saved picks merge automatically when you sign in.',
  },
  {
    step: '02',
    title: 'Check Your Foundation in Plain English',
    copy: 'Zero jargon. Tell us your savings, whether household basics are covered, and the life moments you care about. We ring-fence Basic Needs first.',
  },
  {
    step: '03',
    title: 'Get Your 3-Tier Plan + AI Picks',
    copy: 'Deterministic inflation math routes your capital across The Vault, Steady Cruise, and Growth Turbo — prioritizing PP-MLDs and Northern Arc Social Impact.',
  },
  {
    step: '04',
    title: 'Share Privately & Execute Calmly',
    copy: 'Export a crisp PDF, control Docs-style report permissions (Private, Email-Restricted, or Public), and book a 1-on-1 discovery call on Cal.id.',
  },
];

export default function HomePage() {
  const [activeTier, setActiveTier] = useState<TierId>(1);
  const activeDetail = TIER_SHOWCASE[activeTier];
  const activeMeta = TIER_META[activeTier];

  return (
    <div className="min-h-screen flex flex-col bg-canvas">
      <Header overHero />

      <main className="flex-1">
        {/* ================================================================
         * 1. ROYAL HERO ANCHOR (#2D1B4E)
         * ================================================================ */}
        <div className="mx-auto max-w-page px-4 pt-6 sm:px-8">
          <RoyalHero
            eyebrow="CALM WEALTH · ZERO COMPROMISE"
            title="Beat markets passively. Treat your funds like an FD — and get your financial needs sorted."
            subtitle={
              <div className="space-y-3">
                <p>
                  <strong className="font-medium text-cream">
                    Secure your foundation first, then move upwards.
                  </strong>{' '}
                  ZeroInvest turns your life goals into a serene three-tier passive plan — from{' '}
                  <span className="font-mono tabular-nums text-cream">₹5,000</span> Mutual Funds up to{' '}
                  <span className="font-mono tabular-nums text-cream">₹10 Cr+</span> institutional MLDs, Social Impact credit, and PMS/AIFs.
                </p>
              </div>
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
                    PASSIVE PLAYBOOK
                  </span>
                  <Badge tone="dark">Keep the seed · Sow the extra</Badge>
                </div>

                <div className="mt-5 space-y-3.5">
                  {([1, 2, 3] as const).map((t) => {
                    const meta = TIER_META[t];
                    return (
                      <div
                        key={t}
                        className="flex items-center justify-between rounded-2xl border border-hairline-dark bg-royal/65 px-4 py-3.5"
                      >
                        <div>
                          <p className="font-heading text-sm font-extrabold text-cream">
                            {meta.name}
                          </p>
                          <p className="text-xs text-cream/70">{meta.tagline}</p>
                        </div>
                        <div className="text-right">
                          <p className="font-mono text-sm font-medium tabular-nums text-positive-dark">
                            {formatReturnRange(meta.targetMin, meta.targetMax)}
                          </p>
                          <p className="text-[11px] text-cream/60">Design aim</p>
                        </div>
                      </div>
                    );
                  })}
                </div>

                <p className="mt-4 text-xs leading-relaxed text-cream/70">
                  Open Marketplace discovery requires zero login. Sign in when you are ready to build and save your private plan.
                </p>
              </div>
            }
          />
        </div>

        {/* ================================================================
         * 2. TWO BAD CHOICES VS. THE ZEROINVEST PASSIVE PLAYBOOK
         * ================================================================ */}
        <section className="mx-auto mt-16 max-w-page px-4 sm:px-8" aria-labelledby="two-bad-choices-heading">
          <div className="max-w-3xl">
            <p className="text-xs font-semibold uppercase tracking-eyebrow text-plum">
              WHY EVERYDAY SAVERS FEEL STUCK
            </p>
            <h2
              id="two-bad-choices-heading"
              className="mt-3 font-heading text-3xl font-extrabold tracking-heading text-ink sm:text-4xl"
            >
              Escape the trap between sleepy FDs and stomach-churning stock swings.
            </h2>
            <p className="mt-3 text-base leading-relaxed text-ink-body">
              Traditional finance hands families two uncomfortable extremes. ZeroInvest replaces both with one calm rule:{' '}
              <strong className="font-semibold text-royal">keep the seed, sow the extra.</strong>
            </p>
          </div>

          <div className="mt-8 grid gap-6 lg:grid-cols-3">
            {/* Bad Choice 1: Bank FD */}
            <DataCard variant="soft" className="flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between">
                  <Badge tone="warning" icon={<TrendingDown className="h-3.5 w-3.5 stroke-[1.5]" />}>
                    Old Trap #1 · Sleepy Bank FD
                  </Badge>
                  <span className="font-mono text-xs tabular-nums text-ink-muted">6%–8% Inflation</span>
                </div>
                <h3 className="mt-4 font-heading text-xl font-extrabold text-ink">
                  Safe on paper, shrinking in real life
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-ink-body">
                  A typical <SignedReturn value={0.065} /> bank FD shrinks to roughly{' '}
                  <SignedReturn value={0.045} /> after 30% slab tax — quietly losing purchasing power every single year against school fees and healthcare inflation.
                </p>
              </div>
              <div className="mt-6 rounded-2xl border border-hairline bg-white p-4">
                <div className="flex items-center justify-between text-xs text-ink-muted">
                  <span>Post-tax real purchasing gap</span>
                  <SignedReturn value={-0.02} />
                </div>
                <p className="mt-1 text-xs text-ink-body">
                  Your principal survives, stretched thinner each year.
                </p>
              </div>
            </DataCard>

            {/* Bad Choice 2: Naked Stock Storm */}
            <DataCard variant="soft" className="flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between">
                  <Badge tone="negative" icon={<ShieldAlert className="h-3.5 w-3.5 stroke-[1.5]" />}>
                    Old Trap #2 · Naked Equity Storm
                  </Badge>
                  <span className="font-mono text-xs tabular-nums text-negative">−20% to −30% Dips</span>
                </div>
                <h3 className="mt-4 font-heading text-xl font-extrabold text-ink">
                  Market storms right before family milestones
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-ink-body">
                  Throwing foundational savings straight into unhedged stocks exposes your child’s college fund or home down-payment to sudden{' '}
                  <SignedReturn value={-0.25} /> to <SignedReturn value={-0.3} /> drawdowns at the worst possible moment.
                </p>
              </div>
              <div className="mt-6 rounded-2xl border border-hairline bg-white p-4">
                <div className="flex items-center justify-between text-xs text-ink-muted">
                  <span>₹25 L milestone after a −30% crash</span>
                  <TabularInr amount={1750000} className="font-semibold text-negative" />
                </div>
                <p className="mt-1 text-xs text-ink-body">
                  Forcing painful compromises or panicked exits at the bottom.
                </p>
              </div>
            </DataCard>

            {/* The ZeroInvest Solution */}
            <DataCard variant="highlight" className="flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between">
                  <Badge tone="positive" icon={<ShieldCheck className="h-3.5 w-3.5 stroke-[1.5]" />}>
                    ZeroInvest Passive Playbook
                  </Badge>
                  <span className="font-mono text-xs font-medium tabular-nums text-positive">
                    Keep Seed · Sow Extra
                  </span>
                </div>
                <h3 className="mt-4 font-heading text-xl font-extrabold text-royal">
                  FD-like calm at the base, smart upside above
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-ink-body">
                  Lock Basic Needs and near-term goals inside <strong>The Vault</strong> (PP-MLDs, Social Impact Debt & tax-smart Mutual Funds/SIFs), pace inflation in <strong>Steady Cruise</strong>, and send only true surplus into <strong>Growth Turbo</strong>.
                </p>
              </div>
              <div className="mt-6 rounded-2xl border border-plum/25 bg-white p-4">
                <div className="flex items-center justify-between text-xs text-ink-muted">
                  <span>Design return Ladder across Tiers 1–3</span>
                  <span className="font-mono font-semibold tabular-nums text-positive-bold">
                    8% → 15% → 20%+
                  </span>
                </div>
                <p className="mt-1 text-xs text-ink-body">
                  Minimal intervention. Vetted partners do the heavy lifting.
                </p>
              </div>
            </DataCard>
          </div>
        </section>

        {/* ================================================================
         * 3. INTERACTIVE 3-TIER ENGINE SHOWCASE
         * ================================================================ */}
        <section className="mx-auto mt-20 max-w-page px-4 sm:px-8" aria-labelledby="three-tier-showcase-heading">
          <div className="flex flex-col justify-between gap-6 lg:flex-row lg:items-end">
            <div className="max-w-2xl">
              <p className="text-xs font-semibold uppercase tracking-eyebrow text-plum">
                UNIFIED THREE-TIER ENGINE
              </p>
              <h2
                id="three-tier-showcase-heading"
                className="mt-3 font-heading text-3xl font-extrabold tracking-heading text-ink sm:text-4xl"
              >
                One ladder from <TabularInr amount={5000} /> savers to <TabularInr amount={100000000} />+ families.
              </h2>
              <p className="mt-3 text-base leading-relaxed text-ink-body">
                No product silos or intimidating acronyms. Click any tier below to see how Principal-Protected MLDs, Mutual Funds, SIFs, and Northern Arc Social Impact work together.
              </p>
            </div>

            {/* Interactive Tier Selector Pills */}
            <div
              role="tablist"
              aria-label="Explore ZeroInvest Tiers"
              className="inline-flex flex-wrap gap-2 rounded-full border border-hairline bg-soft p-1.5"
            >
              {([1, 2, 3] as const).map((tierId) => {
                const isSelected = activeTier === tierId;
                return (
                  <button
                    key={tierId}
                    type="button"
                    role="tab"
                    aria-selected={isSelected}
                    onClick={() => setActiveTier(tierId)}
                    className={`rounded-full px-5 py-2.5 text-sm font-medium transition ${
                      isSelected
                        ? 'bg-plum text-white shadow-sm'
                        : 'text-ink-body hover:bg-mist hover:text-royal'
                    }`}
                  >
                    {TIER_META[tierId].name}
                  </button>
                );
              })}
            </div>
          </div>

          {/* 3 Overview Tier Cards */}
          <div className="mt-8 grid gap-6 md:grid-cols-3">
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
                    className="h-full transition-all"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <TierBadge tier={t} />
                      <span className="font-mono text-sm font-semibold tabular-nums text-positive-bold">
                        {formatReturnRange(meta.targetMin, meta.targetMax)}
                      </span>
                    </div>
                    <h3 className="mt-4 font-heading text-2xl font-extrabold text-royal">
                      {meta.name}
                    </h3>
                    <p className="mt-1 text-xs font-medium uppercase tracking-wider text-plum">
                      {meta.tagline}
                    </p>
                    <p className="mt-3 text-sm leading-relaxed text-ink-body">{detail.purpose}</p>

                    <div className="mt-5 flex items-center justify-between border-t border-hairline pt-4 text-xs text-ink-muted">
                      <span>Entry ticket span</span>
                      <span className="font-mono font-medium tabular-nums text-ink">
                        <TabularInr amount={detail.minEntryInr} /> →{' '}
                        <TabularInr amount={detail.maxInstitutionalInr} />+
                      </span>
                    </div>
                  </DataCard>
                </button>
              );
            })}
          </div>

          {/* Interactive Selected Tier Deep-Dive Panel */}
          <DataCard variant="elevated" padding="lg" className="mt-8">
            <div className="flex flex-col justify-between gap-4 border-b border-hairline pb-6 md:flex-row md:items-center">
              <div>
                <div className="flex flex-wrap items-center gap-2.5">
                  <TierBadge tier={activeTier} />
                  <Badge tone="plum" icon={<Layers className="h-3.5 w-3.5 stroke-[1.5]" />}>
                    Design Aim: {formatReturnRange(activeMeta.targetMin, activeMeta.targetMax)}
                  </Badge>
                </div>
                <h3 className="mt-3 font-heading text-2xl font-extrabold text-royal">
                  Inside {activeMeta.name}: How it works without the textbook jargon
                </h3>
                <p className="mt-1 text-sm text-ink-muted">
                  Best suited for: <span className="font-medium text-ink-body">{activeDetail.whoItsFor}</span>
                </p>
              </div>
              <Link
                href={`/marketplace?tier=${activeTier}`}
                className="inline-flex items-center gap-2 self-start rounded-full border border-hairline-md bg-soft px-5 py-2.5 text-sm font-medium text-royal transition hover:border-plum hover:bg-mist"
              >
                <span>Browse Tier {activeTier} Offerings</span>
                <ArrowRight className="h-4 w-4 stroke-[1.5]" />
              </Link>
            </div>

            <div className="mt-6 grid gap-5 md:grid-cols-3">
              {activeDetail.heroInstruments.map((inst) => (
                <div
                  key={inst.name}
                  className="rounded-callout border border-hairline bg-soft p-5"
                >
                  {inst.badge ? (
                    <span className="inline-block rounded-full bg-mist px-3 py-1 font-mono text-[11px] font-medium tabular-nums text-plum">
                      {inst.badge}
                    </span>
                  ) : null}
                  <h4 className="mt-3 font-heading text-base font-extrabold text-ink">
                    {inst.name}
                  </h4>
                  <p className="mt-2 text-sm leading-relaxed text-ink-body">{inst.punchline}</p>
                </div>
              ))}
            </div>

            <div className="mt-6 flex flex-col justify-between gap-4 rounded-2xl bg-mist/70 px-5 py-4 sm:flex-row sm:items-center">
              <div className="flex items-center gap-2.5 text-sm text-royal">
                <CheckCircle2 className="h-4 w-4 shrink-0 text-positive stroke-[1.5]" />
                <span className="font-medium">{activeDetail.playbookRule}</span>
              </div>
              <Link
                href="/planner"
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-plum hover:underline"
              >
                <span>Calculate my Tier {activeTier} allocation</span>
                <ArrowRight className="h-3.5 w-3.5 stroke-[1.5]" />
              </Link>
            </div>
          </DataCard>

          {/* Friendly Educational Spotlights: PP-MLDs & Northern Arc Social Impact */}
          <div className="mt-8 grid gap-6 md:grid-cols-2">
            <DataCard variant="soft">
              <div className="flex items-center gap-2">
                <Badge tone="plum" icon={<Lock className="h-3.5 w-3.5 stroke-[1.5]" />}>
                  ZeroInvest Preferred Base
                </Badge>
                <span className="font-mono text-xs tabular-nums text-ink-muted">From ₹1 Lakh</span>
              </div>
              <h3 className="mt-3 font-heading text-xl font-extrabold text-royal">
                Why we love Principal-Protected MLDs
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-ink-body">
                A Principal-Protected Market-Linked Debenture (PP-MLD) gives your capital a contractual safety net at maturity (often with a built-in <SignedReturn value={0.1} /> to <SignedReturn value={0.2} /> absolute floor) while letting you participate in Nifty 50 or G-Sec gains. You get market upside without sweating daily red candles.
              </p>
            </DataCard>

            <DataCard variant="soft">
              <div className="flex items-center gap-2">
                <Badge tone="positive" icon={<HeartHandshake className="h-3.5 w-3.5 stroke-[1.5]" />}>
                  Social Impact Priority
                </Badge>
                <span className="font-mono text-xs tabular-nums text-ink-muted">Northern Arc</span>
              </div>
              <h3 className="mt-3 font-heading text-xl font-extrabold text-royal">
                Doing good when returns are comparable
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-ink-body">
                Whenever two eligible debt or credit strategies offer comparable expected yields, our engine automatically prioritizes verified Social Impact funds led by <strong>Northern Arc</strong> — backing micro-entrepreneurs, women-led households, and MSME inclusion with rigorous institutional credit discipline.
              </p>
            </DataCard>
          </div>
        </section>

        {/* ================================================================
         * 4. 4-STEP VISUAL JOURNEY PREVIEW + SINGLE DARK ANCHOR CTA CARD
         * ================================================================ */}
        <section className="mx-auto mt-20 max-w-page px-4 sm:px-8" aria-labelledby="four-step-journey-heading">
          <div className="max-w-2xl">
            <p className="text-xs font-semibold uppercase tracking-eyebrow text-plum">
              YOUR 3-MINUTE JOURNEY
            </p>
            <h2
              id="four-step-journey-heading"
              className="mt-3 font-heading text-3xl font-extrabold tracking-heading text-ink sm:text-4xl"
            >
              From life goals to a private, advisor-ready Passive Plan.
            </h2>
          </div>

          <div className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {JOURNEY_STEPS.map((item) => (
              <DataCard key={item.step} variant="elevated" padding="sm">
                <span className="inline-flex h-9 w-9 items-center justify-center rounded-full bg-mist font-mono text-xs font-bold tabular-nums text-plum">
                  {item.step}
                </span>
                <h3 className="mt-4 font-heading text-lg font-extrabold text-royal">
                  {item.title}
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-ink-body">{item.copy}</p>
              </DataCard>
            ))}
          </div>

          {/* At most ONE dark-anchor card on the white page per zeroinvest-brand v2.0 */}
          <DataCard variant="dark-anchor" padding="lg" className="mt-12">
            <div className="flex flex-col justify-between gap-6 lg:flex-row lg:items-center">
              <div className="max-w-2xl">
                <p className="text-xs font-medium uppercase tracking-eyebrow text-violet">
                  START FROM ZERO RISK
                </p>
                <h2 className="mt-2 font-heading text-2xl font-extrabold text-cream sm:text-3xl">
                  Ready to see your three-tier numbers in crisp <span className="font-mono">₹</span>?
                </h2>
                <p className="mt-2 text-sm leading-relaxed text-cream/80">
                  Test an example family profile in one click, inspect every AI-picked MLD and Mutual Fund, and share your report only with people you trust.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-4">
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
                  <span>Explore Marketplace First</span>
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
