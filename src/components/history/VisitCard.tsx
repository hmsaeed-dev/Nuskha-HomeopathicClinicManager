'use client';

import React from 'react';
import { Droplet, Pill } from 'lucide-react';
import type { PastVisit, PrescriptionItem, ReactionType } from '@/types';
import { isRegistrationOnly } from '@/constants/clinical';
import { getFeeStatusMeta, getReactionMeta } from '@/constants/vocab';
import { REACTION_ICONS, VisitActionsMenu } from '@/components/ui/clinical';
import { formatCurrency } from '@/utils/formatters';

/** The card's edge carries the outcome. A first visit has none, so it is neutral. */
const EDGE_CLASS: Record<ReactionType, string> = {
  Decline: 'bg-reaction-aggravated-container text-reaction-aggravated',
  'No Change': 'bg-reaction-stable-container text-reaction-stable',
  Improved: 'bg-reaction-improved-container text-reaction-improved',
  'First Visit': 'bg-brand-surface-subtle text-brand-primary',
};

interface VisitCardProps {
  visit: PastVisit;
  visitNumber: number;
  /** Live currency symbol from clinic settings. */
  currency: string;
  patientName?: string;
  /** Opened from another page: outlined so it is easy to spot. */
  isFocused?: boolean;
  isLatest?: boolean;
}

const RemedyLine: React.FC<{ prescription: PrescriptionItem }> = ({ prescription }) => {
  const { remedy, potency, vehicle, dosage, isRepeat } = prescription;
  const Icon = vehicle.includes('Drops') || vehicle.includes('Tincture') ? Droplet : Pill;
  return (
    <li className="flex items-start gap-2">
      <Icon className="w-4 h-4 mt-0.5 shrink-0 text-brand-primary" />
      <div className="min-w-0">
        <p className="text-sm font-semibold text-content-primary break-words">
          {remedy} <span className="font-bold text-brand-primary">{potency}</span>
        </p>
        <p className="text-xs text-content-secondary">
          {/* Only older visits have a dosage. */}
          {[vehicle, dosage, isRepeat && 'Repeated'].filter(Boolean).join(' · ')}
        </p>
      </div>
    </li>
  );
};

/** One past visit, in full. */
export const VisitCard: React.FC<VisitCardProps> = ({
  visit,
  visitNumber,
  currency,
  patientName,
  isFocused = false,
  isLatest = false,
}) => {
  const outcome = getReactionMeta(visit.reaction).label;
  const OutcomeIcon = REACTION_ICONS[visit.reaction];
  const feeStatus = getFeeStatusMeta(visit.feeStatus);

  return (
    <article
      data-visit-id={visit.id}
      data-opd-focusable
      tabIndex={isLatest ? 0 : -1}
      aria-label={`Visit ${visitNumber}, ${visit.date}, ${outcome}`}
      className={`flex rounded-2xl bg-white shadow-xs focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary ${
        isFocused ? 'ring-2 ring-brand-primary' : ''
      }`}
    >
      <div
        title={outcome}
        className={`w-11 shrink-0 rounded-l-2xl flex justify-center pt-4 ${EDGE_CLASS[visit.reaction]}`}
      >
        <OutcomeIcon role="img" aria-label={outcome} className="w-5 h-5" strokeWidth={2.5} />
      </div>

      <div className="flex-1 min-w-0 p-4 flex flex-col gap-3">
        <header className="flex items-start justify-between gap-2">
          <div>
            <time className="block text-sm font-bold tabular-nums text-content-primary">
              {visit.date}
            </time>
            <p className="text-xs text-content-secondary">
              {[`Visit ${visitNumber}`, visit.durationDays && `${visit.durationDays} day course`]
                .filter(Boolean)
                .join(' · ')}
            </p>
          </div>
          <VisitActionsMenu visit={visit} patientName={patientName} />
        </header>

        {isRegistrationOnly(visit) ? (
          <p className="text-sm text-content-secondary">Registered, not seen yet</p>
        ) : (
          visit.symptoms && (
            <p className="text-sm leading-relaxed text-content-primary break-words whitespace-pre-line">
              {visit.symptoms}
            </p>
          )
        )}

        {visit.prescriptions.length > 0 && (
          <ul aria-label="Medicines" className="flex flex-col gap-2">
            {visit.prescriptions.map((prescription) => (
              <RemedyLine key={prescription.id} prescription={prescription} />
            ))}
          </ul>
        )}

        {visit.doctorNotes && (
          <p className="text-xs leading-relaxed text-content-secondary break-words whitespace-pre-line">
            <span className="font-bold">Notes: </span>
            {visit.doctorNotes}
          </p>
        )}

        <footer className="flex items-center justify-between gap-3 border-t border-brand-surface-subtle pt-3 text-xs">
          <span className={`font-bold ${feeStatus.textClass}`}>{feeStatus.label}</span>
          <span className="font-bold tabular-nums text-content-primary">
            {formatCurrency(visit.fee, currency)}
          </span>
        </footer>
      </div>
    </article>
  );
};
