import { addDays, daysBetween, weekStart } from './dates';
import type { WeightLog } from './types';
import { round } from './units';

export interface WeeklyAverage { weekStart: string; avgKg: number; count: number }

/** Average weight per Monday-based calendar week. Daily noise (water, salt, digestion) is smoothed out. */
export function weeklyAverages(logs: WeightLog[]): WeeklyAverage[] {
  const buckets = new Map<string, number[]>();
  for (const l of logs) {
    const k = weekStart(l.date);
    buckets.set(k, [...(buckets.get(k) ?? []), l.kg]);
  }
  return [...buckets.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([k, v]) => ({ weekStart: k, avgKg: v.reduce((s, x) => s + x, 0) / v.length, count: v.length }));
}

/** Trailing moving average (window in days) evaluated at each logged date. */
export function movingAverage(logs: WeightLog[], windowDays = 7): { date: string; kg: number }[] {
  const sorted = [...logs].sort((a, b) => a.date.localeCompare(b.date));
  return sorted.map((l) => {
    const inWindow = sorted.filter((x) => {
      const d = daysBetween(x.date, l.date);
      return d >= 0 && d < windowDays;
    });
    return { date: l.date, kg: inWindow.reduce((s, x) => s + x.kg, 0) / inWindow.length };
  });
}

export interface Forecast {
  status: 'ok' | 'insufficient_data' | 'not_trending' | 'reached';
  /** kg per week; negative = losing */
  weeklyRateKg?: number;
  etaDate?: string;
  weeksRemaining?: number;
  note: string;
}

/**
 * Least-squares fit through weekly averages (x = days since first week). Requires >= 2 weeks of data and
 * >= 4 weigh-ins. Returns a projection, never a promise: the UI should present it as an estimate.
 */
export function forecastGoal(logs: WeightLog[], targetKg: number, today: string): Forecast {
  const weeks = weeklyAverages(logs);
  if (logs.length < 4 || weeks.length < 2) {
    return { status: 'insufficient_data', note: 'Log your weight for at least two weeks (4+ weigh-ins) to see a forecast.' };
  }
  const x0 = weeks[0].weekStart;
  const pts = weeks.map((w) => ({ x: daysBetween(x0, w.weekStart) + 3, y: w.avgKg }));
  const n = pts.length;
  const mx = pts.reduce((s, p) => s + p.x, 0) / n;
  const my = pts.reduce((s, p) => s + p.y, 0) / n;
  const sxx = pts.reduce((s, p) => s + (p.x - mx) ** 2, 0);
  if (sxx === 0) return { status: 'insufficient_data', note: 'Not enough spread in your data yet.' };
  const slope = pts.reduce((s, p) => s + (p.x - mx) * (p.y - my), 0) / sxx; // kg/day
  const latest = weeks[weeks.length - 1].avgKg;
  const weeklyRateKg = round(slope * 7, 2);

  if ((targetKg <= latest && latest <= targetKg + 0.2) || (targetKg >= latest && latest >= targetKg - 0.2)) {
    return { status: 'reached', weeklyRateKg, note: 'Your weekly average is at your target weight.' };
  }
  const needed = targetKg - latest;
  if (slope === 0 || Math.sign(slope) !== Math.sign(needed)) {
    return { status: 'not_trending', weeklyRateKg, note: 'Your weekly average is not moving toward your target yet. Give it another week or two before changing anything.' };
  }
  const daysLeft = Math.ceil(needed / slope);
  const capped = Math.min(daysLeft, 365 * 3);
  return {
    status: 'ok',
    weeklyRateKg,
    weeksRemaining: round(capped / 7, 1),
    etaDate: addDays(today, capped),
    note: 'Estimate based on your weekly average trend. Real progress is not linear, so treat the date as a rough guide.',
  };
}

export type RateAssessment = 'too_fast' | 'good' | 'slow' | 'flat';
export function assessLossRate(weeklyRateKg: number, weightKg: number): RateAssessment {
  const pct = (Math.abs(weeklyRateKg) / weightKg) * 100;
  if (pct > 1) return 'too_fast';
  if (pct >= 0.25) return 'good';
  if (pct >= 0.05) return 'slow';
  return 'flat';
}
