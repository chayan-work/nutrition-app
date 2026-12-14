import { addDays } from './dates';
import { stepsByDate } from './healthMerge';
import type { ActivityLog } from './types';
import { round } from './units';

/** Programme step-goal ranges by week (from the plan). Weeks 9–13 are "if comfortable"; later weeks hold at the top range. */
export function stepRangeForWeek(week: number): { min: number; max: number; goal: number } {
  const r = week <= 2 ? [3000, 4000] : week <= 4 ? [5000, 6000] : week <= 8 ? [6000, 8000] : [8000, 10000];
  return { min: r[0], max: r[1], goal: Math.round((r[0] + r[1]) / 2 / 500) * 500 };
}

/**
 * Walking energy via the ACSM walking equation: VO2 = 0.1·v + 1.8·v·grade + 3.5 (v in m/min).
 * kcal/min = METs × 3.5 × kg / 200. It is an estimate (±20–30 %), never exact, and ignores individual efficiency.
 */
export function walkingKcal(speedKmh: number, minutes: number, weightKg: number, inclinePct = 0): number {
  if (speedKmh <= 0 || minutes <= 0) return 0;
  const v = (speedKmh * 1000) / 60;
  const vo2 = 0.1 * v + 1.8 * v * (inclinePct / 100) + 3.5;
  const mets = vo2 / 3.5;
  return Math.round(mets * 3.5 * weightKg * minutes / 200);
}

export const distanceKm = (speedKmh: number, minutes: number) => round((speedKmh * minutes) / 60, 2);

/** Rough step count from distance using stride ≈ 0.415 × height. An estimate to help manual entry, not a measurement. */
export function estimateSteps(distKm: number, heightCm: number): number {
  const stride = 0.415 * (heightCm / 100);
  return Math.round((distKm * 1000) / stride);
}

/** A day counts toward the walking streak with ≥10 min of walking or ≥3,000 steps logged. */
export function walkingDays(logs: ActivityLog[]): Set<string> {
  const minutes = new Map<string, number>();
  for (const l of logs) if (l.type === 'walking') minutes.set(l.date, (minutes.get(l.date) ?? 0) + l.minutes);
  const steps = stepsByDate(logs);
  const days = new Set<string>();
  for (const [d, m] of minutes) if (m >= 10) days.add(d);
  for (const [d, n] of steps) if (n >= 3000) days.add(d);
  return days;
}

export function walkingStreak(logs: ActivityLog[], today: string): { current: number; best: number } {
  const days = walkingDays(logs);
  let cursor = days.has(today) ? today : addDays(today, -1);
  let current = 0;
  while (days.has(cursor)) { current++; cursor = addDays(cursor, -1); }
  let best = 0, run = 0, prev: string | null = null;
  for (const d of [...days].sort()) { run = prev && addDays(prev, 1) === d ? run + 1 : 1; best = Math.max(best, run); prev = d; }
  return { current, best };
}
