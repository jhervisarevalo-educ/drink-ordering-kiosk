// src/features/kitchen/hooks/useTickets.ts
import { useCallback, useEffect, useState } from 'react';
import type { KitchenService } from '../../../shared/contracts/services';
import type { Order, OrderLine, ProductTotal } from '../../../shared/types/order';
import type { NoticeTone } from '../../../shared/ui/Notice';
import { isLineChecked, MAX_TICKET_FETCH } from '../kitchenViewUtils';

export interface KitchenNotice {
    message: string;
    tone: NoticeTone;
}

export interface UseTicketsResult {
    tickets: Order[];
    productTotals: ProductTotal[];
    nowMs: number;
    notice: KitchenNotice | null;
    clearNotice: () => void;
    toggleLine: (line: OrderLine) => void;
    approveTicket: (orderId: number) => void;
    cancelTicket: (orderId: number) => void;
    refresh: () => void;
}

export const TICKET_POLL_INTERVAL_MS = 2000;
export const ELAPSED_TICK_INTERVAL_MS = 1000;

function readBoard(kitchenService: KitchenService) {
    return {
        tickets: kitchenService.listTickets(MAX_TICKET_FETCH),
        productTotals: kitchenService.getProductTotals(),
    };
}

/**
 * Kitchen board state hook
 *
 * Keeps all preparing tickets, aggregated PRODUCT/QTY totals, and live
 * 1-second elapsed timer synchronized with `KitchenService`.
 */
export function useTickets(kitchenService: KitchenService): UseTicketsResult {
    const [initial] = useState(() => readBoard(kitchenService)); // runs once

    const [tickets, setTickets] = useState<Order[]>(initial.tickets);
    const [productTotals, setProductTotals] = useState<ProductTotal[]>(initial.productTotals);
    const [nowMs, setNowMs] = useState<number>(() => Date.now());
    const [notice, setNotice] = useState<KitchenNotice | null>(null);

    const clearNotice = useCallback(() => {
        setNotice(null);
    }, []);

    const refresh = useCallback(() => {
        const board = readBoard(kitchenService);
        setTickets(board.tickets);
        setProductTotals(board.productTotals);
    }, [kitchenService]);

    useEffect(() => {
        const id = setInterval(refresh, TICKET_POLL_INTERVAL_MS);
        return () => clearInterval(id);
    }, [refresh]);

    useEffect(() => {
        const id = setInterval(() => setNowMs(Date.now()), ELAPSED_TICK_INTERVAL_MS);
        return () => clearInterval(id);
    }, []);

    const toggleLine = useCallback(
        (line: OrderLine) => {
            const nextQty = isLineChecked(line) ? 0 : line.quantity;
            const res = kitchenService.setLinePrepared(line.id, nextQty);

            if (!res.ok) {
                setNotice({ message: res.error.message, tone: 'error' });
            } else {
                setNotice(null);
            }

            refresh(); // reflect the persisted prepared_qty
        }, [kitchenService, refresh],
    );

    const approveTicket = useCallback(
        (orderId: number) => {
            const res = kitchenService.approve(orderId);
            if (!res.ok) {
                setNotice({ message: res.error.message, tone: 'error' });
            } else {
                setNotice(null);
                refresh();
            }
        }, [kitchenService, refresh],
    );

    const cancelTicket = useCallback(
        (orderId: number) => {
            const res = kitchenService.cancel(orderId);
            if (!res.ok) {
                setNotice({ message: res.error.message, tone: 'error' });
            } else {
                setNotice({
                    message: `Order #${res.value.code} was cancelled.`,
                    tone: 'info',
                });
                refresh();
            }
        }, [kitchenService, refresh],
    );

    return {
        tickets,
        productTotals,
        nowMs,
        notice,
        clearNotice,
        toggleLine,
        approveTicket,
        cancelTicket,
        refresh,
    };
}
