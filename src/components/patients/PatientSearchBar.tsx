'use client';

import React, { useId, useMemo, useState } from 'react';
import { Search, UserRoundPlus } from 'lucide-react';
import { Patient } from '@/types';

const MAX_RESULTS = 8;

interface PatientSearchBarProps {
  patients: Patient[];
  query: string;
  onQueryChange: (query: string) => void;
  onSelectPatient: (patient: Patient) => void;
  /** Opens registration, which picks up whatever has been typed here. */
  onRegisterNew: () => void;
  inputRef: React.RefObject<HTMLInputElement | null>;
}

/** Matches on any identifying detail; names that start with the query come first. */
function findPatients(patients: Patient[], query: string): Patient[] {
  const q = query.toLowerCase().trim();
  if (!q) return [];
  const startsWithQuery = (patient: Patient) => patient.fullName.toLowerCase().startsWith(q);
  return patients
    .filter((patient) =>
      [patient.fullName, patient.relativeName, patient.phone, patient.mrn, patient.locality].some(
        (value) => value.toLowerCase().includes(q)
      )
    )
    .sort((a, b) => Number(startsWithQuery(b)) - Number(startsWithQuery(a)));
}

/**
 * The single way into a consultation: find an existing patient or register a
 * new one. Nothing is listed until the doctor types.
 */
export const PatientSearchBar: React.FC<PatientSearchBarProps> = ({
  patients,
  query,
  onQueryChange,
  onSelectPatient,
  onRegisterNew,
  inputRef,
}) => {
  const listId = useId();
  const [isOpen, setIsOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);

  const typed = query.trim();
  const matches = useMemo(() => findPatients(patients, query), [patients, query]);
  const results = matches.slice(0, MAX_RESULTS);
  const showResults = isOpen && typed.length > 0;
  // The last option is always "register", so an unmatched name selects it.
  const registerIndex = results.length;
  const optionId = (index: number) => `${listId}-option-${index}`;

  const choose = (index: number) => {
    setIsOpen(false);
    if (index === registerIndex) onRegisterNew();
    else onSelectPatient(results[index]);
  };

  const handleKeyDown = (event: React.KeyboardEvent) => {
    if (event.key === 'Escape') {
      setIsOpen(false);
      return;
    }
    if (!typed) return;
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      if (!isOpen) {
        setIsOpen(true);
        return;
      }
      const step = event.key === 'ArrowDown' ? 1 : -1;
      const count = registerIndex + 1;
      setActiveIndex((prev) => (prev + step + count) % count);
    } else if (event.key === 'Enter' && !event.ctrlKey && !event.metaKey && showResults) {
      event.preventDefault();
      choose(Math.min(activeIndex, registerIndex));
    }
  };

  const optionClass = (index: number) =>
    `px-4 py-2.5 rounded-xl flex items-center gap-3 cursor-pointer ${
      index === activeIndex ? 'bg-brand-primary-container' : ''
    }`;

  return (
    <div className="flex items-center gap-3" data-opd-column="patients">
      <div
        className="relative flex-1 min-w-0"
        onBlur={(event) => {
          if (!event.currentTarget.contains(event.relatedTarget)) setIsOpen(false);
        }}
      >
        <Search className="w-5 h-5 text-brand-primary absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none" />
        <input
          id="patient-search"
          ref={inputRef}
          type="search"
          role="combobox"
          aria-label="Find or register a patient"
          aria-expanded={showResults}
          aria-controls={listId}
          aria-autocomplete="list"
          aria-activedescendant={showResults ? optionId(activeIndex) : undefined}
          autoComplete="off"
          data-opd-focusable
          value={query}
          onFocus={() => setIsOpen(true)}
          onChange={(event) => {
            onQueryChange(event.target.value);
            setActiveIndex(0);
            setIsOpen(true);
          }}
          onKeyDown={handleKeyDown}
          placeholder="Search patient by name, phone or area"
          className="w-full h-12 pl-12 pr-4 rounded-2xl bg-white border border-border-subtle text-base font-medium text-content-primary placeholder:text-content-secondary placeholder:font-normal focus:outline-none focus:ring-2 focus:ring-brand-primary shadow-2xs"
        />

        {showResults && (
          <div className="absolute z-20 inset-x-0 top-full mt-2 p-1.5 bg-white rounded-2xl border border-border-subtle shadow-xl">
            {results.length === 0 && (
              <p className="px-4 py-2.5 text-sm text-content-secondary">
                No patient matches “{typed}”.
              </p>
            )}
            <ul id={listId} role="listbox" aria-label="Matching patients" className="max-h-[60vh] overflow-y-auto">
              {results.map((patient, index) => (
                <li
                  key={patient.id}
                  id={optionId(index)}
                  role="option"
                  aria-selected={index === activeIndex}
                  onMouseEnter={() => setActiveIndex(index)}
                  onMouseDown={(event) => event.preventDefault()}
                  onClick={() => choose(index)}
                  className={optionClass(index)}
                >
                  <div className="flex-1 min-w-0">
                    <p className="truncate text-base font-bold text-content-primary">
                      {patient.fullName}
                      <span className="ml-2 text-sm font-medium text-content-secondary">
                        {patient.relationType} {patient.relativeName}
                      </span>
                    </p>
                    <p className="truncate text-xs text-content-secondary">
                      {[`${patient.age} Y`, patient.locality, patient.phone, patient.mrn]
                        .filter(Boolean)
                        .join(' · ')}
                    </p>
                  </div>
                  <span className="hidden sm:block shrink-0 text-xs text-content-secondary">
                    {patient.lastVisitClinicDate
                      ? `Last visit ${patient.lastVisitDate}`
                      : 'No visits yet'}
                  </span>
                </li>
              ))}
              <li
                id={optionId(registerIndex)}
                role="option"
                aria-selected={activeIndex === registerIndex}
                onMouseEnter={() => setActiveIndex(registerIndex)}
                onMouseDown={(event) => event.preventDefault()}
                onClick={() => choose(registerIndex)}
                className={optionClass(registerIndex)}
              >
                <UserRoundPlus className="w-5 h-5 shrink-0 text-brand-primary" />
                <span className="min-w-0 truncate text-sm font-bold text-brand-primary">
                  Register “{typed}” as a new patient
                </span>
              </li>
            </ul>
            {matches.length > MAX_RESULTS && (
              <p className="px-4 py-2 text-xs text-content-secondary">
                {matches.length - MAX_RESULTS} more. Keep typing to narrow down.
              </p>
            )}
          </div>
        )}
      </div>

      <button
        type="button"
        onClick={onRegisterNew}
        data-opd-focusable
        title="Register a new patient (F2)"
        className="h-12 px-4 sm:px-5 shrink-0 inline-flex items-center gap-2 rounded-2xl bg-brand-primary text-white text-sm font-semibold shadow-sm active:scale-[0.98] transition-all cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-brand-primary"
      >
        <UserRoundPlus className="w-5 h-5" />
        <span className="hidden sm:inline">New Patient</span>
      </button>
    </div>
  );
};
