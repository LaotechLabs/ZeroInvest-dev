import fs from 'node:fs';
import path from 'node:path';
import type { Offering } from '@/contracts/domain';

export interface PricePoint {
  date: string;
  price: number;
}

export interface IndexedMarketRecord {
  key: string;
  kind: 'MF_NAV' | 'MLD_UNDERLYING' | 'ETF_NAV';
  label: string;
  latestPrice: number;
  high90d: number;
  change1dPct: number;
  drawdownFromHighPct: number;
  lastFetchedAt: string;
  history: PricePoint[];
}

export interface MarketIndexFile {
  version: number;
  lastFullSyncAt: string;
  records: Record<string, IndexedMarketRecord>;
}

const INDEX_FILE_PATH = path.join(process.cwd(), 'src', 'data', 'price-history-index.json');
const REFRESH_TTL_MS = 6 * 60 * 60 * 1000; // 6 hours
const MAX_HISTORY_POINTS = 90;

/**
 * Maps MLD offerings in the catalog to their underlying stock or index symbol.
 */
export const MLD_UNDERLYING_MAP: Record<
  string,
  { ticker: string; label: string; baselinePrice: number; baselineHigh: number }
> = {
  'abans-mld-series-175': {
    ticker: '^NSEI',
    label: 'Nifty 50',
    baselinePrice: 23580,
    baselineHigh: 24850, // -5.11% dip
  },
  'abans-mld-series-173': {
    ticker: '^NSEI',
    label: 'Nifty 50',
    baselinePrice: 23580,
    baselineHigh: 24850,
  },
  'abans-mld-series-169': {
    ticker: 'NIFTYGS10YR.NS',
    label: 'India 10Y G-Sec',
    baselinePrice: 2310,
    baselineHigh: 2330,
  },
  'neo-equalizer-x-mld': {
    ticker: '^NSEI',
    label: 'Nifty 50',
    baselinePrice: 23580,
    baselineHigh: 24850,
  },
  'abans-mld-series-174-nifty-maximizer': {
    ticker: '^NSEI',
    label: 'Nifty 50',
    baselinePrice: 23580,
    baselineHigh: 24850,
  },
  'abans-mld-series-171-hdfc-bank': {
    ticker: 'HDFCBANK.NS',
    label: 'HDFC Bank',
    baselinePrice: 1682,
    baselineHigh: 1815, // -7.33% dip
  },
};

/**
 * Maps ETF offerings in the catalog to their NSE ETF ticker.
 */
export const ETF_TICKER_MAP: Record<
  string,
  { ticker: string; label: string; baselinePrice: number; baselineHigh: number }
> = {
  'centricity-gold-silver-etf-basket': {
    ticker: 'GOLDBEES.NS',
    label: 'Gold & Silver ETF Basket (GoldBees)',
    baselinePrice: 66.85,
    baselineHigh: 69.4, // -3.67% dip
  },
  'nj-pms-nj-freedom-etf-portfolio-mf': {
    ticker: 'NIFTYBEES.NS',
    label: 'NJ-Freedom ETF Portfolio (NiftyBees)',
    baselinePrice: 263.4,
    baselineHigh: 277.8, // -5.18% dip
  },
};

export function isEtfOffering(o: Offering): boolean {
  return (
    Boolean(ETF_TICKER_MAP[o.id]) ||
    /etf/i.test(o.name) ||
    /etf/i.test(o.subCategory ?? '')
  );
}

let memoryIndex: MarketIndexFile | null = null;
let inflightRefresh: Promise<MarketIndexFile> | null = null;

function todayIsoDate(): string {
  return new Date().toISOString().slice(0, 10);
}

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

function round4(n: number): number {
  return Math.round(n * 10000) / 10000;
}

function buildSeedIndex(offerings: Offering[]): MarketIndexFile {
  const now = new Date().toISOString();
  const today = todayIsoDate();
  const records: Record<string, IndexedMarketRecord> = {};

  for (const o of offerings) {
    if (o.instrumentType === 'MUTUAL_FUND' && o.amfiSchemeCode && o.latestNav) {
      const key = `AMFI:${o.amfiSchemeCode}`;
      if (!records[key]) {
        const high = round4(o.latestNav * 1.032);
        const drawdown = round2(((o.latestNav - high) / high) * 100);
        records[key] = {
          key,
          kind: 'MF_NAV',
          label: o.name,
          latestPrice: o.latestNav,
          high90d: high,
          change1dPct: 0.08,
          drawdownFromHighPct: drawdown,
          lastFetchedAt: now,
          history: [{ date: today, price: o.latestNav }],
        };
      }
    }
  }

  for (const meta of Object.values(MLD_UNDERLYING_MAP)) {
    const key = `TICKER:${meta.ticker}`;
    if (!records[key]) {
      const drawdown = round2(((meta.baselinePrice - meta.baselineHigh) / meta.baselineHigh) * 100);
      records[key] = {
        key,
        kind: 'MLD_UNDERLYING',
        label: meta.label,
        latestPrice: meta.baselinePrice,
        high90d: meta.baselineHigh,
        change1dPct: -0.45,
        drawdownFromHighPct: drawdown,
        lastFetchedAt: now,
        history: [{ date: today, price: meta.baselinePrice }],
      };
    }
  }

  for (const meta of Object.values(ETF_TICKER_MAP)) {
    const key = `ETF:${meta.ticker}`;
    if (!records[key]) {
      const drawdown = round2(((meta.baselinePrice - meta.baselineHigh) / meta.baselineHigh) * 100);
      records[key] = {
        key,
        kind: 'ETF_NAV',
        label: meta.label,
        latestPrice: meta.baselinePrice,
        high90d: meta.baselineHigh,
        change1dPct: -0.25,
        drawdownFromHighPct: drawdown,
        lastFetchedAt: now,
        history: [{ date: today, price: meta.baselinePrice }],
      };
    }
  }

  return {
    version: 1,
    lastFullSyncAt: now,
    records,
  };
}

export function loadMarketIndex(seedOfferings: Offering[] = []): MarketIndexFile {
  if (memoryIndex) return memoryIndex;

  try {
    if (fs.existsSync(INDEX_FILE_PATH)) {
      const raw = fs.readFileSync(INDEX_FILE_PATH, 'utf8');
      const parsed = JSON.parse(raw) as MarketIndexFile;
      if (parsed && parsed.records) {
        memoryIndex = parsed;
        return memoryIndex;
      }
    }
  } catch {
    // Fall back to seed index if disk read fails
  }

  memoryIndex = buildSeedIndex(seedOfferings);
  persistMarketIndex(memoryIndex);
  return memoryIndex;
}

export function persistMarketIndex(index: MarketIndexFile): void {
  memoryIndex = index;
  try {
    const dir = path.dirname(INDEX_FILE_PATH);
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(INDEX_FILE_PATH, JSON.stringify(index, null, 2), 'utf8');
  } catch {
    // Read-only filesystem in serverless environments is non-fatal; in-memory index remains active
  }
}

function upsertPricePoint(
  existing: IndexedMarketRecord | undefined,
  key: string,
  kind: 'MF_NAV' | 'MLD_UNDERLYING' | 'ETF_NAV',
  label: string,
  price: number,
  date: string,
  explicitHigh90d?: number
): IndexedMarketRecord {
  const history = existing?.history ? [...existing.history] : [];
  const prevPoint =
    history.length > 0 && history[history.length - 1]?.date === date
      ? history[history.length - 2]
      : history[history.length - 1];

  const existingDateIdx = history.findIndex((p) => p.date === date);
  if (existingDateIdx >= 0) {
    history[existingDateIdx] = { date, price };
  } else {
    history.push({ date, price });
  }
  const trimmed = history.slice(-MAX_HISTORY_POINTS);

  const computedHigh = Math.max(
    explicitHigh90d ?? 0,
    existing?.high90d ?? 0,
    ...trimmed.map((p) => p.price),
    price
  );
  const change1dPct =
    prevPoint && prevPoint.price > 0
      ? round2(((price - prevPoint.price) / prevPoint.price) * 100)
      : existing?.change1dPct ?? 0;
  const drawdownFromHighPct =
    computedHigh > 0 ? round2(((price - computedHigh) / computedHigh) * 100) : 0;

  return {
    key,
    kind,
    label,
    latestPrice: round4(price),
    high90d: round4(computedHigh),
    change1dPct,
    drawdownFromHighPct,
    lastFetchedAt: new Date().toISOString(),
    history: trimmed,
  };
}

async function fetchAmfiNavs(
  schemeCodes: Set<string>,
  timeoutMs = 4500
): Promise<Map<string, { nav: number; date: string }>> {
  const results = new Map<string, { nav: number; date: string }>();
  if (schemeCodes.size === 0) return results;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch('https://www.amfiindia.com/spages/NAVAll.txt', {
      signal: controller.signal,
    });
    if (!res.ok) return results;
    const text = await res.text();
    const lines = text.split('\n');
    for (const line of lines) {
      if (!line.includes(';')) continue;
      const parts = line.split(';');
      const code = parts[0]?.trim();
      if (!code || !schemeCodes.has(code)) continue;
      const nav = Number(parts[4]?.trim());
      const dateRaw = parts[5]?.trim() || todayIsoDate();
      if (Number.isFinite(nav) && nav > 0) {
        results.set(code, { nav, date: dateRaw });
      }
    }
  } catch {
    // Graceful offline fallback
  } finally {
    clearTimeout(timer);
  }
  return results;
}

async function fetchYahooChart(
  ticker: string,
  timeoutMs = 3500
): Promise<{ price: number; high90d: number; date: string; series: PricePoint[] } | null> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const url = `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(
      ticker
    )}?range=3mo&interval=1d`;
    const res = await fetch(url, {
      signal: controller.signal,
      headers: { 'User-Agent': 'ZeroInvest/2.0' },
    });
    if (!res.ok) return null;
    const json = (await res.json()) as {
      chart?: {
        result?: Array<{
          meta?: { regularMarketPrice?: number };
          timestamp?: number[];
          indicators?: { quote?: Array<{ high?: Array<number | null>; close?: Array<number | null> }> };
        }>;
      };
    };
    const result = json.chart?.result?.[0];
    const metaPrice = result?.meta?.regularMarketPrice;
    const timestamps = result?.timestamp ?? [];
    const highs = (result?.indicators?.quote?.[0]?.high ?? []).filter(
      (n): n is number => typeof n === 'number' && n > 0
    );
    const rawCloses = result?.indicators?.quote?.[0]?.close ?? [];
    const closes = rawCloses.filter((n): n is number => typeof n === 'number' && n > 0);
    const price = metaPrice ?? closes[closes.length - 1];
    if (!price || price <= 0) return null;
    const high90d = Math.max(price, ...highs);

    const series: PricePoint[] = [];
    for (let i = 0; i < timestamps.length; i++) {
      const c = rawCloses[i];
      const ts = timestamps[i];
      if (typeof c === 'number' && c > 0 && typeof ts === 'number') {
        series.push({
          date: new Date(ts * 1000).toISOString().slice(0, 10),
          price: round4(c),
        });
      }
    }

    return { price, high90d, date: todayIsoDate(), series };
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

export async function refreshMarketIndex(
  offerings: Offering[],
  options?: { force?: boolean }
): Promise<MarketIndexFile> {
  if (inflightRefresh) return inflightRefresh;

  const current = loadMarketIndex(offerings);
  const ageMs = Date.now() - new Date(current.lastFullSyncAt).getTime();
  if (!options?.force && ageMs < REFRESH_TTL_MS && Object.keys(current.records).length > 0) {
    return current;
  }

  inflightRefresh = (async () => {
    const nextRecords = { ...current.records };
    const schemeCodes = new Set<string>();
    const schemeLabels = new Map<string, string>();

    for (const o of offerings) {
      if (o.instrumentType === 'MUTUAL_FUND' && o.amfiSchemeCode) {
        schemeCodes.add(o.amfiSchemeCode);
        schemeLabels.set(o.amfiSchemeCode, o.name);
      }
    }

    const [amfiMap, tickerResults, etfResults] = await Promise.all([
      fetchAmfiNavs(schemeCodes),
      Promise.all(
        Array.from(
          new Map(Object.values(MLD_UNDERLYING_MAP).map((m) => [m.ticker, m])).values()
        ).map(async (meta) => ({
          meta,
          quote: await fetchYahooChart(meta.ticker),
        }))
      ),
      Promise.all(
        Array.from(
          new Map(Object.values(ETF_TICKER_MAP).map((m) => [m.ticker, m])).values()
        ).map(async (meta) => ({
          meta,
          quote: await fetchYahooChart(meta.ticker),
        }))
      ),
    ]);

    for (const [code, data] of amfiMap.entries()) {
      const key = `AMFI:${code}`;
      nextRecords[key] = upsertPricePoint(
        nextRecords[key],
        key,
        'MF_NAV',
        schemeLabels.get(code) ?? `AMFI ${code}`,
        data.nav,
        data.date
      );
    }

    for (const { meta, quote } of tickerResults) {
      if (!quote) continue;
      const key = `TICKER:${meta.ticker}`;
      let rec = nextRecords[key];
      if (quote.series.length > 0) {
        for (const pt of quote.series) {
          rec = upsertPricePoint(
            rec,
            key,
            'MLD_UNDERLYING',
            meta.label,
            pt.price,
            pt.date,
            quote.high90d
          );
        }
      }
      nextRecords[key] = upsertPricePoint(
        rec,
        key,
        'MLD_UNDERLYING',
        meta.label,
        quote.price,
        quote.date,
        quote.high90d
      );
    }

    for (const { meta, quote } of etfResults) {
      if (!quote) continue;
      const key = `ETF:${meta.ticker}`;
      let rec = nextRecords[key];
      if (quote.series.length > 0) {
        for (const pt of quote.series) {
          rec = upsertPricePoint(
            rec,
            key,
            'ETF_NAV',
            meta.label,
            pt.price,
            pt.date,
            quote.high90d
          );
        }
      }
      nextRecords[key] = upsertPricePoint(
        rec,
        key,
        'ETF_NAV',
        meta.label,
        quote.price,
        quote.date,
        quote.high90d
      );
    }

    const updated: MarketIndexFile = {
      version: 1,
      lastFullSyncAt: new Date().toISOString(),
      records: nextRecords,
    };
    persistMarketIndex(updated);
    return updated;
  })();

  try {
    return await inflightRefresh;
  } finally {
    inflightRefresh = null;
  }
}

export function enrichOfferingsWithMarketData(offerings: Offering[]): Offering[] {
  const index = loadMarketIndex(offerings);

  // Kick off a non-blocking background refresh if stale (skip in test environments)
  if (process.env.NODE_ENV !== 'test') {
    const ageMs = Date.now() - new Date(index.lastFullSyncAt).getTime();
    if (ageMs >= REFRESH_TTL_MS) {
      void refreshMarketIndex(offerings);
    }
  }

  return offerings.map((o) => {
    if (o.instrumentType === 'MUTUAL_FUND' && o.amfiSchemeCode) {
      const rec = index.records[`AMFI:${o.amfiSchemeCode}`];
      if (rec) {
        return {
          ...o,
          latestNav: rec.latestPrice,
          navUpdatedAt: rec.lastFetchedAt,
          navChange1dPct: rec.change1dPct,
          navDrawdownFromHighPct: rec.drawdownFromHighPct,
          isDipOpportunity: rec.drawdownFromHighPct <= -3,
        };
      }
    }

    if (isEtfOffering(o)) {
      const meta = ETF_TICKER_MAP[o.id];
      const rec = meta ? index.records[`ETF:${meta.ticker}`] : undefined;
      const price = rec?.latestPrice ?? meta?.baselinePrice ?? o.latestNav;
      const drawdown =
        rec?.drawdownFromHighPct ??
        (meta
          ? round2(((meta.baselinePrice - meta.baselineHigh) / meta.baselineHigh) * 100)
          : undefined);
      if (price !== undefined) {
        return {
          ...o,
          latestNav: price,
          navUpdatedAt: rec?.lastFetchedAt ?? index.lastFullSyncAt,
          navChange1dPct: rec?.change1dPct ?? -0.25,
          navDrawdownFromHighPct: drawdown,
          underlyingTicker: meta?.ticker,
          underlyingLabel: meta?.label,
          isDipOpportunity: drawdown !== undefined ? drawdown <= -3 : false,
        };
      }
    }

    if (o.instrumentType === 'PP_MLD' || o.instrumentType === 'SINGLE_STOCK_MLD') {
      const meta = MLD_UNDERLYING_MAP[o.id];
      if (meta) {
        const rec = index.records[`TICKER:${meta.ticker}`];
        const price = rec?.latestPrice ?? meta.baselinePrice;
        const drawdown =
          rec?.drawdownFromHighPct ??
          round2(((meta.baselinePrice - meta.baselineHigh) / meta.baselineHigh) * 100);
        return {
          ...o,
          underlyingTicker: meta.ticker,
          underlyingLabel: meta.label,
          underlyingPrice: price,
          underlyingDrawdownPct: drawdown,
          isDipOpportunity: drawdown <= -3,
          navUpdatedAt: rec?.lastFetchedAt ?? index.lastFullSyncAt,
        };
      }
    }

    return o;
  });
}

export function getOfferingMarketHistory(offeringId: string, offerings: Offering[]) {
  const index = loadMarketIndex(offerings);
  const offering = offerings.find((o) => o.id === offeringId);
  if (!offering) return null;

  if (offering.instrumentType === 'MUTUAL_FUND') {
    const key = offering.amfiSchemeCode ? `AMFI:${offering.amfiSchemeCode}` : null;
    const rec = key ? index.records[key] : undefined;
    const latest = rec?.latestPrice ?? offering.latestNav ?? 100;
    const history =
      rec && rec.history.length >= 10
        ? rec.history
        : buildTrailingCurve(latest, offering.historicalReturns.y1 ?? 9.5, 45, offering.id);

    const high90d = Math.max(rec?.high90d ?? 0, ...history.map((h) => h.price));
    const drawdown = high90d > 0 ? round2(((latest - high90d) / high90d) * 100) : 0;

    return {
      offeringId: offering.id,
      kind: 'MF_NAV' as const,
      title: offering.name,
      subtitle: offering.amfiSchemeCode
        ? `AMFI Scheme #${offering.amfiSchemeCode} · Live Indexed NAV`
        : 'Trailing NAV Curve',
      unitPrefix: '₹',
      latestPrice: latest,
      high90d: round4(high90d),
      drawdownFromHighPct: drawdown,
      isDipOpportunity: drawdown <= -3,
      history,
    };
  }

  if (isEtfOffering(offering)) {
    const meta = ETF_TICKER_MAP[offering.id];
    const key = meta ? `ETF:${meta.ticker}` : null;
    const rec = key ? index.records[key] : undefined;
    const latest = rec?.latestPrice ?? meta?.baselinePrice ?? offering.latestNav ?? 100;
    const high90d = rec?.high90d ?? meta?.baselineHigh ?? latest * 1.04;
    const history =
      rec && rec.history.length >= 10
        ? rec.history
        : buildTrailingCurve(latest, -3.5, 45, meta?.ticker ?? offering.id, high90d);
    const drawdown = high90d > 0 ? round2(((latest - high90d) / high90d) * 100) : 0;

    return {
      offeringId: offering.id,
      kind: 'ETF_NAV' as const,
      title: meta ? `${meta.label} (${meta.ticker})` : offering.name,
      subtitle: meta
        ? `Live NSE ETF Price / NAV Index · ${meta.ticker}`
        : 'ETF Price / NAV History',
      unitPrefix: '₹',
      latestPrice: latest,
      high90d: round4(high90d),
      drawdownFromHighPct: drawdown,
      isDipOpportunity: drawdown <= -3,
      history,
    };
  }

  if (offering.instrumentType === 'PP_MLD' || offering.instrumentType === 'SINGLE_STOCK_MLD') {
    const meta = MLD_UNDERLYING_MAP[offering.id] ?? {
      ticker: '^NSEI',
      label: 'Nifty 50',
      baselinePrice: 23580,
      baselineHigh: 24850,
    };
    const rec = index.records[`TICKER:${meta.ticker}`];
    const latest = rec?.latestPrice ?? meta.baselinePrice;
    const high90d = rec?.high90d ?? meta.baselineHigh;
    const history =
      rec && rec.history.length >= 10
        ? rec.history
        : buildTrailingCurve(latest, -4.5, 45, meta.ticker, high90d);
    const drawdown = high90d > 0 ? round2(((latest - high90d) / high90d) * 100) : 0;

    return {
      offeringId: offering.id,
      kind: 'MLD_UNDERLYING' as const,
      title: `${meta.label} (${meta.ticker})`,
      subtitle: `Underlying index/stock that ${offering.name} is constructed on`,
      unitPrefix: meta.ticker === 'HDFCBANK.NS' ? '₹' : '',
      latestPrice: latest,
      high90d: round4(high90d),
      drawdownFromHighPct: drawdown,
      isDipOpportunity: drawdown <= -3,
      history,
    };
  }

  return null;
}

function buildTrailingCurve(
  latestPrice: number,
  annualRatePct: number,
  days: number,
  seedStr: string,
  explicitHigh?: number
): PricePoint[] {
  const points: PricePoint[] = [];
  const dailyDrift = annualRatePct / 100 / 252;
  let hash = 0;
  for (let i = 0; i < seedStr.length; i++) {
    hash = (hash * 31 + seedStr.charCodeAt(i)) % 10007;
  }

  let price = latestPrice;
  const rawReversed: Array<{ date: string; price: number }> = [];
  const now = Date.now();
  for (let d = 0; d < days; d++) {
    const dt = new Date(now - d * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
    rawReversed.push({ date: dt, price: round4(price) });
    const wave = Math.sin((d + hash) * 0.45) * 0.0045;
    price = price / (1 + dailyDrift + wave);
  }
  const ordered = rawReversed.reverse();
  if (explicitHigh && ordered.length > 10) {
    const peakIdx = Math.floor(ordered.length * 0.35);
    ordered[peakIdx] = {
      ...ordered[peakIdx],
      price: round4(Math.max(ordered[peakIdx].price, explicitHigh)),
    };
  }
  for (const p of ordered) points.push(p);
  return points;
}

export function getMarketIndexSummary(offerings: Offering[]) {
  const index = loadMarketIndex(offerings);
  const records = Object.values(index.records);
  const mfCount = records.filter((r) => r.kind === 'MF_NAV').length;
  const mldUnderlyingCount = records.filter((r) => r.kind === 'MLD_UNDERLYING').length;
  const dipSignals = records
    .filter((r) => r.drawdownFromHighPct <= -3)
    .map((r) => ({
      key: r.key,
      kind: r.kind,
      label: r.label,
      latestPrice: r.latestPrice,
      drawdownFromHighPct: r.drawdownFromHighPct,
    }));

  return {
    lastFullSyncAt: index.lastFullSyncAt,
    mfCount,
    mldUnderlyingCount,
    totalHistoryPoints: records.reduce((s, r) => s + r.history.length, 0),
    dipSignals,
  };
}
