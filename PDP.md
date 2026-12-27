# ZeroInvest — Product Description Page (PDP)

> **Purpose:** Capture *what* the ZeroInvest Platform is, *who* it is for, and *why* it matters before finalizing UX flows or choosing implementation frameworks.

- **Upstream Sources:** `ZeroInvest_Philosophy.md`, `ZeroInvest_Offerings_Pitch_Deck.pdf`, `README.md`, Google Drive `Partners Data` directory, and ZeroInvest Brand & Design System v2.0 (`divyam96/zeroinvest-design`).
- **Rule:** Keep this document implementation-agnostic (no frontend/backend frameworks or UI widget libraries; user-specified external integrations and data sources are captured as product constraints).
- **Status:** `APPROVED`

---

## 1. Product Identity

- **Product Name:** ZeroInvest Platform
- **One-Line Summary:** A dharmic, goal-first wealth planning and investment discovery web application that translates what people want their money to achieve into a three-tier ZeroInvest Passive Investment Plan backed by vetted partner offerings and mutual funds.
- **Elevator Pitch:** Everyday savers and affluent families are trapped between inflation-losing bank FDs and stressful, jargon-heavy market products. Users should never have to understand MLDs, PMS, AIFs, SIFs, private credit, or GIFT City structures before getting started. The ZeroInvest Platform lets anyone openly explore and save preferences in a unified **Investment Explorer Marketplace** (spanning `< ₹1 Lakh` Mutual Funds up to `₹10 Crore+` institutional strategies, with Principal-Protected MLDs as the preferred foundation and Social Impact funds like Northern Arc prioritized on comparable returns), and then sign in to the **ZeroInvest Planner** to turn their finances and life goals into a principal-first three-tier plan (*The Vault*, *Steady Cruise*, *Growth Turbo*) powered by algorithm and AI-assisted selection — culminating in an exportable, Docs-style shareable PDF/URL report and direct representative booking via Cal.id.
- **Product Form Factor:** Web application (`ZeroInvest Platform`) with two core user-facing interfaces (**ZeroInvest Planner** and **Investment Explorer Marketplace**) plus a lean **Admin Configuration View**.

---

## 2. Problem Statement & Status Quo

- **Core Problem:** Savers and investors cannot easily build a calm, principal-protected plan for their real life goals without either losing purchasing power in Bank FDs (~6.5% pre-tax, ~4.5% post-tax vs. 6%–8% inflation) or risking −20% to −30% equity drawdowns right before fixed-date family milestones.
- **Current Workarounds & Where They Fail:**
  - **Product-silo platforms:** Existing investing portals force users to browse separate silos (Mutual Funds here, Bonds/MLDs there, PMS/AIFs via offline brokers) and expect users to already know financial jargon before starting.
  - **Static pitch decks & manual spreadsheets:** Advisors rely on static decks and ad-hoc calculators that cannot dynamically map a user's balance sheet, existing foundation, monthly savings, and timelines into a live, customizable multi-tier plan.
  - **High-ticket barriers:** Structured products (MLDs), institutional debt, and PMS/AIFs feel inaccessible to savers starting below ₹1 Lakh, leaving no unified on-ramp from first savings to HNI wealth.
- **Why Now / Core Insight:** By combining ZeroInvest's three-tier philosophy with vetted partner offerings (from `ZeroInvest_Offerings_Pitch_Deck.pdf` and the Google Drive `Partners Data` directory), Social Impact Debt Funds (led by Northern Arc), and Mutual Funds (via Centricity and NJ) mapped across all three tiers, anyone from `< ₹1 Lakh` to `₹10 Crore+` can start where they stand, compare instruments across categories in one place, and execute calmly with an advisor.

---

## 3. Target Users & Jobs-to-be-Done (JTBD)

| User Segment | Who They Are | Primary Job-to-be-Done | Key Pain Today |
| --- | --- | --- | --- |
| **Everyday & Emerging Savers (`< ₹1L` to `₹50L`)** | Salaried professionals, young families, and small business owners growing savings responsibly | When I want to fund life goals like education, home, or travel, I want a jargon-free plan that protects my basic needs and grows my savings using accessible Mutual Funds, MLDs, and social-impact debt | Overwhelmed by financial jargon, stuck in low-yield FDs, or exposed to sudden stock drawdowns |
| **Affluent & HNI Investors (`₹50L` to `₹10 Cr+`)** | Families and founders with an existing safety net looking for structured, tax-aware compounding | When I allocate larger capital across debt, real assets, credit, and equity, I want to compare vetted MLDs, SIFs, PMS, and AIFs side by side within a clear three-tier plan and customize my selections | Fragmented product pitches across brokers, opaque lock-ins/fees, and no unified principal-recovery discipline |
| **NRIs & Global Indians** | Overseas Indians investing in India or USD-denominated sleeves | When I want compliant India exposure (such as GIFT City IFSC or Offshore FPI), I want eligible offerings surfaced automatically in my plan without red-tape confusion | Confusing cross-border rules, tax/repatriation friction, and scattered product info |
| **ZeroInvest Representatives / Advisors** | Advisors who review shared personalised reports and help clients execute plans booked via Cal.id | When a client books a consultation or shares their report URL, I want to review their complete ZeroInvest Passive Investment Plan and selected preferences so we can move straight to execution | Repeating discovery calls and manually rebuilding goal math and partner comparisons |
| **ZeroInvest Platform Admins** | Internal team members managing representative profiles, Cal.id links, and catalog configuration | When onboarding new representatives or updating platform defaults and social-impact flags, I want a clean admin view so changes go live without code edits | Hardcoded booking links and manual catalog updates |

---

## 4. Value Proposition & Differentiators

- **Core Promise:**
  - **Investing Lens:** Secure your foundation first, then move upwards — protecting basic living needs and original principal before stepping into higher-growth tiers.
  - **Marketing Lens:** Beat markets through effortless passive investing — let ZeroInvest and its vetted partners do the heavy lifting with minimal user intervention, so you can **treat your funds like an FD and get your financial needs sorted**. *(All return figures are long-term design aims, not guaranteed returns.)*
- **Key Differentiators:**
  1. **Goal-First, Jargon-Free Entry with Basic-Needs Safeguard:** Users start with their finances and life goals; ZeroInvest protects **Basic Needs Foundation** (food, housing/rent, living expenses, primary schooling) in Tier 1 before allowing conscious Tier 3 acceleration toward longer-horizon milestones (e.g., higher education, marriage).
  2. **Unified Three-Tier Engine Spanning `< ₹1 Lakh` to `₹10 Cr+`:** Maps Mutual Funds (Centricity & NJ), Principal-Protected MLDs (preferred), Social Impact Debt Funds (with algorithmic priority for Northern Arc on comparable returns), SIFs, Real Assets, Performing Credit, PMS, AIFs, and Global USD sleeves into one consistent universe — never forcing users into separate product silos.
  3. **Open Marketplace Discovery → Authenticated Personalised Planning:** Guests can freely browse, compare across categories, and save preferences in the Marketplace, then sign up/log in seamlessly to carry those preferences into the Planner.
  4. **Transparent Tier Drill-Down & Shareable Execution Roadmap:** Every tier displays its allocated `₹` amount and expected return; clicking reveals the algorithm/AI-selected instruments (via OpenRouter), culminating in an exportable PDF, a Docs-style shareable report URL, and one-click Cal.id booking with a representative.
- **Core Product Loop:** `[Guest explores & saves preferences in Marketplace (optional) → Signs up / Logs in]` → `[User enters finances, basic-needs foundation & life goals in Planner]` → `[ZeroInvest computes 3-tier plan & AI/algorithm selects matching instruments (MLD-preferred, Social Impact prioritized)]` → `[User drills into tiers, customizes via Marketplace & reviews projected roadmap]` → `[User exports PDF, shares report URL (Private / Email-Restricted / Public) & books representative via Cal.id]`

---

## 5. Scope: Capabilities & Feature Pillars

### 5.1 MVP (V1 — Must Have)

- **Pillar 1 — ZeroInvest Planner: Authenticated Discovery & Plan Engine:**
  - **Mandatory Signup/Login Gate:** Require users to sign up or log in before accessing the Planner, automatically carrying over any preferences saved during guest Marketplace browsing.
  - **Guided 5-Part Planner Flow:**
    1. *Understand finances:* Current savings, existing assets/foundation, Basic Needs Foundation status (food, housing/rent, living expenses, primary education), monthly investable surplus, and risk tolerance.
    2. *Define life goals:* Education, weddings, home, travel, financial independence, entrepreneurship, and long-term wealth mapped to Basic Needs Foundation, Milestone Foundational Goals (Bucket A), Bucket-List Moments (Bucket B), and Big-Ticket Dreams (Bucket C).
    3. *Build ZeroInvest plan:* Calculate capital required, inflation-adjusted `future_need`, timelines, `required_return`, `floor`, `surplus`, and tier routing. Ring-fence a Basic Needs Foundation reserve in Tier 1 if not yet secured, and allow **conscious Tier 3 acceleration** (with explicit downside preview and opt-in) for users whose foundation is secured or who deliberately allocate a bounded slice toward longer-horizon milestones after basic needs are protected.
    4. *Explore recommended investments:* Match the plan to suitable partner offerings considering minimum tickets, liquidity, lock-ins (`lockin_mismatch` check), risk, and taxation.
    5. *Projected Monitoring & Rebalancing Roadmap (V1):* Interactive projected timeline showing expected maturity milestones, surplus harvest points, principal recovery (`recover_seed`) checkpoints, and moving capital toward funded goals.
  - Support users starting at any tier based on their existing safety net, including ticket sizes below `₹1 Lakh` via tier-mapped Mutual Funds.
- **Pillar 2 — Interactive Three-Tier Investment Engine & AI Selection:**
  - Organize the entire universe into three user-friendly tiers: **Tier 1: The Vault** (*Protect my foundation*), **Tier 2: Steady Cruise** (*Build stable wealth*), and **Tier 3: Growth Turbo** (*Grow my surplus*), with Mutual Funds split across all three tiers alongside MLDs (preferred), Social Impact Debt Funds, SIFs, Real Assets, Performing Credit, PMS, AIFs, and Global USD offerings.
  - **Algorithmic Priority Rules:** Prefer Principal-Protected MLDs for eligible Tier 1/2 slots (`≥ ₹1L`), and give **Social Impact Priority** (`is_social_impact = true`, starting with Northern Arc) when choosing between funds with comparable expected returns.
  - Display allocated `₹` amount and expected return on each Tier card; clicking expands the underlying instruments selected by the ZeroInvest algorithm + AI (via OpenRouter).
  - Allow users to modify selected instruments or jump straight to the Investment Explorer Marketplace to update preferences by instrument, offering, or company/partner, reflecting changes live in the plan.
- **Pillar 3 — Personalised ZeroInvest Report, Docs-Style Sharing & Advisor Handoff:**
  - Generate a personalised **ZeroInvest Passive Investment Plan** report capturing user inputs, life objectives, tier allocations, selected instruments, and the projected execution/rebalancing roadmap.
  - **Export PDF:** Downloadable, brand-compliant ZeroInvest PDF report.
  - **Shareable Report URL (Docs-Style Permissions):** Unique URL per report with owner-controlled access modes: **Private** (owner only — default), **Restricted** (specific email IDs added in permissions), or **Public** (anyone with the link, read-only, with privacy confirmation).
  - **Connect with a Representative (Cal.id):** One-click meeting booking via **Cal.id** (defaulting to `https://cal.id/divyam/discovery-call` or the assigned active representative) to discuss and execute the plan, with an easy option to grant that representative view access to the report.
- **Pillar 4 — Open Investment Explorer Marketplace:**
  - Open to guests without login; allows browsing, filtering, comparing across categories, and saving preferences (by instrument, offering, and company) before logging in to enter the Planner.
  - Include every product from `ZeroInvest_Offerings_Pitch_Deck.pdf`, verified PMS/AIF partner data parsed from Google Drive's `Partners Data` directory (strictly omitting entries lacking accurate data), Social Impact Debt Funds (Northern Arc tagged with Social Impact Priority), and Mutual Funds listed in **Centricity** and **NJ** (parsed from `Partners Data` and kept current via reliable MF data sources).
  - Provide filters and side-by-side cross-category comparisons across suitability, tier, risk, ticket size, time horizon, lock-in, liquidity, historical performance, fees, taxation notes, social-impact status, partner info, and `as_of_date` freshness.
- **Pillar 5 — Admin Configuration View:**
  - Restricted admin workspace to add/edit **Representatives** (name, email, Cal.id booking URL, active/default flag), manage platform planning defaults (e.g., default inflation rate), and toggle catalog/social-impact priority flags.

### 5.2 Post-MVP (V2+ — Future / Nice-to-Have)

- Live ongoing portfolio tracking with actual user holdings (via CAS / Account Aggregator ingestion), real-time maturity alerts, and automated `recover_seed` / `goal_funded` / `harvest` notifications.
- Full **ZeroInvest Mark** research workflow and historical hit/miss tracking for Tier 3 opportunities.
- Expanded Mutual Fund universe beyond Centricity and NJ lists, plus direct partner KYC/execution workflows.
- Full advisor CRM workbench for managing multi-client quarterly reviews.

### 5.3 Explicit Non-Goals (Out of Scope for V1)

- **No in-app money movement, payment gateway, or order execution:** Execution happens via the representative consultation booked through Cal.id.
- **No live real-holdings portfolio sync in V1:** Step 5 is a projected roadmap & rebalancing schedule in V1; live holdings tracking is deferred to V2.
- **No unverified or fabricated partner data:** PMS/AIFs without accurate, verified partner data in `Partners Data` or `ZeroInvest_Offerings_Pitch_Deck.pdf` are excluded rather than estimated.
- **No speculative trading or hype:** No intraday tips, F&O/derivatives, crypto, or guaranteed-return claims.
- **No siloed product browsing:** Users must never be forced to navigate disconnected MLD-only, MF-only, or PMS-only portals.

---

## 6. Domain Concepts & Glossary

- **ZeroInvest Passive Investment Plan:** The personalised, multi-tier allocation and projected maturity/rebalancing roadmap generated for a user based on their finances, goals, and preferences.
- **Basic Needs Foundation:** Core survival and non-negotiable household expenses (food, housing/rent, living expenses, primary education, emergency buffer) that ZeroInvest always seeks to protect in Tier 1 before exposing capital to Tier 3.
- **Milestone Foundational Needs (Bucket A):** Fixed-date family milestones (e.g., children's higher education, weddings, planned home purchase) that sit in Tier 1/Tier 2 by default and may use conscious, bounded Tier 3 acceleration once Basic Needs are safeguarded.
- **Bucket B (Bucket-List Moments) & Bucket C (Big-Ticket Dreams):** Flexible lifestyle goals funded by Tier 2 (Bucket B) and 5–10+ year wealth/entrepreneurial goals funded from surplus in Tier 3 (Bucket C).
- **Tier 1 — The Vault (*Protect my foundation*):** Zero/lowest-risk tier (8%–12% design aim) holding Principal-Protected MLDs (preferred), Debt PMS/AIFs, Social Impact Debt Funds (Northern Arc prioritized), Long-Short SIFs, and Tier 1 Mutual Funds (Liquid, Overnight, Short-Duration Debt, Arbitrage).
- **Tier 2 — Steady Cruise (*Build stable wealth*):** Near-zero risk & stable-return tier (10%–15% design aim) holding Infrastructure & REITs/InvITs, Gold/Silver & Commodities, Principal-Protected Index Boosters, Performing Credit (including Northern Arc social-impact credit funds), and Tier 2 Mutual Funds (Balanced Advantage, Equity Savings, Multi-Asset, Hybrid, Gold/Silver Funds).
- **Tier 3 — Growth Turbo (*Grow my surplus*):** High-risk surplus-only tier (20%+ design aim) holding Equity PMS, Category III AIFs, Active/Factor strategies, Single-Stock MLDs, Global USD sleeves (GIFT City IFSC / Offshore FPI), and Tier 3 Mutual Funds (Flexi-Cap, Large & Mid-Cap, Mid-Cap, Small-Cap, Multi-Cap, Factor/Index Equity).
- **Social Impact Priority:** Algorithmic tie-breaker rule giving preference to verified social-impact funds (such as Northern Arc) when choosing between eligible instruments with comparable expected returns.
- **Floor & True Surplus:** `Floor = Principal × (1 + inflation_rate)^years_elapsed`; `Surplus = max(0, Value after tax − Floor)`.
- **Seed Recovery (`recover_seed`):** Pulling back original invested principal (after tax) from a surged higher-risk position into Tier 1 so remaining gains compound with zero original capital at risk.
- **Shareable Report Permissions:** Docs-style access setting on a user's Personalised Report URL: `Private` (owner only), `Restricted` (invited email IDs), or `Public` (anyone with the link, read-only).

---

## 7. Constraints, Assumptions & Success Criteria

- **Product & Business Constraints:**
  - All domestic monetary figures use **INR (`₹`)** in tabular monospace typography per `divyam96/zeroinvest-design` (USD only where explicit NRI/GIFT City sleeves apply).
  - Partner offerings and Centricity/NJ Mutual Fund lists are parsed from Google Drive's `Partners Data` directory and stored in **Supabase**, supplemented by regular Mutual Fund NAV/metadata updates from reliable sources (AMFI `NAVAll.txt` / MFAPI).
  - All products from `ZeroInvest_Offerings_Pitch_Deck.pdf` must be represented in the Marketplace; PMS/AIF entries are strictly limited to accurate, verified partner data with explicit `as_of_date` timestamps.
  - AI-assisted instrument selection uses **OpenRouter**; representative scheduling uses **Cal.id** (defaulting to `https://cal.id/divyam/discovery-call`, configurable via Admin View).
- **Trust, Privacy & Safety Requirements:**
  - Strict adherence to ZeroInvest Brand & Design System v2.0 (`divyam96/zeroinvest-design` & `zeroinvest-brand` skill): Deep Royal Purple (`#2D1B4E`) symbolizing ZeroInvest's lively, playful, and friendly educational energy, paired with Crisp White (`#FFFFFF`) + Soft (`#FAF8FD`) data surfaces.
  - **Lively & Friendly Educational Voice:** Copy across the Planner, Marketplace, tooltips, and reports must educate users warmly and playfully on the ZeroInvest approach and how instruments like MLDs and Mutual Funds help anyone beat markets with ease — crisp, punchy, and never overly descriptive or boring, while avoiding reckless hype or guaranteed-return claims.
  - Mandatory disclaimer on all plans, marketplace comparisons, shared URLs, and exported PDFs: *"Investing involves risk. Past performance does not guarantee future results."*
  - Mandatory authentication for accessing/saving personal financial plans; newly created shareable reports default to **Private**; Admin View strictly restricted to authorized admin accounts.
- **Quality / Performance Bar:**
  - Instant (`<100ms`) deterministic financial math (`future_need`, `required_return`, `floor`, `surplus`, `lockin_mismatch`) and Marketplace filtering across desktop and mobile viewports.
- **V1 Success Signals:**
  - A guest can explore and compare offerings across categories in the Marketplace, save preferences, sign up/log in seamlessly, and complete their 3-tier ZeroInvest Plan in under 4 minutes.
  - Users can inspect any tier's underlying instruments (seeing MLD-preferred & Northern Arc Social Impact picks clearly explained), customize via the Marketplace, and see their plan update live.
  - Users successfully export their Personalised PDF Report, share their report URL with controlled permissions, or book a discovery call via Cal.id.

---

## 8. Open Questions (Resolved)

- [x] **Q1. Centricity & NJ Mutual Fund Lists:** Parse partner offerings and Centricity/NJ Mutual Fund lists from the `Partners Data` directory on Google Drive and store them in Supabase, kept fresh with reliable MF data sources.
- [x] **Q2. User Accounts & Persistence in V1:** Signup/login is mandatory upfront to access the Planner. The Investment Explorer Marketplace is open to guests, who can explore and save preferences locally before logging in to build their strategy in the Planner.
- [x] **Q3. Step 5 (Automate, Monitor & Rebalance) Depth in V1:** Confirmed as an interactive projected roadmap & rebalancing schedule (maturities, projected seed-recovery points, review milestones) in V1; live ongoing portfolio tracking with real holdings is deferred to V2.
- [x] **Q4. Social Impact Debt Funds Data:** Northern Arc (`northernarcinvestments.com`) is formally designated as a Social Impact fund and receives algorithmic priority when selecting between eligible funds with comparable returns.
- [x] **Q5. Cal.id Booking Details, Shareable Reports & Admin View:** Default Cal.id URL is `https://cal.id/divyam/discovery-call`. Personalised reports are shareable via URL with Google Docs-style permissions (`Private`, `Restricted` by email ID, or `Public`). Include an Admin View to configure representative profiles/Cal.id links and platform defaults.
- [x] **Q6. Tier 3 Acceleration & Basic Needs Safeguard:** Tier 3 acceleration is available to users with secured foundations and to users who consciously opt in to allocate a bounded slice into Tier 3. When foundations are not yet secured, the Planner pushes users to first ring-fence Basic Needs (food, housing/rent, living expenses, primary education) in Tier 1 before using Tier 3 to accelerate toward other foundational milestones (e.g., higher education, marriage).

---

## Sign-Off Gate

- [x] Open questions in Section 8 resolved
- [x] Does this document accurately reflect my mental model of ZeroInvest Platform?
- [x] Are MVP capabilities tightly scoped with clear non-goals?
- [x] Are all domain terms defined consistently?
