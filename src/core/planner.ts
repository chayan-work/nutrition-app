import { addDays } from './dates';
import { rankRecipes } from './recommend';
import { RECIPES, recipeNutrition, type Recipe } from '@/data/recipes';
import { sumMacros, scaleMacros } from './nutrition';
import type { Macros, MealType, Profile } from './types';

export interface PlanItem { id: string; meal: MealType; recipeId: string; servings: number }
export type PlanDays = Record<string, PlanItem[]>;
export interface MealPlan { id: string; name: string; start: string; days: PlanDays; favorite?: boolean }

/** Breakfast and lunch are the larger meals; dinner is lighter. */
const SLOT_SHARE: Record<MealType, number> = { breakfast: 0.28, lunch: 0.35, snack: 0.12, dinner: 0.25 };

export function slotsForMeals(mealsPerDay: number): MealType[] {
  if (mealsPerDay <= 2) return ['lunch', 'dinner'];
  if (mealsPerDay === 3) return ['breakfast', 'lunch', 'dinner'];
  return ['breakfast', 'lunch', 'snack', 'dinner'];
}

const MULTIPLIERS = [0.5, 0.75, 1, 1.25, 1.5, 1.75, 2];

export function itemMacros(item: PlanItem, recipes: Recipe[] = RECIPES): Macros {
  const r = recipes.find((x) => x.id === item.recipeId);
  if (!r) return { calories: 0, protein: 0, carbs: 0, fat: 0, fiber: 0 };
  return scaleMacros(recipeNutrition(r).perServing, item.servings);
}

export const dayMacros = (items: PlanItem[], recipes: Recipe[] = RECIPES): Macros =>
  sumMacros(items.map((i) => itemMacros(i, recipes)));

let counter = 0;
const uid = () => `pi_${Date.now().toString(36)}_${counter++}`;

/** Pick the serving multiplier whose calories land closest to the slot budget. */
export function bestServings(recipe: Recipe, slotKcal: number): number {
  const per = recipeNutrition(recipe).perServing.calories || 1;
  return MULTIPLIERS.reduce((best, m) => (Math.abs(per * m - slotKcal) < Math.abs(per * best - slotKcal) ? m : best), 1);
}

/**
 * Deterministic planner: for each slot, take the best-ranked safe recipe not used in the last 2 days,
 * then scale servings to the slot's calorie budget. Totals are validated by the caller/UI against targets.
 */
export function generatePlan(
  profile: Pick<Profile, 'diet' | 'allergies' | 'dislikes' | 'cooking' | 'mealsPerDay'>,
  target: Macros,
  start: string,
  days = 7,
  recipes: Recipe[] = RECIPES,
): PlanDays {
  const slots = slotsForMeals(profile.mealsPerDay);
  const shareTotal = slots.reduce((s, m) => s + SLOT_SHARE[m], 0);
  const out: PlanDays = {};
  const recent: Record<MealType, string[]> = { breakfast: [], lunch: [], snack: [], dinner: [] };

  for (let d = 0; d < days; d++) {
    const date = addDays(start, d);
    out[date] = [];
    for (const meal of slots) {
      const slotKcal = (target.calories * SLOT_SHARE[meal]) / shareTotal;
      const slotProtein = (target.protein * SLOT_SHARE[meal]) / shareTotal;
      const ranked = rankRecipes(recipes, { profile, meal, remaining: { calories: slotKcal * 1.1, protein: slotProtein } });
      const fresh = ranked.filter((r) => !recent[meal].includes(r.recipe.id));
      const pick = (fresh[0] ?? ranked[0])?.recipe;
      if (!pick) continue;
      recent[meal] = [...recent[meal].slice(-1), pick.id];
      out[date].push({ id: uid(), meal, recipeId: pick.id, servings: bestServings(pick, slotKcal) });
    }
  }
  return out;
}

export const slotShare = (meal: MealType) => SLOT_SHARE[meal];

export function newPlanItem(meal: MealType, recipeId: string, servings = 1): PlanItem {
  return { id: uid(), meal, recipeId, servings };
}
