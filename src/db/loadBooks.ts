/**
 * Loads reference-data/boericke.json and kent.json into the database. Replaces
 * whatever was loaded before, in one transaction. Clinic records are not touched.
 */
import fs from 'node:fs';
import type { BoerickeEntry, KentRubric } from '../../scripts/books/parse';
import { BOERICKE_JSON, KENT_JSON } from '../../scripts/books/paths';
import { loadLocalEnv } from './loadEnv';
import { getPool, sql } from './pool';

loadLocalEnv();

/** The driver stalls on parameters of a megabyte or more, so stay well below. */
const BATCH_CHARACTERS = 90000;

interface KentBook {
  remedies: Array<{ code: string; abbreviation: string; name: string }>;
  rubrics: KentRubric[];
}

function readBook<T>(file: string): T {
  if (!fs.existsSync(file)) {
    throw new Error(`${file} not found. Run "npm run books:fetch" and "npm run books:parse" first.`);
  }
  return JSON.parse(fs.readFileSync(file, 'utf8')) as T;
}

type Row = Array<string | number | null>;

/** Sends rows as JSON arrays and lets SQL Server unpack them, many at a time. */
async function insertRows(
  tx: sql.Transaction,
  table: string,
  columns: Array<[name: string, type: string]>,
  rows: Row[]
): Promise<void> {
  const names = columns.map(([name]) => name).join(', ');
  const shape = columns.map(([name, type], index) => `${name} ${type} '$[${index}]'`).join(', ');
  const insert = (batch: string[]) =>
    new sql.Request(tx)
      .input('rows', sql.NVarChar(sql.MAX), `[${batch.join(',')}]`)
      .query(`INSERT INTO ${table} (${names}) SELECT ${names} FROM OPENJSON(@rows) WITH (${shape})`);

  let batch: string[] = [];
  let size = 0;
  for (const row of rows) {
    const json = JSON.stringify(row);
    if (batch.length > 0 && size + json.length > BATCH_CHARACTERS) {
      await insert(batch);
      batch = [];
      size = 0;
    }
    batch.push(json);
    size += json.length + 1;
  }
  if (batch.length > 0) await insert(batch);
}

async function loadBooks(): Promise<void> {
  const boericke = readBook<BoerickeEntry[]>(BOERICKE_JSON);
  const kent = readBook<KentBook>(KENT_JSON);

  const pool = await getPool();
  const tx = new sql.Transaction(pool);
  await tx.begin();
  try {
    await new sql.Request(tx).batch(`
      TRUNCATE TABLE ref.rubric_remedies;
      TRUNCATE TABLE ref.materia_medica_sections;
      DELETE FROM ref.rubrics;
    `);

    // Remedies only Kent names. OPD does not list these; see remedy.service.ts.
    for (const remedy of kent.remedies) {
      await new sql.Request(tx)
        .input('code', sql.NVarChar(30), remedy.code)
        .input('name', sql.NVarChar(150), remedy.name)
        .input('abbreviation', sql.NVarChar(30), remedy.abbreviation).query(`
          IF NOT EXISTS (SELECT 1 FROM ref.remedies WHERE code = @code)
            INSERT INTO ref.remedies (code, name, abbreviation, source_id)
            SELECT @code, @name, @abbreviation, id FROM ref.sources WHERE code = N'kent';
        `);
    }

    const ids = new Map<string, number>();
    const known = await new sql.Request(tx).query<{ id: number; code: string }>(
      'SELECT id, code FROM ref.remedies'
    );
    for (const { id, code } of known.recordset) ids.set(code, id);
    const idOf = (code: string): number => {
      const id = ids.get(code);
      if (id === undefined) throw new Error(`Remedy "${code}" is not in the remedy list.`);
      return id;
    };

    for (const { code, commonName } of boericke) {
      await new sql.Request(tx)
        .input('code', sql.NVarChar(30), code)
        .input('commonName', sql.NVarChar(400), commonName)
        .query('UPDATE ref.remedies SET common_name = @commonName WHERE code = @code');
    }

    await insertRows(
      tx,
      'ref.materia_medica_sections',
      [
        ['remedy_id', 'INT'],
        ['sort_order', 'INT'],
        ['title', 'NVARCHAR(80)'],
        ['body', 'NVARCHAR(MAX)'],
      ],
      boericke.flatMap((entry) =>
        [
          ...(entry.introduction ? [{ title: 'Introduction', text: entry.introduction }] : []),
          ...entry.sections,
        ].map((section, index): Row => [idOf(entry.code), index, section.title, section.text])
      )
    );

    // A parent always comes before its children, so its path is ready.
    const paths: string[] = [];
    for (const rubric of kent.rubrics) {
      const wider = rubric.parent === null ? rubric.chapter : paths[rubric.parent];
      paths.push(`${wider} › ${rubric.text}`);
    }
    await insertRows(
      tx,
      'ref.rubrics',
      [
        ['id', 'INT'],
        ['parent_id', 'INT'],
        ['chapter', 'NVARCHAR(60)'],
        ['name', 'NVARCHAR(400)'],
        ['path', 'NVARCHAR(1000)'],
        ['see_also', 'NVARCHAR(400)'],
        ['page', 'INT'],
      ],
      kent.rubrics.map((rubric, index) => [
        index + 1,
        rubric.parent === null ? null : rubric.parent + 1,
        rubric.chapter,
        rubric.text,
        paths[index],
        rubric.seeAlso,
        rubric.page,
      ])
    );
    await insertRows(
      tx,
      'ref.rubric_remedies',
      [
        ['rubric_id', 'INT'],
        ['remedy_id', 'INT'],
        ['grade', 'TINYINT'],
      ],
      kent.rubrics.flatMap((rubric, index) =>
        rubric.remedies.map(([code, grade]): Row => [index + 1, idOf(code), grade])
      )
    );

    await tx.commit();
    console.log('[db:books] Loaded:', {
      medicines: boericke.length,
      symptoms: kent.rubrics.length,
      symptomMedicines: kent.rubrics.reduce((sum, rubric) => sum + rubric.remedies.length, 0),
    });
  } catch (err) {
    await tx.rollback().catch(() => {});
    throw err;
  } finally {
    await pool.close();
  }
}

loadBooks().catch((err) => {
  console.error('[db:books] Nothing was changed:', err instanceof Error ? err.message : err);
  process.exit(1);
});
