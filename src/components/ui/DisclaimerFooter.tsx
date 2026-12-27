import React from 'react';
import Link from 'next/link';
import { MANDATORY_RISK_DISCLAIMER } from '@/contracts/domain';

export function DisclaimerFooter() {
  return (
    <footer className="mt-20 border-t border-hairline bg-soft text-ink-body">
      <div className="mx-auto max-w-page px-4 py-10 sm:px-8">
        <div className="flex flex-col justify-between gap-6 md:flex-row md:items-center">
          <div className="flex items-center gap-3">
            <img
              src="/logos/zeroinvest-mark-light.svg"
              alt="ZeroInvest Mark"
              className="h-7 w-7"
            />
            <div>
              <p className="font-heading text-sm font-extrabold tracking-tight text-royal">
                Calm wealth. Zero compromise.
              </p>
              <p className="text-xs text-ink-muted">
                Secure your foundation first, then beat markets passively with vetted partners.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-5 text-xs font-medium text-ink-muted">
            <Link href="/" className="hover:text-royal">
              Home
            </Link>
            <Link href="/marketplace" className="hover:text-royal">
              Investment Explorer Marketplace
            </Link>
            <Link href="/planner" className="hover:text-royal">
              ZeroInvest Planner
            </Link>
            <Link href="/reports" className="hover:text-royal">
              Personalised Report
            </Link>
          </div>
        </div>

        <div className="mt-6 border-t border-hairline pt-6 text-xs leading-relaxed text-ink-muted">
          <p className="font-medium text-ink-body">{MANDATORY_RISK_DISCLAIMER}</p>
          <p className="mt-1">
            Return figures across Tiers 1–3 are long-term design aims and historical factsheet references, not assured or guaranteed returns. Principal protection on structured products depends on issuer creditworthiness and holding to maturity.
          </p>
        </div>
      </div>
    </footer>
  );
}
