// src/shared/utils/price.test.ts
import { describe, expect, it } from 'vitest';
import {
  CURRENCY_SYMBOL,
  calculateLineTotalCents,
  calculateOrderTotalCents,
  formatPrice,
} from './price';

describe('price utilities', () => {
  it('uses Philippine Peso symbol', () => {
    expect(CURRENCY_SYMBOL).toBe('₱');
  });

  it('calculates line totals from unit price cents and quantity', () => {
    expect(calculateLineTotalCents(9900, 1)).toBe(9900);
    expect(calculateLineTotalCents(9900, 3)).toBe(29700);
    expect(calculateLineTotalCents(8500, 0)).toBe(0);
  });

  it('calculates order totals from line totals', () => {
    expect(calculateOrderTotalCents([])).toBe(0);
    expect(
      calculateOrderTotalCents([
        { lineTotalCents: 19800 },
        { lineTotalCents: 11900 },
        { lineTotalCents: 8500 },
      ]),
    ).toBe(40200);
  });

  it('formats integer centavos deterministically with thousands separators', () => {
    expect(formatPrice(0)).toBe('₱0.00');
    expect(formatPrice(50)).toBe('₱0.50');
    expect(formatPrice(8500)).toBe('₱85.00');
    expect(formatPrice(9500)).toBe('₱95.00');
    expect(formatPrice(9900)).toBe('₱99.00');
    expect(formatPrice(11900)).toBe('₱119.00');
    expect(formatPrice(123450)).toBe('₱1,234.50');
    expect(formatPrice(100000000)).toBe('₱1,000,000.00');
    expect(formatPrice(-500)).toBe('-₱5.00');
  });
});
