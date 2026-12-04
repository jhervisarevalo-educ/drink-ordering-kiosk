// src/features/kitchen/components/TicketCard.tsx
import { allowedEvents } from '../../../domain/orderDfa';
import type { Order, OrderLine } from '../../../shared/types/order';
import {
  formatElapsedTime,
  isLineChecked,
  isTicketAllChecked,
} from '../kitchenViewUtils';

export interface TicketCardProps {
  order: Order;
  nowMs: number;
  onToggleLine: (line: OrderLine) => void;
  onApprove: (orderId: number) => void;
  onCancel: (orderId: number) => void;
}

export function TicketCard({
  order,
  nowMs,
  onToggleLine,
  onApprove,
  onCancel,
}: TicketCardProps) {
  const allChecked = isTicketAllChecked(order);
  const canCancel = allowedEvents(order.status).includes('cancel');
  const elapsedLabel = formatElapsedTime(order.confirmedAt, nowMs);

  return (
    <article
      aria-label={`Order ${order.code}`}
      className="flex min-h-[328px] flex-col justify-between overflow-hidden bg-white lg:h-[328px]"
    >
      {/* Ticket header: red (#f24e40) while unchecked, green (#30c032) when all checked */}
      <header
        className={[
          'flex h-[65px] shrink-0 items-center justify-between px-4 text-white transition-colors',
          allChecked ? 'bg-kitchen-ticket-green' : 'bg-kitchen-ticket-red',
        ].join(' ')}
      >
        <span className="text-[20px] font-extrabold tabular-nums">
          {elapsedLabel}
        </span>
        <span className="text-[20px] font-bold tracking-tight">
          #{order.code}
        </span>
      </header>

      {/* Order line items with per-line prepared checkboxes */}
      <div className="flex-1 overflow-y-auto px-3 py-2">
        <ul className="space-y-0.5">
          {order.lines.map((line) => {
            const checked = isLineChecked(line);
            return (
              <li key={line.id}>
                <button
                  type="button"
                  role="checkbox"
                  aria-checked={checked}
                  aria-label={`${line.quantity}x ${line.itemName} prepared`}
                  onClick={() => onToggleLine(line)}
                  className="flex w-full cursor-pointer items-center justify-between gap-2 border-b border-black px-1 py-2 text-left transition hover:bg-black/5 focus:outline-none focus-visible:ring-2 focus-visible:ring-black/40"
                >
                  <span className="flex min-w-0 items-baseline gap-2.5">
                    <span className="shrink-0 text-[17px] font-bold tabular-nums text-black">
                      {line.quantity}x
                    </span>
                    <span className="break-words text-[17px] font-bold leading-tight text-black">
                      {line.itemName}
                    </span>
                  </span>

                  {/* 19x19 #d9d9d9 checkbox matching Figma (25:60..25:87) */}
                  <span
                    aria-hidden="true"
                    className="flex size-[19px] shrink-0 items-center justify-center bg-[#d9d9d9]"
                  >
                    {checked && (
                      <svg
                        viewBox="0 0 16 16"
                        className="size-[15px] text-black"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2.4"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      >
                        <path d="M3 8.5l3.2 3.2L13 4.5" />
                      </svg>
                    )}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      </div>

      {/* Ticket action bar: cancel order (PREPARING -> CANCELLED) and confirm (PREPARING -> READY) */}
      <footer className="flex shrink-0 items-center justify-between gap-2 px-3 py-3">
        <button
          type="button"
          disabled={!canCancel}
          onClick={() => onCancel(order.id)}
          className={[
            'flex h-[30px] items-center justify-center rounded-[20px] border bg-white px-3 text-[14px] font-normal leading-none transition',
            'focus:outline-none focus-visible:ring-2 focus-visible:ring-kitchen-ticket-red',
            canCancel
              ? 'cursor-pointer border-kitchen-ticket-red text-kitchen-ticket-red hover:bg-kitchen-ticket-red hover:text-white'
              : 'cursor-not-allowed border-black/22 text-black/22',
          ].join(' ')}
        >
          cancel order
        </button>

        <button
          type="button"
          disabled={!allChecked}
          onClick={() => onApprove(order.id)}
          className={[
            'flex h-[30px] w-[105px] items-center justify-center rounded-[20px] border bg-white text-[15px] font-normal leading-none transition',
            'focus:outline-none focus-visible:ring-2 focus-visible:ring-black',
            allChecked
              ? 'cursor-pointer border-black text-black hover:bg-black hover:text-white'
              : 'cursor-not-allowed border-black/22 text-black/22',
          ].join(' ')}
        >
          confirm
        </button>
      </footer>
    </article>
  );
}
