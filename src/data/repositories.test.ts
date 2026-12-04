// src/data/repositories.test.ts
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { isUniqueViolation } from '../db/errors';
import { migrate } from '../db/migrations';
import { seedMenuIfEmpty } from '../db/seed/menuSeed';
import { closeDatabase, openDatabase } from '../db/sqlite';
import type { MenuRepository, OrderRepository } from '../shared/contracts/repositories';
import { createFixedClock } from '../shared/utils/clock';
import {
  createCustomerOrderQueries,
  createMenuRepository,
  createOrderRepository,
} from './index';
import { createMockMenuRepository } from './mock/mockMenuRepository';
import { createMockOrderRepository } from './mock/mockOrderRepository';

const CREATED_AT = '2026-12-03T10:00:00.000Z';
const CONFIRMED_AT_1 = '2026-12-03T10:02:00.000Z';
const CONFIRMED_AT_2 = '2026-12-03T10:05:00.000Z';
const READY_AT = '2026-12-03T10:10:00.000Z';

interface RepoFixture {
  menuRepo: MenuRepository;
  orderRepo: OrderRepository;
  cleanup: () => void;
}

const BACKENDS: Array<{ name: string; setup: () => Promise<RepoFixture> }> = [
  {
    name: 'SQLite (in-memory)',
    async setup() {
      const { db } = await openDatabase('memory');
      migrate(db);
      seedMenuIfEmpty(db);
      const clock = createFixedClock(CREATED_AT);
      const menuRepo = createMenuRepository(db);
      const orderRepo = createOrderRepository(createCustomerOrderQueries(db, clock));
      return {
        menuRepo,
        orderRepo,
        cleanup: () => closeDatabase(),
      };
    },
  },
  {
    name: 'Mock (in-memory)',
    async setup() {
      const clock = createFixedClock(CREATED_AT);
      const menuRepo = createMockMenuRepository();
      const orderRepo = createMockOrderRepository(menuRepo, { clock });
      return {
        menuRepo,
        orderRepo,
        cleanup: () => {},
      };
    },
  },
];

describe.each(BACKENDS)('Repository contract parity — $name', ({ setup }) => {
  let menuRepo: MenuRepository;
  let orderRepo: OrderRepository;
  let cleanup: () => void;

  beforeEach(async () => {
    const fixture = await setup();
    menuRepo = fixture.menuRepo;
    orderRepo = fixture.orderRepo;
    cleanup = fixture.cleanup;
  });

  afterEach(() => {
    cleanup();
  });

  describe('MenuRepository', () => {
    it('lists all 7 seeded categories in sort order', () => {
      const categories = menuRepo.listCategories();
      expect(categories.map((c) => c.name)).toEqual([
        'One-Fruit Shakes',
        'Two-Fruit Shakes',
        'Seasonal Fruit Specials',
        'Four Seasons',
        'Dessert Shakes',
        'Coco Specials',
        'Fresh Fruit Juices',
      ]);
    });

    it('lists items belonging to a category and retrieves single items by id', () => {
      const [shakes] = menuRepo.listCategories();
      const items = menuRepo.listItems(shakes.id);
      expect(items.map((i) => i.name)).toEqual([
        'Mango',
        'Buko',
        'Carrot',
        'Melon',
        'Apple',
        'Banana',
        'Green Mango',
        'Watermelon',
        'Pineapple',
        'Lychee',
        'Sweet Corn',
        'Papaya',
      ]);

      const first = menuRepo.getItem(items[0].id);
      expect(first).toEqual(items[0]);
      expect(first?.priceCents).toBe(9900);
      expect(menuRepo.getItem(999_999)).toBeNull();
    });

    it('returns exact Fruitas base prices across all 7 categories', () => {
      const expectedByCategory: Record<string, number> = {
        'One-Fruit Shakes': 9900,
        'Two-Fruit Shakes': 9900,
        'Seasonal Fruit Specials': 9900,
        'Four Seasons': 9900,
        'Dessert Shakes': 11900,
        'Coco Specials': 9500,
        'Fresh Fruit Juices': 8500,
      };

      for (const category of menuRepo.listCategories()) {
        const items = menuRepo.listItems(category.id);
        expect(items.length).toBeGreaterThan(0);
        for (const item of items) {
          expect(item.priceCents).toBe(expectedByCategory[category.name]);
        }
      }
    });
  });

  describe('OrderRepository (customer queries)', () => {
    it('creates a draft, checks codeExists, and finds current draft', () => {
      expect(orderRepo.findCurrentDraft()).toBeNull();
      expect(orderRepo.codeExists('J34902')).toBe(false);

      const draft = orderRepo.createDraft('J34902');
      expect(draft.code).toBe('J34902');
      expect(draft.status).toBe('ORDERING');
      expect(draft.lines).toEqual([]);
      expect(draft.totalCents).toBe(0);
      expect(draft.createdAt).toBe(CREATED_AT);

      expect(orderRepo.codeExists('J34902')).toBe(true);
      expect(orderRepo.findCurrentDraft()).toEqual(draft);
      expect(orderRepo.findById(draft.id)).toEqual(draft);
    });

    it('throws UNIQUE StorageError on duplicate order code or second concurrent draft', () => {
      const draft = orderRepo.createDraft('G12094');

      // Second ORDERING draft rejected by one_draft rule
      let secondDraftErr: unknown = null;
      try {
        orderRepo.createDraft('K34593');
      } catch (e) {
        secondDraftErr = e;
      }
      expect(isUniqueViolation(secondDraftErr)).toBe(true);

      // Move first draft to PREPARING, then duplicate code must still fail
      orderRepo.updateStatus(draft.id, 'PREPARING', CONFIRMED_AT_1);

      let dupCodeErr: unknown = null;
      try {
        orderRepo.createDraft('G12094');
      } catch (e) {
        dupCodeErr = e;
      }
      expect(isUniqueViolation(dupCodeErr)).toBe(true);
    });

    it('adds, updates, and deletes order lines with hydrated item, category, and pricing totals', () => {
      const categories = menuRepo.listCategories();
      const [mango] = menuRepo.listItems(categories[0].id); // One-Fruit Shakes: 9900
      const [mangoGraham] = menuRepo.listItems(categories[4].id); // Dessert Shakes: 11900
      const draft = orderRepo.createDraft('A11111');

      orderRepo.setLineQuantity(draft.id, mango.id, 2);
      orderRepo.setLineQuantity(draft.id, mangoGraham.id, 1);

      let loaded = orderRepo.findById(draft.id);
      expect(loaded?.lines).toHaveLength(2);
      expect(loaded?.lines[0]).toMatchObject({
        menuItemId: mango.id,
        itemName: 'Mango',
        categoryName: 'One-Fruit Shakes',
        quantity: 2,
        preparedQty: 0,
        unitPriceCents: 9900,
        lineTotalCents: 19800,
      });
      expect(loaded?.lines[1]).toMatchObject({
        menuItemId: mangoGraham.id,
        itemName: 'Mango Graham',
        categoryName: 'Dessert Shakes',
        quantity: 1,
        preparedQty: 0,
        unitPriceCents: 11900,
        lineTotalCents: 11900,
      });
      expect(loaded?.totalCents).toBe(31700);

      // Update quantity
      orderRepo.setLineQuantity(draft.id, mango.id, 4);
      loaded = orderRepo.findById(draft.id);
      const mangoLine = loaded?.lines.find((l) => l.menuItemId === mango.id);
      expect(mangoLine?.quantity).toBe(4);
      expect(mangoLine?.lineTotalCents).toBe(39600);
      expect(loaded?.totalCents).toBe(51500);

      // Setting quantity to 0 removes the line and updates order total
      orderRepo.setLineQuantity(draft.id, mango.id, 0);
      loaded = orderRepo.findById(draft.id);
      expect(loaded?.lines).toHaveLength(1);
      expect(loaded?.lines[0].menuItemId).toBe(mangoGraham.id);
      expect(loaded?.totalCents).toBe(11900);
    });

    it('lists codesByStatus in chronological order and updates status timestamps', () => {
      const first = orderRepo.createDraft('B10001');
      orderRepo.updateStatus(first.id, 'PREPARING', CONFIRMED_AT_1);

      const second = orderRepo.createDraft('B10002');
      orderRepo.updateStatus(second.id, 'PREPARING', CONFIRMED_AT_2);

      expect(orderRepo.codesByStatus('PREPARING')).toEqual(['B10001', 'B10002']);
      expect(orderRepo.codesByStatus('READY')).toEqual([]);

      orderRepo.updateStatus(first.id, 'READY', READY_AT);
      expect(orderRepo.codesByStatus('PREPARING')).toEqual(['B10002']);
      expect(orderRepo.codesByStatus('READY')).toEqual(['B10001']);

      const readyOrder = orderRepo.findById(first.id);
      expect(readyOrder?.confirmedAt).toBe(CONFIRMED_AT_1);
      expect(readyOrder?.readyAt).toBe(READY_AT);
    });
  });
});

describe('SQLite price snapshot immutability', () => {
  afterEach(() => {
    closeDatabase();
  });

  it('preserves snapshotted unit_price_cents on existing order lines when menu_items.price_cents changes', async () => {
    const { db } = await openDatabase('memory');
    migrate(db);
    seedMenuIfEmpty(db);

    const menuRepo = createMenuRepository(db);
    const orderRepo = createOrderRepository(
      createCustomerOrderQueries(db, createFixedClock(CREATED_AT)),
    );

    const [shakes] = menuRepo.listCategories();
    const [mango] = menuRepo.listItems(shakes.id);
    const draft = orderRepo.createDraft('S10001');
    orderRepo.setLineQuantity(draft.id, mango.id, 2);

    // Change the catalog price in menu_items afterwards
    db.run('UPDATE menu_items SET price_cents = ? WHERE id = ?;', [14900, mango.id]);
    expect(menuRepo.getItem(mango.id)?.priceCents).toBe(14900);

    // Existing order line must retain its snapshotted price (9900), even after quantity update
    const beforeQtyChange = orderRepo.findById(draft.id);
    expect(beforeQtyChange?.lines[0].unitPriceCents).toBe(9900);
    expect(beforeQtyChange?.totalCents).toBe(19800);

    orderRepo.setLineQuantity(draft.id, mango.id, 3);
    const afterQtyChange = orderRepo.findById(draft.id);
    expect(afterQtyChange?.lines[0].unitPriceCents).toBe(9900);
    expect(afterQtyChange?.lines[0].lineTotalCents).toBe(29700);
    expect(afterQtyChange?.totalCents).toBe(29700);
  });
});
