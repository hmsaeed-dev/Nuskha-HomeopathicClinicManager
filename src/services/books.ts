import { getPool, sql } from '@/db/pool';
import { toSearchText } from '@/utils/bookSearch';
import { Symptom } from '@/types/medicines';

/**
 * Boericke and Kent, read from the database once and then kept in memory. The
 * books never change while Nuskha is open, and searching tens of thousands of
 * lines here takes a few milliseconds without holding up patient records.
 */

export interface MedicineSection {
  code: string;
  title: string;
  /** `**…**` marks words the book emphasises. */
  body: string;
  searchText: string;
}

export interface KentBook {
  chapters: string[];
  byId: Map<number, Symptom>;
  /** In book order. The widest symptoms of a chapter are under its name. */
  under: Map<number | string, Symptom[]>;
  searchTexts: Map<number, string>;
  /** Kent's "See …" notes that lead to a certain symptom. */
  links: Map<number, number[]>;
}

interface RubricRow {
  id: number;
  parent_id: number | null;
  chapter: string;
  name: string;
  see_also: string | null;
  page: number;
  medicine_count: number | null;
}

const kept = globalThis as unknown as {
  __nuskhaBoericke?: Promise<Map<string, MedicineSection[]>>;
  __nuskhaKent?: Promise<KentBook>;
  /** What has been read of Kent so far. */
  __nuskhaKentRows?: RubricRow[];
};

const add = <K, V>(groups: Map<K, V[]>, key: K, value: V): void => {
  const group = groups.get(key);
  if (group) group.push(value);
  else groups.set(key, [value]);
};

async function readBoericke(): Promise<Map<string, MedicineSection[]>> {
  const pool = await getPool();
  const { recordset } = await pool.request().query<{ code: string; title: string; body: string }>(`
    SELECT r.code, m.title, m.body
    FROM ref.materia_medica_sections m
    INNER JOIN ref.remedies r ON r.id = m.remedy_id
    ORDER BY m.remedy_id, m.sort_order
  `);
  const sections = new Map<string, MedicineSection[]>();
  for (const row of recordset) {
    add(sections, row.code, { ...row, searchText: toSearchText(row.body) });
  }
  return sections;
}

/** Small enough that patient records are never kept waiting behind the book. */
const RUBRICS_PER_READ = 4000;

async function readKent(): Promise<KentBook> {
  const pool = await getPool();
  const linked = await pool.request().query<{ rubric_id: number; linked_rubric_id: number }>(
    'SELECT rubric_id, linked_rubric_id FROM ref.rubric_links ORDER BY rubric_id, linked_rubric_id'
  );
  // When SQL Server stops answering part-way, the next attempt goes on from there.
  const rubrics = (kept.__nuskhaKentRows ??= []);
  for (let isMore = true; isMore; ) {
    const { recordset } = await pool
      .request()
      .input('count', sql.Int, RUBRICS_PER_READ)
      .input('after', sql.Int, rubrics.at(-1)?.id ?? 0).query<RubricRow>(`
        SELECT TOP (@count) id, parent_id, chapter, name, see_also, page, medicine_count
        FROM ref.rubrics
        WHERE id > @after
        ORDER BY id
      `);
    rubrics.push(...recordset);
    isMore = recordset.length === RUBRICS_PER_READ;
  }
  kept.__nuskhaKentRows = undefined;

  const byId = new Map<number, Symptom>();
  const under: KentBook['under'] = new Map();
  const searchTexts = new Map<number, string>();
  // Ordered by id, so a wider symptom always comes before its narrower ones.
  for (const row of rubrics) {
    const parent = row.parent_id === null ? null : byId.get(row.parent_id)!;
    if (parent) parent.hasChildren = true;
    const symptom: Symptom = {
      id: row.id,
      parentId: row.parent_id,
      chapter: row.chapter,
      name: row.name,
      path: `${parent ? parent.path : row.chapter} › ${row.name}`,
      seeAlso: row.see_also,
      page: row.page,
      medicineCount: row.medicine_count,
      hasChildren: false,
    };
    byId.set(row.id, symptom);
    add(under, row.parent_id ?? row.chapter, symptom);
    searchTexts.set(row.id, toSearchText(symptom.path));
  }

  const links = new Map<number, number[]>();
  for (const row of linked.recordset) add(links, row.rubric_id, row.linked_rubric_id);

  return {
    chapters: [...under.keys()].filter((key) => typeof key === 'string'),
    byId,
    under,
    searchTexts,
    links,
  };
}

/** Each medicine's sections in book order, by medicine code. */
export function getBoericke(): Promise<Map<string, MedicineSection[]>> {
  kept.__nuskhaBoericke ??= readBoericke().catch((err) => {
    kept.__nuskhaBoericke = undefined; // Read it again the next time it is needed.
    throw err;
  });
  return kept.__nuskhaBoericke;
}

export function getKent(): Promise<KentBook> {
  kept.__nuskhaKent ??= readKent().catch((err) => {
    kept.__nuskhaKent = undefined;
    throw err;
  });
  return kept.__nuskhaKent;
}

/** Starts reading both books, one after the other, so opening them is quick. */
export function prepareBooks(): void {
  // A failure is not reported here: the page that needs a book reads it again.
  getBoericke().then(getKent).catch(() => {});
}
