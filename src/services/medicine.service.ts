import { getPool, sql } from '@/db/pool';
import { ApiError } from '@/lib/api/response';
import {
  Medicine,
  MedicineProfile,
  Symptom,
  SymptomDetail,
  SymptomMedicine,
} from '@/types/medicines';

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
  const pool = await getPool();
  const res = await pool.request().input('code', sql.NVarChar(30), code).query<{
    title: string | null;
    body: string | null;
  }>(`
    SELECT m.title, m.body
    FROM ref.remedies r
    LEFT JOIN ref.materia_medica_sections m ON m.remedy_id = r.id
    WHERE r.code = @code
    ORDER BY m.sort_order
  `);
  if (res.recordset.length === 0) throw new ApiError(404, 'Medicine not found.');
  return {
    code,
    sections: res.recordset.flatMap(({ title, body }) => (title && body ? [{ title, body }] : [])),
  };
}

const SYMPTOM_COLUMNS = `
  r.id, r.parent_id AS parentId, r.chapter, r.name, r.path, r.see_also AS seeAlso, r.page,
  CAST(CASE WHEN EXISTS (SELECT 1 FROM ref.rubrics c WHERE c.parent_id = r.id) THEN 1 ELSE 0 END AS BIT) AS hasChildren
`;

export async function listChapters(): Promise<string[]> {
  const pool = await getPool();
  const res = await pool.request().query<{ chapter: string }>(
    'SELECT chapter FROM ref.rubrics WHERE parent_id IS NULL GROUP BY chapter ORDER BY MIN(id)'
  );
  return res.recordset.map((row) => row.chapter);
}

/** The widest symptoms of a chapter, or the ones directly under a symptom. */
export async function listSymptoms(
  from: { chapter: string } | { parentId: number }
): Promise<Symptom[]> {
  const pool = await getPool();
  const request = pool.request();
  let where: string;
  if ('parentId' in from) {
    request.input('parentId', sql.Int, from.parentId);
    where = 'r.parent_id = @parentId';
  } else {
    request.input('chapter', sql.NVarChar(60), from.chapter);
    where = 'r.parent_id IS NULL AND r.chapter = @chapter';
  }
  const res = await request.query<Symptom>(
    `SELECT ${SYMPTOM_COLUMNS} FROM ref.rubrics r WHERE ${where} ORDER BY r.id`
  );
  return res.recordset;
}

/** Kent writes "agg." and "amel." where a doctor may type worse or better. */
const KENT_WORDS: Record<string, string> = { worse: 'agg', better: 'amel' };
const SEARCH_LIMIT = 60;

/** Finds symptoms where every typed word starts a word somewhere in the path. */
export async function searchSymptoms(
  query: string
): Promise<{ symptoms: Symptom[]; hasMore: boolean }> {
  const words = (query.toLowerCase().match(/[a-z0-9]+/g) ?? []).slice(0, 6);
  if (words.length === 0) return { symptoms: [], hasMore: false };

  const pool = await getPool();
  const request = pool.request();
  const conditions = words.map((word, index) => {
    request.input(`w${index}`, sql.NVarChar(80), `%[^a-z0-9]${KENT_WORDS[word] ?? word}%`);
    return `N' ' + r.path LIKE @w${index}`;
  });
  const res = await request.query<Symptom>(`
    SELECT TOP ${SEARCH_LIMIT + 1} ${SYMPTOM_COLUMNS}
    FROM ref.rubrics r
    WHERE ${conditions.join(' AND ')}
    ORDER BY LEN(r.path), r.id
  `);
  return {
    symptoms: res.recordset.slice(0, SEARCH_LIMIT),
    hasMore: res.recordset.length > SEARCH_LIMIT,
  };
}

export async function getSymptom(id: number): Promise<SymptomDetail> {
  const pool = await getPool();
  const [trail, medicines] = await Promise.all([
    // Walks up from the chosen symptom to the top of its chapter.
    pool.request().input('id', sql.Int, id).query<Symptom>(`
      WITH trail AS (
        SELECT id, parent_id, 0 AS steps FROM ref.rubrics WHERE id = @id
        UNION ALL
        SELECT wider.id, wider.parent_id, trail.steps + 1
        FROM ref.rubrics wider
        INNER JOIN trail ON trail.parent_id = wider.id
      )
      SELECT ${SYMPTOM_COLUMNS}
      FROM trail
      INNER JOIN ref.rubrics r ON r.id = trail.id
      ORDER BY trail.steps DESC
    `),
    pool.request().input('id', sql.Int, id).query<SymptomMedicine>(`
      SELECT r.code, r.name, r.abbreviation, rr.grade,
             CAST(CASE WHEN s.code = N'boericke' THEN 1 ELSE 0 END AS BIT) AS hasProfile
      FROM ref.rubric_remedies rr
      INNER JOIN ref.remedies r ON r.id = rr.remedy_id
      INNER JOIN ref.sources s ON s.id = r.source_id
      WHERE rr.rubric_id = @id
      ORDER BY rr.grade DESC, r.name
    `),
  ]);
  if (trail.recordset.length === 0) throw new ApiError(404, 'Symptom not found.');
  return { trail: trail.recordset, medicines: medicines.recordset };
}
