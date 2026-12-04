// src/features/kitchen/components/TicketBoard.tsx
import type { Order, OrderLine } from '../../../shared/types/order';
import { getBoardSlotCount } from '../kitchenViewUtils';
import { TicketCard } from './TicketCard';

export interface TicketBoardProps {
  tickets: Order[];
  nowMs: number;
  onToggleLine: (line: OrderLine) => void;
  onApprove: (orderId: number) => void;
  onCancel: (orderId: number) => void;
}

export function TicketBoard({
  tickets,
  nowMs,
  onToggleLine,
  onApprove,
  onCancel,
}: TicketBoardProps) {
  const slotCount = getBoardSlotCount(tickets.length);

  return (
    <section
      aria-label="Preparing order tickets"
      className="min-h-0 flex-1 overflow-y-auto overscroll-contain pr-1"
    >
      <div className="grid grid-cols-1 content-start gap-6 sm:grid-cols-2 lg:grid-cols-3">
        {Array.from({ length: slotCount }, (_, slotIndex) => {
          const order = tickets[slotIndex];
          if (order) {
            return (
              <TicketCard
                key={order.id}
                order={order}
                nowMs={nowMs}
                onToggleLine={onToggleLine}
                onApprove={onApprove}
                onCancel={onCancel}
              />
            );
          }

          // Empty white slot card preserving the Figma 3x2 grid structure when sparse
          return (
            <div
              key={`empty-slot-${slotIndex}`}
              aria-hidden={tickets.length > 0 || slotIndex > 0}
              className="flex min-h-[328px] items-center justify-center rounded-[5px] bg-white lg:h-[328px]"
            >
              {tickets.length === 0 && slotIndex === 0 && (
                <p className="px-4 text-center text-sm font-medium text-neutral-400">
                  No preparing orders
                </p>
              )}
            </div>
          );
        })}
      </div>
    </section>
  );
}
