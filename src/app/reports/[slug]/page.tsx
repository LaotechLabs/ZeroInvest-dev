'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { FileX2, Loader2, Lock, ShieldAlert } from 'lucide-react';
import {
  Offering,
  ReportShareConfig,
  Representative,
  ZeroInvestPlan,
} from '@/contracts/domain';
import { PlatformError } from '@/contracts/errors';
import { getPlatformClient } from '@/contracts/mocks';
import { DataCard, DisclaimerFooter, Header } from '@/components/ui';
import { ReportView } from '@/components/report';

export default function SharedReportViewerPage() {
  const params = useParams<{ slug: string }>();
  const slug = params?.slug ?? '';

  const [loading, setLoading] = useState(true);
  const [errorStatus, setErrorStatus] = useState<number | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const [plan, setPlan] = useState<ZeroInvestPlan | null>(null);
  const [share, setShare] = useState<ReportShareConfig | null>(null);
  const [offerings, setOfferings] = useState<Offering[]>([]);
  const [ownerEmail, setOwnerEmail] = useState<string | undefined>();
  const [isOwner, setIsOwner] = useState(false);
  const [representatives, setRepresentatives] = useState<Representative[]>([]);
  const [defaultCalIdUrl, setDefaultCalIdUrl] = useState('https://cal.id/divyam/discovery-call');

  useEffect(() => {
    if (!slug) return;
    let mounted = true;
    const load = async () => {
      const client = getPlatformClient();
      setLoading(true);
      setErrorStatus(null);
      try {
        const [report, repRes] = await Promise.all([
          client.getReportBySlug(slug),
          client.listRepresentatives(),
        ]);
        if (!mounted) return;
        setPlan(report.plan);
        setShare(report.share);
        setOfferings(report.offerings);
        setOwnerEmail(report.ownerEmail);
        setIsOwner(report.isOwner);
        setRepresentatives(repRes.representatives);
        setDefaultCalIdUrl(repRes.defaultCalIdUrl);
      } catch (err) {
        if (!mounted) return;
        if (err instanceof PlatformError) {
          setErrorStatus(err.status);
          setErrorMessage(err.message);
        } else {
          setErrorStatus(403);
          setErrorMessage('Access restricted — ask the report owner to add your email.');
        }
      } finally {
        if (mounted) setLoading(false);
      }
    };
    void load();
    return () => {
      mounted = false;
    };
  }, [slug]);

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

  if (errorStatus === 401) {
    return (
      <div className="flex min-h-screen flex-col bg-canvas">
        <Header />
        <main className="mx-auto flex flex-1 max-w-xl items-center px-4 py-20">
          <DataCard variant="soft" className="w-full text-center" data-testid="shared-report-401">
            <Lock className="mx-auto h-8 w-8 text-plum stroke-[1.5]" />
            <h1 className="mt-4 font-heading text-2xl font-extrabold text-royal">
              Sign in to view this restricted report
            </h1>
            <p className="mt-2 text-sm text-ink-body">{errorMessage}</p>
            <div className="mt-6">
              <Link
                href={`/auth?next=${encodeURIComponent(`/reports/${slug}`)}`}
                className="inline-flex items-center rounded-full bg-plum px-6 py-2.5 text-sm font-medium text-white hover:bg-plum-hover"
              >
                Sign In with Invited Email
              </Link>
            </div>
          </DataCard>
        </main>
        <DisclaimerFooter />
      </div>
    );
  }

  if (errorStatus === 404) {
    return (
      <div className="flex min-h-screen flex-col bg-canvas">
        <Header />
        <main className="mx-auto flex flex-1 max-w-xl items-center px-4 py-20">
          <DataCard variant="soft" className="w-full text-center" data-testid="shared-report-404">
            <FileX2 className="mx-auto h-8 w-8 text-plum stroke-[1.5]" />
            <h1 className="mt-4 font-heading text-2xl font-extrabold text-royal">
              This report no longer exists
            </h1>
            <p className="mt-2 text-sm text-ink-body">
              The report you&apos;re looking for may have been deleted by its owner, or this link is no longer valid.
            </p>
            <div className="mt-6 flex flex-wrap justify-center gap-3">
              <Link
                href="/planner"
                className="inline-flex items-center rounded-full bg-plum px-6 py-2.5 text-sm font-medium text-white hover:bg-plum-hover"
              >
                Build Your Own Plan
              </Link>
              <Link
                href="/marketplace"
                className="inline-flex items-center rounded-full border border-hairline-md bg-white px-6 py-2.5 text-sm font-medium text-royal hover:bg-mist"
              >
                Explore Marketplace
              </Link>
            </div>
          </DataCard>
        </main>
        <DisclaimerFooter />
      </div>
    );
  }

  if (errorStatus !== null || !plan || !share) {
    return (
      <div className="flex min-h-screen flex-col bg-canvas">
        <Header />
        <main className="mx-auto flex flex-1 max-w-xl items-center px-4 py-20">
          <DataCard variant="soft" className="w-full text-center" data-testid="shared-report-restricted">
            <ShieldAlert className="mx-auto h-8 w-8 text-negative stroke-[1.5]" />
            <h1 className="mt-4 font-heading text-2xl font-extrabold text-royal">
              Access restricted
            </h1>
            <p className="mt-2 text-sm text-ink-body">
              {errorMessage ?? 'Access restricted — ask the report owner to add your email.'}
            </p>
            <div className="mt-6">
              <Link
                href="/"
                className="inline-flex items-center rounded-full border border-hairline-md bg-white px-6 py-2.5 text-sm font-medium text-royal hover:bg-mist"
              >
                Return to ZeroInvest Home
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
          pdfUrl={client.getReportPdfUrl(share.shareSlug)}
          ownerEmail={ownerEmail}
          isOwner={isOwner}
        />
      </main>
      <DisclaimerFooter />
    </div>
  );
}
