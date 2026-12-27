import React from 'react';
import type { Metadata } from 'next';
import { PlannerWorkspace } from '@/components/planner';

export const metadata: Metadata = {
  title: 'ZeroInvest Planner — Calm Three-Tier Wealth Plan',
  description:
    'Translate your finances and life goals into a serene three-tier ZeroInvest Passive Investment Plan backed by vetted partners.',
};

export default function PlannerPage() {
  return <PlannerWorkspace />;
}
