# ZeroInvest — Project Plan & Parallel Execution Blueprint

> **Purpose:** Lock technology/framework choices, define inter-module specifications (contracts), and organize the ZeroInvest Platform into modular components that parallel coding agents can build and integrate cleanly.

- **Upstream Sources:** `PDP.md` (`APPROVED`) + `UEP.md` (`APPROVED`) + `ZeroInvest_Philosophy.md` + `zeroinvest-brand` skill (`divyam96/zeroinvest-design`)
- **Status:** `APPROVED`

---

## 1. Confirmed Tech Stack & Frameworks

*Confirm or override every `PROPOSED` layer before starting Wave 0.*

| Layer | Choice | Rationale / Fit for PDP & UEP | Status |
| --- | --- | --- | --- |
| **Language / Runtime** | `TypeScript / Node.js 22` | Shared types across UI, API routes, financial engine, and ingestion scripts | `CONFIRMED` |
| **Frontend / UI** | `Next.js (App Router) + React + Tailwind CSS` | SSR for open Marketplace (`S5`) and shared Reports (`S7`); native integration with `divyam96/zeroinvest-design` (`tokens.css`, `tailwind.preset.js`), `lucide-react` (1.5px icons), and `recharts` (flat brand charts) | `CONFIRMED` |
| **Backend / API** | `Next.js Route Handlers + Zod` | Single deployable app for V1; keeps OpenRouter keys server-side and validates all API boundaries at runtime | `CONFIRMED` |
| **Database / Storage** | `Supabase (PostgreSQL + RLS)` | User-confirmed; stores `Partners Data` offerings, synced Centricity/NJ Mutual Funds, user plans, Docs-style `report_shares` permissions, and Admin representative config | `CONFIRMED` |
| **Auth / Identity** | `Supabase Auth (Google OAuth + Email OTP / Magic Link)` | Enforces mandatory login for Planner (`S2a`), email verification for Restricted Reports (`S7`), and Admin role gating (`S8`) via PostgreSQL RLS | `CONFIRMED` |
| **AI & External Services** | `OpenRouter API` + `Cal.id` + `AMFI NAVAll.txt / MFAPI` + `@react-pdf/renderer` | User-confirmed OpenRouter (AI instrument selection with deterministic fallback) & Cal.id (`https://cal.id/divyam/discovery-call` default); AMFI/MFAPI for reliable MF NAV updates; serverless brand-compliant PDF export | `CONFIRMED` |
| **Testing & QA** | `Vitest + Playwright` | Vitest for financial math, Social Impact tie-breaker & contract tests; Playwright for all 4 UEP E2E journeys and state matrix | `CONFIRMED` |
| **Package / Repo Tooling** | `pnpm` (single Next.js repo with strict folder boundaries) | Zero monorepo overhead for V1 while maintaining clean non-overlapping agent write scopes | `CONFIRMED` |

---

## 2. Repository & Architecture Overview

```
ZeroInvest-dev/
├── PDP.md
├── UEP.md
├── PROJECT_PLAN.md
├── ZeroInvest_Philosophy.md
├── .agents/skills/
│   ├── vibe-coding-workflow/
│   └── zeroinvest-brand/
├── supabase/
│   └── migrations/           # Postgres schema + RLS policies (Wave 0)
├── scripts/
│   └── ingest/               # Google Drive Partners Data parser + AMFI/MFAPI sync (M2)
├── src/
│   ├── contracts/            # Shared Zod schemas, TS types, API contracts & mocks (Wave 0)
│   ├── styles/               # ZeroInvest v2.0 tokens.css + brand logos (Wave 0)
│   ├── engine/               # Deterministic ZeroInvest math, Basic Needs, Social Impact & OpenRouter (M1)
│   ├── server/               # Supabase queries, PDF builder, API route services (M2)
│   ├── app/
│   │   ├── api/              # Next.js Route Handlers implementing C2 (M2)
│   │   ├── auth/             # S2a Sign Up / Log In Gate (M3)
│   │   ├── planner/          # S2 Intake, S3 3-Tier Plan, S4 Tier Drawer (M3)
│   │   ├── reports/          # S7 Personalised Report, Share URL & PDF (M3)
│   │   ├── marketplace/      # S5 Open Marketplace & S6 Compare (M4)
│   │   └── admin/            # S8 Admin Representative & Platform Config (M4)
│   └── components/
│       ├── ui/               # Shared ZeroInvest brand primitives (Wave 0)
│       ├── planner/          # Planner & Tier Drawer UI components (M3)
│       ├── report/           # Report, Share Permissions & Cal.id components (M3)
│       ├── marketplace/      # Marketplace filters, cards & comparison table (M4)
│       └── admin/            # Admin forms & representative roster (M4)
└── tests/
    ├── unit/                 # Engine & contract tests
    └── e2e/                  # Playwright UEP Journeys 1–4
```

### Cross-Cutting Conventions

- **Error Format:** `{ code: string, message: string, details?: Record<string, unknown>, retryable: boolean }` across all API routes and engine calls.
- **Validation:** Zod runtime schema validation at every API boundary, ingestion pipeline step, and Planner form submission.
- **Config / Secrets:** `.env.example` + typed server env loader (`SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `OPENROUTER_API_KEY`, `DEFAULT_CAL_ID_URL`); zero hardcoded secrets.
- **Brand & Copy Rule:** Every UI surface and PDF strictly adheres to `zeroinvest-brand` v2.0 (Deep Royal Purple `#2D1B4E` playful educational energy, Crisp White `#FFFFFF` data canvas, tabular `₹` in `Azeret Mono`, lively friendly educational copy, mandatory risk disclaimer).

---

## 3. Inter-Module Contracts & Specifications (Contract-First)

*Parallel agents build against these exact interfaces. Changes require coordinator sign-off and updates across producer/consumer modules.*

### Contract C1: Shared Domain Models & Validation Schemas

- **Location:** `src/contracts/domain.ts`
- **Producer / Owner:** `Wave 0 (Foundation)`
- **Consumers:** `M1 (Engine)`, `M2 (Server & Ingest)`, `M3 (Planner & Report UI)`, `M4 (Marketplace & Admin UI)`
- **Schema / Interface Summary:**

```typescript
export type TierId = 1 | 2 | 3; // 1: The Vault, 2: Steady Cruise, 3: Growth Turbo
export type GoalBucket = 'BASIC_NEEDS' | 'BUCKET_A_MILESTONE' | 'BUCKET_B_LIFESTYLE' | 'BUCKET_C_WEALTH';
export type InstrumentType =
  | 'PP_MLD' | 'SINGLE_STOCK_MLD' | 'SOCIAL_IMPACT_DEBT' | 'DEBT_PMS_AIF'
  | 'SIF' | 'MUTUAL_FUND' | 'REAL_ASSETS_INFRA' | 'COMMODITIES'
  | 'PERFORMING_CREDIT' | 'EQUITY_PMS_AIF' | 'GLOBAL_USD';
export type ShareAccessMode = 'PRIVATE' | 'RESTRICTED' | 'PUBLIC';

export interface Offering {
  id: string;
  name: string;
  partner: string;
  tier: TierId;
  instrumentType: InstrumentType;
  currency: 'INR' | 'USD';
  minTicket: number;
  expectedReturnMin: number;
  expectedReturnMax: number | null;
  historicalReturns: { y1?: number; y3?: number; y5?: number; si?: number };
  lockinMonths: number;
  liquidityNote: string;
  riskLevel: 'ZERO_LOWEST' | 'NEAR_ZERO' | 'MODERATE_CREDIT' | 'HIGH';
  feeSummary: string;
  taxSummary: string;
  isMldPreferred: boolean;
  isSocialImpact: boolean; // true for Northern Arc & future social-impact funds
  mfDistributionChannel?: 'CENTRICITY' | 'NJ' | 'BOTH';
  amfiSchemeCode?: string;
  asOfDate: string; // ISO date string
  verifiedSource: string;
  isActive: boolean;
}

export interface UserFinanceProfile {
  investableCapitalInr: number;
  existingSafeReservesInr: number;
  basicNeedsSecured: boolean;
  monthlyInvestableInr: number;
  riskComfort: 'CONSERVATIVE' | 'BALANCED' | 'GROWTH';
  isNri: boolean;
  isAccredited: boolean;
  allowTier3Acceleration: boolean;
  tier3AccelerationCapPct?: number; // conscious user opt-in
}

export interface LifeGoal {
  id: string;
  title: string;
  category: 'BASIC_NEEDS' | 'EDUCATION' | 'WEDDING' | 'HOME' | 'TRAVEL' | 'FI' | 'ENTREPRENEURSHIP' | 'WEALTH';
  bucket: GoalBucket;
  costTodayInr: number;
  targetYear: number;
}

export interface TierAllocation {
  tier: TierId;
  label: string;
  allocatedInr: number;
  expectedReturnMin: number;
  expectedReturnMax: number | null;
  instruments: Array<{
    offeringId: string;
    allocatedInr: number;
    selectionMode: 'AI_OPENROUTER' | 'RULE_BASED' | 'USER_PREFERENCE';
    rationale: string; // lively, friendly plain-English explanation
    badges: Array<'PREFERRED_MLD' | 'SOCIAL_IMPACT_PRIORITY' | 'USER_PREFERENCE' | 'BASIC_NEEDS_RESERVE'>;
  }>;
}

export interface ZeroInvestPlan {
  id: string;
  userId: string;
  profile: UserFinanceProfile;
  goals: LifeGoal[];
  inflationRate: number;
  basicNeedsReserveInr: number;
  tiers: TierAllocation[];
  roadmapEvents: Array<{
    year: number;
    type: 'MATURITY' | 'HARVEST_SURPLUS' | 'RECOVER_SEED' | 'GOAL_FUNDED' | 'REVIEW';
    title: string;
    summary: string;
    estimatedValueInr?: number;
  }>;
  updatedAt: string;
}

export interface ReportShareConfig {
  reportId: string;
  shareSlug: string;
  accessMode: ShareAccessMode; // defaults to 'PRIVATE'
  allowedEmails: string[];
}

export interface Representative {
  id: string;
  name: string;
  email: string;
  calIdUrl: string; // default: https://cal.id/divyam/discovery-call
  isDefault: boolean;
  isActive: boolean;
}
```

### Contract C2: Platform HTTP JSON API

- **Boundary:** `M2 (Next.js API Routes)` ⇄ `M3 (Planner & Report UI)` & `M4 (Marketplace & Admin UI)`
- **Transport:** `HTTP JSON` (authenticated via Supabase session cookie where required)
- **Endpoints:**
  - `GET /api/offerings` *(Public)* — Query filters (`tier`, `risk`, `maxMinTicket`, `maxLockinMonths`, `instrumentType`, `partner`, `socialImpactOnly`, `q`) → `{ offerings: Offering[], total: number }`
  - `GET /api/preferences` & `PUT /api/preferences` *(Auth required)* — Sync/merge guest Marketplace preferences (`preferredOfferingIds`, `preferredInstrumentTypes`, `preferredPartners`)
  - `POST /api/plans/compute` *(Auth required)* — Request: `{ profile, goals, preferences, useAi: boolean }` → Response: `{ plan: ZeroInvestPlan, aiFallbackUsed: boolean }`
  - `GET /api/plans/current` & `PUT /api/plans/current` *(Auth required)* — Load or save user's active plan
  - `GET /api/reports/:slug` *(Public / Restricted / Private enforced)* — Returns read-only report payload or `401`/`403`
  - `PUT /api/reports/:id/share` *(Owner Auth required)* — Updates `accessMode` and `allowedEmails`
  - `GET /api/reports/:id/pdf` *(Owner or authorized viewer)* — Streams downloadable ZeroInvest brand PDF
  - `GET /api/representatives` *(Public)* — Returns active representatives & default Cal.id URL
  - `GET/POST/PATCH/DELETE /api/admin/representatives` & `GET/PATCH /api/admin/settings` *(Admin Auth required)* — Manage representatives, global defaults, and social-impact catalog flags
- **Mockability:** Wave 0 exports `src/contracts/mocks.ts` implementing a typed in-memory `C2` client seeded with representative deck offerings + sample Centricity/NJ Mutual Funds so `M3` and `M4` build and test completely independently of `M2`.

### Contract C3: Financial Engine & AI Selector Interface

- **Location:** `src/contracts/engine.ts`
- **Boundary:** `M1 (Engine)` ⇄ `M2 (API Routes)`
- **Methods:**
  - `computeDeterministicPlan(profile, goals, offerings, preferences, inflationRate)` → `ZeroInvestPlan` (instant `<100ms`, enforces Basic Needs Tier 1 ring-fencing, MLD preference, Northern Arc `isSocialImpact` `±0.5%` tie-breaker, `lockin_mismatch`, and projected roadmap)
  - `enhancePlanWithOpenRouter(deterministicPlan, eligibleOfferings, preferences)` → `{ plan: ZeroInvestPlan, aiFallbackUsed: boolean }` (bounded JSON output validated via Zod; falls back cleanly to `deterministicPlan` on timeout/error)

---

## 4. Parallelizable Module Specifications

### Module M1: ZeroInvest Financial & AI Selection Engine

- **Agent Role:** `Domain & AI Systems Engineer`
- **PDP & UEP Coverage:** `PDP Pillars 1 & 2`; `ZeroInvest_Philosophy.md` math; Basic Needs safeguard; conscious Tier 3 −30% stress test; MLD preference; Northern Arc Social Impact Priority; OpenRouter selection + fallback.
- **Owned Paths (Write Scope):** `src/engine/**`, `tests/unit/engine/**`
- **Exposes Contracts:** `C3`
- **Consumes Contracts:** `C1`
- **Standalone Verification (DoD):**
  - Vitest suite verifying `future_need`, `required_return`, `floor`, `surplus`, `lockin_mismatch`, `< ₹1L` MF tier splitting, Basic Needs ring-fencing, Northern Arc `isSocialImpact` tie-breaker (`±0.5%`), and OpenRouter timeout fallback.

### Module M2: Data Ingestion, MF Sync & Backend APIs

- **Agent Role:** `Backend & Data Pipeline Engineer`
- **PDP & UEP Coverage:** `PDP Pillars 1–5`; Google Drive `Partners Data` + `ZeroInvest_Offerings_Pitch_Deck.pdf` ingestion into Supabase; AMFI/MFAPI sync for Centricity & NJ Mutual Funds; RLS-backed API routes & PDF generator.
- **Owned Paths (Write Scope):** `scripts/ingest/**`, `src/server/**`, `src/app/api/**`, `tests/unit/server/**`
- **Exposes Contracts:** `C2`
- **Consumes Contracts:** `C1`, `C3`
- **Standalone Verification (DoD):**
  - Ingestion script parses `Partners Data` & deck offerings cleanly, strictly skipping PMS/AIF entries missing verified metrics, and tags Northern Arc `isSocialImpact = true`.
  - Contract conformance tests for every `C2` route including `PRIVATE`/`RESTRICTED`/`PUBLIC` report access checks and Admin `403` enforcement.

### Module M3: Planner, Auth Gate & Report UI

- **Agent Role:** `Frontend Experience Engineer (Planner & Reports)`
- **PDP & UEP Coverage:** `UEP Surfaces S1, S2a, S2, S3, S4, S7`; Journeys 1, 2 & 3; Guest-to-Signed-In preference carryover; playful educational copy & `zeroinvest-brand` v2.0 styling.
- **Owned Paths (Write Scope):** `src/app/page.tsx`, `src/app/auth/**`, `src/app/planner/**`, `src/app/reports/**`, `src/components/planner/**`, `src/components/report/**`
- **Exposes Contracts:** Planner, Auth & Report routes
- **Consumes Contracts:** `C1`, `C2` *(via mock adapter during Wave 1)*
- **Mock / Isolation Strategy:** Uses `src/contracts/mocks.ts` until Wave 2 integration.
- **Standalone Verification (DoD):**
  - Component & state tests covering Empty, Loading, Partial/Fallback, Error, and Destructive/Undo states across `S2a`, `S2`, `S3`, `S4`, and `S7`.
  - Typecheck + production build passes cleanly.

### Module M4: Open Investment Explorer Marketplace & Admin UI

- **Agent Role:** `Frontend Experience Engineer (Marketplace & Admin)`
- **PDP & UEP Coverage:** `UEP Surfaces S5, S6, S8`; Journeys 1 & 4; cross-category filters & comparison table; guest local preference persistence; Admin representative/Cal.id & social-impact management.
- **Owned Paths (Write Scope):** `src/app/marketplace/**`, `src/app/admin/**`, `src/components/marketplace/**`, `src/components/admin/**`
- **Exposes Contracts:** Marketplace, Comparison & Admin routes
- **Consumes Contracts:** `C1`, `C2` *(via mock adapter during Wave 1)*
- **Mock / Isolation Strategy:** Uses `src/contracts/mocks.ts` until Wave 2 integration.
- **Standalone Verification (DoD):**
  - Component tests verifying cross-category filtering (`< ₹1L` to `₹1 Cr+`), 2–4 item side-by-side compare, guest preference storage, and Admin representative CRUD validation.
  - Typecheck + production build passes cleanly.

---

## 5. Editable Execution Sequence (Waves & Dependencies)

```
Wave 0 (Sequential Foundation)
  └─ Next.js + Tailwind + zeroinvest-design tokens/logos + Supabase migrations
     + Contracts (C1, C2, C3, mocks.ts) + Shared UI primitives + Test harness
       │
       ├──► Wave 1A (Parallel): Module M1 (Financial Engine + OpenRouter Selector)
       ├──► Wave 1B (Parallel): Module M2 (Partners Data Ingest + MF Sync + API + PDF)
       ├──► Wave 1C (Parallel): Module M3 (S1/S2a/S2/S3/S4/S7 Planner & Report UI)
       └──► Wave 1D (Parallel): Module M4 (S5/S6 Open Marketplace & S8 Admin UI)
                │
                ▼
Wave 2 (Integration & E2E Wiring)
  └─ Swap mock adapters for live Supabase/OpenRouter/AMFI APIs; run Playwright
     E2E tests for UEP Journeys 1–4 + Docs-style Report Sharing permissions
       │
       ▼
Wave 3 (UEP Polish, Brand Audit & Release Gate)
  └─ zeroinvest-brand v2.0 visual & playful educational copy audit, mobile &
     WCAG AA accessibility pass, State Matrix audit, full regression green
```

| Wave | Work Items | Depends On | Parallelizable? | Exit Gate |
| --- | --- | --- | --- | --- |
| **Wave 0** | `Next.js + Brand Tokens + Supabase Schema/RLS + Contracts C1/C2/C3 + Mocks` | `None` | No (Foundation) | `pnpm typecheck && pnpm build && Vitest boots` |
| **Wave 1** | `M1 (Engine), M2 (Ingest/API/PDF), M3 (Planner/Report UI), M4 (Marketplace/Admin UI)` | `Wave 0` | **Yes (4 agents)** | `Each module passes standalone unit/component/contract tests` |
| **Wave 2** | `Live Integration + Partners Data Seed + Playwright E2E Journeys 1–4` | `Wave 1` | Partial | `All 4 UEP journeys & RLS permission checks pass E2E` |
| **Wave 3** | `Brand/Copy Audit + State Matrix + Mobile/A11y + Regression` | `Wave 2` | Partial | `All PDP/UEP sign-offs, disclaimers & tests green` |

---

## 6. Agent Execution & Merge Rules

1. **Strict Ownership:** Agents only edit files inside their assigned `Owned Paths` plus their own test directory.
2. **Contract Freeze During Waves:** If a module discovers a needed change to `C1`, `C2`, or `C3`, it flags the coordinator rather than silently editing `src/contracts/**`.
3. **Brand Enforcement:** Every UI and PDF agent must load `.agents/skills/zeroinvest-brand/SKILL.md` before writing components or copy.
4. **Definition of Done per Module:** Code compiles, lints, passes module tests, and includes a concise integration note.

---

## Launch Gate

- [x] Frameworks in Section 1 confirmed?
- [x] Module boundaries & file ownership non-overlapping?
- [x] Contracts in Section 3 concrete enough for independent builds?
- [x] Execution sequence in Section 5 ordered the way you want?
