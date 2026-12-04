// src/data/mock/mockMenuRepository.ts
import { SEED_MENU } from '../../db/seed/menuSeed';
import type { MenuRepository } from '../../shared/contracts/repositories';
import type { MenuCategory, MenuItem } from '../../shared/types/menu';

export function createMockMenuRepository(): MenuRepository {
  const categories: MenuCategory[] = [];
  const items: MenuItem[] = [];

  let nextItemId = 1;
  SEED_MENU.forEach((cat, idx) => {
    const categoryId = idx + 1;
    categories.push({
      id: categoryId,
      name: cat.name,
      imagePath: cat.imagePath,
      sortOrder: idx,
    });

    cat.items.forEach((item) => {
      items.push({
        id: nextItemId++,
        categoryId,
        name: item.name,
        imagePath: item.imagePath,
        priceCents: item.priceCents,
      });
    });
  });

  return {
    listCategories(): MenuCategory[] {
      return categories.map((c) => ({ ...c }));
    },

    listItems(categoryId: number): MenuItem[] {
      return items
        .filter((item) => item.categoryId === categoryId)
        .map((item) => ({ ...item }));
    },

    getItem(id: number): MenuItem | null {
      const found = items.find((item) => item.id === id);
      return found ? { ...found } : null;
    },
  };
}
