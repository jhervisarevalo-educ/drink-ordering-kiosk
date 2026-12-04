// src/features/customer/components/ProductDetailView.tsx
import { useState } from 'react';
import type { MenuItem } from '../../../shared/types/menu';
import {
  calculateLineTotalCents,
  formatPrice,
} from '../../../shared/utils/price';
import { getItemDescription } from '../menuDescriptions';

export interface ProductDetailViewProps {
  item: MenuItem;
  categoryName: string;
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
  onAddToBasket,
  onBack,
}: ProductDetailViewProps) {
  const [quantity, setQuantity] = useState(1);

  const swatch = ITEM_SWATCHES[item.id % ITEM_SWATCHES.length];
  const description = getItemDescription(categoryName, item.name);
  const lineSubtotalCents = calculateLineTotalCents(item.priceCents, quantity);

  return (
    <div className="flex min-h-0 flex-1 flex-col justify-between gap-4">
      {/* Top bar */}
      <div className="flex shrink-0 flex-wrap items-center justify-between gap-3 border-b-2 border-kiosk-border/70 pb-3.5">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex min-h-[48px] items-center gap-2 rounded-2xl border-2 border-kiosk-border bg-kiosk-tile px-4 font-display text-kiosk-body font-extrabold text-kiosk-text transition-transform duration-100 active:scale-[0.97] active:bg-kiosk-bg"
        >
          <span aria-hidden="true">&larr;</span>
          <span>Back to Menu</span>
        </button>

        <span className="rounded-full border border-kiosk-border bg-kiosk-bg px-3.5 py-1.5 text-kiosk-meta font-bold text-kiosk-text">
          {categoryName}
        </span>
      </div>

      {/* Centered hero product showcase */}
      <div className="kiosk-scrollbar min-h-0 flex-1 overflow-y-auto overscroll-contain pl-2 pr-1 [direction:rtl]">
        <div className="flex min-h-full flex-col items-center justify-center gap-5 px-2 py-2 text-center [direction:ltr]">
          {item.imagePath ? (
            <div className="h-52 w-52 shrink-0 overflow-hidden rounded-3xl border-2 border-kiosk-border bg-kiosk-tile shadow-kiosk-card sm:h-60 sm:w-60 xl:h-64 xl:w-64">
              <img
                src={item.imagePath}
                alt={item.name}
                className="h-full w-full object-cover"
              />
            </div>
          ) : (
            <div
              aria-hidden="true"
              className={`flex h-52 w-52 shrink-0 items-center justify-center rounded-3xl border-2 border-kiosk-border text-5xl font-extrabold shadow-kiosk-card sm:h-60 sm:w-60 xl:h-64 xl:w-64 ${swatch}`}
            >
              {getItemBadge(item.name)}
            </div>
          )}

          <div className="max-w-md space-y-2">
            <h2 className="font-display text-3xl font-extrabold tracking-tight text-kiosk-text">
              {item.name}
            </h2>
            <p className="font-display text-2xl font-extrabold tabular-nums text-kiosk-cta">
              {formatPrice(item.priceCents)}
            </p>
            <p className="text-kiosk-body font-medium leading-relaxed text-kiosk-muted">
              {description}
            </p>
          </div>

          {/* Chunky touchscreen quantity stepper */}
          <div className="flex flex-col items-center gap-2 pt-1">
            <span className="text-kiosk-meta font-bold uppercase tracking-wider text-kiosk-muted">
              Quantity
            </span>
            <div className="inline-flex items-center gap-3 rounded-2xl border-2 border-kiosk-border bg-kiosk-tile p-2 shadow-kiosk-card">
              <button
                type="button"
                aria-label="Decrease quantity"
                disabled={quantity <= 1}
                onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                className="flex h-14 w-14 items-center justify-center rounded-xl border-2 border-kiosk-border bg-kiosk-surface text-2xl font-extrabold text-kiosk-text transition-transform duration-100 active:scale-95 active:bg-kiosk-bg disabled:opacity-35"
              >
                &minus;
              </button>
              <span
                aria-label="Selected quantity"
                className="flex h-14 min-w-[64px] items-center justify-center px-3 font-display text-2xl font-extrabold tabular-nums text-kiosk-text"
              >
                {quantity}
              </span>
              <button
                type="button"
                aria-label="Increase quantity"
                onClick={() => setQuantity((q) => q + 1)}
                className="flex h-14 w-14 items-center justify-center rounded-xl bg-kiosk-cta text-2xl font-extrabold text-white shadow-xs transition-transform duration-100 active:scale-95 active:bg-kiosk-cta-pressed"
              >
                +
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Prominent bottom action bar */}
      <div className="flex shrink-0 items-center gap-3 border-t-2 border-kiosk-border/70 pt-4">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex min-h-[58px] items-center justify-center rounded-2xl border-2 border-kiosk-border bg-kiosk-tile px-6 font-display text-kiosk-body font-extrabold text-kiosk-text transition-transform duration-100 active:scale-[0.97] active:bg-kiosk-bg"
        >
          Cancel
        </button>

        <button
          type="button"
          onClick={() => onAddToBasket(item, quantity)}
          className="inline-flex min-h-[58px] flex-1 items-center justify-center gap-2.5 rounded-2xl bg-kiosk-cta px-6 font-display text-lg font-extrabold text-white shadow-kiosk-cta transition-transform duration-100 active:scale-[0.98] active:bg-kiosk-cta-pressed"
        >
          <span>Add to Basket</span>
          <span aria-hidden="true" className="opacity-75">
            &bull;
          </span>
          <span className="tabular-nums">{formatPrice(lineSubtotalCents)}</span>
        </button>
      </div>
    </div>
  );
}
