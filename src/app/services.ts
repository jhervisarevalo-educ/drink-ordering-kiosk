// src/app/services.ts
import {
  createCustomerOrderQueries,
  createMenuRepository,
  createOrderRepository,
} from '../data';
import { createMockMenuRepository } from '../data/mock/mockMenuRepository';
import {
  createMockOrderRepository,
  type MockOrderFixture,
} from '../data/mock/mockOrderRepository';
import type { Db } from '../db/database';
import { createOrderWorkflow } from '../domain/orderWorkflow';
import {
  createBrowserActiveOrderStore,
  createCustomerOrderService,
} from '../features/customer/customerOrderService';
import type { MenuRepository } from '../shared/contracts/repositories';
import type {
  CustomerOrderService,
  OrderWorkflow,
} from '../shared/contracts/services';
import { systemClock, type Clock } from '../shared/utils/clock';

export interface AppServices {
  menuRepo: MenuRepository;
  orderWorkflow: OrderWorkflow;
  customerOrderService: CustomerOrderService;
  // Member B service slots (wired in K2/K5/I1):
  // kitchenService?: KitchenService;
  // authService?: AuthService;
}

const DEFAULT_MOCK_FIXTURES: MockOrderFixture[] = [
  {
    code: 'G12094',
    status: 'PREPARING',
    createdAt: '2026-12-03T10:00:00.000Z',
    confirmedAt: '2026-12-03T10:01:00.000Z',
    items: [
      { menuItemId: 1, quantity: 2 },
      { menuItemId: 12, quantity: 1 },
    ],
  },
  {
    code: 'K34593',
    status: 'PREPARING',
    createdAt: '2026-12-03T10:03:00.000Z',
    confirmedAt: '2026-12-03T10:04:00.000Z',
    items: [{ menuItemId: 8, quantity: 1 }],
  },
  {
    code: 'K53923',
    status: 'READY',
    createdAt: '2026-12-03T09:50:00.000Z',
    confirmedAt: '2026-12-03T09:51:00.000Z',
    readyAt: '2026-12-03T09:57:00.000Z',
    items: [{ menuItemId: 19, quantity: 2 }],
  },
  {
    code: 'G35396',
    status: 'READY',
    createdAt: '2026-12-03T09:53:00.000Z',
    confirmedAt: '2026-12-03T09:54:00.000Z',
    readyAt: '2026-12-03T09:59:00.000Z',
    items: [{ menuItemId: 2, quantity: 1 }],
  },
];

export function createRealServices(
  db: Db,
  clock: Clock = systemClock,
): AppServices {
  const menuRepo = createMenuRepository(db);
  const orderRepo = createOrderRepository(createCustomerOrderQueries(db, clock));
  const orderWorkflow = createOrderWorkflow(db, orderRepo, clock);
  const customerOrderService = createCustomerOrderService({
    db,
    menuRepo,
    orderRepo,
    orderWorkflow,
    activeStore: createBrowserActiveOrderStore(),
  });

  return {
    menuRepo,
    orderWorkflow,
    customerOrderService,
  };
}

export function createMockServices(clock: Clock = systemClock): AppServices {
  const menuRepo = createMockMenuRepository();
  const orderRepo = createMockOrderRepository(menuRepo, {
    clock,
    fixtures: DEFAULT_MOCK_FIXTURES,
  });
  const mockDb = {
    transaction<T>(fn: () => T): T {
      return fn();
    },
  };
  const orderWorkflow = createOrderWorkflow(mockDb, orderRepo, clock);
  const customerOrderService = createCustomerOrderService({
    menuRepo,
    orderRepo,
    orderWorkflow,
    activeStore: createBrowserActiveOrderStore(),
  });

  return {
    menuRepo,
    orderWorkflow,
    customerOrderService,
  };
}
