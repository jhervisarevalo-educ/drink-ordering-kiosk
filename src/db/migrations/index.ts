// src/db/migrations/index.ts
import type { Db } from '../database';
import { migration001 } from './001_init';
import { migration002 } from './002_add_prices';

export interface Migration {
  version: number;  // PRAGMA user_version 1, 2, 3...
  up(db: Db): void;
}

// all migrations in order
export const MIGRATIONS: Migration[] = [
  migration001,
  migration002,
];


function assertMigrationsValid(migrations: Migration[]): void {
  for(let i = 0; i < migrations.length; i++) {
    const expected = i + 1;
    const actual   = migrations[i].version;
    if(actual !== expected) {
      // example: [001, 003] output: position 1 has version 3, expected 2.
      throw new Error(
        `Invalid migration list: position ${i} has version ${actual}, expected ${expected}`
      );
    }
  }
}

export function migrate(db: Db, migrations: Migration[] = MIGRATIONS): void {
  assertMigrationsValid(migrations);

  const current = db.getUserVersion();
  const latest  = migrations.length;

  if(current > latest) {
    throw new Error(
      `Database version ${current} is newer than latest known migration (${latest}).`
    );
  }

  for(const m of migrations) {
    if (m.version <= current)
      continue;

    db.transaction(() => {
      m.up(db);
      db.setUserVersion(m.version);
    })
  }
}
