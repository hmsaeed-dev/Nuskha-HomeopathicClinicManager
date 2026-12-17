'use client';

import React from 'react';
import { Minus, Sparkles, TrendingDown, TrendingUp } from 'lucide-react';
import type { PastVisit, ReactionType } from '@/types';
import { REACTION_CONFIG } from '@/constants/clinical';
import { VisitActionsMenu } from '@/components/ui/clinical/VisitActionsMenu';

interface OpdHistoryVisitCardProps {
  visit: PastVisit;
  onEdit?: (visit: PastVisit) => void;
  isLatest?: boolean;
  isFocused?: boolean;
  patientName?: string;
  className?: string;
}

const REACTION_ICONS: Record<ReactionType, React.ComponentType<{ className?: string }>> = {
  Improved: TrendingUp,
  'No Change': Minus,
  Decline: TrendingDown,
  'First Visit': Sparkles,
};

/** Keeps the reference's response pair without inventing clinical labels. */
function splitResponse(symptoms: string): [string, string?] {
  const parts = symptoms
    .split(';')
    .map((part) => part.trim())
    .filter(Boolean);

  if (parts.length < 2) return [parts[0] ?? ''];
  return [parts[0], parts.slice(1).join('; ')];
}

/**
 * OPD-specific history card. The archive keeps its original shared card; this
 * one arranges the same visit record as a clinical follow-up note: outcome,
 * response, prescription, then next review.
 */
export const OpdHistoryVisitCard: React.FC<OpdHistoryVisitCardProps> = ({
  visit,
  onEdit,
  isLatest = false,
  isFocused = false,
  patientName,
  className = '',
}) => {
  const reaction = REACTION_CONFIG[visit.reaction] ?? REACTION_CONFIG['First Visit'];
  const ReactionIcon = REACTION_ICONS[visit.reaction] ?? Sparkles;
  const remedyCount = visit.prescriptions.length;
  const [response, alsoNoted] = splitResponse(visit.symptoms);
  const nextPlan =
    visit.doctorNotes?.trim() ||
    (visit.durationDays
      ? `Review in ${visit.durationDays} days.`
      : 'No follow-up note recorded.');

  return (
    <article
      data-visit-id={visit.id}
      data-opd-focusable
      tabIndex={isLatest ? 0 : -1}
      role="button"
      onKeyDown={(event) => {
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault();
          onEdit?.(visit);
        }
      }}
      className={`rounded-2xl border bg-white p-4 shadow-2xs cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary ${
        isFocused
          ? 'border-brand-primary ring-2 ring-brand-primary/25 bg-brand-primary-container/30 focus-settle'
          : isLatest
          ? 'border-brand-primary/40 ring-1 ring-brand-primary/10'
          : 'border-border-subtle'
      } ${className}`}
    >
      {/* Outcome, interval, date and actions */}
      <header className="flex items-start justify-between gap-2">
        <div className="flex min-w-0 flex-col gap-1.5">
          <span
            className={`inline-flex w-fit items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] leading-none ${reaction.badgeClass}`}
          >
            <ReactionIcon className="h-3.5 w-3.5 shrink-0" />
            <span className="font-bold">{reaction.label}</span>
          </span>

          {visit.durationDays ? (
            <span className="text-[11px] font-semibold text-content-secondary">
              Follow-up: {visit.durationDays} days
            </span>
          ) : null}
        </div>

        <div className="flex shrink-0 items-start gap-1">
          <span className="pt-1 font-mono text-[11px] font-bold text-content-secondary">
            {visit.date}
          </span>
          <VisitActionsMenu
            visit={visit}
            onEdit={onEdit}
            patientName={patientName}
          />
        </div>
      </header>

      {/* Clinical response */}
      <div className="mt-3 grid grid-cols-[minmax(58px,auto)_minmax(0,1fr)] gap-x-3 gap-y-1.5">
        <span className="text-[11px] font-bold leading-snug text-brand-primary-dark">
          {reaction.label}:
        </span>
        <p className="text-[12px] font-semibold leading-snug text-content-primary">
          {response}
        </p>

        {alsoNoted ? (
          <>
            <span className="text-[11px] font-bold leading-snug text-content-secondary">
              Also:
            </span>
            <p className="text-[11px] leading-snug text-content-secondary">
              {alsoNoted}
            </p>
          </>
        ) : null}
      </div>

      {/* Prescription register */}
      <div className="mt-3 border-t border-border-subtle/60 pt-2.5">
        <div className="flex items-center gap-2">
          <span className="text-[10px] font-bold uppercase tracking-[0.08em] text-content-secondary">
            Prescribed {remedyCount} {remedyCount === 1 ? 'remedy' : 'remedies'}
          </span>
          <span className="h-px flex-1 bg-border-subtle/50" />
        </div>

        {remedyCount > 0 ? (
          <div className="mt-2 flex flex-col gap-2">
            {visit.prescriptions.map((prescription, index) => (
              <div
                key={prescription.id || `${prescription.remedy}-${index}`}
                className="flex flex-wrap items-baseline gap-x-2 gap-y-1"
              >
                <span className="text-[12px] font-bold leading-snug text-content-primary">
                  {prescription.remedy}
                </span>
                <span className="rounded bg-brand-primary-container px-1.5 py-0.5 font-mono text-[10px] font-bold text-brand-primary-dark">
                  {prescription.potency}
                </span>
                {prescription.dosage ? (
                  <span className="text-[11px] leading-snug text-content-secondary">
                    {prescription.dosage}
                  </span>
                ) : null}
                {prescription.isRepeat ? (
                  <span className="text-[10px] font-bold uppercase tracking-wide text-amber-800">
                    Repeat
                  </span>
                ) : null}
              </div>
            ))}
          </div>
        ) : (
          <p className="mt-2 text-[11px] text-content-secondary">
            No medicines recorded.
          </p>
        )}
      </div>

      {/* Next action */}
      <footer className="mt-3 rounded-xl bg-brand-surface p-3">
        <span className="text-[10px] font-bold uppercase tracking-[0.08em] text-brand-primary-dark">
          Next plan
        </span>
        <p className="mt-1 text-[12px] font-semibold leading-snug text-content-primary">
          {nextPlan}
        </p>
      </footer>
    </article>
  );
};
