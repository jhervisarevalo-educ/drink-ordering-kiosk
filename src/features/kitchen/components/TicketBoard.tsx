// src/features/kitchen/components/TicketBoard.tsx
import type { Order, OrderLine } from '../../../shared/types/order';
import { MAX_VISIBLE_TICKETS } from '../kitchenViewUtils';
import { TicketCard } from './TicketCard';

export interface TicketBoardProps {
  tickets: Order[];
  nowMs: number;
  onToggleLine: (line: OrderLine) => void;
  onApprove: (orderId: number) => void;
}

const SLOT_INDICES = Array.from({ length: MAX_VISIBLE_TICKETS }, (_, i) => i);

export function TicketBoard({
  tickets,
  nowMs,
  onToggleLine,
  onApprove,
}: TicketBoardProps) {
  return (
    <section
      aria-label="Preparing order tickets"
      className="grid flex-1 grid-cols-1 content-start gap-6 sm:grid-cols-2 lg:grid-cols-3"
    >
      {SLOT_INDICES.map((slotIndex) => {
        const order = tickets[slotIndex];
        if (order) {
          return (
            <TicketCard
              key={order.id}
              order={order}
              nowMs={nowMs}
              onToggleLine={onToggleLine}
              onApprove={onApprove}
            />
          );
        }

        // Empty white slot card preserving the Figma 3x2 grid structure
        return (
          <div
            key={`empty-slot-${slotIndex}`}
            aria-hidden={tickets.length > 0 || slotIndex > 0}
            className="flex min-h-[328px] items-center justify-center bg-white lg:h-[328px]"
          >
            {tickets.length === 0 && slotIndex === 0 && (
              <p className="px-4 text-center text-sm font-medium text-neutral-400">
                No preparing orders
              </p>
            )}
          </div>
        );
      })}
    </section>
  );
}
