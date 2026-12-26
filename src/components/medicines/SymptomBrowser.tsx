'use client';

import React, { useEffect, useMemo, useRef } from 'react';
import { ArrowLeft, ChevronRight } from 'lucide-react';
import { useReference } from '@/hooks/useReference';
import { useSettled } from '@/hooks/useSettled';
import {
  Symptom,
  SymptomDetail,
  SymptomLink,
  SymptomMedicine,
  SymptomSearch,
} from '@/types/medicines';
import { toSearchTerms } from '@/utils/bookSearch';
import { moveThroughList } from '@/utils/listKeys';
import { MarkedText } from './BookText';
import { MedicineLink } from './MedicineLink';
import { useMedicineReference } from './ReferenceContext';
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
const linkClass =
  'rounded-sm font-semibold text-brand-primary underline decoration-dotted decoration-1 underline-offset-[3px] hover:decoration-solid cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary';

const capitalize = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

export interface SymptomPlace {
  chapter: string;
  /** The symptom whose narrower symptoms are listed, or null for the chapter. */
  parentId: number | null;
  symptomId: number | null;
  /** Names the place in "Back to …". */
  title: string;
}

export const chapterPlace = (chapter: string): SymptomPlace => ({
  chapter,
  parentId: null,
  symptomId: null,
  title: chapter,
});

export const symptomPlace = (symptom: SymptomLink): SymptomPlace => ({
  chapter: symptom.chapter,
  // A symptom with narrower ones opens; otherwise its neighbours stay listed.
  parentId: symptom.hasChildren ? symptom.id : symptom.parentId,
  symptomId: symptom.id,
  title: capitalize(symptom.name),
});

interface SymptomBrowserProps {
  query: string;
  /** The one body part being searched, or null for all of them. */
  scope: string | null;
  onScopeChange: (chapter: string | null) => void;
  place: SymptomPlace;
  onPlaceChange: (place: SymptomPlace) => void;
  /** Runs the same search in Boericke. */
  onSearchMedicines: () => void;
}

/** Kent's Repertory: body part, then symptom, then the medicines listed for it. */
export const SymptomBrowser: React.FC<SymptomBrowserProps> = ({
  query,
  scope,
  onScopeChange,
  place,
  onPlaceChange,
  onSearchMedicines,
}) => {
  const typed = query.trim();
  const settled = useSettled(typed);
  const isSearching = typed !== '' && settled !== '';
  const terms = useMemo(() => toSearchTerms(settled), [settled]);

  const chapters = useReference<string[]>('/api/symptoms');
  const list = useReference<Symptom[]>(
    isSearching
      ? null
      : place.parentId !== null
        ? `/api/symptoms?parent=${place.parentId}`
        : `/api/symptoms?chapter=${encodeURIComponent(place.chapter)}`
  );
  const search = useReference<SymptomSearch>(
    isSearching
      ? `/api/symptoms?q=${encodeURIComponent(settled)}${scope ? `&in=${encodeURIComponent(scope)}` : ''}`
      : null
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
  const widerSymptom = parent.data?.trail[parent.data.trail.length - 2];

  // Going narrower or wider replaces the list, so a keyboard user is put back in it.
  const listRef = useRef<HTMLUListElement>(null);
  const shouldFocusRef = useRef(false);
  const listKey = isSearching ? `${settled}-${scope}` : `${place.chapter}-${place.parentId}`;
  const isListReady = Boolean(symptoms);
  useEffect(() => {
    if (!isListReady) return;
    const selected = listRef.current?.querySelector<HTMLElement>('[aria-current="true"]');
    selected?.scrollIntoView({ block: 'nearest' });
    if (!shouldFocusRef.current) return;
    shouldFocusRef.current = false;
    (selected ?? listRef.current?.querySelector<HTMLElement>('[data-row]'))?.focus();
  }, [listKey, isListReady]);

  const openSymptom = (symptom: Symptom, isKeyboard = false) => {
    shouldFocusRef.current = isKeyboard && !isSearching && symptom.hasChildren;
    onPlaceChange(symptomPlace(symptom));
  };

  /** Back to the wider list, on the symptom that was opened from it. */
  const goUp = (isKeyboard = false) => {
    if (!parentSymptom) return;
    shouldFocusRef.current = isKeyboard;
    onPlaceChange({ ...symptomPlace(parentSymptom), parentId: parentSymptom.parentId });
  };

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

  const total = search.data?.chapters.reduce((sum, { count }) => sum + count, 0) ?? 0;
  // While searching, only the body parts with a match are listed.
  const bodyParts: Array<{ chapter: string | null; count?: number }> = isSearching
    ? [{ chapter: null, count: total }, ...(search.data?.chapters ?? [])]
    : (chapters.data ?? []).map((chapter) => ({ chapter }));

  return (
    <div className="grid grid-cols-1 lg:grid-cols-[200px_minmax(0,1.1fr)_minmax(0,1fr)] gap-5 lg:gap-6 items-start">
      <section aria-labelledby="chapters-title" className={paneClass}>
        <h2 id="chapters-title" className={paneTitleClass}>
          Body part
        </h2>
        {chapters.isLoading && <ReferenceLoading rows={8} />}
        <ul data-body-parts onKeyDown={moveThroughList} className={scrollClass}>
          {bodyParts.map(({ chapter, count }) => {
            const isSelected = chapter === (isSearching ? scope : place.chapter);
            return (
              <li key={chapter ?? 'all'}>
                <button
                  type="button"
                  data-row
                  aria-current={isSelected}
                  onClick={() =>
                    isSearching ? onScopeChange(chapter) : onPlaceChange(chapterPlace(chapter!))
                  }
                  className={`${referenceRowClass(isSelected)} text-sm font-semibold`}
                >
                  {chapter ?? 'All'}
                  {count !== undefined && (
                    <span className="font-mono text-xs font-normal opacity-80">{count}</span>
                  )}
                </button>
              </li>
            );
          })}
        </ul>
      </section>

      <section
        aria-labelledby="symptoms-title"
        className={paneClass}
        onKeyDown={(event) => {
          if (event.key !== 'ArrowLeft' || isSearching) return;
          event.preventDefault();
          goUp(true);
        }}
      >
        {!isSearching && place.parentId !== null ? (
          <div className="flex items-start gap-2">
            <button
              type="button"
              onClick={() => goUp()}
              aria-label={`Back to ${widerSymptom ? capitalize(widerSymptom.name) : place.chapter}`}
              title={`Back to ${widerSymptom ? capitalize(widerSymptom.name) : place.chapter}`}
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
                ? search.data.total > search.data.symptoms.length
                  ? `First ${search.data.symptoms.length} of ${search.data.total}`
                  : `${search.data.total} found`
                : 'Searching…'}
          </h2>
        )}
        {isSearching && search.data && search.data.addedWords.length > 0 && (
          <p className="px-1 text-xs text-content-secondary">
            Also looked for the words Kent uses: {search.data.addedWords.join(', ')}
          </p>
        )}

        {current.isLoading && <ReferenceLoading />}
        {current.error && <ReferenceError message={current.error} onRetry={current.retry} />}
        {isSearching && symptoms?.length === 0 && (
          <ReferenceEmpty>
            {scope && total > 0
              ? `Nothing in ${scope} matches “${settled}”.`
              : `No symptom matches “${settled}”. Try fewer or simpler words.`}
          </ReferenceEmpty>
        )}
        {symptoms && symptoms.length > 0 && (
          <ul
            key={listKey}
            ref={listRef}
            data-list
            onKeyDown={moveThroughList}
            className={scrollClass}
          >
            {symptoms.map((symptom) => {
              const isSelected = symptom.id === place.symptomId;
              const wider = symptom.path.slice(0, -(symptom.name.length + 3));
              return (
                <li key={symptom.id}>
                  <button
                    type="button"
                    data-row
                    aria-current={isSelected}
                    onClick={(event) => openSymptom(symptom, event.detail === 0)}
                    className={referenceRowClass(isSelected)}
                  >
                    <span className="min-w-0 text-sm font-semibold">
                      {isSearching && (
                        <span className="block text-xs font-normal opacity-80">{wider}</span>
                      )}
                      <MarkedText
                        text={capitalize(symptom.name)}
                        terms={isSearching ? terms : []}
                      />
                    </span>
                    <span className="shrink-0 flex items-center gap-1.5 opacity-80">
                      {Boolean(symptom.medicineCount) && (
                        <span
                          className="font-mono text-xs"
                          title={`${symptom.medicineCount} ${symptom.medicineCount === 1 ? 'medicine' : 'medicines'}`}
                        >
                          {symptom.medicineCount}
                        </span>
                      )}
                      {symptom.hasChildren ? (
                        <ChevronRight className="w-4 h-4" aria-label="Has narrower symptoms" />
                      ) : (
                        <span className="w-4" />
                      )}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        )}
        {isSearching && (
          <button
            type="button"
            onClick={onSearchMedicines}
            className="text-left px-3 py-2 rounded-xl text-sm font-semibold text-brand-primary hover:bg-brand-surface transition-colors cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary"
          >
            Look for “{typed}” in Medicines
          </button>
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
            {detail.data && (
              <SymptomMedicines
                key={place.symptomId}
                detail={detail.data}
                isSearching={isSearching}
                onPlaceChange={onPlaceChange}
              />
            )}
          </>
        )}
      </section>
    </div>
  );
};

const SymptomMedicines: React.FC<{
  detail: SymptomDetail;
  isSearching: boolean;
  onPlaceChange: (place: SymptomPlace) => void;
}> = ({ detail, isSearching, onPlaceChange }) => {
  const { followToSymptom } = useMedicineReference();
  // Leaving search results is a step the doctor may want to take back.
  const openSymptom = (target: Symptom) =>
    isSearching ? followToSymptom(target) : onPlaceChange(symptomPlace(target));
  const symptom = detail.trail[detail.trail.length - 1];
  const wider = detail.trail.slice(0, -1);
  return (
    <>
      <p className="px-1 text-sm leading-relaxed">
        {isSearching ? (
          symptom.chapter
        ) : (
          <button
            type="button"
            onClick={() => onPlaceChange(chapterPlace(symptom.chapter))}
            className={linkClass}
          >
            {symptom.chapter}
          </button>
        )}
        {wider.map((step) => (
          <React.Fragment key={step.id}>
            {' › '}
            <button type="button" onClick={() => openSymptom(step)} className={linkClass}>
              {step.name}
            </button>
          </React.Fragment>
        ))}
        {' › '}
        <span className="font-bold">{symptom.name}</span>
      </p>
      {isSearching && symptom.hasChildren && (
        <button
          type="button"
          onClick={() => openSymptom(symptom)}
          className="self-start inline-flex items-center gap-1 pl-3 pr-2 py-1.5 rounded-full bg-brand-surface hover:bg-brand-surface-subtle text-xs font-semibold transition-colors cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary"
        >
          Narrower symptoms
          <ChevronRight className="w-4 h-4" />
        </button>
      )}
      {symptom.seeAlso && (
        <p className="px-1 text-sm">
          <span className="font-semibold">See also:</span>{' '}
          {detail.links.length === 0
            ? symptom.seeAlso
            : detail.links.map((link, index) => (
                <React.Fragment key={link.id}>
                  {index > 0 && ', '}
                  <button
                    type="button"
                    title={link.path}
                    onClick={() => followToSymptom(link)}
                    className={linkClass}
                  >
                    {capitalize(link.name)}
                  </button>
                </React.Fragment>
              ))}
        </p>
      )}
      {detail.medicines.length === 0 ? (
        <ReferenceEmpty>
          {symptom.hasChildren
            ? 'Kent lists no medicines here. Choose a narrower symptom.'
            : detail.links.length > 0
              ? 'Kent lists the medicines under the symptom above.'
              : 'Kent lists no medicines for this symptom.'}
        </ReferenceEmpty>
      ) : (
        <div
          onKeyDown={moveThroughList}
          className="max-h-96 lg:max-h-[calc(100vh-21rem)] overflow-y-auto"
        >
          {GRADES.map(({ grade, label, badge }) => {
            const medicines = detail.medicines.filter((medicine) => medicine.grade === grade);
            if (medicines.length === 0) return null;
            return (
              <section key={grade} className="mb-3">
                <h3 className="sticky top-0 z-10 bg-white px-1 py-1.5 flex items-center gap-2 text-sm font-bold">
                  <span
                    className={`w-6 h-6 rounded-lg grid place-items-center text-xs font-bold ${badge}`}
                  >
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
                      <SymptomMedicineRow medicine={medicine} />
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

const SymptomMedicineRow: React.FC<{ medicine: SymptomMedicine }> = ({ medicine }) => {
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
    <MedicineLink code={medicine.code} className={referenceRowClass(false)}>
      <span className="min-w-0 truncate text-sm font-semibold">{medicine.name}</span>
      {abbreviation}
    </MedicineLink>
  );
};
