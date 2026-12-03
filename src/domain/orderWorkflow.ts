import type { Db } from '../db/database';
import type { OrderRepository } from '../shared/contracts/repositories';
import type { OrderWorkflow } from '../shared/contracts/services';
import type { Order, OrderEvent } from '../shared/types/order';
import { err, ok, type Result } from '../shared/types/result';
import { systemClock, type Clock } from '../shared/utils/clock';
import { step } from './orderDfa';

type WorkflowOrderRepo = Pick<OrderRepository, 'findById' | 'updateStatus'>;
type WorkflowDb = Pick<Db, 'transaction'>;

export function createOrderWorkflow(
    db: WorkflowDb,
    orderRepo: WorkflowOrderRepo,
    clock: Clock = systemClock,
): OrderWorkflow {
    return {
        applyEvent(orderId: number, event: OrderEvent): Result<Order> {
            return db.transaction(() => {
                const current = orderRepo.findById(orderId);
                if (current === null) {
                    return err('NOT_FOUND', 'Order not found.');
                }

                const transition = step(current.status, event);
                if (!transition.ok) {
                    return err('NOT_ALLOWED', 'Action not allowed.');
                }

                orderRepo.updateStatus(orderId, transition.to, clock.nowIso());

                const updated = orderRepo.findById(orderId);
                if (updated === null) {
                    return err('NOT_FOUND', 'Order not found.');
                }

                return ok(updated);
            });
        },
    };
}