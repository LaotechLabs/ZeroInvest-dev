# ZeroInvest — Execution & Parallel Agent Briefs (PROMPTS)

> **Purpose:** Ready-to-dispatch prompts and parallel subagent briefs for building the ZeroInvest Platform from our `APPROVED` `PDP.md`, `UEP.md`, and `PROJECT_PLAN.md`.

- **Upstream Sources:** `PDP.md` (`APPROVED`), `UEP.md` (`APPROVED`), `PROJECT_PLAN.md` (`APPROVED`), `ZeroInvest_Philosophy.md`, and `.agents/skills/zeroinvest-brand/SKILL.md`.
- **Rule:** Execute Wave 0 sequentially first, then launch Wave 1A–1D in parallel with strict non-overlapping `Owned Paths`, followed by Wave 2 integration and Wave 3 brand/UEP polish.
- **Status:** `READY TO DISPATCH`

---

## Coordinator Kickoff Prompt (Paste in `ZeroInvest-dev` Workspace)

```
Read PDP.md, UEP.md, PROJECT_PLAN.md, PROMPTS.md, ZeroInvest_Philosophy.md, and .agents/skills/zeroinvest-brand/SKILL.md.

1. First commit and push our approved planning docs (PDP.md, UEP.md, PROJECT_PLAN.md, PROMPTS.md, and .agents/skills/zeroinvest-brand/SKILL.md) to origin/main on LaotechLabs/ZeroInvest-dev, and sync the updated SKILL.md to divyam96/zeroinvest-design.
2. Execute Wave 0 (Foundation, Next.js + Tailwind + zeroinvest-design tokens/logos, Supabase migrations & RLS, Contracts C1/C2/C3 + mocks.ts, shared UI primitives, and Vitest/Playwright harness) and verify pnpm typecheck && pnpm build.
3. Dispatch Wave 1A (M1), Wave 1B (M2), Wave 1C (M3), and Wave 1D (M4) in parallel using the briefs in PROMPTS.md.
4. Once Wave 1 finishes, run Wave 2 (live integration + Google Drive Partners Data ingestion + Playwright E2E) and Wave 3 (zeroinvest-brand visual & playful educational copy audit).
```

---

## Wave 0 Brief: Sequential Foundation & Contracts

- **Owner:** Coordinator (or single Foundation Subagent)
- **Write Scope:** Project root configs, `supabase/migrations/**`, `src/contracts/**`, `src/styles/**`, `src/components/ui/**`, `public/logos/**`
- **Exit Gate:** `pnpm typecheck && pnpm build && pnpm test:unit` pass cleanly.

```
You are executing Wave 0 (Sequential Foundation) of PROJECT_PLAN.md for the ZeroInvest Platform.

Read PROJECT_PLAN.md, PDP.md, UEP.md, and .agents/skills/zeroinvest-brand/SKILL.md first.

Deliverables:
1. Scaffold Next.js (App Router, TypeScript, Tailwind CSS, pnpm) in the repo root without overwriting existing docs or .agents/.
2. Pull tokens/tokens.css, tokens/tailwind.preset.js, and SVG/PNG logos from divyam96/zeroinvest-design into src/styles/, tailwind.config.ts, and public/logos/. Configure Fontshare imports (Cabinet Grotesk, Satoshi, Azeret Mono).
3. Author Supabase SQL migration(s) in supabase/migrations/ covering:
   - offerings (including is_mld_preferred, is_social_impact, mf_distribution_channel, amfi_scheme_code, as_of_date, verified_source)
   - user_preferences
   - plans
   - report_shares (with RLS policies enforcing PRIVATE owner-only, RESTRICTED allowed_emails check against authenticated user email, and PUBLIC read-only access)
   - representatives (seeded with https://cal.id/divyam/discovery-call as active default)
   - platform_settings (admin-only write RLS)
4. Implement frozen Contract files with Zod schemas + TypeScript types:
   - src/contracts/domain.ts (Contract C1)
   - src/contracts/api.ts & src/contracts/errors.ts (Contract C2)
   - src/contracts/engine.ts (Contract C3)
   - src/contracts/mocks.ts (realistic in-memory C2 mock adapter seeded with offerings from ZeroInvest_Offerings_Pitch_Deck.pdf, Northern Arc social-impact offerings, and sample Centricity/NJ Mutual Funds across Tiers 1–3)
5. Build shared ZeroInvest v2.0 UI primitives in src/components/ui/ (Sticky 96px Header, Royal Hero shell, 40px Data Card, Pill Buttons, Tabular INR Formatter, Status/Rationale Badges, Mandatory Risk Disclaimer Footer).
6. Configure Vitest + Playwright + .env.example and verify `pnpm typecheck`, `pnpm build`, and `pnpm test:unit` all succeed.
```

---

## Wave 1A Brief: Module M1 — Financial & AI Selection Engine

- **Role:** `Domain & AI Systems Engineer`
- **Owned Paths:** `src/engine/**`, `tests/unit/engine/**` *(do not edit `src/contracts/**` or UI folders)*

```
You own Module M1 (ZeroInvest Financial & AI Selection Engine) per PROJECT_PLAN.md.

Read ZeroInvest_Philosophy.md, PDP.md, and src/contracts/{domain,engine,errors}.ts.

Deliverables inside src/engine/** and tests/unit/engine/**:
1. Implement deterministic financial formulas from ZeroInvest_Philosophy.md: future_need, required_return, floor, surplus, lockin_mismatch, and goal-to-tier routing across Tiers 1, 2, and 3.
2. Implement Basic Needs Foundation safeguard: if profile.basicNeedsSecured is false, ring-fence a Basic Needs Foundation reserve in Tier 1 (The Vault) before routing capital to higher tiers.
3. Implement Conscious Tier 3 Acceleration: allow bounded Tier 3 allocation for longer-horizon Milestone Foundational Needs (>= 5 years) only when profile.allowTier3Acceleration is true (after basic needs are ring-fenced), computing a -30% Year-1 stress preview.
4. Implement Instrument Matching & Priority Rules:
   - Support < ₹1 Lakh portfolios seamlessly via Tier 1, Tier 2, and Tier 3 Mutual Funds.
   - Prefer Principal-Protected MLDs (isMldPreferred = true) for eligible >= ₹1 Lakh Tier 1 / Tier 2 slots where lockinMonths <= goal horizon.
   - Enforce Social Impact Priority: when choosing between eligible debt/credit offerings within +/- 0.5% expected return, prioritize isSocialImpact = true (e.g., Northern Arc) and attach the SOCIAL_IMPACT_PRIORITY badge.
   - Respect user Marketplace preferences (preferredOfferingIds, preferredInstrumentTypes, preferredPartners) while flagging any min-ticket or lock-in mismatch.
5. Generate the projected Step 5 Monitoring & Rebalancing Roadmap (MATURITY, HARVEST_SURPLUS, RECOVER_SEED, GOAL_FUNDED, REVIEW checkpoints).
6. Implement enhancePlanWithOpenRouter() using server env OPENROUTER_API_KEY: validate JSON output with Zod, write lively, friendly, playful educational rationales explaining how each picked instrument works, and fall back cleanly in <100ms to deterministic selection if OpenRouter errors or times out.
7. Write comprehensive Vitest unit tests covering every rule above.
```

---

## Wave 1B Brief: Module M2 — Partners Data Ingestion, MF Sync, API & PDF

- **Role:** `Backend & Data Pipeline Engineer`
- **Owned Paths:** `scripts/ingest/**`, `src/server/**`, `src/app/api/**`, `tests/unit/server/**`

```
You own Module M2 (Data Ingestion, MF Sync, Backend APIs & PDF Export) per PROJECT_PLAN.md.

Read PDP.md, PROJECT_PLAN.md, .agents/skills/zeroinvest-brand/SKILL.md, and src/contracts/{domain,api,engine,errors}.ts.

Deliverables inside scripts/ingest/**, src/server/**, src/app/api/**, and tests/unit/server/**:
1. Build the Google Drive `Partners Data` + `ZeroInvest_Offerings_Pitch_Deck.pdf` ingestion pipeline in scripts/ingest/:
   - Include every product from ZeroInvest_Offerings_Pitch_Deck.pdf.
   - Parse PMS/AIF partner sheets and Centricity & NJ Mutual Fund lists from `Partners Data`, strictly excluding any PMS/AIF lacking verified accurate metrics.
   - Tag Northern Arc offerings with isSocialImpact = true and record asOfDate + verifiedSource on every row.
2. Build the reliable Mutual Fund NAV/metadata sync job (AMFI NAVAll.txt primary + MFAPI backfill) scoped strictly to the Centricity & NJ Mutual Fund schemes in Supabase.
3. Implement all Contract C2 Next.js Route Handlers in src/app/api/** with Zod validation, Supabase Auth session checks, Docs-style Report Sharing enforcement (PRIVATE / RESTRICTED email check / PUBLIC), and Admin role verification.
4. Implement the brand-compliant PDF generator (`GET /api/reports/:id/pdf`) using @react-pdf/renderer with Manrope + JetBrains Mono tabular INR formatting, Royal Purple header anchor, crisp white data tables, projected roadmap, and mandatory risk disclaimer.
5. Write Vitest contract & permission conformance tests in tests/unit/server/**.
```

---

## Wave 1C Brief: Module M3 — Planner, Auth Gate & Report UI

- **Role:** `Frontend Experience Engineer (Planner & Reports)`
- **Owned Paths:** `src/app/page.tsx`, `src/app/auth/**`, `src/app/planner/**`, `src/app/reports/**`, `src/components/planner/**`, `src/components/report/**`

```
You own Module M3 (Home, Auth Gate, ZeroInvest Planner & Personalised Report UI) per PROJECT_PLAN.md and UEP.md.

Read UEP.md, .agents/skills/zeroinvest-brand/SKILL.md, and src/contracts/{domain,api,mocks}.ts before writing any UI or copy.

Voice & Brand Mandate:
- Enforce Deep Royal Purple (#2D1B4E) for hero/anchors and Crisp White (#FFFFFF) + Soft (#FAF8FD) for planning/data surfaces.
- Use a lively, friendly, playfully educational tone: lead with "Beat markets passively — treat your funds like an FD and get your financial needs sorted" (marketing lens) and "Secure your foundation first, then move upwards" (investing lens). Keep explainers punchy, human, and never dry or textbook-heavy.

Deliverables:
1. S1 Home (`src/app/page.tsx`): Royal Hero + playful 3-tier overview ("The Vault", "Steady Cruise", "Growth Turbo") + dual CTAs (Start My ZeroInvest Plan & Explore Marketplace).
2. S2a Auth Gate (`src/app/auth/**`): Mandatory calm Sign Up / Log In gate (Google OAuth + Email OTP/Magic Link) before Planner access; automatically merges guest Marketplace preferences from localStorage on login.
3. S2 Planner Intake (`src/app/planner/**`): Jargon-free intake (finances, Basic Needs Foundation check, monthly savings, risk comfort, life goals, and conscious Tier 3 acceleration opt-in with -30% downside stress preview + "Try an example profile" + 5s Undo toast on goal removal).
4. S3 & S4 My ZeroInvest Plan + Tier Instrument Drawer: 3 clickable Tier cards showing allocated ₹ (Azeret Mono) and expected return; clicking opens S4 revealing selected underlying instruments, playful educational explainers on MLDs/MFs/credit, rationale badges (Preferred MLD, Social Impact Priority, User Preference, Basic Needs Reserve), and direct "Customize in Marketplace" bridge. Includes Step 5 interactive projected maturity & seed-recovery roadmap.
5. S7 Personalised Report & Handoff (`src/app/reports/**`): Full Passive Investment Plan preview, Export PDF button, Docs-style Share Permissions modal (Private default, Restricted by email ID, Public with privacy confirmation), read-only Shared Report Viewer route, and Connect with a Representative (Cal.id booking embed + new-tab fallback + one-click grant report view to representative).
6. Cover every Empty, Loading, Partial/Fallback, Error, and Destructive state in UEP.md Section 5. Verify `pnpm typecheck` and `pnpm build`.
```

---

## Wave 1D Brief: Module M4 — Open Marketplace & Admin UI

- **Role:** `Frontend Experience Engineer (Marketplace & Admin)`
- **Owned Paths:** `src/app/marketplace/**`, `src/app/admin/**`, `src/components/marketplace/**`, `src/components/admin/**`

```
You own Module M4 (Open Investment Explorer Marketplace, Cross-Category Comparison & Admin Configuration View) per PROJECT_PLAN.md and UEP.md.

Read UEP.md, .agents/skills/zeroinvest-brand/SKILL.md, and src/contracts/{domain,api,mocks}.ts first.

Deliverables:
1. S5 Open Investment Explorer Marketplace (`src/app/marketplace/**`):
   - Accessible without login; unified cross-category browsing (never separate silos).
   - Filters for Suitability (Tier 1/2/3), Risk, Ticket Size (including < ₹1 Lakh Mutual Funds up to ₹1 Cr+), Time Horizon/Lock-in, Instrument Type, Social Impact Priority, and Partner Company.
   - Friendly educational badges explaining MLDs, Mutual Funds, SIFs, and Social Impact Debt in plain language, plus explicit "As of [Date]" timestamps.
   - Preference saving (persists to localStorage for guests with "Build Plan with My Preferences -> Sign In" pill; syncs directly to active Plan when signed in, including pre-filtered Tier banner when launched from S3/S4).
2. S6 Cross-Category Comparison View:
   - Side-by-side comparison of 2–4 offerings across any categories (e.g., PP-MLD vs. Northern Arc Social Impact fund vs. Centricity/NJ Mutual Fund vs. Debt PMS) with tabular `Azeret Mono` numbers, Soft `#FAF8FD` table header, and one Plum-tinted highlight column.
3. S8 Admin Configuration View (`src/app/admin/**`):
   - Admin-gated UI to add/edit/toggle Representatives (name, email, Cal.id URL — preventing deletion of the last active default representative), configure global planning defaults (inflation rate), and toggle catalog/social-impact priority flags.
4. Implement all UEP Section 5 states (0-match helpful filter recovery, stale NAV timestamp fallback, Undo on clearing preferences/comparison tray, URL validation). Verify `pnpm typecheck` and `pnpm build`.
```
