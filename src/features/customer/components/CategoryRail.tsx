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
  'bg-rose-100 text-rose-800',
  'bg-emerald-100 text-emerald-800',
  'bg-yellow-100 text-yellow-800',
  'bg-teal-100 text-teal-800',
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
      className="kiosk-scrollbar overflow-x-auto pb-2 overscroll-contain sm:h-full sm:min-h-0 sm:w-[126px] sm:shrink-0 sm:overflow-x-hidden sm:overflow-y-auto sm:pb-0 sm:pl-2 sm:pr-0.5 sm:[direction:rtl] xl:w-[142px]"
    >
      <div className="flex flex-row gap-2.5 p-0.5 sm:flex-col sm:[direction:ltr]">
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
                'flex h-[138px] w-[112px] shrink-0 flex-col items-center justify-center gap-2.5 rounded-2xl border-2 px-2.5 py-3 text-center transition-transform duration-100 active:scale-[0.96] sm:w-full xl:h-[152px]',
                isSelected
                  ? 'border-kiosk-cta bg-kiosk-cta text-white shadow-kiosk-cta'
                  : 'border-kiosk-border bg-kiosk-tile text-kiosk-text shadow-kiosk-card active:bg-kiosk-bg',
              ].join(' ')}
            >
              {category.imagePath ? (
                <img
                  src={category.imagePath}
                  alt={category.name}
                  loading="lazy"
                  decoding="async"
                  className={[
                    'h-16 w-16 shrink-0 rounded-xl object-cover xl:h-[72px] xl:w-[72px]',
                    isSelected ? 'bg-white p-0.5 shadow-xs' : '',
                  ]
                    .filter(Boolean)
                    .join(' ')}
                />
              ) : (
                <span
                  aria-hidden="true"
                  className={`flex h-14 w-14 shrink-0 items-center justify-center rounded-full text-sm font-extrabold ${accent}`}
                >
                  {getInitials(category.name)}
                </span>
              )}
              <span
                className={[
                  'font-display text-[13px] font-extrabold leading-snug xl:text-sm',
                  isSelected ? 'text-white' : 'text-kiosk-text',
                ].join(' ')}
              >
                {category.name}
              </span>
            </button>
          );
        })}
      </div>
    </nav>
  );
}
