import React from 'react';
import type { Metadata } from 'next';
import { AdminWorkspace } from '@/components/admin';

export const metadata: Metadata = {
  title: 'Admin Configuration — ZeroInvest',
  description:
    'Manage ZeroInvest representatives, Cal.id booking URLs, default planning parameters, and Social Impact priority flags.',
};

export default function AdminPage() {
  return <AdminWorkspace />;
}
