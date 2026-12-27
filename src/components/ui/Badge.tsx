import React from 'react';
import clsx from 'clsx';
import { HeartHandshake, ShieldCheck, Sparkles, Lock } from 'lucide-react';
import { InstrumentType, RationaleBadge, RiskLevel, TierId } from '@/contracts/domain';

export type BadgeTone = 'plum' | 'positive' | 'warning' | 'negative' | 'neutral' | 'dark';

export interface BadgeProps {
  tone?: BadgeTone;
  icon?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
  title?: string;
}

const TONE_CLASSES: Record<BadgeTone, string> = {
  plum: 'bg-mist text-plum border border-plum/25',
  positive: 'bg-positive/10 text-positive border border-positive/25',
  warning: 'bg-warning/10 text-warning border border-warning/25',
  negative: 'bg-negative/10 text-negative border border-negative/25',
  neutral: 'bg-soft text-ink-muted border border-hairline-md',
  dark: 'bg-royal-slate/60 text-violet border border-violet/30',
};

export function Badge({ tone = 'neutral', icon, children, className, title }: BadgeProps) {
  return (
    <span
      title={title}
      className={clsx(
        'inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium',
        TONE_CLASSES[tone],
        className
      )}
    >
      {icon ? <span className="shrink-0">{icon}</span> : null}
      <span>{children}</span>
    </span>
  );
}

const RATIONALE_META: Record<
  RationaleBadge,
  { label: string; tone: BadgeTone; tooltip: string; Icon: React.ComponentType<{ className?: string }> }
> = {
  PREFERRED_MLD: {
    label: 'Preferred MLD',
    tone: 'plum',
    tooltip: 'Principal-protected floor with market-linked upside — ZeroInvest preferred base builder.',
    Icon: ShieldCheck,
  },
  SOCIAL_IMPACT_PRIORITY: {
    label: 'Social Impact Priority',
    tone: 'positive',
    tooltip: 'Prioritized for positive real-world livelihood & inclusion impact on comparable expected returns.',
    Icon: HeartHandshake,
  },
  USER_PREFERENCE: {
    label: 'Your Preference',
    tone: 'plum',
    tooltip: 'Matched straight from your saved Investment Explorer Marketplace preferences.',
    Icon: Sparkles,
  },
  BASIC_NEEDS_RESERVE: {
    label: 'Basic Needs Reserve',
    tone: 'positive',
    tooltip: 'Ring-fenced in The Vault (Safety Base) so everyday household needs stay protected first.',
    Icon: Lock,
  },
};

export function RationaleBadgePill({ badge }: { badge: RationaleBadge }) {
  const meta = RATIONALE_META[badge];
  const IconComp = meta.Icon;
  return (
    <Badge
      tone={meta.tone}
      title={meta.tooltip}
      icon={<IconComp className="h-3.5 w-3.5 stroke-[1.5]" />}
    >
      {meta.label}
    </Badge>
  );
}

export function TierBadge({ tier, onDark = false }: { tier: TierId; onDark?: boolean }) {
  const labels: Record<TierId, string> = {
    1: 'The Vault · Safety Base',
    2: 'Steady Cruise · Inflation Beater',
    3: 'Growth Turbo · Surplus Engine',
  };
  const tones: Record<TierId, BadgeTone> = {
    1: onDark ? 'dark' : 'positive',
    2: onDark ? 'dark' : 'plum',
    3: onDark ? 'dark' : 'warning',
  };
  return <Badge tone={tones[tier]}>{labels[tier]}</Badge>;
}

export function RiskBadge({ risk }: { risk: RiskLevel }) {
  const map: Record<RiskLevel, { label: string; tone: BadgeTone }> = {
    ZERO_LOWEST: { label: 'Zero / Lowest Risk', tone: 'positive' },
    NEAR_ZERO: { label: 'Near-Zero Risk', tone: 'plum' },
    MODERATE_CREDIT: { label: 'Performing Credit', tone: 'warning' },
    HIGH: { label: 'High Risk · Surplus Only', tone: 'negative' },
  };
  const item = map[risk];
  return <Badge tone={item.tone}>{item.label}</Badge>;
}

export const INSTRUMENT_FRIENDLY_META: Record<
  InstrumentType,
  { label: string; explainer: string }
> = {
  PP_MLD: {
    label: 'Principal-Protected MLD',
    explainer: 'Market-Linked Debenture with a built-in principal floor — capture market upside without losing your base.',
  },
  SINGLE_STOCK_MLD: {
    label: 'Accelerated Equity MLD',
    explainer: 'High-conviction structured note offering amplified stock upside for surplus capital (non-principal-protected).',
  },
  SOCIAL_IMPACT_DEBT: {
    label: 'Social Impact Debt',
    explainer: 'Institutional credit funding livelihoods, MSMEs, and financial inclusion while delivering steady fixed-income yields.',
  },
  DEBT_PMS_AIF: {
    label: 'Institutional Debt PMS/AIF',
    explainer: 'Professionally managed corporate bond & money-market portfolios built to outpace bank FDs calmly.',
  },
  SIF: {
    label: 'Specialised Investment Fund (SIF)',
    explainer: 'SEBI hedged long-short vehicle aiming for FD-like calm with equity-style 12.5% LTCG tax efficiency.',
  },
  MUTUAL_FUND: {
    label: 'Mutual Fund',
    explainer: 'Accessible, liquid, SEBI-regulated diversified schemes starting below ₹1 Lakh across debt, hybrid, and equity.',
  },
  REAL_ASSETS_INFRA: {
    label: 'Real Assets & Infra',
    explainer: 'Operational highways, power grids, and Grade-A REITs/InvITs whose tolls and rents naturally adjust with inflation.',
  },
  COMMODITIES: {
    label: 'Gold, Silver & Commodities',
    explainer: 'Non-correlated crisis seatbelts that historically shine when inflation spikes or stock markets wobble.',
  },
  PERFORMING_CREDIT: {
    label: 'Performing Private Credit',
    explainer: 'Collateral-backed lending to growing enterprises paying 10%–15%+ contractual yields without daily ticker drama.',
  },
  EQUITY_PMS_AIF: {
    label: 'Active Equity PMS / AIF',
    explainer: 'High-conviction stock & factor portfolios managed by India’s sharpest equity teams for 5–10+ year surplus compounding.',
  },
  GLOBAL_USD: {
    label: 'Global / GIFT City USD',
    explainer: 'USD-denominated GIFT City IFSC and Offshore FPI routes built for NRIs and globally mobile families.',
  },
};
