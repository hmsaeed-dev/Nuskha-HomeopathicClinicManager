import { getPool, sql } from '@/db/pool';
import { ApiError } from '@/lib/api/response';
import {
  getAddedWords,
  hasEveryTerm,
  hasTerm,
  toExcerpt,
  toSearchTerms,
  toSearchText,
} from '@/utils/bookSearch';
import {
  Medicine,
  MedicineProfile,
  MedicineTextMatch,
  StrongestSymptoms,
  Symptom,
  SymptomDetail,
  SymptomMedicine,
  SymptomSearch,
} from '@/types/medicines';
import { getBoericke, getKent, KentBook } from './books';

/**
 * Read-only access to the two reference books behind the Medicines tab. Nothing
 * here writes to the database or reads patients, visits or prescriptions.
 */

export async function listMedicines(): Promise<Medicine[]> {
  const pool = await getPool();
  const [medicines, aliases] = await Promise.all([
    pool.request().query<Omit<Medicine, 'aliases'>>(`
      SELECT r.code, r.name, r.abbreviation, r.common_name AS commonName
      FROM ref.remedies r
      INNER JOIN ref.sources s ON s.id = r.source_id AND s.code = N'boericke'
      ORDER BY r.name
    `),
    pool.request().query<{ code: string; alias: string }>(`
      SELECT r.code, a.alias
      FROM ref.remedy_aliases a
      INNER JOIN ref.remedies r ON r.id = a.remedy_id
      ORDER BY a.id
    `),
  ]).catch((err) => {
    // 207 and 208: the database has not had the books' tables added yet.
    if (err instanceof sql.RequestError && (err.number === 207 || err.number === 208)) {
      throw new ApiError(503, 'The medicine books are not set up on this computer yet.');
    }
    throw err;
  });
  const aliasesByCode = new Map<string, string[]>();
  for (const { code, alias } of aliases.recordset) {
    aliasesByCode.set(code, [...(aliasesByCode.get(code) ?? []), alias]);
  }
  return medicines.recordset.map((medicine) => ({
    ...medicine,
    aliases: aliasesByCode.get(medicine.code) ?? [],
  }));
}

export async function getMedicineProfile(code: string): Promise<MedicineProfile> {
  const sections = (await getBoericke()).get(code) ?? [];
  return { code, sections: sections.map(({ title, body }) => ({ title, body })) };
}

const TEXT_MATCH_LIMIT = 40;

/**
 * Finds medicines by what Boericke writes about them. Every word must be in the
 * same section. Words in one sentence count for most, then words he emphasises.
 */
export async function searchMedicineText(query: string): Promise<MedicineTextMatch[]> {
  const terms = toSearchTerms(query);
  if (terms.length === 0) return [];

  const matches: Array<MedicineTextMatch & { score: number }> = [];
  for (const [code, sections] of await getBoericke()) {
    let best: (typeof matches)[number] | null = null;
    for (const section of sections) {
      if (!hasEveryTerm(section.searchText, terms)) continue;
      const emphasised = toSearchText(
        section.body.split('**').filter((_, index) => index % 2 === 1).join(' ')
      );
      const { text, isTogether } = toExcerpt(section.body, terms);
      const score =
        (isTogether ? 2 * terms.length + 1 : 0) +
        2 * terms.filter((term) => hasTerm(emphasised, term)).length;
      if (!best || score > best.score) {
        best = { code, section: section.title, excerpt: text, score };
      }
    }
    if (best) matches.push(best);
  }
  return matches
    .sort((a, b) => b.score - a.score || a.code.localeCompare(b.code))
    .slice(0, TEXT_MATCH_LIMIT)
    .map(({ code, section, excerpt }) => ({ code, section, excerpt }));
}

/** The symptoms where Kent gives this medicine his highest grade, by body part. */
export async function getStrongestSymptoms(code: string): Promise<StrongestSymptoms[]> {
  const [kent, pool] = await Promise.all([getKent(), getPool()]);
  const { recordset } = await pool.request().input('code', sql.NVarChar(30), code).query<{
    id: number;
  }>(`
    SELECT rr.rubric_id AS id
    FROM ref.remedies r
    INNER JOIN ref.rubric_remedies rr ON rr.remedy_id = r.id AND rr.grade = 3
    WHERE r.code = @code
    ORDER BY rr.rubric_id
  `);
  const byChapter = new Map<string, StrongestSymptoms>();
  for (const { id } of recordset) {
    const { parentId, chapter, name, path, hasChildren } = kent.byId.get(id)!;
    const group = byChapter.get(chapter) ?? { chapter, symptoms: [] };
    group.symptoms.push({ id, parentId, chapter, name, path, hasChildren });
    byChapter.set(chapter, group);
  }
  return [...byChapter.values()];
}

export const listChapters = async (): Promise<string[]> => (await getKent()).chapters;

/** The widest symptoms of a chapter, or the ones directly under a symptom. */
export async function listSymptoms(
  from: { chapter: string } | { parentId: number }
): Promise<Symptom[]> {
  const { under } = await getKent();
  return under.get('parentId' in from ? from.parentId : from.chapter) ?? [];
}

const SEARCH_LIMIT = 60;

/**
 * Finds symptoms where every typed word starts a word somewhere in the path.
 * Once a symptom matches, the narrower ones under it are left out: they are
 * listed when it is opened, and would otherwise bury everything else.
 */
export async function searchSymptoms(query: string, chapter?: string): Promise<SymptomSearch> {
  const terms = toSearchTerms(query);
  const found: Symptom[] = [];
  const counts = new Map<string, number>();
  if (terms.length > 0) {
    const { byId, searchTexts } = await getKent();
    const isMatch = (id: number) => hasEveryTerm(searchTexts.get(id)!, terms);
    for (const symptom of byId.values()) {
      if (!isMatch(symptom.id)) continue;
      if (symptom.parentId !== null && isMatch(symptom.parentId)) continue;
      counts.set(symptom.chapter, (counts.get(symptom.chapter) ?? 0) + 1);
      if (!chapter || symptom.chapter === chapter) found.push(symptom);
    }
  }
  return {
    symptoms: found
      .sort((a, b) => a.path.length - b.path.length || a.id - b.id)
      .slice(0, SEARCH_LIMIT),
    total: found.length,
    chapters: [...counts].map(([name, count]) => ({ chapter: name, count })),
    addedWords: getAddedWords(terms),
  };
}

function getTrail({ byId }: KentBook, id: number): Symptom[] {
  const trail: Symptom[] = [];
  for (let at = byId.get(id); at; at = at.parentId === null ? undefined : byId.get(at.parentId)) {
    trail.unshift(at);
  }
  return trail;
}

export async function getSymptom(id: number): Promise<SymptomDetail> {
  const kent = await getKent();
  const trail = getTrail(kent, id);
  if (trail.length === 0) throw new ApiError(404, 'Symptom not found.');

  const pool = await getPool();
  const medicines = await pool.request().input('id', sql.Int, id).query<SymptomMedicine>(`
    SELECT r.code, r.name, r.abbreviation, rr.grade,
           CAST(CASE WHEN s.code = N'boericke' THEN 1 ELSE 0 END AS BIT) AS hasProfile
    FROM ref.rubric_remedies rr
    INNER JOIN ref.remedies r ON r.id = rr.remedy_id
    INNER JOIN ref.sources s ON s.id = r.source_id
    WHERE rr.rubric_id = @id
    ORDER BY rr.grade DESC, r.name
  `);
  return {
    trail,
    links: (kent.links.get(id) ?? []).map((linked) => kent.byId.get(linked)!),
    medicines: medicines.recordset,
  };
}
