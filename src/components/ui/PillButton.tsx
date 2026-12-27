import React from 'react';
import clsx from 'clsx';

export type PillButtonVariant = 'primary' | 'hero' | 'secondary' | 'outline' | 'ghost' | 'danger';
export type PillButtonSize = 'sm' | 'md' | 'lg';

export interface PillButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: PillButtonVariant;
  size?: PillButtonSize;
  leftIcon?: React.ReactNode;
  rightIcon?: React.ReactNode;
}

const VARIANT_CLASSES: Record<PillButtonVariant, string> = {
  primary:
    'bg-plum text-white hover:bg-plum-hover shadow-sm focus-visible:ring-2 focus-visible:ring-plum focus-visible:ring-offset-2',
  hero:
    'bg-plum text-cream hover:bg-plum-hover-dark shadow-zen-dark focus-visible:ring-2 focus-visible:ring-violet focus-visible:ring-offset-2 focus-visible:ring-offset-royal',
  secondary:
    'bg-mist text-royal hover:bg-lilac focus-visible:ring-2 focus-visible:ring-plum focus-visible:ring-offset-2',
  outline:
    'border border-hairline-md bg-white text-royal hover:border-plum hover:bg-soft focus-visible:ring-2 focus-visible:ring-plum focus-visible:ring-offset-2',
  ghost:
    'bg-transparent text-ink-body hover:bg-mist hover:text-royal focus-visible:ring-2 focus-visible:ring-plum',
  danger:
    'bg-negative text-white hover:opacity-90 focus-visible:ring-2 focus-visible:ring-negative focus-visible:ring-offset-2',
};

const SIZE_CLASSES: Record<PillButtonSize, string> = {
  sm: 'px-4 py-1.5 text-xs font-medium gap-1.5',
  md: 'px-5 py-2.5 text-sm font-medium gap-2',
  lg: 'px-7 py-3.5 text-base font-medium gap-2.5',
};

export function PillButton({
  variant = 'primary',
  size = 'md',
  leftIcon,
  rightIcon,
  className,
  children,
  type = 'button',
  ...rest
}: PillButtonProps) {
  return (
    <button
      type={type}
      className={clsx(
        'inline-flex items-center justify-center rounded-full transition-all duration-200 disabled:cursor-not-allowed disabled:opacity-50',
        VARIANT_CLASSES[variant],
        SIZE_CLASSES[size],
        className
      )}
      {...rest}
    >
      {leftIcon ? <span className="shrink-0">{leftIcon}</span> : null}
      <span>{children}</span>
      {rightIcon ? <span className="shrink-0">{rightIcon}</span> : null}
    </button>
  );
}
