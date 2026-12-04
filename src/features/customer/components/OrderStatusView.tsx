// src/features/customer/components/OrderStatusView.tsx
import { allowedEvents } from '../../../domain/orderDfa';
import type { Order, OrderState } from '../../../shared/types/order';
import { Button } from '../../../shared/ui/Button';
import { getOrderStateLabel } from '../customerOrderService';

export interface OrderStatusViewProps {
  order: Order;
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
  ORDERING: 'bg-kiosk-bg text-kiosk-text',
  PREPARING: 'bg-status-preparing-soft text-status-preparing',
  READY: 'bg-status-ready-soft text-status-ready',
  PICKED_UP: 'bg-status-ready-soft text-status-ready',
  CANCELLED: 'bg-status-alert-soft text-status-alert',
};

export function OrderStatusView({
  order,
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
    <div className="flex min-h-0 flex-1 flex-col justify-between gap-5">
      <div className="min-h-0 flex-1 space-y-5 overflow-y-auto overscroll-contain p-1">
        <div className="flex items-start justify-between gap-3 border-b border-kiosk-border pb-4">
          <div className="space-y-1">
            <p className="text-xs font-semibold uppercase tracking-wider text-kiosk-muted">
              Order Status
            </p>
            <div className="flex items-center gap-3">
              <h2 className="font-mono text-2xl font-extrabold text-kiosk-text">
                {order.code}
              </h2>
              <span
                className={`rounded-full px-3 py-1 text-xs font-bold ${STATUS_BADGE_CLASSES[order.status]}`}
              >
                {getOrderStateLabel(order.status)}
              </span>
            </div>
          </div>

          {order.status === 'ORDERING' && (
            <Button variant="secondary" size="sm" onClick={onBackToMenu}>
              &larr; Edit Menu
            </Button>
          )}
        </div>

        {/* Visual DFA step tracker */}
        <ol className="grid grid-cols-4 gap-2">
          {PROGRESS_STEPS.map((stepState, idx) => {
            const reached = activeStepIndex >= idx;
            return (
              <li
                key={stepState}
                className={[
                  'rounded-xl border px-2 py-2.5 text-center text-xs font-semibold',
                  reached
                    ? 'border-status-ready/40 bg-status-ready-soft text-status-ready'
                    : 'border-kiosk-border bg-kiosk-tile text-kiosk-muted',
                ].join(' ')}
              >
                {getOrderStateLabel(stepState)}
              </li>
            );
          })}
        </ol>

        {/* Contextual status guidance */}
        <div className="rounded-xl border border-kiosk-border bg-kiosk-tile p-4 text-sm text-kiosk-text">
          {order.status === 'ORDERING' && (
            <p>Review your items and press <strong>Confirm Order</strong> to send to the kitchen.</p>
          )}
          {order.status === 'PREPARING' && (
            <p>
              Your order is being prepared in the kitchen. This screen refreshes
              automatically when your food is ready.
            </p>
          )}
          {order.status === 'READY' && (
            <p className="font-semibold text-status-ready">
              Your order is Now Serving! Claim your food using code {order.code} and
              press <strong>Collect</strong>.
            </p>
          )}
        </div>

        {/* Line items summary */}
        <section className="space-y-2">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-kiosk-muted">
            Order Summary
          </h3>
          <ul className="divide-y divide-kiosk-border rounded-xl border border-kiosk-border bg-kiosk-surface">
            {order.lines.map((line) => (
              <li
                key={line.id}
                className="flex items-center justify-between px-4 py-2.5 text-sm"
              >
                <span className="font-medium text-kiosk-text">
                  <span className="mr-2 font-bold text-kiosk-cta">
                    {line.quantity}&times;
                  </span>
                  {line.itemName}
                </span>
                <span className="text-xs text-kiosk-muted">{line.categoryName}</span>
              </li>
            ))}
          </ul>
        </section>
      </div>

      {/* DFA-gated action bar */}
      <div className="flex shrink-0 flex-wrap items-center justify-between gap-3 border-t border-kiosk-border pt-4">
        <Button
          variant="danger"
          size="md"
          disabled={!canCancel}
          onClick={() => onCancel(order.id)}
        >
          Cancel Order
        </Button>

        <div className="flex items-center gap-2">
          {canConfirm && (
            <Button
              variant="primary"
              size="md"
              onClick={() => onConfirm(order.id)}
            >
              Confirm Order
            </Button>
          )}
          <Button
            variant="success"
            size="lg"
            disabled={!canCollect}
            onClick={() => onCollect(order.id)}
          >
            Collect
          </Button>
        </div>
      </div>
    </div>
  );
}
