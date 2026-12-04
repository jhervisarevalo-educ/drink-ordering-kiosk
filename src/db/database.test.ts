// src/db/database.test.ts
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { Db } from './database';
import {
  isFatalStorageError,
  isUniqueViolation,
  SQLITE_CONSTRAINT_UNIQUE,
  StorageError,
  toStorageError,
} from './errors';
import { closeDatabase, openDatabase } from './sqlite';

let db: Db;

beforeEach(async () => {
  const opened = await openDatabase('memory');
  db = opened.db;
  db.exec('CREATE TABLE items (id INTEGER PRIMARY KEY AUTOINCREMENT, label TEXT NOT NULL UNIQUE);');
});

afterEach(() => {
  closeDatabase();
});

describe('Db helper CRUD & transactions (DB-03..06, DB-11)', () => {
  it('DB-03..06: supports insert, read (all/one), update, and delete', () => {
    const inserted = db.run('INSERT INTO items (label) VALUES (?);', ['mango']);
    expect(inserted.changes).toBe(1);
    expect(inserted.lastInsertedId).toBe(1);

    expect(db.one<{ id: number; label: string }>('SELECT id, label FROM items WHERE id = ?;', [1]))
      .toEqual({ id: 1, label: 'mango' });
    expect(db.one('SELECT id FROM items WHERE id = ?;', [999])).toBeNull();

    const updated = db.run('UPDATE items SET label = ? WHERE id = ?;', ['buko', 1]);
    expect(updated.changes).toBe(1);
    expect(db.all<{ label: string }>('SELECT label FROM items;')).toEqual([{ label: 'buko' }]);

    const deleted = db.run('DELETE FROM items WHERE id = ?;', [1]);
    expect(deleted.changes).toBe(1);
    expect(db.all('SELECT id FROM items;')).toEqual([]);
  });

  it('one() throws a StorageError when a query unexpectedly returns multiple rows', () => {
    db.run('INSERT INTO items (label) VALUES (?);', ['a']);
    db.run('INSERT INTO items (label) VALUES (?);', ['b']);

    expect(() => db.one('SELECT id FROM items;')).toThrow(StorageError);
  });

  it('DB-11: outer transaction rollback leaves zero partial writes', () => {
    expect(() =>
      db.transaction(() => {
        db.run('INSERT INTO items (label) VALUES (?);', ['committed-if-bug']);
        throw new Error('simulated failure');
      }),
    ).toThrow('simulated failure');

    expect(db.all('SELECT label FROM items;')).toEqual([]);
  });

  it('DB-11: nested SAVEPOINT rollback undoes inner writes while preserving outer transaction', () => {
    db.transaction(() => {
      db.run('INSERT INTO items (label) VALUES (?);', ['outer-row']);

      expect(() =>
        db.transaction(() => {
          db.run('INSERT INTO items (label) VALUES (?);', ['inner-row']);
          throw new Error('inner boom');
        }),
      ).toThrow('inner boom');
    });

    expect(db.all<{ label: string }>('SELECT label FROM items;')).toEqual([
      { label: 'outer-row' },
    ]);
  });

  it('rejects async transaction callbacks and rolls back cleanly', () => {
    expect(() =>
      db.transaction(async () => {
        db.run('INSERT INTO items (label) VALUES (?);', ['async-row']);
      }),
    ).toThrow(TypeError);

    expect(db.all('SELECT label FROM items;')).toEqual([]);
  });
});

describe('StorageError mapping (DB-12 error classification)', () => {
  it('maps SQLite extended result codes and browser DOMException names to typed kinds', () => {
    const quotaErr = Object.assign(new Error('quota'), { name: 'QuotaExceededError' });
    expect(toStorageError(quotaErr).kind).toBe('full');

    const firefoxQuota = Object.assign(new Error('quota'), { name: 'NS_ERROR_DOM_QUOTA_REACHED' });
    expect(toStorageError(firefoxQuota).kind).toBe('full');

    const securityErr = Object.assign(new Error('blocked'), { name: 'SecurityError' });
    expect(toStorageError(securityErr).kind).toBe('unavailable');

    const ioErr = toStorageError({ resultCode: 10 }); // SQLITE_IOERR
    expect(ioErr.kind).toBe('unavailable');
    expect(ioErr.resultCode).toBe(10);
    expect(isFatalStorageError(ioErr)).toBe(true);

    const uniqueErr = toStorageError({ resultCode: SQLITE_CONSTRAINT_UNIQUE });
    expect(uniqueErr.kind).toBe('constraint');
    expect(isUniqueViolation(uniqueErr)).toBe(true);
    expect(isFatalStorageError(uniqueErr)).toBe(false);

    const corruptErr = toStorageError({ resultCode: 11 }); // SQLITE_CORRUPT
    expect(corruptErr.kind).toBe('other');
    expect(isFatalStorageError(corruptErr)).toBe(true);

    // Never double-wraps an existing StorageError
    expect(toStorageError(ioErr)).toBe(ioErr);
  });
});
