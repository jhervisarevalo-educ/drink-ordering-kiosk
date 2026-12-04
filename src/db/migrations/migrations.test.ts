// src/db/migrations/migrations.test.ts
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { openDatabase, closeDatabase } from '../sqlite';
import { StorageError } from '../errors';
import type { Db } from '../database';
import { migrate, type Migration } from './index';
import { migration001 } from './001_init';
import { seedMenuIfEmpty } from '../seed/menuSeed';

const NOW = '2026-11-25T00:00:00.000Z'; // created_at

let db: Db;

// every test gets a brand new in-memory database
beforeEach(async () => {
  const result = await openDatabase('memory');
  db = result.db;
});

afterEach(() => {
  closeDatabase();
});

// Runs fn and asserts that it throws a StorageError of kind 'constraint'.
// If fn does NOT throw, the test fails with a clear message.
function expectConstraintError(fn: () => unknown): void {
  let caught: unknown = null;
  try {
    fn();
  } catch (e) {
    caught = e;
  }
  expect(caught, 'expected a constraint error, but nothing was thrown').not.toBeNull();
  expect(caught).toBeInstanceOf(StorageError);
  expect((caught as StorageError).kind).toBe('constraint');
}

function insertMenuItem(name = 'test_item'): number {
  const categoryId = db.run(
    'INSERT INTO menu_categories (name, image_path, sort_order) VALUES (?, ?, ?)',
    [`cat_${name}`, 'test_path', 1]
  ).lastInsertedId;
 
  return db.run(
    'INSERT INTO menu_items (category_id, name, image_path, sort_order) VALUES (?, ?, ?, ?)',
    [categoryId, name, 'test_path', 1]
  ).lastInsertedId;
}

function insertOrder(code: string, status = 'ORDERING'): number {
  const orderId = db.run(
    "INSERT INTO orders (order_code, status, created_at) VALUES (?, ?, ?)",
    [code, status, NOW]
  ).lastInsertedId;

  return orderId;
}

function insertLine(
  orderId: number, menuItemId: number, quantity: number, preparedQty = 0
): void {
  db.run(
    'INSERT INTO order_items (order_id, menu_item_id, quantity, prepared_qty) VALUES (?, ?, ?, ?)',
    [orderId, menuItemId, quantity, preparedQty]
  );
}

describe('migration 001: schema', () => {
  it('fresh database ends up with 5 tables, the idx_one_status_per_order index, and user_version 2', () => {
    migrate(db);

    const tables = db.
      all<{ name: string }>(
        "SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%';"
      )
      .map((r) => r.name)
      .sort();
    expect(tables).toEqual(
      ['menu_categories', 'menu_items', 'orders', 'order_items', 'staff_users'].sort()
    );

    const indexes = db.all<{ name: string }>(
      "SELECT name FROM sqlite_master WHERE type = 'index' AND name = 'idx_one_status_per_order';"
    );
    expect(indexes).toHaveLength(1);
    expect(db.getUserVersion()).toBe(2);
  });

  it('enforces foreign keys', () => {
    migrate(db);
    const itemId = insertMenuItem();

    // sanity check: if foreign key were off 
    const pragma = db.one<{ foreign_keys: number }>('PRAGMA foreign_keys;'); // must be foreign_keys
    expect(pragma?.foreign_keys).toBe(1);

    // order 9999 does not exists
    expectConstraintError(() => insertLine(9999, itemId, 1));
  });

  it('CHECK constraints reject a bad status and a bad quantity', () => {
    migrate(db);
    const itemId = insertMenuItem();
    const orderId = insertOrder('A00001');

    // Control: a valid order_items row inserts fine
    expect(() => insertLine(orderId, itemId, 2)).not.toThrow();

    // Bad order status
    expectConstraintError(() => insertOrder('A00002', 'BOGUS'));

    // Quantity <= 0 (use a separate order so UNIQUE(order_id, menu_item_id) isn't what triggers)
    const orderId2 = insertOrder('A00003', 'PREPARING');
    expectConstraintError(() => insertLine(orderId2, itemId, 0));

    // prepared_qty > quantity
    const orderId3 = insertOrder('A00004', 'PREPARING');
    expectConstraintError(() => insertLine(orderId3, itemId, 2, 3));
  });

  it('one_draft allows only one ORDERING order at a time', () => {
    migrate(db);
    const firstId = insertOrder('A00001');

    // Second ORDERING order is rejected by partial unique index
    expectConstraintError(() => insertOrder('A00002'));

    // A PREPARING order is still allowed alongside the draft
    expect(() => insertOrder('A00003', 'PREPARING')).not.toThrow();

    // Moving the first order out of ORDERING frees the draft slot
    db.run("UPDATE orders SET status = 'PREPARING' WHERE id = ?", [firstId]);
    expect(() => insertOrder('A00004')).not.toThrow();
  });
});

describe('migrate(): idempotency and failure handling', () => {
  it('running migrate() twice is idempotent', () => {
    migrate(db);
    expect(() => migrate(db)).not.toThrow();
    expect(db.getUserVersion()).toBe(2);
  });

  it('a migration that throws leaves user_version at 0 and no partial tables', () => {
    const fakeList: Migration[] = [
      {
        version: 1,
        up(d: Db): void {
          d.exec('CREATE TABLE half_done (x INTEGER);');
          throw new Error('boom');
        },
      },
    ];

    expect(() => migrate(db, fakeList)).toThrow('boom');
    expect(db.getUserVersion()).toBe(0);

    const tables = db
      .all<{ name: string }>("SELECT name FROM sqlite_master WHERE type = 'table' AND name = 'half_done';")
      .map((r) => r.name);
    expect(tables).toEqual([]);
  });

  it('if migration 2 fails, migration 1 stays applied', () => {
    const fakeList: Migration[] = [
      {
        version: 1,
        up(d: Db): void {
          d.exec('CREATE TABLE one (x INTEGER);');
        },
      },
      {
        version: 2,
        up(d: Db): void {
          d.exec('CREATE TABLE two (x INTEGER);');
          throw new Error('v2 boom');
        },
      },
    ];

    expect(() => migrate(db, fakeList)).toThrow('v2 boom');
    expect(db.getUserVersion()).toBe(1);

    const tables = db
      .all<{ name: string }>("SELECT name FROM sqlite_master WHERE type = 'table' AND name IN ('one', 'two');")
      .map((r) => r.name);
    expect(tables).toEqual(['one']);
  });

  it('refuses a bad migration list before touching the database', () => {
    const badList: Migration[] = [
      { version: 1, up(): void {} },
      { version: 1, up(): void {} },
    ];

    expect(() => migrate(db, badList)).toThrow();
    expect(db.getUserVersion()).toBe(0);
  });

  it('refuses a database newer than the code', () => {
    db.setUserVersion(5);
    expect(() => migrate(db)).toThrow();
  });
});

describe('seedMenuIfEmpty(): idempotency (DB-09)', () => {
  it('seeds 7 categories and 40 items once and skips duplicates on second run', () => {
    migrate(db);
    seedMenuIfEmpty(db);

    const catCount1 = db.one<{ count: number }>('SELECT COUNT(*) AS count FROM menu_categories;')?.count;
    const itemCount1 = db.one<{ count: number }>('SELECT COUNT(*) AS count FROM menu_items;')?.count;
    expect(catCount1).toBe(7);
    expect(itemCount1).toBe(40);

    // Second run must be a no-op
    expect(() => seedMenuIfEmpty(db)).not.toThrow();

    const catCount2 = db.one<{ count: number }>('SELECT COUNT(*) AS count FROM menu_categories;')?.count;
    const itemCount2 = db.one<{ count: number }>('SELECT COUNT(*) AS count FROM menu_items;')?.count;
    expect(catCount2).toBe(7);
    expect(itemCount2).toBe(40);
  });
});

describe('migration 002: prices and v1 -> v2 upgrade backfill', () => {
  it('rejects negative menu_items.price_cents and negative order_items.unit_price_cents via CHECK constraints', () => {
    migrate(db);

    const categoryId = db.run(
      'INSERT INTO menu_categories (name, image_path, sort_order) VALUES (?, ?, ?)',
      ['Test Category', null, 0],
    ).lastInsertedId;

    expectConstraintError(() =>
      db.run(
        'INSERT INTO menu_items (category_id, name, image_path, sort_order, price_cents) VALUES (?, ?, ?, ?, ?)',
        [categoryId, 'Negative Item', null, 0, -1],
      ),
    );

    const itemId = db.run(
      'INSERT INTO menu_items (category_id, name, image_path, sort_order, price_cents) VALUES (?, ?, ?, ?, ?)',
      [categoryId, 'Valid Item', null, 0, 9900],
    ).lastInsertedId;
    const orderId = insertOrder('P00001');

    expectConstraintError(() =>
      db.run(
        'INSERT INTO order_items (order_id, menu_item_id, quantity, prepared_qty, unit_price_cents) VALUES (?, ?, ?, ?, ?)',
        [orderId, itemId, 1, 0, -50],
      ),
    );
  });

  it('seeds all 40 Fruitas menu items with exact category base prices', () => {
    migrate(db);
    seedMenuIfEmpty(db);

    const rows = db.all<{ category_name: string; price_cents: number }>(
      `SELECT mc.name AS category_name, mi.price_cents
       FROM menu_items mi
       JOIN menu_categories mc ON mc.id = mi.category_id;`,
    );
    expect(rows).toHaveLength(40);

    const expectedByCategory: Record<string, number> = {
      'One-Fruit Shakes': 9900,
      'Two-Fruit Shakes': 9900,
      'Seasonal Fruit Specials': 9900,
      'Four Seasons': 9900,
      'Dessert Shakes': 11900,
      'Coco Specials': 9500,
      'Fresh Fruit Juices': 8500,
    };

    for (const row of rows) {
      expect(row.price_cents).toBe(expectedByCategory[row.category_name]);
    }
  });

  it('upgrades a v1 database with existing menu and order_items rows and backfills missing prices', () => {
    // 1. Start at v1 only
    migrate(db, [migration001]);
    expect(db.getUserVersion()).toBe(1);

    const catId = db.run(
      'INSERT INTO menu_categories (name, image_path, sort_order) VALUES (?, ?, ?)',
      ['Dessert Shakes', null, 0],
    ).lastInsertedId;
    const itemId = db.run(
      'INSERT INTO menu_items (category_id, name, image_path, sort_order) VALUES (?, ?, ?, ?)',
      [catId, 'Mango Graham', null, 0],
    ).lastInsertedId;
    const orderId = insertOrder('V10001', 'PREPARING');
    insertLine(orderId, itemId, 2, 0);

    // 2. Run full migrate (applies 002) + seedMenuIfEmpty (runs backfill)
    migrate(db);
    expect(db.getUserVersion()).toBe(2);
    seedMenuIfEmpty(db);

    const itemRow = db.one<{ price_cents: number; image_path: string | null }>(
      'SELECT price_cents, image_path FROM menu_items WHERE id = ?;',
      [itemId],
    );
    expect(itemRow).toEqual({
      price_cents: 11900,
      image_path: '/images/menu/dessert-mango-graham.jpg',
    });

    const lineRow = db.one<{ unit_price_cents: number }>(
      'SELECT unit_price_cents FROM order_items WHERE order_id = ? AND menu_item_id = ?;',
      [orderId, itemId],
    );
    expect(lineRow?.unit_price_cents).toBe(11900);
  });

  it('auto-upgrades a legacy 4-category v1 database (no orders) to the 7 Fruitas categories with images and prices', () => {
    migrate(db, [migration001]);

    const legacySeed = [
      { name: 'Shakes', items: ['Mango', 'Buko'] },
      { name: 'Season Fruit Specials', items: ['Avocado'] },
      { name: 'Fresh Fruit Desserts', items: ['Buko Fruit Salad'] },
      { name: 'Ready-To-Drink Juices', items: ['Calamansi'] },
    ];
    legacySeed.forEach((cat, idx) => {
      const catId = db.run(
        'INSERT INTO menu_categories (name, image_path, sort_order) VALUES (?, ?, ?);',
        [cat.name, null, idx],
      ).lastInsertedId;
      cat.items.forEach((itemName, itemIdx) => {
        db.run(
          'INSERT INTO menu_items (category_id, name, image_path, sort_order) VALUES (?, ?, ?, ?);',
          [catId, itemName, null, itemIdx],
        );
      });
    });

    migrate(db);
    seedMenuIfEmpty(db);

    const categories = db.all<{ name: string; image_path: string | null }>(
      'SELECT name, image_path FROM menu_categories ORDER BY sort_order ASC;',
    );
    expect(categories).toHaveLength(7);
    expect(categories.every((c) => c.image_path?.startsWith('/images/menu/'))).toBe(true);
    expect(categories.map((c) => c.name)).not.toContain('Shakes');
    expect(categories.map((c) => c.name)).not.toContain('Fresh Fruit Desserts');

    const items = db.all<{ name: string; image_path: string | null; price_cents: number }>(
      'SELECT name, image_path, price_cents FROM menu_items;',
    );
    expect(items).toHaveLength(40);
    expect(items.every((i) => i.image_path?.startsWith('/images/menu/') && i.price_cents > 0)).toBe(true);
  });

  it('preserves FK integrity when upgrading a legacy database that has an order referencing a legacy item', () => {
    migrate(db, [migration001]);

    const legacyDessertCatId = db.run(
      'INSERT INTO menu_categories (name, image_path, sort_order) VALUES (?, ?, ?);',
      ['Fresh Fruit Desserts', null, 0],
    ).lastInsertedId;
    const referencedItemId = db.run(
      'INSERT INTO menu_items (category_id, name, image_path, sort_order) VALUES (?, ?, ?, ?);',
      [legacyDessertCatId, 'El Presidente', null, 0],
    ).lastInsertedId;
    db.run(
      'INSERT INTO menu_items (category_id, name, image_path, sort_order) VALUES (?, ?, ?, ?);',
      [legacyDessertCatId, 'Buko Fruit Salad', null, 1],
    );
    const unusedLegacyCatId = db.run(
      'INSERT INTO menu_categories (name, image_path, sort_order) VALUES (?, ?, ?);',
      ['Shakes', null, 1],
    ).lastInsertedId;
    db.run(
      'INSERT INTO menu_items (category_id, name, image_path, sort_order) VALUES (?, ?, ?, ?);',
      [unusedLegacyCatId, 'Mango', null, 0],
    );

    const orderId = insertOrder('LEG001', 'PREPARING');
    insertLine(orderId, referencedItemId, 1, 0);

    migrate(db);
    expect(() => seedMenuIfEmpty(db)).not.toThrow();

    // All 7 Fruitas categories and 40 priced items are present
    const fruitasItems = db.all<{ id: number }>(
      "SELECT id FROM menu_items WHERE image_path LIKE '/images/menu/%' AND price_cents > 0;",
    );
    expect(fruitasItems).toHaveLength(40);

    // Unused legacy category & item removed, referenced item preserved without breaking FK
    const remainingLegacyCats = db
      .all<{ name: string }>(
        "SELECT name FROM menu_categories WHERE name IN ('Shakes', 'Fresh Fruit Desserts');",
      )
      .map((r) => r.name);
    expect(remainingLegacyCats).toEqual(['Fresh Fruit Desserts']);

    const remainingLegacyItems = db
      .all<{ name: string }>('SELECT name FROM menu_items WHERE category_id = ?;', [legacyDessertCatId])
      .map((r) => r.name);
    expect(remainingLegacyItems).toEqual(['El Presidente']);
  });
});
