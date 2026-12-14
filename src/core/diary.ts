import { macrosForGrams, roundMacros, scaleMacros } from './nutrition';
import type { FoodItem, FoodLog, MealType } from './types';
import type { Recipe } from '@/data/recipes';
import { recipeNutrition } from '@/data/recipes';

type NewLog = Omit<FoodLog, 'id' | 'createdAt'>;

export function makeFoodLog(food: FoodItem, grams: number, servingLabel: string, quantity: number, meal: MealType, date: string): NewLog {
  return {
    date, meal, foodId: food.id, recipeId: null, name: food.name, grams: Math.round(grams * 10) / 10, servingLabel, quantity,
    macros: macrosForGrams(food, grams), estimated: food.verification !== 'verified',
  };
}

/** A whole recipe goes in the diary as one entry (macros = per-serving × servings eaten). */
export function makeRecipeLog(recipe: Recipe, servingsEaten: number, meal: MealType, date: string): NewLog {
  const per = recipeNutrition(recipe).perServing;
  const totalG = recipe.ingredients.reduce((s, i) => s + i.grams, 0) / Math.max(recipe.servings, 1);
  return {
    date, meal, foodId: null, recipeId: recipe.id, name: recipe.name, grams: Math.round(totalG * servingsEaten),
    servingLabel: `${servingsEaten} serving${servingsEaten === 1 ? '' : 's'}`, quantity: servingsEaten,
    macros: roundMacros(scaleMacros(per, servingsEaten)), estimated: true,
  };
}

/** Scale an existing entry to a new weight, preserving its macro ratios. */
export function rescaleLog(log: FoodLog, newGrams: number): Pick<FoodLog, 'grams' | 'macros'> {
  const f = log.grams > 0 ? newGrams / log.grams : 1;
  return { grams: Math.round(newGrams * 10) / 10, macros: roundMacros(scaleMacros(log.macros, f)) };
}
