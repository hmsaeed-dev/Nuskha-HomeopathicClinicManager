'use client';

import React, { useEffect, useCallback, useState, useRef } from 'react';
import { RotateCcw, Plus, CheckCircle2 } from 'lucide-react';
import { FeeStatus, Patient, ReactionType, PrescriptionItem } from '@/types';
import { useSettingsContext } from '@/context/SettingsContext';
import { playUiCue } from '@/utils/sound';
import { useConsultationForm } from '@/hooks/useConsultationForm';
import { FEE_STATUSES, REACTIONS } from '@/constants/vocab';
import { isDialogOpen } from '@/utils/dialog';
import { ReactionSelector } from './ReactionSelector';
import { DOSAGE_OPTIONS_ID, PrescriptionRow } from './PrescriptionRow';
import { CourseDurationSelector } from './CourseDurationSelector';

/** Returns what still needs attention before saving, or null when complete. */
function findProblem(input: {
  reaction: ReactionType | null;
  symptoms: string;
  prescriptions: PrescriptionItem[];
  fee: number;
}): string | null {
  if (!input.reaction) return "Choose the patient's reaction (keys 1–4).";
  if (!input.symptoms.trim() && input.prescriptions.length === 0) {
    return 'Enter observations or at least one medicine.';
  }
  const incomplete = input.prescriptions.find(
    (rx) => !rx.remedy.trim() || !rx.dosage.trim()
  );
  if (incomplete) {
    return incomplete.remedy.trim()
      ? `Enter a dosage for ${incomplete.remedy.trim()}.`
      : 'Enter a medicine name, or remove the row.';
  }
  if (!Number.isFinite(input.fee) || input.fee < 0) return 'Enter a valid fee.';
  return null;
}

interface ConsultationComposerProps {
  patient: Patient;
  onSaveConsultation: (consultationData: {
    reaction: ReactionType;
    symptoms: string;
    prescriptions: PrescriptionItem[];
    doctorNotes: string;
    durationDays: number;
    fee: number;
    feeStatus: FeeStatus;
    idempotencyKey?: string;
  }) => Promise<unknown> | unknown;
}

export const ConsultationComposer: React.FC<ConsultationComposerProps> = ({
  patient,
  onSaveConsultation,
}) => {
  const { clinicConfig, dosageMacros, audioChimeEnabled, singleKeyShortcutsEnabled } =
    useSettingsContext();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [isJustSaved, setIsJustSaved] = useState(false);
  const inFlightRef = useRef(false);
  const pendingIdemKeyRef = useRef<string | null>(null);

  const {
    openVisit,
    reaction,
    setReaction,
    symptoms,
    setSymptoms,
    durationDays,
    setDurationDays,
    prescriptions,
    doctorNotes,
    setDoctorNotes,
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
  } = useConsultationForm({ patient });

  useEffect(() => {
    if (!isJustSaved) return;
    const timeout = setTimeout(() => setIsJustSaved(false), 4000);
    return () => clearTimeout(timeout);
  }, [isJustSaved]);

  const handleSave = useCallback(async () => {
    if (inFlightRef.current) return;

    // Rows the doctor never filled in are not part of the prescription.
    const filledPrescriptions = prescriptions.filter(
      (rx) => rx.remedy.trim() || rx.dosage.trim()
    );
    const problem = findProblem({
      reaction,
      symptoms,
      prescriptions: filledPrescriptions,
      fee,
    });
    if (problem || !reaction) {
      setIsJustSaved(false);
      setSaveError(problem);
      playUiCue('error', audioChimeEnabled);
      return;
    }

    inFlightRef.current = true;
    setIsSubmitting(true);
    setSaveError(null);

    if (!pendingIdemKeyRef.current) {
      pendingIdemKeyRef.current =
        typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
          ? crypto.randomUUID()
          : `idem-${Date.now()}-${Math.random().toString(36).slice(2)}`;
    }

    try {
      await onSaveConsultation({
        reaction,
        symptoms,
        prescriptions: filledPrescriptions,
        doctorNotes,
        durationDays,
        fee,
        feeStatus,
        idempotencyKey: pendingIdemKeyRef.current,
      });

      pendingIdemKeyRef.current = null;
      resetForm();
      setIsJustSaved(true);
      playUiCue('save', audioChimeEnabled);
    } catch (err) {
      setSaveError(
        err instanceof Error ? err.message : 'Failed to save consultation.'
      );
      playUiCue('error', audioChimeEnabled);
    } finally {
      inFlightRef.current = false;
      setIsSubmitting(false);
    }
  }, [
    onSaveConsultation,
    audioChimeEnabled,
    reaction,
    symptoms,
    prescriptions,
    doctorNotes,
    durationDays,
    fee,
    feeStatus,
    resetForm,
  ]);

  const handleAddRemedyWithFocus = useCallback(() => {
    const nextIndex = prescriptions.length;
    handleAddRemedy();
    requestAnimationFrame(() => {
      document
        .querySelector<HTMLElement>(
          `[data-prescription-index="${nextIndex}"][data-prescription-field="remedy"]`
        )
        ?.focus();
    });
  }, [handleAddRemedy, prescriptions.length]);

  const handleRemoveRemedyWithFocus = useCallback(
    (index: number) => {
      handleRemoveRemedy(index);
      const nextIndex = index < prescriptions.length - 1 ? index : index - 1;
      requestAnimationFrame(() => {
        if (nextIndex >= 0) {
          document
            .querySelector<HTMLElement>(
              `[data-prescription-index="${nextIndex}"][data-prescription-field="remedy"]`
            )
            ?.focus();
        } else {
          document
            .querySelector<HTMLElement>(
              '[data-opd-focusable][title*="Add Medicine"]'
            )
            ?.focus();
        }
      });
    },
    [handleRemoveRemedy, prescriptions.length]
  );

  // Global & OPD Keyboard Shortcuts Listener
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (isDialogOpen()) return;
      const targetTag = (e.target as HTMLElement)?.tagName?.toLowerCase();
      const isInputFocused =
        targetTag === 'input' || targetTag === 'textarea' || targetTag === 'select';

      // 1. Ctrl + Enter (or Cmd + Enter): Save & Next
      if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
        e.preventDefault();
        handleSave();
        return;
      }

      // 2. Alt + R: Repeat Previous Prescription
      if (e.altKey && (e.key === 'r' || e.key === 'R')) {
        e.preventDefault();
        handleRepeatLastRx();
        return;
      }

      // 3. Alt + A: Add Medicine Row
      if (e.altKey && (e.key === 'a' || e.key === 'A')) {
        e.preventDefault();
        handleAddRemedyWithFocus();
        return;
      }

      // 4. Reactions: Keys [1] to [4] strictly matching the visible UI order
      const reactionKeys: Record<string, ReactionType> = Object.fromEntries(
        REACTIONS.map((reaction) => [reaction.shortcut, reaction.value])
      ) as Record<string, ReactionType>;

      if (e.key in reactionKeys) {
        const isAllowed = singleKeyShortcutsEnabled ? (!isInputFocused || e.altKey) : e.altKey;
        if (isAllowed) {
          e.preventDefault();
          setReaction(reactionKeys[e.key]);
          return;
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    const handleCustomSave = () => {
      void handleSave();
    };
    window.addEventListener('nuskha:save-consultation', handleCustomSave);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('nuskha:save-consultation', handleCustomSave);
    };
  }, [handleSave, handleRepeatLastRx, handleAddRemedyWithFocus, setReaction, singleKeyShortcutsEnabled]);

  return (
    <section className="rounded-2xl bg-white p-5 sm:p-6 shadow-xs flex flex-col gap-5 sm:gap-6 h-full overflow-y-auto">
      {/* Top Consultation Header */}
      <div className="flex items-center justify-between gap-2 pb-1">
        <div className="flex flex-col">
          <h2 className="font-display text-xl font-bold text-content-primary">
            Consultation
          </h2>
          <span className="text-sm font-bold text-brand-primary">
            Visit {openVisit ? patient.totalVisits : patient.totalVisits + 1}
          </span>
        </div>

        {/* Repeat Last Button */}
        <button
          type="button"
          onClick={handleRepeatLastRx}
          data-opd-focusable
          className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full hover:shadow-xs text-xs font-bold transition-all active:scale-98 cursor-pointer`}
          title="Repeat Prescription (Alt+R)"
        >
          <RotateCcw className="w-4 h-4" />
        </button>
      </div>

      {/* 1. Reaction to Previous Remedy with 1-5 Hotkeys */}
      <ReactionSelector
        currentReaction={reaction}
        onSelectReaction={setReaction}
      />

      {/* 2. Symptoms */}
      <div className="flex flex-col gap-1.5">
        <label htmlFor="complaints" className="text-md font-bold text-content-primary">
          Observations
        </label>
        <textarea
          id="complaints"
        data-opd-focusable
          rows={3}
          value={symptoms}
          onChange={(e) => setSymptoms(e.target.value)}
          placeholder="Type patient symptoms, modalities, complaints... (Ctrl+Enter to save)"
          className="w-full px-3.5 py-2.5 rounded-xl bg-brand-surface-subtle text-sm text-content-primary font-medium placeholder:text-content-secondary placeholder:font-normal focus:outline-none focus:ring-2 focus:ring-brand-primary focus:bg-white transition-all shadow-2xs resize-none border border-border-subtle"
        />
      </div>

      {/* 3. Prescription with Potency, Vehicle & Presets */}
      <div className="flex flex-col gap-2.5">
        <div className="flex items-center justify-between">
          <span className="font-display text-md font-bold text-content-primary flex items-center gap-1.5">
            Prescriptions
          </span>
          <button
            type="button"
            onClick={handleAddRemedyWithFocus}
            data-opd-focusable
            className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg text-2xl font-bold text-brand-primary hover:text-white transition-colors cursor-pointer"
            title="Add Medicine Row (Alt+A)"
          >
            <Plus className="w-6 h-6" />
          </button>
        </div>

        <div className="flex flex-col gap-3">
          {prescriptions.map((prescriptionItem, idx) => (
            <PrescriptionRow
              key={prescriptionItem.id}
              index={idx}
              prescription={prescriptionItem}
              isSearchActive={activeRemedySearchIndex === idx}
              onOpenSearch={() => setActiveRemedySearchIndex(idx)}
              onCloseSearch={() => setActiveRemedySearchIndex(null)}
              onUpdateField={(field, value) => handleUpdateRemedy(idx, field, value)}
              onRemove={() => handleRemoveRemedyWithFocus(idx)}
            />
          ))}
        </div>
        <datalist id={DOSAGE_OPTIONS_ID}>
          {dosageMacros.map((macro) => (
            <option key={macro} value={macro} />
          ))}
        </datalist>
      </div>

      {/* 4. Course Duration Stepper */}
      <CourseDurationSelector
        durationDays={durationDays}
        availableDurations={clinicConfig.availableCourseDurations}
        onChangeDuration={setDurationDays}
      />

      {/* 5. Doctor's Notes & Consultation Fee */}
      <div className="grid grid-cols-12 gap-3 pt-1">
        <div className="col-span-8 flex flex-col gap-1.5">
          <label htmlFor="doctor-notes" className="text-md font-bold text-content-primary">
            Doctor Notes
          </label>
          <input
            id="doctor-notes"
            data-opd-focusable
            type="text"
            value={doctorNotes}
            onChange={(e) => setDoctorNotes(e.target.value)}
            placeholder="Clinical follow-up notes..."
            className="w-full px-3 py-2 rounded-xl bg-brand-surface-subtle text-xs font-semibold text-content-primary placeholder:text-content-secondary placeholder:font-normal focus:outline-none focus:ring-2 focus:ring-brand-primary shadow-2xs border border-border-subtle"
          />
        </div>

        <div className="col-span-4 flex flex-col gap-1.5">
          <label htmlFor="fee" className="text-md font-bold text-content-primary">
            Fee ({clinicConfig.currency})
          </label>
          <div className="relative flex items-center">
            <input
              id="fee"
              data-opd-focusable
              type="number"
              min="0"
              value={fee}
              onChange={(e) => setFee(Number(e.target.value))}
              className="w-full px-3 py-2 rounded-xl bg-brand-surface-subtle text-xs font-mono font-bold text-content-primary focus:outline-none focus:ring-2 focus:ring-brand-primary shadow-2xs border border-border-subtle"
            />
          </div>
        </div>

        <div
          role="group"
          aria-label="Fee status"
          className="col-span-12 grid grid-cols-3 gap-1 p-1 rounded-xl bg-brand-surface-subtle border border-border-subtle"
        >
          {FEE_STATUSES.map((status) => {
            const isSelected = feeStatus === status.value;
            return (
              <button
                key={status.value}
                type="button"
                aria-pressed={isSelected}
                onClick={() => setFeeStatus(status.value)}
                data-opd-focusable
                className={`py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary ${
                  isSelected
                    ? status.badgeClass
                    : 'border border-transparent text-content-secondary hover:bg-white'
                }`}
              >
                {status.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* 6. Primary Action Button */}
      <div className="pt-2 flex flex-col gap-2">
        {saveError && (
          <div role="alert" className="px-3 py-2 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-semibold">
            {saveError}
          </div>
        )}
        {isJustSaved && !saveError && (
          <div role="status" className="px-3 py-2 rounded-xl bg-reaction-improved-container text-reaction-improved text-xs font-semibold">
            Consultation saved for {patient.fullName}.
          </div>
        )}
        <button
          type="button"
          disabled={isSubmitting}
          onClick={() => void handleSave()}
          data-opd-focusable
          className="w-full py-3.5 rounded-xl bg-brand-primary hover:bg-brand-primary-hover disabled:opacity-60 disabled:cursor-not-allowed text-white shadow-md flex items-center justify-center gap-2 text-md font-bold transition-all active:scale-98 cursor-pointer"
          title="Save & Proceed to Next Patient (Ctrl + Enter)"
        >
          <span>{isSubmitting ? 'Saving...' : 'Save'}</span>
          <CheckCircle2 className="w-5 h-5 text-white" />
        </button>
      </div>
    </section>
  );
};
