import React, { Suspense } from 'react';
import type { Metadata } from 'next';
import { MarketplaceExplorer } from '@/components/marketplace';

export const metadata: Metadata = {
  title: 'Investment Explorer Marketplace — ZeroInvest',
  description:
    'Open unified cross-category investment discovery from sub-₹1 Lakh Centricity & NJ Mutual Funds to Principal-Protected MLDs, Northern Arc Social Impact Debt, SIFs, and PMS/AIFs.',
};

function MarketplaceLoadingFallback() {
  return (
    <div className="min-h-screen bg-canvas px-4 py-12 sm:px-8">
      <div className="mx-auto max-w-page space-y-6">
        <div className="h-56 animate-pulse rounded-hero bg-royal/90" />
        <div className="h-44 animate-pulse rounded-card bg-soft" />
        <div className="grid gap-6 md:grid-cols-2 xl:grid-cols-3">
          {[1, 2, 3].map((n) => (
            <div key={n} className="h-96 animate-pulse rounded-card bg-soft" />
          ))}
        </div>
      </div>
    </div>
  );
}

export default function MarketplacePage() {
  return (
    <Suspense fallback={<MarketplaceLoadingFallback />}>
      <MarketplaceExplorer />
    </Suspense>
  );
}
