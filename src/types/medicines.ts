/** A medicine in the Medicines tab. */
export interface Medicine {
  code: string;
  name: string;
  abbreviation: string;
  commonName: string | null;
  aliases: string[];
}

export interface MedicineProfile {
  code: string;
  /** In book order. `**…**` in the body marks words the book emphasises. */
  sections: Array<{ title: string; body: string }>;
}

/** A medicine found by what Boericke writes about it. */
export interface MedicineTextMatch {
  code: string;
  section: string;
  excerpt: string;
}

/** A symptom from Kent's Repertory. */
export interface Symptom {
  id: number;
  parentId: number | null;
  chapter: string;
  name: string;
  path: string;
  /** Kent's "See …" note, as he wrote it. */
  seeAlso: string | null;
  /** Page in the printed book. */
  page: number;
  /** Null until the books are loaded again after an update. */
  medicineCount: number | null;
  hasChildren: boolean;
}

/** Enough to open a symptom in its place. */
export type SymptomLink = Pick<
  Symptom,
  'id' | 'parentId' | 'chapter' | 'name' | 'path' | 'hasChildren'
>;

export interface SymptomSearch {
  symptoms: Symptom[];
  total: number;
  /** Matches in every body part, whichever one is being shown. */
  chapters: Array<{ chapter: string; count: number }>;
  /** Kent's words that were searched on top of the typed ones. */
  addedWords: string[];
}

export interface SymptomMedicine {
  code: string;
  name: string;
  abbreviation: string;
  /** 3 strongest, 1 mildest. */
  grade: 1 | 2 | 3;
  /** False for medicines Boericke does not describe. */
  hasProfile: boolean;
}

export interface SymptomDetail {
  /** From the widest symptom down to the chosen one. */
  trail: Symptom[];
  /** Symptoms the "See …" note leads to. */
  links: Symptom[];
  medicines: SymptomMedicine[];
}

/** A body part and the symptoms in it where Kent grades a medicine 3. */
export interface StrongestSymptoms {
  chapter: string;
  symptoms: SymptomLink[];
}
