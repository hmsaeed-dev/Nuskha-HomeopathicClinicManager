import fs from 'node:fs';
import path from 'node:path';
import type * as SqlTypes from 'mssql';

type Sql = typeof SqlTypes;

/** The database was already updated by a newer version of Nuskha. */
export class NewerDatabaseError extends Error {
  constructor() {
    super(
      'This database was updated by a newer version of Nuskha. Install the latest version to open it.'
    );
    this.name = 'NewerDatabaseError';
  }
}

export interface DatabaseUpdateResult {
  appliedCount: number;
  /** Null when there was nothing to update, or no earlier data to protect. */
  backupFile: string | null;
}

interface DatabaseUpdateOptions {
  migrationsDir: string;
  /** Called before changing a database that is already in use. Returns the file. */
  backup?: () => Promise<string>;
  onProgress?: (step: 'backup' | 'update') => void;
}

function readBatches(filePath: string): string[] {
  return fs
    .readFileSync(filePath, 'utf8')
    .split(/^\s*GO\s*$/gim)
    .map((batch) => batch.trim())
    .filter((batch) => batch.length > 0);
}

/**
 * Brings the database up to the version this copy of Nuskha needs.
 *
 * Nothing is changed until a backup has succeeded, and all pending migrations
 * run in one transaction: either every one is applied or none are. Migrations
 * must therefore only use statements SQL Server allows inside a transaction.
 */
export async function updateDatabase(
  sql: Sql,
  pool: SqlTypes.ConnectionPool,
  { migrationsDir, backup, onProgress }: DatabaseUpdateOptions
): Promise<DatabaseUpdateResult> {
  if (!fs.existsSync(migrationsDir)) {
    throw new Error(`Migrations directory not found: ${migrationsDir}`);
  }
  const files = fs
    .readdirSync(migrationsDir)
    .filter((file) => file.endsWith('.sql'))
    .sort();

  const state = await pool.request().query<{ tracked: number; inUse: number }>(`
    SELECT
      CASE WHEN OBJECT_ID(N'dbo.schema_migrations', N'U') IS NULL THEN 0 ELSE 1 END AS tracked,
      CASE WHEN OBJECT_ID(N'dbo.patients', N'U') IS NULL THEN 0 ELSE 1 END AS inUse
  `);
  const { tracked, inUse } = state.recordset[0];

  const applied = new Set<string>();
  if (tracked) {
    const rows = await pool
      .request()
      .query<{ version: string }>('SELECT version FROM dbo.schema_migrations');
    for (const row of rows.recordset) applied.add(row.version);
  }
  if ([...applied].some((version) => !files.includes(version))) {
    throw new NewerDatabaseError();
  }

  const pending = files.filter((file) => !applied.has(file));
  if (pending.length === 0) return { appliedCount: 0, backupFile: null };

  let backupFile: string | null = null;
  if (backup && (inUse || applied.size > 0)) {
    onProgress?.('backup');
    try {
      backupFile = await backup();
    } catch (err) {
      throw new Error(
        `The backup before updating failed, so nothing was changed. ${(err as Error).message}`
      );
    }
  }

  onProgress?.('update');
  const tx = new sql.Transaction(pool);
  await tx.begin();
  let current = pending[0];
  try {
    if (!tracked) {
      await new sql.Request(tx).query(`
        CREATE TABLE dbo.schema_migrations (
          version NVARCHAR(100) NOT NULL CONSTRAINT PK_schema_migrations PRIMARY KEY,
          applied_at DATETIMEOFFSET(0) NOT NULL CONSTRAINT DF_schema_migrations_applied_at DEFAULT SYSDATETIMEOFFSET()
        );
      `);
    }
    for (const file of pending) {
      current = file;
      for (const batch of readBatches(path.join(migrationsDir, file))) {
        await new sql.Request(tx).query(batch);
      }
      await new sql.Request(tx)
        .input('version', sql.NVarChar(100), file)
        .query('INSERT INTO dbo.schema_migrations (version) VALUES (@version)');
    }
    await tx.commit();
  } catch (err) {
    // SQL Server may already have rolled back; the original error matters more.
    await tx.rollback().catch(() => {});
    const saved = backupFile ? ` A backup was saved to ${backupFile}.` : '';
    throw new Error(
      `Update ${current} failed, so nothing was changed.${saved} ${(err as Error).message}`
    );
  }

  return { appliedCount: pending.length, backupFile };
}
