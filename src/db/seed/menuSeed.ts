// src/db/seed/menuSeed.ts
import type { Db } from '../database';

interface SeedItem {
  name: string;
  imagePath: string | null;
}

interface SeedCategory {
  name: string;
  imagePath: string | null;
  items: SeedItem[];
}

// imagepath = public/images/menu/
const SEED_MENU: SeedCategory[] = [
  {
    name: "Shakes",
    imagePath: null,
    items: [
      { name: "Mango",      imagePath: null },
      { name: "Buko",       imagePath: null },
      { name: "Melon",      imagePath: null },
      { name: "Pineapple",  imagePath: null },
      { name: "Apple",      imagePath: null },
      { name: "Lychee",     imagePath: null },
      { name: "Carrot",     imagePath: null },
    ],
  },
  {
    name: "Season Fruit Specials",
    imagePath: null,
    items: [
      { name: "Avocado",  imagePath: null },
      { name: "Guyabano", imagePath: null },
      { name: "Kiwi",     imagePath: null },
      { name: "Orange",   imagePath: null },
    ],
  },
  {
    name: "Fresh Fruit Desserts",
    imagePath: null,
    items: [
      { name: "Buko Fruit Salad", imagePath: null },
      { name: "Buko Halo-halo",   imagePath: null },
      { name: "Buko Pandan",      imagePath: null },
      { name: "El Presidente",    imagePath: null },
      { name: "Peachy Romance",   imagePath: null },
    ],
  },
  {
    name: "Ready-To-Drink Juices",
    imagePath: null,
    items: [
      { name: "Guyabano",     imagePath: null },
      { name: "Dalandan",     imagePath: null },
      { name: "Calamansi",    imagePath: null },
      { name: "Four Seasons", imagePath: null },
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
