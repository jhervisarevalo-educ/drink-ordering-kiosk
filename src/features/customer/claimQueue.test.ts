// src/features/customer/claimQueue.test.ts
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createRealServices } from '../../app/services';
import type { Db } from '../../db/database';
import { migrate } from '../../db/migrations';
import { seedMenuIfEmpty } from '../../db/seed/menuSeed';
import { closeDatabase, openDatabase } from '../../db/sqlite';

let db: Db;
let nowMs = Date.parse('2026-12-04T10:00:00.000Z');

const steppingClock = {
  nowIso: () => {
    nowMs += 1000;
    return new Date(nowMs).toISOString();
  },
};

beforeEach(async () => {
  const opened = await openDatabase('memory');
  db = opened.db;
  migrate(db);
  seedMenuIfEmpty(db);
});

afterEach(() => {
  closeDatabase();
});

describe('FIFO Claim Drink QR queue flow', () => {
  it('shows no ready order during ORDERING or PREPARING, queues READY orders FIFO, and advances on collect', () => {
    const services = createRealServices(db, steppingClock);
    const {
      menuRepo,
      customerOrderService,
      kitchenService,
      listReadyOrders,
      resetActiveOrder,
    } = services;

    expect(listReadyOrders).toBeDefined();
    expect(resetActiveOrder).toBeDefined();

    const [cat] = menuRepo.listCategories();
    const [mango, buko] = menuRepo.listItems(cat.id);

    // 1. Order #1 in ORDERING -> Claim QR queue is empty
    const add1 = customerOrderService.addItem(mango.id);
    expect(add1.ok).toBe(true);
    if (!add1.ok) return;
    const order1 = add1.value;
    expect(listReadyOrders!()).toEqual([]);

    // 2. Confirm Order #1 -> PREPARING -> Claim QR queue is still empty, menu resets for Order #2
    expect(customerOrderService.confirm(order1.id).ok).toBe(true);
    resetActiveOrder!();
    expect(listReadyOrders!()).toEqual([]);

    // 3. Place and confirm Order #2 right away on the shared kiosk
    const add2 = customerOrderService.addItem(buko.id);
    expect(add2.ok).toBe(true);
    if (!add2.ok) return;
    const order2 = add2.value;
    expect(customerOrderService.confirm(order2.id).ok).toBe(true);
    resetActiveOrder!();
    expect(customerOrderService.getStatusBoard().preparing).toEqual([
      order1.code,
      order2.code,
    ]);
    expect(listReadyOrders!()).toEqual([]);

    // 4. Kitchen finishes Order #1 -> enters Now Serving & becomes front of Claim QR queue
    const [ticket1, ticket2] = kitchenService.listTickets(6);
    kitchenService.setLinePrepared(ticket1.lines[0].id, ticket1.lines[0].quantity);
    expect(kitchenService.approve(order1.id).ok).toBe(true);

    expect(listReadyOrders!().map((o) => o.code)).toEqual([order1.code]);

    // 5. Kitchen finishes Order #2 while Order #1 is still uncollected ->
    //    Order #1 stays at index 0 (active QR), Order #2 waits behind it in queue
    kitchenService.setLinePrepared(ticket2.lines[0].id, ticket2.lines[0].quantity);
    expect(kitchenService.approve(order2.id).ok).toBe(true);

    expect(listReadyOrders!().map((o) => o.code)).toEqual([
      order1.code,
      order2.code,
    ]);

    // 6. Customer collects Order #1 -> queue advances, Order #2 is now front QR
    expect(customerOrderService.collect(order1.id).ok).toBe(true);
    expect(listReadyOrders!().map((o) => o.code)).toEqual([order2.code]);

    // 7. Customer collects Order #2 -> queue empties
    expect(customerOrderService.collect(order2.id).ok).toBe(true);
    expect(listReadyOrders!()).toEqual([]);
  });
});
