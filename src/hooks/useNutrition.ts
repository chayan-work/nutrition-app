import { useEffect, useMemo, useState } from 'react';
import { AppState } from 'react-native';
import { toDateKey } from '@/core/dates';
import { computeBudget, sumMacros } from '@/core/nutrition';
import { computeStreak } from '@/core/streak';
import { deviceKcalByDate, stepsByDate } from '@/core/healthMerge';
import type { FoodItem, FoodLog, MealType } from '@/core/types';
import { FOODS } from '@/data/foods';
import { useAppStore } from '@/store/useAppStore';

/** Today's date key; refreshes when the app resumes or midnight passes. */
export function useTodayKey(): string {
  const [key, setKey] = useState(toDateKey());
  useEffect(() => {
    const refresh = () => setKey((k) => { const n = toDateKey(); return n === k ? k : n; });
    const sub = AppState.addEventListener('change', (s) => s === 'active' && refresh());
    const t = setInterval(refresh, 60_000);
    return () => { sub.remove(); clearInterval(t); };
  }, []);
  return key;
}

export function useAllFoods() {
  const custom = useAppStore((s) => s.customFoods);
  return useMemo(() => {
    const all = [...custom, ...FOODS];
    const byId = Object.fromEntries(all.map((f) => [f.id, f])) as Record<string, FoodItem>;
    return { foods: all, byId };
  }, [custom]);
}

const MEALS: MealType[] = ['breakfast', 'lunch', 'snack', 'dinner'];

export function useDay(date: string) {
  const logs = useAppStore((s) => s.foodLogs);
  const targets = useAppStore((s) => s.targets);
  const waterLogs = useAppStore((s) => s.waterLogs);
  const activity = useAppStore((s) => s.activityLogs);

  return useMemo(() => {
    const dayLogs = logs.filter((l) => l.date === date);
    const byMeal = Object.fromEntries(MEALS.map((m) => [m, dayLogs.filter((l) => l.meal === m)])) as Record<MealType, FoodLog[]>;
    const mealTotals = Object.fromEntries(MEALS.map((m) => [m, sumMacros(byMeal[m].map((l) => l.macros))])) as Record<MealType, ReturnType<typeof sumMacros>>;
    const consumed = sumMacros(dayLogs.map((l) => l.macros));
    const waterMl = waterLogs.filter((w) => w.date === date).reduce((s, w) => s + w.ml, 0);
    const acts = activity.filter((a) => a.date === date);
    const steps = stepsByDate(acts).get(date) ?? 0;
    const deviceKcal = deviceKcalByDate(acts).get(date);
    const minutes = acts.reduce((s, a) => s + a.minutes, 0);
    const known = acts.filter((a) => a.caloriesBurned != null);
    return {
      dayLogs, byMeal, mealTotals, consumed, waterMl, steps, minutes,
      // Only report exercise calories when every logged activity carries a reliable value.
      // Apple Health active energy is measured, so it wins; otherwise only when every logged activity carries a value.
      exerciseKcal: deviceKcal ?? (acts.length > 0 && known.length === acts.length ? known.reduce((s, a) => s + (a.caloriesBurned ?? 0), 0) : null),
      exerciseSource: (deviceKcal != null ? 'device' : known.length ? 'logged' : null) as 'device' | 'logged' | null,
      budget: targets ? computeBudget(consumed, targets) : null,
    };
  }, [logs, targets, waterLogs, activity, date]);
}

export function useStreak(today: string) {
  const logs = useAppStore((s) => s.foodLogs);
  return useMemo(() => computeStreak(logs.map((l) => l.date), today), [logs, today]);
}

/** Recently/frequently logged foods for quick re-adding. */
export function useRecentFoodIds(limit = 12): string[] {
  const logs = useAppStore((s) => s.foodLogs);
  return useMemo(() => {
    const seen: string[] = [];
    for (let i = logs.length - 1; i >= 0 && seen.length < limit; i--) {
      const id = logs[i].foodId;
      if (id && !seen.includes(id)) seen.push(id);
    }
    return seen;
  }, [logs, limit]);
}
