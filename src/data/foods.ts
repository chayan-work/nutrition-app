import type { FoodDiet, FoodItem, FoodState, Serving } from '@/core/types';

type N = [kcal: number, protein: number, carbs: number, fat: number, fiber: number];

const SRC = 'Approximate reference values (IFCT 2017 / USDA ranges). Not lab-verified; real values vary by brand and recipe.';

function f(
  id: string, name: string, category: string, state: FoodState, n: N, diet: FoodDiet,
  servings: Serving[], extra: Partial<FoodItem> = {},
): FoodItem {
  return {
    id, name, category, state, diet, servings,
    per100g: { calories: n[0], protein: n[1], carbs: n[2], fat: n[3], fiber: n[4] },
    allergens: [], verification: 'estimated', source: SRC, ...extra,
  };
}
const s = (label: string, grams: number): Serving => ({ label, grams });
const KATORI = s('1 katori (150 g)', 150);

export const FOOD_CATEGORIES = [
  'Breads & Grains', 'Pulses & Legumes', 'Eggs & Dairy', 'Meat & Fish', 'Vegetables', 'Fruits',
  'Breakfast & Snacks', 'Curries & Dishes', 'Nuts, Seeds & Oils', 'Beverages', 'Protein & Supplements', 'Salads',
] as const;

export const CATEGORY_EMOJI: Record<string, string> = {
  'Breads & Grains': '🫓', 'Pulses & Legumes': '🫘', 'Eggs & Dairy': '🥚', 'Meat & Fish': '🍗',
  Vegetables: '🥦', Fruits: '🍎', 'Breakfast & Snacks': '🥞', 'Curries & Dishes': '🍛',
  'Nuts, Seeds & Oils': '🥜', Beverages: '🥛', 'Protein & Supplements': '💪', Salads: '🥗',
};

export const FOODS: FoodItem[] = [
  // ---- Breads & Grains
  f('roti', 'Roti / Chapati (whole wheat, no oil)', 'Breads & Grains', 'cooked', [270, 9.6, 49, 3.7, 5], 'veg', [s('1 medium roti (40 g)', 40), s('1 small phulka (30 g)', 30)], { hindi: 'रोटी / चपाती', allergens: ['gluten'] }),
  f('paratha', 'Plain Paratha (with oil)', 'Breads & Grains', 'cooked', [330, 7.5, 45, 13, 4], 'veg', [s('1 paratha (70 g)', 70)], { hindi: 'पराठा', allergens: ['gluten'] }),
  f('rice_white_cooked', 'White Rice (cooked)', 'Breads & Grains', 'cooked', [130, 2.7, 28, 0.3, 0.4], 'veg', [KATORI, s('1 cup (160 g)', 160), s('1 plate (250 g)', 250)], { hindi: 'चावल', twin: { id: 'rice_white_raw', cookedPerRaw: 2.8 } }),
  f('rice_white_raw', 'White Rice (raw, uncooked)', 'Breads & Grains', 'raw', [345, 6.8, 78, 0.5, 1], 'veg', [s('1 tbsp raw (15 g)', 15), s('1 katori raw (60 g)', 60)], { twin: { id: 'rice_white_cooked', cookedPerRaw: 2.8 } }),
  f('rice_brown_cooked', 'Brown Rice (cooked)', 'Breads & Grains', 'cooked', [112, 2.6, 23, 0.9, 1.8], 'veg', [KATORI, s('1 cup (160 g)', 160)]),
  f('bread_wheat', 'Whole Wheat Bread', 'Breads & Grains', 'ready', [250, 12, 43, 3.5, 6], 'veg', [s('1 slice (30 g)', 30)], { allergens: ['gluten'] }),
  f('bread_white', 'White Bread', 'Breads & Grains', 'ready', [265, 9, 49, 3.2, 2.5], 'veg', [s('1 slice (28 g)', 28)], { allergens: ['gluten'] }),
  f('oats_dry', 'Rolled Oats (dry)', 'Breads & Grains', 'raw', [379, 13, 66, 7, 10], 'veg', [s('1/2 cup (40 g)', 40), s('1 tbsp (8 g)', 8)], { allergens: ['gluten'] }),
  f('oats_cooked', 'Oats Porridge (cooked in water)', 'Breads & Grains', 'cooked', [71, 2.5, 12, 1.4, 1.7], 'veg', [s('1 bowl (250 g)', 250)], { allergens: ['gluten'] }),
  f('sweet_potato', 'Sweet Potato (boiled)', 'Breads & Grains', 'cooked', [86, 1.6, 20, 0.1, 3], 'veg', [s('1 medium (130 g)', 130)], { hindi: 'शकरकंद' }),
  f('potato_boiled', 'Potato (boiled)', 'Vegetables', 'cooked', [87, 1.9, 20, 0.1, 1.8], 'veg', [s('1 medium (130 g)', 130), s('1 small (80 g)', 80)], { hindi: 'उबला आलू' }),
  f('poha', 'Poha (cooked, with veg & oil)', 'Breakfast & Snacks', 'cooked', [150, 3, 25, 4, 1.5], 'veg', [s('1 plate (150 g)', 150), s('1 katori (100 g)', 100)], { hindi: 'पोहा' }),
  f('upma', 'Upma (cooked)', 'Breakfast & Snacks', 'cooked', [150, 3.5, 22, 5, 1.5], 'veg', [s('1 plate (150 g)', 150)], { hindi: 'उपमा', allergens: ['gluten'] }),
  f('idli', 'Idli (steamed)', 'Breakfast & Snacks', 'cooked', [130, 4.5, 26.5, 0.5, 1], 'veg', [s('1 idli (50 g)', 50), s('2 idlis (100 g)', 100)], { hindi: 'इडली' }),
  f('dosa_plain', 'Plain Dosa', 'Breakfast & Snacks', 'cooked', [159, 4, 28, 3.5, 1], 'veg', [s('1 dosa (85 g)', 85)], { hindi: 'डोसा' }),
  f('dosa_masala', 'Masala Dosa (with potato filling)', 'Breakfast & Snacks', 'cooked', [175, 4, 25, 6.5, 2.5], 'veg', [s('1 dosa (180 g)', 180)]),
  f('sambar', 'Sambar', 'Curries & Dishes', 'cooked', [52, 2.6, 6.5, 1.5, 1.8], 'veg', [KATORI]),
  f('chutney_coconut', 'Coconut Chutney', 'Curries & Dishes', 'ready', [150, 2.5, 6, 12, 3], 'veg', [s('2 tbsp (30 g)', 30)]),
  f('khichdi', 'Dal Khichdi (cooked)', 'Curries & Dishes', 'cooked', [120, 4.5, 19, 2.5, 2], 'veg', [s('1 bowl (200 g)', 200), KATORI], { hindi: 'खिचड़ी' }),
  f('veg_pulao', 'Vegetable Pulao', 'Curries & Dishes', 'cooked', [150, 3, 25, 4, 1.5], 'veg', [s('1 plate (200 g)', 200)]),
  f('curd_rice', 'Curd Rice', 'Curries & Dishes', 'cooked', [110, 2.8, 18, 2.5, 0.5], 'veg', [s('1 bowl (200 g)', 200)], { allergens: ['milk'] }),
  f('biryani_chicken', 'Chicken Biryani', 'Curries & Dishes', 'cooked', [180, 8, 22, 7, 1], 'non_veg', [s('1 plate (250 g)', 250)], { hindi: 'चिकन बिरयानी' }),
  f('dhokla', 'Dhokla', 'Breakfast & Snacks', 'cooked', [150, 6, 20, 4, 2], 'veg', [s('2 pieces (80 g)', 80)]),
  f('besan_chilla', 'Besan Chilla', 'Breakfast & Snacks', 'cooked', [160, 8, 18, 6.5, 3], 'veg', [s('1 chilla (70 g)', 70)], { hindi: 'बेसन चीला' }),
  f('moong_chilla', 'Moong Dal Chilla', 'Breakfast & Snacks', 'cooked', [145, 9, 16, 5, 3], 'veg', [s('1 chilla (70 g)', 70)], { hindi: 'मूंग दाल चीला' }),
  f('samosa', 'Samosa (fried)', 'Breakfast & Snacks', 'ready', [300, 5, 28, 17, 2.5], 'veg', [s('1 samosa (60 g)', 60)], { allergens: ['gluten'] }),
  f('murmura', 'Murmura (puffed rice)', 'Breakfast & Snacks', 'ready', [380, 6, 88, 0.5, 1], 'veg', [s('1 cup (15 g)', 15)]),
  f('makhana', 'Makhana (fox nuts, roasted)', 'Breakfast & Snacks', 'ready', [348, 9.7, 77, 0.1, 14.5], 'veg', [s('1 handful (30 g)', 30)], { hindi: 'मखाना' }),
  f('chana_roasted', 'Roasted Chana (bhuna)', 'Breakfast & Snacks', 'ready', [370, 20, 60, 5, 17], 'veg', [s('1 handful (30 g)', 30)], { hindi: 'भुना चना' }),
  // ---- Pulses
  f('dal_toor', 'Dal (toor/arhar, tadka, cooked)', 'Pulses & Legumes', 'cooked', [105, 6.5, 14, 2.5, 3], 'veg', [KATORI, s('1 ladle (80 g)', 80)], { hindi: 'दाल', twin: { id: 'dal_toor_raw', cookedPerRaw: 3.3 } }),
  f('dal_toor_raw', 'Toor Dal (dry, raw)', 'Pulses & Legumes', 'raw', [343, 22, 63, 1.5, 15], 'veg', [s('1/2 katori raw (40 g)', 40)], { twin: { id: 'dal_toor', cookedPerRaw: 3.3 } }),
  f('dal_moong_cooked', 'Moong Dal (yellow, cooked)', 'Pulses & Legumes', 'cooked', [100, 7, 14, 2, 3], 'veg', [KATORI], { hindi: 'मूंग दाल', twin: { id: 'dal_moong_raw', cookedPerRaw: 3.4 } }),
  f('dal_moong_raw', 'Moong Dal (yellow, raw)', 'Pulses & Legumes', 'raw', [347, 24, 60, 1.2, 8], 'veg', [s('1/2 katori raw (40 g)', 40)], { twin: { id: 'dal_moong_cooked', cookedPerRaw: 3.4 } }),
  f('dal_masoor', 'Masoor Dal (cooked)', 'Pulses & Legumes', 'cooked', [105, 7.5, 17, 0.6, 4], 'veg', [KATORI]),
  f('dal_makhani', 'Dal Makhani', 'Curries & Dishes', 'cooked', [131, 5, 12, 7, 3.5], 'veg', [KATORI], { allergens: ['milk'] }),
  f('rajma_cooked', 'Rajma Curry', 'Pulses & Legumes', 'cooked', [110, 6, 14, 3, 5], 'veg', [KATORI], { hindi: 'राजमा', twin: { id: 'rajma_raw', cookedPerRaw: 3.1 } }),
  f('rajma_raw', 'Rajma (dry, raw)', 'Pulses & Legumes', 'raw', [346, 22.9, 60, 1.3, 15], 'veg', [s('1/2 katori raw (40 g)', 40)], { twin: { id: 'rajma_cooked', cookedPerRaw: 3.1 } }),
  f('chole', 'Chole (chickpea curry)', 'Pulses & Legumes', 'cooked', [130, 6.5, 15, 4.5, 5], 'veg', [KATORI], { hindi: 'छोले' }),
  f('chana_boiled', 'Chickpeas (kabuli chana, boiled)', 'Pulses & Legumes', 'cooked', [164, 8.9, 27, 2.6, 7.6], 'veg', [s('1 katori (120 g)', 120)], { twin: { id: 'chana_raw', cookedPerRaw: 2.3 } }),
  f('chana_raw', 'Chickpeas (dry, raw)', 'Pulses & Legumes', 'raw', [364, 20, 61, 6, 12], 'veg', [s('1/2 katori raw (50 g)', 50)], { twin: { id: 'chana_boiled', cookedPerRaw: 2.3 } }),
  f('sprouts_moong', 'Moong Sprouts (raw)', 'Pulses & Legumes', 'raw', [30, 3, 6, 0.2, 1.8], 'veg', [s('1 katori (100 g)', 100)], { hindi: 'अंकुरित मूंग' }),
  f('sprouts_salad', 'Sprouts Chaat / Salad', 'Salads', 'ready', [95, 6, 14, 1.5, 4.5], 'veg', [s('1 bowl (150 g)', 150)]),
  f('soya_chunks_dry', 'Soya Chunks (dry)', 'Pulses & Legumes', 'raw', [345, 52, 33, 0.5, 13], 'veg', [s('1 handful (30 g)', 30), s('50 g', 50)], { allergens: ['soy'], twin: { id: 'soya_chunks_cooked', cookedPerRaw: 3 } }),
  f('soya_chunks_cooked', 'Soya Chunks (soaked/boiled)', 'Pulses & Legumes', 'cooked', [115, 18, 11, 0.3, 4], 'veg', [s('1 katori (100 g)', 100)], { allergens: ['soy'], twin: { id: 'soya_chunks_dry', cookedPerRaw: 3 } }),
  f('tofu', 'Tofu (firm)', 'Pulses & Legumes', 'ready', [76, 8, 1.9, 4.8, 0.3], 'veg', [s('100 g block', 100)], { allergens: ['soy'] }),
  f('peas_green', 'Green Peas', 'Vegetables', 'raw', [81, 5.4, 14, 0.4, 5.5], 'veg', [s('1/2 katori (75 g)', 75)]),
  f('sattu', 'Sattu (roasted gram flour)', 'Protein & Supplements', 'raw', [380, 20, 65, 5.5, 18], 'veg', [s('2 tbsp (25 g)', 25), s('4 tbsp (50 g)', 50)]),
  // ---- Eggs & dairy
  f('egg_boiled', 'Egg (whole, boiled)', 'Eggs & Dairy', 'cooked', [155, 13, 1.1, 10.6, 0], 'egg', [s('1 large egg (50 g)', 50), s('2 eggs (100 g)', 100)], { hindi: 'उबला अंडा', allergens: ['egg'] }),
  f('egg_white', 'Egg White (boiled)', 'Eggs & Dairy', 'cooked', [52, 11, 0.7, 0.2, 0], 'egg', [s('1 white (33 g)', 33)], { allergens: ['egg'] }),
  f('omelette', 'Omelette (1 tsp oil per 2 eggs)', 'Eggs & Dairy', 'cooked', [165, 10.5, 1.5, 13, 0.1], 'egg', [s('2-egg omelette (110 g)', 110), s('1-egg omelette (60 g)', 60)], { allergens: ['egg'] }),
  f('egg_bhurji', 'Egg Bhurji (with onion/tomato)', 'Eggs & Dairy', 'cooked', [165, 11, 3, 12, 0.5], 'egg', [s('1 katori (100 g)', 100)], { allergens: ['egg'] }),
  f('egg_curry', 'Egg Curry', 'Curries & Dishes', 'cooked', [135, 8, 4, 9, 1], 'egg', [s('1 katori (150 g, 2 eggs)', 150)], { allergens: ['egg'] }),
  f('paneer', 'Paneer (full fat)', 'Eggs & Dairy', 'ready', [265, 18, 1.2, 21, 0], 'veg', [s('1 cube (25 g)', 25), s('50 g', 50), s('100 g', 100)], { hindi: 'पनीर', allergens: ['milk'] }),
  f('paneer_lowfat', 'Paneer (low fat)', 'Eggs & Dairy', 'ready', [175, 20, 3.5, 9, 0], 'veg', [s('50 g', 50), s('100 g', 100)], { allergens: ['milk'] }),
  f('paneer_bhurji', 'Paneer Bhurji', 'Curries & Dishes', 'cooked', [200, 12, 4, 15, 0.8], 'veg', [s('1 katori (100 g)', 100)], { allergens: ['milk'] }),
  f('paneer_butter_masala', 'Paneer Butter Masala', 'Curries & Dishes', 'cooked', [230, 9, 8, 18, 1], 'veg', [KATORI], { allergens: ['milk'] }),
  f('curd', 'Curd / Dahi (whole milk)', 'Eggs & Dairy', 'ready', [70, 3.5, 4.5, 4, 0], 'veg', [s('1 katori (100 g)', 100), s('1 cup (200 g)', 200)], { hindi: 'दही', allergens: ['milk'] }),
  f('yogurt_greek', 'Greek Yogurt (low fat)', 'Eggs & Dairy', 'ready', [61, 10, 3.6, 0.7, 0], 'veg', [s('1 katori (100 g)', 100), s('1 cup (170 g)', 170)], { allergens: ['milk'] }),
  f('raita', 'Vegetable Raita', 'Curries & Dishes', 'ready', [55, 2.5, 4, 2.5, 0.5], 'veg', [s('1 katori (100 g)', 100)], { allergens: ['milk'] }),
  f('milk_toned', 'Milk (toned)', 'Beverages', 'ready', [58, 3.1, 4.7, 3, 0], 'veg', [s('1 glass (200 g)', 200), s('1 cup (150 g)', 150)], { allergens: ['milk'] }),
  f('buttermilk', 'Buttermilk / Chaas', 'Beverages', 'ready', [20, 1, 2, 0.8, 0], 'veg', [s('1 glass (200 g)', 200)], { allergens: ['milk'] }),
  f('lassi_sweet', 'Sweet Lassi', 'Beverages', 'ready', [90, 2.5, 14, 2.5, 0], 'veg', [s('1 glass (250 g)', 250)], { allergens: ['milk'] }),
  f('chai', 'Chai (milk + sugar)', 'Beverages', 'ready', [50, 1.5, 7, 1.8, 0], 'veg', [s('1 cup (150 g)', 150)], { allergens: ['milk'] }),
  f('coconut_water', 'Coconut Water', 'Beverages', 'ready', [19, 0.7, 3.7, 0.2, 1], 'veg', [s('1 glass (200 g)', 200)]),
  // ---- Meat & Fish
  f('chicken_breast_raw', 'Chicken Breast (raw, skinless)', 'Meat & Fish', 'raw', [120, 22.5, 0, 2.6, 0], 'non_veg', [s('1 breast (150 g)', 150), s('100 g', 100)], { twin: { id: 'chicken_breast_cooked', cookedPerRaw: 0.72 } }),
  f('chicken_breast_cooked', 'Chicken Breast (cooked, grilled/boiled)', 'Meat & Fish', 'cooked', [165, 31, 0, 3.6, 0], 'non_veg', [s('1 breast (110 g)', 110), s('100 g', 100)], { twin: { id: 'chicken_breast_raw', cookedPerRaw: 0.72 } }),
  f('chicken_curry', 'Chicken Curry (home-style)', 'Curries & Dishes', 'cooked', [140, 12, 4, 8, 0.8], 'non_veg', [KATORI, s('1 bowl (250 g)', 250)], { hindi: 'चिकन करी' }),
  f('chicken_tikka', 'Chicken Tikka / Tandoori', 'Meat & Fish', 'cooked', [170, 24, 3, 7, 0.5], 'non_veg', [s('4 pieces (120 g)', 120)], { allergens: ['milk'] }),
  f('mutton_curry', 'Mutton Curry', 'Curries & Dishes', 'cooked', [200, 13, 3, 15, 0.8], 'non_veg', [KATORI]),
  f('fish_rohu_raw', 'Fish (rohu, raw)', 'Meat & Fish', 'raw', [90, 17, 0, 2.5, 0], 'non_veg', [s('1 fillet (120 g)', 120)], { allergens: ['fish'] }),
  f('fish_curry', 'Fish Curry', 'Curries & Dishes', 'cooked', [115, 11, 3, 6, 0.6], 'non_veg', [KATORI], { allergens: ['fish'] }),
  // ---- Vegetables & salads
  f('cucumber', 'Cucumber', 'Vegetables', 'raw', [15, 0.7, 3.6, 0.1, 0.5], 'veg', [s('1 medium (150 g)', 150), s('1/2 cucumber (75 g)', 75)], { hindi: 'खीरा' }),
  f('tomato', 'Tomato', 'Vegetables', 'raw', [18, 0.9, 3.9, 0.2, 1.2], 'veg', [s('1 medium (100 g)', 100)], { hindi: 'टमाटर' }),
  f('onion', 'Onion', 'Vegetables', 'raw', [40, 1.1, 9.3, 0.1, 1.7], 'veg', [s('1 medium (100 g)', 100)], { hindi: 'प्याज' }),
  f('carrot', 'Carrot', 'Vegetables', 'raw', [41, 0.9, 9.6, 0.2, 2.8], 'veg', [s('1 medium (80 g)', 80)]),
  f('beetroot', 'Beetroot', 'Vegetables', 'raw', [43, 1.7, 10, 0.2, 2.8], 'veg', [s('1 medium (100 g)', 100)]),
  f('spinach', 'Spinach / Palak (raw)', 'Vegetables', 'raw', [23, 2.9, 3.6, 0.4, 2.2], 'veg', [s('1 bunch (200 g)', 200), s('1 cup (30 g)', 30)], { hindi: 'पालक' }),
  f('palak_sabzi', 'Palak Sabzi (cooked)', 'Curries & Dishes', 'cooked', [75, 3, 4.5, 4.5, 2.5], 'veg', [KATORI]),
  f('palak_paneer', 'Palak Paneer', 'Curries & Dishes', 'cooked', [150, 8, 5, 11, 2], 'veg', [KATORI], { allergens: ['milk'] }),
  f('cauliflower', 'Cauliflower / Gobi', 'Vegetables', 'raw', [25, 1.9, 5, 0.3, 2], 'veg', [s('1 katori (100 g)', 100)]),
  f('cabbage', 'Cabbage', 'Vegetables', 'raw', [25, 1.3, 5.8, 0.1, 2.5], 'veg', [s('1 katori (80 g)', 80)]),
  f('broccoli', 'Broccoli', 'Vegetables', 'raw', [34, 2.8, 7, 0.4, 2.6], 'veg', [s('1 katori (100 g)', 100)]),
  f('capsicum', 'Capsicum', 'Vegetables', 'raw', [20, 0.9, 4.6, 0.2, 1.7], 'veg', [s('1 medium (120 g)', 120)]),
  f('mushroom', 'Mushroom', 'Vegetables', 'raw', [22, 3.1, 3.3, 0.3, 1], 'veg', [s('1 cup (70 g)', 70)]),
  f('lauki', 'Bottle Gourd / Lauki', 'Vegetables', 'raw', [14, 0.6, 3.4, 0.1, 0.5], 'veg', [s('1 katori (100 g)', 100)]),
  f('bhindi_sabzi', 'Bhindi Sabzi (cooked)', 'Curries & Dishes', 'cooked', [85, 2, 7, 5, 3], 'veg', [s('1 katori (100 g)', 100)]),
  f('mixed_veg_sabzi', 'Mixed Vegetable Sabzi', 'Curries & Dishes', 'cooked', [80, 2, 8, 4, 2.5], 'veg', [KATORI]),
  f('aloo_sabzi', 'Aloo Sabzi (dry)', 'Curries & Dishes', 'cooked', [120, 2.2, 16, 5, 2], 'veg', [KATORI]),
  f('salad_green', 'Green Salad (cucumber, tomato, onion)', 'Salads', 'ready', [18, 0.8, 4, 0.1, 1], 'veg', [s('1 bowl (150 g)', 150)]),
  // ---- Fruits
  f('banana', 'Banana', 'Fruits', 'ready', [89, 1.1, 23, 0.3, 2.6], 'veg', [s('1 medium (100 g peeled)', 100)], { hindi: 'केला' }),
  f('apple', 'Apple', 'Fruits', 'ready', [52, 0.3, 14, 0.2, 2.4], 'veg', [s('1 medium (150 g)', 150)], { hindi: 'सेब' }),
  f('papaya', 'Papaya', 'Fruits', 'ready', [43, 0.5, 11, 0.3, 1.7], 'veg', [s('1 katori (150 g)', 150)], { hindi: 'पपीता' }),
  f('orange', 'Orange', 'Fruits', 'ready', [47, 0.9, 12, 0.1, 2.4], 'veg', [s('1 medium (130 g)', 130)]),
  f('guava', 'Guava', 'Fruits', 'ready', [68, 2.6, 14, 1, 5.4], 'veg', [s('1 medium (100 g)', 100)], { hindi: 'अमरूद' }),
  f('watermelon', 'Watermelon', 'Fruits', 'ready', [30, 0.6, 7.6, 0.2, 0.4], 'veg', [s('1 cup (150 g)', 150)]),
  f('mango', 'Mango', 'Fruits', 'ready', [60, 0.8, 15, 0.4, 1.6], 'veg', [s('1 cup (165 g)', 165)]),
  f('pomegranate', 'Pomegranate', 'Fruits', 'ready', [83, 1.7, 19, 1.2, 4], 'veg', [s('1/2 cup (80 g)', 80)]),
  // ---- Nuts, oils, supplements
  f('peanuts', 'Peanuts (roasted)', 'Nuts, Seeds & Oils', 'ready', [585, 26, 16, 49, 8.5], 'veg', [s('1 handful (25 g)', 25), s('1 tbsp (10 g)', 10)], { allergens: ['peanut'] }),
  f('peanut_butter', 'Peanut Butter', 'Nuts, Seeds & Oils', 'ready', [588, 25, 20, 50, 6], 'veg', [s('1 tbsp (16 g)', 16)], { allergens: ['peanut'] }),
  f('almonds', 'Almonds', 'Nuts, Seeds & Oils', 'ready', [579, 21, 22, 50, 12.5], 'veg', [s('5 almonds (6 g)', 6), s('1 handful (25 g)', 25)], { allergens: ['tree nut'] }),
  f('oil', 'Cooking Oil', 'Nuts, Seeds & Oils', 'ready', [900, 0, 0, 100, 0], 'veg', [s('1 tsp (5 g)', 5), s('1 tbsp (15 g)', 15)]),
  f('ghee', 'Ghee', 'Nuts, Seeds & Oils', 'ready', [900, 0, 0, 99.5, 0], 'veg', [s('1 tsp (5 g)', 5)], { allergens: ['milk'] }),
  f('sugar', 'Sugar', 'Beverages', 'ready', [400, 0, 100, 0, 0], 'veg', [s('1 tsp (4 g)', 4)]),
  f('whey', 'Whey Protein Powder', 'Protein & Supplements', 'ready', [400, 80, 8, 6, 0], 'veg', [s('1 scoop (30 g)', 30)], { allergens: ['milk'], source: 'Typical label values; check your brand. Estimated.' }),
];

export const FOOD_BY_ID: Record<string, FoodItem> = Object.fromEntries(FOODS.map((x) => [x.id, x]));

export const ALLERGEN_OPTIONS = ['gluten', 'milk', 'egg', 'peanut', 'tree nut', 'soy', 'fish', 'shellfish'];
export const CUISINE_OPTIONS = ['North Indian', 'South Indian', 'Bengali', 'Gujarati', 'Maharashtrian', 'Punjabi', 'Continental', 'Asian'];
