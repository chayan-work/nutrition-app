import React, { useMemo, useState } from 'react';
import { Alert, Pressable, View } from 'react-native';
import { Banner, Button, Card, Chip, ChipRow, Field, Row, StackScreen, Text } from '@/components/ui';
import { checkInAdvice } from '@/core/checkin';
import { addDays, formatDate, lastNDays, toDateKey } from '@/core/dates';
import { weeklyAverages } from '@/core/forecast';
import { average, summarizeDays } from '@/core/progress';
import { stepsByDate } from '@/core/healthMerge';
import { round } from '@/core/units';
import { useStepGoal, useWeekPlan } from '@/hooks/useFitness';
import { useAppStore } from '@/store/useAppStore';
import { useTheme } from '@/theme';

const SCALE = [1, 2, 3, 4, 5];

export default function CheckIn() {
  const { colors } = useTheme();
  const today = toDateKey();
  const profile = useAppStore((s) => s.profile)!;
  const targets = useAppStore((s) => s.targets)!;
  const goal = useStepGoal(today);
  const week = useWeekPlan(today);
  const weightLogs = useAppStore((s) => s.weightLogs);
  const foodLogs = useAppStore((s) => s.foodLogs);
  const activity = useAppStore((s) => s.activityLogs);
  const checkIns = useAppStore((s) => s.checkIns);
  const addCheckIn = useAppStore((s) => s.addCheckIn);
  const removeCheckIn = useAppStore((s) => s.removeCheckIn);
  const addMeasurement = useAppStore((s) => s.addMeasurement);
  const [energy, setEnergy] = useState(3), [hunger, setHunger] = useState(3), [sleep, setSleep] = useState(3);
  const [waist, setWaist] = useState('');
  const [note, setNote] = useState('');
  const [saved, setSaved] = useState(false);
  const [err, setErr] = useState<string | undefined>();

  const snap = useMemo(() => {
    const w = weeklyAverages(weightLogs);
    const days = summarizeDays(foodLogs, lastNDays(7, today)).filter((d) => d.logged);
    const sm = stepsByDate(activity);
    const steps = lastNDays(7, today).map((d) => sm.get(d) ?? 0);
    return {
      weekAvg: w.length ? w[w.length - 1].avgKg : null, prev: w.length > 1 ? w[w.length - 2].avgKg : null,
      avgKcal: average(days.map((d) => d.calories)), avgProtein: average(days.map((d) => d.protein)), loggedDays: days.length, avgSteps: average(steps),
    };
  }, [weightLogs, foodLogs, activity, today]);

  const advice = checkInAdvice({
    weekAvgKg: snap.weekAvg, prevWeekAvgKg: snap.prev, weightKg: profile.weightKg, goal: profile.goal, avgCalories: snap.avgKcal, targetCalories: targets.calories,
    avgProtein: snap.avgProtein, targetProtein: targets.protein, workoutsDone: week.done, workoutsPlanned: week.planned, avgSteps: snap.avgSteps, stepGoal: goal.goal,
    energy, hunger, sleep, loggedDays: snap.loggedDays,
  });
  const lastCheck = checkIns[checkIns.length - 1];

  const save = () => {
    const wc = waist.trim() ? Number(waist.replace(',', '.')) : null;
    if (wc != null && (!Number.isFinite(wc) || wc < 40 || wc > 200)) { setErr('Waist should be between 40 and 200 cm'); return; }
    setErr(undefined);
    addCheckIn({ date: today, weekAvgKg: snap.weekAvg != null ? round(snap.weekAvg, 2) : null, waistCm: wc, energy, hunger, sleep, note: note.trim() });
    if (wc != null) addMeasurement({ date: today, waistCm: wc });
    setSaved(true); setNote(''); setWaist('');
  };

  const scale = (label: string, v: number, set: (n: number) => void, lo: string, hi: string) => (
    <View style={{ marginTop: 12 }}>
      <Row style={{ justifyContent: 'space-between' }}><Text variant="heading" style={{ fontSize: 15 }}>{label}</Text><Text variant="caption" muted>1 = {lo} · 5 = {hi}</Text></Row>
      <View style={{ marginTop: 6 }}><ChipRow wrap>{SCALE.map((n) => <Chip key={n} label={String(n)} selected={v === n} onPress={() => set(n)} />)}</ChipRow></View>
    </View>
  );

  return (
    <StackScreen title="Weekly check-in">
      <Text muted>{lastCheck ? `Last check-in: ${formatDate(lastCheck.date)}${lastCheck.date <= addDays(today, -7) ? ' · due now' : ''}` : 'Your first check-in. Do one a week, same day.'}</Text>
      <Card style={{ marginTop: 12 }}>
        <Text variant="label" muted>This week at a glance</Text>
        {[
          ['Weekly avg weight', snap.weekAvg != null ? `${round(snap.weekAvg, 1)} kg${snap.prev != null ? ` (${snap.weekAvg - snap.prev > 0 ? '+' : ''}${round(snap.weekAvg - snap.prev, 2)})` : ''}` : '—'],
          ['Avg calories (logged days)', snap.avgKcal != null ? `${Math.round(snap.avgKcal)} / ${targets.calories} kcal` : '—'],
          ['Avg protein', snap.avgProtein != null ? `${Math.round(snap.avgProtein)} / ${targets.protein} g` : '—'],
          ['Workouts', `${week.done} of ${week.planned}`],
          ['Avg steps / day', snap.avgSteps ? `${Math.round(snap.avgSteps).toLocaleString()} / ${goal.goal.toLocaleString()}` : '—'],
        ].map(([l, v]) => <Row key={l} style={{ justifyContent: 'space-between', paddingVertical: 6 }}><Text muted>{l}</Text><Text style={{ fontWeight: '700' }}>{v}</Text></Row>)}
        <Text variant="caption" muted>Compared using weekly averages, not single weigh-ins.</Text>
      </Card>

      <Card style={{ marginTop: 12 }}>
        <Text variant="heading">How did the week feel?</Text>
        {scale('Energy', energy, setEnergy, 'drained', 'great')}
        {scale('Hunger', hunger, setHunger, 'none', 'constant')}
        {scale('Sleep', sleep, setSleep, 'poor', 'great')}
        <View style={{ marginTop: 14 }}><Field label="Waist (cm, optional)" keyboardType="decimal-pad" value={waist} onChangeText={setWaist} error={err} hint="Measure at the navel, relaxed, same time of day." /></View>
        <Field label="Notes" value={note} onChangeText={setNote} multiline placeholder="Anything that affected the week?" />
        <Button title={saved ? 'Saved ✓' : 'Save check-in'} onPress={save} disabled={saved} />
      </Card>

      <Text variant="label" muted style={{ marginTop: 20, marginBottom: 8 }}>Feedback</Text>
      <View style={{ gap: 8 }}>{advice.map((a, i) => <Banner key={i} tone={a.tone === 'good' ? 'ok' : a.tone === 'warn' ? 'warn' : 'info'} icon={a.tone === 'good' ? 'checkmark-circle' : undefined}>{a.text}</Banner>)}</View>

      {checkIns.length > 0 && (
        <>
          <Text variant="label" muted style={{ marginTop: 22, marginBottom: 8 }}>Past check-ins</Text>
          <Card style={{ paddingVertical: 4 }}>
            {[...checkIns].reverse().slice(0, 8).map((c, i) => (
              <Row key={c.id} style={{ justifyContent: 'space-between', paddingVertical: 10, borderTopWidth: i ? 1 : 0, borderTopColor: colors.border }}>
                <View style={{ flex: 1 }}>
                  <Text style={{ fontWeight: '600' }}>{formatDate(c.date)}{c.weekAvgKg ? ` · ${c.weekAvgKg} kg avg` : ''}{c.waistCm ? ` · waist ${c.waistCm} cm` : ''}</Text>
                  <Text variant="caption" muted>energy {c.energy} · hunger {c.hunger} · sleep {c.sleep}{c.note ? ` · ${c.note}` : ''}</Text>
                </View>
                <Pressable accessibilityRole="button" accessibilityLabel="Delete check-in" hitSlop={8} onPress={() => Alert.alert('Delete this check-in?', undefined, [{ text: 'Cancel' }, { text: 'Delete', style: 'destructive', onPress: () => removeCheckIn(c.id) }])}><Text color={colors.textFaint}>✕</Text></Pressable>
              </Row>
            ))}
          </Card>
        </>
      )}
    </StackScreen>
  );
}
