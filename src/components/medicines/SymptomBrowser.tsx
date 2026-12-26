'use client';

import React, { useEffect, useState } from 'react';
import { ArrowLeft, ChevronRight } from 'lucide-react';
import { useReference } from '@/hooks/useReference';
import { Symptom, SymptomDetail, SymptomMedicine } from '@/types/medicines';
import {
  ReferenceEmpty,
  ReferenceError,
  ReferenceLoading,
  referenceRowClass,
} from './ReferenceMessage';

const GRADES = [
  { grade: 3, label: 'Strongest', badge: 'bg-brand-primary-dark text-white' },
  { grade: 2, label: 'Medium', badge: 'bg-brand-primary-container text-brand-primary-dark' },
  { grade: 1, label: 'Mild', badge: 'bg-white border border-border-subtle text-content-primary' },
] as const;

const paneClass = 'rounded-2xl bg-white shadow-xs p-4 flex flex-col gap-2 min-w-0';
const paneTitleClass = 'font-display text-base font-bold px-1';
const scrollClass = 'max-h-80 lg:max-h-[calc(100vh-17rem)] overflow-y-auto';

const capitalize = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

export interface SymptomPlace {
  chapter: string;
  /** The symptom whose narrower symptoms are listed, or null for the chapter. */
  parentId: number | null;
  symptomId: number | null;
}

interface SymptomBrowserProps {
  query: string;
  place: SymptomPlace;
  onPlaceChange: (place: SymptomPlace) => void;
  onClearQuery: () => void;
  onOpenMedicine: (code: string) => void;
}

/** Kent's Repertory: body part, then symptom, then the medicines listed for it. */
export const SymptomBrowser: React.FC<SymptomBrowserProps> = ({
  query,
  place,
  onPlaceChange,
  onClearQuery,
  onOpenMedicine,
}) => {
  // Wait for a pause in typing before searching some 65,000 symptoms.
  const [settledQuery, setSettledQuery] = useState(query.trim());
  useEffect(() => {
    const timeout = setTimeout(() => setSettledQuery(query.trim()), 250);
    return () => clearTimeout(timeout);
  }, [query]);
  const isSearching = query.trim() !== '' && settledQuery !== '';

  const chapters = useReference<string[]>('/api/symptoms');
  const list = useReference<Symptom[]>(
    isSearching
      ? null
      : place.parentId !== null
        ? `/api/symptoms?parent=${place.parentId}`
        : `/api/symptoms?chapter=${encodeURIComponent(place.chapter)}`
  );
  const search = useReference<{ symptoms: Symptom[]; hasMore: boolean }>(
    isSearching ? `/api/symptoms?q=${encodeURIComponent(settledQuery)}` : null
  );
  const parent = useReference<SymptomDetail>(
    place.parentId !== null ? `/api/symptoms/${place.parentId}` : null
  );
  const detail = useReference<SymptomDetail>(
    place.symptomId !== null ? `/api/symptoms/${place.symptomId}` : null
  );

  const current = isSearching ? search : list;
  const symptoms = isSearching ? search.data?.symptoms : list.data;
  const parentSymptom = parent.data?.trail[parent.data.trail.length - 1];

  const openSymptom = (symptom: Symptom) => {
    if (isSearching) onClearQuery();
    onPlaceChange({
      chapter: symptom.chapter,
      // A symptom with narrower ones opens; otherwise its neighbours stay listed.
      parentId: symptom.hasChildren ? symptom.id : symptom.parentId,
      symptomId: symptom.id,
    });
  };

  const goUp = () =>
    onPlaceChange({
      chapter: place.chapter,
      parentId: parentSymptom?.parentId ?? null,
      symptomId: parentSymptom?.parentId ?? null,
    });

  if (chapters.error) {
    return (
      <div className={paneClass}>
        <ReferenceError message={chapters.error} onRetry={chapters.retry} />
      </div>
    );
  }
  if (chapters.data?.length === 0) {
    return (
      <div className={paneClass}>
        <ReferenceEmpty>
          Kent’s Repertory has not been loaded on this computer yet. The rest of Nuskha is not
          affected.
        </ReferenceEmpty>
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 lg:grid-cols-[200px_minmax(0,1.1fr)_minmax(0,1fr)] gap-5 lg:gap-6 items-start">
      <section aria-labelledby="chapters-title" className={paneClass}>
        <h2 id="chapters-title" className={paneTitleClass}>
          Body part
        </h2>
        {chapters.isLoading && <ReferenceLoading rows={8} />}
        <ul className={scrollClass}>
          {chapters.data?.map((chapter) => {
            const isSelected = !isSearching && chapter === place.chapter;
            return (
              <li key={chapter}>
                <button
                  type="button"
                  aria-current={isSelected}
                  onClick={() => {
                    onClearQuery();
                    onPlaceChange({ chapter, parentId: null, symptomId: null });
                  }}
                  className={`${referenceRowClass(isSelected)} text-sm font-semibold`}
                >
                  {chapter}
                </button>
              </li>
            );
          })}
        </ul>
      </section>

      <section aria-labelledby="symptoms-title" className={paneClass}>
        {!isSearching && place.parentId !== null ? (
          <div className="flex items-start gap-2">
            <button
              type="button"
              onClick={goUp}
              aria-label="Back to the wider symptoms"
              title="Back to the wider symptoms"
              className="p-1 rounded-lg text-brand-primary hover:bg-brand-surface transition-colors cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary"
            >
              <ArrowLeft className="w-5 h-5" />
            </button>
            <h2 id="symptoms-title" className="font-display text-base font-bold">
              {parentSymptom ? capitalize(parentSymptom.name) : place.chapter}
            </h2>
          </div>
        ) : (
          <h2 id="symptoms-title" className={paneTitleClass} aria-live="polite">
            {!isSearching
              ? place.chapter
              : search.data
                ? search.data.hasMore
                  ? `First ${search.data.symptoms.length} matches`
                  : `${search.data.symptoms.length} found`
                : 'Searching…'}
          </h2>
        )}

        {current.isLoading && <ReferenceLoading />}
        {current.error && <ReferenceError message={current.error} onRetry={current.retry} />}
        {isSearching && symptoms?.length === 0 && (
          <ReferenceEmpty>
            No symptom matches “{settledQuery}”. Try fewer or simpler words.
          </ReferenceEmpty>
        )}
        {symptoms && symptoms.length > 0 && (
          <ul key={isSearching ? settledQuery : `${place.chapter}-${place.parentId}`} className={scrollClass}>
            {symptoms.map((symptom) => {
              const isSelected = symptom.id === place.symptomId;
              return (
                <li key={symptom.id}>
                  <button
                    type="button"
                    aria-current={isSelected}
                    onClick={() => openSymptom(symptom)}
                    className={referenceRowClass(isSelected)}
                  >
                    <span className="min-w-0 text-sm font-semibold">
                      {capitalize(symptom.name)}
                      {isSearching && (
                        <span className="block text-xs font-normal opacity-80">
                          {symptom.path.split(' › ').slice(0, -1).join(' › ')}
                        </span>
                      )}
                    </span>
                    {symptom.hasChildren && (
                      <ChevronRight className="w-4 h-4 shrink-0 opacity-70" aria-label="Has narrower symptoms" />
                    )}
                  </button>
                </li>
              );
            })}
          </ul>
        )}
        {isSearching && search.data?.hasMore && (
          <p className="px-1 text-xs text-content-secondary">Add a word to narrow this down.</p>
        )}
        <p className="px-1 text-xs text-content-secondary">agg. = worse · amel. = better</p>
      </section>

      <section aria-labelledby="symptom-medicines-title" className={paneClass}>
        <h2 id="symptom-medicines-title" className={paneTitleClass}>
          Medicines
        </h2>
        {place.symptomId === null ? (
          <ReferenceEmpty>Choose a symptom to see its medicines.</ReferenceEmpty>
        ) : (
          <>
            {detail.isLoading && <ReferenceLoading />}
            {detail.error && <ReferenceError message={detail.error} onRetry={detail.retry} />}
            {detail.data && <SymptomMedicines detail={detail.data} onOpenMedicine={onOpenMedicine} />}
          </>
        )}
      </section>
    </div>
  );
};

const SymptomMedicines: React.FC<{
  detail: SymptomDetail;
  onOpenMedicine: (code: string) => void;
}> = ({ detail, onOpenMedicine }) => {
  const symptom = detail.trail[detail.trail.length - 1];
  return (
    <>
      <p className="px-1 text-sm text-content-secondary">{symptom.path}</p>
      {symptom.seeAlso && (
        <p className="px-1 text-sm">
          <span className="font-semibold">See also:</span> {symptom.seeAlso}
        </p>
      )}
      {detail.medicines.length === 0 ? (
        <ReferenceEmpty>
          {symptom.hasChildren
            ? 'Kent lists no medicines here. Choose a narrower symptom.'
            : 'Kent lists no medicines for this symptom.'}
        </ReferenceEmpty>
      ) : (
        <div className="max-h-96 lg:max-h-[calc(100vh-21rem)] overflow-y-auto">
          {GRADES.map(({ grade, label, badge }) => {
            const medicines = detail.medicines.filter((medicine) => medicine.grade === grade);
            if (medicines.length === 0) return null;
            return (
              <section key={grade} className="mb-3">
                <h3 className="sticky top-0 z-10 bg-white px-1 py-1.5 flex items-center gap-2 text-sm font-bold">
                  <span className={`w-6 h-6 rounded-lg grid place-items-center text-xs font-bold ${badge}`}>
                    {grade}
                  </span>
                  {label}
                  <span className="text-xs font-normal text-content-secondary">
                    {medicines.length}
                  </span>
                </h3>
                <ul>
                  {medicines.map((medicine) => (
                    <li key={medicine.code}>
                      <SymptomMedicineRow medicine={medicine} onOpen={onOpenMedicine} />
                    </li>
                  ))}
                </ul>
              </section>
            );
          })}
        </div>
      )}
      <p className="px-1 text-xs text-content-secondary">J. T. Kent, Repertory, p. {symptom.page}</p>
    </>
  );
};

const SymptomMedicineRow: React.FC<{
  medicine: SymptomMedicine;
  onOpen: (code: string) => void;
}> = ({ medicine, onOpen }) => {
  const abbreviation = (
    <span className="shrink-0 font-mono text-xs opacity-80">{medicine.abbreviation}</span>
  );
  if (!medicine.hasProfile) {
    return (
      <div className="px-3 py-2 flex items-center justify-between gap-3">
        <span className="min-w-0 text-sm">
          {medicine.name}
          <span className="block text-xs text-content-secondary">No description</span>
        </span>
        {abbreviation}
      </div>
    );
  }
  return (
    <button
      type="button"
      onClick={() => onOpen(medicine.code)}
      className={referenceRowClass(false)}
    >
      <span className="min-w-0 truncate text-sm font-semibold">{medicine.name}</span>
      {abbreviation}
    </button>
  );
};
