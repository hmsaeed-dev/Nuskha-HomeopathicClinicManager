'use client';

import React, { useEffect, useRef, useState } from 'react';
import { Search } from 'lucide-react';
import { BrandedLoader } from '@/components/ui/BrandedLoader';
import { useReference } from '@/hooks/useReference';
import { Medicine } from '@/types/medicines';
import { isDialogOpen } from '@/utils/dialog';
import { MedicineBrowser } from './MedicineBrowser';
import { ReferenceError } from './ReferenceMessage';
import { SymptomBrowser, SymptomPlace } from './SymptomBrowser';

type Book = 'medicines' | 'symptoms';

const BOOKS: ReadonlyArray<{ id: Book; label: string; placeholder: string }> = [
  { id: 'medicines', label: 'Medicines', placeholder: 'Search a medicine, e.g. bry or nat mur' },
  { id: 'symptoms', label: 'Symptoms', placeholder: 'Search a symptom, e.g. head pain night' },
];

/**
 * The clinic's homoeopathic reference: Boericke by medicine and Kent by symptom.
 * It is for reading only. It neither knows about nor changes the open patient.
 */
export const MedicinesView: React.FC = () => {
  const medicines = useReference<Medicine[]>('/api/medicines');
  const [book, setBook] = useState<Book>('medicines');
  const [queries, setQueries] = useState<Record<Book, string>>({ medicines: '', symptoms: '' });
  const [letter, setLetter] = useState('A');
  const [medicineCode, setMedicineCode] = useState<string | null>(null);
  const [cameFromSymptom, setCameFromSymptom] = useState(false);
  const [place, setPlace] = useState<SymptomPlace>({
    chapter: 'Mind',
    parentId: null,
    symptomId: null,
  });

  const searchRef = useRef<HTMLInputElement>(null);
  const setQuery = (query: string) => setQueries((prev) => ({ ...prev, [book]: query }));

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

  if (medicines.isLoading) return <BrandedLoader compact label="Opening the medicine reference…" />;
  if (!medicines.data) {
    return (
      <div className="rounded-2xl bg-white shadow-xs">
        <ReferenceError message={medicines.error ?? 'Could not load.'} onRetry={medicines.retry} />
      </div>
    );
  }

  const list = medicines.data;
  const openFromSymptom = (code: string) => {
    const medicine = list.find((item) => item.code === code);
    if (!medicine) return;
    setQueries((prev) => ({ ...prev, medicines: '' }));
    setLetter(medicine.name[0]);
    setMedicineCode(code);
    setCameFromSymptom(true);
    setBook('medicines');
    window.scrollTo({ top: 0 });
  };

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-col sm:flex-row gap-3">
        <div
          role="group"
          aria-label="Look up by"
          className="grid grid-cols-2 gap-1 p-1 rounded-2xl bg-brand-surface-subtle border border-border-subtle"
        >
          {BOOKS.map(({ id, label }) => (
            <button
              key={id}
              type="button"
              aria-pressed={book === id}
              onClick={() => {
                setBook(id);
                setCameFromSymptom(false);
              }}
              className={`h-10 px-5 rounded-xl text-sm font-bold transition-colors cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary ${
                book === id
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
            type="search"
            autoComplete="off"
            aria-label={BOOKS.find(({ id }) => id === book)!.placeholder}
            placeholder={BOOKS.find(({ id }) => id === book)!.placeholder}
            value={queries[book]}
            onChange={(event) => setQuery(event.target.value)}
            className="w-full h-12 pl-12 pr-4 rounded-2xl bg-white border border-border-subtle text-base font-medium text-content-primary placeholder:text-content-secondary placeholder:font-normal focus:outline-none focus:ring-2 focus:ring-brand-primary shadow-2xs"
          />
        </div>
      </div>

      {book === 'medicines' ? (
        <MedicineBrowser
          medicines={list}
          query={queries.medicines}
          letter={letter}
          onLetterChange={setLetter}
          selectedCode={medicineCode}
          onSelect={(code) => {
            setMedicineCode(code);
            setCameFromSymptom(false);
          }}
          onBackToSymptom={cameFromSymptom ? () => setBook('symptoms') : undefined}
        />
      ) : (
        <SymptomBrowser
          query={queries.symptoms}
          place={place}
          onPlaceChange={setPlace}
          onClearQuery={() => setQuery('')}
          onOpenMedicine={openFromSymptom}
        />
      )}
    </div>
  );
};
