// src/features/kitchen/components/ProductTotalsPanel.tsx
import type { ProductTotal } from '../../../shared/types/order';
import { groupProductTotals } from '../kitchenViewUtils';

export interface ProductTotalsPanelProps {
  totals: ProductTotal[];
}

export function ProductTotalsPanel({ totals }: ProductTotalsPanelProps) {
  const groups = groupProductTotals(totals);

  return (
    <aside
      aria-label="Aggregated product totals"
      className="flex h-full w-[277px] shrink-0 flex-col overflow-hidden rounded-[30px] bg-white"
    >
      <div className="flex shrink-0 items-center justify-between px-6 py-4">
        <span className="text-[18px] font-semibold tracking-wide text-black">
          PRODUCT
        </span>
        <span className="text-[18px] font-semibold tracking-wide text-black">
          QTY
        </span>
      </div>

      {/* Dynamic category sections from SQLite (never hardcoded menu labels) */}
      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain pb-4">
        {groups.length === 0 ? (
          <div className="border-t border-black px-5 py-10 text-center">
            <p className="text-sm font-medium text-neutral-500">
              No items preparing
            </p>
          </div>
        ) : (
          groups.map((group, idx) => (
            <section
              key={group.categoryName}
              aria-label={group.categoryName}
              className={idx > 0 ? 'mt-3' : ''}
            >
              {/* Balanced 1-2 line uppercase category band */}
              <div className="border-y border-black px-3 py-2.5 text-center">
                <h2 className="text-balance text-base font-extrabold uppercase leading-snug tracking-[0.12em] text-[#3a3737]">
                  {group.categoryName}
                </h2>
              </div>

              <ul className="space-y-2.5 px-4 py-3">
                {group.items.map((item) => (
                  <li
                    key={`${group.categoryName}-${item.itemName}`}
                    className="flex items-center justify-between gap-3"
                  >
                    <span className="break-words text-[18px] font-medium leading-snug text-black">
                      {item.itemName}
                    </span>
                    <span className="flex size-9 shrink-0 items-center justify-center rounded-[6px] border border-black text-[20px] font-semibold tabular-nums text-black">
                      {item.totalQuantity}
                    </span>
                  </li>
                ))}
              </ul>
            </section>
          ))
        )}
      </div>
    </aside>
  );
}
