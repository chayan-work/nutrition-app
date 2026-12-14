import { toDateKey } from '@/core/dates';
import { combineDays, dailyFromStats } from '@/core/healthMerge';
import type { HealthKitApi } from './healthkit.types';

type HK = typeof import('@kingstinct/react-native-healthkit');

/**
 * The native HealthKit module only exists in a development build (Expo Go does not include it), so it is required lazily
 * inside try/catch. In Expo Go the app keeps working and the Health screen explains how to enable it.
 */
let HK: HK | null = null;
try {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  HK = require('@kingstinct/react-native-healthkit') as HK;
  if (typeof HK.isHealthDataAvailable !== 'function') HK = null;
} catch {
  HK = null;
}

const READ = [
  'HKQuantityTypeIdentifierStepCount',
  'HKQuantityTypeIdentifierActiveEnergyBurned',
  'HKQuantityTypeIdentifierDistanceWalkingRunning',
  'HKQuantityTypeIdentifierAppleExerciseTime',
  'HKQuantityTypeIdentifierBodyMass',
  'HKQuantityTypeIdentifierRestingHeartRate',
] as const;

const startOfDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate(), 0, 0, 0, 0);

async function daily(id: (typeof READ)[number], unit: string, days: number) {
  if (!HK) return [];
  const anchor = startOfDay(new Date(Date.now() - (days - 1) * 86_400_000));
  const stats = await HK.queryStatisticsCollectionForQuantity(id, ['cumulativeSum'], anchor, { day: 1 }, {
    filter: { date: { startDate: anchor, endDate: new Date() } }, unit,
  } as never);
  return dailyFromStats(stats);
}

const healthkit: HealthKitApi = {
  isSupported: HK != null,
  unsupportedReason: HK != null ? null : 'Apple Health needs a development build; it is not included in Expo Go.',
  isAvailable: () => { try { return !!HK && HK.isHealthDataAvailable(); } catch { return false; } },
  async requestAccess() {
    if (!HK) return false;
    try { return await HK.requestAuthorization({ toRead: READ as never }); } catch { return false; }
  },
  async readDays(days) {
    if (!HK) return [];
    const [steps, kcal, dist, ex] = await Promise.all([
      daily('HKQuantityTypeIdentifierStepCount', 'count', days),
      daily('HKQuantityTypeIdentifierActiveEnergyBurned', 'kcal', days),
      daily('HKQuantityTypeIdentifierDistanceWalkingRunning', 'km', days),
      daily('HKQuantityTypeIdentifierAppleExerciseTime', 'min', days),
    ]);
    return combineDays(steps, kcal, dist, ex);
  },
  async readWeights(days) {
    if (!HK) return [];
    const from = new Date(Date.now() - days * 86_400_000);
    const samples = await HK.queryQuantitySamples('HKQuantityTypeIdentifierBodyMass', {
      limit: 0, ascending: true, unit: 'kg', filter: { date: { startDate: from, endDate: new Date() } },
    } as never);
    // one reading per day: the last one
    const byDay = new Map<string, number>();
    for (const s of samples) byDay.set(toDateKey(new Date(s.startDate)), s.quantity);
    return [...byDay].map(([date, kg]) => ({ date, kg }));
  },
  async readSnapshot() {
    const none = { steps: null, activeKcal: null, distanceKm: null, exerciseMin: null, restingHr: null };
    if (!HK) return none;
    try {
      const d = (await healthkit.readDays(1)).find((x) => x.date === toDateKey());
      let restingHr: number | null = null;
      try {
        const hr = await HK.getMostRecentQuantitySample('HKQuantityTypeIdentifierRestingHeartRate', 'count/min' as never);
        restingHr = hr ? Math.round(hr.quantity) : null;
      } catch { /* no data or no permission */ }
      return { steps: d?.steps ?? null, activeKcal: d?.kcal ?? null, distanceKm: d?.distanceKm ?? null, exerciseMin: d?.exerciseMin ?? null, restingHr };
    } catch { return none; }
  },
};
export default healthkit;
