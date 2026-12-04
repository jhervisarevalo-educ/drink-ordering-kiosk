// src/data/mock/mockOrderRepository.ts
import { SQLITE_CONSTRAINT_UNIQUE, StorageError } from '../../db/errors';
import type { MenuRepository, OrderRepository } from '../../shared/contracts/repositories';
import type { Order, OrderLine, OrderState, ProductTotal } from '../../shared/types/order';
import { systemClock, type Clock } from '../../shared/utils/clock';
import { calculateLineTotalCents, calculateOrderTotalCents } from '../../shared/utils/price';

export interface MockOrderFixture {
  code: string;
  status: OrderState;
  createdAt: string;
  confirmedAt?: string | null;
  readyAt?: string | null;
  pickedUpAt?: string | null;
  cancelledAt?: string | null;
  items?: Array<{ menuItemId: number; quantity: number; preparedQty?: number; unitPriceCents?: number }>;
}

export interface MockOrderRepoOptions {
  clock?: Clock;
  fixtures?: MockOrderFixture[];
}

function cloneOrder(order: Order): Order {
  return {
    ...order,
    lines: order.lines.map((line) => ({ ...line })),
  };
}

export function createMockOrderRepository(
  menuRepo: MenuRepository,
  options: MockOrderRepoOptions = {},
): OrderRepository {
  const clock = options.clock ?? systemClock;
  const orders = new Map<number, Order>();
  let nextOrderId = 1;
  let nextLineId = 1;

  function resolveItemMeta(menuItemId: number): {
    itemName: string;
    categoryName: string;
    unitPriceCents: number;
  } {
    const item = menuRepo.getItem(menuItemId);
    if (!item) {
      throw new StorageError('constraint', 787, new Error(`Menu item ${menuItemId} not found.`));
    }
    const category = menuRepo.listCategories().find((c) => c.id === item.categoryId);
    return {
      itemName: item.name,
      categoryName: category?.name ?? 'Unknown',
      unitPriceCents: item.priceCents,
    };
  }

  for (const fixture of options.fixtures ?? []) {
    const orderId = nextOrderId++;
    const lines: OrderLine[] = (fixture.items ?? []).map((entry) => {
      const meta = resolveItemMeta(entry.menuItemId);
      const unitPriceCents = entry.unitPriceCents ?? meta.unitPriceCents;
      return {
        id: nextLineId++,
        menuItemId: entry.menuItemId,
        itemName: meta.itemName,
        categoryName: meta.categoryName,
        quantity: entry.quantity,
        preparedQty: entry.preparedQty ?? 0,
        unitPriceCents,
        lineTotalCents: calculateLineTotalCents(unitPriceCents, entry.quantity),
      };
    });

    orders.set(orderId, {
      id: orderId,
      code: fixture.code,
      status: fixture.status,
      lines,
      totalCents: calculateOrderTotalCents(lines),
      createdAt: fixture.createdAt,
      confirmedAt: fixture.confirmedAt ?? null,
      readyAt: fixture.readyAt ?? null,
      pickedUpAt: fixture.pickedUpAt ?? null,
      cancelledAt: fixture.cancelledAt ?? null,
    });
  }

  function compareByStatus(a: Order, b: Order, status: OrderState): number {
    const pick = (o: Order): string => {
      switch (status) {
        case 'PREPARING':
          return o.confirmedAt ?? o.createdAt;
        case 'READY':
          return o.readyAt ?? o.createdAt;
        case 'PICKED_UP':
          return o.pickedUpAt ?? o.createdAt;
        case 'CANCELLED':
          return o.cancelledAt ?? o.createdAt;
        default:
          return o.createdAt;
      }
    };
    const cmp = pick(a).localeCompare(pick(b));
    return cmp !== 0 ? cmp : a.id - b.id;
  }

  return {
    createDraft(code: string): Order {
      for (const existing of orders.values()) {
        if (existing.code === code) {
          throw new StorageError('constraint', SQLITE_CONSTRAINT_UNIQUE);
        }
        if (existing.status === 'ORDERING') {
          throw new StorageError('constraint', SQLITE_CONSTRAINT_UNIQUE);
        }
      }

      const order: Order = {
        id: nextOrderId++,
        code,
        status: 'ORDERING',
        lines: [],
        totalCents: 0,
        createdAt: clock.nowIso(),
        confirmedAt: null,
        readyAt: null,
        pickedUpAt: null,
        cancelledAt: null,
      };
      orders.set(order.id, order);
      return cloneOrder(order);
    },

    codeExists(code: string): boolean {
      for (const existing of orders.values()) {
        if (existing.code === code) return true;
      }
      return false;
    },

    findById(id: number): Order | null {
      const order = orders.get(id);
      return order ? cloneOrder(order) : null;
    },

    findCurrentDraft(): Order | null {
      for (const order of orders.values()) {
        if (order.status === 'ORDERING') {
          return cloneOrder(order);
        }
      }
      return null;
    },

    setLineQuantity(orderId: number, menuItemId: number, quantity: number): void {
      const order = orders.get(orderId);
      if (!order) {
        throw new StorageError('constraint', 787, new Error(`Order ${orderId} not found.`));
      }

      const existingIdx = order.lines.findIndex((l) => l.menuItemId === menuItemId);

      if (quantity <= 0) {
        if (existingIdx !== -1) {
          order.lines.splice(existingIdx, 1);
          order.totalCents = calculateOrderTotalCents(order.lines);
        }
        return;
      }

      if (existingIdx !== -1) {
        const line = order.lines[existingIdx];
        line.quantity = quantity;
        line.preparedQty = Math.min(line.preparedQty, quantity);
        line.lineTotalCents = calculateLineTotalCents(line.unitPriceCents, quantity);
        order.totalCents = calculateOrderTotalCents(order.lines);
        return;
      }

      const meta = resolveItemMeta(menuItemId);
      order.lines.push({
        id: nextLineId++,
        menuItemId,
        itemName: meta.itemName,
        categoryName: meta.categoryName,
        quantity,
        preparedQty: 0,
        unitPriceCents: meta.unitPriceCents,
        lineTotalCents: calculateLineTotalCents(meta.unitPriceCents, quantity),
      });
      order.totalCents = calculateOrderTotalCents(order.lines);
    },

    setLinePrepared(lineId: number, preparedQty: number): void {
      for (const order of orders.values()) {
        const line = order.lines.find((l) => l.id === lineId);
        if (line) {
          if (preparedQty < 0 || preparedQty > line.quantity) {
            throw new StorageError('constraint', 275);
          }
          line.preparedQty = preparedQty;
          return;
        }
      }
    },

    listByStatus(status: OrderState, opts?: { limit?: number }): Order[] {
      const matching = [...orders.values()]
        .filter((o) => o.status === status)
        .sort((a, b) => compareByStatus(a, b, status));
      const sliced = opts?.limit !== undefined ? matching.slice(0, opts.limit) : matching;
      return sliced.map(cloneOrder);
    },

    codesByStatus(status: OrderState): string[] {
      return [...orders.values()]
        .filter((o) => o.status === status)
        .sort((a, b) => compareByStatus(a, b, status))
        .map((o) => o.code);
    },

    aggregateByStatus(status: OrderState): ProductTotal[] {
      const totals = new Map<string, ProductTotal>();
      for (const order of orders.values()) {
        if (order.status !== status) continue;
        for (const line of order.lines) {
          const key = `${line.categoryName}::${line.itemName}`;
          const prev = totals.get(key);
          if (prev) {
            prev.totalQuantity += line.quantity;
          } else {
            totals.set(key, {
              categoryName: line.categoryName,
              itemName: line.itemName,
              totalQuantity: line.quantity,
            });
          }
        }
      }
      return [...totals.values()];
    },

    updateStatus(orderId: number, to: OrderState, atIso: string): void {
      const order = orders.get(orderId);
      if (!order) return;

      order.status = to;
      if (to === 'PREPARING') order.confirmedAt = atIso;
      if (to === 'READY') order.readyAt = atIso;
      if (to === 'PICKED_UP') order.pickedUpAt = atIso;
      if (to === 'CANCELLED') order.cancelledAt = atIso;
    },
  };
}
