import React from 'react';
import {
  Baby,
  CalendarDays,
  MapPin,
  PersonStanding,
  Phone,
  UserRound,
  UserRoundSearch,
  UsersRound,
  Venus,
} from 'lucide-react';
import { Gender, RelationType } from '@/types';
import { LOCALITY_PRESETS } from '@/constants/clinical';
import { ModalChoice, ModalField, modalInputClass } from '@/components/ui/modal';

export interface PatientFormValues {
  fullName: string;
  relationType: RelationType;
  relativeName: string;
  /** Kept as text so an empty field is not mistaken for age 0. */
  age: string;
  gender: Gender;
  phone: string;
  locality: string;
}

export const EMPTY_PATIENT_FORM: PatientFormValues = {
  fullName: '',
  relationType: 's/o',
  relativeName: '',
  age: '',
  gender: 'Male',
  phone: '',
  locality: LOCALITY_PRESETS[0] ?? '',
};

/** Returns the first missing detail, or null when the form can be saved. */
export function findPatientFormProblem(values: PatientFormValues): string | null {
  if (!values.fullName.trim()) return 'Please enter the patient name.';
  if (!values.age.trim()) return 'Please enter the age.';
  if (!values.relativeName.trim()) return 'Please enter the guardian name.';
  if (!values.locality.trim()) return 'Please enter the area or locality.';
  return null;
}

const RELATION_OPTIONS = [
  { value: 's/o', label: 'S/o', icon: UserRound },
  { value: 'd/o', label: 'D/o', icon: PersonStanding },
  { value: 'w/o', label: 'W/o', icon: UsersRound },
] as const;

const GENDER_OPTIONS = [
  { value: 'Male', label: 'Male', icon: UserRound },
  { value: 'Female', label: 'Female', icon: Venus },
  { value: 'Child', label: 'Child', icon: Baby },
] as const;

interface PatientFormFieldsProps {
  idPrefix: string;
  values: PatientFormValues;
  onChange: (updates: Partial<PatientFormValues>) => void;
  /** Focus the guardian field first when the name is already filled in. */
  focusField?: 'fullName' | 'relativeName';
  /** Optional content placed beside the locality field. */
  children?: React.ReactNode;
}

/** The patient details shared by registration and editing. */
export const PatientFormFields: React.FC<PatientFormFieldsProps> = ({
  idPrefix,
  values,
  onChange,
  focusField = 'fullName',
  children,
}) => (
  <>
    <ModalField label="Patient Name" htmlFor={`${idPrefix}-full-name`} icon={UserRoundSearch} required>
      <input
        id={`${idPrefix}-full-name`}
        data-autofocus={focusField === 'fullName' ? '' : undefined}
        type="text"
        required
        maxLength={150}
        value={values.fullName}
        onChange={(e) => onChange({ fullName: e.target.value })}
        placeholder="Enter patient's full name..."
        className={modalInputClass}
      />
    </ModalField>

    <div className="grid grid-cols-1 md:grid-cols-[1fr_1fr_0.7fr] gap-6">
      <ModalChoice
        label="Relation"
        value={values.relationType}
        options={RELATION_OPTIONS}
        onChange={(relationType) => onChange({ relationType })}
      />
      <ModalChoice
        label="Gender"
        value={values.gender}
        options={GENDER_OPTIONS}
        onChange={(gender) => onChange({ gender })}
      />
      <ModalField label="Age (Years)" htmlFor={`${idPrefix}-age`} icon={CalendarDays} required>
        <input
          id={`${idPrefix}-age`}
          type="number"
          required
          min="0"
          max="150"
          value={values.age}
          onChange={(e) => onChange({ age: e.target.value })}
          className={modalInputClass}
        />
      </ModalField>
    </div>

    <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
      <ModalField
        label="Father / Guardian Name"
        htmlFor={`${idPrefix}-relative-name`}
        icon={UserRound}
        required
      >
        <input
          id={`${idPrefix}-relative-name`}
          data-autofocus={focusField === 'relativeName' ? '' : undefined}
          type="text"
          required
          maxLength={150}
          value={values.relativeName}
          onChange={(e) => onChange({ relativeName: e.target.value })}
          placeholder="Enter guardian's name..."
          className={modalInputClass}
        />
      </ModalField>
      <ModalField label="Mobile Number" htmlFor={`${idPrefix}-phone`} icon={Phone}>
        <input
          id={`${idPrefix}-phone`}
          type="tel"
          maxLength={30}
          value={values.phone}
          onChange={(e) => onChange({ phone: e.target.value })}
          placeholder="0300-1234567"
          className={modalInputClass}
        />
      </ModalField>
      <ModalField label="Area / Locality" htmlFor={`${idPrefix}-locality`} icon={MapPin} required>
        <input
          id={`${idPrefix}-locality`}
          type="text"
          required
          maxLength={120}
          list={`${idPrefix}-localities`}
          value={values.locality}
          onChange={(e) => onChange({ locality: e.target.value })}
          placeholder="e.g. Taxila Cantt"
          className={modalInputClass}
        />
        <datalist id={`${idPrefix}-localities`}>
          {LOCALITY_PRESETS.map((locality) => (
            <option key={locality} value={locality} />
          ))}
        </datalist>
      </ModalField>
      {children}
    </div>
  </>
);
