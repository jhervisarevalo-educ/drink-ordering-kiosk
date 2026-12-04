// src/data/kitchenOrderQueries.ts
import type { Db } from '../db/database';
import type { Order, OrderLine, OrderState, ProductTotal } from '../shared/types/order';
import { calculateLineTotalCents, calculateOrderTotalCents } from '../shared/utils/price';
import type { KitchenOrderQueries } from './index';

// ---------------------------------------------------------------------------
// Boilerplate row types & mappers (matching src/data/orderRepository.ts)
// ---------------------------------------------------------------------------

interface OrderRow {
    id:           number;
    order_code:   string;
    status:       OrderState;
    created_at:   string;
    confirmed_at: string | null;
    ready_at:     string | null;
    picked_up_at: string | null;
    cancelled_at: string | null;
}

interface OrderLineRow {
    id:               number;
    menu_item_id:     number;
    item_name:        string;
    category_name:    string;
    quantity:         number;
    prepared_qty:     number;
    unit_price_cents: number;
}

interface ProductTotalRow {
    category_name:  string;
    item_name:      string;
    total_quantity: number;
}

// [ 1st Priority: Primary Sort ], [ 2nd Priority: Tie-Breaker only]
const ORDER_BY_FOR_STATUS: Record<OrderState, string> = {
    ORDERING:  'created_at   ASC, id ASC',
    PREPARING: 'confirmed_at ASC, id ASC',
    READY:     'ready_at     ASC, id ASC',
    PICKED_UP: 'picked_up_at ASC, id ASC',
    CANCELLED: 'cancelled_at ASC, id ASC',
};

// for sql query
const ORDER_COLUMNS = 
    'id, order_code, status, created_at, confirmed_at, ready_at, picked_up_at, cancelled_at';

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
        JOIN menu_items      mi ON mi.id = oi.menu_item_id
        JOIN menu_categories mc ON mc.id = mi.category_id
        WHERE oi.order_id = ?
        ORDER BY oi.id ASC;`,
        [orderId],
    );

    return rows.map((row) => ({
        id:             row.id,
        menuItemId:     row.menu_item_id,
        itemName:       row.item_name,
        categoryName:   row.category_name,
        quantity:       row.quantity,
        preparedQty:    row.prepared_qty,
        unitPriceCents: row.unit_price_cents,
        lineTotalCents: calculateLineTotalCents(row.unit_price_cents, row.quantity),
    }));
}

function mapOrder(db: Db, row: OrderRow): Order {
    const lines = loadLines(db, row.id);
    return {
        id:          row.id,
        code:        row.order_code,
        status:      row.status,
        lines,
        totalCents:  calculateOrderTotalCents(lines),
        createdAt:   row.created_at,
        confirmedAt: row.confirmed_at,
        readyAt:     row.ready_at,
        pickedUpAt:  row.picked_up_at,
        cancelledAt: row.cancelled_at,
    };
}

// ---------------------------------------------------------------------------
// Core Kitchen SQL queries
// ---------------------------------------------------------------------------

export function createKitchenOrderQueries(db: Db): KitchenOrderQueries {
    return {
        /**
         * Updates how many units of an order line have been prepared so far.
         *
         * @param lineId      - The `order_items.id` of the line to update.
         * @param preparedQty - The new prepared quantity. This replaces the
         *                      stored value rather than incrementing it.
         */
        setLinePrepared(lineId: number, preparedQty: number): void {
            db.run(
                "UPDATE order_items SET prepared_qty = ? WHERE id = ?;",
                [preparedQty, lineId],
            );
        },

        /**
         * Lists orders in a given status, sorted for that status's queue.
         *
         * The sort order comes from `ORDER_BY_FOR_STATUS` (FIFO queue).
         *
         * @param status     - The order state to filter by.
         * @param opts       - Optional settings.
         * @param opts.limit - Maximum number of orders to return. Must be a
         *                     positive integer; otherwise an empty array is returned.
         * @returns The matching orders, or an empty array if the status has no
         *          configured ordering or `limit` is invalid.
         */
        listByStatus(status: OrderState, opts?: { limit?: number }): Order[] {
            const orderBy = ORDER_BY_FOR_STATUS[status];
            if(!orderBy) return []; // no ordering defined for this status

            let query = `SELECT ${ORDER_COLUMNS} FROM orders WHERE status = ? ORDER BY ${orderBy}`;
            const params: (string | number)[] = [status];

            // apply a limit if requested
            if(opts?.limit !== undefined) {
                if (!Number.isInteger(opts.limit) || opts.limit <= 0)
                    return [];

                query += ' LIMIT ?';
                params.push(opts.limit); // bind [limit] as a query parameter
            }
            query += ';';

            const orderRows = db.all<OrderRow>(query, params);
            
            // transform OrderRow to Order
            return orderRows.map((row) => mapOrder(db, row));
        },

        /**
         * Totals item quantities across all orders in a given status.
         *
         * Results are grouped by menu item and sorted by menu category order
         * first, then by item order within each category.
         *
         * @param status - The order state to aggregate.
         * @returns One `ProductTotal` per menu item that appears in at least one
         *          order with that status, or an empty array if there are none.
         */
        aggregateByStatus(status: OrderState): ProductTotal[] {
            // query total item quantities across all orders in `status`
            const rows = db.all<ProductTotalRow>(
                `SELECT 
                    mc.name          AS category_name, 
                    mi.name          AS item_name, 
                    SUM(oi.quantity) AS total_quantity
                 FROM order_items oi 
                 JOIN orders           o ON  o.id = oi.order_id 
                 JOIN menu_items      mi ON mi.id = oi.menu_item_id
                 JOIN menu_categories mc ON mc.id = mi.category_id
                 WHERE o.status = ?
                 GROUP BY mc.id, mi.id 
                 ORDER BY mc.sort_order ASC, mi.sort_order ASC;`,
                [status],
            );

            // transform ProductTotalRow to ProductTotal
            return rows.map((row) => ({
                categoryName:  row.category_name,
                itemName:      row.item_name,
                totalQuantity: row.total_quantity,
            }));
        },
    };
}
