import type { FoodItem } from './types';
import { norm } from './recommend';

/** True when a food's name contains any of the user's excluded terms (e.g. "paneer", "oats", "protein powder"). */
export function isExcludedFood(food: Pick<FoodItem, 'name'>, excluded: string[]): boolean {
  const name = norm(food.name);
  return excluded.map(norm).filter(Boolean).some((e) => name.includes(e));
}

export const MY_EXCLUSIONS = ['paneer', 'tofu', 'oats', 'sattu', 'protein powder', 'puffed rice', 'murmura'];
