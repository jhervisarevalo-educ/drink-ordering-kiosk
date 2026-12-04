// src/features/kitchen/kitchenViewUtils.test.ts
import { describe, expect, it } from 'vitest';
import type { Order, OrderLine, ProductTotal } from '../../shared/types/order';
import {
  formatElapsedTime,
  groupProductTotals,
  isLineChecked,
  isTicketAllChecked,
  partitionTickets,
} from './kitchenViewUtils';

function makeLine(overrides: Partial<OrderLine> = {}): OrderLine {
  return {
    id: 1,
    menuItemId: 1,
    itemName: 'Mango',
    categoryName: 'Shakes',
    quantity: 2,
    preparedQty: 0,
    ...overrides,
  };
}

function makeOrder(id: number, lines: OrderLine[] = [makeLine()]): Order {
  return {
    id,
    code: `K0000${id}`,
    status: 'PREPARING',
    lines,
    createdAt: '2026-12-04T08:00:00.000Z',
    confirmedAt: '2026-12-04T08:01:00.000Z',
    readyAt: null,
    pickedUpAt: null,
    cancelledAt: null,
  };
}

describe('kitchenViewUtils', () => {
  describe('formatElapsedTime (KI-02)', () => {
    const base = Date.parse('2026-12-04T08:00:00.000Z');

    it('formats seconds with zero-padding and minutes without leading zero', () => {
      expect(formatElapsedTime('2026-12-04T08:00:00.000Z', base)).toBe('0:00');
      expect(formatElapsedTime('2026-12-04T08:00:00.000Z', base + 7_000)).toBe('0:07');
      expect(formatElapsedTime('2026-12-04T08:00:00.000Z', base + 367_000)).toBe('6:07');
      expect(formatElapsedTime('2026-12-04T08:00:00.000Z', base + 3_725_000)).toBe('62:05');
    });

    it('clamps null, invalid, or future timestamps to 0:00', () => {
      expect(formatElapsedTime(null, base)).toBe('0:00');
      expect(formatElapsedTime('not-a-date', base)).toBe('0:00');
      expect(formatElapsedTime('2026-12-04T08:05:00.000Z', base)).toBe('0:00');
    });
  });

  describe('isLineChecked & isTicketAllChecked (KI-03)', () => {
    it('returns true only when preparedQty meets quantity', () => {
      expect(isLineChecked(makeLine({ quantity: 2, preparedQty: 0 }))).toBe(false);
      expect(isLineChecked(makeLine({ quantity: 2, preparedQty: 1 }))).toBe(false);
      expect(isLineChecked(makeLine({ quantity: 2, preparedQty: 2 }))).toBe(true);
    });

    it('requires at least one line and all lines checked', () => {
      expect(isTicketAllChecked(makeOrder(1, []))).toBe(false);
      expect(
        isTicketAllChecked(
          makeOrder(1, [
            makeLine({ id: 1, quantity: 2, preparedQty: 2 }),
            makeLine({ id: 2, quantity: 1, preparedQty: 0 }),
          ]),
        ),
      ).toBe(false);
      expect(
        isTicketAllChecked(
          makeOrder(1, [
            makeLine({ id: 1, quantity: 2, preparedQty: 2 }),
            makeLine({ id: 2, quantity: 1, preparedQty: 1 }),
          ]),
        ),
      ).toBe(true);
    });
  });

  describe('partitionTickets (KI-01 / G-14)', () => {
    it('caps visible tickets at 6 and calculates waitingCount', () => {
      const orders = Array.from({ length: 9 }, (_, i) => makeOrder(i + 1));
      const { visible, waitingCount } = partitionTickets(orders);

      expect(visible).toHaveLength(6);
      expect(visible.map((o) => o.id)).toEqual([1, 2, 3, 4, 5, 6]);
      expect(waitingCount).toBe(3);
    });

    it('returns waitingCount 0 when 6 or fewer orders exist', () => {
      const orders = [makeOrder(1), makeOrder(2)];
      expect(partitionTickets(orders)).toEqual({
        visible: orders,
        waitingCount: 0,
      });
    });
  });

  describe('groupProductTotals (KI-06)', () => {
    it('groups totals by category while preserving order', () => {
      const totals: ProductTotal[] = [
        { categoryName: 'Shakes', itemName: 'Mango', totalQuantity: 3 },
        { categoryName: 'Shakes', itemName: 'Buko', totalQuantity: 1 },
        { categoryName: 'Fresh Fruit Desserts', itemName: 'Buko Halo-halo', totalQuantity: 2 },
      ];

      expect(groupProductTotals(totals)).toEqual([
        {
          categoryName: 'Shakes',
          items: [
            { categoryName: 'Shakes', itemName: 'Mango', totalQuantity: 3 },
            { categoryName: 'Shakes', itemName: 'Buko', totalQuantity: 1 },
          ],
        },
        {
          categoryName: 'Fresh Fruit Desserts',
          items: [
            { categoryName: 'Fresh Fruit Desserts', itemName: 'Buko Halo-halo', totalQuantity: 2 },
          ],
        },
      ]);
      expect(groupProductTotals([])).toEqual([]);
    });
  });
});
