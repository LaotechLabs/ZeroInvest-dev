'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Clock,
  FileText,
  Globe,
  Loader2,
  Lock,
  Trash2,
  Users,
} from 'lucide-react';
import {
  AuthUserSession,
  Offering,
  ReportShareConfig,
  Representative,
  ShareAccessMode,
  ZeroInvestPlan,
} from '@/contracts/domain';
import { getPlatformClient } from '@/contracts/mocks';
import { Badge, DataCard, DisclaimerFooter, Header, TabularInr } from '@/components/ui';
import { ReportView } from '@/components/report';

interface SavedReportEntry {
  plan: ZeroInvestPlan;
  share: ReportShareConfig;
}

export default function ReportsOwnerPage() {
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [session, setSession] = useState<AuthUserSession | null>(null);
  const [savedReports, setSavedReports] = useState<SavedReportEntry[]>([]);
  const [selectedReportId, setSelectedReportId] = useState<string | null>(null);
  const [shareFeedback, setShareFeedback] = useState<string | null>(null);
  const [confirmDeleteEntry, setConfirmDeleteEntry] = useState<SavedReportEntry | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [offerings, setOfferings] = useState<Offering[]>([]);
  const [representatives, setRepresentatives] = useState<Representative[]>([]);
  const [defaultCalIdUrl, setDefaultCalIdUrl] = useState('https://cal.id/divyam/discovery-call');

  const activeEntry =
    savedReports.find((r) => r.plan.id === selectedReportId) ?? savedReports[0] ?? null;
  const plan = activeEntry?.plan ?? null;
  const share = activeEntry?.share ?? null;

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
        const [reportsList, catalogRes, repRes] = await Promise.all([
          (async (): Promise<SavedReportEntry[]> => {
            try {
              const res = await fetch('/api/reports', {
                credentials: 'same-origin',
                cache: 'no-store',
              });
              if (res.ok) {
                const payload = (await res.json()) as { reports?: SavedReportEntry[] };
                if (Array.isArray(payload.reports) && payload.reports.length > 0) {
                  return payload.reports;
                }
              }
            } catch {
              // Fall back to getCurrentPlan below
            }
            const current = await client.getCurrentPlan();
            return current.plan && current.share
              ? [{ plan: current.plan, share: current.share }]
              : [];
          })(),
          client.listOfferings(),
          client.listRepresentatives(),
        ]);
        if (!mounted) return;
        setSavedReports(reportsList);
        if (reportsList[0]) {
          setSelectedReportId(reportsList[0].plan.id);
        }
        setOfferings(catalogRes.offerings);
        setRepresentatives(repRes.representatives);
        setDefaultCalIdUrl(repRes.defaultCalIdUrl);
      } catch (err) {
        if (mounted) {
          setLoadError(
            err instanceof Error ? err.message : 'Unable to load your reports right now.'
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
    setShareFeedback(null);

    const res = await fetch(`/api/reports/${encodeURIComponent(share.reportId)}/share`, {
      method: 'PUT',
      credentials: 'same-origin',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ accessMode, allowedEmails }),
    });

    const payload = (await res.json().catch(() => ({}))) as {
      share?: ReportShareConfig;
      emailNotification?: { status?: string; message?: string };
      message?: string;
    };

    if (!res.ok || !payload.share) {
      throw new Error(payload.message ?? `Failed to save sharing settings (${res.status}).`);
    }

    const updatedShare = payload.share;
    const modifiedAt = new Date().toISOString();
    setSavedReports((prev) =>
      prev.map((entry) =>
        entry.share.reportId === updatedShare.reportId
          ? {
              ...entry,
              plan: { ...entry.plan, updatedAt: modifiedAt },
              share: updatedShare,
            }
          : entry
      )
    );

    if (payload.emailNotification?.message) {
      setShareFeedback(payload.emailNotification.message);
    } else {
      setShareFeedback(
        accessMode === 'PRIVATE'
          ? 'Report set to Private (only you can view it).'
          : accessMode === 'PUBLIC'
          ? 'Public read-only link enabled.'
          : 'Sharing permissions updated.'
      );
    }
  };

  const handleConfirmDelete = async () => {
    if (!confirmDeleteEntry) return;
    const targetId = confirmDeleteEntry.plan.id;
    setDeletingId(targetId);
    setShareFeedback(null);
    try {
      const res = await fetch(`/api/reports/${encodeURIComponent(targetId)}`, {
        method: 'DELETE',
        credentials: 'same-origin',
      });
      const payload = (await res.json().catch(() => ({}))) as { message?: string };
      if (!res.ok) {
        throw new Error(payload.message ?? `Could not delete report (${res.status}).`);
      }

      setSavedReports((prev) => {
        const next = prev.filter((entry) => entry.plan.id !== targetId);
        if (selectedReportId === targetId) {
          setSelectedReportId(next[0]?.plan.id ?? null);
        }
        return next;
      });
      setConfirmDeleteEntry(null);
      setShareFeedback('Report deleted permanently. Anyone opening its old link will see that it no longer exists.');
    } catch (err) {
      setConfirmDeleteEntry(null);
      setLoadError(err instanceof Error ? err.message : 'Unable to delete report right now.');
    } finally {
      setDeletingId(null);
    }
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
        {shareFeedback ? (
          <div className="mx-auto max-w-page px-4 pt-5 sm:px-8">
            <div
              role="status"
              className="flex items-center justify-between gap-3 rounded-2xl border border-positive/30 bg-positive/10 px-4 py-3 text-sm font-medium text-positive"
            >
              <div className="flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4 shrink-0 stroke-[1.5]" />
                <span>{shareFeedback}</span>
              </div>
              <button
                type="button"
                onClick={() => setShareFeedback(null)}
                className="text-xs font-semibold underline"
              >
                Dismiss
              </button>
            </div>
          </div>
        ) : null}

        {/* My Reports History Strip (Persisted Across Login Sessions) */}
        <section className="mx-auto max-w-page px-4 pt-6 sm:px-8" aria-label="My saved reports">
          <DataCard variant="soft" padding="sm">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Clock className="h-4 w-4 text-plum stroke-[1.5]" />
                <h2 className="font-heading text-sm font-extrabold uppercase tracking-wider text-royal">
                  My Reports ({savedReports.length})
                </h2>
              </div>
              <Link
                href="/planner"
                className="inline-flex items-center gap-1 text-xs font-semibold text-plum hover:underline"
              >
                <span>Build New Plan</span>
                <ArrowRight className="h-3.5 w-3.5 stroke-[1.5]" />
              </Link>
            </div>

            <div className="mt-3 flex gap-3 overflow-x-auto pb-1">
              {savedReports.map((entry, idx) => {
                const isSelected = entry.plan.id === plan.id;
                const dateTimeLabel = new Date(entry.plan.updatedAt).toLocaleString('en-IN', {
                  day: 'numeric',
                  month: 'short',
                  year: 'numeric',
                  hour: 'numeric',
                  minute: '2-digit',
                });
                const modeLabel =
                  entry.share.accessMode === 'PUBLIC'
                    ? 'Public'
                    : entry.share.accessMode === 'RESTRICTED'
                    ? `Shared (${entry.share.allowedEmails.length})`
                    : 'Private';
                const modeIcon =
                  entry.share.accessMode === 'PUBLIC' ? (
                    <Globe className="h-3 w-3 stroke-[1.5]" />
                  ) : entry.share.accessMode === 'RESTRICTED' ? (
                    <Users className="h-3 w-3 stroke-[1.5]" />
                  ) : (
                    <Lock className="h-3 w-3 stroke-[1.5]" />
                  );

                return (
                  <div
                    key={entry.plan.id}
                    className={`flex min-w-[235px] shrink-0 flex-col justify-between rounded-2xl border px-3.5 py-3 text-left transition sm:min-w-[260px] sm:px-4 ${
                      isSelected
                        ? 'border-plum bg-white shadow-zen-light ring-2 ring-plum/15'
                        : 'border-hairline bg-white/75 hover:border-plum/50 hover:bg-white'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedReportId(entry.plan.id);
                        setShareFeedback(null);
                      }}
                      className="flex w-full flex-col items-start text-left"
                    >
                      <div className="flex w-full items-center justify-between gap-2">
                        <span className="text-[11px] font-semibold text-ink-muted">
                          {idx === 0 ? 'Latest · ' : ''}
                          {dateTimeLabel}
                        </span>
                        <Badge
                          tone={
                            entry.share.accessMode === 'PUBLIC'
                              ? 'warning'
                              : entry.share.accessMode === 'RESTRICTED'
                              ? 'positive'
                              : 'plum'
                          }
                          icon={modeIcon}
                        >
                          {modeLabel}
                        </Badge>
                      </div>
                      <p className="mt-1.5 font-mono text-sm font-bold tabular-nums text-royal">
                        <TabularInr amount={entry.plan.profile.investableCapitalInr} />
                      </p>
                    </button>

                    <div className="mt-2 flex items-center justify-between gap-2 border-t border-hairline/70 pt-2">
                      <span className="text-[11px] text-ink-muted">
                        {entry.plan.goals.length}{' '}
                        {entry.plan.goals.length === 1 ? 'goal' : 'goals'} ·{' '}
                        {entry.plan.profile.riskComfort.toLowerCase()}
                      </span>
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteEntry(entry)}
                        disabled={deletingId === entry.plan.id}
                        aria-label={`Delete report from ${dateTimeLabel}`}
                        className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-medium text-ink-muted transition hover:bg-negative/10 hover:text-negative disabled:opacity-50"
                      >
                        <Trash2 className="h-3 w-3 stroke-[1.5]" />
                        <span>Delete</span>
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </DataCard>
        </section>

        {/* Confirm Delete Modal */}
        {confirmDeleteEntry ? (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-royal/65 p-4 backdrop-blur-sm"
            role="dialog"
            aria-modal="true"
            aria-labelledby="delete-report-title"
            onClick={(e) => {
              if (e.target === e.currentTarget && !deletingId) setConfirmDeleteEntry(null);
            }}
          >
            <div className="max-h-[90dvh] w-full max-w-md overflow-y-auto rounded-[24px] border border-hairline bg-canvas p-5 shadow-zen sm:rounded-hero sm:p-6">
              <div className="flex items-start gap-3">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-negative/10 text-negative">
                  <AlertTriangle className="h-5 w-5 stroke-[1.5]" />
                </div>
                <div>
                  <h2 id="delete-report-title" className="font-heading text-lg font-extrabold text-royal">
                    Delete this report permanently?
                  </h2>
                  <p className="mt-1.5 text-sm leading-relaxed text-ink-body">
                    This will permanently remove your report from{' '}
                    <strong className="text-ink">
                      {new Date(confirmDeleteEntry.plan.updatedAt).toLocaleString('en-IN', {
                        day: 'numeric',
                        month: 'short',
                        year: 'numeric',
                        hour: 'numeric',
                        minute: '2-digit',
                      })}
                    </strong>
                    . Anyone who opens its shared link later will be told that the report no longer exists.
                  </p>
                </div>
              </div>

              <div className="mt-6 flex items-center justify-end gap-2.5">
                <button
                  type="button"
                  disabled={Boolean(deletingId)}
                  onClick={() => setConfirmDeleteEntry(null)}
                  className="rounded-full border border-hairline-md bg-white px-4 py-2 text-xs font-semibold text-royal transition hover:bg-soft disabled:opacity-50"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={Boolean(deletingId)}
                  onClick={() => void handleConfirmDelete()}
                  className="inline-flex items-center gap-1.5 rounded-full bg-negative px-5 py-2 text-xs font-semibold text-white transition hover:opacity-90 disabled:opacity-50"
                >
                  {deletingId ? (
                    <>
                      <Loader2 className="h-3.5 w-3.5 animate-spin stroke-[1.5]" />
                      <span>Deleting...</span>
                    </>
                  ) : (
                    <>
                      <Trash2 className="h-3.5 w-3.5 stroke-[1.5]" />
                      <span>Yes, Delete Report</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>
        ) : null}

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
