// src/features/customer/menuDescriptions.ts
const ITEM_DESCRIPTIONS: Record<string, string> = {
  // One-Fruit Shakes
  'One-Fruit Shakes::Mango': 'Creamy blended shake made with sweet, ripe Philippine mangoes and crushed ice.',
  'One-Fruit Shakes::Buko': 'Refreshing young coconut shake blended smooth with tender buko strips.',
  'One-Fruit Shakes::Carrot': 'Wholesome, lightly sweetened fresh carrot shake served icy cold.',
  'One-Fruit Shakes::Melon': 'Chilled cantaloupe melon shake with a naturally sweet, light finish.',
  'One-Fruit Shakes::Apple': 'Crisp, lightly sweet fresh apple shake served frosty and smooth.',
  'One-Fruit Shakes::Banana': 'Velvety, naturally sweet ripe banana shake blended thick and creamy.',
  'One-Fruit Shakes::Green Mango': 'Zesty, tangy green mango blended icy cold for a refreshing sweet-sour kick.',
  'One-Fruit Shakes::Watermelon': 'Juicy ruby watermelon blended frosty for a crisp, hydrating cooler.',
  'One-Fruit Shakes::Pineapple': 'Bright, tangy golden pineapple blended icy cold for a tropical boost.',
  'One-Fruit Shakes::Lychee': 'Fragrant, floral lychee blended with ice for a crisp and cooling treat.',
  'One-Fruit Shakes::Sweet Corn': 'Creamy Filipino-style sweet corn shake with rich, comforting sweetness.',
  'One-Fruit Shakes::Papaya': 'Smooth, naturally sweet ripe papaya shake blended chilled over ice.',

  // Two-Fruit Shakes
  'Two-Fruit Shakes::Mango + Melon': 'Sweet golden mango paired with cooling cantaloupe melon in one smooth blend.',
  'Two-Fruit Shakes::Mango + Banana': 'Creamy ripe banana blended with sweet Philippine mango for a rich tropical shake.',
  'Two-Fruit Shakes::Mango + Pineapple': 'Sunny sweet mango balanced with tangy golden pineapple over crushed ice.',
  'Two-Fruit Shakes::Mango + Apple': 'Lush ripe mango blended with crisp fresh apple for a bright, refreshing sip.',
  'Two-Fruit Shakes::Mango + Carrot': 'Sweet mango and wholesome fresh carrot blended smooth and vibrant.',

  // Seasonal Fruit Specials
  'Seasonal Fruit Specials::Avocado': 'Rich, velvety ripe avocado blended thick and creamy over ice.',
  'Seasonal Fruit Specials::Guyabano': 'Sweet and tangy fresh soursop shake bursting with tropical flavor.',
  'Seasonal Fruit Specials::Orange': 'Freshly blended sweet orange packed with sunny citrus brightness.',
  'Seasonal Fruit Specials::Strawberry': 'Lush, sweet-tart ripe strawberries blended cold into a vibrant pink shake.',
  'Seasonal Fruit Specials::Kiwi': 'Zesty green kiwi blended cold for a bright, refreshing citrus-sweet sip.',

  // Four Seasons
  'Four Seasons::Spring': 'Light, vibrant multi-fruit spring blend with floral berry and green fruit notes.',
  'Four Seasons::Summer': 'Sun-soaked tropical mix of sweet golden fruits blended icy cold.',
  'Four Seasons::Autumn': 'Warm-toned orchard fruit blend balancing crisp sweetness and smooth body.',
  'Four Seasons::Winter': 'Cool, creamy frosted fruit blend crafted for a smooth, refreshing finish.',

  // Dessert Shakes
  'Dessert Shakes::Mango Graham': 'Signature mango shake layered with cream, crushed graham crackers, and fresh mango.',
  'Dessert Shakes::Mango Caramel': 'Creamy golden mango shake swirled with rich caramel drizzle and whipped cream.',

  // Coco Specials
  'Coco Specials::Buko Juice': 'Chilled fresh young coconut water packed with tender buko strips.',
  'Coco Specials::Coco Milko': 'Smooth, creamy sweetened coconut milk served frosty over ice.',
  'Coco Specials::Coco Strips': 'Creamy young coconut drink generously loaded with chewy buko strips.',
  'Coco Specials::Coco Pandan': 'Fragrant green pandan jelly and young coconut folded into chilled sweet cream.',
  'Coco Specials::Coco Ube': 'Creamy coconut milk swirled with rich purple ube and tender buko strips.',

  // Fresh Fruit Juices
  'Fresh Fruit Juices::Ripe Mango': 'Chilled, ready-to-drink ripe mango juice packed with sweet tropical flavor.',
  'Fresh Fruit Juices::Watermelon': 'Crisp, naturally sweet cold watermelon juice ready to grab and enjoy.',
  'Fresh Fruit Juices::Apple': 'Refreshing chilled apple juice pressed clean for a crisp, light taste.',
  'Fresh Fruit Juices::Lemon': 'Bright, zesty fresh lemon juice lightly sweetened and served ice cold.',
  'Fresh Fruit Juices::Calamansi': 'Classic refreshing Filipino calamansi citrus cooler balanced with light sweetness.',
  'Fresh Fruit Juices::Guyabano': 'Chilled, smooth guyabano juice with a sweet and tangy tropical finish.',
  'Fresh Fruit Juices::Pineapple': 'Golden chilled pineapple juice bursting with bright, tangy refreshment.',
};

const CATEGORY_FALLBACKS: Record<string, string> = {
  'One-Fruit Shakes': 'Freshly blended single-fruit shake made to order and served ice cold.',
  'Two-Fruit Shakes': 'Two fresh fruits blended together for a balanced, icy-cold treat.',
  'Seasonal Fruit Specials': 'Limited seasonal fruit blend crafted fresh to order.',
  'Four Seasons': 'Signature multi-fruit seasonal blend served frosty and refreshing.',
  'Dessert Shakes': 'Indulgent fruit dessert shake topped with rich creamy accents.',
  'Coco Specials': 'Chilled young coconut specialty drink made fresh.',
  'Fresh Fruit Juices': 'Chilled, ready-to-drink fresh fruit juice.',
};

export function getItemDescription(categoryName: string, itemName: string): string {
  return (
    ITEM_DESCRIPTIONS[`${categoryName}::${itemName}`] ??
    CATEGORY_FALLBACKS[categoryName] ??
    'Freshly prepared item made to order.'
  );
}
