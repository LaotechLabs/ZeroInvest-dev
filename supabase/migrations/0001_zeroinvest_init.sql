-- ZeroInvest Platform — Wave 0 Initial Schema & Row-Level Security
-- Covers offerings, user_preferences, plans, report_shares, representatives, and platform_settings

create extension if not exists "pgcrypto";

-- ============================================================================
-- 1. OFFERINGS CATALOG (Pitch Deck + Verified Partners Data + Centricity/NJ MFs)
-- ============================================================================
create table if not exists public.offerings (
  id text primary key,
  name text not null,
  partner text not null,
  tier smallint not null check (tier in (1, 2, 3)),
  instrument_type text not null check (
    instrument_type in (
      'PP_MLD',
      'SINGLE_STOCK_MLD',
      'SOCIAL_IMPACT_DEBT',
      'DEBT_PMS_AIF',
      'SIF',
      'MUTUAL_FUND',
      'REAL_ASSETS_INFRA',
      'COMMODITIES',
      'PERFORMING_CREDIT',
      'EQUITY_PMS_AIF',
      'GLOBAL_USD'
    )
  ),
  currency text not null default 'INR' check (currency in ('INR', 'USD')),
  min_ticket numeric(16, 2) not null check (min_ticket >= 0),
  expected_return_min numeric(6, 4) not null,
  expected_return_max numeric(6, 4),
  historical_returns jsonb not null default '{}'::jsonb,
  lockin_months integer not null default 0 check (lockin_months >= 0),
  liquidity_note text not null default '',
  risk_level text not null check (
    risk_level in ('ZERO_LOWEST', 'NEAR_ZERO', 'MODERATE_CREDIT', 'HIGH')
  ),
  fee_summary text not null default '',
  tax_summary text not null default '',
  is_mld_preferred boolean not null default false,
  is_social_impact boolean not null default false,
  mf_distribution_channel text check (
    mf_distribution_channel is null or mf_distribution_channel in ('CENTRICITY', 'NJ', 'BOTH')
  ),
  amfi_scheme_code text,
  latest_nav numeric(14, 4),
  sub_category text,
  strategy_thesis text,
  benchmark text,
  aum_cr numeric(14, 2),
  return_metric text,
  pros jsonb not null default '[]'::jsonb,
  risks jsonb not null default '[]'::jsonb,
  as_of_date date not null,
  verified_source text not null,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_offerings_tier_active on public.offerings (tier, is_active);
create index if not exists idx_offerings_partner on public.offerings (partner);
create index if not exists idx_offerings_social_impact on public.offerings (is_social_impact) where is_social_impact = true;
create index if not exists idx_offerings_amfi_code on public.offerings (amfi_scheme_code) where amfi_scheme_code is not null;

-- ============================================================================
-- 2. USER PREFERENCES (Synced from Guest Marketplace localStorage on login)
-- ============================================================================
create table if not exists public.user_preferences (
  user_id uuid primary key references auth.users (id) on delete cascade,
  preferred_offering_ids text[] not null default '{}',
  preferred_instrument_types text[] not null default '{}',
  preferred_partners text[] not null default '{}',
  updated_at timestamptz not null default now()
);

-- ============================================================================
-- 3. ZEROINVEST PLANS
-- ============================================================================
create table if not exists public.plans (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  profile jsonb not null,
  goals jsonb not null default '[]'::jsonb,
  inflation_rate numeric(5, 4) not null default 0.0600,
  basic_needs_reserve_inr numeric(16, 2) not null default 0,
  tiers jsonb not null default '[]'::jsonb,
  roadmap_events jsonb not null default '[]'::jsonb,
  goal_breakdowns jsonb not null default '[]'::jsonb,
  tier3_stress_preview jsonb,
  is_current boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create unique index if not exists idx_plans_current_per_user on public.plans (user_id) where is_current = true;

-- ============================================================================
-- 4. REPORT SHARES (Docs-Style Permissions: PRIVATE / RESTRICTED / PUBLIC)
-- ============================================================================
create table if not exists public.report_shares (
  report_id uuid primary key references public.plans (id) on delete cascade,
  owner_user_id uuid not null references auth.users (id) on delete cascade,
  share_slug text not null unique,
  access_mode text not null default 'PRIVATE' check (
    access_mode in ('PRIVATE', 'RESTRICTED', 'PUBLIC')
  ),
  allowed_emails text[] not null default '{}',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_report_shares_slug on public.report_shares (share_slug);

-- ============================================================================
-- 5. REPRESENTATIVES & PLATFORM SETTINGS (Admin-Managed)
-- ============================================================================
create table if not exists public.representatives (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  email text not null unique,
  role_title text not null default 'Partner & Advisor',
  cal_id_url text not null default 'https://cal.id/divyam/discovery-call',
  is_default boolean not null default false,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.platform_settings (
  id smallint primary key default 1 check (id = 1),
  default_inflation_rate numeric(5, 4) not null default 0.0600,
  social_impact_priority_enabled boolean not null default true,
  social_impact_tie_breaker_pct numeric(5, 4) not null default 0.0050,
  default_cal_id_url text not null default 'https://cal.id/divyam/discovery-call',
  admin_emails text[] not null default array['divyam096@gmail.com', 'malay.k.shah@gmail.com'],
  updated_at timestamptz not null default now()
);

-- Seed default settings & representatives
insert into public.platform_settings (
  id,
  default_inflation_rate,
  social_impact_priority_enabled,
  social_impact_tie_breaker_pct,
  default_cal_id_url,
  admin_emails
)
values (
  1,
  0.0600,
  true,
  0.0050,
  'https://cal.id/divyam/discovery-call',
  array['divyam096@gmail.com', 'malay.k.shah@gmail.com']
)
on conflict (id) do nothing;

insert into public.representatives (name, email, role_title, cal_id_url, is_default, is_active)
values
  ('Divyam Malay Shah', 'divyam096@gmail.com', 'Partner & Advisor', 'https://cal.id/divyam/discovery-call', true, true),
  ('Malay K Shah', 'malay.k.shah@gmail.com', 'Partner & Advisor', 'https://cal.id/divyam/discovery-call', false, true)
on conflict (email) do nothing;

-- ============================================================================
-- 6. ADMIN HELPER & ROW-LEVEL SECURITY (RLS) POLICIES
-- ============================================================================
create or replace function public.is_zeroinvest_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select coalesce(
    (auth.jwt() -> 'app_metadata' ->> 'role') = 'admin'
    or lower(coalesce(auth.jwt() ->> 'email', '')) = any (
      select lower(unnest(admin_emails)) from public.platform_settings where id = 1
    ),
    false
  );
$$;

alter table public.offerings enable row level security;
alter table public.user_preferences enable row level security;
alter table public.plans enable row level security;
alter table public.report_shares enable row level security;
alter table public.representatives enable row level security;
alter table public.platform_settings enable row level security;

-- Offerings: Open read for active offerings (Open Marketplace S5); Admin write
create policy "Public can read active offerings"
  on public.offerings for select
  using (is_active = true or public.is_zeroinvest_admin());

create policy "Admins manage offerings"
  on public.offerings for all
  using (public.is_zeroinvest_admin())
  with check (public.is_zeroinvest_admin());

-- User Preferences: Owner-only CRUD
create policy "Users manage own preferences"
  on public.user_preferences for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- Report Shares: Owner full control; Authorized viewers can read per access_mode
create policy "Owners manage own report_shares"
  on public.report_shares for all
  using (auth.uid() = owner_user_id)
  with check (auth.uid() = owner_user_id);

create policy "Authorized viewers read report_shares"
  on public.report_shares for select
  using (
    auth.uid() = owner_user_id
    or access_mode = 'PUBLIC'
    or (
      access_mode = 'RESTRICTED'
      and auth.role() = 'authenticated'
      and lower(coalesce(auth.jwt() ->> 'email', '')) = any (
        select lower(e) from unnest(allowed_emails) as e
      )
    )
  );

-- Plans: Owner full control; Authorized shared-report viewers read-only
create policy "Owners manage own plans"
  on public.plans for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create policy "Shared viewers read authorized plans"
  on public.plans for select
  using (
    exists (
      select 1
      from public.report_shares rs
      where rs.report_id = plans.id
        and (
          rs.access_mode = 'PUBLIC'
          or (
            rs.access_mode = 'RESTRICTED'
            and auth.role() = 'authenticated'
            and lower(coalesce(auth.jwt() ->> 'email', '')) = any (
              select lower(e) from unnest(rs.allowed_emails) as e
            )
          )
        )
    )
  );

-- Representatives: Public read active; Admin full write
create policy "Public read active representatives"
  on public.representatives for select
  using (is_active = true or public.is_zeroinvest_admin());

create policy "Admins manage representatives"
  on public.representatives for all
  using (public.is_zeroinvest_admin())
  with check (public.is_zeroinvest_admin());

-- Platform Settings: Public read defaults; Admin write
create policy "Public read platform settings"
  on public.platform_settings for select
  using (true);

create policy "Admins update platform settings"
  on public.platform_settings for all
  using (public.is_zeroinvest_admin())
  with check (public.is_zeroinvest_admin());
