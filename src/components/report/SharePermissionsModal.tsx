'use client';

import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  Check,
  Copy,
  Globe,
  Lock,
  Plus,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import { ReportShareConfig, ShareAccessMode } from '@/contracts/domain';
import { Badge, PillButton } from '@/components/ui';

export interface SharePermissionsModalProps {
  open: boolean;
  share: ReportShareConfig;
  onClose: () => void;
  onSaveShare: (accessMode: ShareAccessMode, allowedEmails: string[]) => Promise<void>;
}

export function SharePermissionsModal({
  open,
  share,
  onClose,
  onSaveShare,
}: SharePermissionsModalProps) {
  const [accessMode, setAccessMode] = useState<ShareAccessMode>(share.accessMode);
  const [allowedEmails, setAllowedEmails] = useState<string[]>(share.allowedEmails);
  const [emailInput, setEmailInput] = useState('');
  const [emailError, setEmailError] = useState<string | null>(null);
  const [confirmingPublic, setConfirmingPublic] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    setAccessMode(share.accessMode);
    setAllowedEmails(share.allowedEmails);
    setConfirmingPublic(false);
    setEmailError(null);
    setSaveError(null);
  }, [share, open]);

  useEffect(() => {
    if (!open) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [open, onClose]);

  if (!open) return null;

  const origin = typeof window !== 'undefined' ? window.location.origin : 'https://zeroinvest.in';
  const shareUrl = `${origin}/reports/${share.shareSlug}`;

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    }
  };

  const handleAddEmail = () => {
    setEmailError(null);
    const trimmed = emailInput.trim().toLowerCase();
    if (!trimmed || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed)) {
      setEmailError('Enter a valid email address (for example, spouse@domain.com).');
      return;
    }
    if (!allowedEmails.includes(trimmed)) {
      setAllowedEmails((prev) => [...prev, trimmed]);
    }
    setEmailInput('');
  };

  const handleModeSelect = (nextMode: ShareAccessMode) => {
    if (nextMode === 'PUBLIC' && share.accessMode !== 'PUBLIC' && accessMode !== 'PUBLIC') {
      setConfirmingPublic(true);
      return;
    }
    setConfirmingPublic(false);
    setAccessMode(nextMode);
  };

  const handleSave = async () => {
    setSaveError(null);
    setEmailError(null);

    // If the user typed an email in the box and clicked Save directly without clicking Add, include it
    let finalEmails = [...allowedEmails];
    const pendingEmail = emailInput.trim().toLowerCase();
    if (accessMode === 'RESTRICTED' && pendingEmail) {
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(pendingEmail)) {
        setEmailError('Enter a valid email address (for example, spouse@domain.com).');
        return;
      }
      if (!finalEmails.includes(pendingEmail)) {
        finalEmails = [...finalEmails, pendingEmail];
        setAllowedEmails(finalEmails);
      }
      setEmailInput('');
    }

    setSaving(true);
    try {
      await onSaveShare(accessMode, finalEmails);
      onClose();
    } catch (err) {
      setSaveError(
        err instanceof Error
          ? err.message
          : 'Unable to update sharing permissions right now. Please try again.'
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-royal/65 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="share-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="max-h-[90dvh] w-full max-w-xl overflow-y-auto overscroll-contain rounded-[24px] border border-hairline bg-canvas p-4 shadow-zen sm:rounded-hero sm:p-8">
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-eyebrow text-plum">
              DOCS-STYLE PERMISSIONS
            </p>
            <h2 id="share-modal-title" className="mt-1 font-heading text-2xl font-extrabold text-royal">
              Share Your ZeroInvest Report
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close share dialog"
            className="rounded-full border border-hairline-md p-2 text-ink-muted hover:bg-soft hover:text-royal"
          >
            <X className="h-5 w-5 stroke-[1.5]" />
          </button>
        </div>

        {/* Access Modes */}
        <div className="mt-5 space-y-2.5">
          {(
            [
              {
                mode: 'PRIVATE' as const,
                title: 'Private — Only me',
                desc: 'Default calm mode. Nobody else can open your report link.',
                Icon: Lock,
              },
              {
                mode: 'RESTRICTED' as const,
                title: 'Restricted — Specific email IDs',
                desc: 'Invite family members or your ZeroInvest representative by email.',
                Icon: Users,
              },
              {
                mode: 'PUBLIC' as const,
                title: 'Public — Anyone with the link (Read-only)',
                desc: 'Anyone holding this URL can view your financial figures without signing in.',
                Icon: Globe,
              },
            ] as const
          ).map(({ mode, title, desc, Icon }) => {
            const active = accessMode === mode;
            return (
              <button
                key={mode}
                type="button"
                onClick={() => handleModeSelect(mode)}
                className={`flex w-full items-start gap-3 rounded-2xl border p-4 text-left transition ${
                  active
                    ? 'border-plum bg-mist/70'
                    : 'border-hairline-md bg-soft hover:border-plum/40'
                }`}
              >
                <Icon
                  className={`mt-0.5 h-5 w-5 shrink-0 stroke-[1.5] ${
                    active ? 'text-plum' : 'text-ink-muted'
                  }`}
                />
                <div className="flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-heading text-sm font-extrabold text-royal">{title}</span>
                    {active ? <Badge tone="plum">Selected</Badge> : null}
                  </div>
                  <p className="mt-0.5 text-xs text-ink-body">{desc}</p>
                </div>
              </button>
            );
          })}
        </div>

        {/* Explicit Privacy Confirmation when Switching to PUBLIC */}
        {confirmingPublic ? (
          <div
            role="alert"
            data-testid="public-privacy-confirmation"
            className="mt-4 rounded-2xl border border-warning/40 bg-warning/10 p-4"
          >
            <div className="flex items-start gap-2.5">
              <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-warning stroke-[1.5]" />
              <div>
                <p className="text-sm font-bold text-ink">
                  Confirm Public Link Access?
                </p>
                <p className="mt-1 text-xs leading-relaxed text-ink-body">
                  Your plan totals, goals, and tier allocations will become readable (read-only) by anyone who has this link.
                </p>
                <div className="mt-3 flex flex-wrap gap-2">
                  <PillButton
                    variant="primary"
                    size="sm"
                    onClick={() => {
                      setAccessMode('PUBLIC');
                      setConfirmingPublic(false);
                    }}
                  >
                    Yes, make link Public
                  </PillButton>
                  <PillButton
                    variant="ghost"
                    size="sm"
                    onClick={() => setConfirmingPublic(false)}
                  >
                    Keep Private
                  </PillButton>
                </div>
              </div>
            </div>
          </div>
        ) : null}

        {/* Restricted Email Manager */}
        {accessMode === 'RESTRICTED' ? (
          <div className="mt-5 rounded-2xl border border-hairline bg-soft p-4">
            <label htmlFor="share-email-input" className="block text-xs font-semibold text-ink-body">
              Allowed Viewer Email Addresses
            </label>
            <div className="mt-2 flex gap-2">
              <input
                id="share-email-input"
                type="email"
                value={emailInput}
                onChange={(e) => {
                  setEmailInput(e.target.value);
                  if (emailError) setEmailError(null);
                }}
                placeholder="advisor@zeroinvest.in"
                className="flex-1 rounded-xl border border-hairline-md bg-white px-3.5 py-2 text-xs text-ink focus:border-plum focus:outline-none"
              />
              <PillButton
                variant="secondary"
                size="sm"
                leftIcon={<Plus className="h-3.5 w-3.5 stroke-[1.5]" />}
                onClick={handleAddEmail}
              >
                Add
              </PillButton>
            </div>
            {emailError ? (
              <p className="mt-1.5 text-xs font-medium text-negative">{emailError}</p>
            ) : null}

            <div className="mt-3 space-y-1.5">
              {allowedEmails.length === 0 ? (
                <p className="text-xs text-ink-muted">No viewers added yet.</p>
              ) : (
                allowedEmails.map((em) => (
                  <div
                    key={em}
                    className="flex items-center justify-between rounded-xl border border-hairline bg-white px-3 py-2 text-xs"
                  >
                    <span className="font-mono text-ink">{em}</span>
                    <button
                      type="button"
                      onClick={() => setAllowedEmails((prev) => prev.filter((item) => item !== em))}
                      aria-label={`Remove ${em}`}
                      className="text-ink-muted hover:text-negative"
                    >
                      <Trash2 className="h-3.5 w-3.5 stroke-[1.5]" />
                    </button>
                  </div>
                ))
              )}
            </div>
          </div>
        ) : null}

        {/* Copyable URL */}
        <div className="mt-5 flex items-center gap-2 rounded-2xl border border-hairline-md bg-soft px-3.5 py-2.5">
          <span className="flex-1 truncate font-mono text-xs text-ink">{shareUrl}</span>
          <PillButton
            variant="outline"
            size="sm"
            leftIcon={
              copied ? (
                <Check className="h-3.5 w-3.5 text-positive stroke-[1.5]" />
              ) : (
                <Copy className="h-3.5 w-3.5 stroke-[1.5]" />
              )
            }
            onClick={() => void handleCopy()}
          >
            {copied ? 'Copied!' : 'Copy Link'}
          </PillButton>
        </div>

        {saveError ? (
          <p
            role="alert"
            className="mt-4 rounded-xl border border-negative/30 bg-negative/10 px-3.5 py-2 text-xs font-medium text-negative"
          >
            {saveError}
          </p>
        ) : null}

        <div className="mt-6 flex items-center justify-end gap-2.5">
          <PillButton variant="ghost" size="sm" onClick={onClose}>
            Cancel
          </PillButton>
          <PillButton
            variant="primary"
            size="sm"
            disabled={saving || confirmingPublic}
            onClick={() => void handleSave()}
          >
            {saving ? 'Saving...' : 'Save Permissions'}
          </PillButton>
        </div>
      </div>
    </div>
  );
}
