// src/db/sqlite.ts
import { createDb, type Db } from './database';
import { toStorageError } from './errors';
import { verifyPersistence } from './storage';
import sqlite3InitModule from '@sqlite.org/sqlite-wasm';

export interface OpenResult { 
  db: Db; 
  persistenceOk: boolean;
}
export type StorageMode = 'kvvfs' | 'memory';
export type Sqlite3 = Awaited<ReturnType<typeof sqlite3InitModule>>;

// Cache the promise, not the result, so concurrent callers share one load.
let sqlitePromise: Promise<Sqlite3> | null = null;

let currentResult: OpenResult | null = null;
let currentMode: StorageMode | null = null;
let opening: Promise<OpenResult> | null = null;

async function doOpen(mode: StorageMode): Promise<OpenResult> {
    let db: Db | null = null;

  try {
    const sqlite = await loadSqlite();

    const conn = mode === 'kvvfs' 
      ? new sqlite.oo1.JsStorageDb('local') // persistent storage (localStorage)
      : new sqlite.oo1.DB(':memory:');      // in memory storage 

    db = createDb(conn);
    db.exec('PRAGMA foreign_keys = ON;');

    const persistenceOk =
      mode === 'kvvfs' ? verifyPersistence(db) : true;

    if (mode === 'kvvfs' && !persistenceOk) {
      console.warn('Persistent storage verification failed.');
    }
    
    currentResult = { db, persistenceOk };
    return currentResult;

  } catch(e) {
    try { db?.close(); } catch { /* already failing */ }
    throw toStorageError(e);
  }
}

export function loadSqlite(): Promise<Sqlite3> {
  if (sqlitePromise) {
    return sqlitePromise; // if sqlite is already loading or initialized, reuse Promise
  }

  const attempt = sqlite3InitModule().catch((err) => {
    // clear the cache so Retry on the error screen can try again.
    if(sqlitePromise === attempt) {
      sqlitePromise = null;
    }
    throw err;
  });

  sqlitePromise = attempt;
  return attempt;
}

export async function openDatabase(mode: StorageMode): Promise<OpenResult> {
  if (currentMode !== null && currentMode !== mode) {
    return Promise.reject(
      new Error(`Database already open in "${currentMode}" mode. Call closeDatabase() first.`),
    );
  }
  if (opening) return opening; // concurent callers share one open

  currentMode = mode;
  const attempt = doOpen(mode)
    .then((result) => {
      if(opening === attempt) {
        currentResult = result; // ignore if closed meanwhile
      }
      return result;
    })
    .catch((e) => {
      if(opening === attempt) { // lets Retry work
        opening = null;
        currentMode = null;
      }
      throw e;
    });
  
  opening = attempt;
  return attempt;
}

export function getDb(): Db { 
  if(currentResult === null) {
    throw new Error('Database has not been opened. Call openDatabase() first.');
  }
  return currentResult.db;
}

export function closeDatabase(): void { 
  const result = currentResult;
  currentResult = null;
  currentMode = null;
  opening = null;
  result?.db.close();
}

// When this module is about to be replaced during Hot Reload, close database
if(import.meta.hot) {
  import.meta.hot.dispose(() => {
    closeDatabase();
  });
}
