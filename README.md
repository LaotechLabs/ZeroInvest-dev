# ZeroInvest Platform

A calm, dharmic passive wealth-planning and cross-category investment discovery platform for Indian savers, HNI families, and NRIs — **zeroing your original investment in high-risk assets while continuing to reap returns from them.**

*Keep the seed. Sow the extra.*

---

## Core Philosophy

ZeroInvest routes every rupee through a disciplined **Three-Tier Ladder**:

1. **Tier 1 · The Vault (Safety Base):** Protect your original principal and near-term essentials first using Principal-Protected MLDs (from ₹1 Lakh), institutional debt PMS/AIFs, Northern Arc social-impact credit, arbitrage/liquid MFs, and tax-efficient Long-Short SIFs.
2. **Tier 2 · Steady Cruise (Inflation Beater):** Pace inflation calmly with real assets/infra (REITs/InvITs), Gold/Silver hedges, Nifty booster PP-MLDs, and performing credit.
3. **Tier 3 · Growth Turbo (Surplus Compounder):** Let only bounded extra surplus chase higher long-term compounding across vetted Equity Mutual Funds, PMS/AIFs, single-stock MLDs, and USD GIFT City / Offshore FPI routes for NRIs.

Read [ZeroInvest_Philosophy.md](./ZeroInvest_Philosophy.md) for the complete investment rules and mathematical specification.

---

## Key Features & Routes

| Route | Purpose |
| --- | --- |
| `/` | Marketing homepage with the 3-tier ladder overview, verified partner logos (11 partners), barbell contrast, interactive bucket explorer, and FAQs. |
| `/marketplace` | Open investment explorer (no sign-in required) comparing **195 vetted offerings** across Mutual Funds, ETFs, PP-MLDs, Social Impact Debt, SIFs, Real Assets, and PMS/AIFs. Includes responsive Table (desktop) / Card (mobile) views, side-by-side comparison, interactive NAV & underlying index/stock charts, and guest preference shortlisting. |
| `/planner` | Multi-step interactive ZeroInvest Planner with an AI Planner Assistant (OpenRouter-powered), plain-English goal & roadmap breakdowns (with post-goal remaining balance math), stress testing, and Marketplace preference integration. |
| `/auth` | Real **Supabase Auth** sign-in with **Google OAuth** and **Email Magic Link / 6-digit OTP**, automatic guest Marketplace preference merge, and private-by-default workspaces. |
| `/reports` & `/reports/[slug]` | Owner reports list, Docs-style sharing controls (`Private`, `Restricted` by email, `Public`), exportable branded PDF reports (`@react-pdf/renderer`), and 1-on-1 Cal.id advisor handoff. |
| `/admin` | Protected Admin Dashboard (`divyam096@gmail.com` primary admin + dynamic **Admin Access Management** to add/remove other admins), representative/Cal.id roster management, global planning defaults, and catalog/social-impact flags. |

---

## Tech Stack

- **Framework:** Next.js 15 (App Router, Turbopack dev server), React 19, TypeScript
- **Styling & Brand:** Tailwind CSS v3 + ZeroInvest v2 Design System (`Cabinet Grotesk`, `Satoshi`, `Azeret Mono`, Deep Royal Purple `#2D1B4E` + crisp white canvas)
- **Backend & Auth:** Supabase (PostgreSQL, Row Level Security, `@supabase/ssr` Auth with Google OAuth & Email Magic Link/OTP)
- **AI Planning Engine:** Deterministic ZeroInvest allocation & stress-test engine (`src/engine/`) + OpenRouter AI Planner Assistant (`ZEROINVEST_MODE=prod|dev`)
- **Charts & PDF:** Recharts (NAV / index history charts) and `@react-pdf/renderer` (branded downloadable plan PDFs)
- **Testing:** Vitest + React Testing Library (unit/component tests) and Playwright (E2E)

---

## Local Development Setup

### Prerequisites
- Node.js `v22+`
- `pnpm`

### 1. Install Dependencies
```bash
pnpm install
```

### 2. Configure `.env.local`
Copy `.env.example` to `.env.local` and fill in your keys:
```bash
cp .env.example .env.local
```

Key variables in `.env.local`:
```env
# Supabase (Settings -> API Keys)
NEXT_PUBLIC_SUPABASE_URL=https://<project-ref>.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=<publishable-or-anon-key>
SUPABASE_URL=https://<project-ref>.supabase.co
SUPABASE_ANON_KEY=<publishable-or-anon-key>
SUPABASE_SERVICE_ROLE_KEY=<sb_secret_...-or-service-role-key>

# AI Planner Mode: 'prod' (OpenRouter live) | 'dev' (ZeroInvest philosophy heuristic)
ZEROINVEST_MODE=prod
OPENROUTER_API_KEY=<your-openrouter-api-key>
OPENROUTER_MODEL=google/gemini-2.5-flash

# Representative Booking & Primary Admin
DEFAULT_CAL_ID_URL=https://cal.id/divyam/discovery-call
ADMIN_EMAILS=divyam096@gmail.com
```

### 3. Run the Dev Server
```bash
pnpm dev
```
Open `http://localhost:3000`.

### 4. Available Scripts
| Command | Description |
| --- | --- |
| `pnpm dev` | Starts Next.js 15 dev server with `--turbopack` |
| `pnpm build` / `pnpm start` | Production build and server |
| `pnpm typecheck` | Runs `tsc --noEmit` |
| `pnpm lint` | Runs Next.js ESLint |
| `pnpm test:unit` | Runs Vitest unit & component test suite |
| `pnpm test:e2e` | Runs Playwright end-to-end tests |
| `pnpm ingest:partners` | Rebuilds `src/data/verified-offerings.json` from partner files |
| `pnpm sync:mf` | Refreshes live AMFI Mutual Fund NAVs |
| `pnpm db:seed` | Upserts `src/data/verified-offerings.json` into Supabase `public.offerings` |

---

## Authentication & Admin Access

- **Supabase Auth (`@supabase/ssr`):**
  - `src/middleware.ts` refreshes user sessions on incoming requests.
  - `src/app/auth/callback/route.ts` handles PKCE code exchange for both **Sign in with Google** and **Email Magic Links**.
  - All protected API routes verify sessions server-side via `supabase.auth.getUser()`.
- **Google OAuth Setup:**
  1. In Google Cloud Console, create a **Web application** OAuth 2.0 Client ID with Authorized Redirect URI `https://<project-ref>.supabase.co/auth/v1/callback`.
  2. In **Supabase → Authentication → Sign In / Providers → Google**, enable Google and paste your Client ID and Client Secret.
  3. In **Supabase → Authentication → URL Configuration**, add `http://localhost:3000/auth/callback` and `https://<your-vercel-domain>/auth/callback` to **Redirect URLs**.
- **Admin Management:**
  - `divyam096@gmail.com` is the protected primary admin.
  - Additional admin emails can be added or removed anytime inside `/admin` (**Admin Access Management**), persisted in `public.platform_settings.admin_emails`.

---

## Database, Migrations & Weekly Data Sync

- **Schema & RLS Migrations:** Located in `supabase/migrations/`:
  - `0001_zeroinvest_init.sql` — Core tables (`offerings`, `user_preferences`, `plans`, `report_shares`, `representatives`, `platform_settings`) and RLS policies.
  - `0002_admin_emails.sql` — Dynamic `admin_emails` support in `platform_settings` and `public.is_zeroinvest_admin()`.
- **Health Check:** `GET /api/health/supabase` returns live connection status and table row counts.
- **Weekly Data Pipeline & Automation:** See **[DataPipeline.md](./DataPipeline.md)** for the complete workflow syncing new files from Google Drive (`Partners Data`) into Supabase via a weekly Antigravity scheduled automation.

---

## Project Structure

```text
├── public/
│   ├── logos/              # ZeroInvest v2 SVG & PNG brand marks
│   └── partners/           # 11 verified partner logos extracted from pitch deck
├── scripts/
│   ├── ingest/             # Partner ingestion & AMFI MF NAV sync scripts
│   └── seed-supabase.ts    # Idempotent Supabase offerings seeder
├── src/
│   ├── app/                # Next.js App Router pages & API routes
│   ├── components/         # UI primitives, Marketplace, Planner, Report, Admin
│   ├── contracts/          # Zod schemas, domain types, API client contracts
│   ├── data/               # verified-offerings.json & price-history-index.json
│   ├── engine/             # ZeroInvest allocation, roadmap, & AI prompt engine
│   ├── lib/supabase/       # Browser & server @supabase/ssr clients
│   ├── server/             # Env loader, repository, market data, PDF renderer
│   └── styles/             # ZeroInvest v2 tokens.css & globals.css
├── supabase/migrations/    # Postgres schema & RLS migrations
├── tests/                  # Unit (Vitest) & E2E (Playwright) tests
├── DataPipeline.md         # Partners Data -> Supabase sync & weekly automation
└── ZeroInvest_Philosophy.md
```

---

## References & Brand Identity

- **Investment Philosophy & Spec:** [ZeroInvest_Philosophy.md](./ZeroInvest_Philosophy.md)
- **Data Pipeline & Weekly Sync:** [DataPipeline.md](./DataPipeline.md)
- **Offerings Reference Deck:** [ZeroInvest_Offerings_Pitch_Deck.pdf](https://drive.google.com/file/d/1Tnw5ik0s1oI6qi_K2gpDpt5v-sLS_mnQ/view?usp=drivesdk)
- **Design System & Brand Identity (v2.0):** [divyam96/zeroinvest-design](https://github.com/divyam96/zeroinvest-design) (derived from a custom project in [SuperDesign](https://superdesign.dev/))

## Regulatory & Distributor Credentials

**Divyam Shah**, the owner of this repository, is a **NISM-certified** distributor of financial products, registered with **APMI** (`APRN10206`) and **AMFI** (`ARN-376061`).

*Disclaimer: Investing involves risk. Past performance does not guarantee future results.*
