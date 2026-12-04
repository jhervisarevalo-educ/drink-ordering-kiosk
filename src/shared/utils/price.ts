// src/shared/utils/price.ts
export const CURRENCY_SYMBOL = '₱';

export function calculateLineTotalCents(unitPriceCents: number, quantity: number): number {
  return unitPriceCents * quantity;
}

export function calculateOrderTotalCents(
  lines: ReadonlyArray<{ lineTotalCents: number }>,
): number {
  return lines.reduce((sum, line) => sum + line.lineTotalCents, 0);
}

/**
 * Formats integer centavos as a Philippine Peso string (e.g., 9900 -> "₱99.00", 123450 -> "₱1,234.50").
 * Uses deterministic grouping so output is identical across browser and Node locales.
 */
export function formatPrice(cents: number): string {
  const isNegative = cents < 0;
  const absCents = Math.round(Math.abs(cents));
  const pesos = Math.floor(absCents / 100);
  const centavos = String(absCents % 100).padStart(2, '0');
  const groupedPesos = pesos.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  return `${isNegative ? '-' : ''}${CURRENCY_SYMBOL}${groupedPesos}.${centavos}`;
}
