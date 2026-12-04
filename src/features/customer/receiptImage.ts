// src/features/customer/receiptImage.ts
import type { Order } from '../../shared/types/order';
import { formatPrice } from '../../shared/utils/price';

const CANVAS_WIDTH = 480;
const PADDING_X = 36;
const CONTENT_WIDTH = CANVAS_WIDTH - PADDING_X * 2;
const MONO_FONT = '"Consolas", "Courier New", "Segoe UI", ui-monospace, monospace';

function drawDashedRule(
  ctx: CanvasRenderingContext2D,
  y: number,
  style: 'double' | 'single' = 'single',
): void {
  ctx.strokeStyle = '#000000';
  ctx.lineWidth = style === 'double' ? 2 : 1.5;
  ctx.setLineDash(style === 'double' ? [] : [8, 6]);

  ctx.beginPath();
  ctx.moveTo(PADDING_X, y);
  ctx.lineTo(CANVAS_WIDTH - PADDING_X, y);
  ctx.stroke();

  if (style === 'double') {
    ctx.beginPath();
    ctx.moveTo(PADDING_X, y + 5);
    ctx.lineTo(CANVAS_WIDTH - PADDING_X, y + 5);
    ctx.stroke();
  }

  ctx.setLineDash([]);
}

function truncateToFit(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
): string {
  if (ctx.measureText(text).width <= maxWidth) return text;
  let clipped = text;
  while (clipped.length > 1 && ctx.measureText(`${clipped}...`).width > maxWidth) {
    clipped = clipped.slice(0, -1);
  }
  return `${clipped}...`;
}

/**
 * Renders a simple black-and-white thermal paper receipt PNG as a data URL.
 * Pure #FFFFFF background and #000000 ink, 100% offline.
 */
export function renderOrderReceiptDataUrl(order: Order): string | null {
  if (typeof document === 'undefined') return null;

  const lineHeight = 32;
  const itemRowsHeight = Math.max(1, order.lines.length) * lineHeight;
  const totalHeight = 340 + itemRowsHeight + 132;

  const canvas = document.createElement('canvas');
  canvas.width = CANVAS_WIDTH;
  canvas.height = totalHeight;

  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  // Pure white thermal paper background
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, CANVAS_WIDTH, totalHeight);

  // Subtle black outer border
  ctx.strokeStyle = '#000000';
  ctx.lineWidth = 2;
  ctx.strokeRect(10, 10, CANVAS_WIDTH - 20, totalHeight - 20);

  ctx.fillStyle = '#000000';
  ctx.textBaseline = 'middle';

  // Header
  drawDashedRule(ctx, 36, 'double');
  ctx.textAlign = 'center';
  ctx.font = `bold 24px ${MONO_FONT}`;
  ctx.fillText('ORDER RECEIPT', CANVAS_WIDTH / 2, 68);
  drawDashedRule(ctx, 94, 'double');

  // Order Number hero block
  ctx.font = `bold 16px ${MONO_FONT}`;
  ctx.fillText('ORDER NUMBER', CANVAS_WIDTH / 2, 134);

  ctx.font = `bold 52px ${MONO_FONT}`;
  ctx.fillText(order.code, CANVAS_WIDTH / 2, 184);

  // Column header
  drawDashedRule(ctx, 232, 'single');
  ctx.font = `bold 16px ${MONO_FONT}`;
  ctx.textAlign = 'left';
  ctx.fillText('QTY', PADDING_X, 256);
  ctx.fillText('ITEM', PADDING_X + 64, 256);
  ctx.textAlign = 'right';
  ctx.fillText('AMOUNT', CANVAS_WIDTH - PADDING_X, 256);
  drawDashedRule(ctx, 278, 'single');

  // Ordered items with right-aligned line amounts
  let y = 306;
  for (const line of order.lines) {
    const amountText = formatPrice(line.lineTotalCents);

    ctx.textAlign = 'right';
    ctx.font = `18px ${MONO_FONT}`;
    const amountWidth = ctx.measureText(amountText).width;
    ctx.fillText(amountText, CANVAS_WIDTH - PADDING_X, y);

    ctx.textAlign = 'left';
    ctx.font = `bold 18px ${MONO_FONT}`;
    ctx.fillText(`${line.quantity}x`, PADDING_X, y);

    ctx.font = `18px ${MONO_FONT}`;
    const maxItemWidth = Math.max(80, CONTENT_WIDTH - 64 - amountWidth - 14);
    const fittedName = truncateToFit(ctx, line.itemName, maxItemWidth);
    ctx.fillText(fittedName, PADDING_X + 64, y);
    y += lineHeight;
  }

  // Summary footer (TOTAL ITEMS + bold TOTAL)
  const totalQty = order.lines.reduce((sum, line) => sum + line.quantity, 0);
  drawDashedRule(ctx, y + 6, 'single');

  ctx.font = `16px ${MONO_FONT}`;
  ctx.textAlign = 'left';
  ctx.fillText('TOTAL ITEMS', PADDING_X, y + 34);
  ctx.textAlign = 'right';
  ctx.fillText(String(totalQty), CANVAS_WIDTH - PADDING_X, y + 34);

  ctx.font = `bold 22px ${MONO_FONT}`;
  ctx.textAlign = 'left';
  ctx.fillText('TOTAL', PADDING_X, y + 70);
  ctx.textAlign = 'right';
  ctx.fillText(formatPrice(order.totalCents), CANVAS_WIDTH - PADDING_X, y + 70);

  drawDashedRule(ctx, y + 98, 'double');

  ctx.textAlign = 'center';
  ctx.font = `15px ${MONO_FONT}`;
  ctx.fillText('Watch Now Serving to claim', CANVAS_WIDTH / 2, y + 130);

  try {
    return canvas.toDataURL('image/png');
  } catch {
    return null;
  }
}

/**
 * Triggers a browser download of `receipt-<CODE>.png`.
 */
export function downloadOrderReceipt(
  order: Order,
  preRenderedUrl?: string | null,
): boolean {
  if (typeof document === 'undefined') return false;

  const url = preRenderedUrl ?? renderOrderReceiptDataUrl(order);
  if (!url) return false;

  const link = document.createElement('a');
  link.href = url;
  link.download = `receipt-${order.code}.png`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  return true;
}
