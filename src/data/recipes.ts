import { macrosForGrams, roundMacros, scaleMacros, sumMacros } from '@/core/nutrition';
import type { FoodDiet, FoodItem, Macros, MealType } from '@/core/types';
import { FOOD_BY_ID } from './foods';

export type Difficulty = 'Easy' | 'Medium';

export interface RecipeIngredient { foodId: string; grams: number; note?: string }

export interface Recipe {
  id: string;
  name: string;
  emoji: string;
  description: string;
  meals: MealType[];
  diet: FoodDiet; // most restrictive diet that fits
  servings: number;
  prepMin: number;
  cookMin: number;
  difficulty: Difficulty;
  /** Rough INR cost per serving using typical Indian grocery prices. An estimate, not a quote. */
  costPerServing: number;
  ingredients: RecipeIngredient[];
  steps: string[];
  imageUrl?: string;
  custom?: boolean;
}

const i = (foodId: string, grams: number, note?: string): RecipeIngredient => ({ foodId, grams, note });

export const RECIPES: Recipe[] = [
  {
    id: 'egg_bhurji_roti', name: 'Masala Egg Bhurji with Roti', emoji: '🍳', meals: ['breakfast', 'dinner'],
    description: 'Fluffy spiced scrambled eggs with onion and tomato, with two rotis.',
    diet: 'egg', servings: 1, prepMin: 5, cookMin: 10, difficulty: 'Easy', costPerServing: 35,
    ingredients: [i('egg_boiled', 100, '2 whole eggs (weigh raw, ≈ same)'), i('onion', 40), i('tomato', 50), i('oil', 5, '1 tsp'), i('roti', 80, '2 rotis')],
    steps: ['Heat oil in a pan, sauté chopped onion until soft.', 'Add tomato, turmeric, chilli powder and salt; cook 2 minutes.', 'Whisk the eggs and pour in. Stir gently until just set.', 'Garnish with coriander and serve with warm rotis.'],
  },
  {
    id: 'moong_chilla_curd', name: 'Moong Dal Chilla with Curd', emoji: '🥞', meals: ['breakfast'],
    description: 'Protein-rich savoury pancakes made from soaked moong dal.',
    diet: 'veg', servings: 1, prepMin: 10, cookMin: 10, difficulty: 'Easy', costPerServing: 22,
    ingredients: [i('dal_moong_raw', 45, 'soaked 3 h, ground'), i('onion', 25), i('oil', 5), i('curd', 100)],
    steps: ['Blend soaked moong dal with green chilli, ginger and salt into a pourable batter.', 'Stir in chopped onion and coriander.', 'Pour onto a hot non-stick tawa, spread thin, drizzle oil.', 'Cook both sides until golden. Serve with curd.'],
  },
  {
    id: 'paneer_stuffed_besan', name: 'Paneer-Stuffed Besan Chilla', emoji: '🧀', meals: ['breakfast', 'snack'],
    description: 'Gram-flour crepes filled with spiced low-fat paneer.',
    diet: 'veg', servings: 1, prepMin: 10, cookMin: 10, difficulty: 'Medium', costPerServing: 45,
    ingredients: [i('besan_chilla', 140, '2 chillas'), i('paneer_lowfat', 50), i('tomato', 30)],
    steps: ['Make two besan chillas on a tawa.', 'Crumble paneer with salt, chaat masala and chopped tomato.', 'Fill chillas, fold and warm through.'],
  },
  {
    id: 'oats_whey_bowl', name: 'Banana Protein Oats', emoji: '🥣', meals: ['breakfast'],
    description: 'Creamy oats with banana and whey for a quick high-protein start.',
    diet: 'veg', servings: 1, prepMin: 3, cookMin: 5, difficulty: 'Easy', costPerServing: 50,
    ingredients: [i('oats_dry', 40), i('milk_toned', 150), i('whey', 30, '1 scoop'), i('banana', 60, '1/2 banana')],
    steps: ['Cook oats in milk for 3–4 minutes.', 'Take off the heat, let cool 1 minute, stir in whey (prevents clumps).', 'Top with sliced banana.'],
  },
  {
    id: 'egg_cucumber_bowl', name: 'Boiled Egg & Cucumber Salad', emoji: '🥒', meals: ['snack', 'lunch'],
    description: 'Cooling, crunchy and very high protein for the calories. No cooking beyond boiling.',
    diet: 'egg', servings: 1, prepMin: 5, cookMin: 10, difficulty: 'Easy', costPerServing: 25,
    ingredients: [i('egg_boiled', 150, '3 eggs'), i('cucumber', 150), i('tomato', 50), i('onion', 20), i('oil', 2, 'a few drops')],
    steps: ['Boil eggs 9–10 minutes, cool and slice.', 'Chop cucumber, tomato and onion.', 'Toss with lemon, black pepper, salt and chaat masala; top with eggs.'],
  },
  {
    id: 'egg_white_veg_omelette', name: 'Egg-White Veg Omelette', emoji: '🍳', meals: ['breakfast', 'snack'],
    description: 'Light, high-protein omelette with capsicum and onion.',
    diet: 'egg', servings: 1, prepMin: 5, cookMin: 5, difficulty: 'Easy', costPerServing: 30,
    ingredients: [i('egg_white', 132, '4 whites'), i('egg_boiled', 50, '1 whole egg'), i('capsicum', 40), i('onion', 20), i('oil', 4)],
    steps: ['Beat whites and the whole egg with salt and pepper.', 'Sauté capsicum and onion 1 minute in oil.', 'Pour in the eggs and cook until set; fold.'],
  },
  {
    id: 'paneer_bhurji_roti', name: 'Paneer Bhurji with Roti', emoji: '🧈', meals: ['lunch', 'dinner'],
    description: 'Crumbled paneer in a tomato-onion masala. Simple, 15 minutes.',
    diet: 'veg', servings: 1, prepMin: 5, cookMin: 10, difficulty: 'Easy', costPerServing: 55,
    ingredients: [i('paneer_lowfat', 100), i('onion', 40), i('tomato', 60), i('oil', 5), i('roti', 80, '2 rotis')],
    steps: ['Sauté onion, add tomato and spices.', 'Crumble in paneer, cook 3 minutes.', 'Finish with coriander; serve with rotis.'],
  },
  {
    id: 'dal_rice_meal', name: 'Dal Tadka with Rice & Cucumber', emoji: '🍛', meals: ['lunch', 'dinner'],
    description: 'Everyday comfort plate: toor dal, rice and a cucumber side.',
    diet: 'veg', servings: 1, prepMin: 10, cookMin: 25, difficulty: 'Easy', costPerServing: 25,
    ingredients: [i('dal_toor', 200), i('rice_white_cooked', 150), i('cucumber', 100), i('oil', 3)],
    steps: ['Pressure-cook toor dal with turmeric until soft.', 'Temper with cumin, garlic and chilli in oil; pour over dal.', 'Serve with 1 katori rice and sliced cucumber.'],
  },
  {
    id: 'rajma_brown_rice', name: 'Rajma with Brown Rice', emoji: '🫘', meals: ['lunch', 'dinner'],
    description: 'Fibre-packed kidney bean curry. Soak beans overnight to save time.',
    diet: 'veg', servings: 1, prepMin: 10, cookMin: 30, difficulty: 'Medium', costPerServing: 30,
    ingredients: [i('rajma_cooked', 200), i('rice_brown_cooked', 120), i('salad_green', 100)],
    steps: ['Pressure-cook soaked rajma until soft.', 'Make a masala of onion, tomato, ginger-garlic and spices; simmer rajma in it.', 'Serve with brown rice and salad.'],
  },
  {
    id: 'chole_salad', name: 'Chole with Cucumber-Onion Salad', emoji: '🥗', meals: ['lunch'],
    description: 'Protein- and fibre-rich chickpea curry. Skip rice to keep it light.',
    diet: 'veg', servings: 1, prepMin: 10, cookMin: 25, difficulty: 'Medium', costPerServing: 28,
    ingredients: [i('chole', 250), i('cucumber', 80), i('onion', 30), i('roti', 40, '1 roti')],
    steps: ['Boil soaked chickpeas until tender.', 'Simmer in an onion-tomato masala with chole spices.', 'Serve with salad and one roti.'],
  },
  {
    id: 'light_chicken_curry', name: 'Light Chicken Curry with Roti', emoji: '🍗', meals: ['lunch', 'dinner'],
    description: 'Home-style curry using chicken breast and minimal oil.',
    diet: 'non_veg', servings: 1, prepMin: 10, cookMin: 25, difficulty: 'Medium', costPerServing: 70,
    ingredients: [i('chicken_breast_raw', 150, 'raw weight'), i('onion', 60), i('tomato', 80), i('oil', 7), i('curd', 30), i('roti', 80, '2 rotis')],
    steps: ['Marinate chicken with curd, turmeric and salt for 15 minutes.', 'Sauté onion in oil, add tomato and spices.', 'Add chicken and a splash of water; cook covered 15 minutes.', 'Serve with rotis.'],
  },
  {
    id: 'grilled_chicken_bowl', name: 'Grilled Chicken Salad Bowl', emoji: '🥗', meals: ['lunch', 'dinner'],
    description: 'Lean, high-protein bowl with plenty of vegetables.',
    diet: 'non_veg', servings: 1, prepMin: 10, cookMin: 12, difficulty: 'Easy', costPerServing: 75,
    ingredients: [i('chicken_breast_raw', 150, 'raw weight'), i('cucumber', 80), i('tomato', 80), i('carrot', 40), i('oil', 5), i('curd', 50, 'as dressing')],
    steps: ['Season chicken with salt, pepper, chilli and lemon; grill or pan-sear 5–6 min a side.', 'Slice and rest 3 minutes.', 'Serve over chopped salad with a curd-lemon dressing.'],
  },
  {
    id: 'chicken_tikka_sprouts', name: 'Chicken Tikka with Sprouts Salad', emoji: '🍢', meals: ['dinner', 'lunch'],
    description: 'Smoky tikka with a crunchy sprouts side.',
    diet: 'non_veg', servings: 1, prepMin: 15, cookMin: 15, difficulty: 'Medium', costPerServing: 80,
    ingredients: [i('chicken_tikka', 150), i('sprouts_salad', 120), i('onion', 30)],
    steps: ['Marinate chicken in curd and tikka masala at least 30 minutes.', 'Grill or air-fry until charred and cooked through.', 'Serve with sprouts chaat and onion rings.'],
  },
  {
    id: 'soya_chunk_curry', name: 'Soya Chunk Curry with Roti', emoji: '🍲', meals: ['lunch', 'dinner'],
    description: 'Budget protein powerhouse: soya chunks in tomato gravy.',
    diet: 'veg', servings: 1, prepMin: 10, cookMin: 20, difficulty: 'Easy', costPerServing: 20,
    ingredients: [i('soya_chunks_dry', 40, 'dry weight'), i('onion', 50), i('tomato', 80), i('oil', 6), i('roti', 80, '2 rotis')],
    steps: ['Soak soya chunks in hot water 10 minutes; squeeze out water.', 'Cook onion-tomato masala.', 'Add soya chunks with water and simmer 8 minutes.', 'Serve with rotis.'],
  },
  {
    id: 'palak_paneer_light', name: 'Palak Paneer with Roti', emoji: '🥬', meals: ['lunch', 'dinner'],
    description: 'Iron-rich spinach gravy with paneer cubes.',
    diet: 'veg', servings: 1, prepMin: 10, cookMin: 15, difficulty: 'Medium', costPerServing: 50,
    ingredients: [i('palak_paneer', 200), i('roti', 80, '2 rotis')],
    steps: ['Blanch and blend spinach.', 'Temper cumin, onion, garlic and tomato; add puree.', 'Add paneer cubes and simmer 3 minutes.'],
  },
  {
    id: 'khichdi_curd', name: 'Moong Dal Khichdi with Curd', emoji: '🍚', meals: ['dinner', 'lunch'],
    description: 'Gentle, comforting one-pot meal that is high in fibre.',
    diet: 'veg', servings: 1, prepMin: 5, cookMin: 20, difficulty: 'Easy', costPerServing: 20,
    ingredients: [i('khichdi', 250), i('curd', 100), i('cucumber', 60)],
    steps: ['Rinse rice and moong dal; pressure-cook with turmeric, salt and water 3 whistles.', 'Temper with cumin and ghee-light tadka.', 'Serve with curd and cucumber.'],
  },
  {
    id: 'egg_curry_rice', name: 'Egg Curry with Rice', emoji: '🥚', meals: ['lunch', 'dinner'],
    description: 'Classic Indian egg curry in an onion-tomato gravy.',
    diet: 'egg', servings: 1, prepMin: 10, cookMin: 20, difficulty: 'Easy', costPerServing: 40,
    ingredients: [i('egg_curry', 200), i('rice_white_cooked', 120)],
    steps: ['Boil and peel eggs, lightly score them.', 'Make onion-tomato masala; add water.', 'Simmer eggs in gravy for 8 minutes.'],
  },
  {
    id: 'sprouts_chaat', name: 'Moong Sprouts Chaat', emoji: '🌱', meals: ['snack'],
    description: 'Tangy, crunchy and filling for very few calories.',
    diet: 'veg', servings: 1, prepMin: 10, cookMin: 0, difficulty: 'Easy', costPerServing: 15,
    ingredients: [i('sprouts_salad', 150), i('cucumber', 40), i('tomato', 30)],
    steps: ['Steam sprouts 5 minutes (optional) and cool.', 'Mix with chopped cucumber, tomato, onion, lemon, chaat masala.'],
  },
  {
    id: 'chana_makhana_mix', name: 'Roasted Chana & Makhana Mix', emoji: '🥜', meals: ['snack'],
    description: 'Dry-roasted, crunchy, no-fuss portable snack.',
    diet: 'veg', servings: 1, prepMin: 2, cookMin: 0, difficulty: 'Easy', costPerServing: 15,
    ingredients: [i('chana_roasted', 25), i('makhana', 15)],
    steps: ['Dry-roast makhana 4–5 minutes until crisp.', 'Toss with roasted chana, salt and chaat masala.'],
  },
  {
    id: 'greek_yogurt_fruit', name: 'Greek Yogurt Fruit Bowl', emoji: '🍓', meals: ['snack', 'breakfast'],
    description: 'Fast protein-rich snack with fruit and a few almonds.',
    diet: 'veg', servings: 1, prepMin: 3, cookMin: 0, difficulty: 'Easy', costPerServing: 55,
    ingredients: [i('yogurt_greek', 170), i('apple', 75, '1/2 apple'), i('almonds', 12)],
    steps: ['Spoon yogurt into a bowl.', 'Top with chopped apple and crushed almonds.'],
  },
  {
    id: 'sattu_drink', name: 'Sattu Protein Drink', emoji: '🥤', meals: ['snack', 'breakfast'],
    description: 'Cheap, traditional high-protein cooler.',
    diet: 'veg', servings: 1, prepMin: 3, cookMin: 0, difficulty: 'Easy', costPerServing: 10,
    ingredients: [i('sattu', 40), i('buttermilk', 200)],
    steps: ['Whisk sattu into chilled buttermilk with roasted cumin and salt.'],
  },
  {
    id: 'poha_peanut_sprouts', name: 'Veg Poha with Sprouts', emoji: '🍽️', meals: ['breakfast'],
    description: 'Classic poha boosted with sprouts and peanuts.',
    diet: 'veg', servings: 1, prepMin: 5, cookMin: 10, difficulty: 'Easy', costPerServing: 20,
    ingredients: [i('poha', 150), i('sprouts_moong', 40), i('peanuts', 10)],
    steps: ['Rinse poha and drain.', 'Temper mustard, curry leaves, peanuts; add onion and sprouts.', 'Mix in poha, turmeric and salt; steam 2 minutes.'],
  },
  {
    id: 'dal_palak_soup', name: 'Dal-Palak Soup', emoji: '🍵', meals: ['dinner', 'snack'],
    description: 'Light, warm and high in fibre.',
    diet: 'veg', servings: 1, prepMin: 5, cookMin: 15, difficulty: 'Easy', costPerServing: 15,
    ingredients: [i('dal_moong_cooked', 200), i('spinach', 60), i('tomato', 40), i('ghee', 3)],
    steps: ['Cook moong dal with spinach and tomato until soft.', 'Blend lightly, season and finish with a tiny ghee tadka.'],
  },
  {
    id: 'idli_sambar', name: 'Idli Sambar', emoji: '🍽️', meals: ['breakfast'],
    description: 'Light South Indian breakfast, easy with ready batter.',
    diet: 'veg', servings: 1, prepMin: 5, cookMin: 15, difficulty: 'Easy', costPerServing: 25,
    ingredients: [i('idli', 150, '3 idlis'), i('sambar', 200), i('chutney_coconut', 20)],
    steps: ['Steam idlis 10–12 minutes.', 'Warm sambar and serve with chutney.'],
  },
  {
    id: 'besan_chilla_curd', name: 'Besan Chilla with Curd & Veg', emoji: '🥞', meals: ['breakfast'],
    description: 'Savoury gram-flour pancakes with onion and tomato. Cheap and filling.',
    diet: 'veg', servings: 1, prepMin: 8, cookMin: 10, difficulty: 'Easy', costPerServing: 22,
    ingredients: [i('besan_chilla', 140, '2 chillas (≈ 45 g besan + water)'), i('curd', 100), i('tomato', 40), i('onion', 20)],
    steps: ['Whisk besan with water, salt, turmeric, ajwain and chopped onion/green chilli into a pourable batter.', 'Pour onto a hot non-stick tawa, spread thin and cook with ½ tsp oil per chilla.', 'Flip when the edges lift; cook until golden.', 'Serve with curd and sliced tomato.'],
  },
  {
    id: 'egg_roti_roll', name: 'Egg Omelette Roti Roll', emoji: '🌯', meals: ['breakfast', 'dinner'],
    description: 'A 2-egg omelette rolled in a roti with onion and cucumber. Ready in 10 minutes.',
    diet: 'egg', servings: 1, prepMin: 4, cookMin: 6, difficulty: 'Easy', costPerServing: 24,
    ingredients: [i('omelette', 110, '2 eggs, 1 tsp oil'), i('roti', 40, '1 roti'), i('onion', 20), i('cucumber', 40)],
    steps: ['Beat 2 eggs with salt, pepper and chopped onion and chilli.', 'Cook as a thin omelette in 1 tsp oil.', 'Place on a warm roti with cucumber slices, roll and eat.'],
  },
  {
    id: 'chana_salad_bowl', name: 'Chickpea & Cucumber Salad', emoji: '🥗', meals: ['lunch', 'snack'],
    description: 'Boiled chana tossed with fresh veg and a spoon of curd. No cooking if you keep boiled chana in the fridge.',
    diet: 'veg', servings: 1, prepMin: 8, cookMin: 0, difficulty: 'Easy', costPerServing: 20,
    ingredients: [i('chana_boiled', 120, '≈ 52 g dry chana, boiled'), i('cucumber', 80), i('tomato', 60), i('onion', 20), i('curd', 50)],
    steps: ['Use boiled chickpeas (pressure-cook soaked chana for 5 whistles).', 'Mix with chopped cucumber, tomato and onion.', 'Add lemon, black salt, cumin powder and curd; toss and serve.'],
  },
  {
    id: 'chicken_veg_soup', name: 'Light Chicken & Veg Soup', emoji: '🍲', meals: ['dinner'],
    description: 'A light, high-protein dinner. Everything simmers in one pot.',
    diet: 'non_veg', servings: 1, prepMin: 8, cookMin: 20, difficulty: 'Easy', costPerServing: 55,
    ingredients: [i('chicken_breast_raw', 120, 'raw weight, diced'), i('carrot', 50), i('cabbage', 60), i('tomato', 40), i('oil', 3, '½ tsp')],
    steps: ['Heat the oil, add ginger-garlic and chopped veg; sauté 2 minutes.', 'Add chicken pieces, 2 cups water, salt, pepper and turmeric.', 'Simmer 15–18 minutes until chicken is cooked through (no pink).', 'Finish with lemon and coriander.'],
  },
  {
    id: 'lauki_dal_roti', name: 'Lauki Dal with Roti', emoji: '🥣', meals: ['dinner', 'lunch'],
    description: 'Bottle-gourd and toor dal: light on the stomach, high in fibre.',
    diet: 'veg', servings: 1, prepMin: 8, cookMin: 20, difficulty: 'Easy', costPerServing: 20,
    ingredients: [i('dal_toor', 180, '≈ 55 g dry dal'), i('lauki', 100), i('roti', 80, '2 rotis'), i('oil', 3, '½ tsp')],
    steps: ['Pressure-cook toor dal with diced lauki, turmeric and salt.', 'Temper cumin, garlic and chilli in ½ tsp oil and pour over.', 'Serve with 2 rotis.'],
  },
  {
    id: 'fish_curry_rice', name: 'Fish Curry with Rice', emoji: '🐟', meals: ['lunch', 'dinner'],
    description: 'Simple home-style fish curry with a modest portion of rice and cucumber.',
    diet: 'non_veg', servings: 1, prepMin: 10, cookMin: 20, difficulty: 'Medium', costPerServing: 70,
    ingredients: [i('fish_curry', 180), i('rice_white_cooked', 120), i('cucumber', 60)],
    steps: ['Marinate fish with turmeric, salt and lemon.', 'Make an onion-tomato masala with minimal oil; add water.', 'Slide in the fish and simmer 8–10 minutes without stirring hard.', 'Serve with rice and cucumber.'],
  },
  {
    id: 'banana_eggs_snack', name: 'Boiled Eggs & Banana', emoji: '🍌', meals: ['snack', 'breakfast'],
    description: 'Zero-cook snack: protein from eggs, quick energy from a banana.',
    diet: 'egg', servings: 1, prepMin: 2, cookMin: 10, difficulty: 'Easy', costPerServing: 20,
    ingredients: [i('egg_boiled', 100, '2 eggs'), i('banana', 100)],
    steps: ['Boil eggs 9–10 minutes; cool and peel.', 'Eat with salt, pepper and a banana.'],
  },
  {
    id: 'veg_dal_roti_plate', name: 'Sabzi, Moong Dal & Roti Plate', emoji: '🍛', meals: ['lunch', 'dinner'],
    description: 'The classic thali, portioned for a deficit.',
    diet: 'veg', servings: 1, prepMin: 10, cookMin: 25, difficulty: 'Easy', costPerServing: 28,
    ingredients: [i('mixed_veg_sabzi', 150), i('dal_moong_cooked', 150, '≈ 45 g dry dal'), i('roti', 80, '2 rotis')],
    steps: ['Cook moong dal with turmeric until soft; temper lightly.', 'Stir-fry mixed vegetables with ½ tsp oil and spices.', 'Serve with 2 rotis.'],
  },
  {
    id: 'chicken_tikka_roll', name: 'Chicken Tikka Roti Roll', emoji: '🌮', meals: ['lunch', 'dinner'],
    description: 'Leftover tikka (or pan-seared chicken) rolled with crunchy onion and cucumber.',
    diet: 'non_veg', servings: 1, prepMin: 8, cookMin: 12, difficulty: 'Easy', costPerServing: 60,
    ingredients: [i('chicken_tikka', 120), i('roti', 40), i('onion', 30), i('cucumber', 40), i('curd', 30, 'as sauce')],
    steps: ['Marinate chicken in curd, chilli, turmeric and garam masala 15 minutes.', 'Pan-sear until cooked through.', 'Roll in a warm roti with onion, cucumber and curd.'],
  },
];

export interface RecipeNutrition { total: Macros; perServing: Macros }

export function recipeNutrition(r: Recipe, servings = r.servings, scale = 1): RecipeNutrition {
  const parts: Macros[] = r.ingredients.map((ing) => macrosForGrams(FOOD_BY_ID[ing.foodId], ing.grams * scale));
  const perBatch = sumMacros(parts);
  const perServing = roundMacros(scaleMacros(perBatch, 1 / Math.max(servings, 1)));
  return { total: roundMacros(perBatch), perServing };
}

export const recipeTotalMin = (r: Recipe) => r.prepMin + r.cookMin;

export function recipeAllergens(r: Recipe, foods: Record<string, FoodItem> = FOOD_BY_ID): string[] {
  return [...new Set(r.ingredients.flatMap((x) => foods[x.foodId]?.allergens ?? []))];
}

export const RECIPE_BY_ID: Record<string, Recipe> = Object.fromEntries(RECIPES.map((r) => [r.id, r]));

// ---- Categories (derived predicates so they never go stale against the data)
export interface RecipeCategory { id: string; label: string; emoji: string; test: (r: Recipe, n: Macros) => boolean }

const hasFood = (r: Recipe, re: RegExp) => r.ingredients.some((x) => re.test(x.foodId));

export const RECIPE_CATEGORIES: RecipeCategory[] = [
  { id: 'hp_breakfast', label: 'High-protein breakfast', emoji: '🌅', test: (r, n) => r.meals.includes('breakfast') && n.protein >= 20 },
  { id: 'lc_lunch', label: 'Low-calorie lunch', emoji: '🥗', test: (r, n) => r.meals.includes('lunch') && n.calories <= 450 },
  { id: 'indian_dinner', label: 'Healthy Indian dinner', emoji: '🍛', test: (r, n) => r.meals.includes('dinner') && n.calories <= 550 },
  { id: 'hp_veg', label: 'High-protein vegetarian', emoji: '🌿', test: (r, n) => r.diet === 'veg' && n.protein >= 20 },
  { id: 'egg', label: 'Egg-based', emoji: '🥚', test: (r) => hasFood(r, /^egg/) || hasFood(r, /omelette/) },
  { id: 'chicken', label: 'Chicken', emoji: '🍗', test: (r) => hasFood(r, /^chicken/) },
  { id: 'snacks', label: 'Healthy snacks', emoji: '🥜', test: (r) => r.meals.includes('snack') },
  { id: 'budget', label: 'Budget-friendly', emoji: '💸', test: (r) => r.costPerServing <= 30 },
  { id: 'quick', label: '15-minute', emoji: '⚡', test: (r) => recipeTotalMin(r) <= 15 },
  { id: 'fibre', label: 'High-fibre', emoji: '🌾', test: (r, n) => n.fiber >= 8 },
];

/** Cooking oil in a recipe, in grams (0 if none). */
export const recipeOilGrams = (r: Recipe, scale = 1) => Math.round(r.ingredients.filter((x) => x.foodId === 'oil' || x.foodId === 'ghee').reduce((a, x) => a + x.grams, 0) * scale * 10) / 10;
