import { getPool } from '@/db/pool';
import { Remedy } from '@/types';

/**
 * Finds the remedy a prescription names, by any known spelling. Expects a
 * `@remedy` input. Gives NULL for anything not in the reference list, which the
 * doctor is free to prescribe.
 */
export const REMEDY_ID_FOR_NAME = `(
  SELECT TOP 1 rn.remedy_id FROM ref.remedy_names rn WHERE rn.name = @remedy ORDER BY rn.remedy_id
)`;

export async function listRemedies(): Promise<Remedy[]> {
  const pool = await getPool();
  const [remedies, aliases] = await Promise.all([
    pool.request().query<Omit<Remedy, 'aliases'>>(`
      SELECT r.code, r.name, r.abbreviation, COALESCE(used.times, 0) AS timesPrescribed
      FROM ref.remedies r
      INNER JOIN ref.sources s ON s.id = r.source_id AND s.code = N'boericke'
      LEFT JOIN (
        SELECT remedy_id, COUNT(*) AS times
        FROM dbo.prescriptions
        WHERE remedy_id IS NOT NULL
        GROUP BY remedy_id
      ) used ON used.remedy_id = r.id
      ORDER BY r.name
    `),
    pool.request().query<{ code: string; alias: string }>(`
      SELECT r.code, a.alias
      FROM ref.remedy_aliases a
      INNER JOIN ref.remedies r ON r.id = a.remedy_id
      ORDER BY a.id
    `),
  ]);

  const aliasesByCode = new Map<string, string[]>();
  for (const { code, alias } of aliases.recordset) {
    aliasesByCode.set(code, [...(aliasesByCode.get(code) ?? []), alias]);
  }
  return remedies.recordset.map((remedy) => ({
    ...remedy,
    aliases: aliasesByCode.get(remedy.code) ?? [],
  }));
}
