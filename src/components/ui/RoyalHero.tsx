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
        rounded ? 'rounded-hero px-6 py-12 sm:px-10 md:px-14 md:py-16' : 'px-6 py-14 md:py-20',
        className
      )}
    >
      <div className="mx-auto max-w-page">
        <div
          className={clsx(
            'grid items-center gap-10',
            aside ? 'lg:grid-cols-12' : 'grid-cols-1'
          )}
        >
          <div className={clsx(aside ? 'lg:col-span-7' : 'max-w-3xl')}>
            {eyebrow ? (
              <p className="eyebrow mb-4 text-xs font-medium uppercase tracking-eyebrow text-violet">
                {eyebrow}
              </p>
            ) : null}
            <h1 className="font-heading text-4xl font-extrabold leading-[1.1] tracking-heading text-cream sm:text-5xl lg:text-[60px]">
              {title}
            </h1>
            {subtitle ? (
              <div className="hero-subtitle mt-5 max-w-2xl text-lg font-light leading-relaxed text-cream/80">
                {subtitle}
              </div>
            ) : null}
            {actions ? <div className="mt-8 flex flex-wrap items-center gap-4">{actions}</div> : null}
          </div>
          {aside ? <div className="lg:col-span-5">{aside}</div> : null}
        </div>
        {children ? <div className="mt-10">{children}</div> : null}
      </div>
    </section>
  );
}
