import React from 'react';
import clsx from 'clsx';

export interface RoyalHeroProps {
  eyebrow?: string;
  title: React.ReactNode;
  subtitle?: React.ReactNode;
  actions?: React.ReactNode;
  aside?: React.ReactNode;
  rounded?: boolean;
  className?: string;
  children?: React.ReactNode;
}

/**
 * Deep Royal Purple (#2D1B4E) Hero Anchor Shell per zeroinvest-brand v2.0
 */
export function RoyalHero({
  eyebrow,
  title,
  subtitle,
  actions,
  aside,
  rounded = true,
  className,
  children,
}: RoyalHeroProps) {
  return (
    <section
      className={clsx(
        'hero-section relative overflow-hidden bg-royal text-cream',
        rounded
          ? 'rounded-[28px] px-5 py-8 sm:rounded-hero sm:px-10 sm:py-12 md:px-14 md:py-16'
          : 'px-5 py-10 sm:px-6 sm:py-14 md:py-20',
        className
      )}
    >
      <div className="mx-auto max-w-page">
        <div
          className={clsx(
            'grid items-center gap-7 sm:gap-10',
            aside ? 'lg:grid-cols-12' : 'grid-cols-1'
          )}
        >
          <div className={clsx('min-w-0', aside ? 'lg:col-span-7' : 'max-w-3xl')}>
            {eyebrow ? (
              <p className="eyebrow mb-3 text-[11px] font-medium uppercase tracking-[0.22em] text-violet sm:mb-4 sm:text-xs sm:tracking-eyebrow">
                {eyebrow}
              </p>
            ) : null}
            <h1 className="font-heading text-3xl font-extrabold leading-[1.12] tracking-heading text-cream sm:text-5xl lg:text-[60px]">
              {title}
            </h1>
            {subtitle ? (
              <div className="hero-subtitle mt-4 max-w-2xl text-base font-light leading-relaxed text-cream/85 sm:mt-5 sm:text-lg">
                {subtitle}
              </div>
            ) : null}
            {actions ? (
              <div className="mt-6 flex flex-col gap-3 sm:mt-8 sm:flex-row sm:flex-wrap sm:items-center sm:gap-4">
                {actions}
              </div>
            ) : null}
          </div>
          {aside ? <div className="min-w-0 lg:col-span-5">{aside}</div> : null}
        </div>
        {children ? <div className="mt-8 sm:mt-10">{children}</div> : null}
      </div>
    </section>
  );
}
