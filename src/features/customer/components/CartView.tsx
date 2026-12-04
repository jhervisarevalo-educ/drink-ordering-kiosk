// src/features/customer/components/CartView.tsx
import { allowedEvents } from '../../../domain/orderDfa';
import type { Order } from '../../../shared/types/order';
import { Button } from '../../../shared/ui/Button';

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
      <div className="min-h-0 flex-1 space-y-4 overflow-y-auto overscroll-contain p-1">
        <div className="flex items-center justify-between gap-3 border-b border-kiosk-border pb-3">
          <div>
            <h2 className="text-xl font-bold text-kiosk-text">Your Order</h2>
            <p className="text-xs text-kiosk-muted">
              {totalQty === 0
                ? 'Your cart is empty'
                : `${totalQty} ${totalQty === 1 ? 'item' : 'items'} selected`}
            </p>
          </div>
          <Button variant="secondary" size="sm" onClick={onBackToMenu}>
            &larr; Back to Menu
          </Button>
        </div>

        {!order || order.lines.length === 0 ? (
          <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-kiosk-border bg-kiosk-tile px-6 py-12 text-center space-y-3">
            <p className="text-sm font-medium text-kiosk-muted">
              No items in your cart yet.
            </p>
            <Button variant="primary" size="md" onClick={onBackToMenu}>
              Browse Menu
            </Button>
          </div>
        ) : (
          <ul className="space-y-3">
            {order.lines.map((line) => {
              const imagePath = imagePathByItemId[line.menuItemId] ?? null;
              return (
                <li
                  key={line.id}
                  className="flex items-center justify-between gap-4 rounded-xl border border-kiosk-border bg-kiosk-tile px-4 py-3"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    {imagePath && (
                      <img
                        src={imagePath}
                        alt={line.itemName}
                        loading="lazy"
                        decoding="async"
                        className="h-12 w-12 shrink-0 rounded-lg border border-kiosk-border/60 object-cover"
                      />
                    )}
                    <div className="min-w-0">
                      <p className="truncate text-base font-semibold text-kiosk-text">
                        {line.itemName}
                      </p>
                      <p className="text-xs text-kiosk-muted">{line.categoryName}</p>
                    </div>
                  </div>

                  {/* Figma-style + / qty / - stepper (38x38 buttons) */}
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      aria-label={`Increase ${line.itemName}`}
                      onClick={() => onSetQuantity(line.menuItemId, line.quantity + 1)}
                      className="flex h-9 w-9 items-center justify-center rounded-lg border border-kiosk-border bg-kiosk-surface text-lg font-bold text-kiosk-text transition hover:bg-kiosk-bg focus:outline-none focus:ring-2 focus:ring-kiosk-cta"
                    >
                      +
                    </button>
                    <span
                      aria-label={`Quantity for ${line.itemName}`}
                      className="flex h-9 min-w-9 items-center justify-center rounded-lg bg-kiosk-bg px-2 text-sm font-bold text-kiosk-text"
                    >
                      {line.quantity}
                    </span>
                    <button
                      type="button"
                      aria-label={`Decrease ${line.itemName}`}
                      onClick={() => onSetQuantity(line.menuItemId, line.quantity - 1)}
                      className="flex h-9 w-9 items-center justify-center rounded-lg border border-kiosk-border bg-kiosk-surface text-lg font-bold text-kiosk-text transition hover:bg-kiosk-bg focus:outline-none focus:ring-2 focus:ring-kiosk-cta"
                    >
                      &minus;
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </div>

      {/* Confirm & Cancel controls (G-06) */}
      <div className="flex shrink-0 flex-wrap items-center justify-between gap-3 border-t border-kiosk-border pt-4">
        <Button
          variant="secondary"
          size="md"
          disabled={!canCancel}
          onClick={() => order && onCancel(order.id)}
        >
          Cancel Order
        </Button>

        <Button
          variant="primary"
          size="lg"
          disabled={!canConfirm}
          onClick={() => order && onConfirm(order.id)}
        >
          Confirm Order
        </Button>
      </div>
    </div>
  );
}
