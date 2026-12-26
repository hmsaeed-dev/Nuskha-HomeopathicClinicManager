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

/** A symptom from Kent's Repertory. */
export interface Symptom {
  id: number;
  parentId: number | null;
  chapter: string;
  name: string;
  path: string;
  seeAlso: string | null;
  /** Page in the printed book. */
  page: number;
  hasChildren: boolean;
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
  medicines: SymptomMedicine[];
}
