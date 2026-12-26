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
/** Few enough that SQL Server can delete them with very little memory. */
const DELETE_ROWS = 4000;
/** A computer short of memory is slow here, which is no reason to give up. */
const REQUEST_TIMEOUT_MS = 5 * 60 * 1000;

// The driver takes a time limit per request, but its type definitions leave it out.
const TimedRequest = sql.Request as unknown as new (
  tx: sql.Transaction,
  options: { requestTimeout: number }
) => sql.Request;
const newRequest = (tx: sql.Transaction) =>
  new TimedRequest(tx, { requestTimeout: REQUEST_TIMEOUT_MS });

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

/**
 * Sends rows as JSON arrays and lets SQL Server unpack them, many at a time. The
 * rows are made as they are sent, since all of them at once take a lot of memory.
 */
async function insertRows(
  tx: sql.Transaction,
  table: string,
  columns: Array<[name: string, type: string]>,
  rows: Iterable<Row>
): Promise<void> {
  const names = columns.map(([name]) => name).join(', ');
  const shape = columns.map(([name, type], index) => `${name} ${type} '$[${index}]'`).join(', ');
  const insert = (batch: string[]) =>
    newRequest(tx)
      .input('rows', sql.NVarChar(sql.MAX), `[${batch.join(',')}]`)
      .query(`INSERT INTO ${table} (${names}) SELECT ${names} FROM OPENJSON(@rows) WITH (${shape})`);

  let batch: string[] = [];
  let size = 0;
  let count = 0;
  for (const row of rows) {
    count++;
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
  console.log(`[db:books] ${table}: ${count} rows`);
}

/** Empties ref.rubrics from the end, since narrower symptoms follow wider ones. */
async function deleteRubrics(tx: sql.Transaction): Promise<void> {
  const { recordset } = await newRequest(tx).query<{ last: number | null }>(
    'SELECT MAX(id) AS last FROM ref.rubrics'
  );
  for (let from = (recordset[0].last ?? 0) - DELETE_ROWS; ; from -= DELETE_ROWS) {
    await newRequest(tx)
      .input('from', sql.Int, from)
      .query('DELETE FROM ref.rubrics WHERE id > @from');
    if (from <= 0) break;
  }
  console.log('[db:books] Earlier books removed');
}

async function loadBooks(): Promise<void> {
  const boericke = readBook<BoerickeEntry[]>(BOERICKE_JSON);
  const kent = readBook<KentBook>(KENT_JSON);

  const pool = await getPool();
  const tx = new sql.Transaction(pool);
  await tx.begin();
  try {
    await newRequest(tx).batch(`
      TRUNCATE TABLE ref.rubric_links;
      TRUNCATE TABLE ref.rubric_remedies;
      TRUNCATE TABLE ref.materia_medica_sections;
    `);
    await deleteRubrics(tx);

    // Remedies only Kent names. OPD does not list these; see remedy.service.ts.
    for (const remedy of kent.remedies) {
      await newRequest(tx)
        .input('code', sql.NVarChar(30), remedy.code)
        .input('name', sql.NVarChar(150), remedy.name)
        .input('abbreviation', sql.NVarChar(30), remedy.abbreviation).query(`
          IF NOT EXISTS (SELECT 1 FROM ref.remedies WHERE code = @code)
            INSERT INTO ref.remedies (code, name, abbreviation, source_id)
            SELECT @code, @name, @abbreviation, id FROM ref.sources WHERE code = N'kent';
        `);
    }

    const ids = new Map<string, number>();
    const known = await newRequest(tx).query<{ id: number; code: string }>(
      'SELECT id, code FROM ref.remedies'
    );
    for (const { id, code } of known.recordset) ids.set(code, id);
    const idOf = (code: string): number => {
      const id = ids.get(code);
      if (id === undefined) throw new Error(`Remedy "${code}" is not in the remedy list.`);
      return id;
    };

    for (const { code, commonName } of boericke) {
      await newRequest(tx)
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
        ['medicine_count', 'SMALLINT'],
      ],
      kent.rubrics.map((rubric, index) => [
        index + 1,
        rubric.parent === null ? null : rubric.parent + 1,
        rubric.chapter,
        rubric.text,
        paths[index],
        rubric.seeAlso,
        rubric.page,
        rubric.remedies.length,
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
      (function* (): Generator<Row> {
        for (const [index, rubric] of kent.rubrics.entries()) {
          for (const [code, grade] of rubric.remedies) yield [index + 1, idOf(code), grade];
        }
      })()
    );

    await insertRows(
      tx,
      'ref.rubric_links',
      [
        ['rubric_id', 'INT'],
        ['linked_rubric_id', 'INT'],
      ],
      kent.rubrics.flatMap((rubric, index) =>
        rubric.seeAlsoRubrics.map((linked): Row => [index + 1, linked + 1])
      )
    );

    await tx.commit();
    console.log('[db:books] Loaded:', {
      medicines: boericke.length,
      symptoms: kent.rubrics.length,
      symptomMedicines: kent.rubrics.reduce((sum, rubric) => sum + rubric.remedies.length, 0),
      symptomLinks: kent.rubrics.reduce((sum, rubric) => sum + rubric.seeAlsoRubrics.length, 0),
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
