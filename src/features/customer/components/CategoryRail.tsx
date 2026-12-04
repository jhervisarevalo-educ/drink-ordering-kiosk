// src/features/customer/components/CategoryRail.tsx
import type { MenuCategory } from '../../../shared/types/menu';

export interface CategoryRailProps {
  categories: MenuCategory[];
  selectedCategoryId: number | null;
  onSelect: (categoryId: number) => void;
}

const CATEGORY_ACCENTS = [
  'bg-amber-100 text-amber-800',
  'bg-orange-100 text-orange-800',
  'bg-yellow-100 text-yellow-800',
  'bg-rose-100 text-rose-800',
  'bg-pink-100 text-pink-800',
  'bg-emerald-100 text-emerald-800',
  'bg-lime-100 text-lime-800',
];

function getInitials(name: string): string {
  return name
    .split(/[\s-]+/)
    .slice(0, 2)
    .map((word) => word[0]?.toUpperCase() ?? '')
    .join('');
}

export function CategoryRail({
  categories,
  selectedCategoryId,
  onSelect,
}: CategoryRailProps) {
  return (
    <nav
      aria-label="Menu categories"
      className="flex flex-row gap-2.5 overflow-x-auto p-1.5 pb-2 overscroll-contain sm:h-full sm:min-h-0 sm:w-[116px] sm:shrink-0 sm:flex-col sm:overflow-x-hidden sm:overflow-y-auto sm:p-1.5 sm:pr-2 xl:w-[132px]"
    >
      {categories.map((category, index) => {
        const isSelected = category.id === selectedCategoryId;
        const accent = CATEGORY_ACCENTS[index % CATEGORY_ACCENTS.length];

        return (
          <button
            key={category.id}
            type="button"
            onClick={() => onSelect(category.id)}
            aria-pressed={isSelected}
            className={[
              'flex shrink-0 flex-col items-center justify-center gap-1.5 rounded-xl border p-2.5 text-center transition min-w-[100px] sm:min-w-0 sm:min-h-[84px]',
              'focus:outline-none focus:ring-2 focus:ring-kiosk-cta',
              isSelected
                ? 'border-kiosk-cta bg-kiosk-cta/5 shadow-sm'
                : 'border-kiosk-border bg-kiosk-tile hover:border-kiosk-cta/50 hover:bg-kiosk-surface',
            ].join(' ')}
          >
            {category.imagePath ? (
              <img
                src={category.imagePath}
                alt={category.name}
                loading="lazy"
                decoding="async"
                className="h-12 w-12 rounded-lg object-cover"
              />
            ) : (
              <span
                aria-hidden="true"
                className={`flex h-10 w-10 items-center justify-center rounded-full text-xs font-bold ${accent}`}
              >
                {getInitials(category.name)}
              </span>
            )}
            <span
              className={[
                'text-xs font-semibold leading-tight',
                isSelected ? 'text-kiosk-cta' : 'text-kiosk-text',
              ].join(' ')}
            >
              {category.name}
            </span>
          </button>
        );
      })}
    </nav>
  );
}
