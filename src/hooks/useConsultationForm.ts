import { useState, useCallback } from 'react';
import { FeeStatus, Patient, ReactionType, PrescriptionItem } from '@/types';
import { DEFAULT_DOSAGES } from '@/constants/clinical';
import {
  blankPrescription,
  hasDraftContent,
  useConsultationDraft,
} from '@/context/ConsultationDraftsContext';
import { useSettingsContext } from '@/context/SettingsContext';

interface UseConsultationFormProps {
  patient: Patient;
}

export function useConsultationForm({ patient }: UseConsultationFormProps) {
  const { clinicConfig } = useSettingsContext();
  // Registering a patient opens today's visit with a token and fee; this form
  // completes it. A patient with no other visits is on their first visit.
  const openVisit = patient.pastVisits.find((v) => v.awaitingConsultation);
  const isFirstVisit = patient.pastVisits.every((v) => v.awaitingConsultation);

  // Everything typed lives in the patient's draft, not in this component, so it
  // is still there after opening another patient or page.
  const { draft, update, clear } = useConsultationDraft(patient.id);
  const { symptoms, prescriptions } = draft;

  // Null means "not chosen": a follow-up reaction is never assumed.
  const reaction = draft.reaction ?? (isFirstVisit ? 'First Visit' : null);
  const durationDays = draft.durationDays ?? clinicConfig.defaultCourseDays;
  const fee = draft.fee ?? openVisit?.fee ?? clinicConfig.defaultConsultationFee;
  // A zero fee is always Free; Paid/Due is remembered while the amount is edited.
  const feeStatus: FeeStatus = fee === 0 ? 'Free' : draft.payment;

  const setReaction = useCallback(
    (next: ReactionType) => update(() => ({ reaction: next })),
    [update]
  );
  const setSymptoms = useCallback(
    (next: string) => update(() => ({ symptoms: next })),
    [update]
  );
  const setDurationDays = useCallback(
    (days: number) => update(() => ({ durationDays: days })),
    [update]
  );
  const setFee = useCallback((next: number) => update(() => ({ fee: next })), [update]);
  const setFeeStatus = useCallback(
    (status: FeeStatus) =>
      update(() => {
        if (status === 'Free') return { fee: 0 };
        return fee === 0 ? { payment: status, fee: null } : { payment: status };
      }),
    [update, fee]
  );
  const setPrescriptions = useCallback(
    (change: (prev: PrescriptionItem[]) => PrescriptionItem[]) =>
      update((current) => ({ prescriptions: change(current.prescriptions) })),
    [update]
  );
  const [activeRemedySearchIndex, setActiveRemedySearchIndex] = useState<number | null>(null);

  // Repeat Previous Prescription handler
  const handleRepeatLastRx = useCallback(() => {
    if (patient.pastVisits && patient.pastVisits.length > 0) {
      const lastVisit = patient.pastVisits[0];
      if (lastVisit.prescriptions && lastVisit.prescriptions.length > 0) {
        setPrescriptions(() =>
          lastVisit.prescriptions.map((rx, idx) => ({
            ...rx,
            id: `rx-repeat-${Date.now()}-${idx}`,
            isRepeat: true,
          }))
        );
      }
    }
  }, [patient.pastVisits, setPrescriptions]);

  // Add new remedy row
  const handleAddRemedy = useCallback(() => {
    setPrescriptions((prev) => [...prev, blankPrescription(`rx-${Date.now()}`)]);
  }, [setPrescriptions]);

  // Remove a remedy row
  const handleRemoveRemedy = useCallback((index: number) => {
    setPrescriptions((prev) => prev.filter((_, i) => i !== index));
  }, [setPrescriptions]);

  // Update a prescription field
  const handleUpdateRemedy = useCallback(
    (index: number, field: keyof PrescriptionItem, value: string | boolean) => {
      setPrescriptions((prev) =>
        prev.map((item, i) => {
          if (i !== index) return item;
          const next = { ...item, [field]: value };
          // Switching form swaps the standard dosage, never one the doctor wrote.
          if (field === 'vehicle' && item.dosage === DEFAULT_DOSAGES[item.vehicle]) {
            next.dosage = DEFAULT_DOSAGES[next.vehicle];
          }
          return next;
        })
      );
    },
    [setPrescriptions]
  );

  // Return to a blank form, once saved or when the doctor discards it
  const resetForm = useCallback(() => {
    clear();
    setActiveRemedySearchIndex(null);
  }, [clear]);

  // Created on the first save attempt and kept with the draft until it succeeds
  const getIdempotencyKey = useCallback((): string => {
    if (draft.idempotencyKey) return draft.idempotencyKey;
    const idempotencyKey =
      typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
        ? crypto.randomUUID()
        : `idem-${Date.now()}-${Math.random().toString(36).slice(2)}`;
    update(() => ({ idempotencyKey }));
    return idempotencyKey;
  }, [draft.idempotencyKey, update]);

  return {
    openVisit,
    isFirstVisit,
    hasContent: hasDraftContent(draft),
    reaction,
    setReaction,
    symptoms,
    setSymptoms,
    durationDays,
    setDurationDays,
    prescriptions,
    fee,
    setFee,
    feeStatus,
    setFeeStatus,
    activeRemedySearchIndex,
    setActiveRemedySearchIndex,
    handleRepeatLastRx,
    handleAddRemedy,
    handleRemoveRemedy,
    handleUpdateRemedy,
    resetForm,
    getIdempotencyKey,
  };
}
