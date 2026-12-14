import { FOODS, FOOD_BY_ID } from '@/data/foods';
import { RECIPES, RECIPE_CATEGORIES, recipeNutrition } from '@/data/recipes';
import { atwaterKcal } from '@/core/nutrition';
import { searchFoods } from '@/core/foodSearch';
import { isRecipeSafeFor, rankRecipes } from '@/core/recommend';
import { dayMacros, generatePlan, slotsForMeals } from '@/core/planner';

describe('food database integrity', () => {
  it('has unique ids and required Indian staples', () => {
    expect(new Set(FOODS.map((f) => f.id)).size).toBe(FOODS.length);
    for (const q of ['roti', 'rice', 'dal', 'rajma', 'chole', 'egg', 'chicken breast', 'chicken curry', 'potato', 'paneer', 'curd', 'dosa', 'idli', 'poha', 'upma', 'khichdi', 'sprouts', 'chickpeas', 'moong dal', 'banana', 'cucumber', 'salad']) {
      expect(searchFoods(FOODS, q).length).toBeGreaterThan(0);
    }
  });
  it('never claims unverified data is verified', () => {
    expect(FOODS.every((f) => f.verification !== 'verified')).toBe(true);
  });
  it('has calories consistent with macros (Atwater, generous tolerance)', () => {
    for (const f of FOODS) {
      const a = atwaterKcal(f.per100g);
      expect(Math.abs(f.per100g.calories - a)).toBeLessThanOrEqual(Math.max(0.22 * a, 14));
    }
  });
  it('has valid servings and symmetric raw/cooked twins', () => {
    for (const f of FOODS) {
      expect(f.servings.length).toBeGreaterThan(0);
      f.servings.forEach((s) => expect(s.grams).toBeGreaterThan(0));
      if (f.twin) {
        const t = FOOD_BY_ID[f.twin.id];
        expect(t).toBeDefined();
        expect(t.twin?.id).toBe(f.id);
        expect(t.state).not.toBe(f.state);
      }
    }
  });
});

describe('food search', () => {
  it('handles aliases', () => {
    expect(searchFoods(FOODS, 'chapati')[0].id).toBe('roti');
    expect(searchFoods(FOODS, 'dahi').some((f) => f.id === 'curd')).toBe(true);
    expect(searchFoods(FOODS, 'anda').some((f) => f.id === 'egg_boiled')).toBe(true);
    expect(searchFoods(FOODS, 'bhindi').some((f) => f.id === 'bhindi_sabzi')).toBe(true);
  });
  it('returns nothing for gibberish/empty', () => {
    expect(searchFoods(FOODS, 'zzzzqq')).toEqual([]);
    expect(searchFoods(FOODS, '   ')).toEqual([]);
  });
});

describe('recipes', () => {
  it('reference only existing foods', () => {
    for (const r of RECIPES) r.ingredients.forEach((i) => expect(FOOD_BY_ID[i.foodId]).toBeDefined());
  });
  it('compute sane nutrition per serving', () => {
    for (const r of RECIPES) {
      const n = recipeNutrition(r).perServing;
      expect(n.calories).toBeGreaterThan(50);
      expect(n.calories).toBeLessThan(1000);
    }
  });
  it('scales nutrition by servings', () => {
    const r = RECIPES[0];
    const one = recipeNutrition(r, 1).perServing.calories;
    expect(recipeNutrition(r, 2).perServing.calories).toBeCloseTo(one / 2, -1);
  });
  it('every category matches at least one recipe', () => {
    for (const c of RECIPE_CATEGORIES) {
      expect(RECIPES.some((r) => c.test(r, recipeNutrition(r).perServing))).toBe(true);
    }
  });
});

describe('recommendations', () => {
  const profile = { diet: 'veg' as const, allergies: [] as string[], dislikes: [] as string[], cooking: 'normal' as const };
  it('respects diet', () => {
    const ranked = rankRecipes(RECIPES, { profile });
    expect(ranked.length).toBeGreaterThan(5);
    expect(ranked.every((r) => r.recipe.diet === 'veg')).toBe(true);
  });
  it('excludes allergens strictly', () => {
    const ranked = rankRecipes(RECIPES, { profile: { ...profile, diet: 'non_veg', allergies: ['egg', 'milk'] } });
    expect(ranked.length).toBeGreaterThan(0);
    for (const r of ranked) expect(isRecipeSafeFor(r.recipe, { ...profile, diet: 'non_veg', allergies: ['egg', 'milk'] })).toBe(true);
    expect(ranked.some((r) => r.recipe.id === 'egg_bhurji_roti')).toBe(false);
  });
  it('respects dislikes', () => {
    const ranked = rankRecipes(RECIPES, { profile: { ...profile, dislikes: ['paneer'] } });
    expect(ranked.some((r) => r.recipe.name.toLowerCase().includes('paneer'))).toBe(false);
  });
  it('finds recipes using available ingredients (eggs + cucumber)', () => {
    const ranked = rankRecipes(RECIPES, { profile: { ...profile, diet: 'egg' }, have: ['egg', 'cucumber'] });
    expect(ranked[0].recipe.id).toBe('egg_cucumber_bowl');
  });
  it('flags recipes that exceed remaining calories', () => {
    const ranked = rankRecipes(RECIPES, { profile, remaining: { calories: 200, protein: 20 } });
    expect(ranked.filter((r) => r.fitsCalories).every((r) => r.nutrition.calories <= 225)).toBe(true);
  });
});

describe('meal planner', () => {
  const profile = { diet: 'egg' as const, allergies: [], dislikes: [], cooking: 'normal' as const, mealsPerDay: 4 };
  const target = { calories: 1350, protein: 105, carbs: 130, fat: 42, fiber: 28 };
  it('creates a safe 7-day plan near the calorie target', () => {
    const plan = generatePlan(profile, target, '2026-11-23', 7);
    expect(Object.keys(plan)).toHaveLength(7);
    for (const items of Object.values(plan)) {
      expect(items.length).toBe(4);
      const m = dayMacros(items);
      expect(m.calories).toBeGreaterThan(target.calories * 0.6);
      expect(m.calories).toBeLessThan(target.calories * 1.35);
    }
  });
  it('picks slots by meals per day', () => {
    expect(slotsForMeals(2)).toEqual(['lunch', 'dinner']);
    expect(slotsForMeals(3)).toEqual(['breakfast', 'lunch', 'dinner']);
  });
});

import { shoppingFromPlan } from '@/core/shopping';
import { newPlanItem } from '@/core/planner';

describe('shopping list from plan', () => {
  it('sums ingredient grams across items and scales by servings', () => {
    const items = [newPlanItem('lunch', 'egg_cucumber_bowl', 1), newPlanItem('snack', 'egg_cucumber_bowl', 2)];
    const list = shoppingFromPlan(items);
    const egg = list.find((l) => l.foodId === 'egg_boiled')!;
    expect(egg.grams).toBe(450); // 150 g × (1 + 2)
    expect(list.every((l) => l.grams % 5 === 0)).toBe(true);
  });
});
