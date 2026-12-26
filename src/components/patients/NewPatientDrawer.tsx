'use client';

import React, { useState } from 'react';
import { ArrowRight, UserRoundPlus } from 'lucide-react';
import { Patient } from '@/types';
import { useSettingsContext } from '@/context/SettingsContext';
import type { RegistrationRequest } from '@/context/PatientsContext';
import { playUiCue } from '@/utils/sound';
import { formatLastVisitLabel, getClinicDateString } from '@/lib/clinicDate';
import {
  Modal,
  ModalBody,
  ModalButton,
  ModalError,
  ModalFooter,
} from '@/components/ui/modal';
import {
  EMPTY_PATIENT_FORM,
  findPatientFormProblem,
  PatientFormFields,
  PatientFormValues,
} from './PatientFormFields';

interface NewPatientDrawerProps {
  isOpen: boolean;
  /** Who the doctor was searching for when registration was opened. */
  request: RegistrationRequest;
  onClose: () => void;
  onRegisterPatient: (
    newPatient: Omit<Patient, 'id' | 'pastVisits'> & { initialFee: number }
  ) => Promise<Patient> | Patient;
  nextDailyToken: number;
}

export const NewPatientDrawer: React.FC<NewPatientDrawerProps> = ({
  isOpen,
  request,
  onClose,
  onRegisterPatient,
  nextDailyToken,
}) => {
  const { clinicConfig, audioChimeEnabled } = useSettingsContext();
  const [values, setValues] = useState<PatientFormValues>(EMPTY_PATIENT_FORM);
  const [feeOverride, setFeeOverride] = useState<number | null>(null);
  const fee = feeOverride ?? clinicConfig.defaultConsultationFee;
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  // Each opening starts clean from what was typed in search. The one exception
  // is an unfinished form that already names the patient: it is kept, so closing
  // by accident loses nothing and it is clear whose details they are.
  const [appliedRequest, setAppliedRequest] = useState(request);
  if (request !== appliedRequest) {
    setAppliedRequest(request);
    setSubmitError(null);
    const isSamePerson =
      values.fullName.trim() !== '' &&
      (!request.fullName || request.fullName === values.fullName) &&
      (!request.phone || request.phone === values.phone);
    if (!isSamePerson) {
      setValues({ ...EMPTY_PATIENT_FORM, ...request });
      setFeeOverride(null);
    }
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;
    const problem = findPatientFormProblem(values);
    if (problem) {
      setSubmitError(problem);
      return;
    }

    setIsSubmitting(true);
    setSubmitError(null);
    const registrationDate = getClinicDateString();
    try {
      await onRegisterPatient({
        mrn: '',
        fullName: values.fullName.trim(),
        relationType: values.relationType,
        relativeName: values.relativeName.trim(),
        age: Number(values.age),
        gender: values.gender,
        phone: values.phone.trim(),
        locality: values.locality.trim(),
        totalVisits: 0,
        lastVisitClinicDate: registrationDate,
        lastVisitDate: formatLastVisitLabel(registrationDate),
        initialFee: fee,
      });

      // Nothing may carry over to the next patient.
      setValues(EMPTY_PATIENT_FORM);
      setFeeOverride(null);
      onClose();
      playUiCue('register', audioChimeEnabled);
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : 'Failed to register patient.');
      playUiCue('error', audioChimeEnabled);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="New Patient Registration"
      subtitle="Create record and start today's OPD consultation"
      icon={UserRoundPlus}
      isBusy={isSubmitting}
    >
      <form onSubmit={handleSubmit} className="flex min-h-0 flex-1 flex-col">
        <ModalBody>
          <PatientFormFields
            idPrefix="patient"
            values={values}
            onChange={(updates) => setValues((prev) => ({ ...prev, ...updates }))}
            focusField={values.fullName ? 'relativeName' : 'fullName'}
          >
            <div className="rounded-[20px] bg-[#e7f2e3] px-4 py-2.5 grid grid-cols-2 items-center">
              <div className="flex flex-col items-center gap-1 border-r border-border-subtle">
                <span className="text-sm font-semibold">Today&#39;s Token</span>
                <span className="font-mono text-2xl font-bold leading-none text-brand-primary-dark">
                  #{String(nextDailyToken).padStart(2, '0')}
                </span>
              </div>
              <div className="flex flex-col items-center gap-1 pl-4">
                <label htmlFor="opd-initial-fee" className="text-sm font-semibold">
                  Fee ({clinicConfig.currency})
                </label>
                <input
                  id="opd-initial-fee"
                  type="number"
                  min="0"
                  value={fee}
                  onChange={(e) => setFeeOverride(Number(e.target.value))}
                  className="w-full min-w-0 rounded-lg bg-white/70 text-center font-mono text-xl font-bold leading-tight focus:outline-none focus:ring-2 focus:ring-brand-primary"
                />
              </div>
            </div>
          </PatientFormFields>
          {submitError && <ModalError>{submitError}</ModalError>}
        </ModalBody>
        <ModalFooter>
          <ModalButton disabled={isSubmitting} onClick={onClose}>
            Cancel
          </ModalButton>
          <ModalButton type="submit" variant="primary" disabled={isSubmitting}>
            {isSubmitting ? 'Registering...' : 'Register & Open OPD'}
            {!isSubmitting && <ArrowRight className="w-4 h-4" />}
          </ModalButton>
        </ModalFooter>
      </form>
    </Modal>
  );
};
