import fs from 'node:fs';
import path from 'node:path';
import { createClient } from '@supabase/supabase-js';
import type { Offering } from '../src/contracts/domain';

function loadEnvLocal() {
  const envPath = path.join(process.cwd(), '.env.local');
  if (!fs.existsSync(envPath)) return;
  const lines = fs.readFileSync(envPath, 'utf8').split('\n');
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#') || !trimmed.includes('=')) continue;
    const eq = trimmed.indexOf('=');
    const key = trimmed.slice(0, eq).trim();
    const val = trimmed.slice(eq + 1).trim();
    if (!process.env[key]) {
      process.env[key] = val;
    }
  }
}

async function main() {
  loadEnvLocal();
  const url = process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!url || !serviceRoleKey || url.includes('your-project-ref')) {
    console.error(
      'Missing live SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY in .env.local. Update .env.local first and re-run `pnpm db:seed`.'
    );
    process.exit(1);
  }

  const supabase = createClient(url, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  const offeringsPath = path.join(process.cwd(), 'src', 'data', 'verified-offerings.json');
  const offerings = JSON.parse(fs.readFileSync(offeringsPath, 'utf8')) as Offering[];

  const rows = offerings.map((o) => ({
    id: o.id,
    name: o.name,
    partner: o.partner,
    tier: o.tier,
    instrument_type: o.instrumentType,
    currency: o.currency,
    min_ticket: o.minTicket,
    expected_return_min: o.expectedReturnMin,
    expected_return_max: o.expectedReturnMax,
    historical_returns: o.historicalReturns ?? {},
    lockin_months: o.lockinMonths,
    liquidity_note: o.liquidityNote ?? '',
    risk_level: o.riskLevel,
    fee_summary: o.feeSummary ?? '',
    tax_summary: o.taxSummary ?? '',
    is_mld_preferred: o.isMldPreferred,
    is_social_impact: o.isSocialImpact,
    mf_distribution_channel: o.mfDistributionChannel ?? null,
    amfi_scheme_code: o.amfiSchemeCode ?? null,
    latest_nav: o.latestNav ?? null,
    sub_category: o.subCategory ?? null,
    strategy_thesis: o.strategyThesis ?? null,
    benchmark: o.benchmark ?? null,
    aum_cr: o.aumCr ?? null,
    return_metric: o.returnMetric ?? null,
    pros: o.pros ?? [],
    risks: o.risks ?? [],
    as_of_date: o.asOfDate,
    verified_source: o.verifiedSource,
    is_active: o.isActive,
  }));

  const chunkSize = 50;
  let upserted = 0;
  for (let i = 0; i < rows.length; i += chunkSize) {
    const chunk = rows.slice(i, i + chunkSize);
    const { error } = await supabase.from('offerings').upsert(chunk, { onConflict: 'id' });
    if (error) {
      console.error('Supabase upsert error:', error.message);
      process.exit(1);
    }
    upserted += chunk.length;
  }

  console.log(`Seeded ${upserted} offerings into Supabase public.offerings.`);
}

void main();
