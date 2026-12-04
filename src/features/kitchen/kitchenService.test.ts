// src/features/kitchen/kitchenService.test.ts
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createOrderRepository } from '../../data';
import { createKitchenOrderQueries } from '../../data/kitchenOrderQueries';
import { createMenuRepository } from '../../data/menuRepository';
import { createCustomerOrderQueries } from '../../data/orderRepository';
import type { Db } from '../../db/database';
import { migrate } from '../../db/migrations';
import { seedMenuIfEmpty } from '../../db/seed/menuSeed';
import { closeDatabase, openDatabase } from '../../db/sqlite';
import { createOrderWorkflow } from '../../domain/orderWorkflow';
import type { Order } from '../../shared/types/order';
import { createFixedClock } from '../../shared/utils/clock';
import { createKitchenService } from './kitchenService';

const CREATED_AT = '2026-12-04T08:00:00.000Z';
const APPROVED_AT = '2026-12-04T09:30:00.000Z';

let db: Db;

function setup() {
  const menuRepo = createMenuRepository(db);
  const orderRepo = createOrderRepository(
    createCustomerOrderQueries(db, createFixedClock(CREATED_AT)),
    createKitchenOrderQueries(db),
  );
  const orderWorkflow = createOrderWorkflow(db, orderRepo, createFixedClock(APPROVED_AT));
  const kitchen = createKitchenService({ orderRepo, orderWorkflow });
  return { menuRepo, orderRepo, orderWorkflow, kitchen };
}

function createPreparingOrder(
  code: string,
  confirmedAt: string,
  items: Array<{ menuItemId: number; quantity: number }>,
): Order {
  const orderRepo = createOrderRepository(
    createCustomerOrderQueries(db, createFixedClock(CREATED_AT)),
    createKitchenOrderQueries(db),
  );
  const draft = orderRepo.createDraft(code);
  for (const item of items) {
    orderRepo.setLineQuantity(draft.id, item.menuItemId, item.quantity);
  }
  const res = createOrderWorkflow(db, orderRepo, createFixedClock(confirmedAt)).applyEvent(
    draft.id,
    'confirm',
  );
  if (!res.ok) throw new Error(`Setup failed for ${code}`);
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

describe('KitchenService (KI-01 .. KI-06)', () => {
  it('KI-01 & KI-02: lists only PREPARING orders oldest confirmedAt first, capped at limit (6)', () => {
    const { menuRepo, kitchen } = setup();
    const item = menuRepo.listItems(menuRepo.listCategories()[0].id)[0];

    // Create 8 PREPARING orders with distinct confirmedAt timestamps
    for (let i = 8; i >= 1; i--) {
      const minute = String(i).padStart(2, '0');
      createPreparingOrder(`K0000${i}`, `2026-12-04T09:${minute}:00.000Z`, [
        { menuItemId: item.id, quantity: 1 },
      ]);
    }

    const tickets = kitchen.listTickets(6);
    expect(tickets).toHaveLength(6);
    expect(tickets.map((t) => t.code)).toEqual([
      'K00001',
      'K00002',
      'K00003',
      'K00004',
      'K00005',
      'K00006',
    ]);
    // KI-02: confirmedAt timestamp is preserved for elapsed timer
    expect(tickets[0].confirmedAt).toBe('2026-12-04T09:01:00.000Z');
    expect(kitchen.listTickets(0)).toEqual([]);
  });

  it('KI-03: setLinePrepared persists progress, validates bounds, and approve requires all lines checked', () => {
    const { menuRepo, kitchen } = setup();
    const items = menuRepo.listItems(menuRepo.listCategories()[0].id);

    const order = createPreparingOrder('K30001', '2026-12-04T09:00:00.000Z', [
      { menuItemId: items[0].id, quantity: 2 },
      { menuItemId: items[1].id, quantity: 1 },
    ]);

    // Unchecked order cannot be approved
    const beforeCheck = kitchen.approve(order.id);
    expect(beforeCheck.ok).toBe(false);
    if (!beforeCheck.ok) {
      expect(beforeCheck.error.code).toBe('ITEMS_INCOMPLETE');
    }

    // Invalid quantities rejected cleanly with INVALID_INPUT
    expect(kitchen.setLinePrepared(order.lines[0].id, -1).ok).toBe(false);
    expect(kitchen.setLinePrepared(order.lines[0].id, 99).ok).toBe(false);
    expect(kitchen.setLinePrepared(order.lines[0].id, 1.5).ok).toBe(false);

    // Check first line only -> still incomplete
    expect(kitchen.setLinePrepared(order.lines[0].id, 2)).toEqual({ ok: true, value: undefined });
    const partial = kitchen.approve(order.id);
    expect(partial.ok).toBe(false);
    if (!partial.ok) {
      expect(partial.error.code).toBe('ITEMS_INCOMPLETE');
    }

    // Check second line -> persists across fresh read (simulating refresh)
    expect(kitchen.setLinePrepared(order.lines[1].id, 1)).toEqual({ ok: true, value: undefined });
    const refreshed = setup().kitchen.listTickets(6)[0];
    expect(refreshed.lines.map((l) => l.preparedQty)).toEqual([2, 1]);
  });

  it('KI-04: approving a fully checked PREPARING order moves it to READY and Now Serving', () => {
    const { menuRepo, orderRepo, kitchen } = setup();
    const item = menuRepo.listItems(menuRepo.listCategories()[0].id)[0];

    const order = createPreparingOrder('K40001', '2026-12-04T09:00:00.000Z', [
      { menuItemId: item.id, quantity: 2 },
    ]);
    kitchen.setLinePrepared(order.lines[0].id, 2);

    const approved = kitchen.approve(order.id);
    expect(approved.ok).toBe(true);
    if (approved.ok) {
      expect(approved.value.status).toBe('READY');
      expect(approved.value.readyAt).toBe(APPROVED_AT);
    }

    // Leaves Kitchen board and appears in Now Serving (READY)
    expect(kitchen.listTickets(6)).toEqual([]);
    expect(orderRepo.codesByStatus('READY')).toEqual(['K40001']);
  });

  it('KI-05: approving a non-PREPARING order or approving twice returns NOT_ALLOWED and leaves DB unchanged', () => {
    const { menuRepo, orderRepo, kitchen } = setup();
    const item = menuRepo.listItems(menuRepo.listCategories()[0].id)[0];

    // 1. Draft (ORDERING) -> NOT_ALLOWED (even though lines are unchecked!)
    const draft = orderRepo.createDraft('D50001');
    orderRepo.setLineQuantity(draft.id, item.id, 1);
    const approveDraft = kitchen.approve(draft.id);
    expect(approveDraft).toEqual({
      ok: false,
      error: { code: 'NOT_ALLOWED', message: 'Action not allowed.' },
    });
    expect(orderRepo.findById(draft.id)?.status).toBe('ORDERING');

    // Move draft out of ORDERING so we can create another order
    createOrderWorkflow(db, orderRepo, createFixedClock('2026-12-04T09:00:00.000Z')).applyEvent(
      draft.id,
      'cancel',
    );

    // 2. Approving twice -> second approve returns NOT_ALLOWED
    const order = createPreparingOrder('K50002', '2026-12-04T09:05:00.000Z', [
      { menuItemId: item.id, quantity: 1 },
    ]);
    kitchen.setLinePrepared(order.lines[0].id, 1);
    expect(kitchen.approve(order.id).ok).toBe(true);

    const secondApprove = kitchen.approve(order.id);
    expect(secondApprove).toEqual({
      ok: false,
      error: { code: 'NOT_ALLOWED', message: 'Action not allowed.' },
    });
    expect(orderRepo.findById(order.id)?.status).toBe('READY');

    // 3. Unknown order -> NOT_FOUND
    const missing = kitchen.approve(99999);
    expect(missing.ok).toBe(false);
    if (!missing.ok) {
      expect(missing.error.code).toBe('NOT_FOUND');
    }
  });

  it('KI-06: getProductTotals matches sums across PREPARING orders and drops approved orders', () => {
    const { menuRepo, kitchen } = setup();
    const categories = menuRepo.listCategories();
    const mango = menuRepo.listItems(categories[0].id)[0];
    const haloHalo = menuRepo.listItems(categories[2].id)[1];

    const o1 = createPreparingOrder('K60001', '2026-12-04T09:00:00.000Z', [
      { menuItemId: mango.id, quantity: 2 },
      { menuItemId: haloHalo.id, quantity: 1 },
    ]);
    createPreparingOrder('K60002', '2026-12-04T09:02:00.000Z', [
      { menuItemId: mango.id, quantity: 3 },
    ]);

    expect(kitchen.getProductTotals()).toEqual([
      { categoryName: categories[0].name, itemName: mango.name, totalQuantity: 5 },
      { categoryName: categories[2].name, itemName: haloHalo.name, totalQuantity: 1 },
    ]);

    // After approving o1, only o2 remains in totals
    kitchen.setLinePrepared(o1.lines[0].id, 2);
    kitchen.setLinePrepared(o1.lines[1].id, 1);
    expect(kitchen.approve(o1.id).ok).toBe(true);

    expect(kitchen.getProductTotals()).toEqual([
      { categoryName: categories[0].name, itemName: mango.name, totalQuantity: 3 },
    ]);
  });

  it('KI-07: cancelling a PREPARING order moves it to CANCELLED, clears it from board & totals, and rejects READY', () => {
    const { menuRepo, orderRepo, kitchen } = setup();
    const item = menuRepo.listItems(menuRepo.listCategories()[0].id)[0];

    const order = createPreparingOrder('K70001', '2026-12-04T09:00:00.000Z', [
      { menuItemId: item.id, quantity: 2 },
    ]);

    const cancelled = kitchen.cancel(order.id);
    expect(cancelled.ok).toBe(true);
    if (cancelled.ok) {
      expect(cancelled.value.status).toBe('CANCELLED');
      expect(cancelled.value.cancelledAt).toBe(APPROVED_AT);
    }
    expect(kitchen.listTickets(6)).toEqual([]);
    expect(kitchen.getProductTotals()).toEqual([]);

    // READY order cannot be cancelled through the DFA
    const readyOrder = createPreparingOrder('K70002', '2026-12-04T09:05:00.000Z', [
      { menuItemId: item.id, quantity: 1 },
    ]);
    kitchen.setLinePrepared(readyOrder.lines[0].id, 1);
    expect(kitchen.approve(readyOrder.id).ok).toBe(true);

    const cancelReady = kitchen.cancel(readyOrder.id);
    expect(cancelReady).toEqual({
      ok: false,
      error: { code: 'NOT_ALLOWED', message: 'Action not allowed.' },
    });
    expect(orderRepo.findById(readyOrder.id)?.status).toBe('READY');
  });
});
