// src/db/seed/menuSeed.ts
import type { Db } from '../database';

export interface SeedItem {
  name: string;
  imagePath: string | null;
  priceCents: number;
}

export interface SeedCategory {
  name: string;
  imagePath: string | null;
  items: SeedItem[];
}

// imagepath = public/images/menu/
// prices in integer centavos (PHP): e.g. 9900 = ₱99.00 (Fruitas base size per category)
export const SEED_MENU: SeedCategory[] = [
  {
    name: "One-Fruit Shakes",
    imagePath: "/images/menu/cat-one-fruit-shakes.jpg",
    items: [
      { name: "Mango",       imagePath: "/images/menu/one-fruit-mango.jpg",       priceCents: 9900 },
      { name: "Buko",        imagePath: "/images/menu/one-fruit-buko.jpg",        priceCents: 9900 },
      { name: "Carrot",      imagePath: "/images/menu/one-fruit-carrot.jpg",      priceCents: 9900 },
      { name: "Melon",       imagePath: "/images/menu/one-fruit-melon.jpg",       priceCents: 9900 },
      { name: "Apple",       imagePath: "/images/menu/one-fruit-apple.jpg",       priceCents: 9900 },
      { name: "Banana",      imagePath: "/images/menu/one-fruit-banana.jpg",      priceCents: 9900 },
      { name: "Green Mango", imagePath: "/images/menu/one-fruit-green-mango.jpg", priceCents: 9900 },
      { name: "Watermelon",  imagePath: "/images/menu/one-fruit-watermelon.jpg",  priceCents: 9900 },
      { name: "Pineapple",   imagePath: "/images/menu/one-fruit-pineapple.jpg",   priceCents: 9900 },
      { name: "Lychee",      imagePath: "/images/menu/one-fruit-lychee.jpg",      priceCents: 9900 },
      { name: "Sweet Corn",  imagePath: "/images/menu/one-fruit-sweet-corn.jpg",  priceCents: 9900 },
      { name: "Papaya",      imagePath: "/images/menu/one-fruit-papaya.jpg",      priceCents: 9900 },
    ],
  },
  {
    name: "Two-Fruit Shakes",
    imagePath: "/images/menu/cat-two-fruit-shakes.jpg",
    items: [
      { name: "Mango + Melon",     imagePath: "/images/menu/two-fruit-mango-melon.jpg",     priceCents: 9900 },
      { name: "Mango + Banana",    imagePath: "/images/menu/two-fruit-mango-banana.jpg",    priceCents: 9900 },
      { name: "Mango + Pineapple", imagePath: "/images/menu/two-fruit-mango-pineapple.jpg", priceCents: 9900 },
      { name: "Mango + Apple",     imagePath: "/images/menu/two-fruit-mango-apple.jpg",     priceCents: 9900 },
      { name: "Mango + Carrot",    imagePath: "/images/menu/two-fruit-mango-carrot.jpg",    priceCents: 9900 },
    ],
  },
  {
    name: "Seasonal Fruit Specials",
    imagePath: "/images/menu/cat-seasonal-fruit-specials.jpg",
    items: [
      { name: "Avocado",    imagePath: "/images/menu/seasonal-avocado.jpg",    priceCents: 9900 },
      { name: "Guyabano",   imagePath: "/images/menu/seasonal-guyabano.jpg",   priceCents: 9900 },
      { name: "Orange",     imagePath: "/images/menu/seasonal-orange.jpg",     priceCents: 9900 },
      { name: "Strawberry", imagePath: "/images/menu/seasonal-strawberry.jpg", priceCents: 9900 },
      { name: "Kiwi",       imagePath: "/images/menu/seasonal-kiwi.jpg",       priceCents: 9900 },
    ],
  },
  {
    name: "Four Seasons",
    imagePath: "/images/menu/cat-four-seasons.jpg",
    items: [
      { name: "Spring", imagePath: "/images/menu/four-seasons-spring.jpg", priceCents: 9900 },
      { name: "Summer", imagePath: "/images/menu/four-seasons-summer.jpg", priceCents: 9900 },
      { name: "Autumn", imagePath: "/images/menu/four-seasons-autumn.jpg", priceCents: 9900 },
      { name: "Winter", imagePath: "/images/menu/four-seasons-winter.jpg", priceCents: 9900 },
    ],
  },
  {
    name: "Dessert Shakes",
    imagePath: "/images/menu/cat-dessert-shakes.jpg",
    items: [
      { name: "Mango Graham",  imagePath: "/images/menu/dessert-mango-graham.jpg",  priceCents: 11900 },
      { name: "Mango Caramel", imagePath: "/images/menu/dessert-mango-caramel.jpg", priceCents: 11900 },
    ],
  },
  {
    name: "Coco Specials",
    imagePath: "/images/menu/cat-coco-specials.jpg",
    items: [
      { name: "Buko Juice",  imagePath: "/images/menu/coco-buko-juice.jpg",  priceCents: 9500 },
      { name: "Coco Milko",  imagePath: "/images/menu/coco-milko.jpg",       priceCents: 9500 },
      { name: "Coco Strips", imagePath: "/images/menu/coco-strips.jpg",      priceCents: 9500 },
      { name: "Coco Pandan", imagePath: "/images/menu/coco-pandan.jpg",      priceCents: 9500 },
      { name: "Coco Ube",    imagePath: "/images/menu/coco-ube.jpg",         priceCents: 9500 },
    ],
  },
  {
    name: "Fresh Fruit Juices",
    imagePath: "/images/menu/cat-fresh-fruit-juices.jpg",
    items: [
      { name: "Ripe Mango", imagePath: "/images/menu/juice-ripe-mango.jpg", priceCents: 8500 },
      { name: "Watermelon", imagePath: "/images/menu/juice-watermelon.jpg", priceCents: 8500 },
      { name: "Apple",      imagePath: "/images/menu/juice-apple.jpg",      priceCents: 8500 },
      { name: "Lemon",      imagePath: "/images/menu/juice-lemon.jpg",      priceCents: 8500 },
      { name: "Calamansi",  imagePath: "/images/menu/juice-calamansi.jpg",  priceCents: 8500 },
      { name: "Guyabano",   imagePath: "/images/menu/juice-guyabano.jpg",   priceCents: 8500 },
      { name: "Pineapple",  imagePath: "/images/menu/juice-pineapple.jpg",  priceCents: 8500 },
    ],
  },
];

const LEGACY_CATEGORY_NAMES = [
  'Shakes',
  'Season Fruit Specials',
  'Fresh Fruit Desserts',
  'Ready-To-Drink Juices',
] as const;

function ensureSeedMenuPresent(db: Db): void {
  SEED_MENU.forEach((category, categoryIdx) => {
    db.run(
      'INSERT OR IGNORE INTO menu_categories (name, image_path, sort_order) VALUES (?, ?, ?);',
      [category.name, category.imagePath, categoryIdx],
    );

    const catRow = db.one<{ id: number }>(
      'SELECT id FROM menu_categories WHERE name = ?;',
      [category.name],
    );
    if (!catRow) return;

    category.items.forEach((item, itemIdx) => {
      db.run(
        'INSERT OR IGNORE INTO menu_items (category_id, name, image_path, sort_order, price_cents) VALUES (?, ?, ?, ?, ?);',
        [catRow.id, item.name, item.imagePath, itemIdx, item.priceCents],
      );
    });
  });
}

function backfillMissingSeedData(db: Db): void {
  SEED_MENU.forEach((category, categoryIdx) => {
    if (category.imagePath) {
      db.run(
        "UPDATE menu_categories SET image_path = ? WHERE name = ? AND (image_path IS NULL OR image_path = '');",
        [category.imagePath, category.name],
      );
    }

    db.run(
      'UPDATE menu_categories SET sort_order = ? WHERE name = ?;',
      [categoryIdx, category.name],
    );

    const catRow = db.one<{ id: number }>(
      'SELECT id FROM menu_categories WHERE name = ?;',
      [category.name],
    );
    if (!catRow) return;

    category.items.forEach((item, itemIdx) => {
      if (item.imagePath) {
        db.run(
          "UPDATE menu_items SET image_path = ? WHERE category_id = ? AND name = ? AND (image_path IS NULL OR image_path = '');",
          [item.imagePath, catRow.id, item.name],
        );
      }

      db.run(
        'UPDATE menu_items SET price_cents = ? WHERE category_id = ? AND name = ? AND price_cents = 0;',
        [item.priceCents, catRow.id, item.name],
      );

      db.run(
        'UPDATE menu_items SET sort_order = ? WHERE category_id = ? AND name = ?;',
        [itemIdx, catRow.id, item.name],
      );
    });
  });

  // Backfill order_items created under v1 (before unit_price_cents existed)
  db.run(
    `UPDATE order_items
     SET unit_price_cents = COALESCE(
       (SELECT mi.price_cents FROM menu_items mi WHERE mi.id = order_items.menu_item_id),
       0
     )
     WHERE unit_price_cents = 0;`,
  );
}

function cleanupLegacyMenu(db: Db): void {
  const placeholders = LEGACY_CATEGORY_NAMES.map(() => '?').join(', ');
  const params = [...LEGACY_CATEGORY_NAMES];

  db.run(
    `DELETE FROM menu_items
     WHERE category_id IN (
       SELECT id FROM menu_categories WHERE name IN (${placeholders})
     )
       AND id NOT IN (SELECT menu_item_id FROM order_items);`,
    params,
  );

  db.run(
    `DELETE FROM menu_categories
     WHERE name IN (${placeholders})
       AND id NOT IN (SELECT category_id FROM menu_items);`,
    params,
  );
}

export function seedMenuIfEmpty(db: Db): void {
  db.transaction(() => {
    ensureSeedMenuPresent(db);
    backfillMissingSeedData(db);
    cleanupLegacyMenu(db);
  });
}
