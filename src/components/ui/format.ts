/**
 * ZeroInvest v2.0 Financial & Indian Numbering Formatters
 * Strictly enforces INR (₹) for domestic figures (USD only for explicit NRI/GIFT City sleeves)
 * and explicit +/- signs for returns.
 */

export function formatInrCompact(amount: number, currency: 'INR' | 'USD' = 'INR'): string {
  if (!Number.isFinite(amount)) return currency === 'USD' ? 'USD 0' : '₹0';
  const sign = amount < 0 ? '−' : '';
  const abs = Math.abs(amount);

  if (currency === 'USD') {
    if (abs >= 1_000_000) {
      return `${sign}USD ${(abs / 1_000_000).toFixed(2).replace(/\.00$/, '')} Mn`;
    }
    if (abs >= 1_000) {
      return `${sign}USD ${(abs / 1_000).toFixed(0)}k`;
    }
    return `${sign}USD ${abs.toLocaleString('en-US')}`;
  }

  if (abs >= 1_00_00_000) {
    const cr = abs / 1_00_00_000;
    const formatted = cr >= 10 ? cr.toFixed(1) : cr.toFixed(2);
    return `${sign}₹${formatted.replace(/\.00$/, '').replace(/(\.\d)0$/, '$1')} Cr`;
  }
  if (abs >= 1_00_000) {
    const lakh = abs / 1_00_000;
    const formatted = lakh >= 10 ? lakh.toFixed(1) : lakh.toFixed(2);
    return `${sign}₹${formatted.replace(/\.00$/, '').replace(/(\.\d)0$/, '$1')} L`;
  }
  return `${sign}₹${Math.round(abs).toLocaleString('en-IN')}`;
}

export function formatInrExact(amount: number, currency: 'INR' | 'USD' = 'INR'): string {
  if (!Number.isFinite(amount)) return currency === 'USD' ? 'USD 0' : '₹0';
  const sign = amount < 0 ? '−' : '';
  const abs = Math.round(Math.abs(amount));
  if (currency === 'USD') {
    return `${sign}USD ${abs.toLocaleString('en-US')}`;
  }
  return `${sign}₹${abs.toLocaleString('en-IN')}`;
}

/**
 * Formats decimal return rates (e.g., 0.125 -> "+12.5%") or percentage numbers.
 * When `isDecimal` is true (default for Contract C1 expectedReturnMin/Max), multiplies by 100.
 */
export function formatSignedPct(
  value: number | null | undefined,
  options?: { isDecimal?: boolean; digits?: number; showPlus?: boolean }
): string {
  if (value === null || value === undefined || !Number.isFinite(value)) {
    return '—';
  }
  const isDecimal = options?.isDecimal ?? true;
  const digits = options?.digits ?? 1;
  const showPlus = options?.showPlus ?? true;
  const pct = isDecimal ? value * 100 : value;

  if (Math.abs(pct) < 0.0001) {
    return '0.0%';
  }
  const sign = pct > 0 ? (showPlus ? '+' : '') : '−';
  return `${sign}${Math.abs(pct).toFixed(digits)}%`;
}

export function formatReturnRange(minDecimal: number, maxDecimal: number | null): string {
  const minPct = (minDecimal * 100).toFixed(1).replace(/\.0$/, '');
  if (maxDecimal === null || maxDecimal === undefined) {
    return `${minPct}%+ p.a.`;
  }
  const maxPct = (maxDecimal * 100).toFixed(1).replace(/\.0$/, '');
  if (minPct === maxPct) {
    return `${minPct}% p.a.`;
  }
  return `${minPct}%–${maxPct}% p.a.`;
}

export function formatLockin(months: number): string {
  if (months <= 0) return 'Nil lock-in';
  if (months < 12) return `${months} ${months === 1 ? 'month' : 'months'}`;
  const years = months / 12;
  if (Number.isInteger(years)) {
    return `${years} ${years === 1 ? 'year' : 'years'}`;
  }
  return `${months} months (~${years.toFixed(1)} yrs)`;
}
