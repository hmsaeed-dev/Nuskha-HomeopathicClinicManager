'use client';

import React, { useEffect, useMemo, useRef } from 'react';
import { searchRemedies } from '@/utils/remedySearch';
import { Medicine } from '@/types/medicines';
import { MedicineProfileCard } from './MedicineProfileCard';
import { ReferenceEmpty, referenceRowClass } from './ReferenceMessage';

const MAX_RESULTS = 60;

interface MedicineBrowserProps {
  medicines: Medicine[];
  query: string;
  letter: string;
  onLetterChange: (letter: string) => void;
  selectedCode: string | null;
  onSelect: (code: string) => void;
  onBackToSymptom?: () => void;
}

/** A to Z of every medicine, with the chosen one's page from Boericke. */
export const MedicineBrowser: React.FC<MedicineBrowserProps> = ({
  medicines,
  query,
  letter,
  onLetterChange,
  selectedCode,
  onSelect,
  onBackToSymptom,
}) => {
  const listRef = useRef<HTMLUListElement>(null);
  const isSearching = query.trim() !== '';

  const letters = useMemo(
    () => [...new Set(medicines.map((medicine) => medicine.name[0]))].sort(),
    [medicines]
  );

  // The same matching as the prescription box, so short forms work here too.
  const rows = useMemo(() => {
    if (!isSearching) {
      return medicines
        .filter((medicine) => medicine.name[0] === letter)
        .map((medicine) => ({ medicine, matched: undefined as string | undefined }));
    }
    const byCode = new Map(medicines.map((medicine) => [medicine.code, medicine]));
    const searchable = medicines.map((medicine) => ({
      ...medicine,
      aliases: medicine.commonName ? [...medicine.aliases, medicine.commonName] : medicine.aliases,
      timesPrescribed: 0,
    }));
    return searchRemedies(searchable, query, MAX_RESULTS).map(({ remedy, matchedAlias }) => ({
      medicine: byCode.get(remedy.code)!,
      matched: matchedAlias,
    }));
  }, [medicines, isSearching, query, letter]);

  // While searching, the page follows the best match until one is chosen.
  const selected =
    (isSearching && !rows.some((row) => row.medicine.code === selectedCode)
      ? rows[0]?.medicine
      : medicines.find((medicine) => medicine.code === selectedCode)) ?? null;

  // Keep the open medicine in view, for example when arriving from a symptom.
  const selectedRowCode = selected?.code;
  useEffect(() => {
    listRef.current
      ?.querySelector('[aria-current="true"]')
      ?.scrollIntoView({ block: 'nearest' });
  }, [selectedRowCode, letter]);

  return (
    <div className="grid grid-cols-1 lg:grid-cols-[320px_minmax(0,1fr)] gap-5 lg:gap-6 items-start">
      <aside className="rounded-2xl bg-white shadow-xs p-4 flex flex-col gap-3 lg:sticky lg:top-22">
        {isSearching ? (
          <h2 className="font-display text-base font-bold px-1" aria-live="polite">
            {rows.length === MAX_RESULTS ? `First ${MAX_RESULTS} matches` : `${rows.length} found`}
          </h2>
        ) : (
          <div role="group" aria-label="First letter" className="grid grid-cols-9 gap-0.5">
            {letters.map((option) => (
              <button
                key={option}
                type="button"
                aria-pressed={option === letter}
                onClick={() => onLetterChange(option)}
                className={`h-8 rounded-lg text-xs font-bold transition-colors cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary ${
                  option === letter
                    ? 'bg-brand-primary-container text-brand-primary-dark'
                    : 'text-brand-primary hover:bg-brand-surface'
                }`}
              >
                {option}
              </button>
            ))}
          </div>
        )}

        {rows.length === 0 ? (
          <ReferenceEmpty>
            No medicine matches “{query.trim()}”. Try fewer letters or another spelling.
          </ReferenceEmpty>
        ) : (
          <ul ref={listRef} className="max-h-72 lg:max-h-[calc(100vh-20rem)] overflow-y-auto">
            {rows.map(({ medicine, matched }) => {
              const isSelected = medicine.code === selected?.code;
              return (
                <li key={medicine.code}>
                  <button
                    type="button"
                    aria-current={isSelected}
                    onClick={() => onSelect(medicine.code)}
                    className={referenceRowClass(isSelected)}
                  >
                    <span className="min-w-0">
                      <span className="block truncate text-sm font-semibold">{medicine.name}</span>
                      {matched && <span className="block truncate text-xs opacity-80">{matched}</span>}
                    </span>
                    <span className="shrink-0 font-mono text-xs opacity-80">
                      {medicine.abbreviation}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </aside>

      {selected ? (
        <MedicineProfileCard
          key={selected.code}
          medicine={selected}
          isBookLoaded={medicines.some((medicine) => medicine.commonName !== null)}
          onBackToSymptom={isSearching ? undefined : onBackToSymptom}
        />
      ) : (
        <div className="rounded-2xl bg-white shadow-xs py-16">
          <ReferenceEmpty>Choose a medicine to read about it.</ReferenceEmpty>
        </div>
      )}
    </div>
  );
};
