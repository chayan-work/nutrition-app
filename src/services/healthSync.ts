import { useEffect } from 'react';
import { AppState } from 'react-native';
import { useAppStore } from '@/store/useAppStore';
import healthkit from './healthkit';

export type SyncResult = { ok: true; days: number; weights: number } | { ok: false; reason: string };

/** Pull the last `days` of Apple Health data into the app. Safe to call repeatedly (stable ids, no duplicates). */
export async function syncAppleHealth(days = 14): Promise<SyncResult> {
  if (!healthkit.isSupported) return { ok: false, reason: healthkit.unsupportedReason ?? 'Apple Health is not available.' };
  if (!healthkit.isAvailable()) return { ok: false, reason: 'Health data is not available on this device.' };
  try {
    const st = useAppStore.getState().settings.health;
    const [dayData, weights] = await Promise.all([healthkit.readDays(days), st.importWeight ? healthkit.readWeights(60) : Promise.resolve(null)]);
    useAppStore.getState().applyDeviceHealth(dayData, weights);
    return { ok: true, days: dayData.length, weights: weights?.length ?? 0 };
  } catch (e) {
    return { ok: false, reason: e instanceof Error ? e.message : 'Could not read Apple Health.' };
  }
}

/** Mount once near the root: syncs on launch and whenever the app returns to the foreground. */
export function useHealthAutoSync() {
  const enabled = useAppStore((s) => s.settings.health.enabled);
  useEffect(() => {
    if (!enabled || !healthkit.isSupported) return;
    void syncAppleHealth();
    const sub = AppState.addEventListener('change', (s) => { if (s === 'active') void syncAppleHealth(); });
    return () => sub.remove();
  }, [enabled]);
}
