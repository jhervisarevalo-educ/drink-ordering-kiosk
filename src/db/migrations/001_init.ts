// src/db/migrations/001_init.ts
import type { Migration } from './index';
import type { Db } from '../database';

export const migration001: Migration = {
  version: 1,

  up(db: Db): void {
    db.exec(`
      CREATE TABLE IF NOT EXISTS menu_categories (
        id         INTEGER PRIMARY KEY,
        name       TEXT NOT NULL UNIQUE,
        image_path TEXT,
        sort_order INTEGER NOT NULL DEFAULT 0
      );

      CREATE TABLE IF NOT EXISTS menu_items (
        id          INTEGER PRIMARY KEY,
        category_id INTEGER NOT NULL,
        name        TEXT NOT NULL,
        image_path  TEXT,
        sort_order  INTEGER NOT NULL DEFAULT 0,
        FOREIGN KEY (category_id) REFERENCES menu_categories (id),
        UNIQUE (category_id, name)
      );

      CREATE TABLE IF NOT EXISTS orders (
        id            INTEGER PRIMARY KEY AUTOINCREMENT,
        order_code    TEXT NOT NULL UNIQUE,
        status        TEXT NOT NULL DEFAULT 'ORDERING'
                      CHECK (status IN 
                        ('ORDERING', 'PREPARING', 'READY', 'PICKED_UP', 'CANCELLED')
                      ),
        created_at    TEXT NOT NULL,
        confirmed_at  TEXT,
        ready_at      TEXT,
        picked_up_at  TEXT,
        cancelled_at  TEXT
      );

      CREATE UNIQUE INDEX IF NOT EXISTS idx_one_status_per_order
      ON orders (status)
      WHERE status = 'ORDERING';

      CREATE TABLE IF NOT EXISTS order_items (
        id            INTEGER PRIMARY KEY,
        order_id      INTEGER NOT NULL,
        menu_item_id  INTEGER NOT NULL,
        quantity      INTEGER NOT NULL CHECK (quantity > 0),
        prepared_qty  INTEGER NOT NULL DEFAULT 0 CHECK (prepared_qty BETWEEN 0 AND quantity),
        FOREIGN KEY (order_id)     REFERENCES orders     (id) ON DELETE CASCADE,
        FOREIGN KEY (menu_item_id) REFERENCES menu_items (id),
        UNIQUE (order_id, menu_item_id)
      );

      CREATE TABLE IF NOT EXISTS staff_users (
        id             INTEGER PRIMARY KEY,
        username       TEXT NOT NULL UNIQUE COLLATE NOCASE,
        password_hash  TEXT NOT NULL,
        password_salt  TEXT NOT NULL,
        kdf_iterations INTEGER NOT NULL,
        role           TEXT NOT NULL,
        created_at     TEXT NOT NULL
      );
    `);
  },
};
