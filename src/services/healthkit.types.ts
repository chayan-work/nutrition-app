export interface HealthSnapshot {
  steps: number | null;
  activeKcal: number | null;
  distanceKm: number | null;
  exerciseMin: number | null;
  restingHr: number | null;
}

export interface HealthKitApi {
  /** Native module is present in this build (false in Expo Go, on Android and on web). */
  isSupported: boolean;
  /** Why it is unsupported, for the UI. */
  unsupportedReason: string | null;
  /** HealthKit reports data available on this device. */
  isAvailable(): boolean;
  /** Shows the Apple Health permission sheet. Resolves true once the sheet was handled (not that every type was allowed). */
  requestAccess(): Promise<boolean>;
  readDays(days: number): Promise<import('@/core/healthMerge').DeviceDay[]>;
  readWeights(days: number): Promise<{ date: string; kg: number }[]>;
  readSnapshot(): Promise<HealthSnapshot>;
}
