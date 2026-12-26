'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { ArrowLeft, Search, X } from 'lucide-react';
import { BrandedLoader } from '@/components/ui/BrandedLoader';
import { useMedicineSearch } from '@/hooks/useMedicineSearch';
import { useReference } from '@/hooks/useReference';
import { useRemedies } from '@/hooks/useRemedies';
import { Medicine, SymptomLink } from '@/types/medicines';
import { isDialogOpen } from '@/utils/dialog';
import { focusFirstRow, SEARCH_BOX_ATTRIBUTE } from '@/utils/listKeys';
import { createMedicineFinder } from '@/utils/materiaMedica';
import { MedicineBrowser, RECENT } from './MedicineBrowser';
import { ReferenceProvider } from './ReferenceContext';
import { ReferenceError } from './ReferenceMessage';
import { chapterPlace, SymptomBrowser, symptomPlace, SymptomPlace } from './SymptomBrowser';

type Book = 'medicines' | 'symptoms';

const BOOKS: ReadonlyArray<{ id: Book; label: string; placeholder: string }> = [
  {
    id: 'medicines',
    label: 'Medicines',
    placeholder: 'Search a medicine or words in its text, e.g. nat mur or burning soles',
  },
  { id: 'symptoms', label: 'Symptoms', placeholder: 'Search a symptom, e.g. head pain night' },
];

const RECENT_KEPT = 9;

/** Everything needed to come back to a page as it was left. */
interface Page {
  book: Book;
  queries: Record<Book, string>;
  letter: string;
  /** The chosen medicine. While searching, null follows the best match. */
  medicineCode: string | null;
  /** The section to open the medicine at, when it was found by its text. */
  startAt: string | null;
  /** The body part opened under the medicine's strongest symptoms. */
  kentChapter: string | null;
  scope: string | null;
  place: SymptomPlace;
}

interface MedicinesState {
  page: Page;
  /** Pages left by following a link, with the name each is known by. */
  trail: Array<{ page: Page; title: string; scrollY: number }>;
  recentCodes: string[];
}

// Kept while Nuskha is open, so a look at OPD and back returns to the same page.
let lastState: MedicinesState = {
  page: {
    book: 'medicines',
    queries: { medicines: '', symptoms: '' },
    letter: 'A',
    medicineCode: null,
    startAt: null,
    kentChapter: null,
    scope: null,
    place: chapterPlace('Mind'),
  },
  trail: [],
  recentCodes: [],
};

const toTop = () => window.scrollTo({ top: 0 });

/** The start of the medicine's page, which is under the list in a narrow window. */
const toArticle = () =>
  requestAnimationFrame(() => {
    const isBesideList = window.matchMedia('(min-width: 1024px)').matches;
    const article = isBesideList ? null : document.querySelector('main article');
    if (article) article.scrollIntoView({ block: 'start' });
    else toTop();
  });

/**
 * The clinic's homoeopathic reference: Boericke by medicine and Kent by symptom.
 * It is for reading only. It neither knows about nor changes the open patient.
 */
export const MedicinesView: React.FC = () => {
  const medicines = useReference<Medicine[]>('/api/medicines');

  if (medicines.isLoading) return <BrandedLoader compact label="Opening the medicine reference…" />;
  if (!medicines.data) {
    return (
      <div className="rounded-2xl bg-white shadow-xs">
        <ReferenceError message={medicines.error ?? 'Could not load.'} onRetry={medicines.retry} />
      </div>
    );
  }
  return <MedicineReference medicines={medicines.data} />;
};

const MedicineReference: React.FC<{ medicines: Medicine[] }> = ({ medicines }) => {
  const { remedies } = useRemedies();
  const [state, setState] = useState(lastState);
  useEffect(() => {
    lastState = state;
  }, [state]);
  const { page, trail, recentCodes } = state;

  const byCode = useMemo(
    () => new Map(medicines.map((medicine) => [medicine.code, medicine])),
    [medicines]
  );
  const findMedicine = useMemo(() => createMedicineFinder(medicines), [medicines]);
  const timesPrescribed = useMemo(
    () => new Map(remedies.map((remedy) => [remedy.code, remedy.timesPrescribed])),
    [remedies]
  );

  const search = useMedicineSearch(medicines, timesPrescribed, page.queries.medicines);
  const bestMatch = search.names[0]?.medicine ?? search.texts[0]?.medicine;
  const chosen = page.medicineCode === null ? undefined : byCode.get(page.medicineCode);
  const shown = chosen ?? bestMatch ?? null;

  const change = (next: Partial<Page>, options: { keepTrail?: boolean } = {}) =>
    setState((prev) => ({
      ...prev,
      page: { ...prev.page, ...next },
      trail: options.keepTrail ? prev.trail : [],
    }));

  /** Opens a medicine and puts it first among the recent ones. */
  const openMedicine = (code: string, next: Partial<Page>, isLink: boolean) => {
    const leaving = toTrailStep();
    // The list of recent medicines stays as it is while choosing from it.
    const isFromRecent = !isLink && page.letter === RECENT && recentCodes.includes(code);
    setState((prev) => ({
      page: {
        ...prev.page,
        ...next,
        medicineCode: code,
        kentChapter: null,
        letter: isFromRecent ? RECENT : (byCode.get(code)?.name[0] ?? prev.page.letter),
      },
      trail: isLink ? [...prev.trail, leaving] : [],
      recentCodes: isFromRecent
        ? prev.recentCodes
        : [code, ...prev.recentCodes.filter((other) => other !== code)].slice(0, RECENT_KEPT),
    }));
    if (!next.startAt) toArticle();
  };

  const symptomQuery = page.queries.symptoms.trim();
  const currentPage: Page = { ...page, medicineCode: shown?.code ?? page.medicineCode };
  const currentTitle =
    page.book === 'medicines'
      ? (shown?.name ?? 'Medicines')
      : symptomQuery
        ? `results for “${symptomQuery}”`
        : page.place.title;
  const toTrailStep = () => ({ page: currentPage, title: currentTitle, scrollY: window.scrollY });

  const followToMedicine = (code: string) =>
    openMedicine(
      code,
      { book: 'medicines', startAt: null, queries: { ...page.queries, medicines: '' } },
      true
    );

  const followToSymptom = (symptom: SymptomLink) => {
    const leaving = toTrailStep();
    setState((prev) => ({
      ...prev,
      page: {
        ...prev.page,
        book: 'symptoms',
        queries: { ...prev.page.queries, symptoms: '' },
        scope: null,
        place: symptomPlace(symptom),
      },
      trail: [...prev.trail, leaving],
    }));
    toTop();
  };

  const goBack = () => {
    const step = trail[trail.length - 1];
    // Drawn at once, so the page is tall enough to scroll back to its place.
    flushSync(() =>
      setState((prev) => ({ ...prev, page: step.page, trail: prev.trail.slice(0, -1) }))
    );
    window.scrollTo({ top: step.scrollY });
  };

  const searchRef = useRef<HTMLInputElement>(null);
  const setQuery = (query: string) => {
    const queries = { ...page.queries, [page.book]: query };
    if (page.book === 'symptoms') {
      change({ queries, ...(query.trim() ? {} : { scope: null }) });
      return;
    }
    // Typing follows the best match; clearing the box stays on its page.
    const medicineCode = query.trim() ? null : (shown?.code ?? null);
    change({
      queries,
      medicineCode,
      startAt: null,
      letter: (medicineCode && byCode.get(medicineCode)?.name[0]) || page.letter,
    });
  };
  const searchOther = (book: Book) => {
    change({
      book,
      queries: { ...page.queries, [book]: page.queries[page.book] },
      ...(book === 'medicines' ? { medicineCode: null, startAt: null } : { scope: null }),
    });
    searchRef.current?.focus();
    toTop();
  };

  // Alt+S or "/" jumps to search, as on the OPD page.
  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (isDialogOpen()) return;
      const isTyping = event.target instanceof HTMLInputElement;
      if ((event.altKey && event.key.toLowerCase() === 's') || (event.key === '/' && !isTyping)) {
        event.preventDefault();
        searchRef.current?.focus();
        searchRef.current?.select();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  const { placeholder } = BOOKS.find(({ id }) => id === page.book)!;
  const query = page.queries[page.book];

  return (
    <ReferenceProvider
      value={{
        byCode,
        findMedicine,
        followToMedicine,
        followToSymptom,
        kentChapter: page.kentChapter,
        onKentChapterChange: (kentChapter) => change({ kentChapter }, { keepTrail: true }),
      }}
    >
      <div className="flex flex-col gap-5">
        {/* In front of the strip that the medicine's header keeps above itself while scrolling. */}
        <div className="relative z-20 flex flex-col sm:flex-row gap-3">
          <div
            role="group"
            aria-label="Look up by"
            className="grid grid-cols-2 gap-1 p-1 rounded-2xl bg-brand-surface-subtle border border-border-subtle"
          >
            {BOOKS.map(({ id, label }) => (
              <button
                key={id}
                type="button"
                aria-pressed={page.book === id}
                onClick={() => change({ book: id })}
                className={`h-10 px-5 rounded-xl text-sm font-bold transition-colors cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary ${
                  page.book === id
                    ? 'bg-brand-primary text-white shadow-xs'
                    : 'text-content-secondary hover:bg-white/70'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
          <div className="relative flex-1 min-w-0">
            <Search className="w-5 h-5 text-brand-primary absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              ref={searchRef}
              {...{ [SEARCH_BOX_ATTRIBUTE]: true }}
              type="text"
              role="searchbox"
              autoComplete="off"
              spellCheck={false}
              aria-label={placeholder}
              placeholder={placeholder}
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === 'Escape' && query) {
                  event.preventDefault();
                  setQuery('');
                } else if (event.key === 'ArrowDown') {
                  event.preventDefault();
                  focusFirstRow();
                } else if (event.key === 'Enter' && page.book === 'medicines' && query && shown) {
                  openMedicine(shown.code, {}, false);
                }
              }}
              className="w-full h-12 pl-12 pr-12 rounded-2xl bg-white border border-border-subtle text-base font-medium text-content-primary placeholder:text-content-secondary placeholder:font-normal focus:outline-none focus:ring-2 focus:ring-brand-primary shadow-2xs"
            />
            {query && (
              <button
                type="button"
                aria-label="Clear search"
                title="Clear search (Esc)"
                onClick={() => {
                  setQuery('');
                  searchRef.current?.focus();
                }}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 w-8 h-8 grid place-items-center rounded-lg text-content-secondary hover:bg-brand-surface transition-colors cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>

        {trail.length > 0 && (
          <button
            type="button"
            onClick={goBack}
            className="relative z-20 self-start -my-1.5 px-2 py-1 rounded-lg inline-flex items-center gap-1.5 text-sm font-semibold text-brand-primary hover:bg-brand-surface-subtle transition-colors cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary"
          >
            <ArrowLeft className="w-4 h-4" />
            Back to {trail[trail.length - 1].title}
          </button>
        )}

        {page.book === 'medicines' ? (
          <MedicineBrowser
            medicines={medicines}
            timesPrescribed={timesPrescribed}
            recent={recentCodes.flatMap((code) => byCode.get(code) ?? [])}
            query={query}
            search={search}
            letter={page.letter}
            onLetterChange={(letter) => change({ letter }, { keepTrail: true })}
            shown={shown}
            startAt={page.startAt}
            onSelect={(code, startAt) => openMedicine(code, { startAt: startAt ?? null }, false)}
            onSearchSymptoms={() => searchOther('symptoms')}
          />
        ) : (
          <SymptomBrowser
            query={query}
            scope={page.scope}
            onScopeChange={(scope) => change({ scope }, { keepTrail: true })}
            place={page.place}
            onPlaceChange={(place) => change({ place }, { keepTrail: true })}
            onSearchMedicines={() => searchOther('medicines')}
          />
        )}
      </div>
    </ReferenceProvider>
  );
};
