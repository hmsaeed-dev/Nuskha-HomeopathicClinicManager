'use client';

import React from 'react';
import { PencilLine } from 'lucide-react';
import { hasDraftContent, useConsultationDrafts } from '@/context/ConsultationDraftsContext';
import { Patient } from '@/types';

interface UnfinishedConsultationsProps {
  patients: Patient[];
  /** The open patient is left out: their draft is already on screen. */
  currentPatientId?: string;
  onOpen: (patient: Patient) => void;
}

/** Quick way back to consultations left unsaved. Hidden when there are none. */
export const UnfinishedConsultations: React.FC<UnfinishedConsultationsProps> = ({
  patients,
  currentPatientId,
  onOpen,
}) => {
  const { drafts } = useConsultationDrafts();
  const unfinished = patients.filter(
    (patient) =>
      patient.id !== currentPatientId &&
      drafts[patient.id] !== undefined &&
      hasDraftContent(drafts[patient.id])
  );
  if (unfinished.length === 0) return null;

  return (
    <nav
      aria-label="Unfinished consultations"
      data-opd-column="patients"
      className="-mt-2 flex flex-wrap items-center gap-2"
    >
      <span className="text-sm font-semibold text-content-secondary">Unfinished:</span>
      {unfinished.map((patient) => (
        <button
          key={patient.id}
          type="button"
          onClick={() => onOpen(patient)}
          data-opd-focusable
          title={`Continue ${patient.fullName} ${patient.relationType} ${patient.relativeName}`}
          className="h-8 max-w-64 px-3 inline-flex items-center gap-1.5 rounded-full bg-amber-50 border border-amber-200 text-sm font-semibold text-amber-800 hover:bg-amber-100 transition-colors cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary"
        >
          <PencilLine className="w-3.5 h-3.5 shrink-0" />
          <span className="truncate">{patient.fullName}</span>
        </button>
      ))}
    </nav>
  );
};
