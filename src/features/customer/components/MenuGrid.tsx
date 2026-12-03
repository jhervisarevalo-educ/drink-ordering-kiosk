// src/features/customer/components/MenuGrid.tsx
import type { MenuItem } from '../../../shared/types/menu';

export interface MenuGridProps {
  items: MenuItem[];
  quantitiesByItemId: Record<number, number>;
  disabled?: boolean;
  onAddItem: (menuItemId: number) => void;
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
  quantitiesByItemId,
  disabled = false,
  onAddItem,
}: MenuGridProps) {
  if (items.length === 0) {
    return (
      <div className="flex flex-1 items-center justify-center rounded-xl border border-dashed border-kiosk-border p-8 text-sm text-kiosk-muted">
        No menu items in this category.
      </div>
    );
  }

  return (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 content-start">
      {items.map((item) => {
        const qty = quantitiesByItemId[item.id] ?? 0;
        const swatch = ITEM_SWATCHES[item.id % ITEM_SWATCHES.length];

        return (
          <button
            key={item.id}
            type="button"
            disabled={disabled}
            onClick={() => onAddItem(item.id)}
            className={[
              'relative flex flex-col items-center justify-between gap-2 rounded-xl border p-3 text-center transition min-h-[138px]',
              'focus:outline-none focus:ring-2 focus:ring-kiosk-cta',
              'disabled:cursor-not-allowed disabled:opacity-50',
              qty > 0
                ? 'border-kiosk-cta/60 bg-kiosk-surface shadow-sm'
                : 'border-kiosk-border bg-kiosk-tile hover:border-kiosk-cta/50 hover:bg-kiosk-surface hover:shadow-xs',
            ].join(' ')}
          >
            {qty > 0 && (
              <span
                aria-label={`${qty} in cart`}
                className="absolute -right-1.5 -top-1.5 flex h-6 min-w-6 items-center justify-center rounded-full bg-kiosk-text px-1.5 text-xs font-bold text-white shadow-xs"
              >
                {qty}
              </span>
            )}

            {item.imagePath ? (
              <img
                src={item.imagePath}
                alt={item.name}
                className="h-16 w-16 rounded-lg object-cover"
              />
            ) : (
              <span
                aria-hidden="true"
                className={`mt-1 flex h-14 w-14 items-center justify-center rounded-2xl text-base font-bold ${swatch}`}
              >
                {getItemBadge(item.name)}
              </span>
            )}

            <span className="text-xs font-semibold leading-snug text-kiosk-text">
              {item.name}
            </span>
          </button>
        );
      })}
    </div>
  );
}
