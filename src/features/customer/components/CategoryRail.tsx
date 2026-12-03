// src/features/customer/components/CategoryRail.tsx
import type { MenuCategory } from '../../../shared/types/menu';

export interface CategoryRailProps {
  categories: MenuCategory[];
  selectedCategoryId: number | null;
  onSelect: (categoryId: number) => void;
}

const CATEGORY_ACCENTS = [
  'bg-amber-100 text-amber-800',
  'bg-emerald-100 text-emerald-800',
  'bg-rose-100 text-rose-800',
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
      className="flex flex-row gap-2.5 overflow-x-auto pb-1 sm:flex-col sm:overflow-x-visible sm:pb-0 sm:w-[126px] sm:shrink-0"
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
              'flex flex-col items-center justify-center gap-2 rounded-xl border p-3 text-center transition min-w-[104px] sm:min-w-0 sm:min-h-[132px]',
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
                className="h-14 w-14 rounded-lg object-cover"
              />
            ) : (
              <span
                aria-hidden="true"
                className={`flex h-12 w-12 items-center justify-center rounded-full text-sm font-bold ${accent}`}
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
