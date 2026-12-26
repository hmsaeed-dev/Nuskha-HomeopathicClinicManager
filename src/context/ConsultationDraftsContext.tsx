'use client';

import React, {
  createContext,
  ReactNode,
  useCallback,
  useContext,
  useMemo,
  useState,
} from 'react';
import { DispensingVehicle, PrescriptionItem, ReactionType } from '@/types';
import { DEFAULT_DOSAGES } from '@/constants/clinical';

/**
 * What the doctor has entered for one patient and not saved yet. Null means
 * "left at its default", so defaults keep following the clinic settings.
 */
export interface ConsultationDraft {
  reaction: ReactionType | null;
  symptoms: string;
  durationDays: number | null;
  prescriptions: PrescriptionItem[];
  fee: number | null;
  payment: 'Paid' | 'Due';
  /** Reused until a save succeeds, so retrying can never store a visit twice. */
  idempotencyKey: string | null;
}

const DEFAULT_VEHICLE: DispensingVehicle = 'Drops (Water)';

export const blankPrescription = (id: string): PrescriptionItem => ({
  id,
  remedy: '',
  potency: '30C',
  vehicle: DEFAULT_VEHICLE,
  dosage: DEFAULT_DOSAGES[DEFAULT_VEHICLE],
});

/** True for a row the doctor added but never used. */
export const isUnusedPrescription = (rx: PrescriptionItem): boolean =>
  !rx.remedy.trim() &&
  (!rx.dosage.trim() || rx.dosage === DEFAULT_DOSAGES[rx.vehicle]);

const BLANK_DRAFT: ConsultationDraft = {
  reaction: null,
  symptoms: '',
  durationDays: null,
  prescriptions: [blankPrescription('rx-first')],
  fee: null,
  payment: 'Paid',
  idempotencyKey: null,
};

/** Whether anything would be lost if this draft were thrown away. */
export const hasDraftContent = (draft: ConsultationDraft): boolean =>
  draft.reaction !== null ||
  draft.symptoms.trim() !== '' ||
  draft.durationDays !== null ||
  draft.fee !== null ||
  draft.payment !== 'Paid' ||
  draft.prescriptions.some((rx) => !isUnusedPrescription(rx));

type DraftUpdate = (draft: ConsultationDraft) => Partial<ConsultationDraft>;

interface ConsultationDraftsValue {
  drafts: Readonly<Record<string, ConsultationDraft>>;
  updateDraft: (patientId: string, update: DraftUpdate) => void;
  clearDraft: (patientId: string) => void;
}

const ConsultationDraftsContext = createContext<ConsultationDraftsValue | null>(null);

/**
 * Holds unfinished consultations above the pages, so moving to another patient
 * or page keeps them. They live in memory only: nothing clinical is written
 * outside the database, and closing Nuskha clears them.
 */
export const ConsultationDraftsProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const [drafts, setDrafts] = useState<Record<string, ConsultationDraft>>({});

  const updateDraft = useCallback((patientId: string, update: DraftUpdate) => {
    setDrafts((prev) => {
      const current = prev[patientId] ?? BLANK_DRAFT;
      return { ...prev, [patientId]: { ...current, ...update(current) } };
    });
  }, []);

  const clearDraft = useCallback((patientId: string) => {
    setDrafts((prev) => {
      const next = { ...prev };
      delete next[patientId];
      return next;
    });
  }, []);

  const value = useMemo(
    () => ({ drafts, updateDraft, clearDraft }),
    [drafts, updateDraft, clearDraft]
  );

  return (
    <ConsultationDraftsContext.Provider value={value}>
      {children}
    </ConsultationDraftsContext.Provider>
  );
};

export function useConsultationDrafts(): ConsultationDraftsValue {
  const context = useContext(ConsultationDraftsContext);
  if (!context) {
    throw new Error('useConsultationDrafts must be used within a ConsultationDraftsProvider');
  }
  return context;
}

/** One patient's draft, blank when nothing has been entered. */
export function useConsultationDraft(patientId: string) {
  const { drafts, updateDraft, clearDraft } = useConsultationDrafts();
  return {
    draft: drafts[patientId] ?? BLANK_DRAFT,
    update: useCallback(
      (update: DraftUpdate) => updateDraft(patientId, update),
      [updateDraft, patientId]
    ),
    clear: useCallback(() => clearDraft(patientId), [clearDraft, patientId]),
  };
}
