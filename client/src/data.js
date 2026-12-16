// Keep shared menu constants in sync with server/models.js
export const MAX_ITEM_QUANTITY = 30;
export const LOW_STOCK_THRESHOLD = 5;
export const DEFAULT_IMAGE = '/images/cappuccino.webp';

export const PICKUP_TIMES = ['In 15 min', 'In 30 min', 'In 45 min'];

export const OPENING_HOURS = ['Mon–Fri 07:00–21:00', 'Sat–Sun 08:00–19:00'];

export const LOCATIONS = [
  {
    id: 'mitte',
    name: 'kofi Mitte',
    address: 'Friedrichstraße 61, 10117 Berlin',
    lat: 52.5111,
    lng: 13.39,
  },
  {
    id: 'prenzlauer',
    name: 'kofi Prenzlauer Berg',
    address: 'Schönhauser Allee 75, 10439 Berlin',
    lat: 52.5496,
    lng: 13.4142,
  },
  {
    id: 'charlottenburg',
    name: 'kofi Charlottenburg',
    address: 'Kurfürstendamm 61, 10707 Berlin',
    lat: 52.5012,
    lng: 13.3129,
  },
];

export const CATEGORIES = [
  { slug: 'hot-coffee', label: 'Hot coffee', image: '/images/cappuccino.webp', color: '#3d5a58' },
  { slug: 'iced-coffee', label: 'Iced coffee', image: '/images/iced-latte.webp', color: '#6f8fa6' },
  { slug: 'pastries', label: 'Pastries', image: '/images/croissant.webp', color: '#c68b59' },
  { slug: 'coffee-beans', label: 'Coffee beans', image: '/images/bag-espresso-blend.webp', color: '#5c7c63' },
];

export function getCategoryLabel(slug) {
  const match = CATEGORIES.find((category) => category.slug === slug);
  return match ? match.label : 'Other';
}

export function getCategoryColor(slug) {
  const match = CATEGORIES.find((category) => category.slug === slug);
  return match ? match.color : '#b4b2ac';
}

export function getSizeOptions(product) {
  if (product.name === 'Espresso') {
    return [
      { label: 'Single', extra: 0 },
      { label: 'Double', extra: 0.8 },
    ];
  }
  if (product.category === 'hot-coffee' || product.category === 'iced-coffee') {
    return [
      { label: 'Regular', extra: 0 },
      { label: 'Large', extra: 0.8 },
    ];
  }
  if (product.category === 'coffee-beans') {
    return [
      { label: '250 g', extra: 0 },
      { label: '500 g', extra: 11 },
    ];
  }
  return [];
}

// Round to 2 decimals to avoid floating-point cent drift
export function getUnitPrice(product, sizeLabel = '') {
  const match = getSizeOptions(product).find((size) => size.label === sizeLabel);
  return Math.round((product.price + (match ? match.extra : 0)) * 100) / 100;
}

const NUTRITION_TABLE = {
  Espresso: { serving: '30 ml', largeServing: '60 ml', kcal: 5, caffeine: 65, protein: 0.3, carbs: 0.5, sugar: 0, fat: 0.2, allergens: 'None', dietary: 'Vegan' },
  Cappuccino: { serving: '200 ml', largeServing: '300 ml', kcal: 120, caffeine: 130, protein: 6.5, carbs: 9.5, sugar: 9, fat: 6, allergens: 'Milk' },
  'Oat Cappuccino': { serving: '200 ml', largeServing: '300 ml', kcal: 110, caffeine: 130, protein: 3.5, carbs: 14, sugar: 7.5, fat: 4.5, allergens: 'Oats (gluten)', dietary: 'Vegan' },
  'Flat White': { serving: '220 ml', largeServing: '320 ml', kcal: 140, caffeine: 130, protein: 7.5, carbs: 11, sugar: 10.5, fat: 7, allergens: 'Milk' },
  'Decaf Coffee': { serving: '240 ml', largeServing: '340 ml', kcal: 5, caffeine: 3, protein: 0.3, carbs: 0.5, sugar: 0, fat: 0, allergens: 'None', dietary: 'Vegan' },
  'Iced Latte': { serving: '300 ml', largeServing: '420 ml', kcal: 130, caffeine: 130, protein: 7, carbs: 10, sugar: 9.5, fat: 6.5, allergens: 'Milk' },
  'Iced Oat Latte': { serving: '300 ml', largeServing: '420 ml', kcal: 115, caffeine: 130, protein: 3.5, carbs: 15, sugar: 8, fat: 4.5, allergens: 'Oats (gluten)', dietary: 'Vegan' },
  'Cold Brew': { serving: '280 ml', largeServing: '400 ml', kcal: 10, caffeine: 180, protein: 0.5, carbs: 1, sugar: 0, fat: 0, allergens: 'None', dietary: 'Vegan' },
  'Butter Croissant': { serving: '65 g', kcal: 270, caffeine: null, protein: 5.5, carbs: 30, sugar: 5, fat: 14, allergens: 'Gluten (wheat), Milk, Eggs' },
  'Cardamom Bun': { serving: '85 g', kcal: 310, caffeine: null, protein: 6, carbs: 46, sugar: 14, fat: 11, allergens: 'Gluten (wheat), Milk, Eggs' },
  'Banana Bread': { serving: '95 g', kcal: 330, caffeine: null, protein: 5, carbs: 45, sugar: 20, fat: 14, allergens: 'Gluten (wheat), Eggs, Tree nuts (walnuts)' },
};

function roundOneDecimal(value) {
  return Math.round(value * 10) / 10;
}

// Scale base nutrition when Double (2x) or Large (1.4x volume, 1.5x caffeine) is chosen
export function getNutrition(product, sizeLabel = '') {
  if (product.category === 'coffee-beans') {
    return { allergens: 'None (100% Arabica whole beans)' };
  }

  const base = NUTRITION_TABLE[product.name];
  if (!base) {
    return { allergens: 'Ask in store' };
  }

  const isDouble = sizeLabel === 'Double';
  const isLarge = sizeLabel === 'Large';
  const scale = isDouble ? 2 : isLarge ? 1.4 : 1;
  const caffeineScale = isDouble ? 2 : isLarge ? 1.5 : 1;

  return {
    serving: (isLarge || isDouble) && base.largeServing ? base.largeServing : base.serving,
    kcal: Math.round(base.kcal * scale),
    caffeine: base.caffeine === null ? null : Math.round(base.caffeine * caffeineScale),
    protein: roundOneDecimal(base.protein * scale),
    carbs: roundOneDecimal(base.carbs * scale),
    sugar: roundOneDecimal(base.sugar * scale),
    fat: roundOneDecimal(base.fat * scale),
    allergens: base.allergens,
    dietary: base.dietary || '',
  };
}
