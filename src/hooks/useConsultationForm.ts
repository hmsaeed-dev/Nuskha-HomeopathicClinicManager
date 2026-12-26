import { useState, useCallback } from 'react';
import { FeeStatus, Patient, ReactionType, PrescriptionItem, DispensingVehicle } from '@/types';
import { DEFAULT_DOSAGES } from '@/constants/clinical';
import { useSettingsContext } from '@/context/SettingsContext';

interface UseConsultationFormProps {
  patient: Patient;
}

const DEFAULT_VEHICLE: DispensingVehicle = 'Drops (Water)';

const blankPrescription = (id: string): PrescriptionItem => ({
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

export function useConsultationForm({ patient }: UseConsultationFormProps) {
  const { clinicConfig } = useSettingsContext();
  // Registering a patient opens today's visit with a token and fee; this form
  // completes it. A patient with no other visits is on their first visit.
  const openVisit = patient.pastVisits.find((v) => v.awaitingConsultation);
  const isFirstVisit = patient.pastVisits.every((v) => v.awaitingConsultation);

  // Null means "not chosen": a follow-up reaction is never assumed.
  const [reactionChoice, setReaction] = useState<ReactionType | null>(null);
  const reaction = reactionChoice ?? (isFirstVisit ? 'First Visit' : null);
  const [symptoms, setSymptoms] = useState<string>('');
  const [durationOverride, setDurationOverride] = useState<number | null>(null);
  const [prescriptions, setPrescriptions] = useState<PrescriptionItem[]>(() => [
    blankPrescription('rx-first'),
  ]);
  const [feeOverride, setFeeOverride] = useState<number | null>(null);
  const durationDays = durationOverride ?? clinicConfig.defaultCourseDays;
  const fee = feeOverride ?? openVisit?.fee ?? clinicConfig.defaultConsultationFee;
  const setDurationDays = useCallback((days: number) => setDurationOverride(days), []);
  const setFee = useCallback((nextFee: number) => setFeeOverride(nextFee), []);
  // A zero fee is always Free; Paid/Due is remembered while the amount is edited.
  const [paymentChoice, setPaymentChoice] = useState<'Paid' | 'Due'>('Paid');
  const feeStatus: FeeStatus = fee === 0 ? 'Free' : paymentChoice;
  const setFeeStatus = useCallback(
    (status: FeeStatus) => {
      if (status === 'Free') {
        setFeeOverride(0);
        return;
      }
      setPaymentChoice(status);
      if (fee === 0) setFeeOverride(null);
    },
    [fee]
  );
  const [activeRemedySearchIndex, setActiveRemedySearchIndex] = useState<number | null>(null);

  // Repeat Previous Prescription handler
  const handleRepeatLastRx = useCallback(() => {
    if (patient.pastVisits && patient.pastVisits.length > 0) {
      const lastVisit = patient.pastVisits[0];
      if (lastVisit.prescriptions && lastVisit.prescriptions.length > 0) {
        setPrescriptions(
          lastVisit.prescriptions.map((rx, idx) => ({
            ...rx,
            id: `rx-repeat-${Date.now()}-${idx}`,
            isRepeat: true,
          }))
        );
      }
    }
  }, [patient.pastVisits]);

  // Add new remedy row
  const handleAddRemedy = useCallback(() => {
    setPrescriptions((prev) => [...prev, blankPrescription(`rx-${Date.now()}`)]);
  }, []);

  // Remove a remedy row
  const handleRemoveRemedy = useCallback((index: number) => {
    setPrescriptions((prev) => prev.filter((_, i) => i !== index));
  }, []);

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
    []
  );

  // Return to a blank form once a consultation is safely stored
  const resetForm = useCallback(() => {
    setReaction(null);
    setSymptoms('');
    setDurationOverride(null);
    setPrescriptions([blankPrescription(`rx-${Date.now()}`)]);
    setFeeOverride(null);
    setPaymentChoice('Paid');
    setActiveRemedySearchIndex(null);
  }, []);

  return {
    openVisit,
    isFirstVisit,
    reaction,
    setReaction,
    symptoms,
    setSymptoms,
    durationDays,
    setDurationDays,
    prescriptions,
    setPrescriptions,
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
  };
}
