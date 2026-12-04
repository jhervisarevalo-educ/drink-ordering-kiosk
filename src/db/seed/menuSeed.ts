// src/db/seed/menuSeed.ts
import type { Db } from '../database';

export interface SeedItem {
  name: string;
  imagePath: string | null;
}

export interface SeedCategory {
  name: string;
  imagePath: string | null;
  items: SeedItem[];
}

// imagepath = public/images/menu/
export const SEED_MENU: SeedCategory[] = [
  {
    name: "One-Fruit Shakes",
    imagePath: null,
    items: [
      { name: "Mango",       imagePath: null },
      { name: "Buko",        imagePath: null },
      { name: "Carrot",      imagePath: null },
      { name: "Melon",       imagePath: null },
      { name: "Apple",       imagePath: null },
      { name: "Banana",      imagePath: null },
      { name: "Green Mango", imagePath: null },
      { name: "Watermelon",  imagePath: null },
      { name: "Pineapple",   imagePath: null },
      { name: "Lychee",      imagePath: null },
      { name: "Sweet Corn",  imagePath: null },
      { name: "Papaya",      imagePath: null },
    ],
  },
  {
    name: "Two-Fruit Shakes",
    imagePath: null,
    items: [
      { name: "Mango + Melon",     imagePath: null },
      { name: "Mango + Banana",    imagePath: null },
      { name: "Mango + Pineapple", imagePath: null },
      { name: "Mango + Apple",     imagePath: null },
      { name: "Mango + Carrot",    imagePath: null },
    ],
  },
  {
    name: "Seasonal Fruit Specials",
    imagePath: null,
    items: [
      { name: "Avocado",    imagePath: null },
      { name: "Guyabano",   imagePath: null },
      { name: "Orange",     imagePath: null },
      { name: "Strawberry", imagePath: null },
      { name: "Kiwi",       imagePath: null },
    ],
  },
  {
    name: "Four Seasons",
    imagePath: null,
    items: [
      { name: "Spring", imagePath: null },
      { name: "Summer", imagePath: null },
      { name: "Autumn", imagePath: null },
      { name: "Winter", imagePath: null },
    ],
  },
  {
    name: "Dessert Shakes",
    imagePath: null,
    items: [
      { name: "Mango Graham",  imagePath: null },
      { name: "Mango Caramel", imagePath: null },
    ],
  },
  {
    name: "Coco Specials",
    imagePath: null,
    items: [
      { name: "Buko Juice",  imagePath: null },
      { name: "Coco Milko",  imagePath: null },
      { name: "Coco Strips", imagePath: null },
      { name: "Coco Pandan", imagePath: null },
      { name: "Coco Ube",    imagePath: null },
    ],
  },
  {
    name: "Fresh Fruit Juices",
    imagePath: null,
    items: [
      { name: "Ripe Mango", imagePath: null },
      { name: "Watermelon", imagePath: null },
      { name: "Apple",      imagePath: null },
      { name: "Lemon",      imagePath: null },
      { name: "Calamansi",  imagePath: null },
      { name: "Guyabano",   imagePath: null },
      { name: "Pineapple",  imagePath: null },
    ],
  },
];

export function seedMenuIfEmpty(db: Db): void {
  db.transaction(() => {
    const row = db.one<{ count: number }>('SELECT COUNT(*) AS count FROM menu_categories;');

    if(row && row.count > 0)
      return; // already seeded, do nothing

    SEED_MENU.forEach((category, categoryIdx) => {
      const categoryId = db.run(
        "INSERT INTO menu_categories (name, image_path, sort_order) VALUES (?, ?, ?)",
        [category.name, category.imagePath, categoryIdx]
      ).lastInsertedId;

      category.items.forEach((item, itemIdx) => {
        db.run(
          "INSERT INTO menu_items (category_id, name, image_path, sort_order) VALUES (?, ?, ?, ?)",
          [categoryId, item.name, item.imagePath, itemIdx]
        );
      });
    });
  });
}
