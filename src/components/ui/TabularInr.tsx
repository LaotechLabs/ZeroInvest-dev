import React from 'react';
import clsx from 'clsx';
import { formatInrCompact, formatInrExact, formatSignedPct } from './format';

export interface TabularInrProps {
  amount: number;
  currency?: 'INR' | 'USD';
  compact?: boolean;
  className?: string;
}

export function TabularInr({
  amount,
  currency = 'INR',
  compact = true,
  className,
}: TabularInrProps) {
  const formatted = compact
    ? formatInrCompact(amount, currency)
    : formatInrExact(amount, currency);
  return (
    <span className={clsx('font-mono tabular-nums tracking-tight', className)}>
      {formatted}
    </span>
  );
}

export interface SignedReturnProps {
  value: number | null | undefined;
  isDecimal?: boolean;
  digits?: number;
  onDark?: boolean;
  className?: string;
}

export function SignedReturn({
  value,
  isDecimal = true,
  digits = 1,
  onDark = false,
  className,
}: SignedReturnProps) {
  if (value === null || value === undefined || !Number.isFinite(value)) {
    return <span className={clsx('font-mono tabular-nums text-ink-muted', className)}>—</span>;
  }

  const toneClass =
    value > 0
      ? onDark
        ? 'text-positive-dark'
        : 'text-positive-bold'
      : value < 0
      ? 'text-negative'
      : onDark
      ? 'text-cream'
      : 'text-ink-body';

  return (
    <span className={clsx('font-mono tabular-nums font-medium', toneClass, className)}>
      {formatSignedPct(value, { isDecimal, digits, showPlus: true })}
    </span>
  );
}
