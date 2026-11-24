// src/db/storage.ts
import type { Db }from './database';
import { toStorageError } from './errors';

// ~10mb
export const KVVFS_APPROX_LIMIT_BYTES = 10 * 1024 * 1024;
export const WARN_FRACTION = 0.7;

export interface StorageUsage { 
 usedBytes: number; 
 fraction: number; 
 shouldWarn: boolean 
}

type KvvfsApi = {
  sqlite3_js_kvvfs_size(which: 'local'):  number;
  sqlite3_js_kvvfs_clear(which: 'local'): number;
};

/*
 * Get the current kvvfs storage usage.
 */
export async function getStorageUsage(): Promise<StorageUsage> {
  try {
    const { loadSqlite } = await import ('./sqlite');
    const sqlite = await loadSqlite();

    const kvvfs = sqlite.capi as unknown as KvvfsApi;

    const usedBytes = kvvfs.sqlite3_js_kvvfs_size('local');
    const fraction = usedBytes / KVVFS_APPROX_LIMIT_BYTES;

    return {
      usedBytes,
      fraction,
      shouldWarn: fraction >= WARN_FRACTION
    };
  } catch(e) {
    throw toStorageError(e);
  }
}

/*
 * Check whether persistent storage can write and read data.
 */
export function verifyPersistence(db: Db): boolean {
  // unique table for verification
  const tableName = 
    `__kvvfs_persistence_check_${Date.now().toString(36)}_${Math.random().toString(36).slice(2)}`;

  const testValue = `persistent-check-${tableName}`;

  let matches = false;
  let failed  = false;
  let failure: unknown;

  try {
    // create a temporary table, write, and read the value back
    db.exec(`CREATE TABLE main."${tableName}" (value TEXT NOT NULL);`);
    db.run(`INSERT INTO main."${tableName}" (value) VALUES (?);`, [testValue]);
    const result = db.one<{ value: string }>(
      `SELECT value FROM main."${tableName}" LIMIT 1;`
    );

    matches = result?.value === testValue;
  } catch(e) {
    failed = true;
    failure = e;
  }

  try {
    // remove the temporary table
    db.exec(`DROP TABLE IF EXISTS main."${tableName}";`);
  } catch (e) {
    // dont replace the original error with a cleanup error
    if(!failed) {
      failed = true;
      failure = e;
    }
  }

  if(failed) {
    throw toStorageError(failure);
  }

  return matches;
}

/*
 * Clear the persistent kvvfs storage.
 */
export async function clearStorage(): Promise<void> {
  try {
    const { closeDatabase, loadSqlite } = await import('./sqlite');
    
    closeDatabase();

    const sqlite = await loadSqlite();
    const kvvfs = sqlite.capi as unknown as KvvfsApi;
    kvvfs.sqlite3_js_kvvfs_clear('local');
  } catch (e) {
    throw toStorageError(e);
  }
}
