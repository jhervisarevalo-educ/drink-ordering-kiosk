// src/features/customer/components/CartView.tsx
import { allowedEvents } from '../../../domain/orderDfa';
import type { Order } from '../../../shared/types/order';
import { formatPrice } from '../../../shared/utils/price';

export interface CartViewProps {
  order: Order | null;
  imagePathByItemId?: Record<number, string | null>;
  onSetQuantity: (menuItemId: number, qty: number) => void;
  onConfirm: (orderId: number) => void;
  onCancel: (orderId: number) => void;
  onBackToMenu: () => void;
}

export function CartView({
  order,
  imagePathByItemId = {},
  onSetQuantity,
  onConfirm,
  onCancel,
  onBackToMenu,
}: CartViewProps) {
  const allowed = order ? allowedEvents(order.status) : [];
  const canConfirm = order !== null && allowed.includes('confirm');
  const canCancel = order !== null && allowed.includes('cancel');
  const totalQty = order
    ? order.lines.reduce((sum, line) => sum + line.quantity, 0)
    : 0;

  return (
    <div className="flex min-h-0 flex-1 flex-col justify-between gap-4">
      {/* Top header */}
      <div className="flex shrink-0 flex-wrap items-center justify-between gap-3 border-b-2 border-kiosk-border/70 pb-3.5">
        <div className="flex items-center gap-3">
          <h2 className="font-display text-kiosk-title font-extrabold tracking-tight text-kiosk-text">
            Your Order
          </h2>
          <span className="rounded-full border border-kiosk-border bg-kiosk-bg px-3 py-1 text-kiosk-meta font-bold text-kiosk-text">
            {totalQty === 0
              ? 'Empty'
              : `${totalQty} ${totalQty === 1 ? 'item' : 'items'}`}
          </span>
        </div>

        <button
          type="button"
          onClick={onBackToMenu}
          className="inline-flex min-h-[48px] items-center gap-2 rounded-2xl border-2 border-kiosk-border bg-kiosk-tile px-4 font-display text-kiosk-body font-extrabold text-kiosk-text transition-transform duration-100 active:scale-[0.97] active:bg-kiosk-bg"
        >
          <span aria-hidden="true">&larr;</span>
          <span>Back to Menu</span>
        </button>
      </div>

      {/* Scrollable cart lines (left scrollbar matching Menu & Product Detail) */}
      <div className="kiosk-scrollbar min-h-0 flex-1 overflow-y-auto overscroll-contain pl-2 pr-1 py-1 [direction:rtl]">
        <div className="[direction:ltr]">
          {!order || order.lines.length === 0 ? (
            <div className="flex flex-col items-center justify-center gap-4 rounded-3xl border-2 border-dashed border-kiosk-border bg-kiosk-tile px-6 py-14 text-center">
              <div
                aria-hidden="true"
                className="flex h-16 w-16 items-center justify-center rounded-2xl bg-kiosk-bg text-kiosk-muted"
              >
                <svg
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth={2}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  className="h-8 w-8"
                >
                  <path d="m15 11-1 9" />
                  <path d="m19 11-4-7" />
                  <path d="M2 11h20" />
                  <path d="m3.5 11 1.6 7.4a2 2 0 0 0 2 1.6h9.8a2 2 0 0 0 2-1.6l1.7-7.4" />
                  <path d="M4.5 15.5h15" />
                  <path d="m5 11 4-7" />
                  <path d="m9 11 1 9" />
                </svg>
              </div>
              <div className="space-y-1">
                <p className="font-display text-kiosk-heading font-extrabold text-kiosk-text">
                  Your basket is empty
                </p>
                <p className="text-kiosk-body font-medium text-kiosk-muted">
                  Tap any drink from the menu to start your order.
                </p>
              </div>
              <button
                type="button"
                onClick={onBackToMenu}
                className="inline-flex min-h-[54px] items-center justify-center rounded-2xl bg-kiosk-cta px-7 font-display text-kiosk-body font-extrabold text-white shadow-kiosk-cta transition-transform duration-100 active:scale-[0.97] active:bg-kiosk-cta-pressed"
              >
                Browse Menu
              </button>
            </div>
          ) : (
            <ul className="space-y-3">
              {order.lines.map((line) => {
                const imagePath = imagePathByItemId[line.menuItemId] ?? null;
                return (
                  <li
                    key={line.id}
                    className="flex items-center justify-between gap-4 rounded-2xl border-2 border-kiosk-border bg-kiosk-tile p-3.5 shadow-kiosk-card"
                  >
                    <div className="flex min-w-0 items-center gap-3.5">
                      {imagePath && (
                        <img
                          src={imagePath}
                          alt={line.itemName}
                          loading="lazy"
                          decoding="async"
                          className="h-16 w-16 shrink-0 rounded-xl border border-kiosk-border/70 bg-kiosk-surface object-cover"
                        />
                      )}
                      <div className="min-w-0 space-y-0.5">
                        <p className="truncate font-display text-kiosk-card font-extrabold text-kiosk-text">
                          {line.itemName}
                        </p>
                        <p className="truncate text-kiosk-meta font-semibold text-kiosk-muted">
                          {line.categoryName} &middot;{' '}
                          <span className="tabular-nums">
                            {formatPrice(line.unitPriceCents)}
                          </span>{' '}
                          each
                        </p>
                      </div>
                    </div>

                    <div className="flex shrink-0 items-center gap-3.5">
                      <span className="min-w-[84px] text-right font-display text-kiosk-card font-extrabold tabular-nums text-kiosk-cta">
                        {formatPrice(line.lineTotalCents)}
                      </span>

                      {/* Chunky touchscreen stepper */}
                      <div className="inline-flex shrink-0 items-center gap-2 rounded-xl border border-kiosk-border bg-kiosk-surface p-1.5">
                        <button
                          type="button"
                          aria-label={`Decrease ${line.itemName}`}
                          onClick={() => onSetQuantity(line.menuItemId, line.quantity - 1)}
                          className="flex h-12 w-12 items-center justify-center rounded-xl border-2 border-kiosk-border bg-kiosk-tile text-2xl font-extrabold text-kiosk-text transition-transform duration-100 active:scale-95 active:bg-kiosk-bg"
                        >
                          &minus;
                        </button>
                        <span
                          aria-label={`Quantity for ${line.itemName}`}
                          className="flex h-12 min-w-[44px] items-center justify-center px-2 font-display text-xl font-extrabold tabular-nums text-kiosk-text"
                        >
                          {line.quantity}
                        </span>
                        <button
                          type="button"
                          aria-label={`Increase ${line.itemName}`}
                          onClick={() => onSetQuantity(line.menuItemId, line.quantity + 1)}
                          className="flex h-12 w-12 items-center justify-center rounded-xl bg-kiosk-cta text-2xl font-extrabold text-white transition-transform duration-100 active:scale-95 active:bg-kiosk-cta-pressed"
                        >
                          +
                        </button>
                      </div>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </div>

      {/* Order Total strip + Prominent bottom action bar */}
      <div className="flex shrink-0 flex-col gap-3 border-t-2 border-kiosk-border/70 pt-3.5">
        {order && order.lines.length > 0 && (
          <div className="flex items-baseline justify-between rounded-2xl border border-kiosk-border bg-kiosk-bg px-4 py-3">
            <div className="flex items-baseline gap-2">
              <span className="font-display text-kiosk-title font-extrabold text-kiosk-text">
                Total
              </span>
              <span className="text-kiosk-meta font-semibold text-kiosk-muted">
                ({totalQty} {totalQty === 1 ? 'item' : 'items'})
              </span>
            </div>
            <span className="font-display text-2xl font-extrabold tabular-nums text-kiosk-cta">
              {formatPrice(order.totalCents)}
            </span>
          </div>
        )}

        <div className="flex items-center gap-3">
          <button
            type="button"
            disabled={!canCancel}
            onClick={() => order && onCancel(order.id)}
            className="inline-flex min-h-[58px] items-center justify-center rounded-2xl border-2 border-kiosk-border bg-kiosk-tile px-6 font-display text-kiosk-body font-extrabold text-kiosk-text transition-transform duration-100 active:scale-[0.97] active:bg-kiosk-bg disabled:opacity-35"
          >
            Cancel Order
          </button>

          <button
            type="button"
            disabled={!canConfirm}
            onClick={() => order && onConfirm(order.id)}
            className="inline-flex min-h-[58px] flex-1 items-center justify-center rounded-2xl bg-kiosk-cta px-6 font-display text-lg font-extrabold text-white shadow-kiosk-cta transition-transform duration-100 active:scale-[0.98] active:bg-kiosk-cta-pressed disabled:opacity-35 disabled:shadow-none"
          >
            Confirm Order
          </button>
        </div>
      </div>
    </div>
  );
}
