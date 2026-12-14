import React, { useEffect, useState } from 'react';
import { View } from 'react-native';
import { Banner, Button, Card, Field, Row, Text } from '@/components/ui';
import type { MealType } from '@/core/types';
import { applyReminders, pendingCount, sendTestNotification } from '@/services/notifications';
import { slotsForMeals } from '@/core/planner';
import { useAppStore, type Settings } from '@/store/useAppStore';
import { MEAL_META, MEAL_ORDER } from '@/theme';

const HHMM = /^([01]?\d|2[0-3]):[0-5]\d$/;

export function NotificationsSection() {
  const s = useAppStore((st) => st.settings);
  const update = useAppStore((st) => st.updateSettings);
  const [msg, setMsg] = useState<{ tone: 'ok' | 'warn'; text: string } | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});

  const apply = async (n: Settings['notifications']) => {
    update({ notifications: n });
    const r = await applyReminders(n);
    if (!r.permission && (n.water || n.meals || n.weighIn)) {
      update({ notifications: { ...n, water: false, meals: false, weighIn: false } });
      setMsg({ tone: 'warn', text: 'Notifications are not allowed (or not supported on web). Enable them in system settings, then try again.' });
    } else setMsg({ tone: 'ok', text: `${r.scheduled} reminder${r.scheduled === 1 ? '' : 's'} scheduled.` });
  };

  const setTime = (key: MealType | 'weighIn', value: string) => {
    if (!HHMM.test(value)) { setErrors((e) => ({ ...e, [key]: 'Use HH:MM (24 h)' })); return; }
    setErrors((e) => { const { [key]: _x, ...rest } = e; return rest; });
    void apply(key === 'weighIn' ? { ...s.notifications, weighInTime: value } : { ...s.notifications, mealTimes: { ...s.notifications.mealTimes, [key]: value } });
  };

  const mealsPerDay = useAppStore((st) => st.profile?.mealsPerDay ?? 4);
  const [pending, setPending] = useState<number | null>(null);
  useEffect(() => { void pendingCount().then(setPending); }, [msg]);
  const [drafts, setDrafts] = useState<Record<string, string>>({ ...s.notifications.mealTimes, weighIn: s.notifications.weighInTime });
  const toggle = (label: string, sub: string, on: boolean, onToggle: (v: boolean) => void) => (
    <Row style={{ justifyContent: 'space-between', paddingVertical: 6 }}>
      <View style={{ flex: 1, paddingRight: 10 }}><Text variant="heading" style={{ fontSize: 15 }}>{label}</Text><Text variant="caption" muted>{sub}</Text></View>
      <Button small variant={on ? 'secondary' : 'primary'} title={on ? 'On' : 'Off'} onPress={() => onToggle(!on)} />
    </Row>
  );

  return (
    <View style={{ gap: 14 }}>
      <Card>
        {toggle('Meal reminders', 'A gentle nudge to log each meal', s.notifications.meals, (v) => apply({ ...s.notifications, meals: v }))}
        {s.notifications.meals && (
          <Row style={{ flexWrap: 'wrap', gap: 10, marginTop: 6 }}>
            {MEAL_ORDER.filter((m) => slotsForMeals(mealsPerDay).includes(m)).map((m) => (
              <View key={m} style={{ width: '47%' }}>
                <Field label={`${MEAL_META[m].label} time`} value={drafts[m]} onChangeText={(t) => setDrafts({ ...drafts, [m]: t })} onBlur={() => setTime(m, drafts[m])} error={errors[m]} placeholder="08:30" />
              </View>
            ))}
          </Row>
        )}
      </Card>
      <Card>
        {toggle('Hydration reminders', `Every ${s.notifications.waterEveryHours} h between 8:00 and 21:00 (change on the Water screen)`, s.notifications.water, (v) => apply({ ...s.notifications, water: v }))}
      </Card>
      <Card>
        {toggle('Weigh-in reminder', 'Same time each morning', s.notifications.weighIn, (v) => apply({ ...s.notifications, weighIn: v }))}
        {s.notifications.weighIn && <Field label="Weigh-in time" value={drafts.weighIn} onChangeText={(t) => setDrafts({ ...drafts, weighIn: t })} onBlur={() => setTime('weighIn', drafts.weighIn)} error={errors.weighIn} placeholder="07:30" />}
      </Card>
      <Card>
        <Text variant="heading" style={{ fontSize: 15 }}>Test it</Text>
        <Text variant="caption" muted style={{ marginTop: 2, marginBottom: 10 }}>Sends a notification in 5 seconds. Lock your phone or switch apps to see it arrive.{pending != null ? ` ${pending} reminders currently scheduled.` : ''}</Text>
        <Button small variant="secondary" icon="notifications" title="Send test notification" onPress={async () => {
          const r = await sendTestNotification();
          setMsg(r === 'sent' ? { tone: 'ok', text: 'Sent. It should arrive in about 5 seconds.' } : r === 'denied' ? { tone: 'warn', text: 'Notifications are blocked. Enable them for this app in your phone’s Settings.' } : { tone: 'warn', text: 'Notifications aren’t supported in the browser build.' });
        }} />
      </Card>
      <Banner tone="info">Reminders skip what you’ve already done: a meal you’ve logged, or water once you hit your goal. They refresh each time you open the app, so open it at least every few days to keep them coming.</Banner>
      {msg && <Banner tone={msg.tone}>{msg.text}</Banner>}
    </View>
  );
}
