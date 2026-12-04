// src/features/customer/components/MenuGrid.tsx
import type { MenuItem } from '../../../shared/types/menu';
import { formatPrice } from '../../../shared/utils/price';

export interface MenuGridProps {
  items: MenuItem[];
  disabled?: boolean;
  onSelectItem: (item: MenuItem) => void;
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

export function MenuGrid({
  items,
  disabled = false,
  onSelectItem,
}: MenuGridProps) {
  if (items.length === 0) {
    return (
      <div className="flex flex-1 items-center justify-center rounded-2xl border-2 border-dashed border-kiosk-border bg-kiosk-tile p-8 text-kiosk-body font-semibold text-kiosk-muted">
        No menu items in this category.
      </div>
    );
  }

  return (
    <div className="grid grid-cols-2 content-start gap-3.5 sm:grid-cols-3 lg:grid-cols-2 xl:grid-cols-3">
      {items.map((item) => {
        const swatch = ITEM_SWATCHES[item.id % ITEM_SWATCHES.length];

        return (
          <button
            key={item.id}
            type="button"
            disabled={disabled}
            onClick={() => onSelectItem(item)}
            className="relative flex flex-col overflow-hidden rounded-2xl border-2 border-kiosk-border bg-kiosk-surface text-center shadow-kiosk-card transition-transform duration-100 active:scale-[0.96] active:border-kiosk-cta disabled:opacity-50"
          >
            {/* Full-bleed studio product photo taking almost the entire card */}
            <div className="relative aspect-square w-full overflow-hidden bg-kiosk-tile">
              {item.imagePath ? (
                <img
                  src={item.imagePath}
                  alt={item.name}
                  loading="lazy"
                  decoding="async"
                  className="h-full w-full object-cover"
                />
              ) : (
                <div
                  aria-hidden="true"
                  className={`flex h-full w-full items-center justify-center text-3xl font-extrabold ${swatch}`}
                >
                  {getItemBadge(item.name)}
                </div>
              )}
            </div>

            {/* Uniform bold arm's-length title + price footer */}
            <div className="flex min-h-[64px] w-full flex-col items-center justify-center gap-0.5 border-t border-kiosk-border/50 bg-kiosk-surface px-2.5 py-2">
              <span className="font-display text-kiosk-card font-extrabold leading-tight text-kiosk-text">
                {item.name}
              </span>
              <span className="font-display text-kiosk-body font-extrabold tabular-nums text-kiosk-cta">
                {formatPrice(item.priceCents)}
              </span>
            </div>
          </button>
        );
      })}
    </div>
  );
}
