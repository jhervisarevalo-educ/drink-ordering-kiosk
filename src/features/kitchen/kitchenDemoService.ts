// src/features/kitchen/kitchenDemoService.ts
import { AUTH_ERROR_MESSAGES } from '../../auth/authConfig';
import type { Db } from '../../db/database';
import { clearStorage } from '../../db/storage';
import type { MenuRepository, OrderRepository } from '../../shared/contracts/repositories';
import type { AuthService, OrderWorkflow } from '../../shared/contracts/services';
import { err, ok, type Result } from '../../shared/types/result';
import { createDraftWithUniqueCode } from '../../shared/utils/orderCode';

/** Matches CustomerOrderService's sessionStorage key so Reset DB leaves no stale active order. */
export const CUSTOMER_ACTIVE_ORDER_STORAGE_KEY = 'automota-active-order-id';

export interface SampleLoadSummary {
    preparingCount: number;
    readyCount: number;
    orderCodes: string[];
}

export interface KitchenDemoService {
    loadSampleOrders(): Result<SampleLoadSummary>;
    resetDatabase(): Promise<Result<void>>;
}

export type DemoOrderRepo = Pick<
    OrderRepository,
    'createDraft' | 'codeExists' | 'findCurrentDraft' | 'findById' | 'setLineQuantity' | 'setLinePrepared'
>;

export interface KitchenDemoServiceDeps {
    db: Pick<Db, 'transaction'>;
    menuRepo: MenuRepository;
    orderRepo: DemoOrderRepo;
    orderWorkflow: OrderWorkflow;
    authService: Pick<AuthService, 'isStaff'>;
    /** Override for tests or mock mode (defaults to `clearStorage` from `src/db/storage.ts`). */
    clearStorageFn?: () => Promise<void>;
    /** Override for tests (defaults to removing `CUSTOMER_ACTIVE_ORDER_STORAGE_KEY` from sessionStorage). */
    clearActiveCustomerOrder?: () => void;
    /** Override for tests (defaults to `window.location.reload()`). */
    reload?: () => void;
}

interface SampleLineSpec {
    categoryIndex: number;
    itemIndex: number;
    quantity: number;
    prepared?: boolean;
}

interface SampleOrderSpec {
    targetStatus: 'PREPARING' | 'READY';
    lines: SampleLineSpec[];
}

type SeededOrder = { code: string; status: 'PREPARING' | 'READY' };

class SeedAbort {
    readonly failure: Extract<Result<never>, { ok: false }>;
    constructor(failure: Extract<Result<never>, { ok: false }>) {
        this.failure = failure;
    }
}

/**
  * 9 realistic sample orders (6 PREPARING + 3 READY) mapped by category/item index
  * against whatever menu is seeded in SQLite (never hardcodes DB IDs or old wireframe labels).
  *
  * - 2 PREPARING orders have all lines checked (green cards ready to confirm)
  * - 2 PREPARING orders are partially checked (red cards with saved progress)
  * - 2 PREPARING orders are freshly confirmed (red cards, nothing checked yet)
  * - 3 READY orders populate the Customer "Now Serving" list for Collect demos
  */
export const SAMPLE_ORDER_SPECS: readonly SampleOrderSpec[] = [
    // 6 PREPARING
    {
        targetStatus: 'PREPARING',
        lines: [
            { categoryIndex: 0, itemIndex: 0, quantity: 2, prepared: true },  // Mango (One-Fruit Shakes)
            { categoryIndex: 4, itemIndex: 0, quantity: 1, prepared: false }, // Mango Graham (Dessert Shakes)
        ],
    },
    {
        targetStatus: 'PREPARING',
        lines: [
            { categoryIndex: 2, itemIndex: 0, quantity: 1, prepared: true }, // Avocado (Seasonal Fruit Specials)
            { categoryIndex: 6, itemIndex: 4, quantity: 2, prepared: true }, // Calamansi (Fresh Fruit Juices)
        ],
    },
    {
        targetStatus: 'PREPARING',
        lines: [
            { categoryIndex: 0, itemIndex: 1, quantity: 1 }, // Buko (One-Fruit Shakes)
            { categoryIndex: 5, itemIndex: 3, quantity: 1 }, // Coco Pandan (Coco Specials)
            { categoryIndex: 3, itemIndex: 2, quantity: 1 }, // Autumn (Four Seasons)
        ],
    },
    {
        targetStatus: 'PREPARING',
        lines: [
            { categoryIndex: 1, itemIndex: 0, quantity: 2, prepared: true },  // Mango + Melon (Two-Fruit Shakes)
            { categoryIndex: 2, itemIndex: 4, quantity: 1, prepared: false }, // Kiwi (Seasonal Fruit Specials)
            { categoryIndex: 5, itemIndex: 0, quantity: 1, prepared: true },  // Buko Juice (Coco Specials)
        ],
    },
    {
        targetStatus: 'PREPARING',
        lines: [
            { categoryIndex: 0, itemIndex: 8, quantity: 1, prepared: true }, // Pineapple (One-Fruit Shakes)
            { categoryIndex: 6, itemIndex: 0, quantity: 1, prepared: true }, // Ripe Mango (Fresh Fruit Juices)
        ],
    },
    {
        targetStatus: 'PREPARING',
        lines: [
            { categoryIndex: 0, itemIndex: 9, quantity: 1 }, // Lychee (One-Fruit Shakes)
            { categoryIndex: 2, itemIndex: 3, quantity: 2 }, // Strawberry (Seasonal Fruit Specials)
            { categoryIndex: 4, itemIndex: 1, quantity: 1 }, // Mango Caramel (Dessert Shakes)
        ],
    },
    // 3 READY (populates Customer "Now Serving")
    {
        targetStatus: 'READY',
        lines: [
            { categoryIndex: 2, itemIndex: 1, quantity: 1, prepared: true }, // Guyabano (Seasonal Fruit Specials)
            { categoryIndex: 6, itemIndex: 5, quantity: 1, prepared: true }, // Guyabano (Fresh Fruit Juices)
        ],
    },
    {
        targetStatus: 'READY',
        lines: [
            { categoryIndex: 5, itemIndex: 1, quantity: 2, prepared: true }, // Coco Milko (Coco Specials)
            { categoryIndex: 0, itemIndex: 4, quantity: 1, prepared: true }, // Apple (One-Fruit Shakes)
        ],
    },
    {
        targetStatus: 'READY',
        lines: [
            { categoryIndex: 1, itemIndex: 1, quantity: 1, prepared: true }, // Mango + Banana (Two-Fruit Shakes)
            { categoryIndex: 3, itemIndex: 0, quantity: 2, prepared: true }, // Spring (Four Seasons)
        ],
    },
];

function defaultClearActiveCustomerOrder(): void {
    try {
        window.sessionStorage.removeItem(CUSTOMER_ACTIVE_ORDER_STORAGE_KEY);
    } catch {
        // Ignore sessionStorage restrictions in private/restricted environments.
    }
}

function defaultReload(): void {
    window.location.reload();
}

/**
  * Resolves a `(categoryIndex, itemIndex)` blueprint into a real seeded `menuItemId`
  * from `menuRepo`, using modulo wrap-around so it stays resilient if the menu changes.
  */
export function resolveMenuItemId(
    menuRepo: MenuRepository,
    categoryIndex: number,
    itemIndex: number,
): number | null {
    const categories = menuRepo.listCategories();
    if (categories.length === 0) return null;

    const category = categories[categoryIndex % categories.length];
    const items = menuRepo.listItems(category.id);
    if (items.length === 0) return null;

    return items[itemIndex % items.length].id;
}

/**
 * Creates one confirmed sample order from a spec.
 * Must run inside a transaction: it does not roll anything back itself.
 */
function seedSampleOrder(
    deps: Pick<KitchenDemoServiceDeps, 'menuRepo' | 'orderRepo' | 'orderWorkflow'>,
    spec: SampleOrderSpec,
): Result<SeededOrder> {
    const { menuRepo, orderRepo, orderWorkflow } = deps;

    const draft = createDraftWithUniqueCode(
        orderRepo.createDraft,
        orderRepo.codeExists,
    );

    const preparedMenuItemIds = new Set<number>();
    for (const lineSpec of spec.lines) {
        const menuItemId = resolveMenuItemId(
            menuRepo,
            lineSpec.categoryIndex,
            lineSpec.itemIndex,
        );

        if (menuItemId === null)
            return err('NOT_FOUND', 'Menu is empty.');

        orderRepo.setLineQuantity(draft.id, menuItemId, lineSpec.quantity);
        if (lineSpec.prepared) preparedMenuItemIds.add(menuItemId);
    }

    const confirmed = orderWorkflow.applyEvent(draft.id, 'confirm');
    if (!confirmed.ok)
        return confirmed;

    const markAll = spec.targetStatus === 'READY';
    for (const line of confirmed.value.lines) {
        if (markAll || preparedMenuItemIds.has(line.menuItemId)) {
            orderRepo.setLinePrepared(line.id, line.quantity);
        }
    }

    if (markAll) {
        const approved = orderWorkflow.applyEvent(draft.id, 'approve');

        if (!approved.ok)
            return approved;
    }

    return ok({ code: draft.code, status: markAll ? 'READY' : 'PREPARING' });
}

export function createKitchenDemoService(
    deps: KitchenDemoServiceDeps,
): KitchenDemoService {
    const { db, menuRepo, orderRepo, authService } = deps;
    const clearStorageFn = deps.clearStorageFn ?? clearStorage;
    const clearActiveCustomerOrder =
        deps.clearActiveCustomerOrder ?? defaultClearActiveCustomerOrder;
    const reload = deps.reload ?? defaultReload;

    return {
        loadSampleOrders(): Result<SampleLoadSummary> {
            if (!authService.isStaff())
                return err('AUTH_FORBIDDEN', AUTH_ERROR_MESSAGES.forbidden);

            if (orderRepo.findCurrentDraft() !== null) {
                return err(
                    'NOT_ALLOWED',
                    'Finish or cancel the active customer draft order before loading sample orders.',
                );
            }

            if (menuRepo.listCategories().length === 0)
                return err('NOT_FOUND', 'Menu is empty.');

            let preparingCount = 0;
            let readyCount = 0;
            const orderCodes: string[] = [];

            try {
                db.transaction(() => {
                    for (const spec of SAMPLE_ORDER_SPECS) {
                        const seeded = seedSampleOrder(deps, spec);
                        if (!seeded.ok)
                            throw new SeedAbort(seeded);

                        orderCodes.push(seeded.value.code);
                        if (seeded.value.status === 'READY') readyCount++;
                        else                                 preparingCount++;
                    }
                });
            } catch (error) {
                if (error instanceof SeedAbort) return error.failure;
                throw error;
            }

            return ok({ preparingCount, readyCount, orderCodes });
        },

        async resetDatabase(): Promise<Result<void>> {
            if (!authService.isStaff())
                return err('AUTH_FORBIDDEN', AUTH_ERROR_MESSAGES.forbidden);

            clearActiveCustomerOrder();
            await clearStorageFn();
            reload();

            return ok(undefined);
        },
    };
}
