'use client';

import React, { useEffect, useCallback, useState, useRef } from 'react';
import { RotateCcw, Plus, CheckCircle2, Printer, Trash2 } from 'lucide-react';
import { FeeStatus, PastVisit, Patient, ReactionType, PrescriptionItem } from '@/types';
import { useSettingsContext } from '@/context/SettingsContext';
import { printPrescription } from '@/utils/print';
import { playUiCue } from '@/utils/sound';
import { isUnusedPrescription } from '@/context/ConsultationDraftsContext';
import { useConsultationForm } from '@/hooks/useConsultationForm';
import { useRemedies } from '@/hooks/useRemedies';
import { ConfirmDialog } from '@/components/ui/modal';
import { FEE_STATUSES, FOLLOW_UP_REACTIONS } from '@/constants/vocab';
import { isDialogOpen } from '@/utils/dialog';
import { ReactionSelector } from './ReactionSelector';
import { PrescriptionRow } from './PrescriptionRow';
import { CourseDurationSelector } from './CourseDurationSelector';

/** Returns what still needs attention before saving, or null when complete. */
function findProblem(input: {
  reaction: ReactionType | null;
  symptoms: string;
  prescriptions: PrescriptionItem[];
  fee: number;
}): string | null {
  if (!input.reaction) return "Choose the patient's reaction (keys 1–3).";
  if (!input.symptoms.trim() && input.prescriptions.length === 0) {
    return 'Enter observations or at least one medicine.';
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
    durationDays: number;
    fee: number;
    feeStatus: FeeStatus;
    idempotencyKey?: string;
  }) => Promise<PastVisit | undefined>;
}

export const ConsultationComposer: React.FC<ConsultationComposerProps> = ({
  patient,
  onSaveConsultation,
}) => {
  const { clinicConfig, audioChimeEnabled, singleKeyShortcutsEnabled } = useSettingsContext();
  const { remedies, hasFailed: isRemedyListUnavailable } = useRemedies();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [savedVisit, setSavedVisit] = useState<PastVisit | null>(null);
  const inFlightRef = useRef(false);

  const {
    openVisit,
    isFirstVisit,
    hasContent,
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
  } = useConsultationForm({ patient });

  // Say so when the form opens with earlier unsaved work already in it.
  const [isRestored, setIsRestored] = useState(hasContent);
  const [isDiscardOpen, setIsDiscardOpen] = useState(false);

  const handleDiscard = () => {
    resetForm();
    setSaveError(null);
    setIsRestored(false);
    setIsDiscardOpen(false);
  };

  // The form mounts when a patient is opened. A first visit starts at
  // observations; a follow-up starts on the form so keys 1-3 set the reaction.
  const sectionRef = useRef<HTMLElement>(null);
  const symptomsRef = useRef<HTMLTextAreaElement>(null);
  const focusOnOpenRef = useRef(isFirstVisit);
  useEffect(() => {
    const target = focusOnOpenRef.current ? symptomsRef.current : sectionRef.current;
    target?.focus({ preventScroll: true });
  }, []);

  const handleSave = useCallback(async () => {
    if (inFlightRef.current) return;

    // Rows the doctor never filled in are not part of the prescription.
    const filledPrescriptions = prescriptions.filter((rx) => !isUnusedPrescription(rx));
    const problem = findProblem({
      reaction,
      symptoms,
      prescriptions: filledPrescriptions,
      fee,
    });
    if (problem || !reaction) {
      setSavedVisit(null);
      setSaveError(problem);
      playUiCue('error', audioChimeEnabled);
      return;
    }

    inFlightRef.current = true;
    setIsSubmitting(true);
    setSaveError(null);

    try {
      const visit = await onSaveConsultation({
        reaction,
        symptoms,
        prescriptions: filledPrescriptions,
        durationDays,
        fee,
        feeStatus,
        idempotencyKey: getIdempotencyKey(),
      });

      resetForm();
      setIsRestored(false);
      setSavedVisit(visit ?? null);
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
    durationDays,
    fee,
    feeStatus,
    resetForm,
    getIdempotencyKey,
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

      // 4. Reactions: Keys [1] to [3] strictly matching the visible UI order
      const reactionKeys: Record<string, ReactionType> = Object.fromEntries(
        FOLLOW_UP_REACTIONS.map((reaction) => [reaction.shortcut, reaction.value])
      ) as Record<string, ReactionType>;

      if (!isFirstVisit && e.key in reactionKeys) {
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
  }, [handleSave, handleRepeatLastRx, handleAddRemedyWithFocus, setReaction, isFirstVisit, singleKeyShortcutsEnabled]);

  return (
    <section
      ref={sectionRef}
      tabIndex={-1}
      aria-label={`Consultation for ${patient.fullName}`}
      className="rounded-2xl bg-white p-5 sm:p-6 shadow-xs flex flex-col gap-5 sm:gap-6 focus:outline-none"
    >
      {/* Top Consultation Header */}
      <div className="flex items-center justify-between gap-2 pb-1">
        <div className="flex flex-col">
          <h2 className="font-display text-xl font-bold text-content-primary">
            Consultation
          </h2>
          <span className="text-sm font-bold text-brand-primary">
            {isFirstVisit
              ? 'First visit'
              : `Visit ${openVisit ? patient.totalVisits : patient.totalVisits + 1}`}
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

      {isRestored && hasContent && (
        <div
          role="status"
          className="px-4 py-2 rounded-xl bg-amber-50 border border-amber-200 text-amber-800 text-sm font-semibold flex items-center justify-between gap-3"
        >
          Continuing an unfinished consultation
          <button
            type="button"
            onClick={() => setIsDiscardOpen(true)}
            data-opd-focusable
            className="px-2 py-1 rounded-lg underline underline-offset-2 hover:bg-amber-100 cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary"
          >
            Discard
          </button>
        </div>
      )}

      {/* 1. Reaction to the previous remedy (keys 1-3). A first visit has none. */}
      {!isFirstVisit && (
        <ReactionSelector
          currentReaction={reaction}
          onSelectReaction={setReaction}
        />
      )}

      {/* 2. Symptoms */}
      <div className="flex flex-col gap-1.5">
        <label htmlFor="complaints" className="text-base font-bold text-content-primary">
          Observations
        </label>
        <textarea
          id="complaints"
          ref={symptomsRef}
          data-opd-focusable
          rows={3}
          value={symptoms}
          onChange={(e) => setSymptoms(e.target.value)}
          placeholder="Type patient symptoms, modalities, complaints... (Ctrl+Enter to save)"
          className="w-full px-3.5 py-2.5 rounded-xl bg-brand-surface-subtle text-sm text-content-primary font-medium placeholder:text-content-secondary placeholder:font-normal focus:outline-none focus:ring-2 focus:ring-brand-primary focus:bg-white transition-all shadow-2xs resize-none border border-border-subtle"
        />
      </div>

      {/* 3. Prescription: medicine, potency and form */}
      <div className="flex flex-col gap-2.5">
        <div className="flex items-center justify-between">
          <span className="font-display text-base font-bold text-content-primary flex items-center gap-1.5">
            Prescriptions
          </span>
          <button
            type="button"
            onClick={handleAddRemedyWithFocus}
            data-opd-focusable
            className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg text-2xl font-bold text-brand-primary hover:bg-brand-surface-subtle transition-colors cursor-pointer"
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
              remedies={remedies}
              isRemedyListUnavailable={isRemedyListUnavailable}
              isSearchActive={activeRemedySearchIndex === idx}
              onOpenSearch={() => setActiveRemedySearchIndex(idx)}
              onCloseSearch={() => setActiveRemedySearchIndex(null)}
              onUpdateField={(field, value) => handleUpdateRemedy(idx, field, value)}
              onRemove={() => handleRemoveRemedyWithFocus(idx)}
            />
          ))}
        </div>
      </div>

      {/* 4. Course duration beside the fee */}
      <div className="grid grid-cols-1 sm:grid-cols-[minmax(0,1fr)_220px] gap-x-8 gap-y-5">
        <CourseDurationSelector
          durationDays={durationDays}
          availableDurations={clinicConfig.availableCourseDurations}
          onChangeDuration={setDurationDays}
        />

        <div className="flex flex-col gap-2 pt-1">
          <label htmlFor="fee" className="text-base font-bold text-content-primary">
            Fee ({clinicConfig.currency})
          </label>
          <input
            id="fee"
            data-opd-focusable
            type="number"
            min="0"
            value={fee}
            onChange={(e) => setFee(Number(e.target.value))}
            className="w-full px-3 py-2 rounded-xl bg-brand-surface-subtle text-sm font-mono font-bold text-content-primary focus:outline-none focus:ring-2 focus:ring-brand-primary shadow-2xs border border-border-subtle"
          />
          <div
            role="group"
            aria-label="Fee status"
            className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-brand-surface-subtle border border-border-subtle"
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
      </div>

      {/* 5. Save */}
      <div className="pt-2 flex flex-col gap-2">
        {saveError && (
          <div role="alert" className="px-3 py-2 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-semibold">
            {saveError}
          </div>
        )}
        {/* Stays until the next consultation is started, so there is time to print. */}
        {savedVisit && !saveError && !hasContent && (
          <div className="px-3 py-2 rounded-xl bg-reaction-improved-container text-reaction-improved text-xs font-semibold flex items-center justify-between gap-3">
            <span role="status">Consultation saved for {patient.fullName}.</span>
            {savedVisit.prescriptions.length > 0 && (
              <button
                type="button"
                onClick={() => printPrescription(patient, savedVisit, clinicConfig)}
                data-opd-focusable
                className="shrink-0 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white font-bold cursor-pointer transition-colors hover:bg-brand-surface focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary"
              >
                <Printer className="w-3.5 h-3.5" />
                Print prescription
              </button>
            )}
          </div>
        )}
        <button
          type="button"
          disabled={isSubmitting}
          onClick={() => void handleSave()}
          data-opd-focusable
          className="w-full py-3.5 rounded-xl bg-brand-primary hover:bg-brand-primary-hover disabled:opacity-60 disabled:cursor-not-allowed text-white shadow-md flex items-center justify-center gap-2 text-base font-bold transition-all active:scale-98 cursor-pointer"
          title="Save & Proceed to Next Patient (Ctrl + Enter)"
        >
          <span>{isSubmitting ? 'Saving...' : 'Save'}</span>
          <CheckCircle2 className="w-5 h-5 text-white" />
        </button>
      </div>

      <ConfirmDialog
        isOpen={isDiscardOpen}
        onClose={() => setIsDiscardOpen(false)}
        onConfirm={handleDiscard}
        icon={Trash2}
        title="Discard this consultation?"
        subtitle={patient.fullName}
        message="Everything entered here and not saved will be cleared. Saved visits are not affected."
        confirmLabel="Discard"
      />
    </section>
  );
};
