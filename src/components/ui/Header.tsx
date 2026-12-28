'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import clsx from 'clsx';
import { Compass, FileText, LogIn, LogOut, Shield, Sparkles } from 'lucide-react';
import { AuthUserSession } from '@/contracts/domain';
import {
  getGuestPreferencesCount,
  getPlatformClient,
  subscribeMockState,
} from '@/contracts/mocks';

export interface HeaderProps {
  overHero?: boolean;
}

/**
 * Sticky Global Header (96px) per UEP Section 3 & zeroinvest-brand v2.0
 */
export function Header({ overHero = false }: HeaderProps) {
  const pathname = usePathname();
  const [session, setSession] = useState<AuthUserSession | null>(null);
  const [guestPrefCount, setGuestPrefCount] = useState<number>(0);

  useEffect(() => {
    let mounted = true;
    const client = getPlatformClient();

    const refresh = async () => {
      try {
        const s = await client.getSession();
        if (mounted) {
          setSession(s);
          setGuestPrefCount(getGuestPreferencesCount());
        }
      } catch {
        if (mounted) {
          setGuestPrefCount(getGuestPreferencesCount());
        }
      }
    };

    void refresh();
    const unsubscribe = subscribeMockState(() => {
      void refresh();
    });

    return () => {
      mounted = false;
      unsubscribe();
    };
  }, [pathname]);

  const handleSignOut = async () => {
    const client = getPlatformClient();
    await client.signOut();
    setSession(null);
  };

  const navItems = [
    { href: '/planner', label: 'ZeroInvest Planner', icon: Sparkles },
    { href: '/marketplace', label: 'Marketplace', icon: Compass },
    ...(session?.isAdmin ? [{ href: '/admin', label: 'Admin', icon: Shield }] : []),
  ];

  return (
    <header
      className={clsx(
        'sticky top-0 z-40 w-full backdrop-blur-md transition-colors',
        overHero
          ? 'border-b border-hairline-dark bg-royal/95 text-cream'
          : 'border-b border-hairline bg-white/95 text-ink'
      )}
    >
      <div className="mx-auto flex h-16 max-w-page items-center justify-between gap-2 px-4 sm:h-20 sm:px-8 md:h-24">
        <Link href="/" className="flex shrink-0 items-center gap-2 focus:outline-none" aria-label="ZeroInvest Home">
          <img
            src={
              overHero
                ? '/logos/zeroinvest-lockup-dark.svg'
                : '/logos/zeroinvest-lockup-light.svg'
            }
            alt="ZeroInvest"
            className="h-7 w-auto min-w-[104px] sm:h-9 sm:min-w-[120px]"
          />
        </Link>

        <nav className="hidden items-center gap-8 md:flex" aria-label="Primary Navigation">
          {navItems.map((item) => {
            const isActive = pathname === item.href || pathname?.startsWith(`${item.href}/`);
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={clsx(
                  'nav-link inline-flex items-center gap-2 text-sm font-medium transition-colors',
                  isActive
                    ? overHero
                      ? 'text-violet'
                      : 'text-plum font-semibold'
                    : overHero
                    ? 'text-cream/85 hover:text-cream'
                    : 'text-ink-body hover:text-royal'
                )}
              >
                <Icon className="h-4 w-4 stroke-[1.5]" />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>

        <div className="flex items-center gap-3">
          {!session && guestPrefCount > 0 ? (
            <Link
              href="/auth?next=/planner"
              className={clsx(
                'hidden items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-medium sm:inline-flex',
                overHero
                  ? 'border border-violet/40 bg-royal-slate/60 text-cream hover:bg-royal-slate'
                  : 'border border-plum/30 bg-mist text-plum hover:bg-lilac'
              )}
            >
              <Sparkles className="h-3.5 w-3.5 stroke-[1.5]" />
              <span>
                {guestPrefCount} {guestPrefCount === 1 ? 'Preference' : 'Preferences'} Saved — Sign in
              </span>
            </Link>
          ) : null}

          {session ? (
            <div className="flex shrink-0 items-center gap-2 sm:gap-3">
              <Link
                href="/reports"
                className={clsx(
                  'inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-3 py-1.5 text-xs font-medium transition sm:px-4 sm:py-2 sm:text-sm',
                  overHero
                    ? 'bg-plum text-cream hover:bg-plum-hover-dark'
                    : 'bg-mist text-royal hover:bg-lilac'
                )}
              >
                <FileText className="h-3.5 w-3.5 shrink-0 stroke-[1.5] sm:h-4 sm:w-4" />
                <span className="sm:hidden">My Reports</span>
                <span className="hidden sm:inline">My Plan &amp; Report</span>
              </Link>
              <span
                className={clsx(
                  'hidden text-xs lg:inline-block',
                  overHero ? 'text-cream/75' : 'text-ink-muted'
                )}
              >
                {session.email}
              </span>
              <button
                type="button"
                onClick={handleSignOut}
                title="Sign out"
                aria-label="Sign out"
                className={clsx(
                  'inline-flex items-center gap-1 rounded-full border px-3 py-2 text-xs font-medium transition',
                  overHero
                    ? 'border-hairline-dark text-cream/80 hover:bg-royal-slate'
                    : 'border-hairline-md text-ink-muted hover:bg-soft hover:text-royal'
                )}
              >
                <LogOut className="h-3.5 w-3.5 stroke-[1.5]" />
                <span className="hidden sm:inline">Sign Out</span>
              </button>
            </div>
          ) : (
            <Link
              href="/auth"
              className={clsx(
                'inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full px-3.5 py-2 text-xs font-medium transition sm:gap-2 sm:px-5 sm:py-2.5 sm:text-sm',
                overHero
                  ? 'bg-plum text-cream hover:bg-plum-hover-dark'
                  : 'bg-plum text-white hover:bg-plum-hover'
              )}
            >
              <LogIn className="h-3.5 w-3.5 shrink-0 stroke-[1.5] sm:h-4 sm:w-4" />
              <span className="sm:hidden">Sign In</span>
              <span className="hidden sm:inline">Log In / Sign Up</span>
            </Link>
          )}
        </div>
      </div>

      {/* Mobile quick nav strip */}
      <nav
        aria-label="Mobile Navigation"
        className={clsx(
          'flex items-center justify-around border-t px-2 py-2 text-xs md:hidden',
          overHero ? 'border-hairline-dark bg-royal text-cream' : 'border-hairline bg-soft text-ink'
        )}
      >
        {navItems.map((item) => {
          const isActive = pathname === item.href || pathname?.startsWith(`${item.href}/`);
          const Icon = item.icon;
          return (
            <Link
              key={item.href}
              href={item.href}
              className={clsx(
                'inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 font-medium transition',
                isActive
                  ? overHero
                    ? 'bg-royal-slate/80 text-violet'
                    : 'bg-mist text-plum font-semibold'
                  : 'opacity-85'
              )}
            >
              <Icon className="h-3.5 w-3.5 shrink-0 stroke-[1.5]" />
              <span>{item.label === 'ZeroInvest Planner' ? 'Planner' : item.label}</span>
            </Link>
          );
        })}
      </nav>
    </header>
  );
}
