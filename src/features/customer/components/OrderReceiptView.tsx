// src/features/customer/components/OrderReceiptView.tsx
import { formatPrice } from '../../../shared/utils/price';

export interface OrderReceiptViewProps {
  orderCode: string;
  totalCents?: number;
  onDownload: () => void;
  onNewOrder: () => void;
}

export function OrderReceiptView({
  orderCode,
  totalCents,
  onDownload,
  onNewOrder,
}: OrderReceiptViewProps) {
  return (
    <div className="flex min-h-0 flex-1 flex-col justify-between gap-6">
      {/* Centered order confirmation state (no inline receipt preview) */}
      <div className="flex min-h-0 flex-1 flex-col items-center justify-center px-4 text-center">
        <span
          aria-hidden="true"
          className="flex h-20 w-20 items-center justify-center rounded-3xl bg-status-ready text-white shadow-kiosk-card"
        >
          <svg
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth={3}
            strokeLinecap="round"
            strokeLinejoin="round"
            className="h-10 w-10"
          >
            <path d="M20 6 9 17l-5-5" />
          </svg>
        </span>

        <h2 className="mt-6 font-display text-kiosk-heading font-extrabold tracking-tight text-kiosk-text">
          Order Confirmed!
        </h2>

        <p className="mt-2 max-w-md text-kiosk-body font-semibold text-kiosk-muted">
          Your receipt has been saved.
        </p>

        <div className="mt-6 flex flex-col items-center gap-1.5 rounded-2xl border-2 border-kiosk-border bg-kiosk-bg px-6 py-3.5">
          <span className="font-mono text-kiosk-title font-extrabold tracking-wider text-kiosk-text">
            Order #{orderCode}
          </span>
          {typeof totalCents === 'number' && (
            <span className="font-display text-kiosk-body font-extrabold tabular-nums text-kiosk-cta">
              Total: {formatPrice(totalCents)}
            </span>
          )}
        </div>
      </div>

      {/* Bottom action bar (Download Receipt fallback + New Order — no Cancel) */}
      <div className="flex shrink-0 items-center gap-3 border-t-2 border-kiosk-border/70 pt-4">
        <button
          type="button"
          onClick={onDownload}
          className="inline-flex min-h-[58px] items-center justify-center gap-2 rounded-2xl border-2 border-kiosk-border bg-kiosk-tile px-5 font-display text-kiosk-body font-extrabold text-kiosk-text transition-transform duration-100 active:scale-[0.97] active:bg-kiosk-bg"
        >
          <span>Download Receipt</span>
        </button>

        <button
          type="button"
          onClick={onNewOrder}
          className="inline-flex min-h-[58px] flex-1 items-center justify-center rounded-2xl bg-kiosk-cta px-6 font-display text-lg font-extrabold text-white shadow-kiosk-cta transition-transform duration-100 active:scale-[0.98] active:bg-kiosk-cta-pressed"
        >
          New Order
        </button>
      </div>
    </div>
  );
}
