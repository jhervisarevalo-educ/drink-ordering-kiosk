// src/features/kitchen/kitchenDemoService.test.ts
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AUTH_ERROR_MESSAGES } from '../../auth/authConfig';
import { createOrderRepository } from '../../data';
import { createKitchenOrderQueries } from '../../data/kitchenOrderQueries';
import { createMenuRepository } from '../../data/menuRepository';
import { createCustomerOrderQueries } from '../../data/orderRepository';
import type { Db } from '../../db/database';
import { migrate } from '../../db/migrations';
import { seedMenuIfEmpty } from '../../db/seed/menuSeed';
import { closeDatabase, openDatabase } from '../../db/sqlite';
import { createOrderWorkflow } from '../../domain/orderWorkflow';
import { createFixedClock } from '../../shared/utils/clock';
import { ORDER_CODE_PATTERN } from '../../shared/utils/orderCode';
import { createKitchenDemoService } from './kitchenDemoService';
import { createKitchenService } from './kitchenService';
import { isTicketAllChecked } from './kitchenViewUtils';

const FIXED_ISO = '2026-12-04T10:00:00.000Z';

let db: Db;

function setup(options: { isStaff?: boolean } = {}) {
  const isStaff = options.isStaff ?? true;
  const clock = createFixedClock(FIXED_ISO);
  const menuRepo = createMenuRepository(db);
  const orderRepo = createOrderRepository(
    createCustomerOrderQueries(db, clock),
    createKitchenOrderQueries(db),
  );
  const orderWorkflow = createOrderWorkflow(db, orderRepo, clock);
  const kitchenService = createKitchenService({ orderRepo, orderWorkflow });

  const clearStorageFn = vi.fn(async () => {});
  const clearActiveCustomerOrder = vi.fn();
  const reload = vi.fn();

  const demoService = createKitchenDemoService({
    db,
    menuRepo,
    orderRepo,
    orderWorkflow,
    authService: { isStaff: () => isStaff },
    clearStorageFn,
    clearActiveCustomerOrder,
    reload,
  });

  return {
    menuRepo,
    orderRepo,
    orderWorkflow,
    kitchenService,
    demoService,
    spies: { clearStorageFn, clearActiveCustomerOrder, reload },
  };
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

describe('KitchenDemoService (K9b)', () => {
  it('denies non-staff callers for both loadSampleOrders and resetDatabase', async () => {
    const { demoService, kitchenService, orderRepo, spies } = setup({ isStaff: false });

    const loadRes = demoService.loadSampleOrders();
    expect(loadRes).toEqual({
      ok: false,
      error: { code: 'AUTH_FORBIDDEN', message: AUTH_ERROR_MESSAGES.forbidden },
    });
    expect(kitchenService.listTickets(20)).toEqual([]);
    expect(orderRepo.codesByStatus('READY')).toEqual([]);

    const resetRes = await demoService.resetDatabase();
    expect(resetRes).toEqual({
      ok: false,
      error: { code: 'AUTH_FORBIDDEN', message: AUTH_ERROR_MESSAGES.forbidden },
    });
    expect(spies.clearActiveCustomerOrder).not.toHaveBeenCalled();
    expect(spies.clearStorageFn).not.toHaveBeenCalled();
    expect(spies.reload).not.toHaveBeenCalled();
  });

  it('refuses loadSampleOrders cleanly when a customer draft (ORDERING) is active', () => {
    const { demoService, menuRepo, orderRepo, kitchenService } = setup();
    const firstItem = menuRepo.listItems(menuRepo.listCategories()[0].id)[0];

    const draft = orderRepo.createDraft('C11111');
    orderRepo.setLineQuantity(draft.id, firstItem.id, 1);

    const res = demoService.loadSampleOrders();
    expect(res.ok).toBe(false);
    if (!res.ok) {
      expect(res.error.code).toBe('NOT_ALLOWED');
    }

    // Active customer draft remains intact and no sample orders were written
    expect(orderRepo.findCurrentDraft()?.code).toBe('C11111');
    expect(kitchenService.listTickets(20)).toEqual([]);
  });

  it('loads 6 PREPARING + 3 READY sample orders using real menu items and DFA transitions', () => {
    const { demoService, kitchenService, orderRepo } = setup();

    const res = demoService.loadSampleOrders();
    expect(res.ok).toBe(true);
    if (!res.ok) return;

    expect(res.value.preparingCount).toBe(6);
    expect(res.value.readyCount).toBe(3);
    expect(res.value.orderCodes).toHaveLength(9);
    for (const code of res.value.orderCodes) {
      expect(code).toMatch(ORDER_CODE_PATTERN);
    }

    const preparingTickets = kitchenService.listTickets(20);
    const readyCodes = orderRepo.codesByStatus('READY');
    expect(preparingTickets).toHaveLength(6);
    expect(readyCodes).toHaveLength(3);

    // Includes both green (all checked) and red (unchecked/partial) tickets
    const readyToConfirmCount = preparingTickets.filter(isTicketAllChecked).length;
    expect(readyToConfirmCount).toBe(2);

    // Every PREPARING ticket has confirmedAt set by orderWorkflow (not null)
    for (const ticket of preparingTickets) {
      expect(ticket.confirmedAt).toBe(FIXED_ISO);
      expect(ticket.lines.length).toBeGreaterThan(0);
    }

    // Product totals aggregate across all 7 seeded menu categories
    const totals = kitchenService.getProductTotals();
    const categoriesRepresented = new Set(totals.map((t) => t.categoryName));
    expect(categoriesRepresented.size).toBe(7);
  });

  it('can load sample orders multiple times without order code collisions', () => {
    const { demoService, kitchenService, orderRepo } = setup();

    expect(demoService.loadSampleOrders().ok).toBe(true);
    expect(demoService.loadSampleOrders().ok).toBe(true);

    expect(kitchenService.listTickets(20)).toHaveLength(12);
    expect(orderRepo.codesByStatus('READY')).toHaveLength(6);
  });

  it('resetDatabase clears customer active order key, wipes storage, and reloads (keeping staff signed in)', async () => {
    const { demoService, spies } = setup({ isStaff: true });
    const callOrder: string[] = [];

    spies.clearActiveCustomerOrder.mockImplementation(() => callOrder.push('clearActiveCustomerOrder'));
    spies.clearStorageFn.mockImplementation(async () => {
      callOrder.push('clearStorage');
    });
    spies.reload.mockImplementation(() => callOrder.push('reload'));

    const res = await demoService.resetDatabase();
    expect(res).toEqual({ ok: true, value: undefined });
    expect(callOrder).toEqual(['clearActiveCustomerOrder', 'clearStorage', 'reload']);
  });
});
