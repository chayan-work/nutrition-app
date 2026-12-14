import { RECIPE_BY_ID } from '@/data/recipes';
import { FOOD_BY_ID } from '@/data/foods';
import type { FoodItem } from './types';
import type { PlanItem } from './planner';

export interface ShoppingEntry { name: string; grams: number; foodId: string }

/** Total grams per ingredient across plan items (servings-adjusted). Rounded up to the nearest 5 g. */
export function shoppingFromPlan(items: PlanItem[], foods: Record<string, FoodItem> = FOOD_BY_ID): ShoppingEntry[] {
  const totals = new Map<string, number>();
  for (const it of items) {
    const r = RECIPE_BY_ID[it.recipeId];
    if (!r) continue;
    const factor = it.servings / Math.max(r.servings, 1);
    for (const ing of r.ingredients) totals.set(ing.foodId, (totals.get(ing.foodId) ?? 0) + ing.grams * factor);
  }
  return [...totals.entries()]
    .map(([foodId, g]) => ({ foodId, name: foods[foodId]?.name.split(' (')[0] ?? foodId, grams: Math.ceil(g / 5) * 5 }))
    .sort((a, b) => a.name.localeCompare(b.name));
}
