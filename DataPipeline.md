# ZeroInvest Data Pipeline & Weekly Automation

All live marketplace offerings in Supabase (`public.offerings`, project `tfwmvgpevsprmxwmfsbg`) originate from the **[Partners Data](https://drive.google.com/drive/folders/1yyzHwdtDj8BXFQX5KEG5skNT1Z2Qzlqb)** Google Drive folder (`folderId: 1yyzHwdtDj8BXFQX5KEG5skNT1Z2Qzlqb`).

This document describes how new partner files (factsheets, MLD term sheets, MF performance watches, PMS/AIF disclosures) are ingested, validated, enriched with live NAVs, and upserted into Supabase — and how to run this automatically every week via Antigravity.

---

## Architecture Overview

```text
Google Drive ("Partners Data" · 1yyzHwdtDj8BXFQX5KEG5skNT1Z2Qzlqb)
   │
   ▼  gdrive readonly (detect & download new/modified files)
Partner Extraction & Normalization (`pnpm ingest:partners`)
   │  Validates every record against OfferingSchema (`src/contracts/domain.ts`)
   ▼
src/data/verified-offerings.json
   │
   ▼  AMFI Live NAV Enrichment (`pnpm sync:mf`)
src/data/verified-offerings.json + src/data/price-history-index.json
   │
   ▼  Idempotent Upsert (`pnpm db:seed`)
Supabase (`public.offerings` · ON CONFLICT (id) DO UPDATE)
   │
   ▼
ZeroInvest Marketplace (`/marketplace`) & AI Planner (`/planner`)
```

---

## Key Scripts & Files

| File / Script | Command | Purpose |
| --- | --- | --- |
| `scripts/ingest/ingest-partners.ts` | `pnpm ingest:partners` | Reads parsed partner JSONs, canonicalizes partner names, deduplicates strategies, flags cross-partner return conflicts, validates against `OfferingSchema`, and writes `src/data/verified-offerings.json`. |
| `scripts/ingest/sync-mf-nav.ts` | `pnpm sync:mf` | Fetches live Mutual Fund NAVs from AMFI (`NAVAll.txt` / `api.mfapi.in`) and updates `latestNav` & `asOfDate`. |
| `scripts/seed-supabase.ts` | `pnpm db:seed` | Reads `src/data/verified-offerings.json` and upserts all offerings into Supabase `public.offerings` in 50-row chunks (`ON CONFLICT (id) DO UPDATE`). |
| `src/server/market-data.ts` | Runtime API (`/api/market`) | Caches and indexes live MF/ETF NAV histories and MLD underlying stock/index series in `src/data/price-history-index.json` for interactive charts and dip-aware AI planning. |
| `src/app/api/health/supabase/route.ts` | `GET /api/health/supabase` | Verifies live Supabase connectivity and reports row counts for `offerings`, `representatives`, and `platform_settings`. |

---

## Step-by-Step Sync Process

### 1. Discover New or Updated Files in Google Drive
```bash
# List full tree of Partners Data
gdrive readonly tree 1yyzHwdtDj8BXFQX5KEG5skNT1Z2Qzlqb

# Or find files modified since the last weekly run
gdrive readonly search \
  --parent-id 1yyzHwdtDj8BXFQX5KEG5skNT1Z2Qzlqb \
  --modified-after YYYY-MM-DDT00:00:00 \
  --json
```

### 2. Download, Extract & Validate New Instruments
1. Download any new or modified files:
   ```bash
   gdrive readonly download <fileId> --out ./tmp-partner-file.pdf
   ```
2. Extract verified instrument fields matching `OfferingSchema` in [src/contracts/domain.ts](./src/contracts/domain.ts):
   - `id`, `name`, `partner`, `tier` (`1` | `2` | `3`), `instrumentType`, `currency` (`INR` | `USD`)
   - `minTicket`, `expectedReturnMin`, `expectedReturnMax`, `historicalReturns`
   - `lockinMonths`, `liquidityNote`, `riskLevel`, `feeSummary`, `taxSummary`
   - `isMldPreferred`, `isSocialImpact`, `mfDistributionChannel`, `amfiSchemeCode`
   - `asOfDate` (ISO `YYYY-MM-DD`), `verifiedSource`, `isActive`
3. Run the ingestion script to rebuild `src/data/verified-offerings.json`:
   ```bash
   pnpm ingest:partners
   ```

### 3. Refresh Live Mutual Fund NAVs
```bash
pnpm sync:mf
```

### 4. Upsert into Live Supabase (`public.offerings`)
```bash
pnpm db:seed
```
- Uses `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` from `.env.local`.
- Performs an idempotent `ON CONFLICT (id) DO UPDATE` upsert so newly added instruments appear immediately in `/marketplace` and `/planner` without duplicating existing rows.

### 5. Verify & Commit
```bash
pnpm typecheck && pnpm test:unit
curl -s http://localhost:3000/api/health/supabase
```
Commit and push updated `src/data/verified-offerings.json` (never commit `.env.local`).

---

## Weekly Antigravity Automation Setup

Use Antigravity's **`/automation`** slash command to schedule this pipeline automatically every week:

- **Cadence:** Weekly — recommended **Monday at 9:00 AM IST** (`CRON_TZ=Asia/Kolkata 0 9 * * 1`)
- **Workspace:** `/Users/divyam/Code/ZeroInvest-dev`
- **Task Prompt:**

  > Check the Google Drive folder `Partners Data` (`folderId: 1yyzHwdtDj8BXFQX5KEG5skNT1Z2Qzlqb`) using `gdrive readonly` for any files added or modified in the last 7 days. Download and inspect new or updated partner factsheets, MLD term sheets, MF performance watches, and PMS/AIF disclosures, extract any new or updated instruments into the ZeroInvest catalog schema (`src/contracts/domain.ts`), and update `src/data/verified-offerings.json`. Then run `pnpm sync:mf` and `pnpm db:seed` (using `.env.local`) to upsert all offerings into live Supabase (`tfwmvgpevsprmxwmfsbg`, `public.offerings`). Verify with `pnpm typecheck`, `pnpm test:unit`, and a live count query on `public.offerings`. If `src/data/verified-offerings.json` changed, commit and push the update on `main` and summarize: (1) new files found, (2) new instruments added, (3) updated NAVs/returns, and (4) any skipped or conflicting entries.

---

## Required Environment Variables (`.env.local`)

- `NEXT_PUBLIC_SUPABASE_URL` / `SUPABASE_URL` — `https://tfwmvgpevsprmxwmfsbg.supabase.co`
- `NEXT_PUBLIC_SUPABASE_ANON_KEY` / `SUPABASE_ANON_KEY` — Supabase Publishable / Anon key
- `SUPABASE_SERVICE_ROLE_KEY` — Supabase Secret API key (`sb_secret_...`), required by `pnpm db:seed` to upsert into `public.offerings`
