// src/features/customer/customerOrderService.ts
import type { Db } from '../../db/database';
import type { MenuRepository, OrderRepository } from '../../shared/contracts/repositories';
import type { CustomerOrderService, OrderWorkflow } from '../../shared/contracts/services';
import type { Order, OrderState } from '../../shared/types/order';
import { err, ok, type Result } from '../../shared/types/result';
import { createDraftWithUniqueCode } from '../../shared/utils/orderCode';

const ACTIVE_ORDER_STORAGE_KEY = 'automota-active-order-id';

export const ORDER_STATE_LABELS: Record<OrderState, string> = {
  ORDERING: 'Ordering',
  PREPARING: 'Preparing',
  READY: 'Ready',
  PICKED_UP: 'Picked Up',
  CANCELLED: 'Cancelled',
};

export function getOrderStateLabel(state: OrderState): string {
  return ORDER_STATE_LABELS[state];
}

export interface ActiveOrderStore {
  read(): number | null;
  write(orderId: number): void;
  clear(): void;
}

export function createMemoryActiveOrderStore(initialId: number | null = null): ActiveOrderStore {
  let activeId = initialId;
  return {
    read: () => activeId,
    write: (orderId: number) => {
      activeId = orderId;
    },
    clear: () => {
      activeId = null;
    },
  };
}

export function createBrowserActiveOrderStore(): ActiveOrderStore {
  return {
    read(): number | null {
      try {
        const raw = window.sessionStorage.getItem(ACTIVE_ORDER_STORAGE_KEY);
        if (raw === null) return null;
        const parsed = Number(raw);
        return Number.isInteger(parsed) && parsed > 0 ? parsed : null;
      } catch {
        return null;
      }
    },

    write(orderId: number): void {
      try {
        window.sessionStorage.setItem(ACTIVE_ORDER_STORAGE_KEY, String(orderId));
      } catch {
        // Ignore sessionStorage restrictions; in-DB draft still persists.
      }
    },

    clear(): void {
      try {
        window.sessionStorage.removeItem(ACTIVE_ORDER_STORAGE_KEY);
      } catch {
        // Ignore sessionStorage restrictions.
      }
    },
  };
}

function isActiveState(state: OrderState): boolean {
  return state === 'ORDERING' || state === 'PREPARING' || state === 'READY';
}

export interface CustomerOrderServiceDeps {
  menuRepo: MenuRepository;
  orderRepo: OrderRepository;
  orderWorkflow: OrderWorkflow;
  db?: Pick<Db, 'transaction'>;
  activeStore?: ActiveOrderStore;
  generateCode?: () => string;
}

export function createCustomerOrderService(
  deps: CustomerOrderServiceDeps,
): CustomerOrderService {
  const { menuRepo, orderRepo, orderWorkflow } = deps;
  const activeStore = deps.activeStore ?? createMemoryActiveOrderStore();
  const runInTransaction = <T>(fn: () => T): T =>
    deps.db ? deps.db.transaction(fn) : fn();

  function getCurrentOrder(): Order | null {
    const trackedId = activeStore.read();
    if (trackedId !== null) {
      const tracked = orderRepo.findById(trackedId);
      if (tracked && isActiveState(tracked.status)) {
        return tracked;
      }
      activeStore.clear();
    }

    const draft = orderRepo.findCurrentDraft();
    if (draft) {
      activeStore.write(draft.id);
      return draft;
    }

    return null;
  }

  return {
    getCurrentOrder,

    addItem(menuItemId: number): Result<Order> {
      const item = menuRepo.getItem(menuItemId);
      if (!item) {
        return err('NOT_FOUND', 'Menu item not found.');
      }

      const current = getCurrentOrder();
      if (current && current.status !== 'ORDERING') {
        return err('NOT_ALLOWED', 'Action not allowed.');
      }

      const updated = runInTransaction(() => {
        const draft =
          current ??
          createDraftWithUniqueCode(
            orderRepo.createDraft,
            orderRepo.codeExists,
            deps.generateCode ? { generate: deps.generateCode } : undefined,
          );

        const existingLine = draft.lines.find((line) => line.menuItemId === menuItemId);
        const nextQty = (existingLine?.quantity ?? 0) + 1;

        orderRepo.setLineQuantity(draft.id, menuItemId, nextQty);
        activeStore.write(draft.id);

        const reloaded = orderRepo.findById(draft.id);
        if (!reloaded) {
          throw new Error(`Order ${draft.id} could not be reloaded after addItem.`);
        }
        return reloaded;
      });

      return ok(updated);
    },

    setQuantity(menuItemId: number, qty: number): Result<Order> {
      if (!Number.isInteger(qty) || qty < 0) {
        return err('INVALID_INPUT', 'Quantity must be a non-negative whole number.');
      }

      const item = menuRepo.getItem(menuItemId);
      if (!item) {
        return err('NOT_FOUND', 'Menu item not found.');
      }

      const current = getCurrentOrder();
      if (!current) {
        return err('NOT_FOUND', 'No active order found.');
      }
      if (current.status !== 'ORDERING') {
        return err('NOT_ALLOWED', 'Action not allowed.');
      }

      orderRepo.setLineQuantity(current.id, menuItemId, qty);

      const reloaded = orderRepo.findById(current.id);
      if (!reloaded) {
        return err('NOT_FOUND', 'Order not found.');
      }
      return ok(reloaded);
    },

    confirm(orderId: number): Result<Order> {
      const order = orderRepo.findById(orderId);
      if (!order) {
        return err('NOT_FOUND', 'Order not found.');
      }

      if (order.status === 'ORDERING' && order.lines.length === 0) {
        return err('EMPTY_CART', 'Add at least one item.');
      }

      const result = orderWorkflow.applyEvent(orderId, 'confirm');
      if (result.ok) {
        activeStore.write(result.value.id);
      }
      return result;
    },

    cancel(orderId: number): Result<Order> {
      const result = orderWorkflow.applyEvent(orderId, 'cancel');
      if (result.ok && activeStore.read() === orderId) {
        activeStore.clear();
      }
      return result;
    },

    collect(orderId: number): Result<Order> {
      const result = orderWorkflow.applyEvent(orderId, 'collect');
      if (result.ok && activeStore.read() === orderId) {
        activeStore.clear();
      }
      return result;
    },

    getStatusBoard(): { preparing: string[]; nowServing: string[] } {
      return {
        preparing: orderRepo.codesByStatus('PREPARING'),
        nowServing: orderRepo.codesByStatus('READY'),
      };
    },
  };
}
