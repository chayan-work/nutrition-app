import { FOOD_BY_ID } from '@/data/foods';
import { recipeAllergens, recipeNutrition, recipeTotalMin, type Recipe } from '@/data/recipes';
import type { DietPref, FoodItem, Macros, MealType, Profile } from './types';

const DIET_ALLOWS: Record<DietPref, string[]> = {
  veg: ['veg'],
  egg: ['veg', 'egg'],
  non_veg: ['veg', 'egg', 'non_veg'],
};

export const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9\s]/g, ' ').replace(/\s+/g, ' ').trim();

export function dietAllows(pref: DietPref, recipeDiet: string): boolean {
  return DIET_ALLOWS[pref].includes(recipeDiet);
}

/** Safety filter: diet, allergens (hard), dislikes. Allergens are always hard exclusions. */
export function isRecipeSafeFor(
  r: Recipe,
  p: Pick<Profile, 'diet' | 'allergies' | 'dislikes'>,
  foods: Record<string, FoodItem> = FOOD_BY_ID,
): boolean {
  if (!dietAllows(p.diet, r.diet)) return false;
  const allergens = recipeAllergens(r, foods).map(norm);
  if (p.allergies.some((a) => allergens.includes(norm(a)))) return false;
  const text = norm(`${r.name} ${r.ingredients.map((x) => foods[x.foodId]?.name ?? '').join(' ')}`);
  return !p.dislikes.map(norm).filter(Boolean).some((d) => text.includes(d));
}

export interface RecipeQuery {
  profile: Pick<Profile, 'diet' | 'allergies' | 'dislikes' | 'cooking'>;
  remaining?: Pick<Macros, 'calories' | 'protein'>;
  meal?: MealType;
  maxMinutes?: number;
  maxCost?: number;
  /** free-text ingredients the user has at home */
  have?: string[];
}

export interface RankedRecipe {
  recipe: Recipe;
  nutrition: Macros;
  fitsCalories: boolean;
  matchedIngredients: string[];
  score: number;
  reasons: string[];
}

export function rankRecipes(recipes: Recipe[], q: RecipeQuery, foods: Record<string, FoodItem> = FOOD_BY_ID): RankedRecipe[] {
  const haveTokens = (q.have ?? []).map(norm).filter(Boolean);
  const out: RankedRecipe[] = [];
  for (const recipe of recipes) {
    if (!isRecipeSafeFor(recipe, q.profile, foods)) continue;
    if (q.meal && !recipe.meals.includes(q.meal)) continue;
    if (q.maxMinutes && recipeTotalMin(recipe) > q.maxMinutes) continue;
    if (q.maxCost && recipe.costPerServing > q.maxCost) continue;

    const n = recipeNutrition(recipe).perServing;
    const names = recipe.ingredients.map((x) => norm(foods[x.foodId]?.name ?? ''));
    const matched = haveTokens.filter((t) => names.some((nm) => nm.includes(t) || (t.endsWith('s') && nm.includes(t.slice(0, -1)))));
    if (haveTokens.length && matched.length === 0) continue;

    let score = 0;
    const reasons: string[] = [];
    const fits = q.remaining ? n.calories <= q.remaining.calories + 25 : true;
    if (q.remaining) {
      if (!fits) score -= 50;
      else {
        const closeness = 1 - Math.min(1, Math.abs(n.calories - q.remaining.calories * 0.85) / Math.max(q.remaining.calories, 1));
        score += closeness * 20;
        if (q.remaining.protein > 0) {
          const pf = Math.min(1, n.protein / Math.max(q.remaining.protein, 1));
          score += pf * 25;
          if (n.protein >= 20) reasons.push(`${Math.round(n.protein)} g protein`);
        }
      }
    }
    // protein density per 100 kcal (a good proxy for satiety on a deficit)
    score += Math.min(10, (n.protein / Math.max(n.calories, 1)) * 100) * 1.5;
    score += matched.length * 15;
    if (matched.length) reasons.push(`uses ${matched.join(', ')}`);
    if (q.profile.cooking === 'minimal' && recipeTotalMin(recipe) <= 15) { score += 8; reasons.push('quick'); }
    if (recipe.costPerServing <= 30) score += 3;
    out.push({ recipe, nutrition: n, fitsCalories: fits, matchedIngredients: matched, score, reasons });
  }
  return out.sort((a, b) => b.score - a.score);
}
