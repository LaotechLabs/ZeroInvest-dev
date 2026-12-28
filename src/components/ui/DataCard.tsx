import React from 'react';
import clsx from 'clsx';

export interface DataCardProps extends React.HTMLAttributes<HTMLDivElement> {
  variant?: 'elevated' | 'soft' | 'dark-anchor' | 'highlight';
  padding?: 'sm' | 'md' | 'lg';
}

export function DataCard({
  variant = 'elevated',
  padding = 'md',
  className,
  children,
  ...rest
}: DataCardProps) {
  const variantClasses = {
    elevated: 'data-card rounded-[24px] sm:rounded-card bg-canvas text-ink',
    soft: 'card-layered rounded-[24px] sm:rounded-card bg-soft text-ink',
    'dark-anchor':
      'rounded-[24px] sm:rounded-card bg-royal text-cream border border-hairline-dark shadow-zen-dark',
    highlight:
      'rounded-[24px] sm:rounded-card bg-[rgba(123,95,168,0.06)] border border-plum/30 shadow-zen text-ink',
  }[variant];

  const paddingClasses = {
    sm: 'p-4 sm:p-5',
    md: 'p-5 sm:p-7 md:p-8',
    lg: 'p-5 sm:p-8 md:p-10',
  }[padding];

  return (
    <div className={clsx('min-w-0', variantClasses, paddingClasses, className)} {...rest}>
      {children}
    </div>
  );
}
