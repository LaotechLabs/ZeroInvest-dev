'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  AlertCircle,
  CheckCircle2,
  HeartHandshake,
  Loader2,
  Plus,
  Search,
  Settings2,
  Shield,
  ShieldAlert,
  Star,
  Trash2,
  UserPlus,
} from 'lucide-react';
import { PlatformApiClient } from '@/contracts/api';
import {
  AuthUserSession,
  Offering,
  PlatformSettings,
  Representative,
} from '@/contracts/domain';
import { getPlatformClient } from '@/contracts/mocks';
import {
  Badge,
  DataCard,
  DisclaimerFooter,
  Header,
  PillButton,
  RoyalHero,
  TierBadge,
} from '@/components/ui';

export interface AdminWorkspaceProps {
  client?: PlatformApiClient;
}

export function AdminWorkspace({ client: providedClient }: AdminWorkspaceProps) {
  const client = useMemo(() => providedClient ?? getPlatformClient(), [providedClient]);

  const [session, setSession] = useState<AuthUserSession | null>(null);
  const [loading, setLoading] = useState(true);
  const [reps, setReps] = useState<Representative[]>([]);
  const [settings, setSettings] = useState<PlatformSettings | null>(null);
  const [offerings, setOfferings] = useState<Offering[]>([]);
  const [catalogSearch, setCatalogSearch] = useState('');

  // Status feedback
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  // Representative Add/Edit Form State
  const [editingRepId, setEditingRepId] = useState<string | null>(null);
  const [repName, setRepName] = useState('');
  const [repEmail, setRepEmail] = useState('');
  const [repRole, setRepRole] = useState('Partner & Advisor');
  const [repCalUrl, setRepCalUrl] = useState('https://cal.id/');
  const [repIsDefault, setRepIsDefault] = useState(false);
  const [repIsActive, setRepIsActive] = useState(true);
  const [repFormError, setRepFormError] = useState<string | null>(null);
  const [savingRep, setSavingRep] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  // Settings form state
  const [inflationPct, setInflationPct] = useState('6');
  const [defaultCalUrl, setDefaultCalUrl] = useState('https://cal.id/divyam/discovery-call');
  const [socialImpactEnabled, setSocialImpactEnabled] = useState(true);
  const [savingSettings, setSavingSettings] = useState(false);

  // Admin Access Management state
  const [adminEmails, setAdminEmails] = useState<string[]>(['divyam096@gmail.com']);
  const [newAdminEmail, setNewAdminEmail] = useState('');
  const [adminEmailError, setAdminEmailError] = useState<string | null>(null);
  const [savingAdmins, setSavingAdmins] = useState(false);

  const flashSuccess = (msg: string) => {
    setSuccessMsg(msg);
    setErrorMsg(null);
    setTimeout(() => setSuccessMsg((prev) => (prev === msg ? null : prev)), 4000);
  };

  const loadAdminData = useCallback(async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const currentSession = await client.getSession();
      setSession(currentSession);
      if (!currentSession || !currentSession.isAdmin) {
        setLoading(false);
        return;
      }

      const [repList, platformSettings, catalogRes] = await Promise.all([
        client.adminListRepresentatives(),
        client.adminGetSettings(),
        client.listOfferings(),
      ]);
      setReps(repList);
      setSettings(platformSettings);
      setInflationPct(String(Math.round(platformSettings.defaultInflationRate * 1000) / 10));
      setDefaultCalUrl(platformSettings.defaultCalIdUrl);
      setSocialImpactEnabled(platformSettings.socialImpactPriorityEnabled);
      setAdminEmails(
        platformSettings.adminEmails && platformSettings.adminEmails.length > 0
          ? platformSettings.adminEmails
          : ['divyam096@gmail.com']
      );
      setOfferings(catalogRes.offerings);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to load admin configuration.');
    } finally {
      setLoading(false);
    }
  }, [client]);

  useEffect(() => {
    void loadAdminData();
  }, [loadAdminData]);

  const resetRepForm = () => {
    setEditingRepId(null);
    setRepName('');
    setRepEmail('');
    setRepRole('Partner & Advisor');
    setRepCalUrl('https://cal.id/');
    setRepIsDefault(false);
    setRepIsActive(true);
    setRepFormError(null);
  };

  const startEditRep = (rep: Representative) => {
    setEditingRepId(rep.id);
    setRepName(rep.name);
    setRepEmail(rep.email);
    setRepRole(rep.roleTitle ?? 'Partner & Advisor');
    setRepCalUrl(rep.calIdUrl);
    setRepIsDefault(rep.isDefault);
    setRepIsActive(rep.isActive);
    setRepFormError(null);
  };

  const handleSaveRep = async (e: React.FormEvent) => {
    e.preventDefault();
    setRepFormError(null);

    if (repName.trim().length < 2) {
      setRepFormError('Enter a representative name (at least 2 characters).');
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(repEmail.trim())) {
      setRepFormError('Enter a valid email address.');
      return;
    }
    if (!repCalUrl.trim().startsWith('https://')) {
      setRepFormError('Booking URL must start with https:// (for example, https://cal.id/name/discovery-call).');
      return;
    }
    try {
      new URL(repCalUrl.trim());
    } catch {
      setRepFormError('Enter a valid https:// booking URL.');
      return;
    }

    setSavingRep(true);
    try {
      if (editingRepId) {
        await client.adminUpdateRepresentative({
          id: editingRepId,
          name: repName.trim(),
          email: repEmail.trim().toLowerCase(),
          roleTitle: repRole.trim() || 'Partner & Advisor',
          calIdUrl: repCalUrl.trim(),
          isDefault: repIsDefault,
          isActive: repIsActive,
        });
        flashSuccess(`Updated representative ${repName.trim()}.`);
      } else {
        await client.adminCreateRepresentative({
          name: repName.trim(),
          email: repEmail.trim().toLowerCase(),
          roleTitle: repRole.trim() || 'Partner & Advisor',
          calIdUrl: repCalUrl.trim(),
          isDefault: repIsDefault,
          isActive: repIsActive,
        });
        flashSuccess(`Added representative ${repName.trim()}.`);
      }
      const refreshed = await client.adminListRepresentatives();
      setReps(refreshed);
      resetRepForm();
    } catch (err) {
      setRepFormError(err instanceof Error ? err.message : 'Unable to save representative.');
    } finally {
      setSavingRep(false);
    }
  };

  const handleToggleRepActive = async (rep: Representative) => {
    setErrorMsg(null);
    try {
      await client.adminUpdateRepresentative({
        id: rep.id,
        isActive: !rep.isActive,
      });
      setReps(await client.adminListRepresentatives());
      flashSuccess(
        `${rep.name} is now ${!rep.isActive ? 'active' : 'inactive'}.`
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Cannot change representative status.');
    }
  };

  const handleSetDefaultRep = async (rep: Representative) => {
    setErrorMsg(null);
    try {
      await client.adminUpdateRepresentative({
        id: rep.id,
        isDefault: true,
        isActive: true,
      });
      setReps(await client.adminListRepresentatives());
      flashSuccess(`${rep.name} is now the active default advisor.`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Cannot set default representative.');
    }
  };

  const handleDeleteRep = async (rep: Representative) => {
    setErrorMsg(null);
    try {
      await client.adminDeleteRepresentative(rep.id);
      setReps(await client.adminListRepresentatives());
      setConfirmDeleteId(null);
      flashSuccess(`Removed ${rep.name} from the representative roster.`);
    } catch (err) {
      setConfirmDeleteId(null);
      setErrorMsg(err instanceof Error ? err.message : 'Cannot delete representative.');
    }
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    const rateNum = Number(inflationPct);
    if (!Number.isFinite(rateNum) || rateNum < 1 || rateNum > 20) {
      setErrorMsg('Inflation rate must be between 1% and 20%.');
      return;
    }
    if (!defaultCalUrl.trim().startsWith('https://')) {
      setErrorMsg('Default Cal.id URL must start with https://');
      return;
    }
    setSavingSettings(true);
    setErrorMsg(null);
    try {
      const updated = await client.adminUpdateSettings({
        defaultInflationRate: rateNum / 100,
        defaultCalIdUrl: defaultCalUrl.trim(),
        socialImpactPriorityEnabled: socialImpactEnabled,
      });
      setSettings(updated);
      flashSuccess('Global planning & Social Impact defaults saved.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to save settings.');
    } finally {
      setSavingSettings(false);
    }
  };

  const handleAddAdmin = async (e: React.FormEvent) => {
    e.preventDefault();
    setAdminEmailError(null);
    const normalized = newAdminEmail.trim().toLowerCase();
    if (!normalized || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalized)) {
      setAdminEmailError('Enter a valid email address (for example, partner@domain.com).');
      return;
    }
    if (adminEmails.some((addr) => addr.toLowerCase() === normalized)) {
      setAdminEmailError(`${normalized} is already an admin.`);
      return;
    }
    setSavingAdmins(true);
    try {
      const updated = await client.adminUpdateSettings({
        adminEmails: [...adminEmails, normalized],
      });
      setSettings(updated);
      setAdminEmails(updated.adminEmails ?? [...adminEmails, normalized]);
      setNewAdminEmail('');
      flashSuccess(`Added ${normalized} as an admin.`);
    } catch (err) {
      setAdminEmailError(err instanceof Error ? err.message : 'Unable to add admin.');
    } finally {
      setSavingAdmins(false);
    }
  };

  const handleRemoveAdmin = async (emailToRemove: string) => {
    const normalized = emailToRemove.toLowerCase();
    if (normalized === 'divyam096@gmail.com') {
      return;
    }
    setAdminEmailError(null);
    setSavingAdmins(true);
    try {
      const nextList = adminEmails.filter((addr) => addr.toLowerCase() !== normalized);
      const updated = await client.adminUpdateSettings({
        adminEmails: nextList,
      });
      setSettings(updated);
      setAdminEmails(updated.adminEmails ?? nextList);
      flashSuccess(`Removed admin access for ${normalized}.`);
    } catch (err) {
      setAdminEmailError(err instanceof Error ? err.message : 'Unable to remove admin.');
    } finally {
      setSavingAdmins(false);
    }
  };

  const handleToggleOfferingFlag = async (
    offering: Offering,
    field: 'isSocialImpact' | 'isMldPreferred' | 'isActive'
  ) => {
    setErrorMsg(null);
    try {
      const updated = await client.adminUpdateOfferingFlags({
        offeringId: offering.id,
        [field]: !offering[field],
      });
      setOfferings((prev) => prev.map((o) => (o.id === updated.id ? updated : o)));
      flashSuccess(`Updated flags for ${updated.name}.`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to update offering flag.');
    }
  };

  const filteredOfferings = useMemo(() => {
    const q = catalogSearch.trim().toLowerCase();
    const list = q
      ? offerings.filter(
          (o) =>
            o.name.toLowerCase().includes(q) ||
            o.partner.toLowerCase().includes(q) ||
            o.instrumentType.toLowerCase().includes(q)
        )
      : offerings;
    return list.slice(0, 25);
  }, [offerings, catalogSearch]);

  if (loading) {
    return (
      <div className="flex min-h-screen flex-col bg-canvas">
        <Header />
        <main className="mx-auto flex flex-1 max-w-page items-center justify-center px-4 py-20">
          <div className="text-center">
            <Loader2 className="mx-auto h-7 w-7 animate-spin text-plum stroke-[1.5]" />
            <p className="mt-3 text-sm text-ink-muted">Checking admin access...</p>
          </div>
        </main>
        <DisclaimerFooter />
      </div>
    );
  }

  if (!session || !session.isAdmin) {
    return (
      <div className="flex min-h-screen flex-col bg-canvas">
        <Header />
        <main className="mx-auto flex flex-1 max-w-2xl items-center px-4 py-20 sm:px-8">
          <DataCard
            variant="soft"
            padding="lg"
            className="w-full text-center"
            data-testid="admin-403-notice"
          >
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-negative/10 text-negative">
              <ShieldAlert className="h-6 w-6 stroke-[1.5]" />
            </div>
            <p className="mt-4 font-mono text-xs font-semibold uppercase tracking-widest text-negative">
              403 · Admin Workspace Restricted
            </p>
            <h1 className="mt-2 font-heading text-3xl font-extrabold text-royal">
              Authorized administrators only
            </h1>
            <p className="mt-3 text-sm leading-relaxed text-ink-body">
              {session
                ? `You are signed in as ${session.email}, which does not have admin privileges.`
                : 'Sign in with an authorized ZeroInvest admin account to manage representatives, Cal.id links, and Social Impact priority flags.'}
            </p>
            <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
              <Link
                href="/auth?next=/admin"
                className="inline-flex items-center gap-2 rounded-full bg-plum px-6 py-2.5 text-sm font-medium text-white transition hover:bg-plum-hover"
              >
                <Shield className="h-4 w-4 stroke-[1.5]" />
                <span>Sign In as Admin</span>
              </Link>
              <Link
                href="/marketplace"
                className="inline-flex items-center gap-2 rounded-full border border-hairline-md bg-white px-6 py-2.5 text-sm font-medium text-royal hover:bg-soft"
              >
                Return to Marketplace
              </Link>
            </div>
          </DataCard>
        </main>
        <DisclaimerFooter />
      </div>
    );
  }

  return (
    <div className="flex min-h-screen flex-col bg-canvas">
      <Header overHero />

      <main className="flex-1">
        <div className="mx-auto max-w-page px-4 pt-6 sm:px-8">
          <RoyalHero
            eyebrow="ADMIN CONFIGURATION WORKSPACE"
            title="Manage Advisors, Cal.id Links & Platform Defaults."
            subtitle="Keep representative booking URLs, default inflation assumptions, and Northern Arc Social Impact priority flags live with zero code deploys."
            className="py-10 md:py-12"
          />

          {/* Status Banners */}
          {errorMsg ? (
            <div
              role="alert"
              className="mt-6 flex items-center gap-2.5 rounded-2xl border border-negative/30 bg-negative/10 px-5 py-3.5 text-sm font-medium text-negative"
            >
              <AlertCircle className="h-4 w-4 shrink-0 stroke-[1.5]" />
              <span>{errorMsg}</span>
            </div>
          ) : null}

          {successMsg ? (
            <div
              role="status"
              className="mt-6 flex items-center gap-2.5 rounded-2xl border border-positive/30 bg-positive/10 px-5 py-3.5 text-sm font-medium text-positive"
            >
              <CheckCircle2 className="h-4 w-4 shrink-0 stroke-[1.5]" />
              <span>{successMsg}</span>
            </div>
          ) : null}

          {/* SECTION A: REPRESENTATIVES & CAL.ID ROUTING */}
          <section className="mt-8 grid gap-6 lg:grid-cols-12" aria-labelledby="admin-reps-heading">
            <DataCard variant="elevated" className="lg:col-span-7">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-eyebrow text-plum">
                    SECTION A · BOOKING ROSTER
                  </p>
                  <h2 id="admin-reps-heading" className="mt-1 font-heading text-2xl font-extrabold text-royal">
                    Representatives & Cal.id Links
                  </h2>
                </div>
                <Badge tone="neutral">{reps.length} Total</Badge>
              </div>

              <div className="mt-5 space-y-3">
                {reps.map((rep) => (
                  <div
                    key={rep.id}
                    className="rounded-2xl border border-hairline bg-soft p-4"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <p className="font-heading text-base font-extrabold text-ink">
                            {rep.name}
                          </p>
                          {rep.isDefault ? (
                            <Badge tone="plum" icon={<Star className="h-3 w-3 stroke-[1.5]" />}>
                              Default Active
                            </Badge>
                          ) : null}
                          <Badge tone={rep.isActive ? 'positive' : 'neutral'}>
                            {rep.isActive ? 'Active' : 'Inactive'}
                          </Badge>
                        </div>
                        <p className="mt-0.5 text-xs text-ink-muted">
                          {rep.email} · {rep.roleTitle ?? 'Partner & Advisor'}
                        </p>
                        <p className="mt-1 font-mono text-xs text-plum break-all">{rep.calIdUrl}</p>
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        <PillButton variant="outline" size="sm" onClick={() => startEditRep(rep)}>
                          Edit
                        </PillButton>
                        {!rep.isDefault ? (
                          <PillButton
                            variant="secondary"
                            size="sm"
                            onClick={() => void handleSetDefaultRep(rep)}
                          >
                            Make Default
                          </PillButton>
                        ) : null}
                        <PillButton
                          variant="ghost"
                          size="sm"
                          onClick={() => void handleToggleRepActive(rep)}
                        >
                          {rep.isActive ? 'Deactivate' : 'Activate'}
                        </PillButton>
                        {confirmDeleteId === rep.id ? (
                          <div className="flex items-center gap-1.5">
                            <PillButton
                              variant="danger"
                              size="sm"
                              onClick={() => void handleDeleteRep(rep)}
                            >
                              Confirm Delete
                            </PillButton>
                            <PillButton
                              variant="ghost"
                              size="sm"
                              onClick={() => setConfirmDeleteId(null)}
                            >
                              Cancel
                            </PillButton>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(rep.id)}
                            aria-label={`Delete ${rep.name}`}
                            className="inline-flex items-center gap-1 rounded-full border border-hairline-md px-3 py-1.5 text-xs font-medium text-negative hover:bg-negative/10"
                          >
                            <Trash2 className="h-3.5 w-3.5 stroke-[1.5]" />
                            <span>Remove</span>
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </DataCard>

            {/* Add / Edit Representative Form */}
            <DataCard variant="soft" className="lg:col-span-5">
              <div className="flex items-center gap-2">
                <UserPlus className="h-5 w-5 text-plum stroke-[1.5]" />
                <h3 className="font-heading text-xl font-extrabold text-royal">
                  {editingRepId ? 'Edit Representative' : 'Add Representative'}
                </h3>
              </div>

              <form onSubmit={handleSaveRep} noValidate className="mt-4 space-y-3.5">
                {repFormError ? (
                  <div
                    role="alert"
                    className="rounded-xl border border-negative/30 bg-negative/10 px-3.5 py-2.5 text-xs font-medium text-negative"
                  >
                    {repFormError}
                  </div>
                ) : null}

                <div>
                  <label htmlFor="rep-name" className="block text-xs font-semibold text-ink-body">
                    Full Name
                  </label>
                  <input
                    id="rep-name"
                    type="text"
                    value={repName}
                    onChange={(e) => setRepName(e.target.value)}
                    placeholder="e.g., Ananya Mehta"
                    className="mt-1 w-full rounded-xl border border-hairline-md bg-white px-3.5 py-2.5 text-sm text-ink focus:border-plum focus:outline-none"
                  />
                </div>

                <div>
                  <label htmlFor="rep-email" className="block text-xs font-semibold text-ink-body">
                    Email Address
                  </label>
                  <input
                    id="rep-email"
                    type="email"
                    value={repEmail}
                    onChange={(e) => setRepEmail(e.target.value)}
                    placeholder="advisor@zeroinvest.in"
                    className="mt-1 w-full rounded-xl border border-hairline-md bg-white px-3.5 py-2.5 text-sm text-ink focus:border-plum focus:outline-none"
                  />
                </div>

                <div>
                  <label htmlFor="rep-role" className="block text-xs font-semibold text-ink-body">
                    Role Title
                  </label>
                  <input
                    id="rep-role"
                    type="text"
                    value={repRole}
                    onChange={(e) => setRepRole(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-hairline-md bg-white px-3.5 py-2.5 text-sm text-ink focus:border-plum focus:outline-none"
                  />
                </div>

                <div>
                  <label htmlFor="rep-cal-url" className="block text-xs font-semibold text-ink-body">
                    Cal.id Booking URL (https://)
                  </label>
                  <input
                    id="rep-cal-url"
                    type="url"
                    value={repCalUrl}
                    onChange={(e) => setRepCalUrl(e.target.value)}
                    placeholder="https://cal.id/ananya/discovery-call"
                    className="mt-1 w-full rounded-xl border border-hairline-md bg-white px-3.5 py-2.5 font-mono text-xs text-ink focus:border-plum focus:outline-none"
                  />
                </div>

                <div className="flex flex-wrap items-center gap-4 pt-1 text-xs">
                  <label className="inline-flex items-center gap-2 text-ink-body">
                    <input
                      type="checkbox"
                      checked={repIsDefault}
                      onChange={(e) => setRepIsDefault(e.target.checked)}
                      className="rounded border-hairline-md text-plum focus:ring-plum"
                    />
                    <span>Set as Default Advisor</span>
                  </label>
                  <label className="inline-flex items-center gap-2 text-ink-body">
                    <input
                      type="checkbox"
                      checked={repIsActive}
                      onChange={(e) => setRepIsActive(e.target.checked)}
                      className="rounded border-hairline-md text-plum focus:ring-plum"
                    />
                    <span>Active</span>
                  </label>
                </div>

                <div className="flex flex-wrap items-center gap-2 pt-2">
                  <PillButton
                    type="submit"
                    variant="primary"
                    size="sm"
                    disabled={savingRep}
                    leftIcon={
                      savingRep ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin stroke-[1.5]" />
                      ) : (
                        <Plus className="h-3.5 w-3.5 stroke-[1.5]" />
                      )
                    }
                  >
                    {editingRepId ? 'Save Changes' : 'Save Representative'}
                  </PillButton>
                  {editingRepId ? (
                    <PillButton variant="ghost" size="sm" onClick={resetRepForm}>
                      Cancel Edit
                    </PillButton>
                  ) : null}
                </div>
              </form>
            </DataCard>
          </section>

          {/* SECTION B: GLOBAL PLANNING & SOCIAL IMPACT DEFAULTS */}
          <section className="mt-8" aria-labelledby="admin-settings-heading">
            <DataCard variant="elevated">
              <div className="flex items-center gap-2">
                <Settings2 className="h-5 w-5 text-plum stroke-[1.5]" />
                <h2 id="admin-settings-heading" className="font-heading text-2xl font-extrabold text-royal">
                  Global Planning & Social Impact Defaults
                </h2>
              </div>

              <form onSubmit={handleSaveSettings} className="mt-5 grid gap-5 md:grid-cols-3">
                <div>
                  <label htmlFor="settings-inflation" className="block text-xs font-semibold text-ink-body">
                    Default Inflation Rate (%)
                  </label>
                  <input
                    id="settings-inflation"
                    type="number"
                    step="0.1"
                    min="1"
                    max="20"
                    value={inflationPct}
                    onChange={(e) => setInflationPct(e.target.value)}
                    className="mt-1.5 w-full rounded-xl border border-hairline-md bg-soft px-4 py-2.5 font-mono text-sm text-ink focus:border-plum focus:bg-white focus:outline-none"
                  />
                </div>

                <div>
                  <label htmlFor="settings-cal" className="block text-xs font-semibold text-ink-body">
                    Fallback Cal.id Booking URL
                  </label>
                  <input
                    id="settings-cal"
                    type="url"
                    value={defaultCalUrl}
                    onChange={(e) => setDefaultCalUrl(e.target.value)}
                    className="mt-1.5 w-full rounded-xl border border-hairline-md bg-soft px-4 py-2.5 font-mono text-xs text-ink focus:border-plum focus:bg-white focus:outline-none"
                  />
                </div>

                <div className="flex flex-col justify-end">
                  <label className="flex items-start gap-2.5 rounded-xl border border-positive/25 bg-positive/5 px-4 py-3 text-xs text-ink-body">
                    <input
                      type="checkbox"
                      checked={socialImpactEnabled}
                      onChange={(e) => setSocialImpactEnabled(e.target.checked)}
                      className="mt-0.5 rounded border-hairline-md text-positive focus:ring-positive"
                    />
                    <span>
                      <strong className="text-positive">Social Impact Priority (±0.5%)</strong>
                      <br />
                      Prefer Northern Arc & verified social-impact funds on comparable returns.
                    </span>
                  </label>
                </div>

                <div className="md:col-span-3 flex flex-wrap items-center justify-between gap-3 border-t border-hairline pt-4">
                  <span className="text-xs text-ink-muted">
                    Last updated: {settings ? new Date(settings.updatedAt).toLocaleString('en-IN') : '—'}
                  </span>
                  <PillButton type="submit" variant="primary" size="sm" disabled={savingSettings}>
                    {savingSettings ? 'Saving Defaults...' : 'Save Global Defaults'}
                  </PillButton>
                </div>
              </form>
            </DataCard>
          </section>

          {/* SECTION B2: ADMIN ACCESS MANAGEMENT */}
          <section className="mt-8" aria-labelledby="admin-access-heading">
            <DataCard variant="elevated">
              <div className="flex items-center gap-2">
                <Shield className="h-5 w-5 text-plum stroke-[1.5]" />
                <h2 id="admin-access-heading" className="font-heading text-2xl font-extrabold text-royal">
                  Admin Access Management
                </h2>
              </div>
              <p className="mt-1.5 text-sm text-ink-body">
                Only listed emails can access this Admin Dashboard.{' '}
                <strong className="text-royal">divyam096@gmail.com</strong> is the primary admin and cannot be removed.
              </p>

              {adminEmailError ? (
                <div
                  role="alert"
                  className="mt-4 flex items-center gap-2 rounded-2xl border border-negative/30 bg-negative/10 px-4 py-2.5 text-xs font-medium text-negative"
                >
                  <AlertCircle className="h-4 w-4 shrink-0 stroke-[1.5]" />
                  <span>{adminEmailError}</span>
                </div>
              ) : null}

              <ul className="mt-5 divide-y divide-hairline rounded-2xl border border-hairline bg-soft">
                {adminEmails.map((addr) => {
                  const isPrimary = addr.toLowerCase() === 'divyam096@gmail.com';
                  return (
                    <li
                      key={addr}
                      className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 text-sm"
                    >
                      <div className="flex items-center gap-2.5">
                        <span className="font-mono text-xs font-semibold text-ink sm:text-sm">
                          {addr}
                        </span>
                        {isPrimary ? (
                          <Badge tone="plum">Primary Admin</Badge>
                        ) : (
                          <Badge tone="neutral">Admin</Badge>
                        )}
                      </div>
                      {!isPrimary ? (
                        <button
                          type="button"
                          disabled={savingAdmins}
                          onClick={() => void handleRemoveAdmin(addr)}
                          className="inline-flex items-center gap-1 rounded-full border border-negative/25 bg-white px-3 py-1 text-xs font-medium text-negative transition hover:bg-negative/10 disabled:opacity-50"
                        >
                          <Trash2 className="h-3.5 w-3.5 stroke-[1.5]" />
                          <span>Remove</span>
                        </button>
                      ) : null}
                    </li>
                  );
                })}
              </ul>

              <form onSubmit={handleAddAdmin} noValidate className="mt-5 flex flex-col gap-3 sm:flex-row">
                <div className="flex-1">
                  <label htmlFor="new-admin-email" className="sr-only">
                    Add Admin Email
                  </label>
                  <input
                    id="new-admin-email"
                    type="email"
                    value={newAdminEmail}
                    onChange={(e) => {
                      setNewAdminEmail(e.target.value);
                      if (adminEmailError) setAdminEmailError(null);
                    }}
                    placeholder="Enter email to grant admin access (e.g., partner@zeroinvest.in)"
                    className="w-full rounded-xl border border-hairline-md bg-soft px-4 py-2.5 text-sm text-ink placeholder:text-ink-subtle focus:border-plum focus:bg-white focus:outline-none"
                  />
                </div>
                <PillButton
                  type="submit"
                  variant="primary"
                  size="sm"
                  disabled={savingAdmins}
                  leftIcon={<UserPlus className="h-4 w-4 stroke-[1.5]" />}
                >
                  {savingAdmins ? 'Updating...' : 'Add Admin'}
                </PillButton>
              </form>
            </DataCard>
          </section>

          {/* SECTION C: CATALOG & SOCIAL-IMPACT FLAGS */}
          <section className="mt-8" aria-labelledby="admin-catalog-heading">
            <DataCard variant="elevated">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-eyebrow text-plum">
                    SECTION C · OFFERING FLAGS
                  </p>
                  <h2 id="admin-catalog-heading" className="mt-1 font-heading text-2xl font-extrabold text-royal">
                    Catalog & Social Impact Priority Flags
                  </h2>
                </div>
                <div className="relative w-full max-w-xs">
                  <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted stroke-[1.5]" />
                  <input
                    type="search"
                    value={catalogSearch}
                    onChange={(e) => setCatalogSearch(e.target.value)}
                    placeholder="Filter offerings..."
                    className="w-full rounded-full border border-hairline-md bg-soft py-2 pl-10 pr-4 text-xs text-ink focus:border-plum focus:bg-white focus:outline-none"
                  />
                </div>
              </div>

              <div className="comparison-table-shell mt-5 overflow-x-auto">
                <table className="w-full min-w-[680px] text-left text-xs">
                  <thead>
                    <tr className="text-[11px] uppercase tracking-wider text-ink-muted">
                      <th className="px-4 py-3">Offering</th>
                      <th className="px-4 py-3">Tier</th>
                      <th className="px-4 py-3">Social Impact</th>
                      <th className="px-4 py-3">Preferred MLD</th>
                      <th className="px-4 py-3">Active</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredOfferings.map((o) => (
                      <tr key={o.id}>
                        <td className="px-4 py-3">
                          <p className="font-semibold text-ink">{o.name}</p>
                          <p className="text-ink-muted">{o.partner}</p>
                        </td>
                        <td className="px-4 py-3">
                          <TierBadge tier={o.tier} />
                        </td>
                        <td className="px-4 py-3">
                          <button
                            type="button"
                            onClick={() => void handleToggleOfferingFlag(o, 'isSocialImpact')}
                            className={`inline-flex items-center gap-1 rounded-full px-3 py-1 font-medium transition ${
                              o.isSocialImpact
                                ? 'bg-positive text-white'
                                : 'bg-soft text-ink-muted hover:bg-mist'
                            }`}
                          >
                            <HeartHandshake className="h-3.5 w-3.5 stroke-[1.5]" />
                            <span>{o.isSocialImpact ? 'Priority On' : 'Off'}</span>
                          </button>
                        </td>
                        <td className="px-4 py-3">
                          <button
                            type="button"
                            onClick={() => void handleToggleOfferingFlag(o, 'isMldPreferred')}
                            className={`rounded-full px-3 py-1 font-medium transition ${
                              o.isMldPreferred
                                ? 'bg-plum text-white'
                                : 'bg-soft text-ink-muted hover:bg-mist'
                            }`}
                          >
                            {o.isMldPreferred ? 'Preferred' : 'Standard'}
                          </button>
                        </td>
                        <td className="px-4 py-3">
                          <button
                            type="button"
                            onClick={() => void handleToggleOfferingFlag(o, 'isActive')}
                            className={`rounded-full px-3 py-1 font-medium transition ${
                              o.isActive
                                ? 'bg-mist text-royal'
                                : 'bg-negative/10 text-negative'
                            }`}
                          >
                            {o.isActive ? 'Visible' : 'Hidden'}
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </DataCard>
          </section>
        </div>
      </main>

      <DisclaimerFooter />
    </div>
  );
}
