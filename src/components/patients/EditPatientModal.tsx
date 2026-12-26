'use client';

import React, { useState } from 'react';
import { UserRoundPen } from 'lucide-react';
import { Patient } from '@/types';
import {
  Modal,
  ModalBody,
  ModalButton,
  ModalError,
  ModalFooter,
} from '@/components/ui/modal';
import {
  findPatientFormProblem,
  PatientFormFields,
  PatientFormValues,
} from './PatientFormFields';

interface EditPatientModalProps {
  patient: Patient | null;
  isOpen: boolean;
  onClose: () => void;
  onSave: (updatedPatient: Patient) => Promise<unknown> | unknown;
}

export const EditPatientModal: React.FC<EditPatientModalProps> = ({
  patient,
  isOpen,
  onClose,
  onSave,
}) => {
  const [isSubmitting, setIsSubmitting] = useState(false);
  if (!patient) return null;

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Edit Patient Details"
      subtitle={
        <>
          Record <span className="font-mono font-bold">{patient.mrn}</span>
        </>
      }
      icon={UserRoundPen}
      isBusy={isSubmitting}
    >
      {/* Unmounts with the popup, so each opening starts from the saved record. */}
      <EditPatientForm
        key={patient.id}
        patient={patient}
        onClose={onClose}
        onSave={onSave}
        isSubmitting={isSubmitting}
        setIsSubmitting={setIsSubmitting}
      />
    </Modal>
  );
};

interface EditPatientFormProps {
  patient: Patient;
  onClose: () => void;
  onSave: (updatedPatient: Patient) => Promise<unknown> | unknown;
  isSubmitting: boolean;
  setIsSubmitting: (isSubmitting: boolean) => void;
}

const EditPatientForm: React.FC<EditPatientFormProps> = ({
  patient,
  onClose,
  onSave,
  isSubmitting,
  setIsSubmitting,
}) => {
  const [values, setValues] = useState<PatientFormValues>({
    fullName: patient.fullName,
    relationType: patient.relationType,
    relativeName: patient.relativeName,
    age: String(patient.age),
    gender: patient.gender,
    phone: patient.phone,
    locality: patient.locality,
  });
  const [saveError, setSaveError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;
    const problem = findPatientFormProblem(values);
    if (problem) {
      setSaveError(problem);
      return;
    }

    setIsSubmitting(true);
    setSaveError(null);
    try {
      await onSave({
        ...patient,
        fullName: values.fullName.trim(),
        relationType: values.relationType,
        relativeName: values.relativeName.trim(),
        age: Number(values.age),
        gender: values.gender,
        phone: values.phone.trim(),
        locality: values.locality.trim(),
      });
      onClose();
    } catch (err) {
      setSaveError(err instanceof Error ? err.message : 'Failed to save patient updates.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="flex min-h-0 flex-1 flex-col">
      <ModalBody>
        <PatientFormFields
          idPrefix="edit"
          values={values}
          onChange={(updates) => setValues((prev) => ({ ...prev, ...updates }))}
        />
        {saveError && <ModalError>{saveError}</ModalError>}
      </ModalBody>
      <ModalFooter>
        <ModalButton disabled={isSubmitting} onClick={onClose}>
          Cancel
        </ModalButton>
        <ModalButton type="submit" variant="primary" disabled={isSubmitting}>
          {isSubmitting ? 'Saving...' : 'Save Changes'}
        </ModalButton>
      </ModalFooter>
    </form>
  );
};
