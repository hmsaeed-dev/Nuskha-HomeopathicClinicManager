'use client';

import React, { useEffect, useMemo, useRef } from 'react';
import { Clock } from 'lucide-react';
import { MedicineSearch } from '@/hooks/useMedicineSearch';
import { Medicine } from '@/types/medicines';
import { toSearchTerms } from '@/utils/bookSearch';
import { moveThroughList } from '@/utils/listKeys';
import { MarkedText } from './BookText';
import { MedicineProfileCard } from './MedicineProfileCard';
import { MedicineStart } from './MedicineStart';
import { ReferenceEmpty, ReferenceLoading, referenceRowClass } from './ReferenceMessage';

const PRESCRIBED_SHOWN = 12;

/** Chosen in place of a letter, to list the medicines read last. */
export const RECENT = 'recent';

const letterClass = (isSelected: boolean) =>
  `h-8 rounded-lg text-xs font-bold transition-colors cursor-pointer disabled:cursor-default disabled:opacity-40 focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary ${
    isSelected
      ? 'bg-brand-primary-container text-brand-primary-dark'
      : 'text-brand-primary enabled:hover:bg-brand-surface'
  }`;

interface MedicineBrowserProps {
  medicines: Medicine[];
  timesPrescribed: ReadonlyMap<string, number>;
  recent: Medicine[];
  query: string;
  search: MedicineSearch;
  /** A first letter, or `RECENT`. */
  letter: string;
  onLetterChange: (letter: string) => void;
  /** The medicine whose page is open. */
  shown: Medicine | null;
  startAt: string | null;
  onSelect: (code: string, startAt?: string) => void;
  /** Runs the same search in Kent. */
  onSearchSymptoms: () => void;
}

/** A to Z of every medicine, with the chosen one's page from Boericke. */
export const MedicineBrowser: React.FC<MedicineBrowserProps> = ({
  medicines,
  timesPrescribed,
  recent,
  query,
  search,
  letter,
  onLetterChange,
  shown,
  startAt,
  onSelect,
  onSearchSymptoms,
}) => {
  const listRef = useRef<HTMLDivElement>(null);
  const typed = query.trim();
  const { names, texts, isSearchingText } = search;
  const terms = useMemo(() => toSearchTerms(typed), [typed]);

  const letters = useMemo(
    () => [...new Set(medicines.map((medicine) => medicine.name[0]))].sort(),
    [medicines]
  );
  const prescribed = useMemo(
    () =>
      medicines
        .map((medicine) => ({ medicine, times: timesPrescribed.get(medicine.code) ?? 0 }))
        .filter(({ times }) => times > 0)
        .sort((a, b) => b.times - a.times || a.medicine.name.localeCompare(b.medicine.name))
        .slice(0, PRESCRIBED_SHOWN),
    [medicines, timesPrescribed]
  );

  const listed = typed
    ? [...names, ...texts].map(({ medicine }) => medicine)
    : medicines;
  const position = shown ? listed.findIndex(({ code }) => code === shown.code) : -1;
  const isFoundByText = texts.some(({ code }) => code === shown?.code);

  // Keep the open medicine in view, for example when arriving by a link.
  const shownCode = shown?.code;
  useEffect(() => {
    listRef.current
      ?.querySelector('[aria-current="true"]')
      ?.scrollIntoView({ block: 'nearest' });
  }, [shownCode, letter]);

  const row = (medicine: Medicine, below: React.ReactNode, section?: string) => {
    const isSelected = medicine.code === shown?.code;
    return (
      <li key={medicine.code}>
        <button
          type="button"
          data-row
          aria-current={isSelected}
          onClick={() => onSelect(medicine.code, section)}
          className={referenceRowClass(isSelected)}
        >
          <span className="min-w-0">
            <span className="block truncate text-sm font-semibold">{medicine.name}</span>
            {below}
          </span>
          <span className="shrink-0 self-start mt-0.5 font-mono text-xs opacity-80">
            {medicine.abbreviation}
          </span>
        </button>
      </li>
    );
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-[320px_minmax(0,1fr)] gap-5 lg:gap-6 items-start">
      <aside
        aria-label="Medicines"
        className="rounded-2xl bg-white shadow-xs p-4 flex flex-col gap-3 lg:sticky lg:top-22"
      >
        {!typed && (
          <div role="group" aria-label="List by" className="grid grid-cols-9 gap-0.5">
            {letters.map((option) => (
              <button
                key={option}
                type="button"
                aria-pressed={option === letter}
                onClick={() => onLetterChange(option)}
                className={letterClass(option === letter)}
              >
                {option}
              </button>
            ))}
            <button
              type="button"
              aria-pressed={letter === RECENT}
              aria-label="Read just now"
              title="Read just now"
              disabled={recent.length === 0}
              onClick={() => onLetterChange(RECENT)}
              className={`${letterClass(letter === RECENT)} grid place-items-center`}
            >
              <Clock className="w-4 h-4" />
            </button>
          </div>
        )}

        <div
          ref={listRef}
          data-list
          onKeyDown={moveThroughList}
          className="max-h-72 lg:max-h-[calc(100vh-20rem)] overflow-y-auto"
        >
          {!typed && (
            <ul>
              {(letter === RECENT
                ? recent
                : medicines.filter((medicine) => medicine.name[0] === letter)
              ).map((medicine) => row(medicine, null))}
            </ul>
          )}

          {names.length > 0 && (
            <>
              <ListTitle>
                {search.hasMoreNames ? `First ${names.length} names` : 'By name'}
              </ListTitle>
              <ul>
                {names.map(({ medicine, matched }) =>
                  row(
                    medicine,
                    matched && <span className="block truncate text-xs opacity-80">{matched}</span>
                  )
                )}
              </ul>
            </>
          )}

          {texts.length > 0 && (
            <>
              <ListTitle>In Boericke’s text</ListTitle>
              <ul>
                {texts.map(({ medicine, section, excerpt }) =>
                  row(
                    medicine,
                    <span className="block text-xs leading-snug opacity-90 line-clamp-3">
                      {section !== 'Introduction' && (
                        <span className="font-semibold">{section}: </span>
                      )}
                      <MarkedText text={excerpt} terms={terms} />
                    </span>,
                    section
                  )
                )}
              </ul>
            </>
          )}

          {typed && isSearchingText && names.length === 0 && texts.length === 0 && (
            <ReferenceLoading rows={4} />
          )}
          {typed && !isSearchingText && names.length === 0 && texts.length === 0 && (
            <ReferenceEmpty>
              Nothing in Boericke matches “{typed}”. Try fewer letters or another spelling.
            </ReferenceEmpty>
          )}
        </div>

        {typed && (
          <button
            type="button"
            onClick={onSearchSymptoms}
            className="text-left px-3 py-2 rounded-xl text-sm font-semibold text-brand-primary hover:bg-brand-surface transition-colors cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary"
          >
            Look for “{typed}” in Symptoms
          </button>
        )}
      </aside>

      {shown ? (
        <MedicineProfileCard
          key={shown.code}
          medicine={shown}
          isBookLoaded={medicines.some((medicine) => medicine.commonName !== null)}
          timesPrescribed={timesPrescribed.get(shown.code) ?? 0}
          previous={listed[position - 1]}
          next={position === -1 ? undefined : listed[position + 1]}
          onStep={onSelect}
          terms={isFoundByText ? terms : []}
          startAt={startAt}
        />
      ) : (
        <MedicineStart recent={recent} prescribed={prescribed} onSelect={onSelect} />
      )}
    </div>
  );
};

const ListTitle: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <h2 className="sticky top-0 z-10 bg-white px-3 pt-1 pb-1.5 text-xs font-bold text-content-secondary">
    {children}
  </h2>
);
