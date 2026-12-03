// src/data/index.ts
import type { OrderRepository } from '../shared/contracts/repositories';
import type { CustomerOrderQueries } from './orderRepository';

export type KitchenOrderQueries = Pick<
  OrderRepository,
  'setLinePrepared' | 'listByStatus' | 'aggregateByStatus'
>;

const UNWIRED_KITCHEN_QUERIES: KitchenOrderQueries = {
  setLinePrepared() {
    throw new Error('KitchenOrderQueries not wired yet (see Member B kitchenOrderQueries.ts).');
  },
  listByStatus() {
    throw new Error('KitchenOrderQueries not wired yet (see Member B kitchenOrderQueries.ts).');
  },
  aggregateByStatus() {
    throw new Error('KitchenOrderQueries not wired yet (see Member B kitchenOrderQueries.ts).');
  },
};

export function createOrderRepository(
  customerQueries: CustomerOrderQueries,
  kitchenQueries: KitchenOrderQueries = UNWIRED_KITCHEN_QUERIES,
): OrderRepository {
  return {
    ...customerQueries,
    ...kitchenQueries,
  };
}

export { createMenuRepository } from './menuRepository';
export { createCustomerOrderQueries, type CustomerOrderQueries } from './orderRepository';
