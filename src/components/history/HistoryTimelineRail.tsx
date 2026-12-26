'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Phone,
  MapPin,
  CheckCircle2,
} from 'lucide-react';
import { Patient, PastVisit } from '@/types';
import { formatCurrency } from '@/utils/formatters';
import { playUiCue } from '@/utils/sound';
import { usePatientsContext } from '@/context/PatientsContext';
import { useSettingsContext } from '@/context/SettingsContext';
import { PatientActions } from '@/components/patients/PatientActions';
import { HistoryVisitCard } from '@/components/ui/clinical';
import { OpdHistoryVisitCard } from './OpdHistoryVisitCard';

/** Visits shown before the doctor asks for the full history. */
const RECENT_VISITS = 3;

interface HistoryTimelineRailProps {
  patient: Patient;
  onEditVisit?: (visit: PastVisit) => void;
}

export const HistoryTimelineRail: React.FC<HistoryTimelineRailProps> = ({
  patient,
  onEditVisit,
}) => {
  const { settlePatientDues, focusedVisitId, setFocusedVisitId } = usePatientsContext();
  const { audioChimeEnabled, clinicConfig } = useSettingsContext();
  const [isShowingAll, setIsShowingAll] = useState(false);
  const [isSettledJustNow, setIsSettledJustNow] = useState(false);
  const [settleError, setSettleError] = useState<{ patientId: string; message: string } | null>(null);
  const historyScrollRef = useRef<HTMLDivElement>(null);

  // Bring a visit opened from Analytics into view.
  useEffect(() => {
    if (!focusedVisitId || !historyScrollRef.current) return;
    const card = Array.from(
      historyScrollRef.current.querySelectorAll<HTMLElement>('[data-visit-id]')
    ).find((el) => el.dataset.visitId === focusedVisitId);
    card?.scrollIntoView({ block: 'center', behavior: 'smooth' });
    const timeout = setTimeout(() => setFocusedVisitId(null), 4000);
    return () => clearTimeout(timeout);
  }, [focusedVisitId, patient.id, setFocusedVisitId]);

  // Calculate outstanding dues for this patient
  const totalDue = useMemo(() => {
    return patient.pastVisits
      .filter((v) => v.feeStatus === 'Due')
      .reduce((sum, v) => sum + (v.fee || 0), 0);
  }, [patient.pastVisits]);

  const recentVisits = useMemo(() => {
    const recent = patient.pastVisits.slice(0, RECENT_VISITS);
    if (focusedVisitId && !recent.some((v) => v.id === focusedVisitId)) {
      const focused = patient.pastVisits.find((v) => v.id === focusedVisitId);
      if (focused) return [...recent, focused];
    }
    return recent;
  }, [patient.pastVisits, focusedVisitId]);

  // 1-Click Settle Dues handler
  const handleSettleDues = async () => {
    if (totalDue <= 0) return;
    setSettleError(null);
    try {
      await settlePatientDues(patient.id);
      playUiCue('settle', audioChimeEnabled);
      setIsSettledJustNow(true);
      setTimeout(() => setIsSettledJustNow(false), 2500);
    } catch (err) {
      setSettleError({
        patientId: patient.id,
        message: err instanceof Error ? err.message : 'Failed to settle dues.',
      });
      playUiCue('error', audioChimeEnabled);
    }
  };

  return (
    <section className="flex flex-col gap-5">
      {/* Patient Identity Banner (Unified Brand Hero Dark Green) */}
      <div
        className="rounded-2xl bg-brand-primary-dark text-white p-5 shadow-sm flex flex-col gap-4 shrink-0 transition-colors duration-200"
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex flex-col gap-1">
            <h1 className="font-display text-2xl font-bold tracking-tight text-white">
              {patient.fullName}
            </h1>

            <div
              className="text-xs text-white/90 flex items-center gap-2 flex-wrap mt-0.5"
            >
              <span className="font-semibold text-white">
                {patient.relationType} {patient.relativeName}
              </span>
              <span>·</span>
              <span
                className="px-2 py-0.5 rounded-md text-[11px] font-bold bg-white/20 border border-white/25 text-white"
              >
                {patient.age} Y
              </span>
            </div>
          </div>

          <PatientActions patient={patient} />
        </div>

        {/* Secondary Contact Bar */}
        <div className="flex items-center gap-4 text-xs text-white/80 font-medium pt-1">
          <span className="flex items-center gap-1.5">
            <MapPin className="w-3.5 h-3.5 text-brand-primary-light" />
            {patient.locality}
          </span>
          <span className="flex items-center gap-1.5 font-mono">
            <Phone className="w-3.5 h-3.5 text-brand-primary-light" />
            {patient.phone}
          </span>
        </div>

        {/* 1-Click Settle Dues Action on Patient Banner */}
        {totalDue > 0 ? (
          <button
            type="button"
            onClick={() => void handleSettleDues()}
            className="self-start inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-amber-500 hover:bg-amber-400 active:bg-amber-600 text-white font-bold text-xs shadow-md transition-all active:scale-95 cursor-pointer animate-in fade-in"
            title={`Click to settle outstanding dues of ${formatCurrency(totalDue, clinicConfig.currency)}`}
          >
            <CheckCircle2 className="w-3.5 h-3.5" />
            <span>Settle Due: {formatCurrency(totalDue, clinicConfig.currency)}</span>
          </button>
        ) : isSettledJustNow ? (
          <span className="self-start inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-emerald-500 text-white font-bold text-xs shadow-xs animate-in fade-in">
            <CheckCircle2 className="w-3.5 h-3.5" />
            <span>Dues Cleared!</span>
          </span>
        ) : null}
      </div>

      {settleError?.patientId === patient.id && (
        <div role="alert" className="px-3 py-2 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-semibold">
          Dues were not settled. {settleError.message}
        </div>
      )}

      {/* History Feed */}
      <div className="flex flex-col gap-3">
        <div className="flex items-center justify-between gap-2">
          <h2 className="font-display text-base font-bold text-content-primary">
            History
          </h2>
          {patient.pastVisits.length > 0 && (
            <button
              type="button"
              onClick={() => setIsShowingAll((showing) => !showing)}
              aria-expanded={isShowingAll}
              className="text-xs font-bold text-brand-primary hover:text-brand-primary-dark transition-colors cursor-pointer rounded focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary"
            >
              {isShowingAll
                ? 'Show less'
                : patient.pastVisits.length > RECENT_VISITS
                  ? `Show all ${patient.pastVisits.length} visits`
                  : 'Show details'}
            </button>
          )}
        </div>

        <div ref={historyScrollRef}>
          {patient.pastVisits.length === 0 ? (
            <div className="text-center py-12 text-xs text-content-secondary bg-brand-surface-subtle rounded-2xl p-6 shadow-2xs">
              No past visits.
              <div className="mt-1 text-xs text-brand-primary font-bold">
                First Visit.
              </div>
            </div>
          ) : (
            <div className="flex flex-col gap-2.5 my-1">
              {isShowingAll
                ? patient.pastVisits.map((visit, index) => (
                    <HistoryVisitCard
                      key={visit.id}
                      visit={visit}
                      consultationNumber={patient.pastVisits.length - index}
                      isLatest={index === 0}
                      isFocused={visit.id === focusedVisitId}
                      onEdit={onEditVisit}
                      currency={clinicConfig.currency}
                      patientName={patient.fullName}
                    />
                  ))
                : recentVisits.map((visit, index) => (
                    <OpdHistoryVisitCard
                      key={visit.id}
                      visit={visit}
                      isLatest={index === 0}
                      isFocused={visit.id === focusedVisitId}
                      onEdit={onEditVisit}
                      patientName={patient.fullName}
                    />
                  ))}
            </div>
          )}
        </div>
      </div>
    </section>
  );
};
