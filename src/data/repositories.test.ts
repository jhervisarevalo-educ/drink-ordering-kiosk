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
      expect(menuRepo.getItem(999_999)).toBeNull();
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

    it('adds, updates, and deletes order lines with hydrated item and category names', () => {
      const [shakes] = menuRepo.listCategories();
      const [mango, buko] = menuRepo.listItems(shakes.id);
      const draft = orderRepo.createDraft('A11111');

      orderRepo.setLineQuantity(draft.id, mango.id, 2);
      orderRepo.setLineQuantity(draft.id, buko.id, 1);

      let loaded = orderRepo.findById(draft.id);
      expect(loaded?.lines).toHaveLength(2);
      expect(loaded?.lines[0]).toMatchObject({
        menuItemId: mango.id,
        itemName: 'Mango',
        categoryName: 'One-Fruit Shakes',
        quantity: 2,
        preparedQty: 0,
      });

      // Update quantity
      orderRepo.setLineQuantity(draft.id, mango.id, 4);
      loaded = orderRepo.findById(draft.id);
      expect(loaded?.lines.find((l) => l.menuItemId === mango.id)?.quantity).toBe(4);

      // Setting quantity to 0 removes the line
      orderRepo.setLineQuantity(draft.id, mango.id, 0);
      loaded = orderRepo.findById(draft.id);
      expect(loaded?.lines).toHaveLength(1);
      expect(loaded?.lines[0].menuItemId).toBe(buko.id);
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
