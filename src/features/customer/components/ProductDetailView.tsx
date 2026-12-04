// src/features/customer/components/ProductDetailView.tsx
import { useState } from 'react';
import type { MenuItem } from '../../../shared/types/menu';
import { Button } from '../../../shared/ui/Button';
import { getItemDescription } from '../menuDescriptions';

export interface ProductDetailViewProps {
  item: MenuItem;
  categoryName: string;
  existingQty: number;
  onAddToBasket: (item: MenuItem, quantityToAdd: number) => void;
  onBack: () => void;
}

const ITEM_SWATCHES = [
  'bg-amber-100 text-amber-900',
  'bg-yellow-100 text-yellow-900',
  'bg-emerald-100 text-emerald-900',
  'bg-orange-100 text-orange-900',
  'bg-rose-100 text-rose-900',
  'bg-lime-100 text-lime-900',
];

function getItemBadge(name: string): string {
  const parts = name.split(/[\s-]+/).filter(Boolean);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0] ?? ''}${parts[1][0] ?? ''}`.toUpperCase();
}

export function ProductDetailView({
  item,
  categoryName,
  existingQty,
  onAddToBasket,
  onBack,
}: ProductDetailViewProps) {
  const [quantity, setQuantity] = useState(1);

  const swatch = ITEM_SWATCHES[item.id % ITEM_SWATCHES.length];
  const description = getItemDescription(categoryName, item.name);

  return (
    <div className="flex min-h-0 flex-1 flex-col justify-between gap-4">
      {/* Top navigation bar */}
      <div className="flex shrink-0 items-center justify-between gap-3 border-b border-kiosk-border pb-3">
        <Button variant="secondary" size="sm" onClick={onBack}>
          &larr; Back to Menu
        </Button>

        <div className="flex items-center gap-2">
          <span className="rounded-full bg-kiosk-tile border border-kiosk-border px-2.5 py-1 text-xs font-semibold text-kiosk-muted">
            {categoryName}
          </span>
          {existingQty > 0 && (
            <span className="rounded-full bg-status-ready-soft px-2.5 py-1 text-xs font-semibold text-status-ready">
              {existingQty} in basket
            </span>
          )}
        </div>
      </div>

      {/* Product image, description, and quantity picker (Figma 17:202 proportions) */}
      <div className="flex min-h-0 flex-1 flex-col items-center justify-center gap-5 overflow-y-auto px-2 py-2 text-center">
        {item.imagePath ? (
          <img
            src={item.imagePath}
            alt={item.name}
            className="h-44 w-44 rounded-2xl border border-kiosk-border object-cover shadow-xs sm:h-52 sm:w-52"
          />
        ) : (
          <div
            aria-hidden="true"
            className={`flex h-44 w-44 items-center justify-center rounded-3xl border border-kiosk-border/60 text-5xl font-extrabold shadow-xs sm:h-52 sm:w-52 ${swatch}`}
          >
            {getItemBadge(item.name)}
          </div>
        )}

        <div className="max-w-md space-y-2">
          <h2 className="text-2xl font-bold tracking-tight text-kiosk-text">
            {item.name}
          </h2>
          <p className="text-sm leading-relaxed text-kiosk-muted">
            {description}
          </p>
        </div>

        {/* Quantity stepper */}
        <div className="flex flex-col items-center gap-2 pt-1">
          <span className="text-xs font-semibold uppercase tracking-wider text-kiosk-muted">
            Quantity
          </span>
          <div className="flex items-center gap-3">
            <button
              type="button"
              aria-label="Decrease quantity"
              disabled={quantity <= 1}
              onClick={() => setQuantity((q) => Math.max(1, q - 1))}
              className="flex h-10 w-10 items-center justify-center rounded-xl border border-kiosk-border bg-kiosk-surface text-xl font-bold text-kiosk-text transition hover:bg-kiosk-bg focus:outline-none focus:ring-2 focus:ring-kiosk-cta disabled:cursor-not-allowed disabled:opacity-40"
            >
              &minus;
            </button>
            <span
              aria-label="Selected quantity"
              className="flex h-10 min-w-12 items-center justify-center rounded-xl bg-kiosk-bg px-3 text-lg font-bold text-kiosk-text"
            >
              {quantity}
            </span>
            <button
              type="button"
              aria-label="Increase quantity"
              onClick={() => setQuantity((q) => q + 1)}
              className="flex h-10 w-10 items-center justify-center rounded-xl border border-kiosk-border bg-kiosk-surface text-xl font-bold text-kiosk-text transition hover:bg-kiosk-bg focus:outline-none focus:ring-2 focus:ring-kiosk-cta"
            >
              +
            </button>
          </div>
        </div>
      </div>

      {/* Bottom confirmation bar */}
      <div className="flex shrink-0 flex-wrap items-center justify-between gap-3 border-t border-kiosk-border pt-4">
        <Button variant="secondary" size="md" onClick={onBack}>
          Cancel
        </Button>

        <Button
          variant="primary"
          size="lg"
          onClick={() => onAddToBasket(item, quantity)}
        >
          Add {quantity} to Basket
        </Button>
      </div>
    </div>
  );
}
