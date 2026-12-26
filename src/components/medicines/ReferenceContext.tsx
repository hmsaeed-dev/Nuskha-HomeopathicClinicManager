'use client';

import { createContext, useContext } from 'react';
import { Medicine, SymptomLink } from '@/types/medicines';
import { MedicineFinder } from '@/utils/materiaMedica';

interface ReferenceValue {
  byCode: ReadonlyMap<string, Medicine>;
  /** Recognises the short forms the books use for a medicine. */
  findMedicine: MedicineFinder;
  /** Both of these follow a link, so the tab offers the way back. */
  followToMedicine: (code: string) => void;
  followToSymptom: (symptom: SymptomLink) => void;
  /** The body part opened under "Strongest symptoms in Kent". */
  kentChapter: string | null;
  onKentChapterChange: (chapter: string | null) => void;
}

const ReferenceContext = createContext<ReferenceValue | null>(null);

export const ReferenceProvider = ReferenceContext.Provider;

/** What any part of the Medicines tab needs to name and open a medicine. */
export function useMedicineReference(): ReferenceValue {
  const value = useContext(ReferenceContext);
  if (!value) throw new Error('useMedicineReference must be used inside the Medicines tab');
  return value;
}
