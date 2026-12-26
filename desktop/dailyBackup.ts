import fs from 'node:fs';
import path from 'node:path';

/** How many automatic backups to keep. Other backups are never removed. */
export const DAILY_BACKUPS_KEPT = 14;
export const DAILY_LABEL = 'daily';

interface BackupPreferences {
  /** A second place for automatic backups, such as a USB drive. */
  copyDir: string | null;
}

export function loadBackupPreferences(file: string): BackupPreferences {
  try {
    const parsed = JSON.parse(fs.readFileSync(file, 'utf8')) as Partial<BackupPreferences>;
    return { copyDir: typeof parsed.copyDir === 'string' && parsed.copyDir ? parsed.copyDir : null };
  } catch {
    return { copyDir: null };
  }
}

export function saveBackupPreferences(file: string, preferences: BackupPreferences): void {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, JSON.stringify(preferences, null, 2), 'utf8');
}

/** Copies under a temporary name first, so a half-written file never looks like a backup. */
export async function copyBackup(source: string, targetDir: string): Promise<string> {
  const target = path.join(targetDir, path.basename(source));
  const partial = `${target}.partial`;
  try {
    await fs.promises.copyFile(source, partial);
    await fs.promises.rename(partial, target);
  } catch (err) {
    await fs.promises.rm(partial, { force: true }).catch(() => undefined);
    throw err;
  }
  return target;
}

/** This database's automatic backups, newest first. The time in the name sorts by date. */
function listDailyBackups(dir: string, dbName: string): string[] {
  if (!fs.existsSync(dir)) return [];
  const prefix = `${dbName}-${DAILY_LABEL}-`;
  return fs
    .readdirSync(dir)
    .filter(
      (file) =>
        file.startsWith(prefix) &&
        /^\d{4}-\d{2}-\d{2}T\d{2}-\d{2}-\d{2}-\d{3}Z\.bak$/.test(file.slice(prefix.length))
    )
    .sort()
    .reverse();
}

function removeOldDailyBackups(dir: string, dbName: string): void {
  for (const file of listDailyBackups(dir, dbName).slice(DAILY_BACKUPS_KEPT)) {
    fs.rmSync(path.join(dir, file), { force: true });
  }
}

function isFromToday(file: string, now: Date): boolean {
  const [, date, h, m, s] = /(\d{4}-\d{2}-\d{2})T(\d{2})-(\d{2})-(\d{2})/.exec(file) ?? [];
  return new Date(`${date}T${h}:${m}:${s}Z`).toDateString() === now.toDateString();
}

export interface DailyBackupResult {
  /** The backup made now, or null when today already had one. */
  created: string | null;
  /** Why the second copy is missing, if it is. */
  copyError: string | null;
}

/**
 * Makes today's backup if there is none yet, then brings the second folder up to
 * date. Safe to call often. Old backups go only after a new one has succeeded.
 */
export async function runDailyBackup(options: {
  dbName: string;
  backupDir: string;
  copyDir: string | null;
  createBackup: () => Promise<string>;
  now?: Date;
}): Promise<DailyBackupResult> {
  const { dbName, backupDir, copyDir, createBackup, now = new Date() } = options;

  let created: string | null = null;
  let [latest] = listDailyBackups(backupDir, dbName);
  if (!latest || !isFromToday(latest, now)) {
    created = await createBackup();
    latest = path.basename(created);
    removeOldDailyBackups(backupDir, dbName);
  }

  let copyError: string | null = null;
  if (copyDir) {
    try {
      // Never create the folder: a missing one means the drive is not connected.
      if (!fs.existsSync(copyDir)) throw new Error(`${copyDir} is not available.`);
      if (!fs.existsSync(path.join(copyDir, latest))) {
        await copyBackup(path.join(backupDir, latest), copyDir);
        removeOldDailyBackups(copyDir, dbName);
      }
    } catch (err) {
      copyError = err instanceof Error ? err.message : String(err);
    }
  }
  return { created, copyError };
}
