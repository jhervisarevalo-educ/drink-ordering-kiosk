// src/shared/types/menu.ts
export interface MenuCategory {
  id:        number;
  name:      string;
  imagePath: string | null;
  sortOrder: number;
}

export interface MenuItem {
  id:         number;
  categoryId: number;
  name:       string;
  imagePath:  string | null;
  priceCents: number;
}
