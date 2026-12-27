# ZeroInvest

A dharmic approach to investing and growing savings — **zeroing your original investment in high-risk assets while continuing to reap returns from them.**

*Keep the seed. Sow the extra.*

## Foundation

Read [ZeroInvest_Philosophy.md](./ZeroInvest_Philosophy.md) for the core principles, three-tier framework, goal-routing rules, and machine specification that form the foundation of the ZeroInvest project.

## Core Focus & Instruments

ZeroInvest emphasizes growing savings responsibly through stable, disciplined approaches:

- **Market-Linked Debentures (MLDs)** *(preferred instrument)* — principal-protected structured products that offer downside floors while capturing market upside.
- **Debt Funds from Social Impact Companies** — purposeful fixed-income allocations that balance steady yield with positive real-world impact.
- **Mutual Funds** — accessible, diversified vehicles for steady compounding and liquidity.
- **PMS & AIF Services** — Portfolio Management Services and Alternative Investment Funds operating with stable, risk-conscious approaches.

## References & Brand Identity

- **Investment Philosophy & Spec**: [ZeroInvest_Philosophy.md](./ZeroInvest_Philosophy.md)
- **Offerings Reference Deck**: [ZeroInvest_Offerings_Pitch_Deck.pdf](https://drive.google.com/file/d/1Tnw5ik0s1oI6qi_K2gpDpt5v-sLS_mnQ/view?usp=drivesdk) — 3-tier product & partner catalog (MLDs, Debt PMS/AIFs, SIFs, Real Assets/Commodities, Performing Credit, Equity PMS/AIFs, and GIFT City USD routes).
- **Partners Data Source (Google Drive)**: [Partners Data](https://drive.google.com/drive/folders/1yyzHwdtDj8BXFQX5KEG5skNT1Z2Qzlqb) (`folderId: 1yyzHwdtDj8BXFQX5KEG5skNT1Z2Qzlqb`) — canonical folder for partner factsheets, MLD series sheets, MF performance watches, and PMS/AIF disclosures.
- **Design System & Brand Identity (v2.0)**: [divyam96/zeroinvest-design](https://github.com/divyam96/zeroinvest-design) — canonical source of truth for design tokens (`tokens.json`, `tokens.css`, `tailwind.preset.js`), logos, templates, and brand guidelines.

---

## Weekly Partner Data Sync & Antigravity Automation

All live marketplace offerings in Supabase (`public.offerings`, project `tfwmvgpevsprmxwmfsbg`) originate from the **[Partners Data](https://drive.google.com/drive/folders/1yyzHwdtDj8BXFQX5KEG5skNT1Z2Qzlqb)** Google Drive folder. To keep the marketplace fresh and automatically surface newly added instruments (new MLD series, updated factsheets, MF NAVs, and PMS/AIF disclosures), run a **weekly Antigravity scheduled automation**.

### 1. How the Sync Pipeline Works

1. **Discover new or updated files in Google Drive:**
   ```bash
   gdrive readonly tree 1yyzHwdtDj8BXFQX5KEG5skNT1Z2Qzlqb
   # Or filter to files modified since the last run:
   gdrive readonly search --parent-id 1yyzHwdtDj8BXFQX5KEG5skNT1Z2Qzlqb --modified-after YYYY-MM-DDT00:00:00 --json
   ```
2. **Parse & normalize into `src/data/verified-offerings.json`:**
   - Download any newly added or updated partner PDFs/spreadsheets via `gdrive readonly download <fileId> --out <path>`.
   - Extract structured instrument metadata (name, partner, tier, instrument type, minimum ticket, expected return min/max, trailing returns, lock-in months, risk level, fees, taxation, `asOfDate`, `verifiedSource`) and validate every record against `OfferingSchema` in [src/contracts/domain.ts](./src/contracts/domain.ts).
   - Run the partner ingestion pipeline:
     ```bash
     pnpm ingest:partners
     ```
     (`scripts/ingest/ingest-partners.ts` deduplicates strategies, enforces return-conflict checks, and writes `src/data/verified-offerings.json`.)
3. **Refresh live Mutual Fund NAVs (AMFI):**
   ```bash
   pnpm sync:mf
   ```
   (`scripts/ingest/sync-mf-nav.ts` pulls latest AMFI NAVs and updates `latestNav` / `asOfDate` across Mutual Funds.)
4. **Upsert into Supabase `public.offerings`:**
   ```bash
   pnpm db:seed
   ```
   (`scripts/seed-supabase.ts` reads `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` from `.env.local` and performs an idempotent `ON CONFLICT (id) DO UPDATE` upsert in chunks of 50 rows — new instruments appear immediately in the Marketplace without duplicating existing ones.)
5. **Verify & Commit:**
   - Run `pnpm typecheck && pnpm test:unit`.
   - Confirm live row counts via `GET /api/health/supabase` (or SQL `SELECT count(*) FROM public.offerings;`).
   - Commit and push updated `src/data/verified-offerings.json` (never commit `.env.local`).

### 2. Setting Up the Weekly Antigravity Automation

In Antigravity, run the **`/automation`** slash command (or configure a weekly scheduled sidecar) with:

- **Cadence:** Weekly (recommended: **Monday at 9:00 AM IST** — `CRON_TZ=Asia/Kolkata 0 9 * * 1`)
- **Workspace:** `/Users/divyam/Code/ZeroInvest-dev`
- **Task Prompt:**

  > Check the Google Drive folder `Partners Data` (`folderId: 1yyzHwdtDj8BXFQX5KEG5skNT1Z2Qzlqb`) using `gdrive readonly` for any files added or modified in the last 7 days. Download and inspect new or updated partner factsheets/MLD sheets/MF performance watches, extract any new or updated instruments into the ZeroInvest catalog schema (`src/contracts/domain.ts`), and update `src/data/verified-offerings.json`. Then run `pnpm sync:mf` and `pnpm db:seed` (using `.env.local`) to upsert all offerings into live Supabase (`tfwmvgpevsprmxwmfsbg`, `public.offerings`). Verify with `pnpm typecheck`, `pnpm test:unit`, and a live count query on `public.offerings`. If `src/data/verified-offerings.json` changed, commit the update on `main` and summarize: (1) new files found, (2) new instruments added, (3) updated NAVs/returns, and (4) any skipped or conflicting entries.

### 3. Required Environment Variables (`.env.local`)

Ensure `.env.local` (gitignored) contains:
- `NEXT_PUBLIC_SUPABASE_URL` / `SUPABASE_URL`
- `NEXT_PUBLIC_SUPABASE_ANON_KEY` / `SUPABASE_ANON_KEY`
- `SUPABASE_SERVICE_ROLE_KEY` (Supabase Secret API key `sb_secret_...` — required for `pnpm db:seed` upserts)

