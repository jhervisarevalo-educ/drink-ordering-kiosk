// src/app/services.ts
import { createAuthService } from '../auth/authService';
import { createMockAuthService } from '../auth/mock/mockAuthService';
import {
  createCustomerOrderQueries,
  createMenuRepository,
  createOrderRepository,
} from '../data';
import { createKitchenOrderQueries } from '../data/kitchenOrderQueries';
import { createMockMenuRepository } from '../data/mock/mockMenuRepository';
import {
  createMockOrderRepository,
  type MockOrderFixture,
} from '../data/mock/mockOrderRepository';
import { createStaffRepository } from '../data/staffRepository';
import type { Db } from '../db/database';
import { createOrderWorkflow } from '../domain/orderWorkflow';
import {
  createBrowserActiveOrderStore,
  createCustomerOrderService,
  createMemoryActiveOrderStore,
} from '../features/customer/customerOrderService';
import {
  createKitchenDemoService,
  type KitchenDemoService,
} from '../features/kitchen/kitchenDemoService';
import { createKitchenService } from '../features/kitchen/kitchenService';
import type { MenuRepository } from '../shared/contracts/repositories';
import type {
  AuthService,
  CustomerOrderService,
  KitchenService,
  OrderWorkflow,
} from '../shared/contracts/services';
import type { Order } from '../shared/types/order';
import { systemClock, type Clock } from '../shared/utils/clock';

export interface AppServices {
  menuRepo: MenuRepository;
  orderWorkflow: OrderWorkflow;
  customerOrderService: CustomerOrderService;
  kitchenService: KitchenService;
  kitchenDemoService: KitchenDemoService;
  authService: AuthService;
  listReadyOrders?: () => Order[];
  listPreparingOrders?: () => Order[];
  resetActiveOrder?: () => void;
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
  const orderRepo = createOrderRepository(createCustomerOrderQueries(db, clock), createKitchenOrderQueries(db));
  const orderWorkflow = createOrderWorkflow(db, orderRepo, clock);
  const activeStore = createBrowserActiveOrderStore();
  const customerOrderService = createCustomerOrderService({
    db,
    menuRepo,
    orderRepo,
    orderWorkflow,
    activeStore,
  });

  const staffRepo = createStaffRepository(db);
  const authService = createAuthService({ staffRepo, clock });
  const kitchenService = createKitchenService({ orderRepo, orderWorkflow });
  const kitchenDemoService = createKitchenDemoService({
    db,
    menuRepo,
    orderRepo,
    orderWorkflow,
    authService,
  });

  return {
    menuRepo,
    orderWorkflow,
    customerOrderService,
    kitchenService,
    kitchenDemoService,
    authService,
    listReadyOrders: () => orderRepo.listByStatus('READY'),
    listPreparingOrders: () => orderRepo.listByStatus('PREPARING'),
    resetActiveOrder: () => activeStore.clear(),
  };
}

export interface MockServicesOptions {
  clock?: Clock;
  startLoggedIn?: boolean;
}

export function createMockServices(
  options: MockServicesOptions = {},
): AppServices {
  const clock = options.clock ?? systemClock;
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
  const activeStore = createMemoryActiveOrderStore();
  const customerOrderService = createCustomerOrderService({
    menuRepo,
    orderRepo,
    orderWorkflow,
    activeStore,
  });

  const authService = createMockAuthService({
    clock,
    startLoggedIn: options.startLoggedIn ?? false,
  });
  const kitchenService = createKitchenService({ orderRepo, orderWorkflow });
  const kitchenDemoService = createKitchenDemoService({
    db: mockDb,
    menuRepo,
    orderRepo,
    orderWorkflow,
    authService,
    clearStorageFn: async () => {},
    clearActiveCustomerOrder: () => {},
    reload: () => {},
  });

  return {
    menuRepo,
    orderWorkflow,
    customerOrderService,
    kitchenService,
    kitchenDemoService,
    authService,
    listReadyOrders: () => orderRepo.listByStatus('READY'),
    listPreparingOrders: () => orderRepo.listByStatus('PREPARING'),
    resetActiveOrder: () => activeStore.clear(),
  };
}
