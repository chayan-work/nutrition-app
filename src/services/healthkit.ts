import type { HealthKitApi } from './healthkit.types';

/** Web / Android: Apple Health does not exist. (Android Health Connect is not implemented.) */
const reason = 'Apple Health is available on iPhone only.';
const healthkit: HealthKitApi = {
  isSupported: false,
  unsupportedReason: reason,
  isAvailable: () => false,
  requestAccess: async () => false,
  readDays: async () => [],
  readWeights: async () => [],
  readSnapshot: async () => ({ steps: null, activeKcal: null, distanceKm: null, exerciseMin: null, restingHr: null }),
};
export default healthkit;
