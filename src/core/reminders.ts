import { toDateKey } from './dates';
import { slotsForMeals } from './planner';
import type { MealType } from './types';

export interface ReminderConfig {
  water: boolean;
  waterEveryHours: number;
  meals: boolean;
  mealTimes: Record<MealType, string>;
  weighIn: boolean;
  weighInTime: string;
}

export interface ReminderState {
  mealsPerDay: number;
  /** meals that already have food logged, per date */
  mealsLogged: Record<string, MealType[]>;
  waterMlByDate: Record<string, number>;
  waterGoalMl: number;
  weighedDates: string[];
}

export interface PlannedReminder {
  at: Date;
  title: string;
  body: string;
  data: { route: string; meal?: MealType; kind: 'meal' | 'water' | 'weighin' };
}

const MEAL_LABEL: Record<MealType, string> = { breakfast: 'breakfast', lunch: 'lunch', snack: 'snack', dinner: 'dinner' };
const MEAL_BODY: Record<MealType, string> = {
  breakfast: 'Log it now to keep today’s calories and protein on track.',
  lunch: 'A quick log keeps your calorie budget accurate.',
  snack: 'Logging snacks keeps the day honest.',
  dinner: 'Log dinner to close out your day.',
};

export function parseHHMM(v: string): { hour: number; minute: number } | null {
  const m = /^([01]?\d|2[0-3]):([0-5]\d)$/.exec(v.trim());
  return m ? { hour: Number(m[1]), minute: Number(m[2]) } : null;
}

const at = (day: Date, hour: number, minute = 0) => new Date(day.getFullYear(), day.getMonth(), day.getDate(), hour, minute, 0, 0);

/** iOS keeps at most 64 pending local notifications, so the rolling window is sized to stay under ~60. */
export const MAX_PENDING = 60;

export function remindersPerDay(cfg: ReminderConfig, mealsPerDay: number): number {
  let n = 0;
  if (cfg.meals) n += slotsForMeals(mealsPerDay).length;
  if (cfg.water) n += waterHours(cfg.waterEveryHours).length;
  if (cfg.weighIn) n += 1;
  return n;
}

export function waterHours(everyHours: number): number[] {
  const step = Math.max(1, Math.round(everyHours));
  const out: number[] = [];
  for (let h = 8; h <= 21; h += step) out.push(h);
  return out;
}

export function horizonDays(cfg: ReminderConfig, mealsPerDay: number): number {
  const per = remindersPerDay(cfg, mealsPerDay);
  return per === 0 ? 0 : Math.max(1, Math.min(7, Math.floor(MAX_PENDING / per)));
}

/**
 * Builds the upcoming reminders for a rolling window. Reminders that would be pointless are left out:
 * a meal already logged today, water once today's goal is reached, a weigh-in already done, and anything in the past.
 * Only the slots for the user's meals-per-day are used. Rescheduling on every relevant change keeps this fresh.
 */
export function planReminders(now: Date, cfg: ReminderConfig, st: ReminderState): PlannedReminder[] {
  const days = horizonDays(cfg, st.mealsPerDay);
  const out: PlannedReminder[] = [];
  const slots = slotsForMeals(st.mealsPerDay);
  for (let i = 0; i < days; i++) {
    const day = new Date(now.getFullYear(), now.getMonth(), now.getDate() + i, 12);
    const key = toDateKey(day);

    if (cfg.meals) {
      for (const meal of slots) {
        const t = parseHHMM(cfg.mealTimes[meal]);
        if (!t) continue;
        if (i === 0 && st.mealsLogged[key]?.includes(meal)) continue;
        out.push({ at: at(day, t.hour, t.minute), title: `🍽️ Time to log ${MEAL_LABEL[meal]}`, body: MEAL_BODY[meal], data: { route: '/food/search', meal, kind: 'meal' } });
      }
    }
    if (cfg.water && !(i === 0 && (st.waterMlByDate[key] ?? 0) >= st.waterGoalMl)) {
      for (const h of waterHours(cfg.waterEveryHours)) {
        out.push({ at: at(day, h), title: '💧 Time for water', body: 'Have a glass of water and log it.', data: { route: '/water', kind: 'water' } });
      }
    }
    if (cfg.weighIn && !(i === 0 && st.weighedDates.includes(key))) {
      const t = parseHHMM(cfg.weighInTime);
      if (t) out.push({ at: at(day, t.hour, t.minute), title: '⚖️ Morning weigh-in', body: 'Same time, same conditions. Weekly averages matter more than any single day.', data: { route: '/(tabs)/progress', kind: 'weighin' } });
    }
  }
  return out.filter((r) => r.at.getTime() > now.getTime() + 30_000).sort((a, b) => a.at.getTime() - b.at.getTime()).slice(0, MAX_PENDING);
}
