import * as Notifications from 'expo-notifications';
import { router } from 'expo-router';
import { useEffect } from 'react';
import { AppState, Platform } from 'react-native';
import { toDateKey } from '@/core/dates';
import { planReminders, type ReminderState } from '@/core/reminders';
import type { MealType } from '@/core/types';
import { useAppStore, type Settings } from '@/store/useAppStore';

Notifications.setNotificationHandler({
  handleNotification: async () => ({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: false, shouldSetBadge: false }),
});

export async function ensurePermission(): Promise<boolean> {
  if (Platform.OS === 'web') return false;
  const cur = await Notifications.getPermissionsAsync();
  if (cur.granted) return true;
  if (!cur.canAskAgain) return false;
  return (await Notifications.requestPermissionsAsync()).granted;
}

async function ensureChannel() {
  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync('reminders', { name: 'Reminders', importance: Notifications.AndroidImportance.DEFAULT });
  }
}

function currentState(): ReminderState {
  const s = useAppStore.getState();
  const mealsLogged: Record<string, MealType[]> = {};
  for (const l of s.foodLogs) (mealsLogged[l.date] ||= []).includes(l.meal) || mealsLogged[l.date].push(l.meal);
  const waterMlByDate: Record<string, number> = {};
  for (const w of s.waterLogs) waterMlByDate[w.date] = (waterMlByDate[w.date] ?? 0) + w.ml;
  return {
    mealsPerDay: s.profile?.mealsPerDay ?? 4, mealsLogged, waterMlByDate, waterGoalMl: s.targets?.waterMl ?? 2500,
    weighedDates: s.weightLogs.map((w) => w.date),
  };
}

let applying: Promise<unknown> = Promise.resolve();

/**
 * Cancels this app's scheduled reminders and re-creates the rolling window from current settings and data.
 * Serialized so overlapping calls (e.g. rapid logging) can't interleave and create duplicates.
 */
export function applyReminders(n: Settings['notifications']): Promise<{ scheduled: number; permission: boolean }> {
  const run = async () => {
    if (Platform.OS === 'web') return { scheduled: 0, permission: false };
    await Notifications.cancelAllScheduledNotificationsAsync();
    if (!(n.water || n.meals || n.weighIn)) return { scheduled: 0, permission: true };
    if (!(await ensurePermission())) return { scheduled: 0, permission: false };
    await ensureChannel();
    const list = planReminders(new Date(), n, currentState());
    for (const r of list) {
      await Notifications.scheduleNotificationAsync({
        content: { title: r.title, body: r.body, data: r.data },
        trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: r.at, channelId: 'reminders' },
      });
    }
    return { scheduled: list.length, permission: true };
  };
  const p = applying.then(run, run);
  applying = p.catch(() => undefined);
  return p;
}

export async function pendingCount(): Promise<number> {
  if (Platform.OS === 'web') return 0;
  return (await Notifications.getAllScheduledNotificationsAsync()).length;
}

/** Fires a notification ~5 seconds from now so the user can confirm notifications work on this device. */
export async function sendTestNotification(): Promise<'sent' | 'denied' | 'unsupported'> {
  if (Platform.OS === 'web') return 'unsupported';
  if (!(await ensurePermission())) return 'denied';
  await ensureChannel();
  await Notifications.scheduleNotificationAsync({
    content: { title: '✅ Reminders are working', body: 'This is a test. Tap to open your water tracker.', data: { route: '/water', kind: 'water' } },
    trigger: { type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL, seconds: 5, channelId: 'reminders' },
  });
  return 'sent';
}

function open(data: unknown) {
  const d = data as { route?: string; meal?: MealType } | undefined;
  if (!d?.route) return;
  const { auth, onboarded } = useAppStore.getState();
  if (auth.mode === 'none' || !onboarded) return;
  if (d.route === '/food/search') router.push({ pathname: '/food/search', params: { meal: d.meal ?? 'lunch', date: toDateKey() } });
  else router.push(d.route as never);
}

/** Mount once at the root: keeps the schedule fresh and opens the right screen when a reminder is tapped. */
export function useReminders() {
  const notif = useAppStore((s) => s.settings.notifications);
  const mealsPerDay = useAppStore((s) => s.profile?.mealsPerDay);
  const foodCount = useAppStore((s) => s.foodLogs.length);
  const waterTotal = useAppStore((s) => s.waterLogs.reduce((a, w) => a + w.ml, 0));
  const weightCount = useAppStore((s) => s.weightLogs.length);
  const waterGoal = useAppStore((s) => s.targets?.waterMl);
  const enabled = notif.water || notif.meals || notif.weighIn;

  // re-plan (debounced) whenever settings or the data that makes a reminder pointless changes
  useEffect(() => {
    if (!enabled || Platform.OS === 'web') return;
    const t = setTimeout(() => { void applyReminders(notif); }, 1500);
    return () => clearTimeout(t);
  }, [enabled, notif, mealsPerDay, foodCount, waterTotal, weightCount, waterGoal]);

  // refresh the rolling window when the app returns to the foreground (also rolls the window forward each day)
  useEffect(() => {
    if (!enabled || Platform.OS === 'web') return;
    const sub = AppState.addEventListener('change', (s) => { if (s === 'active') void applyReminders(useAppStore.getState().settings.notifications); });
    return () => sub.remove();
  }, [enabled]);

  // tap handling (warm) and cold start
  useEffect(() => {
    if (Platform.OS === 'web') return;
    const sub = Notifications.addNotificationResponseReceivedListener((r) => open(r.notification.request.content.data));
    void Notifications.getLastNotificationResponseAsync().then((r) => { if (r) open(r.notification.request.content.data); });
    return () => sub.remove();
  }, []);
}
