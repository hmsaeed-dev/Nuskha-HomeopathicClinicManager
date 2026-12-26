'use client';

import React, { useState } from 'react';
import {
  ArrowRight,
  Baby,
  CalendarDays,
  ChevronDown,
  PencilLine,
  Phone,
  MapPin,
  PersonStanding,
  Venus,
  UserRound,
  UserRoundSearch,
  UsersRound,
  X,
} from 'lucide-react';
import { Gender, Patient, RelationType } from '@/types';
import { LOCALITY_PRESETS } from '@/constants/clinical';
import { LocalityOptions } from './PatientFormOptions';
import { useSettingsContext } from '@/context/SettingsContext';
import { playUiCue } from '@/utils/sound';
import { formatLastVisitLabel, getClinicDateString } from '@/lib/clinicDate';
import { usePresence } from '@/hooks/usePresence';
import { useBodyScrollLock } from '@/hooks/useBodyScrollLock';

const DEFAULT_LOCALITY = LOCALITY_PRESETS[0] || 'Taxila Cantt';

interface NewPatientDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  onRegisterPatient: (
    newPatient: Omit<Patient, 'id' | 'pastVisits'> & { initialFee: number }
  ) => Promise<Patient> | Patient;
  nextDailyToken: number;
}

export const NewPatientDrawer: React.FC<NewPatientDrawerProps> = ({
  isOpen,
  onClose,
  onRegisterPatient,
  nextDailyToken,
}) => {
  const { clinicConfig, audioChimeEnabled } = useSettingsContext();
  const [fullName, setFullName] = useState('');
  const [relationType, setRelationType] = useState<RelationType>('s/o');
  const [relativeName, setRelativeName] = useState('');
  const [age, setAge] = useState('');
  const [gender, setGender] = useState<Gender>('Male');
  const [phone, setPhone] = useState('');
  const [locality, setLocality] = useState<string>(DEFAULT_LOCALITY);
  const [feeOverride, setFeeOverride] = useState<number | null>(null);
  const fee = feeOverride ?? clinicConfig.defaultConsultationFee;
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const { isMounted, isVisible } = usePresence(isOpen);
  useBodyScrollLock(isOpen);

  if (!isMounted) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;
    if (!fullName.trim() || !relativeName.trim()) {
      setSubmitError('Please fill in Patient Name and Relative Name.');
      return;
    }
    if (!age.trim() || !locality.trim()) {
      setSubmitError('Please fill in Age and Locality.');
      return;
    }

    setIsSubmitting(true);
    setSubmitError(null);
    const registrationDate = getClinicDateString();
    try {
      await onRegisterPatient({
        mrn: '',
        fullName: fullName.trim(),
        relationType,
        relativeName: relativeName.trim(),
        age: Number(age),
        gender,
        phone,
        locality,
        totalVisits: 0,
        lastVisitClinicDate: registrationDate,
        lastVisitDate: formatLastVisitLabel(registrationDate),
        initialFee: fee,
      });

      // Nothing may carry over to the next patient.
      setFullName('');
      setRelationType('s/o');
      setRelativeName('');
      setAge('');
      setGender('Male');
      setPhone('');
      setLocality(DEFAULT_LOCALITY);
      setFeeOverride(null);
      onClose();
      playUiCue('register', audioChimeEnabled);
    } catch (err) {
      setSubmitError(
        err instanceof Error ? err.message : 'Failed to register patient.'
      );
      playUiCue('error', audioChimeEnabled);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className={`modal-backdrop fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-xs p-4 sm:p-6 ${
        isVisible ? "opacity-100" : "opacity-0"
      }`}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="new-patient-title"
        className={`modal-surface w-full max-w-[904px] min-h-[674px] bg-[#fdfcfb] rounded-[20px] shadow-2xl border border-border-subtle flex flex-col max-h-[calc(100vh-32px)] overflow-hidden ${
          isVisible ? "opacity-100 scale-100" : "opacity-0 scale-95"
        }`}
      >
        {/* Modal Header */}
        <header className="px-7 sm:px-8 py-4 bg-transparent flex items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <div className="w-14 h-14 sm:w-[84px] sm:h-[84px] rounded-full bg-[#dcefe9] text-brand-primary-dark flex items-center justify-center shrink-0">
              <svg aria-hidden="true" viewBox="0 0 40 40" className="w-8 h-8 sm:w-11 sm:h-11 fill-current">
                <circle cx="17" cy="10" r="8" />
                <path d="M3.5 34c0-7.45 6.05-13.5 13.5-13.5 5.2 0 9.72 2.95 11.98 7.27A8.5 8.5 0 0 0 27 32v2H3.5Z" />
                <path d="M34 22v15M26.5 29.5h15" fill="none" stroke="currentColor" strokeLinecap="round" strokeWidth="4" />
              </svg>
            </div>
            <div className="flex flex-col">
              <h2 id="new-patient-title" className="font-display text-lg sm:text-[28px] font-bold text-content-primary leading-tight">
                New Patient Registration
              </h2>
              <span className="mt-1 text-xs sm:text-base text-content-primary/75 font-medium">
                Create record and start today&#39;s OPD consultation
              </span>
            </div>
          </div>

          <button
            onClick={onClose}
            type="button"
            className="p-2 rounded-lg text-brand-primary-dark hover:bg-brand-surface-subtle transition-colors cursor-pointer"
            title="Close (Esc)"
            aria-label="Close new patient registration"
          >
            <X className="w-6 h-6" strokeWidth={1.8} />
          </button>
        </header>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="relative flex-1 overflow-y-auto px-5 sm:px-8 pb-[19px] pt-1 flex flex-col gap-5 lg:pl-[34px] lg:pr-[29px]">
          <svg
            aria-hidden="true"
            viewBox="0 0 120 112"
            className="pointer-events-none absolute bottom-0 left-0 z-0 h-[104px] w-[112px]"
          >
            <path d="M0 112V12C35 26 52 59 44 112Z" fill="#dcefe9" />
            <path d="M0 112V58C23 61 39 80 43 112Z" fill="#d5ebe4" />
            <path d="M0 112C26 80 55 74 81 83C59 107 34 119 0 112Z" fill="#e1f1ec" />
          </svg>
          <div className="border-t border-border-subtle" />

          {/* Full Name */}
          <div className="flex flex-col gap-2">
            <label htmlFor="patient-full-name" className="text-base font-semibold leading-5 text-content-primary">
              <span className="border-l-[3px] border-brand-primary pl-2">
                Patient Name <span className="text-reaction-aggravated">*</span>
              </span>
            </label>
            <div className="relative">
              <UserRoundSearch className="w-5 h-5 text-brand-primary absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                id="patient-full-name"
                type="text"
                required
                autoFocus
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="Enter patient's full name..."
                className="w-full pl-12 pr-4 py-3.5 rounded-[20px] bg-[#f4f6f5] border-[1.5px] border-brand-primary shadow-2xs text-base text-content-primary placeholder:text-content-secondary focus:outline-none focus:ring-0 focus:border-brand-primary focus:bg-white transition-all"
              />
            </div>
          </div>

          {/* Demographics */}
          <div className="mt-[6px] grid grid-cols-1 lg:grid-cols-[1.05fr_1fr_0.72fr] gap-5">
            <fieldset className="flex min-w-0 flex-col gap-2">
              <legend className="text-base font-semibold leading-5 text-content-primary border-l-[3px] border-brand-primary pl-2 mb-2">
                Relation
              </legend>
              <div className="grid grid-cols-3 gap-1.5">
                {[
                  { value: 's/o' as RelationType, label: 'S/o', icon: UserRound },
                  { value: 'd/o' as RelationType, label: 'D/o', icon: PersonStanding },
                  { value: 'w/o' as RelationType, label: 'W/o', icon: UsersRound },
                ].map((option) => {
                  const Icon = option.icon;
                  const isSelected = relationType === option.value;
                  return (
                    <button
                      key={option.value}
                      type="button"
                      aria-pressed={isSelected}
                      onClick={() => setRelationType(option.value)}
                      className={`h-[66px] rounded-[22px] border flex flex-col items-center justify-center gap-1 text-sm font-medium transition-colors cursor-pointer ${
                        isSelected
                          ? 'bg-brand-primary text-white shadow-sm'
                          : 'bg-[#f0f3f2] text-content-primary border-[#d7dfdc] hover:bg-[#e9efed]'
                      }`}
                    >
                      <Icon className="w-[22px] h-[22px]" strokeWidth={2.2} />
                      {option.label}
                    </button>
                  );
                })}
              </div>
            </fieldset>

            <fieldset className="flex min-w-0 flex-col gap-2 border-l border-border-subtle pl-6">
              <legend className="text-base font-semibold leading-5 text-content-primary border-l-[3px] border-brand-primary pl-2 mb-2">
                Gender
              </legend>
              <div className="grid grid-cols-3 gap-1.5">
                {[
                  { value: 'Male' as Gender, label: 'Male', icon: UserRound },
                  { value: 'Female' as Gender, label: 'Female', icon: Venus },
                  { value: 'Child' as Gender, label: 'Child', icon: Baby },
                ].map((option) => {
                  const Icon = option.icon;
                  const isSelected =
                    gender === option.value;
                  return (
                    <button
                      key={option.value}
                      type="button"
                      aria-pressed={isSelected}
                      onClick={() => setGender(option.value)}
                      className={`h-[66px] rounded-[22px] border flex flex-col items-center justify-center gap-1 text-sm font-medium transition-colors cursor-pointer ${
                        isSelected
                          ? 'bg-brand-primary text-white shadow-sm'
                          : 'bg-[#f0f3f2] text-content-primary border-[#d7dfdc] hover:bg-[#e9efed]'
                      }`}
                    >
                      <Icon className="w-[22px] h-[22px]" strokeWidth={2.2} />
                      {option.label}
                    </button>
                  );
                })}
              </div>
            </fieldset>

            <div className="flex min-w-0 flex-col gap-2 border-l border-border-subtle pl-6">
              <label htmlFor="patient-age" className="text-base font-semibold leading-5 text-content-primary border-l-[3px] border-brand-primary pl-2">
                Age
              </label>
              <div className="h-[56px] px-4 rounded-full bg-[#f0f2f1] border border-[#d7dfdc] flex items-center gap-2">
                <CalendarDays className="w-5 h-5 text-brand-primary shrink-0" />
                <input
                  id="patient-age"
                  type="number"
                  required
                  min="0"
                  max="120"
                  placeholder="--"
                  value={age}
                  onChange={(e) => setAge(e.target.value)}
                  className="w-10 min-w-0 bg-transparent text-center text-lg font-bold text-content-primary focus:outline-none"
                />
                <span className="text-sm text-content-secondary font-medium">Years</span>
                <ChevronDown className="w-4 h-4 text-content-primary ml-auto" />
              </div>
            </div>
          </div>

          {/* Relative and contact */}
          <div className="mt-[9px] grid grid-cols-1 sm:grid-cols-2 gap-8 lg:grid-cols-[1.03fr_1fr] lg:gap-[46px]">
            <div className="relative flex flex-col gap-2 lg:after:absolute lg:after:top-[12px] lg:after:right-[-24px] lg:after:h-[68px] lg:after:border-r lg:after:border-border-subtle">
              <label htmlFor="patient-relative-name" className="text-base font-semibold leading-5 text-content-primary border-l-[3px] border-brand-primary pl-2">
                Father / Guardian Name <span className="text-reaction-aggravated">*</span>
              </label>
              <div className="relative">
                <UserRound className="w-5 h-5 text-brand-primary absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  id="patient-relative-name"
                  type="text"
                  required
                  value={relativeName}
                  onChange={(e) => setRelativeName(e.target.value)}
                  placeholder="Enter guardian's name..."
                  className="w-full pl-12 pr-4 py-3 rounded-[20px] bg-[#f0f3f2] border border-[#d7dfdc] text-base text-content-primary placeholder:text-content-secondary focus:outline-none focus:ring-2 focus:ring-brand-primary focus:bg-white transition-all"
                />
              </div>
            </div>

            <div className="flex flex-col gap-2">
              <label htmlFor="patient-phone" className="text-base font-semibold leading-5 text-content-primary border-l-[3px] border-brand-primary pl-2">
                Mobile Number
              </label>
              <div className="relative">
                <Phone className="w-5 h-5 text-brand-primary absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  id="patient-phone"
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="0300-1234567"
                  className="w-full pl-12 pr-4 py-3 rounded-[20px] bg-[#f0f3f2] border border-[#d7dfdc] text-base text-content-primary placeholder:text-content-secondary focus:outline-none focus:ring-2 focus:ring-brand-primary focus:bg-white transition-all"
                />
              </div>
            </div>
          </div>

          {/* Area and session details */}
          <div className="mt-[6px] grid grid-cols-1 sm:grid-cols-2 gap-8 items-start lg:grid-cols-[1.03fr_1fr] lg:gap-[46px]">
            <div className="relative flex flex-col gap-1 lg:after:absolute lg:after:top-[8px] lg:after:right-[-24px] lg:after:h-[68px] lg:after:border-r lg:after:border-border-subtle">
              <label htmlFor="patient-locality" className="text-base font-semibold leading-5 text-content-primary border-l-[3px] border-brand-primary pl-2">
                Area / Locality
              </label>
              <div className="relative">
                <MapPin className="w-5 h-5 text-brand-primary absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  id="patient-locality"
                  type="text"
                  list="localities-list"
                  value={locality}
                  onChange={(e) => setLocality(e.target.value)}
                  placeholder="e.g. Taxila Cantt"
                  className="w-full pl-12 pr-11 py-3 rounded-[20px] bg-[#f0f3f2] border border-[#d7dfdc] text-base text-content-primary placeholder:text-content-secondary focus:outline-none focus:ring-2 focus:ring-brand-primary focus:bg-white transition-all"
                />
                <ChevronDown className="w-4 h-4 text-content-primary absolute right-4 top-1/2 -translate-y-1/2 pointer-events-none" />
                <LocalityOptions listId="localities-list" />
              </div>
            </div>

            <div className="min-h-[87px] rounded-[20px] bg-[#e7f2e3] px-4 py-3 grid grid-cols-2 gap-3">
              <div className="border-r border-border-subtle flex flex-col justify-center">
                <span className="text-sm font-semibold text-content-primary text-center">Today&#39;s Token</span>
                <span className="mt-1 font-mono text-3xl font-bold leading-none text-brand-primary-dark text-center">
                  #{String(nextDailyToken).padStart(2, '0')}
                </span>
              </div>
              <div className="flex flex-col justify-center">
                <label
                  htmlFor="opd-initial-fee"
                  className="text-sm font-semibold text-content-primary cursor-pointer text-center"
                >
                  Consultation Fee
                </label>
                <div className="mt-1 flex items-center gap-1">
                  <span className="text-base font-bold text-content-primary">{clinicConfig.currency}</span>
                  <input
                    id="opd-initial-fee"
                    type="number"
                    min="0"
                    value={fee}
                    onChange={(e) => setFeeOverride(Number(e.target.value))}
                    className="w-full min-w-0 bg-transparent text-xl font-bold text-content-primary focus:outline-none"
                  />
                  <PencilLine className="w-4 h-4 text-brand-primary-dark shrink-0" />
                </div>
              </div>
            </div>
          </div>

          {/* Modal Actions */}
          {submitError && (
            <div role="alert" className="px-3.5 py-2.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-semibold">
              {submitError}
            </div>
          )}
          <div className="pt-[22px] flex items-center justify-end gap-4 border-t border-border-subtle">
            <button
              type="button"
              disabled={isSubmitting}
              onClick={onClose}
              className="min-w-[128px] px-5 py-3.5 rounded-full border border-[#b8c2be] text-sm font-semibold text-content-primary hover:bg-brand-surface-subtle transition-colors cursor-pointer disabled:opacity-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="min-w-[253px] px-6 py-3.5 rounded-full bg-brand-primary text-white text-sm font-semibold shadow-sm hover:bg-brand-primary-hover active:scale-[0.98] transition-all cursor-pointer disabled:opacity-60 inline-flex items-center justify-center gap-2"
            >
              {isSubmitting ? 'Registering...' : 'Register & Open OPD'}
              {!isSubmitting && <ArrowRight className="w-4 h-4" />}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
