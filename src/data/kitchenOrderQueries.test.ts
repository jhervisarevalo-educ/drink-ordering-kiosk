// src/data/kitchenOrderQueries.test.ts
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { Db } from '../db/database';
import { StorageError } from '../db/errors';
import { migrate } from '../db/migrations';
import { seedMenuIfEmpty } from '../db/seed/menuSeed';
import { closeDatabase, openDatabase } from '../db/sqlite';
import { createOrderWorkflow } from '../domain/orderWorkflow';
import type { Order } from '../shared/types/order';
import { createFixedClock } from '../shared/utils/clock';
import { createOrderRepository } from './index';
import { createKitchenOrderQueries } from './kitchenOrderQueries';
import { createMenuRepository } from './menuRepository';
import { createCustomerOrderQueries } from './orderRepository';

let db: Db;

function makePreparingOrder(
  code: string,
  confirmedAt: string,
  items: Array<{ menuItemId: number; quantity: number }>,
): Order {
  const createdAt = '2026-12-04T08:00:00.000Z';
  const orderRepo = createOrderRepository(
    createCustomerOrderQueries(db, createFixedClock(createdAt)),
    createKitchenOrderQueries(db),
  );
  const draft = orderRepo.createDraft(code);
  for (const item of items) {
    orderRepo.setLineQuantity(draft.id, item.menuItemId, item.quantity);
  }
  const workflow = createOrderWorkflow(db, orderRepo, createFixedClock(confirmedAt));
  const res = workflow.applyEvent(draft.id, 'confirm');
  if (!res.ok) throw new Error(`Failed to confirm test order ${code}`);
  return res.value;
}

beforeEach(async () => {
  const opened = await openDatabase('memory');
  db = opened.db;
  migrate(db);
  seedMenuIfEmpty(db);
});

afterEach(() => {
  closeDatabase();
});

describe('KitchenOrderQueries (SQLite)', () => {
  it('listByStatus returns PREPARING orders oldest confirmedAt first with hydrated lines and honors limit', () => {
    const menuRepo = createMenuRepository(db);
    const categories = menuRepo.listCategories();
    const shakes = menuRepo.listItems(categories[0].id);
    const juices = menuRepo.listItems(categories[3].id);

    // Insert out of chronological order to prove ORDER BY confirmed_at ASC
    makePreparingOrder('K00002', '2026-12-04T09:05:00.000Z', [
      { menuItemId: shakes[0].id, quantity: 2 },
    ]);
    makePreparingOrder('K00001', '2026-12-04T09:01:00.000Z', [
      { menuItemId: shakes[1].id, quantity: 1 },
      { menuItemId: juices[0].id, quantity: 3 },
    ]);
    makePreparingOrder('K00003', '2026-12-04T09:10:00.000Z', [
      { menuItemId: juices[1].id, quantity: 1 },
    ]);

    // Also add an ORDERING draft to prove listByStatus('PREPARING') ignores other states
    const customerQueries = createCustomerOrderQueries(db);
    customerQueries.createDraft('D99999');

    const kitchenQueries = createKitchenOrderQueries(db);
    const allPreparing = kitchenQueries.listByStatus('PREPARING');
    expect(allPreparing.map((o) => o.code)).toEqual(['K00001', 'K00002', 'K00003']);

    // Hydrated lines include real menu item + category names and snapshotted prices
    expect(allPreparing[0].lines).toEqual([
      expect.objectContaining({
        menuItemId: shakes[1].id,
        itemName: shakes[1].name,
        categoryName: categories[0].name,
        quantity: 1,
        preparedQty: 0,
        unitPriceCents: shakes[1].priceCents,
        lineTotalCents: shakes[1].priceCents * 1,
      }),
      expect.objectContaining({
        menuItemId: juices[0].id,
        itemName: juices[0].name,
        categoryName: categories[3].name,
        quantity: 3,
        preparedQty: 0,
        unitPriceCents: juices[0].priceCents,
        lineTotalCents: juices[0].priceCents * 3,
      }),
    ]);
    expect(allPreparing[0].totalCents).toBe(shakes[1].priceCents * 1 + juices[0].priceCents * 3);

    // Respects limit
    expect(kitchenQueries.listByStatus('PREPARING', { limit: 2 }).map((o) => o.code)).toEqual([
      'K00001',
      'K00002',
    ]);
    expect(kitchenQueries.listByStatus('PREPARING', { limit: 0 })).toEqual([]);
  });

  it('setLinePrepared persists prepared_qty and enforces CHECK bounds', () => {
    const menuRepo = createMenuRepository(db);
    const item = menuRepo.listItems(menuRepo.listCategories()[0].id)[0];

    const order = makePreparingOrder('K10001', '2026-12-04T09:00:00.000Z', [
      { menuItemId: item.id, quantity: 2 },
    ]);
    const lineId = order.lines[0].id;

    const kitchenQueries = createKitchenOrderQueries(db);
    kitchenQueries.setLinePrepared(lineId, 2);

    const reloaded = kitchenQueries.listByStatus('PREPARING')[0];
    expect(reloaded.lines[0].preparedQty).toBe(2);

    // Unchecking back to 0 works
    kitchenQueries.setLinePrepared(lineId, 0);
    expect(kitchenQueries.listByStatus('PREPARING')[0].lines[0].preparedQty).toBe(0);

    // Exceeding quantity violates SQLite CHECK (prepared_qty BETWEEN 0 AND quantity)
    let caught: unknown = null;
    try {
      kitchenQueries.setLinePrepared(lineId, 3);
    } catch (e) {
      caught = e;
    }
    expect(caught).toBeInstanceOf(StorageError);
    expect((caught as StorageError).kind).toBe('constraint');
  });

  it('aggregateByStatus sums quantities across all PREPARING orders grouped by category and item', () => {
    const menuRepo = createMenuRepository(db);
    const categories = menuRepo.listCategories();
    const mangoShake = menuRepo.listItems(categories[0].id)[0]; // One-Fruit Shakes -> Mango
    const bukoShake = menuRepo.listItems(categories[0].id)[1];  // One-Fruit Shakes -> Buko
    const autumn = menuRepo.listItems(categories[3].id)[2];     // Four Seasons -> Autumn

    makePreparingOrder('K20001', '2026-12-04T09:00:00.000Z', [
      { menuItemId: mangoShake.id, quantity: 2 },
      { menuItemId: autumn.id, quantity: 1 },
    ]);
    makePreparingOrder('K20002', '2026-12-04T09:02:00.000Z', [
      { menuItemId: mangoShake.id, quantity: 3 },
      { menuItemId: bukoShake.id, quantity: 1 },
    ]);

    // READY order must NOT be included in PREPARING totals
    const readyCandidate = makePreparingOrder('K20003', '2026-12-04T09:03:00.000Z', [
      { menuItemId: mangoShake.id, quantity: 10 },
    ]);
    const fullRepo = createOrderRepository(
      createCustomerOrderQueries(db),
      createKitchenOrderQueries(db),
    );
    createOrderWorkflow(db, fullRepo, createFixedClock('2026-12-04T09:04:00.000Z')).applyEvent(
      readyCandidate.id,
      'approve',
    );

    const totals = createKitchenOrderQueries(db).aggregateByStatus('PREPARING');
    expect(totals).toEqual([
      { categoryName: categories[0].name, itemName: mangoShake.name, totalQuantity: 5 },
      { categoryName: categories[0].name, itemName: bukoShake.name, totalQuantity: 1 },
      { categoryName: categories[3].name, itemName: autumn.name, totalQuantity: 1 },
    ]);
  });
});
