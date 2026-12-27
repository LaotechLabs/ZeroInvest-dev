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
    elevated: 'data-card rounded-card bg-canvas text-ink',
    soft: 'card-layered rounded-card bg-soft text-ink',
    'dark-anchor':
      'rounded-card bg-royal text-cream border border-hairline-dark shadow-zen-dark',
    highlight:
      'rounded-card bg-[rgba(123,95,168,0.06)] border border-plum/30 shadow-zen text-ink',
  }[variant];

  const paddingClasses = {
    sm: 'p-5',
    md: 'p-7 md:p-8',
    lg: 'p-8 md:p-10',
  }[padding];

  return (
    <div className={clsx(variantClasses, paddingClasses, className)} {...rest}>
      {children}
    </div>
  );
}
