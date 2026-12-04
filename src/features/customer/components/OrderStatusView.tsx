// src/features/customer/components/OrderStatusView.tsx
import { allowedEvents } from '../../../domain/orderDfa';
import type { Order, OrderState } from '../../../shared/types/order';
import { formatPrice } from '../../../shared/utils/price';
import { getOrderStateLabel } from '../customerOrderService';

export interface OrderStatusViewProps {
  order: Order;
  imagePathByItemId?: Record<number, string | null>;
  onConfirm: (orderId: number) => void;
  onCancel: (orderId: number) => void;
  onCollect: (orderId: number) => void;
  onBackToMenu: () => void;
}

const PROGRESS_STEPS: OrderState[] = [
  'ORDERING',
  'PREPARING',
  'READY',
  'PICKED_UP',
];

const STATUS_BADGE_CLASSES: Record<OrderState, string> = {
  ORDERING: 'bg-kiosk-bg text-kiosk-text border-kiosk-border',
  PREPARING: 'bg-status-preparing-soft text-status-preparing border-status-preparing/30',
  READY: 'bg-status-ready-soft text-status-ready border-status-ready/30',
  PICKED_UP: 'bg-status-ready-soft text-status-ready border-status-ready/30',
  CANCELLED: 'bg-status-alert-soft text-status-alert border-status-alert/30',
};

export function OrderStatusView({
  order,
  imagePathByItemId = {},
  onConfirm,
  onCancel,
  onCollect,
  onBackToMenu,
}: OrderStatusViewProps) {
  const allowed = allowedEvents(order.status);
  const canConfirm = allowed.includes('confirm');
  const canCancel = allowed.includes('cancel');
  const canCollect = allowed.includes('collect');
  const activeStepIndex = PROGRESS_STEPS.indexOf(order.status);

  return (
    <div className="flex min-h-0 flex-1 flex-col justify-between gap-4">
      {/* Top header */}
      <div className="flex shrink-0 flex-wrap items-center justify-between gap-3 border-b-2 border-kiosk-border/70 pb-3.5">
        <div className="space-y-1">
          <p className="text-kiosk-meta font-bold uppercase tracking-wider text-kiosk-muted">
            Order Status
          </p>
          <div className="flex items-center gap-3">
            <h2 className="font-mono text-3xl font-extrabold tracking-wide tabular-nums text-kiosk-text">
              {order.code}
            </h2>
            <span
              className={`rounded-full border px-3.5 py-1 text-kiosk-meta font-extrabold ${STATUS_BADGE_CLASSES[order.status]}`}
            >
              {getOrderStateLabel(order.status)}
            </span>
          </div>
        </div>

        {(order.status === 'ORDERING' || order.status === 'PREPARING') && (
          <button
            type="button"
            onClick={onBackToMenu}
            className="inline-flex min-h-[48px] items-center gap-2 rounded-2xl border-2 border-kiosk-border bg-kiosk-tile px-4 font-display text-kiosk-body font-extrabold text-kiosk-text transition-transform duration-100 active:scale-[0.97] active:bg-kiosk-bg"
          >
            <span aria-hidden="true">&larr;</span>
            <span>{order.status === 'ORDERING' ? 'Edit Menu' : 'Back to Menu'}</span>
          </button>
        )}
      </div>

      {/* Scrollable status body (left scrollbar) */}
      <div className="kiosk-scrollbar min-h-0 flex-1 overflow-y-auto overscroll-contain pl-2 pr-1 py-1 [direction:rtl]">
        <div className="space-y-5 [direction:ltr]">
          {/* Visual DFA step tracker */}
          <ol className="grid grid-cols-4 gap-2.5">
            {PROGRESS_STEPS.map((stepState, idx) => {
              const reached = activeStepIndex >= idx;
              return (
                <li
                  key={stepState}
                  className={[
                    'rounded-2xl border-2 px-2 py-3 text-center font-display text-kiosk-meta font-extrabold',
                    reached
                      ? 'border-status-ready/50 bg-status-ready-soft text-status-ready'
                      : 'border-kiosk-border bg-kiosk-tile text-kiosk-muted',
                  ].join(' ')}
                >
                  {getOrderStateLabel(stepState)}
                </li>
              );
            })}
          </ol>

          {/* Contextual status guidance */}
          <div
            className={[
              'rounded-2xl border-2 p-4 text-kiosk-body font-semibold leading-relaxed',
              order.status === 'READY'
                ? 'border-status-ready/40 bg-status-ready-soft text-status-ready'
                : order.status === 'PREPARING'
                  ? 'border-status-preparing/35 bg-status-preparing-soft text-kiosk-text'
                  : 'border-kiosk-border bg-kiosk-tile text-kiosk-text',
            ].join(' ')}
          >
            {order.status === 'ORDERING' && (
              <p>
                Review your items and tap <strong>Confirm Order</strong> to send
                to the kitchen.
              </p>
            )}
            {order.status === 'PREPARING' && (
              <p>
                Your order is being freshly blended in the kitchen. This screen
                updates automatically as soon as it is ready!
              </p>
            )}
            {order.status === 'READY' && (
              <p>
                Your order is <strong>Now Serving!</strong> Claim your drinks at
                the counter using code{' '}
                <span className="font-mono font-extrabold">{order.code}</span>{' '}
                and tap <strong>Collect</strong>.
              </p>
            )}
          </div>

          {/* Line items summary */}
          <section className="space-y-2.5">
            <h3 className="text-kiosk-meta font-bold uppercase tracking-wider text-kiosk-muted">
              Order Summary
            </h3>
            <ul className="space-y-2.5">
              {order.lines.map((line) => {
                const imagePath = imagePathByItemId[line.menuItemId] ?? null;
                return (
                  <li
                    key={line.id}
                    className="flex items-center justify-between gap-3 rounded-2xl border-2 border-kiosk-border bg-kiosk-tile px-3.5 py-2.5 shadow-kiosk-card"
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      {imagePath && (
                        <img
                          src={imagePath}
                          alt={line.itemName}
                          loading="lazy"
                          decoding="async"
                          className="h-12 w-12 shrink-0 rounded-xl border border-kiosk-border/70 bg-kiosk-surface object-cover"
                        />
                      )}
                      <div className="min-w-0">
                        <p className="truncate font-display text-kiosk-card font-extrabold text-kiosk-text">
                          <span className="mr-2 inline-flex min-w-7 items-center justify-center rounded-lg bg-kiosk-cta px-2 py-0.5 text-kiosk-meta font-extrabold text-white">
                            {line.quantity}&times;
                          </span>
                          {line.itemName}
                        </p>
                      </div>
                    </div>
                    <span className="shrink-0 font-display text-kiosk-body font-extrabold tabular-nums text-kiosk-cta">
                      {formatPrice(line.lineTotalCents)}
                    </span>
                  </li>
                );
              })}
            </ul>
            <div className="flex items-baseline justify-between rounded-2xl border border-kiosk-border bg-kiosk-bg px-4 py-3">
              <span className="font-display text-kiosk-body font-extrabold text-kiosk-text">
                Total
              </span>
              <span className="font-display text-xl font-extrabold tabular-nums text-kiosk-cta">
                {formatPrice(order.totalCents)}
              </span>
            </div>
          </section>
        </div>
      </div>

      {/* Prominent DFA-gated bottom action bar */}
      <div className="flex shrink-0 flex-wrap items-center justify-between gap-3 border-t-2 border-kiosk-border/70 pt-4">
        <button
          type="button"
          disabled={!canCancel}
          onClick={() => onCancel(order.id)}
          className="inline-flex min-h-[58px] items-center justify-center rounded-2xl bg-status-alert px-6 font-display text-kiosk-body font-extrabold text-white transition-transform duration-100 active:scale-[0.97] active:brightness-90 disabled:opacity-35"
        >
          Cancel Order
        </button>

        <div className="flex flex-1 items-center justify-end gap-3">
          {canConfirm && (
            <button
              type="button"
              onClick={() => onConfirm(order.id)}
              className="inline-flex min-h-[58px] items-center justify-center rounded-2xl bg-kiosk-cta px-6 font-display text-lg font-extrabold text-white shadow-kiosk-cta transition-transform duration-100 active:scale-[0.98] active:bg-kiosk-cta-pressed"
            >
              Confirm Order
            </button>
          )}
          <button
            type="button"
            disabled={!canCollect}
            onClick={() => onCollect(order.id)}
            className="inline-flex min-h-[58px] flex-1 max-w-[260px] items-center justify-center rounded-2xl bg-status-ready px-6 font-display text-lg font-extrabold text-white transition-transform duration-100 active:scale-[0.98] active:brightness-90 disabled:opacity-35"
          >
            Collect
          </button>
        </div>
      </div>
    </div>
  );
}
