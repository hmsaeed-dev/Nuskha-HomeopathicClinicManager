'use client';

import React, { createContext, useCallback, useContext, useState, ReactNode } from 'react';
import { usePatients } from '@/hooks/usePatients';
import { FeeStatus, Patient, PastVisit, ReactionType, PrescriptionItem } from '@/types';

/** What the doctor had typed when choosing to register someone. */
export interface RegistrationRequest {
  fullName?: string;
  phone?: string;
}

/** A search can hold a name, a phone number or a record number. */
function toRegistrationRequest(query: string): RegistrationRequest {
  const typed = query.trim();
  if (!typed || /^nk-?\d*$/i.test(typed)) return {};
  return /^[\d\s+-]+$/.test(typed) ? { phone: typed } : { fullName: typed };
}

interface PatientsContextValue {
  patients: Patient[];
  selectedPatient: Patient | null;
  selectedPatientId: string;
  setSelectedPatientId: (id: string) => void;
  focusedVisitId: string | null;
  setFocusedVisitId: (id: string | null) => void;
  searchQuery: string;
  setSearchQuery: (query: string) => void;
  todayCount: number;
  isLoading: boolean;
  isSaving: boolean;
  error: string | null;
  refreshPatients: (silent?: boolean) => Promise<void>;
  registerPatient: (
    newPatientData: Omit<Patient, 'id' | 'pastVisits'> & { initialFee: number }
  ) => Promise<Patient>;
  saveConsultation: (data: {
    reaction: ReactionType;
    symptoms: string;
    prescriptions: PrescriptionItem[];
    durationDays?: number;
    fee: number;
    feeStatus: FeeStatus;
    idempotencyKey?: string;
  }) => Promise<PastVisit | undefined>;
  updatePatient: (updatedPatient: Patient) => Promise<Patient>;
  settlePatientDues: (patientId: string) => Promise<void>;
  deletePatient: (patientId: string) => Promise<void>;
  isNewPatientOpen: boolean;
  registrationRequest: RegistrationRequest;
  /** Opens registration, starting from the given search text if there is any. */
  openNewPatient: (query?: string) => void;
  closeNewPatient: () => void;
}

const PatientsContext = createContext<PatientsContextValue | null>(null);

export const PatientsProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const patientState = usePatients();
  const [isNewPatientOpen, setIsNewPatientOpen] = useState(false);
  const [registrationRequest, setRegistrationRequest] = useState<RegistrationRequest>({});
  const openNewPatient = useCallback((query = '') => {
    setRegistrationRequest(toRegistrationRequest(query));
    setIsNewPatientOpen(true);
  }, []);
  const closeNewPatient = useCallback(() => setIsNewPatientOpen(false), []);
  const [focusedVisitId, setFocusedVisitId] = useState<string | null>(null);

  return (
    <PatientsContext.Provider
      value={{
        ...patientState,
        focusedVisitId,
        setFocusedVisitId,
        isNewPatientOpen,
        registrationRequest,
        openNewPatient,
        closeNewPatient,
      }}
    >
      {children}
    </PatientsContext.Provider>
  );
};

export function usePatientsContext(): PatientsContextValue {
  const context = useContext(PatientsContext);
  if (!context) {
    throw new Error('usePatientsContext must be used within a PatientsProvider');
  }
  return context;
}
