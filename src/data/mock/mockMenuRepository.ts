// src/data/mock/mockMenuRepository.ts
import type { MenuRepository } from '../../shared/contracts/repositories';
import type { MenuCategory, MenuItem } from '../../shared/types/menu';

const SEED_CATEGORIES: Array<{ name: string; items: string[] }> = [
  {
    name: 'Shakes',
    items: ['Mango', 'Buko', 'Melon', 'Pineapple', 'Apple', 'Lychee', 'Carrot'],
  },
  {
    name: 'Season Fruit Specials',
    items: ['Avocado', 'Guyabano', 'Kiwi', 'Orange'],
  },
  {
    name: 'Fresh Fruit Desserts',
    items: [
      'Buko Fruit Salad',
      'Buko Halo-halo',
      'Buko Pandan',
      'El Presidente',
      'Peachy Romance',
    ],
  },
  {
    name: 'Ready-To-Drink Juices',
    items: ['Guyabano', 'Dalandan', 'Calamansi', 'Four Seasons'],
  },
];

export function createMockMenuRepository(): MenuRepository {
  const categories: MenuCategory[] = [];
  const items: MenuItem[] = [];

  let nextItemId = 1;
  SEED_CATEGORIES.forEach((cat, idx) => {
    const categoryId = idx + 1;
    categories.push({
      id: categoryId,
      name: cat.name,
      imagePath: null,
      sortOrder: idx,
    });

    cat.items.forEach((itemName) => {
      items.push({
        id: nextItemId++,
        categoryId,
        name: itemName,
        imagePath: null,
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
