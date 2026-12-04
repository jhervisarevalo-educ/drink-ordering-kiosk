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
    imagePath: "/images/menu/cat-one-fruit-shakes.jpg",
    items: [
      { name: "Mango",       imagePath: "/images/menu/one-fruit-mango.jpg" },
      { name: "Buko",        imagePath: "/images/menu/one-fruit-buko.jpg" },
      { name: "Carrot",      imagePath: "/images/menu/one-fruit-carrot.jpg" },
      { name: "Melon",       imagePath: "/images/menu/one-fruit-melon.jpg" },
      { name: "Apple",       imagePath: "/images/menu/one-fruit-apple.jpg" },
      { name: "Banana",      imagePath: "/images/menu/one-fruit-banana.jpg" },
      { name: "Green Mango", imagePath: "/images/menu/one-fruit-green-mango.jpg" },
      { name: "Watermelon",  imagePath: "/images/menu/one-fruit-watermelon.jpg" },
      { name: "Pineapple",   imagePath: "/images/menu/one-fruit-pineapple.jpg" },
      { name: "Lychee",      imagePath: "/images/menu/one-fruit-lychee.jpg" },
      { name: "Sweet Corn",  imagePath: "/images/menu/one-fruit-sweet-corn.jpg" },
      { name: "Papaya",      imagePath: "/images/menu/one-fruit-papaya.jpg" },
    ],
  },
  {
    name: "Two-Fruit Shakes",
    imagePath: "/images/menu/cat-two-fruit-shakes.jpg",
    items: [
      { name: "Mango + Melon",     imagePath: "/images/menu/two-fruit-mango-melon.jpg" },
      { name: "Mango + Banana",    imagePath: "/images/menu/two-fruit-mango-banana.jpg" },
      { name: "Mango + Pineapple", imagePath: "/images/menu/two-fruit-mango-pineapple.jpg" },
      { name: "Mango + Apple",     imagePath: "/images/menu/two-fruit-mango-apple.jpg" },
      { name: "Mango + Carrot",    imagePath: "/images/menu/two-fruit-mango-carrot.jpg" },
    ],
  },
  {
    name: "Seasonal Fruit Specials",
    imagePath: "/images/menu/cat-seasonal-fruit-specials.jpg",
    items: [
      { name: "Avocado",    imagePath: "/images/menu/seasonal-avocado.jpg" },
      { name: "Guyabano",   imagePath: "/images/menu/seasonal-guyabano.jpg" },
      { name: "Orange",     imagePath: "/images/menu/seasonal-orange.jpg" },
      { name: "Strawberry", imagePath: "/images/menu/seasonal-strawberry.jpg" },
      { name: "Kiwi",       imagePath: "/images/menu/seasonal-kiwi.jpg" },
    ],
  },
  {
    name: "Four Seasons",
    imagePath: "/images/menu/cat-four-seasons.jpg",
    items: [
      { name: "Spring", imagePath: "/images/menu/four-seasons-spring.jpg" },
      { name: "Summer", imagePath: "/images/menu/four-seasons-summer.jpg" },
      { name: "Autumn", imagePath: "/images/menu/four-seasons-autumn.jpg" },
      { name: "Winter", imagePath: "/images/menu/four-seasons-winter.jpg" },
    ],
  },
  {
    name: "Dessert Shakes",
    imagePath: "/images/menu/cat-dessert-shakes.jpg",
    items: [
      { name: "Mango Graham",  imagePath: "/images/menu/dessert-mango-graham.jpg" },
      { name: "Mango Caramel", imagePath: "/images/menu/dessert-mango-caramel.jpg" },
    ],
  },
  {
    name: "Coco Specials",
    imagePath: "/images/menu/cat-coco-specials.jpg",
    items: [
      { name: "Buko Juice",  imagePath: "/images/menu/coco-buko-juice.jpg" },
      { name: "Coco Milko",  imagePath: "/images/menu/coco-milko.jpg" },
      { name: "Coco Strips", imagePath: "/images/menu/coco-strips.jpg" },
      { name: "Coco Pandan", imagePath: "/images/menu/coco-pandan.jpg" },
      { name: "Coco Ube",    imagePath: "/images/menu/coco-ube.jpg" },
    ],
  },
  {
    name: "Fresh Fruit Juices",
    imagePath: "/images/menu/cat-fresh-fruit-juices.jpg",
    items: [
      { name: "Ripe Mango", imagePath: "/images/menu/juice-ripe-mango.jpg" },
      { name: "Watermelon", imagePath: "/images/menu/juice-watermelon.jpg" },
      { name: "Apple",      imagePath: "/images/menu/juice-apple.jpg" },
      { name: "Lemon",      imagePath: "/images/menu/juice-lemon.jpg" },
      { name: "Calamansi",  imagePath: "/images/menu/juice-calamansi.jpg" },
      { name: "Guyabano",   imagePath: "/images/menu/juice-guyabano.jpg" },
      { name: "Pineapple",  imagePath: "/images/menu/juice-pineapple.jpg" },
    ],
  },
];

function backfillMissingImagePaths(db: Db): void {
  SEED_MENU.forEach((category) => {
    if (category.imagePath) {
      db.run(
        "UPDATE menu_categories SET image_path = ? WHERE name = ? AND image_path IS NULL;",
        [category.imagePath, category.name],
      );
    }

    const catRow = db.one<{ id: number }>(
      "SELECT id FROM menu_categories WHERE name = ?;",
      [category.name],
    );
    if (!catRow) return;

    category.items.forEach((item) => {
      if (item.imagePath) {
        db.run(
          "UPDATE menu_items SET image_path = ? WHERE category_id = ? AND name = ? AND image_path IS NULL;",
          [item.imagePath, catRow.id, item.name],
        );
      }
    });
  });
}

export function seedMenuIfEmpty(db: Db): void {
  db.transaction(() => {
    const row = db.one<{ count: number }>('SELECT COUNT(*) AS count FROM menu_categories;');

    if (row && row.count > 0) {
      backfillMissingImagePaths(db);
      return; // already seeded; only backfill missing image paths
    }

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
