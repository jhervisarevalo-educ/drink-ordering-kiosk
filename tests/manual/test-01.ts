/**
 * tests/manual/test-01.ts
 *
 * DB-12: Simulate a browser storage quota failure.
 */

import { StorageError } from '../../src/db/errors';
import { openDatabase } from '../../src/db/sqlite';

const db = (await openDatabase('kvvfs')).db;

// Create a dedicated test table BEFORE intercepting storage.
db.exec(`CREATE TABLE IF NOT EXISTS __db12_storage_test (value TEXT NOT NULL);`);

const original = Storage.prototype.setItem; // save original storage method

let writes = 0;
Storage.prototype.setItem = function (key, value) {
  if (key.startsWith('kvvfs-local-') && ++writes > 2) {
    throw new DOMException('quota', 'QuotaExceededError');
  }
  original.call(this, key, value);
};

function dumpChain(e: unknown, depth = 0): void {
  if (e == null || depth > 6) return;
  const err = e as { 
    name?: string; 
    message?: string; 
    cause?: unknown; 
    errors?: unknown[] 
  };
  console.log(`${'  '.repeat(depth)}${err.name}: ${err.message}`);

  err.errors?.forEach((x) => dumpChain(x, depth + 1));
  if (err.cause) {
    dumpChain(err.cause, depth + 1);
  }
}

try {
  // Attempt a database write.
  db.transaction(() => {
    db.run('INSERT INTO __db12_storage_test (value) VALUES (?)', ['x']); 
  });

  console.log('No error was thrown.');

} catch (e) {

  // Inspect the resulting error.
  console.log('Storage writes:', writes);

  if (e instanceof StorageError) {
    console.log('Name:', e.name);
    console.log('Kind:', e.kind);
    console.log('Result code:', e.resultCode);
    console.log('Cause:', e.cause);
  } else {
    console.error('Unexpected error:', e);
  }

  dumpChain(e);
  console.dir(e);

} finally {
  Storage.prototype.setItem = original;

  try {
    const n = db.one<{ n: number }>('SELECT COUNT(*) AS n FROM __db12_storage_test');
    console.log('Rows after failed commit (expect 0):', n?.n);

    const integrity = db.all<{ integrity_check: string }>('PRAGMA integrity_check;');
    console.log('Integrity (expect ["ok"]):', integrity.map((r) => r.integrity_check));

    db.transaction(() => {
      db.run('INSERT INTO __db12_storage_test (value) VALUES (?)', ['after']);
    });
    console.log('Write after recovery works:',
      db.one<{ n: number }>('SELECT COUNT(*) AS n FROM __db12_storage_test')?.n === 1);
  } catch (checkError) {
    console.error('Database unhealthy after quota failure:', checkError);
  }

  try {
    db.exec('DROP TABLE IF EXISTS __db12_storage_test;');
  } catch (cleanupError) {
    console.warn('Test cleanup failed:', cleanupError);
  }
}
