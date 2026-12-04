// tests/integration/kioskFlow.test.ts
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { AppRoutes } from '../../src/app/routes';
import { ServicesContext } from '../../src/app/serviceContext';
import type { AppServices } from '../../src/app/services';
import { DEMO_STAFF_CREDENTIALS } from '../../src/auth/authConfig';
import { createAuthService } from '../../src/auth/authService';
import { hashPassword } from '../../src/auth/passwordHasher';
import {
  createMemorySessionStore,
  type SessionStore,
} from '../../src/auth/session';
import {
  createCustomerOrderQueries,
  createMenuRepository,
  createOrderRepository,
} from '../../src/data';
import { createKitchenOrderQueries } from '../../src/data/kitchenOrderQueries';
import { createStaffRepository } from '../../src/data/staffRepository';
import type { Db } from '../../src/db/database';
import { migrate } from '../../src/db/migrations';
import { seedMenuIfEmpty } from '../../src/db/seed/menuSeed';
import { seedStaffIfEmpty } from '../../src/db/seed/staffSeed';
import { closeDatabase, openDatabase } from '../../src/db/sqlite';
import { isAccepting } from '../../src/domain/orderDfa';
import { createOrderWorkflow } from '../../src/domain/orderWorkflow';
import {
  createCustomerOrderService,
  createMemoryActiveOrderStore,
  type ActiveOrderStore,
} from '../../src/features/customer/customerOrderService';
import { createKitchenDemoService } from '../../src/features/kitchen/kitchenDemoService';
import { createKitchenService } from '../../src/features/kitchen/kitchenService';
import type { Clock } from '../../src/shared/utils/clock';

const TEST_ITERATIONS = 10_000;

interface MutableClock extends Clock {
  setIso(iso: string): void;
}

function createMutableClock(initialIso: string): MutableClock {
  let current = initialIso;
  return {
    nowIso: () => current,
    setIso(iso: string) {
      current = iso;
    },
  };
}

interface IntegratedContext {
  services: AppServices;
  orderRepo: ReturnType<typeof createOrderRepository>;
  staffRepo: ReturnType<typeof createStaffRepository>;
  activeStore: ActiveOrderStore;
  sessionStore: SessionStore;
}

function buildIntegratedApp(
  db: Db,
  clock: Clock,
  stores?: { activeStore?: ActiveOrderStore; sessionStore?: SessionStore },
): IntegratedContext {
  const activeStore = stores?.activeStore ?? createMemoryActiveOrderStore();
  const sessionStore = stores?.sessionStore ?? createMemorySessionStore();

  const menuRepo = createMenuRepository(db);
  const orderRepo = createOrderRepository(
    createCustomerOrderQueries(db, clock),
    createKitchenOrderQueries(db),
  );
  const orderWorkflow = createOrderWorkflow(db, orderRepo, clock);
  const customerOrderService = createCustomerOrderService({
    db,
    menuRepo,
    orderRepo,
    orderWorkflow,
    activeStore,
  });

  const staffRepo = createStaffRepository(db);
  const authService = createAuthService({ staffRepo, sessionStore, clock });
  const kitchenService = createKitchenService({ orderRepo, orderWorkflow });
  const kitchenDemoService = createKitchenDemoService({
    db,
    menuRepo,
    orderRepo,
    orderWorkflow,
    authService,
    clearStorageFn: async () => {},
    clearActiveCustomerOrder: () => activeStore.clear(),
    reload: () => {},
  });

  return {
    services: {
      menuRepo,
      orderWorkflow,
      customerOrderService,
      kitchenService,
      kitchenDemoService,
      authService,
    },
    orderRepo,
    staffRepo,
    activeStore,
    sessionStore,
  };
}

function renderRoute(services: AppServices, path: string): string {
  return renderToStaticMarkup(
    createElement(
      ServicesContext.Provider,
      { value: services },
      createElement(
        MemoryRouter,
        { initialEntries: [path] },
        createElement(AppRoutes),
      ),
    ),
  );
}

let db: Db;
let clock: MutableClock;

beforeEach(async () => {
  const opened = await openDatabase('memory');
  db = opened.db;
  migrate(db);
  seedMenuIfEmpty(db);
  clock = createMutableClock('2026-12-04T09:00:00.000Z');
  await seedStaffIfEmpty(db, { clock, iterations: TEST_ITERATIONS });
});

afterEach(() => {
  closeDatabase();
});

describe('System Integration Tests (I2: IT-01 .. IT-06)', () => {
  it('IT-01: full happy path (Customer add -> confirm -> Kitchen check & approve -> Customer collect -> PICKED_UP)', () => {
    const { services, orderRepo } = buildIntegratedApp(db, clock);
    const { menuRepo, customerOrderService, kitchenService } = services;

    const [shakesCat, twoFruitCat] = menuRepo.listCategories();
    const mango = menuRepo.listItems(shakesCat.id)[0];
    const mangoMelon = menuRepo.listItems(twoFruitCat.id)[0];

    // 1. Customer builds draft order
    const add1 = customerOrderService.addItem(mango.id);
    expect(add1.ok).toBe(true);
    customerOrderService.addItem(mango.id); // qty 2
    const add2 = customerOrderService.addItem(mangoMelon.id); // qty 1
    expect(add2.ok).toBe(true);
    if (!add2.ok) return;

    const orderId = add2.value.id;
    const orderCode = add2.value.code;
    const expectedTotalCents = mango.priceCents * 2 + mangoMelon.priceCents * 1;
    expect(add2.value.status).toBe('ORDERING');
    expect(add2.value.totalCents).toBe(expectedTotalCents);
    expect(kitchenService.listTickets(6)).toHaveLength(0);

    // 2. Customer confirms order (ORDERING -> PREPARING)
    clock.setIso('2026-12-04T09:02:00.000Z');
    const confirmed = customerOrderService.confirm(orderId);
    expect(confirmed.ok).toBe(true);
    if (!confirmed.ok) return;
    expect(confirmed.value.status).toBe('PREPARING');
    expect(confirmed.value.confirmedAt).toBe('2026-12-04T09:02:00.000Z');
    expect(confirmed.value.totalCents).toBe(expectedTotalCents);

    // Customer status board & Kitchen board both reflect PREPARING
    expect(customerOrderService.getStatusBoard()).toEqual({
      preparing: [orderCode],
      nowServing: [],
    });
    const tickets = kitchenService.listTickets(6);
    expect(tickets).toHaveLength(1);
    expect(tickets[0].code).toBe(orderCode);
    expect(tickets[0].totalCents).toBe(expectedTotalCents);
    expect(kitchenService.getProductTotals()).toEqual(
      expect.arrayContaining([
        { categoryName: shakesCat.name, itemName: mango.name, totalQuantity: 2 },
        { categoryName: twoFruitCat.name, itemName: mangoMelon.name, totalQuantity: 1 },
      ]),
    );

    // 3. Kitchen cannot approve until every line is checked
    const prematureApprove = kitchenService.approve(orderId);
    expect(prematureApprove.ok).toBe(false);
    if (!prematureApprove.ok) {
      expect(prematureApprove.error.code).toBe('ITEMS_INCOMPLETE');
    }

    // Check every line item
    for (const line of tickets[0].lines) {
      const checked = kitchenService.setLinePrepared(line.id, line.quantity);
      expect(checked.ok).toBe(true);
    }

    // 4. Kitchen approves (PREPARING -> READY)
    clock.setIso('2026-12-04T09:07:00.000Z');
    const approved = kitchenService.approve(orderId);
    expect(approved.ok).toBe(true);
    if (!approved.ok) return;
    expect(approved.value.status).toBe('READY');
    expect(approved.value.readyAt).toBe('2026-12-04T09:07:00.000Z');

    // Leaves Kitchen board & totals; moves to Customer "Now Serving"
    expect(kitchenService.listTickets(6)).toHaveLength(0);
    expect(kitchenService.getProductTotals()).toEqual([]);
    expect(customerOrderService.getStatusBoard()).toEqual({
      preparing: [],
      nowServing: [orderCode],
    });

    // 5. Customer collects (READY -> PICKED_UP, accepting state)
    clock.setIso('2026-12-04T09:09:00.000Z');
    const collected = customerOrderService.collect(orderId);
    expect(collected.ok).toBe(true);
    if (!collected.ok) return;
    expect(collected.value.status).toBe('PICKED_UP');
    expect(isAccepting(collected.value.status)).toBe(true);
    expect(collected.value.pickedUpAt).toBe('2026-12-04T09:09:00.000Z');

    // Active customer screen resets and Now Serving clears
    expect(customerOrderService.getCurrentOrder()).toBeNull();
    expect(customerOrderService.getStatusBoard()).toEqual({
      preparing: [],
      nowServing: [],
    });

    // Final order record persists in SQLite
    const stored = orderRepo.findById(orderId);
    expect(stored?.status).toBe('PICKED_UP');
    expect(stored?.totalCents).toBe(expectedTotalCents);
    expect(stored?.confirmedAt).toBe('2026-12-04T09:02:00.000Z');
    expect(stored?.readyAt).toBe('2026-12-04T09:07:00.000Z');
    expect(stored?.pickedUpAt).toBe('2026-12-04T09:09:00.000Z');
  });

  it('IT-02: cancel while ORDERING clears draft; cancel while PREPARING removes ticket from Kitchen board', () => {
    const { services } = buildIntegratedApp(db, clock);
    const { menuRepo, customerOrderService, kitchenService } = services;
    const item = menuRepo.listItems(menuRepo.listCategories()[0].id)[0];

    // Cancel from ORDERING
    const draft = customerOrderService.addItem(item.id);
    expect(draft.ok).toBe(true);
    if (!draft.ok) return;

    const cancelledDraft = customerOrderService.cancel(draft.value.id);
    expect(cancelledDraft.ok).toBe(true);
    if (cancelledDraft.ok) {
      expect(cancelledDraft.value.status).toBe('CANCELLED');
      expect(isAccepting(cancelledDraft.value.status)).toBe(false);
    }
    expect(customerOrderService.getCurrentOrder()).toBeNull();

    // Confirm a new order, verify Kitchen sees it, then cancel while PREPARING
    const secondDraft = customerOrderService.addItem(item.id);
    expect(secondDraft.ok).toBe(true);
    if (!secondDraft.ok) return;
    const confirmed = customerOrderService.confirm(secondDraft.value.id);
    expect(confirmed.ok).toBe(true);

    expect(kitchenService.listTickets(6)).toHaveLength(1);
    expect(kitchenService.getProductTotals()).toHaveLength(1);

    const cancelledPreparing = customerOrderService.cancel(secondDraft.value.id);
    expect(cancelledPreparing.ok).toBe(true);
    if (cancelledPreparing.ok) {
      expect(cancelledPreparing.value.status).toBe('CANCELLED');
    }

    expect(kitchenService.listTickets(6)).toHaveLength(0);
    expect(kitchenService.getProductTotals()).toEqual([]);
    expect(customerOrderService.getStatusBoard()).toEqual({
      preparing: [],
      nowServing: [],
    });
  });

  it('IT-03: invalid cross-side actions return "Action not allowed." and leave state unchanged', () => {
    const { services, orderRepo } = buildIntegratedApp(db, clock);
    const { menuRepo, customerOrderService, kitchenService } = services;
    const item = menuRepo.listItems(menuRepo.listCategories()[0].id)[0];

    const draft = customerOrderService.addItem(item.id);
    expect(draft.ok).toBe(true);
    if (!draft.ok) return;
    const orderId = draft.value.id;

    // Collect while ORDERING -> NOT_ALLOWED
    const collectOrdering = customerOrderService.collect(orderId);
    expect(collectOrdering).toEqual({
      ok: false,
      error: { code: 'NOT_ALLOWED', message: 'Action not allowed.' },
    });
    expect(orderRepo.findById(orderId)?.status).toBe('ORDERING');

    // Confirm once -> PREPARING
    clock.setIso('2026-12-04T09:10:00.000Z');
    const confirmed = customerOrderService.confirm(orderId);
    expect(confirmed.ok).toBe(true);

    // Confirm twice -> NOT_ALLOWED, timestamp unchanged
    clock.setIso('2026-12-04T09:11:00.000Z');
    const confirmTwice = customerOrderService.confirm(orderId);
    expect(confirmTwice).toEqual({
      ok: false,
      error: { code: 'NOT_ALLOWED', message: 'Action not allowed.' },
    });
    expect(orderRepo.findById(orderId)?.confirmedAt).toBe('2026-12-04T09:10:00.000Z');

    // Collect before Kitchen approval -> NOT_ALLOWED
    const collectPreparing = customerOrderService.collect(orderId);
    expect(collectPreparing).toEqual({
      ok: false,
      error: { code: 'NOT_ALLOWED', message: 'Action not allowed.' },
    });
    expect(orderRepo.findById(orderId)?.status).toBe('PREPARING');

    // Check line and approve -> READY
    const [ticket] = kitchenService.listTickets(6);
    kitchenService.setLinePrepared(ticket.lines[0].id, ticket.lines[0].quantity);
    clock.setIso('2026-12-04T09:15:00.000Z');
    const approved = kitchenService.approve(orderId);
    expect(approved.ok).toBe(true);

    // Approve twice -> NOT_ALLOWED, readyAt unchanged
    clock.setIso('2026-12-04T09:16:00.000Z');
    const approveTwice = kitchenService.approve(orderId);
    expect(approveTwice).toEqual({
      ok: false,
      error: { code: 'NOT_ALLOWED', message: 'Action not allowed.' },
    });
    expect(orderRepo.findById(orderId)?.readyAt).toBe('2026-12-04T09:15:00.000Z');

    // Cancel after READY -> NOT_ALLOWED
    const cancelReady = customerOrderService.cancel(orderId);
    expect(cancelReady).toEqual({
      ok: false,
      error: { code: 'NOT_ALLOWED', message: 'Action not allowed.' },
    });
    expect(orderRepo.findById(orderId)?.status).toBe('READY');
    expect(orderRepo.findById(orderId)?.cancelledAt).toBeNull();
  });

  it('IT-04: state, checked lines, and timestamps survive re-initialization at each lifecycle stage', () => {
    const activeStore = createMemoryActiveOrderStore();
    const sessionStore = createMemorySessionStore();

    // Stage 1: ORDERING
    let app = buildIntegratedApp(db, clock, { activeStore, sessionStore });
    const item = app.services.menuRepo.listItems(
      app.services.menuRepo.listCategories()[0].id,
    )[0];
    const added = app.services.customerOrderService.addItem(item.id);
    expect(added.ok).toBe(true);
    if (!added.ok) return;
    const orderId = added.value.id;

    // Simulate reload during ORDERING
    app = buildIntegratedApp(db, clock, { activeStore, sessionStore });
    expect(app.services.customerOrderService.getCurrentOrder()?.status).toBe('ORDERING');
    expect(app.services.customerOrderService.getCurrentOrder()?.lines[0].quantity).toBe(1);

    // Stage 2: PREPARING with checked line
    clock.setIso('2026-12-04T09:20:00.000Z');
    expect(app.services.customerOrderService.confirm(orderId).ok).toBe(true);
    const [ticket] = app.services.kitchenService.listTickets(6);
    expect(
      app.services.kitchenService.setLinePrepared(
        ticket.lines[0].id,
        ticket.lines[0].quantity,
      ).ok,
    ).toBe(true);

    // Simulate reload during PREPARING
    app = buildIntegratedApp(db, clock, { activeStore, sessionStore });
    expect(app.services.customerOrderService.getCurrentOrder()?.status).toBe('PREPARING');
    const reloadedTickets = app.services.kitchenService.listTickets(6);
    expect(reloadedTickets).toHaveLength(1);
    expect(reloadedTickets[0].confirmedAt).toBe('2026-12-04T09:20:00.000Z');
    expect(reloadedTickets[0].lines[0].preparedQty).toBe(1);

    // Stage 3: READY
    clock.setIso('2026-12-04T09:25:00.000Z');
    expect(app.services.kitchenService.approve(orderId).ok).toBe(true);

    // Simulate reload during READY
    app = buildIntegratedApp(db, clock, { activeStore, sessionStore });
    expect(app.services.customerOrderService.getCurrentOrder()?.status).toBe('READY');
    expect(app.services.customerOrderService.getStatusBoard().nowServing).toEqual([
      added.value.code,
    ]);

    // Stage 4: PICKED_UP
    clock.setIso('2026-12-04T09:28:00.000Z');
    expect(app.services.customerOrderService.collect(orderId).ok).toBe(true);

    // Simulate reload after PICKED_UP
    app = buildIntegratedApp(db, clock, { activeStore, sessionStore });
    expect(app.services.customerOrderService.getCurrentOrder()).toBeNull();
    expect(app.orderRepo.findById(orderId)?.status).toBe('PICKED_UP');
    expect(app.orderRepo.findById(orderId)?.pickedUpAt).toBe('2026-12-04T09:28:00.000Z');
  });

  it('IT-05: three concurrent orders stay consistent across Kitchen board, side lists, and product totals', () => {
    const { services } = buildIntegratedApp(db, clock);
    const { menuRepo, customerOrderService, kitchenService } = services;

    const [cat0, cat1] = menuRepo.listCategories();
    const mango = menuRepo.listItems(cat0.id)[0];
    const buko = menuRepo.listItems(cat0.id)[1];
    const mangoMelon = menuRepo.listItems(cat1.id)[0];

    // Order 1 -> PREPARING (2x Mango, 1x Mango+Melon)
    const o1 = customerOrderService.addItem(mango.id);
    expect(o1.ok).toBe(true);
    if (!o1.ok) return;
    customerOrderService.addItem(mango.id);
    customerOrderService.addItem(mangoMelon.id);
    clock.setIso('2026-12-04T09:30:00.000Z');
    expect(customerOrderService.confirm(o1.value.id).ok).toBe(true);

    // Order 2 (new kiosk customer) -> PREPARING (1x Mango, 3x Buko)
    const customer2 = createCustomerOrderService({
      db,
      menuRepo,
      orderRepo: buildIntegratedApp(db, clock).orderRepo,
      orderWorkflow: services.orderWorkflow,
      activeStore: createMemoryActiveOrderStore(),
    });
    const o2 = customer2.addItem(mango.id);
    expect(o2.ok).toBe(true);
    if (!o2.ok) return;
    customer2.setQuantity(buko.id, 3);
    clock.setIso('2026-12-04T09:31:00.000Z');
    expect(customer2.confirm(o2.value.id).ok).toBe(true);

    // Order 3 -> PREPARING then approved to READY (2x Buko — should NOT count in PREPARING totals)
    const customer3 = createCustomerOrderService({
      db,
      menuRepo,
      orderRepo: buildIntegratedApp(db, clock).orderRepo,
      orderWorkflow: services.orderWorkflow,
      activeStore: createMemoryActiveOrderStore(),
    });
    const o3 = customer3.addItem(buko.id);
    expect(o3.ok).toBe(true);
    if (!o3.ok) return;
    customer3.setQuantity(buko.id, 2);
    clock.setIso('2026-12-04T09:32:00.000Z');
    expect(customer3.confirm(o3.value.id).ok).toBe(true);

    const o3Ticket = kitchenService
      .listTickets(6)
      .find((t) => t.id === o3.value.id);
    expect(o3Ticket).toBeDefined();
    kitchenService.setLinePrepared(
      o3Ticket!.lines[0].id,
      o3Ticket!.lines[0].quantity,
    );
    clock.setIso('2026-12-04T09:35:00.000Z');
    expect(kitchenService.approve(o3.value.id).ok).toBe(true);

    // Verify Kitchen board (oldest confirmedAt first: Order 1, then Order 2)
    const boardTickets = kitchenService.listTickets(6);
    expect(boardTickets.map((t) => t.code)).toEqual([o1.value.code, o2.value.code]);

    // Verify Customer side lists agree
    expect(customerOrderService.getStatusBoard()).toEqual({
      preparing: [o1.value.code, o2.value.code],
      nowServing: [o3.value.code],
    });

    // Verify PRODUCT / QTY totals reflect ONLY PREPARING orders (Order 1 + Order 2)
    expect(kitchenService.getProductTotals()).toEqual([
      { categoryName: cat0.name, itemName: mango.name, totalQuantity: 3 },
      { categoryName: cat0.name, itemName: buko.name, totalQuantity: 3 },
      { categoryName: cat1.name, itemName: mangoMelon.name, totalQuantity: 1 },
    ]);
  });

  it('IT-06: unauthenticated and non-staff navigation to /kitchen is blocked; valid staff is allowed', async () => {
    const { services, staffRepo, sessionStore } = buildIntegratedApp(db, clock);

    // 1. Unauthenticated access to /kitchen does not render Kitchen Board
    const unauthHtml = renderRoute(services, '/kitchen');
    expect(unauthHtml).not.toContain('Load Samples');
    expect(unauthHtml).not.toContain('Staff:');

    // 2. Non-staff DB user cannot log in (AUTH_FORBIDDEN) and tampered session is rejected
    const hashed = await hashPassword('guest-pass-2026', TEST_ITERATIONS);
    expect(hashed.ok).toBe(true);
    if (!hashed.ok) return;

    staffRepo.create({
      username: 'cashier',
      passwordHash: hashed.value.hash,
      passwordSalt: hashed.value.salt,
      kdfIterations: hashed.value.iterations,
      role: 'customer',
      createdAt: clock.nowIso(),
    });

    const nonStaffLogin = await services.authService.login(
      'cashier',
      'guest-pass-2026',
    );
    expect(nonStaffLogin.ok).toBe(false);
    if (!nonStaffLogin.ok) {
      expect(nonStaffLogin.error.code).toBe('AUTH_FORBIDDEN');
    }

    // Even if sessionStorage is manually tampered to claim role: 'staff', SQLite re-check blocks it
    sessionStore.write({
      userId: 2,
      username: 'cashier',
      role: 'staff',
      issuedAt: clock.nowIso(),
    });
    const tamperedHtml = renderRoute(services, '/kitchen');
    expect(tamperedHtml).not.toContain('Load Samples');
    expect(sessionStore.read()).toBeNull();

    // 3. Seeded staff account logs in and renders Kitchen Board
    const staffLogin = await services.authService.login(
      DEMO_STAFF_CREDENTIALS.username,
      DEMO_STAFF_CREDENTIALS.password,
    );
    expect(staffLogin.ok).toBe(true);
    const staffHtml = renderRoute(services, '/kitchen');
    expect(staffHtml).toContain('Kitchen Board');
    expect(staffHtml).toContain(`Staff: ${DEMO_STAFF_CREDENTIALS.username}`);

    // 4. Logout revokes access immediately
    services.authService.logout();
    const loggedOutHtml = renderRoute(services, '/kitchen');
    expect(loggedOutHtml).not.toContain('Load Samples');
  });
});
