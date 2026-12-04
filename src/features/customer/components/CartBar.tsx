// src/features/customer/components/CartBar.tsx
import { formatPrice } from '../../../shared/utils/price';

export interface CartBarProps {
  totalItems: number;
  totalCents?: number;
  label?: string;
  onOpenCart: () => void;
}

export function CartBar({
  totalItems,
  totalCents,
  label = 'View your orders',
  onOpenCart,
}: CartBarProps) {
  return (
    <div className="relative pt-2 pr-2.5 pb-1 pl-2.5">
      <button
        type="button"
        onClick={onOpenCart}
        className="flex w-full items-center justify-center gap-3.5 rounded-2xl bg-kiosk-cta px-5 py-3.5 text-white shadow-sm transition hover:bg-kiosk-cta-hover focus:outline-none focus:ring-2 focus:ring-kiosk-cta focus:ring-offset-2 xl:gap-4 xl:px-6 xl:py-4"
      >
        <span
          aria-hidden="true"
          className="flex h-10 w-10 items-center justify-center rounded-full bg-white/20"
        >
          <svg
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth={2}
            strokeLinecap="round"
            strokeLinejoin="round"
            className="h-5 w-5"
          >
            <path d="m15 11-1 9" />
            <path d="m19 11-4-7" />
            <path d="M2 11h20" />
            <path d="m3.5 11 1.6 7.4a2 2 0 0 0 2 1.6h9.8a2 2 0 0 0 2-1.6l1.7-7.4" />
            <path d="M4.5 15.5h15" />
            <path d="m5 11 4-7" />
            <path d="m9 11 1 9" />
          </svg>
        </span>
        <span className="text-base font-semibold tracking-tight">{label}</span>
        {totalItems > 0 && typeof totalCents === 'number' && (
          <span className="rounded-full bg-white/20 px-3 py-1 font-display text-sm font-extrabold tabular-nums text-white">
            {formatPrice(totalCents)}
          </span>
        )}
      </button>

      {totalItems > 0 && (
        <span
          aria-label={`${totalItems} items in cart`}
          className="pointer-events-none absolute right-0.5 top-0 flex h-7 min-w-7 items-center justify-center rounded-full bg-kiosk-text px-2 text-xs font-bold text-white shadow-sm"
        >
          {totalItems}
        </span>
      )}
    </div>
  );
}
