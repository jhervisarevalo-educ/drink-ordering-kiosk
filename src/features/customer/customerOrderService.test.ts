// src/features/customer/customerOrderService.test.ts
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  createCustomerOrderQueries,
  createMenuRepository,
  createOrderRepository,
} from '../../data';
import type { Db } from '../../db/database';
import { migrate } from '../../db/migrations';
import { seedMenuIfEmpty } from '../../db/seed/menuSeed';
import { closeDatabase, openDatabase } from '../../db/sqlite';
import { isAccepting } from '../../domain/orderDfa';
import { createOrderWorkflow } from '../../domain/orderWorkflow';
import type { MenuRepository, OrderRepository } from '../../shared/contracts/repositories';
import type { CustomerOrderService, OrderWorkflow } from '../../shared/contracts/services';
import type { OrderState } from '../../shared/types/order';
import { createFixedClock } from '../../shared/utils/clock';
import { isValidOrderCode } from '../../shared/utils/orderCode';
import {
  createCustomerOrderService,
  createMemoryActiveOrderStore,
  getOrderStateLabel,
} from './customerOrderService';

const FIXED_TIME = '2026-12-03T12:00:00.000Z';

let db: Db;
let menuRepo: MenuRepository;
let orderRepo: OrderRepository;
let orderWorkflow: OrderWorkflow;
let service: CustomerOrderService;

beforeEach(async () => {
  const result = await openDatabase('memory');
  db = result.db;
  migrate(db);
  seedMenuIfEmpty(db);

  const clock = createFixedClock(FIXED_TIME);
  menuRepo = createMenuRepository(db);
  orderRepo = createOrderRepository(createCustomerOrderQueries(db, clock));
  orderWorkflow = createOrderWorkflow(db, orderRepo, clock);
  service = createCustomerOrderService({
    db,
    menuRepo,
    orderRepo,
    orderWorkflow,
    activeStore: createMemoryActiveOrderStore(),
  });
});

afterEach(() => {
  closeDatabase();
});

function getFirstTwoItemIds(): [number, number] {
  const [shakes] = menuRepo.listCategories();
  const items = menuRepo.listItems(shakes.id);
  return [items[0].id, items[1].id];
}

describe('CU-01 menu browsing', () => {
  it('loads 7 categories and all 40 seeded items per category', () => {
    const categories = menuRepo.listCategories();
    expect(categories).toHaveLength(7);

    const totalItems = categories.reduce(
      (sum, cat) => sum + menuRepo.listItems(cat.id).length,
      0,
    );
    expect(totalItems).toBe(40);
  });
});

describe('CU-02 to CU-05 draft creation, cart stepper, and persistence', () => {
  it('CU-02: first addItem lazily creates a draft with a valid unique order code', () => {
    expect(service.getCurrentOrder()).toBeNull();
    const [mangoId] = getFirstTwoItemIds();

    const res = service.addItem(mangoId);
    expect(res.ok).toBe(true);
    if (res.ok) {
      expect(res.value.status).toBe('ORDERING');
      expect(isValidOrderCode(res.value.code)).toBe(true);
      expect(res.value.lines).toHaveLength(1);
      expect(res.value.lines[0].quantity).toBe(1);
      expect(res.value.lines[0].unitPriceCents).toBe(9900);
      expect(res.value.lines[0].lineTotalCents).toBe(9900);
      expect(res.value.totalCents).toBe(9900);
    }
  });

  it('CU-03: adding the same item twice increments quantity to 2 on a single line', () => {
    const [mangoId] = getFirstTwoItemIds();

    service.addItem(mangoId);
    const res = service.addItem(mangoId);

    expect(res.ok).toBe(true);
    if (res.ok) {
      expect(res.value.lines).toHaveLength(1);
      expect(res.value.lines[0].quantity).toBe(2);
      expect(res.value.lines[0].lineTotalCents).toBe(19800);
      expect(res.value.totalCents).toBe(19800);
    }
  });

  it('CU-04: setQuantity to 0 removes the line and rejects invalid quantities', () => {
    const [mangoId, bukoId] = getFirstTwoItemIds();

    service.addItem(mangoId);
    service.addItem(bukoId);
    const updated = service.setQuantity(mangoId, 3);
    expect(updated.ok).toBe(true);

    const totalQty = (updated.ok ? updated.value.lines : []).reduce(
      (sum, l) => sum + l.quantity,
      0,
    );
    expect(totalQty).toBe(4);
    if (updated.ok) {
      expect(updated.value.totalCents).toBe(39600);
    }

    const removed = service.setQuantity(mangoId, 0);
    expect(removed.ok).toBe(true);
    if (removed.ok) {
      expect(removed.value.lines).toHaveLength(1);
      expect(removed.value.lines[0].menuItemId).toBe(bukoId);
      expect(removed.value.totalCents).toBe(9900);
    }

    const neg = service.setQuantity(bukoId, -1);
    expect(neg.ok).toBe(false);
    if (!neg.ok) expect(neg.error.code).toBe('INVALID_INPUT');

    const frac = service.setQuantity(bukoId, 1.5);
    expect(frac.ok).toBe(false);
    if (!frac.ok) expect(frac.error.code).toBe('INVALID_INPUT');
  });

  it('CU-05: a fresh service instance resumes the persisted draft and quantities', () => {
    const [mangoId, bukoId] = getFirstTwoItemIds();
    const first = service.addItem(mangoId);
    service.addItem(mangoId);
    service.addItem(bukoId);

    // Simulate page reload with a brand-new service and empty memory store
    const reloadedService = createCustomerOrderService({
      db,
      menuRepo,
      orderRepo,
      orderWorkflow,
      activeStore: createMemoryActiveOrderStore(),
    });

    const resumed = reloadedService.getCurrentOrder();
    expect(resumed).not.toBeNull();
    expect(resumed?.code).toBe(first.ok ? first.value.code : '');
    expect(resumed?.lines).toHaveLength(2);
    expect(resumed?.lines[0].quantity).toBe(2);
    expect(resumed?.lines[1].quantity).toBe(1);
    expect(resumed?.totalCents).toBe(29700);
  });
});

describe('CU-06 to CU-10 confirm, cancel, status labels, and collect', () => {
  it('CU-06: confirming an empty cart returns EMPTY_CART and stays ORDERING', () => {
    const [mangoId] = getFirstTwoItemIds();
    const added = service.addItem(mangoId);
    expect(added.ok).toBe(true);
    if (!added.ok) return;

    service.setQuantity(mangoId, 0);
    const confirmed = service.confirm(added.value.id);

    expect(confirmed).toEqual({
      ok: false,
      error: { code: 'EMPTY_CART', message: 'Add at least one item.' },
    });
    expect(orderRepo.findById(added.value.id)?.status).toBe('ORDERING');
  });

  it('CU-07: confirm moves order to PREPARING and lists its code under preparing', () => {
    const [mangoId] = getFirstTwoItemIds();
    const added = service.addItem(mangoId);
    if (!added.ok) throw new Error('expected draft');

    const confirmed = service.confirm(added.value.id);
    expect(confirmed.ok).toBe(true);
    if (confirmed.ok) {
      expect(confirmed.value.status).toBe('PREPARING');
      expect(service.getStatusBoard().preparing).toEqual([confirmed.value.code]);
      expect(service.getStatusBoard().nowServing).toEqual([]);
    }

    // Cannot add items while order is already PREPARING
    const blockedAdd = service.addItem(mangoId);
    expect(blockedAdd.ok).toBe(false);
    if (!blockedAdd.ok) expect(blockedAdd.error.code).toBe('NOT_ALLOWED');
  });

  it('CU-08: cancel works in ORDERING and PREPARING, but is rejected in READY', () => {
    const [mangoId] = getFirstTwoItemIds();

    // Cancel from ORDERING
    const d1 = service.addItem(mangoId);
    if (!d1.ok) throw new Error('expected draft 1');
    const c1 = service.cancel(d1.value.id);
    expect(c1.ok && c1.value.status).toBe('CANCELLED');
    expect(service.getCurrentOrder()).toBeNull();

    // Cancel from PREPARING
    const d2 = service.addItem(mangoId);
    if (!d2.ok) throw new Error('expected draft 2');
    service.confirm(d2.value.id);
    const c2 = service.cancel(d2.value.id);
    expect(c2.ok && c2.value.status).toBe('CANCELLED');
    expect(service.getStatusBoard().preparing).toEqual([]);

    // Cancel from READY must fail
    const d3 = service.addItem(mangoId);
    if (!d3.ok) throw new Error('expected draft 3');
    service.confirm(d3.value.id);
    orderWorkflow.applyEvent(d3.value.id, 'approve');

    const c3 = service.cancel(d3.value.id);
    expect(c3).toEqual({
      ok: false,
      error: { code: 'NOT_ALLOWED', message: 'Action not allowed.' },
    });
    expect(orderRepo.findById(d3.value.id)?.status).toBe('READY');
  });

  it('CU-09: maps every DFA state code to its display label', () => {
    const expected: Record<OrderState, string> = {
      ORDERING: 'Ordering',
      PREPARING: 'Preparing',
      READY: 'Ready',
      PICKED_UP: 'Picked Up',
      CANCELLED: 'Cancelled',
    };
    for (const [state, label] of Object.entries(expected)) {
      expect(getOrderStateLabel(state as OrderState)).toBe(label);
    }
  });

  it('CU-10: collect is refused before READY, succeeds in READY, and resets active order', () => {
    const [mangoId] = getFirstTwoItemIds();
    const draft = service.addItem(mangoId);
    if (!draft.ok) throw new Error('expected draft');
    const orderId = draft.value.id;

    // Refused in ORDERING
    const early1 = service.collect(orderId);
    expect(early1.ok).toBe(false);
    if (!early1.ok) expect(early1.error.code).toBe('NOT_ALLOWED');

    // Refused in PREPARING
    service.confirm(orderId);
    const early2 = service.collect(orderId);
    expect(early2.ok).toBe(false);
    if (!early2.ok) expect(early2.error.code).toBe('NOT_ALLOWED');

    // Kitchen approves -> READY appears under Now Serving
    orderWorkflow.applyEvent(orderId, 'approve');
    expect(service.getStatusBoard().nowServing).toEqual([draft.value.code]);

    // Collect succeeds -> PICKED_UP (accepting) and resets kiosk screen
    const collected = service.collect(orderId);
    expect(collected.ok).toBe(true);
    if (collected.ok) {
      expect(collected.value.status).toBe('PICKED_UP');
      expect(isAccepting(collected.value.status)).toBe(true);
    }
    expect(service.getCurrentOrder()).toBeNull();
    expect(service.getStatusBoard().nowServing).toEqual([]);
  });
});
