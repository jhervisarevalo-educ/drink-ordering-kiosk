// src/data/menuRepository.ts
import type { Db } from '../db/database';
import type { MenuRepository } from '../shared/contracts/repositories';
import type { MenuCategory, MenuItem } from '../shared/types/menu';

interface MenuCategoryRow {
  id: number;
  name: string;
  image_path: string | null;
  sort_order: number;
}

interface MenuItemRow {
  id: number;
  category_id: number;
  name: string;
  image_path: string | null;
  price_cents: number;
}

function mapCategory(row: MenuCategoryRow): MenuCategory {
  return {
    id: row.id,
    name: row.name,
    imagePath: row.image_path,
    sortOrder: row.sort_order,
  };
}

function mapItem(row: MenuItemRow): MenuItem {
  return {
    id: row.id,
    categoryId: row.category_id,
    name: row.name,
    imagePath: row.image_path,
    priceCents: row.price_cents,
  };
}

export function createMenuRepository(db: Db): MenuRepository {
  return {
    listCategories(): MenuCategory[] {
      const rows = db.all<MenuCategoryRow>(
        'SELECT id, name, image_path, sort_order FROM menu_categories ORDER BY sort_order ASC, id ASC;',
      );
      return rows.map(mapCategory);
    },

    listItems(categoryId: number): MenuItem[] {
      const rows = db.all<MenuItemRow>(
        'SELECT id, category_id, name, image_path, price_cents FROM menu_items WHERE category_id = ? ORDER BY sort_order ASC, id ASC;',
        [categoryId],
      );
      return rows.map(mapItem);
    },

    getItem(id: number): MenuItem | null {
      const row = db.one<MenuItemRow>(
        'SELECT id, category_id, name, image_path, price_cents FROM menu_items WHERE id = ?;',
        [id],
      );
      return row ? mapItem(row) : null;
    },
  };
}
