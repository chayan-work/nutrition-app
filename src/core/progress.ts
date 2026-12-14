import { sumMacros } from './nutrition';
import type { FoodLog } from './types';

export interface DaySummary { date: string; calories: number; protein: number; logged: boolean }

export function summarizeDays(logs: FoodLog[], dates: string[]): DaySummary[] {
  const byDate = new Map<string, FoodLog[]>();
  for (const l of logs) byDate.set(l.date, [...(byDate.get(l.date) ?? []), l]);
  return dates.map((date) => {
    const m = sumMacros((byDate.get(date) ?? []).map((l) => l.macros));
    return { date, calories: m.calories, protein: m.protein, logged: m.calories > 0 };
  });
}

export interface Adherence { pct: number | null; daysOnTarget: number; daysLogged: number }

/** Days with nothing logged are excluded (not counted as failures); a missed log is not a missed target. */
export function calorieAdherence(days: DaySummary[], target: number, lowFrac = 0.8, highFrac = 1.05): Adherence {
  const logged = days.filter((d) => d.logged);
  const on = logged.filter((d) => d.calories >= target * lowFrac && d.calories <= target * highFrac).length;
  return { pct: logged.length ? Math.round((on / logged.length) * 100) : null, daysOnTarget: on, daysLogged: logged.length };
}

export function proteinAdherence(days: DaySummary[], target: number, minFrac = 0.9): Adherence {
  const logged = days.filter((d) => d.logged);
  const on = logged.filter((d) => d.protein >= target * minFrac).length;
  return { pct: logged.length ? Math.round((on / logged.length) * 100) : null, daysOnTarget: on, daysLogged: logged.length };
}

export function average(nums: number[]): number | null {
  return nums.length ? nums.reduce((a, b) => a + b, 0) / nums.length : null;
}
