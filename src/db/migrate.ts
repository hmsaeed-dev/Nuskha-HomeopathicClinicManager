import path from 'node:path';
import { updateDatabase } from '../../desktop/databaseUpdate';
import { loadLocalEnv } from './loadEnv';
import { getPool, sql } from './pool';

loadLocalEnv();

async function runMigrations(): Promise<void> {
  const pool = await getPool();
  try {
    const { appliedCount } = await updateDatabase(sql, pool, {
      migrationsDir:
        process.env.NUSKHA_MIGRATIONS_DIR ||
        path.join(process.cwd(), 'src', 'db', 'migrations'),
    });
    console.log(
      appliedCount === 0
        ? '[db:migrate] Database schema is up to date.'
        : `[db:migrate] Completed (${appliedCount} migration(s) applied).`
    );
  } finally {
    await pool.close();
  }
}

runMigrations().catch((err) => {
  console.error('[db:migrate] Error:', err instanceof Error ? err.message : err);
  process.exit(1);
});
