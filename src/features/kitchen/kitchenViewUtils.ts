// src/features/kitchen/kitchenViewUtils.ts
import type { Order, OrderLine, ProductTotal } from '../../shared/types/order';

/** Maximum ticket cards shown at once on the 3x2 Kitchen board. */
export const MAX_VISIBLE_TICKETS = 6;

/**
 * Upper bound passed to `kitchenService.listTickets(...)` so the board can
 * show the 6 oldest PREPARING tickets and compute "+N waiting" without
 * changing the frozen KitchenService contract.
 */
export const MAX_TICKET_FETCH = 1000;

export interface TicketPartition {
    visible: Order[];
    waitingCount: number;
}

export interface ProductTotalGroup {
    categoryName: string;
    items: ProductTotal[];
}

/**
 * Formats elapsed time since `confirmedAtIso` as `m:ss` (e.g. `0:05`, `6:07`).
 * Clamps invalid, null, or future timestamps to `0:00`.
 */
export function formatElapsedTime(confirmedAtIso: string | null, nowMs: number): string {
    if (!confirmedAtIso) return '0:00';

    const confirmedMs = Date.parse(confirmedAtIso);
    if (Number.isNaN(confirmedMs)) return '0:00';

    const diffSeconds = Math.max(0, Math.floor((nowMs - confirmedMs) / 1000));
    const minutes = Math.floor(diffSeconds / 60);
    const seconds = diffSeconds % 60;

    return `${minutes}:${String(seconds).padStart(2, '0')}`;
}

/** True when a single ticket line has all units marked prepared. */
export function isLineChecked(line: OrderLine): boolean {
    return line.quantity > 0 && line.preparedQty >= line.quantity;
}

/**
 * True when an order has at least one line and every line is checked.
 * Drives the green ticket header (#30c032) and enables the `confirm` button.
 */
export function isTicketAllChecked(order: Order): boolean {
    return order.lines.length > 0 && order.lines.every(isLineChecked);
}

/** Splits PREPARING orders into the visible 6-slot window and waiting count. */
export function partitionTickets(
    orders: Order[],
    maxSlots: number = MAX_VISIBLE_TICKETS,
): TicketPartition {
    const safeSlots    = Math.max(0, maxSlots);
    const visible      = orders.slice(0, safeSlots);
    const waitingCount = Math.max(0, orders.length - safeSlots);
    return { visible, waitingCount };
}

/**
 * Groups flat `ProductTotal[]` rows by `categoryName` while preserving the
 * database `mc.sort_order, mi.sort_order` order.
 */
export function groupProductTotals(totals: ProductTotal[]): ProductTotalGroup[] {
    const groups: ProductTotalGroup[] = [];
    const byCategory = new Map<string, ProductTotalGroup>();

    for (const entry of totals) {
        let group = byCategory.get(entry.categoryName);
        if (!group) {
            group = { categoryName: entry.categoryName, items: [] };
            byCategory.set(entry.categoryName, group);
            groups.push(group);
        }
        group.items.push(entry);
    }

    return groups;
}
