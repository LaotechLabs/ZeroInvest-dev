# ZeroInvest — User Experience Plan (UEP)

> **Purpose:** Translate `PDP.md` into a concrete blueprint of how the ZeroInvest Platform (Planner + Investment Explorer Marketplace + Admin View) is experienced end-to-end by users.

- **Upstream Source:** `PDP.md`, `ZeroInvest_Philosophy.md`, `ZeroInvest_Offerings_Pitch_Deck.pdf`, and ZeroInvest Brand & Design System v2.0 (`divyam96/zeroinvest-design`).
- **Rule:** Focus on user perception, surfaces, states, flows, and feedback — not implementation frameworks.
- **Status:** `APPROVED`

---

## 1. Experience Principles & Feel

- **Experience Tenets:**
  1. **Zero-jargon entry, basic needs first:** Never ask a user to pick between MLDs, SIFs, PMS, or AIFs upfront. Lead with human questions (*Are your basic living needs secured? What do you want your money to achieve?*) and protect Basic Needs in Tier 1 before exposing capital to Tier 3.
  2. **Open discovery, seamless sign-in for personal planning:** Anyone can freely browse, filter, compare, and save preferences in the Marketplace; signing up/logging in for the Planner automatically merges all saved guest preferences without losing work.
  3. **Playful clarity over boring financial walls of text:** Follow the ZeroInvest v2.0 surface split — Deep Royal Purple (`#2D1B4E`) symbolizing ZeroInvest's lively, playful educational spirit for welcoming hero anchors and key milestones, and Crisp White (`#FFFFFF`) + Soft (`#FAF8FD`) for clean, scannable numbers, tables, comparisons, and planning controls.
  4. **Transparent, editable intelligence:** Every Tier card shows its `₹` amount and expected return upfront, opens into the AI/algorithm-selected instruments on click (with punchy, friendly explainers on how MLDs, Mutual Funds, and Northern Arc Social Impact Priority picks work), and lets users override choices in the Marketplace live.
  5. **Cross-category comparison & private-by-default sharing:** Users compare across categories in one unified table, and every shareable report URL defaults to **Private** with explicit Docs-style controls (`Private`, `Restricted` by email, `Public`).
- **Tone & Visual/Interaction Personality:** Lively, friendly, and playfully educational — teaching anyone how the ZeroInvest approach and instruments like MLDs and Mutual Funds make beating markets feel approachable and effortless, without ever being dry, textbook-heavy, or overly descriptive (*"Calm wealth. Zero compromise."*). Deep Royal Purple (`#2D1B4E`) carries that playful energy; tabular monospace (`Azeret Mono`) keeps every `₹` figure and percentage crisp; explicit `+` / `−` signs pair with emerald/rose semantic colors; generous whitespace and 40px-radius data cards keep every screen light and inviting.

---

## 2. Entry Points & First-Time User Experience (FTUE)

- **How a User Arrives:** Lands on the ZeroInvest Platform Home (`S1`) via direct link, advisor referral, or shared report URL, with two clear primary doors in the top navigation: **ZeroInvest Planner** (authenticated) and **Investment Explorer Marketplace** (open to guests).
- **First 60 Seconds (Cold Start → First "Aha!" Moment):**
  1. **Arrive on Royal Hero (`S1`):** Playful, confident headline rooted in the marketing lens (*"Beat markets passively. Treat your funds like an FD — and get your financial needs sorted."*) backed by the investing lens (*"Secure your foundation first, then move upwards with minimal effort."*), with **Start My ZeroInvest Plan** (routes through calm signup/login `S2a` if signed out) and **Explore Marketplace** (opens `S5` immediately with no login required).
  2. **Path A — Marketplace-First Guest:** Browses offerings across Tiers 1–3, filters by ticket size (including `< ₹1L` MFs) or Social Impact, compares side by side, and saves preferences locally. Clicking **Build Plan with My Preferences** opens `S2a` (Sign Up / Log In) and seamlessly carries saved preferences into `S2`.
  3. **Path B — Planner-First User:** Signs up/logs in via `S2a`, completes `S2` Step 1 (finances + Basic Needs Foundation check + risk comfort) and Step 2 (life goals), and sees their personalised **Three-Tier Plan** (`S3`) within 3 minutes with clickable Tier cards and projected roadmap.
- **Returning User Experience:** Signed-in users land directly on their saved ZeroInvest Plan (`S3`) and synced Marketplace preferences, with quick access to update goals, view/share their Personalised Report (`S7`), or book a representative call via Cal.id.

---

## 3. Information Architecture & Surface Map

| Surface / View ID | Name | Purpose | Reached From | Leads To | PDP Pillar Ref |
| --- | --- | --- | --- | --- | --- |
| `S1` | **Home / Overview** | Introduce the calm 3-tier ZeroInvest idea and route users into the Planner or open Marketplace | Entry / Global Nav | `S2a`, `S2`, `S5` | Pillar 1, Pillar 4 |
| `S2a` | **Sign Up / Log In Gate** | Mandatory low-friction authentication gate before accessing the Planner; merges any saved guest Marketplace preferences into the user's account | `S1`, Global Nav (Planner), `S5` (Build Plan CTA), Restricted Report URL | `S2`, `S3`, `S7` | Pillar 1 |
| `S2` | **Planner Intake (Steps 1–2)** | Jargon-free capture of finances, Basic Needs Foundation status, monthly savings, risk tolerance, conscious Tier 3 acceleration opt-in, and life goals | `S2a`, `S3` (Edit) | `S3` | Pillar 1 |
| `S3` | **My ZeroInvest Plan (Steps 3–5)** | Display inflation-adjusted goal math, Basic Needs reserve indicator, 3 clickable Tier cards (`₹` + expected return), and projected maturity/rebalancing roadmap | `S2`, `S5` (Apply Preferences) | `S2`, `S4`, `S5`, `S6`, `S7` | Pillar 1, Pillar 2 |
| `S4` | **Tier Instrument Drawer / Detail** | Reveal algorithm + AI (OpenRouter) selected offerings for a clicked Tier, rationale badges (*Preferred MLD*, *Social Impact Priority*), and quick controls to swap or open Marketplace | `S3` (Click Tier card) | `S3`, `S5`, `S6` | Pillar 2 |
| `S5` | **Investment Explorer Marketplace** | Open unified cross-category catalog with filters (suitability, tier, risk, ticket size, horizon, instrument, social impact, partner), preference toggles, and Offering Detail inspection | Global Nav, `S1`, `S3`, `S4` | `S2a` / `S3` (Sync to Plan), `S6` | Pillar 4 |
| `S6` | **Cross-Category Comparison View** | Side-by-side comparison table (2–4 offerings across any categories) normalizing risk, historical returns, min ticket, lock-in, liquidity, fees, tax, and data freshness | `S4`, `S5` | `S2a` / `S3`, `S5` | Pillar 2, Pillar 4 |
| `S7` | **Personalised Report, Sharing & Handoff** | Full view of the ZeroInvest Passive Investment Plan (objectives, tier breakdown, instruments, projected roadmap) with **Export PDF**, **Share URL (Docs-style permissions)**, and **Connect with a Representative (Cal.id)** | `S3`, `S4`, Shared Report URL | PDF Download, Share Permissions Modal, Cal.id Booking, `S3` | Pillar 3 |
| `S8` | **Admin Configuration View** | Admin-only workspace to manage Representatives (name, email, Cal.id URLs, active/default status), global planning defaults, and partner/social-impact flags | Admin Nav / Direct Admin Route | `S1`, `S5` | Pillar 5 |

### Navigation Model

- **Sticky Global Header (96px):** ZeroInvest lockup on left; primary links (**Planner**, **Marketplace**, plus **Admin** visible only to authorized admins); right-side auth state (**Log In / Sign Up** for guests, or user menu + *"My Plan / View Report"* pill when signed in).
- **Seamless Bidirectional Bridge (`Planner ↔ Marketplace`):**
  - **Guest in Marketplace:** Saved preferences display in a subtle bottom/top pill (*"3 Preferences Saved — Sign in to Build My Plan"*).
  - **Signed-in user from Planner:** Clicking *"Customize in Marketplace"* from any Tier card (`S3`/`S4`) opens `S5` pre-filtered to that Tier with a persistent banner (*"Selecting for Tier 1 · The Vault — Apply changes to My Plan"*).

---

## 4. Core User Journeys (Step-by-Step)

### Journey 1: Guest Marketplace Discovery → Mandatory Login → ZeroInvest Plan (PDP Pillars 1, 2 & 4)

- **Actor:** First-time visitor (Everyday Saver `< ₹1L–₹50L` or Affluent Investor `₹50L+`)
- **Trigger:** User wants to explore offerings first without creating an account, then build a personalised plan.
- **Preconditions:** None.
- **Happy Path:**
  1. **User:** Clicks **Explore Marketplace** on `S1` → **ZeroInvest:** Opens `S5` immediately (no login wall) with unified offerings across all 3 tiers, including `< ₹1L` Centricity/NJ Mutual Funds, PP-MLDs, Northern Arc Social Impact funds, and verified PMS/AIFs.
  2. **User:** Filters by Ticket Size, Risk, Horizon, or Social Impact; compares 2–4 cross-category offerings in `S6`; and marks preferred instruments/partners → **ZeroInvest:** Persists preferences locally and shows a calm *"Build Plan with My Preferences"* CTA.
  3. **User:** Clicks **Build Plan with My Preferences** (or clicks **Planner** in Global Nav) → **ZeroInvest:** Opens `S2a` (Sign Up / Log In Gate) explaining that an account keeps their financial plan and shareable reports private and saved.
  4. **User:** Completes Sign Up / Log In → **ZeroInvest:** Merges saved guest preferences into the new account and opens `S2` (Planner Intake).
  5. **User:** Enters investable capital (`₹`), existing safe reserves, Basic Needs Foundation status (food, housing/rent, living expenses, primary schooling), monthly investable amount, risk comfort, and life goals → **ZeroInvest:** Ring-fences Basic Needs in Tier 1 if not yet secured; if user opts into Tier 3 acceleration for longer-horizon milestones (e.g., higher education, marriage), displays a clear −30% downside stress preview and explicit opt-in confirmation.
  6. **User:** Clicks **Build My ZeroInvest Plan** → **ZeroInvest:** Computes inflation-adjusted goal values and tier routing deterministically; runs OpenRouter AI selection respecting user's saved Marketplace preferences, MLD preference, and Northern Arc Social Impact Priority on comparable returns; displays `S3` with the three clickable Tier cards (**The Vault**, **Steady Cruise**, **Growth Turbo**) and projected rebalancing roadmap.
  7. **User:** Clicks a Tier card (e.g., **1. The Vault**) → **ZeroInvest:** Opens `S4` showing each selected instrument, allocated `₹`, expected return, rationale badges (*Preferred MLD*, *Social Impact Priority*, *User Preference*), and a button to adjust in `S5`.
- **Exit / Success State:** User has a saved, personalised 3-tier plan reflecting both ZeroInvest's dharmic safeguards and their own Marketplace preferences.

### Journey 2: Personalised Report Export, Docs-Style Sharing & Cal.id Booking (PDP Pillar 3)

- **Actor:** Signed-in user with a generated ZeroInvest Plan (and invited viewers / representatives)
- **Trigger:** User wants to download their plan, share it with family or an advisor, and book a discovery call to execute.
- **Preconditions:** Valid plan exists in `S3`.
- **Happy Path:**
  1. **User:** Clicks **View Personalised Report** on `S3` → **ZeroInvest:** Opens `S7` showing User Profile, Goal Objectives, Three-Tier Allocation, Selected Instruments, Projected Maturity & Seed-Recovery Roadmap, and mandatory risk disclaimers.
  2. **User:** Clicks **Export PDF** → **ZeroInvest:** Generates and downloads a brand-compliant ZeroInvest PDF mirroring `S7` with crisp tabular `₹` formatting.
  3. **User:** Clicks **Share Report** → **ZeroInvest:** Opens the Docs-style Share Permissions dialog (defaulting to **Private — Only me**). User can add specific email IDs (**Restricted**) or toggle **Public (Anyone with the link can view)** after a brief privacy confirmation, then copies the shareable URL.
  4. **User:** Clicks **Connect with a Representative** → **ZeroInvest:** Opens the Cal.id booking experience (configured via Admin View, defaulting to `https://cal.id/divyam/discovery-call`) and offers a one-click option to automatically add the representative's email to the report's Restricted viewer list.
- **Exit / Success State:** User has their PDF, a controlled shareable report link, and a confirmed Cal.id consultation.

### Journey 3: Shared Report Viewer Access (PDP Pillar 3)

- **Actor:** Family member, co-investor, or ZeroInvest Representative opening a shared report URL
- **Trigger:** Clicks a shared report URL from email/chat.
- **Happy Path:**
  1. **Viewer:** Opens shared URL → **ZeroInvest:** Checks report access mode.
  2. If **Public**, renders read-only `S7` immediately with ZeroInvest branding and risk disclaimer.
  3. If **Restricted**, prompts viewer to sign in (`S2a`) and verifies their email is on the allowed list; if authorized, renders read-only `S7`. If **Private** or unauthorized email, displays a calm *"Access restricted — ask the report owner to add your email"* screen without leaking any plan details.
- **Exit / Success State:** Only authorized viewers can inspect private/restricted financial plans.

### Journey 4: Admin Representative & Platform Configuration (PDP Pillar 5)

- **Actor:** ZeroInvest Admin
- **Trigger:** Need to add a new representative, update a Cal.id URL, or adjust platform/social-impact defaults.
- **Preconditions:** Logged in with an authorized Admin role.
- **Happy Path:**
  1. **Admin:** Opens `S8` (Admin Configuration View) → **ZeroInvest:** Displays Representatives list (pre-seeded with `https://cal.id/divyam/discovery-call`), Global Defaults (default inflation rate, active booking routing), and Partner/Social-Impact flags.
  2. **Admin:** Adds a new representative (name, email, Cal.id URL, active toggle) or updates a social-impact priority flag and clicks **Save** → **ZeroInvest:** Validates URL/fields inline, saves changes, and immediately reflects them in `S7` booking options and Marketplace/Planner logic.
- **Exit / Success State:** Representative roster and platform settings stay up to date without code deployments.

---

## 5. State & Edge-Case Matrix

| Surface / Journey | Empty State | Loading / In-Progress | Partial / Degraded | Error / Recovery | Destructive / Irreversible |
| --- | --- | --- | --- | --- | --- |
| `S2a` Auth Gate | Clear explanation of why login is required for Planner + count of guest Marketplace preferences ready to carry over | Calm button spinner during OAuth / Magic Link / OTP verification | If guest has 0 saved preferences, routes cleanly to fresh `S2` intake | Clear inline error for expired link or invalid email + one-click Resend | N/A |
| `S2` Planner Intake | Guided prompt + *"Try an example profile"* quick-fill so signed-in users never stare at a blank form | Instant step transitions; inline validation on `₹`, Basic Needs check, and target year | If user skips monthly savings or existing assets, assume `₹0` and display assumption transparently | Inline guidance (e.g., *"Target year must be in the future"*) without losing entered goals | Removing a goal shows a 5-second **Undo toast** |
| `S3` / `S4` Three-Tier Plan & AI Selection | Prompt to add at least one goal or capital amount | Deterministic tier math renders immediately; subtle shimmer on instrument cards while OpenRouter AI finalizes picks | If OpenRouter is slow/unavailable, fall back seamlessly to deterministic rule-based selection (preserving MLD preference & Northern Arc Social Impact Priority) and note *"Standard rule-based selection applied"* | Clear Retry button for AI refresh; if Basic Needs are unsecured, clearly show ring-fenced Tier 1 reserve before allowing conscious Tier 3 opt-in | Resetting custom preferences offers one-click *"Restore previous selection"* |
| `S5` / `S6` Open Marketplace & Compare | If filters return 0 matches, explain which filter is too narrow and offer one-click *"Show eligible Mutual Funds & MLDs"* | Clean skeleton cards/rows while loading catalog or latest MF NAVs | If live MF NAV feed is temporarily unreachable, show last synced NAV with explicit *"As of [Date]"* timestamp | Inline Retry banner; PMS/AIF entries lacking verified partner data are strictly omitted rather than rendered with missing/fake numbers | Clearing saved preferences or comparison tray is reversible via Undo |
| `S7` Report, Sharing & Cal.id | If visited without a plan, show friendly redirect card back to `S2` | *"Preparing your PDF..."* progress state; Cal.id embed loading skeleton | If Cal.id embed is blocked by browser privacy settings, automatically offer direct *"Open Cal.id in new tab"* link | If PDF export fails, show Retry + print-friendly fallback; unauthorized shared-URL visitors see calm Access Denied screen | Switching a report from `Private` to `Public` requires explicit confirmation warning that financial figures become readable by anyone with the link |
| `S8` Admin View | Prompt to add first representative if list is empty | Inline saving state per section | Non-admin users hitting `/admin` are redirected cleanly with 403 notice | Inline URL validation for Cal.id links (must be valid `https://cal.id/...` or valid booking URL) | Deactivating or removing a representative requires confirmation and prevents removing the last active default representative |

---

## 6. Interaction, Feedback & Responsiveness Specs

- **Latency & Perceived Speed:**
  - Instant (`<100ms`) deterministic recalculation of inflation-adjusted goal values, Basic Needs ring-fencing, tier routing, and Marketplace filtering.
  - Explicit calm loading indicators for operations taking `>300ms` (OpenRouter AI selection, PDF export, live MF NAV sync, auth sign-in).
- **Feedback Channels:** Inline validation messages, subtle status pills (*Preferred MLD*, *Social Impact Priority*, *Basic Needs Reserve*, *Lock-in matches horizon*, *Private / Restricted / Public*), Undo toasts, and explicit *"As of [Date]"* data freshness timestamps.
- **Device / Viewport & Input Targets:** Fully responsive across desktop (primary planning, comparison & admin workspace) and mobile viewports (stacked Tier cards, swipeable comparison columns, thumb-friendly filter drawers and CTAs).
- **Accessibility Baseline:** WCAG AA contrast (`≥ 4.5:1` body text per `divyam96/zeroinvest-design`), semantic landmarks, full keyboard navigation across Planner steps, Marketplace filters, Share modal, and Admin tables, screen-reader labels on financial tables, and respect for `prefers-reduced-motion`.

---

## 7. PDP-to-UEP Traceability Check

- [x] **PDP Pillar 1 (Mandatory Auth for Planner, Guest Preference Carryover, 5-Step Jargon-Free Intake, Basic Needs Safeguard & Conscious Tier 3 Acceleration, Projected Step 5 Roadmap)** → covered by `S1`, `S2a`, `S2`, `S3` (Journey 1)
- [x] **PDP Pillar 2 (3-Tier Engine, Clickable Tier Drill-Down, OpenRouter AI Selection, MLD-Preferred + Northern Arc Social Impact Priority, MF Split `< ₹1L`, Marketplace Sync)** → covered by `S3`, `S4`, `S5`, `S6` (Journey 1)
- [x] **PDP Pillar 3 (Personalised Report, Export PDF, Docs-Style Shareable URL Permissions, Cal.id Representative Booking)** → covered by `S7` (Journeys 2 & 3)
- [x] **PDP Pillar 4 (Open Unified Investment Explorer Marketplace, Cross-Category Compare, Verified `Partners Data` & Pitch Deck Offerings, Centricity & NJ MFs)** → covered by `S5`, `S6` (Journey 1)
- [x] **PDP Pillar 5 (Admin Configuration View for Representatives, Cal.id URLs, Global Defaults & Social Impact Flags)** → covered by `S8` (Journey 4)
- [x] No unrequested V2 scope (live brokerage execution, live CAS/AA holdings tracking, full CRM) leaked into V1 journeys

---

## Sign-Off Gate

- [x] Can I walk through every core user journey end-to-end without ambiguity?
- [x] Are empty, loading, and error states explicitly defined?
- [x] Am I ready to select frameworks and break this into parallel engineering modules (`PROJECT_PLAN.md`)?
