// src/data/orderRepository.ts
import type { Db } from '../db/database';
import type { OrderRepository } from '../shared/contracts/repositories';
import type { Order, OrderLine, OrderState } from '../shared/types/order';
import { systemClock, type Clock } from '../shared/utils/clock';
import { calculateLineTotalCents, calculateOrderTotalCents } from '../shared/utils/price';

export type CustomerOrderQueries = Pick<
  OrderRepository,
  | 'createDraft'
  | 'codeExists'
  | 'findById'
  | 'findCurrentDraft'
  | 'setLineQuantity'
  | 'codesByStatus'
  | 'updateStatus'
>;

interface OrderRow {
  id: number;
  order_code: string;
  status: OrderState;
  created_at: string;
  confirmed_at: string | null;
  ready_at: string | null;
  picked_up_at: string | null;
  cancelled_at: string | null;
}

interface OrderLineRow {
  id: number;
  menu_item_id: number;
  item_name: string;
  category_name: string;
  quantity: number;
  prepared_qty: number;
  unit_price_cents: number;
}

const TIMESTAMP_COLUMN: Partial<Record<OrderState, string>> = {
  PREPARING: 'confirmed_at',
  READY: 'ready_at',
  PICKED_UP: 'picked_up_at',
  CANCELLED: 'cancelled_at',
};

const ORDER_BY_FOR_STATUS: Record<OrderState, string> = {
  ORDERING: 'created_at ASC, id ASC',
  PREPARING: 'confirmed_at ASC, id ASC',
  READY: 'ready_at ASC, id ASC',
  PICKED_UP: 'picked_up_at ASC, id ASC',
  CANCELLED: 'cancelled_at ASC, id ASC',
};

function loadLines(db: Db, orderId: number): OrderLine[] {
  const rows = db.all<OrderLineRow>(
    `SELECT
       oi.id,
       oi.menu_item_id,
       mi.name AS item_name,
       mc.name AS category_name,
       oi.quantity,
       oi.prepared_qty,
       oi.unit_price_cents
     FROM order_items oi
     JOIN menu_items mi ON mi.id = oi.menu_item_id
     JOIN menu_categories mc ON mc.id = mi.category_id
     WHERE oi.order_id = ?
     ORDER BY oi.id ASC;`,
    [orderId],
  );

  return rows.map((row) => ({
    id: row.id,
    menuItemId: row.menu_item_id,
    itemName: row.item_name,
    categoryName: row.category_name,
    quantity: row.quantity,
    preparedQty: row.prepared_qty,
    unitPriceCents: row.unit_price_cents,
    lineTotalCents: calculateLineTotalCents(row.unit_price_cents, row.quantity),
  }));
}

function mapOrder(db: Db, row: OrderRow): Order {
  const lines = loadLines(db, row.id);
  return {
    id: row.id,
    code: row.order_code,
    status: row.status,
    lines,
    totalCents: calculateOrderTotalCents(lines),
    createdAt: row.created_at,
    confirmedAt: row.confirmed_at,
    readyAt: row.ready_at,
    pickedUpAt: row.picked_up_at,
    cancelledAt: row.cancelled_at,
  };
}

export function createCustomerOrderQueries(
  db: Db,
  clock: Clock = systemClock,
): CustomerOrderQueries {
  function findById(id: number): Order | null {
    const row = db.one<OrderRow>(
      `SELECT id, order_code, status, created_at, confirmed_at, ready_at, picked_up_at, cancelled_at
       FROM orders
       WHERE id = ?;`,
      [id],
    );
    return row ? mapOrder(db, row) : null;
  }

  return {
    createDraft(code: string): Order {
      const { lastInsertedId } = db.run(
        `INSERT INTO orders (order_code, status, created_at)
         VALUES (?, 'ORDERING', ?);`,
        [code, clock.nowIso()],
      );
      const created = findById(lastInsertedId);
      if (!created) {
        throw new Error(`Inserted draft order ${lastInsertedId} could not be read back.`);
      }
      return created;
    },

    codeExists(code: string): boolean {
      const row = db.one<{ found: number }>(
        'SELECT 1 AS found FROM orders WHERE order_code = ? LIMIT 1;',
        [code],
      );
      return row !== null;
    },

    findById,

    findCurrentDraft(): Order | null {
      const row = db.one<OrderRow>(
        `SELECT id, order_code, status, created_at, confirmed_at, ready_at, picked_up_at, cancelled_at
         FROM orders
         WHERE status = 'ORDERING'
         LIMIT 1;`,
      );
      return row ? mapOrder(db, row) : null;
    },

    setLineQuantity(orderId: number, menuItemId: number, quantity: number): void {
      if (quantity <= 0) {
        db.run(
          'DELETE FROM order_items WHERE order_id = ? AND menu_item_id = ?;',
          [orderId, menuItemId],
        );
        return;
      }

      db.run(
        `INSERT INTO order_items (order_id, menu_item_id, quantity, prepared_qty, unit_price_cents)
         VALUES (
           ?,
           ?,
           ?,
           0,
           COALESCE((SELECT price_cents FROM menu_items WHERE id = ?), 0)
         )
         ON CONFLICT(order_id, menu_item_id) DO UPDATE SET
           quantity = excluded.quantity,
           prepared_qty = MIN(order_items.prepared_qty, excluded.quantity);`,
        [orderId, menuItemId, quantity, menuItemId],
      );
    },

    codesByStatus(status: OrderState): string[] {
      const orderBy = ORDER_BY_FOR_STATUS[status];
      const rows = db.all<{ order_code: string }>(
        `SELECT order_code FROM orders WHERE status = ? ORDER BY ${orderBy};`,
        [status],
      );
      return rows.map((row) => row.order_code);
    },

    updateStatus(orderId: number, to: OrderState, atIso: string): void {
      const col = TIMESTAMP_COLUMN[to];
      if (!col) {
        throw new Error(`Cannot transition to status "${to}" via updateStatus.`);
      }
      db.run(`UPDATE orders SET status = ?, ${col} = ? WHERE id = ?;`, [
        to,
        atIso,
        orderId,
      ]);
    },
  };
}
