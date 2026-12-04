// src/features/kitchen/kitchenService.ts
import { StorageError } from '../../db/errors';
import { step } from '../../domain/orderDfa';
import type { OrderRepository } from '../../shared/contracts/repositories';
import type { KitchenService, OrderWorkflow } from '../../shared/contracts/services';
import type { Order, ProductTotal } from '../../shared/types/order';
import { err, ok, type Result } from '../../shared/types/result';

// Pick<> from already existing or built Type, so select only "findById,
// listByStatus, ..." from OrderRepository
export type KitchenOrderRepo = Pick<
    OrderRepository,
    'findById' | 'listByStatus' | 'aggregateByStatus' | 'setLinePrepared'
>;

export interface KitchenServiceDeps {
    orderRepo: KitchenOrderRepo;
    orderWorkflow: OrderWorkflow;
}

export function createKitchenService(deps: KitchenServiceDeps): KitchenService {
    const { orderRepo, orderWorkflow } = deps;

    return {
        listTickets(limit: number): Order[] {
            if (!Number.isInteger(limit) || limit <= 0)
                return [];

            return orderRepo.listByStatus('PREPARING', { limit });
        },

        getProductTotals(): ProductTotal[] {
            return orderRepo.aggregateByStatus('PREPARING');
        },

        setLinePrepared(lineId: number, preparedQty: number): Result<void> {
            if (!Number.isInteger(lineId) || lineId <= 0 ||
                !Number.isInteger(preparedQty) || preparedQty < 0)
                return err('INVALID_INPUT', 'Invalid prepared quantity.');

            try {
                orderRepo.setLinePrepared(lineId, preparedQty);
            } catch (e) {
                // e.g. preparedQty > line.quantity rejected by SQLite CHECK
                if (e instanceof StorageError && e.kind === 'constraint')
                    return err('INVALID_INPUT', 'Prepared quantity exceeds item quantity.');
                throw e;
            }

            return ok(undefined);
        },

        approve(orderId: number): Result<Order> {
            const order = orderRepo.findById(orderId);
            if (order === null)
                return err('NOT_FOUND', 'Order not found.');

            // If approve isnt valid from current status (i.e. not PREPARING),
            // delegate so the workflow returns NOT_ALLOWED
            if (!step(order.status, 'approve').ok)
                return orderWorkflow.applyEvent(orderId, 'approve');

            // order must have at least one line, and every line must be fully
            // prepared before it can be approved.
            const isEveryLineChecked =
                order.lines.length > 0 &&
                order.lines.every((line) => line.preparedQty >= line.quantity);

            if (!isEveryLineChecked)
                return err('ITEMS_INCOMPLETE', 'Check all items before approving.');

            // perform the state transition. PREPARING -> READY
            return orderWorkflow.applyEvent(orderId, 'approve');
        },

        cancel(orderId: number): Result<Order> {
            // perform the state transition. PREPARING -> CANCELLED (DFA enforces validity)
            return orderWorkflow.applyEvent(orderId, 'cancel');
        },
    };
}
