// src/db/database.ts 
import { StorageError, toStorageError } from './errors';
import type { Database } from '@sqlite.org/sqlite-wasm';

export type SqlValue = string | number | null;

export interface RunResult {
  changes:        number;
  lastInsertedId: number;
}

export interface Db {
  exec(sql: string): void;
  run(sql: string, params?: SqlValue[]): RunResult;
  all<T = Record<string, unknown>>(sql: string, params?: SqlValue[]): T[];
  one<T = Record<string, unknown>>(sql: string, params?: SqlValue[]): T | null;
  transaction<T>(fn: () => T): T;
  getUserVersion(): number;
  setUserVersion(version: number): void;
  close(): void;
}

// ----------------------------------
//          Private helpers
// ----------------------------------
function safe<T>(fn: () => T): T {
  try {
    return fn();
  } catch (error) {
    throw toStorageError(error);
  }
}

function isThenable(value: unknown): boolean {
  if(value === null || (typeof value !== 'object' && typeof value !== 'function')) {
    return false;
  }

  return typeof (value as { then?: unknown }).then === 'function';
}

interface TransactionState { depth: number; savepointCounter: number; }

function transact<T>(raw: Database, state: TransactionState, fn: () => T): T {
  const isOuter = state.depth === 0;
  const savepoint = `nested_${state.savepointCounter++}`;

  const exec = (sql: string) => safe(() => raw.exec(sql));

  exec(isOuter ? 'BEGIN;' : `SAVEPOINT ${savepoint};`);
  state.depth++;

  try{
    const result = fn();

    // programming mistake, not a storage failure
    if(isThenable(result)) { 
      (result as Promise<unknown>).then(undefined, () => {});
      throw new TypeError('transaction() callbacks must be synchronous.');
    }

    exec(isOuter ? 'COMMIT;' : `RELEASE SAVEPOINT ${savepoint};`);
    return result;

  } catch (error) {
    // Roll back transaction or nested savepoint.
    try{
      if(isOuter) {
        raw.exec('ROLLBACK;');
      } else {
        raw.exec(`ROLLBACK TO SAVEPOINT ${savepoint};`);
        raw.exec(`RELEASE SAVEPOINT ${savepoint}`);
      }
    } catch (rollbackError) {
      const original = toStorageError(error);
      throw new StorageError(
        original.kind, original.resultCode,
        new AggregateError([error, rollbackError], `Transaction failed and rollback also failed.`),
      );
    }
    throw error; // the original, unchanged
  } finally {
    state.depth--; // always restore the nesting depth
  }
}


/** @param {Database} raw - the oo1 database instance type. */
export function createDb(raw: Database): Db {
  const state: TransactionState = { depth: 0, savepointCounter: 0 };

  return {

    /** 
      * Execute multiple SQL statements 
      */ 
    exec(sql: string): void {
      safe(() => {
        raw.exec(sql);
      });
    },

    /**
      * Execute one SQL statement that modifies the database.
      */
    run(sql: string, params?: SqlValue[]): RunResult {
      return safe(() => {
        raw.exec(sql, { bind: params });

        const lastInsertedId = Number(raw.selectValue('SELECT last_insert_rowid()'));
        const changes = raw.changes();

        return { changes, lastInsertedId };
      });
    },

    /**
      * Get every row as an object.
      *
      * @returns {Records<string, unknown> | null}
      */
    all<T = Record<string, unknown>>(sql: string, params?: SqlValue[]): T[] {
      return safe(() => {
        return raw.selectObjects(sql, params) as T[];
      })
    },


    /**
      * Get one row as an object. 
      * Returns null when no rows exist.
      * Throws when more than one is returned.
      */
    one<T = Record<string, unknown>>(sql: string, params?: SqlValue[]): T | null {
      const rows = raw.selectObjects(sql, params) as T[];

      if(rows.length > 1) {
        throw new Error(`Expected one row, but received ${rows.length}.`);
      }

      return rows[0] ?? null;
    },

    /**
      * Execute a transaction.
      */
    transaction<T>(fn: () => T): T {
      return transact(raw, state, fn);
    },

    /**
      * Read PRAGMA user_version 
      */
    getUserVersion(): number {
      return safe(() => {
        return Number(raw.selectValue('PRAGMA user_version;'));
      });
    },

    /*
     * Update PRAGMA user_version
     */
    setUserVersion(version: number): void {
      if(!Number.isInteger(version) || version < 0) {
        throw new Error('Database version must be non-negative integer.');
      }
      return safe(() => { raw.exec(`PRAGMA user_version = ${version}`); });
    },

    /*
     * Close the database.
     */
    close(): void {
      safe(() => { raw.close(); });
    }
  };
}
