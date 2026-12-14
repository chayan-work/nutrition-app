import React, { useMemo, useState } from 'react';
import { Alert, Pressable, View } from 'react-native';
import { Banner, Button, Card, Chip, ChipRow, EmptyState, Field, Row, StackScreen, Text } from '@/components/ui';
import { HEALTH_INTEGRATION_STATUS, pedometerProvider } from '@/services/health';
import healthkit from '@/services/healthkit';
import { syncAppleHealth } from '@/services/healthSync';
import { useDay, useTodayKey } from '@/hooks/useNutrition';
import { useAppStore } from '@/store/useAppStore';
import type { ActivityType } from '@/core/types';
import { useTheme } from '@/theme';

const TYPES: { id: ActivityType; label: string; emoji: string }[] = [
  { id: 'walking', label: 'Walking', emoji: '🚶' }, { id: 'running', label: 'Running', emoji: '🏃' },
  { id: 'strength', label: 'Strength', emoji: '🏋️' }, { id: 'cycling', label: 'Cycling', emoji: '🚴' }, { id: 'other', label: 'Other', emoji: '🤸' },
];

export default function Activity() {
  const { colors } = useTheme();
  const today = useTodayKey();
  const day = useDay(today);
  const allActivity = useAppStore((s) => s.activityLogs);
  const logs = useMemo(() => allActivity.filter((a) => a.date === today), [allActivity, today]);
  const add = useAppStore((s) => s.addActivity);
  const remove = useAppStore((s) => s.removeActivity);
  const [type, setType] = useState<ActivityType>('walking');
  const [minutes, setMinutes] = useState('');
  const [steps, setSteps] = useState('');
  const [kcal, setKcal] = useState('');
  const [err, setErr] = useState<string | undefined>();
  const [syncMsg, setSyncMsg] = useState<string | null>(null);

  const save = () => {
    const m = minutes.trim() ? Number(minutes) : 0;
    const s = steps.trim() ? Number(steps) : 0;
    const k = kcal.trim() ? Number(kcal) : null;
    if ([m, s].some((n) => !Number.isFinite(n) || n < 0) || (k != null && (!Number.isFinite(k) || k < 0))) { setErr('Use positive numbers only'); return; }
    if (m === 0 && s === 0) { setErr('Enter minutes or steps'); return; }
    if (m > 1440 || s > 100000) { setErr('That looks too high'); return; }
    setErr(undefined);
    add({ date: today, type: s > 0 && m === 0 ? 'steps' : type, minutes: Math.round(m), steps: Math.round(s), caloriesBurned: k == null ? null : Math.round(k) });
    setMinutes(''); setSteps(''); setKcal('');
  };

  const syncSteps = async () => {
    if (healthkit.isSupported && useAppStore.getState().settings.health.enabled) {
      const r = await syncAppleHealth();
      setSyncMsg(r.ok ? `Synced ${r.days} days from Apple Health.` : r.reason);
      return;
    }
    if (!(await pedometerProvider.isAvailable())) { setSyncMsg('A device step counter isn’t available here. Enter steps manually.'); return; }
    if (!(await pedometerProvider.requestPermission())) { setSyncMsg('Motion permission was denied.'); return; }
    const n = await pedometerProvider.getTodaySteps();
    if (n == null) { setSyncMsg('This platform can’t provide today’s step total (Android needs Health Connect). Enter steps manually.'); return; }
    const existing = useAppStore.getState().activityLogs.filter((a) => a.date === today && a.type === 'steps' && a.minutes === 0 && a.caloriesBurned == null);
    existing.forEach((e) => remove(e.id));
    add({ date: today, type: 'steps', minutes: 0, steps: n, caloriesBurned: null });
    setSyncMsg(`Synced ${n.toLocaleString()} steps from your device.`);
  };

  return (
    <StackScreen title="Activity">
      <Card>
        <Row style={{ justifyContent: 'space-around' }}>
          <View style={{ alignItems: 'center' }}><Text variant="title">{day.steps.toLocaleString()}</Text><Text variant="caption" muted>steps</Text></View>
          <View style={{ alignItems: 'center' }}><Text variant="title">{day.minutes}</Text><Text variant="caption" muted>active min</Text></View>
          <View style={{ alignItems: 'center' }}><Text variant="title">{day.exerciseKcal ?? '—'}</Text><Text variant="caption" muted>kcal burned</Text></View>
        </Row>
        {day.exerciseKcal == null && logs.length > 0 && <Text variant="caption" muted style={{ marginTop: 8, textAlign: 'center' }}>Calories burned are only shown when you enter them for every activity. We don’t guess.</Text>}
      </Card>

      <View style={{ marginTop: 14 }}><Button variant="secondary" icon="walk" title="Open walkpad tracker (steps goal, streak, speed)" onPress={() => require('expo-router').router.push('/walk')} /></View>
      <Text variant="label" muted style={{ marginTop: 22, marginBottom: 8 }}>Log activity</Text>
      <ChipRow wrap>{TYPES.map((t) => <Chip key={t.id} label={t.label} emoji={t.emoji} selected={type === t.id} onPress={() => setType(t.id)} />)}</ChipRow>
      <Row style={{ gap: 10, marginTop: 14 }}>
        <View style={{ flex: 1 }}><Field label="Duration (min)" keyboardType="number-pad" value={minutes} onChangeText={setMinutes} /></View>
        <View style={{ flex: 1 }}><Field label="Steps" keyboardType="number-pad" value={steps} onChangeText={setSteps} /></View>
      </Row>
      <Field label="Calories burned (optional)" hint="Only if you know it, e.g. from a watch. Left blank = unknown." keyboardType="number-pad" value={kcal} onChangeText={setKcal} error={err} />
      <Button title="Save activity" onPress={save} />

      <Text variant="label" muted style={{ marginTop: 26, marginBottom: 8 }}>Device step count</Text>
      <Button variant="secondary" icon="walk" title="Sync today’s steps from device" onPress={syncSteps} />
      {syncMsg && <View style={{ marginTop: 10 }}><Banner tone="info">{syncMsg}</Banner></View>}

      <Text variant="label" muted style={{ marginTop: 26, marginBottom: 8 }}>Health integrations</Text>
      <Card>
        {HEALTH_INTEGRATION_STATUS.map((h, i) => (
          <Row key={h.name} style={{ justifyContent: 'space-between', paddingVertical: 8, borderTopWidth: i ? 1 : 0, borderTopColor: colors.border, gap: 10 }}>
            <Text style={{ fontWeight: '600' }}>{h.name}</Text><Text variant="caption" muted style={{ flex: 1, textAlign: 'right' }}>{h.status}</Text>
          </Row>
        ))}
      </Card>

      <Text variant="label" muted style={{ marginTop: 26, marginBottom: 8 }}>Today</Text>
      {logs.length === 0 ? <EmptyState emoji="👟" title="No activity yet" body="Log a walk, run or workout above." /> : (
        <Card style={{ paddingVertical: 4 }}>
          {logs.map((a, i) => (
            <Row key={a.id} style={{ justifyContent: 'space-between', paddingVertical: 10, borderTopWidth: i ? 1 : 0, borderTopColor: colors.border }}>
              <View style={{ flex: 1 }}>
                <Text style={{ fontWeight: '600' }}>{TYPES.find((t) => t.id === a.type)?.emoji ?? '👟'} {a.type === 'steps' ? 'Steps' : TYPES.find((t) => t.id === a.type)?.label}</Text>
                <Text variant="caption" muted>{[a.minutes ? `${a.minutes} min` : '', a.steps ? `${a.steps.toLocaleString()} steps` : '', a.caloriesBurned != null ? `${a.caloriesBurned} kcal` : ''].filter(Boolean).join(' · ')}</Text>
              </View>
              <Pressable accessibilityRole="button" accessibilityLabel="Delete activity" hitSlop={8} onPress={() => Alert.alert('Delete this activity?', undefined, [{ text: 'Cancel' }, { text: 'Delete', style: 'destructive', onPress: () => remove(a.id) }])}><Text color={colors.textFaint}>✕</Text></Pressable>
            </Row>
          ))}
        </Card>
      )}
    </StackScreen>
  );
}
