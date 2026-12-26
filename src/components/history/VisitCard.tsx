'use client';

import React, { useState } from 'react';
import { ChevronDown, Droplet, Pill } from 'lucide-react';
import type { PastVisit, PrescriptionItem } from '@/types';
import { isRegistrationOnly } from '@/constants/clinical';
import { getFeeStatusMeta } from '@/constants/vocab';
import { ReactionBadge, VisitActionsMenu } from '@/components/ui/clinical';
import { formatCurrency } from '@/utils/formatters';

interface VisitCardProps {
  visit: PastVisit;
  visitNumber: number;
  /** Live currency symbol from clinic settings. */
  currency: string;
  patientName?: string;
  /** Opened from another page: starts expanded and is outlined. */
  isFocused?: boolean;
  isLatest?: boolean;
  defaultExpanded?: boolean;
}

/** One medicine. Expanding adds a line below it; the first line never changes. */
const RemedyLine: React.FC<{ prescription: PrescriptionItem; isExpanded: boolean }> = ({
  prescription,
  isExpanded,
}) => {
  const { remedy, potency, vehicle, dosage, isRepeat } = prescription;
  const Icon = vehicle.includes('Drops') || vehicle.includes('Tincture') ? Droplet : Pill;
  return (
    <li className="flex items-start gap-2">
      <Icon className="w-4 h-4 mt-0.5 shrink-0 text-brand-primary" />
      <div className="min-w-0">
        <p className="text-sm font-semibold text-content-primary break-words">
          {remedy} <span className="font-bold text-brand-primary">{potency}</span>
        </p>
        {isExpanded && (
          <p className="text-xs text-content-secondary">
            {/* Only older visits have a dosage. */}
            {[vehicle, dosage, isRepeat && 'Repeated'].filter(Boolean).join(' · ')}
          </p>
        )}
      </div>
    </li>
  );
};

/**
 * A past visit. Closed, it answers what a doctor asks mid-consultation: how did
 * they do, when, what was said, what was given, and is money owed. Open, the
 * same card continues with the rest of the record.
 */
export const VisitCard: React.FC<VisitCardProps> = ({
  visit,
  visitNumber,
  currency,
  patientName,
  isFocused = false,
  isLatest = false,
  defaultExpanded = false,
}) => {
  const [isExpanded, setIsExpanded] = useState(defaultExpanded);
  const isDue = visit.feeStatus === 'Due' && visit.fee > 0;
  const feeStatus = getFeeStatusMeta(visit.feeStatus);
  const isUnseen = isRegistrationOnly(visit);

  const toggle = () => setIsExpanded((expanded) => !expanded);

  return (
    <article
      data-visit-id={visit.id}
      data-opd-focusable
      tabIndex={isLatest ? 0 : -1}
      role="button"
      aria-expanded={isExpanded}
      aria-label={`Visit ${visitNumber}, ${visit.date}, ${visit.reaction}`}
      onClick={() => {
        // Selecting text to copy is not a click on the card.
        if (!window.getSelection()?.toString()) toggle();
      }}
      onKeyDown={(event) => {
        if (event.target === event.currentTarget && (event.key === 'Enter' || event.key === ' ')) {
          event.preventDefault();
          toggle();
        }
      }}
      className={`rounded-2xl border bg-white p-4 flex flex-col gap-3 cursor-pointer transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary ${
        isFocused
          ? 'border-brand-primary ring-2 ring-brand-primary/20'
          : 'border-border-subtle hover:border-brand-primary/40'
      }`}
    >
      <header className="flex items-center gap-2">
        <ReactionBadge reaction={visit.reaction} />
        <time className="ml-auto text-xs tabular-nums whitespace-nowrap text-content-secondary">
          {visit.date}
        </time>
        <div className="flex items-center shrink-0">
          <VisitActionsMenu visit={visit} patientName={patientName} />
          <ChevronDown
            aria-hidden="true"
            className={`w-4 h-4 text-content-secondary transition-transform motion-reduce:transition-none ${
              isExpanded ? 'rotate-180' : ''
            }`}
          />
        </div>
      </header>

      {isUnseen ? (
        <p className="text-sm text-content-secondary">Registered, not seen yet</p>
      ) : (
        visit.symptoms && (
          <p
            className={`text-sm leading-relaxed text-content-primary break-words ${
              isExpanded ? 'whitespace-pre-line' : 'line-clamp-2'
            }`}
          >
            {visit.symptoms}
          </p>
        )
      )}

      {visit.prescriptions.length > 0 && (
        <ul aria-label="Medicines" className={`flex flex-col ${isExpanded ? 'gap-2' : 'gap-1'}`}>
          {visit.prescriptions.map((prescription) => (
            <RemedyLine
              key={prescription.id}
              prescription={prescription}
              isExpanded={isExpanded}
            />
          ))}
        </ul>
      )}

      {isExpanded && visit.doctorNotes && (
        <div className="rounded-xl bg-brand-surface px-3 py-2">
          <p className="text-xs font-semibold text-content-secondary">Notes</p>
          <p className="text-sm text-content-primary break-words whitespace-pre-line">
            {visit.doctorNotes}
          </p>
        </div>
      )}

      {/* Closed, only an unpaid fee earns a place here. */}
      {(isExpanded || isDue) && (
        <footer className="flex items-center justify-between gap-3 border-t border-brand-surface-subtle pt-3 text-xs">
          <span className="text-content-secondary">
            {isExpanded &&
              [`Visit ${visitNumber}`, visit.durationDays && `${visit.durationDays} day course`]
                .filter(Boolean)
                .join(' · ')}
          </span>
          <span className="flex items-center gap-2 whitespace-nowrap">
            <span className="font-semibold tabular-nums text-content-primary">
              {formatCurrency(visit.fee, currency)}
            </span>
            <span className={`px-2 py-0.5 rounded-full ${feeStatus.badgeClass}`}>
              {feeStatus.label}
            </span>
          </span>
        </footer>
      )}
    </article>
  );
};
