'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { ArrowRight, FileText, Loader2, Lock } from 'lucide-react';
import {
  AuthUserSession,
  Offering,
  ReportShareConfig,
  Representative,
  ShareAccessMode,
  ZeroInvestPlan,
} from '@/contracts/domain';
import { getPlatformClient } from '@/contracts/mocks';
import { DataCard, DisclaimerFooter, Header } from '@/components/ui';
import { ReportView } from '@/components/report';

export default function ReportsOwnerPage() {
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [session, setSession] = useState<AuthUserSession | null>(null);
  const [plan, setPlan] = useState<ZeroInvestPlan | null>(null);
  const [share, setShare] = useState<ReportShareConfig | null>(null);
  const [offerings, setOfferings] = useState<Offering[]>([]);
  const [representatives, setRepresentatives] = useState<Representative[]>([]);
  const [defaultCalIdUrl, setDefaultCalIdUrl] = useState('https://cal.id/divyam/discovery-call');

  useEffect(() => {
    let mounted = true;
    const load = async () => {
      const client = getPlatformClient();
      try {
        const s = await client.getSession();
        if (!mounted) return;
        setSession(s);
        if (!s) {
          setLoading(false);
          return;
        }
        const [current, catalogRes, repRes] = await Promise.all([
          client.getCurrentPlan(),
          client.listOfferings(),
          client.listRepresentatives(),
        ]);
        if (!mounted) return;
        setPlan(current.plan);
        setShare(current.share);
        setOfferings(catalogRes.offerings);
        setRepresentatives(repRes.representatives);
        setDefaultCalIdUrl(repRes.defaultCalIdUrl);
      } catch (err) {
        if (mounted) {
          setLoadError(
            err instanceof Error ? err.message : 'Unable to load your report right now.'
          );
        }
      } finally {
        if (mounted) setLoading(false);
      }
    };
    void load();
    return () => {
      mounted = false;
    };
  }, []);

  const handleUpdateShare = async (accessMode: ShareAccessMode, allowedEmails: string[]) => {
    if (!share) return;
    const client = getPlatformClient();
    const updated = await client.updateReportShare(share.reportId, {
      accessMode,
      allowedEmails,
    });
    setShare(updated);
  };

  if (loading) {
    return (
      <div className="flex min-h-screen flex-col bg-canvas">
        <Header />
        <main className="mx-auto flex flex-1 max-w-page items-center justify-center px-4 py-20">
          <Loader2 className="h-7 w-7 animate-spin text-plum stroke-[1.5]" />
        </main>
        <DisclaimerFooter />
      </div>
    );
  }

  if (loadError) {
    return (
      <div className="flex min-h-screen flex-col bg-canvas">
        <Header />
        <main className="mx-auto flex flex-1 max-w-xl items-center px-4 py-20">
          <DataCard variant="elevated" className="w-full text-center">
            <h1 className="font-heading text-2xl font-extrabold text-royal">
              Could not load your report right now
            </h1>
            <p className="mt-2 text-sm text-ink-body">{loadError}</p>
            <div className="mt-6 flex justify-center gap-3">
              <button
                type="button"
                onClick={() => window.location.reload()}
                className="inline-flex items-center gap-2 rounded-full bg-plum px-6 py-2.5 text-sm font-medium text-white hover:bg-plum-hover"
              >
                Retry
              </button>
              <Link
                href="/planner"
                className="inline-flex items-center gap-2 rounded-full border border-hairline-md bg-white px-6 py-2.5 text-sm font-medium text-royal hover:bg-mist"
              >
                Back to Planner
              </Link>
            </div>
          </DataCard>
        </main>
        <DisclaimerFooter />
      </div>
    );
  }

  if (!session) {
    return (
      <div className="flex min-h-screen flex-col bg-canvas">
        <Header />
        <main className="mx-auto flex flex-1 max-w-xl items-center px-4 py-20">
          <DataCard variant="soft" className="w-full text-center">
            <Lock className="mx-auto h-8 w-8 text-plum stroke-[1.5]" />
            <h1 className="mt-4 font-heading text-2xl font-extrabold text-royal">
              Sign in to view your Personalised Report
            </h1>
            <div className="mt-6">
              <Link
                href="/auth?next=/reports"
                className="inline-flex items-center gap-2 rounded-full bg-plum px-6 py-2.5 text-sm font-medium text-white hover:bg-plum-hover"
              >
                <span>Go to Sign In</span>
                <ArrowRight className="h-4 w-4 stroke-[1.5]" />
              </Link>
            </div>
          </DataCard>
        </main>
        <DisclaimerFooter />
      </div>
    );
  }

  if (!plan || !share) {
    return (
      <div className="flex min-h-screen flex-col bg-canvas">
        <Header />
        <main className="mx-auto flex flex-1 max-w-xl items-center px-4 py-20">
          <DataCard variant="soft" className="w-full text-center">
            <FileText className="mx-auto h-8 w-8 text-plum stroke-[1.5]" />
            <h1 className="mt-4 font-heading text-2xl font-extrabold text-royal">
              Build your ZeroInvest Plan first
            </h1>
            <p className="mt-2 text-sm text-ink-body">
              Once you map your goals in the Planner, your exportable PDF and shareable report URL appear right here.
            </p>
            <div className="mt-6">
              <Link
                href="/planner"
                className="inline-flex items-center gap-2 rounded-full bg-plum px-6 py-2.5 text-sm font-medium text-white hover:bg-plum-hover"
              >
                <span>Open ZeroInvest Planner</span>
                <ArrowRight className="h-4 w-4 stroke-[1.5]" />
              </Link>
            </div>
          </DataCard>
        </main>
        <DisclaimerFooter />
      </div>
    );
  }

  const client = getPlatformClient();

  return (
    <div className="flex min-h-screen flex-col bg-canvas">
      <Header overHero />
      <main className="flex-1">
        <ReportView
          plan={plan}
          share={share}
          offerings={offerings}
          representatives={representatives}
          defaultCalIdUrl={defaultCalIdUrl}
          pdfUrl={client.getReportPdfUrl(plan.id)}
          ownerEmail={session.email}
          isOwner
          onUpdateShare={handleUpdateShare}
        />
      </main>
      <DisclaimerFooter />
    </div>
  );
}
