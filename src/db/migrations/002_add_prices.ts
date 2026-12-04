// src/db/migrations/002_add_prices.ts
import type { Db } from '../database';
import type { Migration } from './index';

export const migration002: Migration = {
  version: 2,

  up(db: Db): void {
    db.exec(`
      ALTER TABLE menu_items
      ADD COLUMN price_cents INTEGER NOT NULL DEFAULT 0 CHECK (price_cents >= 0);

      ALTER TABLE order_items
      ADD COLUMN unit_price_cents INTEGER NOT NULL DEFAULT 0 CHECK (unit_price_cents >= 0);
    `);
  },
};
