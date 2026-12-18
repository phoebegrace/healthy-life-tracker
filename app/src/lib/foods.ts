export type Food = { id: string; name: string; kcal: number; emoji: string }

/** Rough calories per usual serving. A guide, not a measurement. */
export const FOODS: Food[] = [
  { id: 'rice', name: 'Rice, 1 cup cooked', kcal: 205, emoji: '🍚' },
  { id: 'egg', name: 'Egg, boiled or fried', kcal: 78, emoji: '🥚' },
  { id: 'chicken', name: 'Grilled chicken breast', kcal: 165, emoji: '🍗' },
  { id: 'tinola', name: 'Tinola na manok, 1 bowl', kcal: 210, emoji: '🍲' },
  { id: 'sinigang', name: 'Sinigang na isda, 1 bowl', kcal: 160, emoji: '🐟' },
  { id: 'adobo', name: 'Chicken adobo, 1 serving', kcal: 290, emoji: '🍛' },
  { id: 'tuna', name: 'Tuna, 1 small can in water', kcal: 130, emoji: '🐠' },
  { id: 'tofu', name: 'Tofu, 100 g', kcal: 76, emoji: '🧈' },
  { id: 'oatmeal', name: 'Oatmeal, 1 bowl with milk', kcal: 220, emoji: '🥣' },
  { id: 'banana', name: 'Banana, 1 medium', kcal: 105, emoji: '🍌' },
  { id: 'yogurt', name: 'Yogurt, 1 cup', kcal: 120, emoji: '🥛' },
  { id: 'pandesal', name: 'Pandesal, 1 piece', kcal: 90, emoji: '🥐' },
  { id: 'salad', name: 'Veggie salad with dressing', kcal: 140, emoji: '🥗' },
  { id: 'gulay', name: 'Ginisang gulay, 1 cup', kcal: 110, emoji: '🥦' },
  { id: 'pancit', name: 'Pancit, 1 cup', kcal: 280, emoji: '🍜' },
  { id: 'sandwich', name: 'Tuna or egg sandwich', kcal: 320, emoji: '🥪' },
  { id: 'nuts', name: 'Mixed nuts, small handful', kcal: 170, emoji: '🥜' },
  { id: 'apple', name: 'Apple, 1 medium', kcal: 95, emoji: '🍎' },
  { id: 'milktea', name: 'Milk tea, regular 50% sugar', kcal: 340, emoji: '🧋' },
  { id: 'coffee', name: 'Iced coffee with milk', kcal: 120, emoji: '🧊' },
  { id: 'soda', name: 'Soda, 1 can', kcal: 140, emoji: '🥤' },
  { id: 'noodles', name: 'Instant noodles, 1 pack', kcal: 380, emoji: '🍥' },
  { id: 'chips', name: 'Chips, 1 small bag', kcal: 160, emoji: '🍟' },
  { id: 'custom', name: 'Something else', kcal: 200, emoji: '🍽️' },
]

export const QUICK = ['egg', 'rice', 'tinola', 'sinigang', 'adobo', 'banana']

/** Daily rough guide shown next to totals. */
export const GUIDE_KCAL = 1650

export const foodById = (id: string) => FOODS.find((f) => f.id === id) ?? FOODS[FOODS.length - 1]
