import { toDateKey } from './dates';
import type { ActivityLog, WeightLog } from './types';
import { round } from './units';

export interface DailyValue { date: string; value: number }
export interface DeviceDay { date: string; steps: number; kcal: number | null; distanceKm: number | null; exerciseMin: number | null }

/** Maps HealthKit statistics-collection buckets (one per local day) to { date, value }. Empty/zero buckets are dropped. */
export function dailyFromStats(stats: readonly { startDate?: Date; sumQuantity?: { quantity: number } }[]): DailyValue[] {
  return stats
    .filter((s) => s.startDate && s.sumQuantity && Number.isFinite(s.sumQuantity.quantity) && s.sumQuantity.quantity > 0)
    .map((s) => ({ date: toDateKey(s.startDate as Date), value: s.sumQuantity!.quantity }));
}

/** Combine per-metric daily series into one row per day. */
export function combineDays(steps: DailyValue[], kcal: DailyValue[], dist: DailyValue[], exercise: DailyValue[]): DeviceDay[] {
  const by = (xs: DailyValue[]) => new Map(xs.map((x) => [x.date, x.value]));
  const k = by(kcal), d = by(dist), e = by(exercise);
  return steps.map((s) => ({
    date: s.date, steps: Math.round(s.value),
    kcal: k.has(s.date) ? Math.round(k.get(s.date)!) : null,
    distanceKm: d.has(s.date) ? round(d.get(s.date)!, 2) : null,
    exerciseMin: e.has(s.date) ? Math.round(e.get(s.date)!) : null,
  }));
}

export const deviceLogId = (date: string) => `hk-${date}`;

/**
 * Replace device-sourced activity rows for the synced dates (stable ids, so re-syncing never duplicates).
 * Manual entries are never touched. Active energy from the device is a measurement, so it is not flagged as an estimate.
 */
export function mergeDeviceActivity(existing: ActivityLog[], days: DeviceDay[]): ActivityLog[] {
  const dates = new Set(days.map((d) => d.date));
  const kept = existing.filter((a) => !(a.source === 'device' && dates.has(a.date)));
  const added: ActivityLog[] = days.map((d) => ({
    id: deviceLogId(d.date), date: d.date, type: 'steps', minutes: d.exerciseMin ?? 0, steps: d.steps, caloriesBurned: d.kcal,
    caloriesEstimated: false, distanceKm: d.distanceKm ?? undefined, source: 'device',
  }));
  return [...kept, ...added];
}

/** Adds device weigh-ins only for days that have no weight yet, so manual entries always win. */
export function mergeWeights(existing: WeightLog[], incoming: { date: string; kg: number }[], newId: () => string): WeightLog[] {
  const have = new Set(existing.map((w) => w.date));
  const add = incoming.filter((w) => !have.has(w.date) && w.kg >= 20 && w.kg <= 400).map((w) => ({ id: newId(), date: w.date, kg: round(w.kg, 2) }));
  return [...existing, ...add].sort((a, b) => a.date.localeCompare(b.date));
}

/**
 * Steps per day without double counting: if the phone/watch reported steps for a day, that total is used;
 * otherwise manual entries are summed. (Walkpad steps entered by hand are usually already inside the device total.)
 */
export function stepsByDate(logs: ActivityLog[]): Map<string, number> {
  const device = new Map<string, number>();
  const manual = new Map<string, number>();
  for (const l of logs) {
    const m = l.source === 'device' ? device : manual;
    m.set(l.date, (m.get(l.date) ?? 0) + l.steps);
  }
  const out = new Map(manual);
  for (const [d, v] of device) out.set(d, v);
  return out;
}

/** Device-measured active kcal for a day, or null. Preferred over app estimates because it is measured. */
export function deviceKcalByDate(logs: ActivityLog[]): Map<string, number> {
  const m = new Map<string, number>();
  for (const l of logs) if (l.source === 'device' && l.caloriesBurned != null) m.set(l.date, (m.get(l.date) ?? 0) + l.caloriesBurned);
  return m;
}
