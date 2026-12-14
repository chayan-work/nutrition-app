import { Pedometer } from 'expo-sensors';
import { Platform } from 'react-native';

/**
 * Health data provider abstraction.
 *
 * Implemented today: device pedometer via expo-sensors (iOS: historical step counts through CoreMotion).
 * On Android the platform Pedometer API cannot return historical steps, so steps are manual unless Health Connect is integrated.
 *
 * Apple HealthKit is implemented in services/healthkit(.ios).ts + healthSync.ts (read-only, development build required).
 * NOT implemented: Android Health Connect. Those need a development build and a native
 * module (e.g. react-native-health / react-native-health-connect) plus platform permission declarations. Implement `HealthProvider`
 * for them and register in `providers`. Until then, active-calorie burn is never estimated: it stays `null` ("unknown").
 */
export interface HealthProvider {
  id: 'pedometer' | 'healthkit' | 'health_connect';
  label: string;
  isAvailable(): Promise<boolean>;
  requestPermission(): Promise<boolean>;
  /** Steps for the local calendar day, or null when the platform cannot provide it. */
  getTodaySteps(): Promise<number | null>;
  /** Reliable active energy burned (kcal) or null. Never guess. */
  getTodayActiveCalories(): Promise<number | null>;
}

export const pedometerProvider: HealthProvider = {
  id: 'pedometer',
  label: 'Device pedometer',
  async isAvailable() {
    if (Platform.OS === 'web') return false;
    try { return await Pedometer.isAvailableAsync(); } catch { return false; }
  },
  async requestPermission() {
    try { return (await Pedometer.requestPermissionsAsync()).granted; } catch { return false; }
  },
  async getTodaySteps() {
    if (Platform.OS !== 'ios') return null; // historical counts unsupported on Android
    try {
      const start = new Date(); start.setHours(0, 0, 0, 0);
      return (await Pedometer.getStepCountAsync(start, new Date())).steps;
    } catch { return null; }
  },
  async getTodayActiveCalories() { return null; },
};

export const providers: HealthProvider[] = [pedometerProvider];

export const HEALTH_INTEGRATION_STATUS = [
  { name: 'Device pedometer', status: 'Available on iOS; manual entry on Android' },
  { name: 'Apple Health (HealthKit)', status: 'Implemented (read-only). Needs an iOS development build; not in Expo Go. See Profile → Apple Health' },
  { name: 'Android Health Connect', status: 'Planned. Needs a development build + native module' },
] as const;
