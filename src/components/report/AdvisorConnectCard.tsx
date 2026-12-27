'use client';

import React, { useState } from 'react';
import {
  Calendar,
  CheckCircle2,
  ExternalLink,
  UserCheck,
} from 'lucide-react';
import { Representative } from '@/contracts/domain';
import { Badge, DataCard, PillButton } from '@/components/ui';

export interface AdvisorConnectCardProps {
  representatives: Representative[];
  defaultCalIdUrl: string;
  grantedEmails: string[];
  isOwner: boolean;
  onGrantAdvisorAccess?: (email: string) => Promise<void>;
}

export function AdvisorConnectCard({
  representatives,
  defaultCalIdUrl,
  grantedEmails,
  isOwner,
  onGrantAdvisorAccess,
}: AdvisorConnectCardProps) {
  const [selectedRepId, setSelectedRepId] = useState<string>(
    representatives.find((r) => r.isDefault)?.id ?? representatives[0]?.id ?? ''
  );
  const [grantingEmail, setGrantingEmail] = useState<string | null>(null);

  const selectedRep =
    representatives.find((r) => r.id === selectedRepId) ?? representatives[0];
  const bookingUrl = selectedRep?.calIdUrl ?? defaultCalIdUrl;
  const alreadyGranted = selectedRep
    ? grantedEmails.map((e) => e.toLowerCase()).includes(selectedRep.email.toLowerCase())
    : false;

  const handleGrant = async () => {
    if (!selectedRep || !onGrantAdvisorAccess) return;
    setGrantingEmail(selectedRep.email);
    try {
      await onGrantAdvisorAccess(selectedRep.email);
    } finally {
      setGrantingEmail(null);
    }
  };

  return (
    <DataCard variant="dark-anchor" padding="lg" id="advisor-handoff">
      <div className="flex flex-col justify-between gap-6 lg:flex-row lg:items-center">
        <div className="max-w-2xl">
          <Badge tone="dark" icon={<Calendar className="h-3.5 w-3.5 stroke-[1.5]" />}>
            Connect with a Representative · Cal.id
          </Badge>
          <h2 className="mt-3 font-heading text-2xl font-extrabold text-cream sm:text-3xl">
            Walk through your plan 1-on-1 and execute calmly.
          </h2>
          <p className="mt-2 text-sm leading-relaxed text-cream/80">
            Zero pressure, zero jargon. Book a discovery call to review your Principal-Protected MLDs, Mutual Funds, or Northern Arc Social Impact selections and put your Passive Plan in motion.
          </p>

          {representatives.length > 0 ? (
            <div className="mt-4 flex flex-wrap gap-2">
              {representatives.map((rep) => {
                const active = rep.id === selectedRep?.id;
                return (
                  <button
                    key={rep.id}
                    type="button"
                    onClick={() => setSelectedRepId(rep.id)}
                    className={`rounded-full border px-4 py-1.5 text-xs font-medium transition ${
                      active
                        ? 'border-violet bg-plum text-cream'
                        : 'border-hairline-dark bg-royal-slate/60 text-cream/80 hover:bg-royal-slate'
                    }`}
                  >
                    {rep.name} {rep.isDefault ? '· Default' : ''}
                  </button>
                );
              })}
            </div>
          ) : null}

          {selectedRep ? (
            <p className="mt-3 text-xs text-cream/75">
              Selected advisor: <strong className="text-cream">{selectedRep.name}</strong> (
              <span className="font-mono">{selectedRep.email}</span>) · {selectedRep.roleTitle ?? 'Partner & Advisor'}
            </p>
          ) : null}
        </div>

        <div className="flex flex-col gap-3 sm:min-w-[260px]">
          <a
            href={bookingUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center justify-center gap-2 rounded-full bg-plum px-6 py-3.5 text-sm font-medium text-cream shadow-zen-dark transition hover:bg-plum-hover-dark"
          >
            <Calendar className="h-4 w-4 stroke-[1.5]" />
            <span>Book Discovery Call on Cal.id</span>
            <ExternalLink className="h-3.5 w-3.5 stroke-[1.5]" />
          </a>

          {isOwner && selectedRep && onGrantAdvisorAccess ? (
            alreadyGranted ? (
              <div className="inline-flex items-center justify-center gap-2 rounded-full border border-positive-dark/40 bg-positive-dark/15 px-5 py-2.5 text-xs font-semibold text-positive-dark">
                <CheckCircle2 className="h-4 w-4 stroke-[1.5]" />
                <span>Advisor Has Report View Access</span>
              </div>
            ) : (
              <PillButton
                variant="outline"
                size="sm"
                disabled={grantingEmail !== null}
                onClick={() => void handleGrant()}
                className="border-violet/40 bg-royal-slate/50 text-cream hover:bg-royal-slate hover:text-cream"
                leftIcon={<UserCheck className="h-4 w-4 stroke-[1.5]" />}
              >
                {grantingEmail ? 'Granting Access...' : 'Grant Advisor View Access to My Report'}
              </PillButton>
            )
          ) : null}

          <p className="text-center text-[11px] text-cream/65">
            Direct link opens in a new tab so privacy blockers never interrupt booking.
          </p>
        </div>
      </div>
    </DataCard>
  );
}
