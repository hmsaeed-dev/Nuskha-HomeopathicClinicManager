'use client';

import { useMemo } from 'react';
import { useReference } from '@/hooks/useReference';
import { useSettled } from '@/hooks/useSettled';
import { Medicine, MedicineTextMatch } from '@/types/medicines';
import { searchRemedies } from '@/utils/remedySearch';

const MAX_NAMES = 60;
/** Fewer letters than this fit almost every page of the book. */
const MIN_TEXT_LETTERS = 3;

export interface MedicineSearch {
  /** Found by name, in the same way as the prescription box. */
  names: Array<{ medicine: Medicine; matched?: string }>;
  hasMoreNames: boolean;
  /** Found by what Boericke writes, leaving out those found by name. */
  texts: Array<MedicineTextMatch & { medicine: Medicine }>;
  isSearchingText: boolean;
}

export function useMedicineSearch(
  medicines: Medicine[],
  timesPrescribed: ReadonlyMap<string, number>,
  query: string
): MedicineSearch {
  const typed = query.trim();
  const settled = useSettled(typed);
  const isTextSearch = typed.length >= MIN_TEXT_LETTERS && settled.length >= MIN_TEXT_LETTERS;
  const found = useReference<MedicineTextMatch[]>(
    isTextSearch ? `/api/medicines?q=${encodeURIComponent(settled)}` : null
  );

  const names = useMemo(() => {
    if (!typed) return [];
    const byCode = new Map(medicines.map((medicine) => [medicine.code, medicine]));
    const searchable = medicines.map((medicine) => ({
      ...medicine,
      aliases: medicine.commonName ? [...medicine.aliases, medicine.commonName] : medicine.aliases,
      timesPrescribed: timesPrescribed.get(medicine.code) ?? 0,
    }));
    return searchRemedies(searchable, typed, MAX_NAMES).map(({ remedy, matchedAlias }) => ({
      medicine: byCode.get(remedy.code)!,
      matched: matchedAlias,
    }));
  }, [medicines, timesPrescribed, typed]);

  const texts = useMemo(() => {
    const byCode = new Map(medicines.map((medicine) => [medicine.code, medicine]));
    const named = new Set(names.map(({ medicine }) => medicine.code));
    return (found.data ?? []).flatMap((match) => {
      const medicine = byCode.get(match.code);
      return medicine && !named.has(match.code) ? [{ ...match, medicine }] : [];
    });
  }, [medicines, names, found.data]);

  return {
    names,
    hasMoreNames: names.length === MAX_NAMES,
    texts,
    isSearchingText: typed.length >= MIN_TEXT_LETTERS && (typed !== settled || found.isLoading),
  };
}
