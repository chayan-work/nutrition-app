import React, { useMemo, useState } from 'react';
import { Alert, Pressable, View, useWindowDimensions } from 'react-native';
import { BarChart, ProgressRing } from '@/components/charts';
import { Banner, Button, Card, Field, Row, Segmented, StackScreen, Stepper, Text } from '@/components/ui';
import { addDays, shortDay } from '@/core/dates';
import { distanceKm, estimateSteps, stepRangeForWeek, walkingKcal, walkingStreak } from '@/core/walking';
import { stepsByDate } from '@/core/healthMerge';
import { useStepGoal } from '@/hooks/useFitness';
import { useDay, useTodayKey } from '@/hooks/useNutrition';
import { useAppStore } from '@/store/useAppStore';
import { spacing, useTheme } from '@/theme';

export default function Walk() {
  const { colors } = useTheme();
  const { width } = useWindowDimensions();
  const today = useTodayKey();
  const day = useDay(today);
  const goal = useStepGoal(today);
  const profile = useAppStore((s) => s.profile)!;
  const fitness = useAppStore((s) => s.fitness);
  const setFitness = useAppStore((s) => s.setFitness);
  const activity = useAppStore((s) => s.activityLogs);
  const add = useAppStore((s) => s.addActivity);
  const remove = useAppStore((s) => s.removeActivity);
  const streak = useMemo(() => walkingStreak(activity, today), [activity, today]);

  const [min, setMin] = useState('');
  const [speed, setSpeed] = useState(String(fitness.walkSpeedKmh));
  const [incline, setIncline] = useState('0');
  const [dist, setDist] = useState('');
  const [steps, setSteps] = useState('');
  const [kcal, setKcal] = useState('');
  const [err, setErr] = useState<string | undefined>();
  const [metric, setMetric] = useState<'minutes' | 'steps'>('minutes');

  const m = Number(min) || 0, sp = Number(speed.replace(',', '.')) || 0, inc = fitness.walkpadIncline ? Number(incline) || 0 : 0;
  const autoDist = distanceKm(sp, m);
  const distance = dist.trim() ? Number(dist.replace(',', '.')) || 0 : autoDist;
  const autoKcal = walkingKcal(sp, m, profile.weightKg, inc);

  const save = () => {
    const stepsN = steps.trim() ? Number(steps) : 0;
    if (!(m > 0) && !(stepsN > 0)) { setErr('Enter a duration or a step count'); return; }
    if (m > 600 || sp > 12 || inc > 15 || stepsN > 100000 || stepsN < 0 || (m > 0 && sp <= 0)) { setErr('Check the numbers: they look out of range'); return; }
    setErr(undefined);
    const k = kcal.trim() ? Number(kcal) : m > 0 ? autoKcal : null;
    add({
      date: today, type: m > 0 ? 'walking' : 'steps', minutes: Math.round(m), steps: Math.round(stepsN), caloriesBurned: k == null ? null : Math.round(k),
      caloriesEstimated: !kcal.trim() && m > 0, speedKmh: m > 0 ? sp : undefined, distanceKm: m > 0 ? Math.round(distance * 100) / 100 : undefined, inclinePct: inc || undefined, source: 'walkpad',
    });
    if (m > 0) setFitness({ walkSpeedKmh: sp });
    setMin(''); setDist(''); setSteps(''); setKcal('');
  };

  const stepMap = useMemo(() => stepsByDate(activity), [activity]);
  const week = Array.from({ length: 7 }, (_, i) => addDays(today, i - 6));
  const bars = week.map((d) => {
    const a = activity.filter((x) => x.date === d);
    return { label: shortDay(d), value: metric === 'minutes' ? a.filter((x) => x.type === 'walking').reduce((s, x) => s + x.minutes, 0) : stepMap.get(d) ?? 0 };
  });
  const sessions = activity.filter((a) => a.source === 'walkpad' && a.date >= week[0]).sort((a, b) => b.date.localeCompare(a.date));

  return (
    <StackScreen title="Walkpad tracker">
      <Card style={{ alignItems: 'center' }}>
        <ProgressRing value={day.steps / goal.goal} size={170} stroke={14} color={colors.info} label="Steps today">
          <Text variant="title">{day.steps.toLocaleString()}</Text>
          <Text variant="caption" muted>of {goal.goal.toLocaleString()} steps</Text>
        </ProgressRing>
        <Row style={{ gap: 24, marginTop: 14 }}>
          <View style={{ alignItems: 'center' }}><Text variant="heading">🔥 {streak.current}</Text><Text variant="caption" muted>day streak (best {streak.best})</Text></View>
          <View style={{ alignItems: 'center' }}><Text variant="heading">Week {goal.week}</Text><Text variant="caption" muted>{goal.min.toLocaleString()}–{goal.max.toLocaleString()} steps</Text></View>
        </Row>
        <Text variant="caption" muted style={{ marginTop: 8, textAlign: 'center' }}>A walking day = 10+ minutes or 3,000+ steps logged.{goal.week >= 9 ? ' The 8,000–10,000 range is “if comfortable”: stay at a level that feels good.' : ''}</Text>
      </Card>

      <Text variant="label" muted style={{ marginTop: 22, marginBottom: 8 }}>Log a walkpad session</Text>
      <Card>
        <Row style={{ gap: 10 }}>
          <View style={{ flex: 1 }}><Field label="Duration (min)" keyboardType="decimal-pad" value={min} onChangeText={setMin} /></View>
          <View style={{ flex: 1 }}><Field label="Speed (km/h)" keyboardType="decimal-pad" value={speed} onChangeText={setSpeed} /></View>
        </Row>
        {fitness.walkpadIncline && <Field label="Incline (%)" keyboardType="decimal-pad" value={incline} onChangeText={setIncline} />}
        <Row style={{ gap: 10 }}>
          <View style={{ flex: 1 }}><Field label="Distance (km)" hint={m > 0 && sp > 0 ? `auto: ${autoDist} km` : 'auto from speed × time'} keyboardType="decimal-pad" value={dist} onChangeText={setDist} /></View>
          <View style={{ flex: 1 }}><Field label="Steps (optional)" keyboardType="number-pad" value={steps} onChangeText={setSteps} hint="Enter from your watch/phone" /></View>
        </Row>
        {m > 0 && sp > 0 && !steps.trim() && (
          <Button small variant="ghost" title={`Estimate steps from distance (~${estimateSteps(distance, profile.heightCm).toLocaleString()})`} onPress={() => setSteps(String(estimateSteps(distance, profile.heightCm)))} />
        )}
        <Field label="Calories burned (optional)" hint={m > 0 && sp > 0 ? `Left blank we estimate ~${autoKcal} kcal (±25%). Walkpads often over-report.` : 'Estimated from speed and duration if left blank'} keyboardType="number-pad" value={kcal} onChangeText={setKcal} error={err} />
        <Button title="Save session" onPress={save} disabled={!(m > 0 || Number(steps) > 0)} />
        <Text variant="caption" muted style={{ marginTop: 8 }}>Your walkpad's steps and calories are not read automatically. Enter what it shows, or use our estimate.</Text>
      </Card>

      <Text variant="label" muted style={{ marginTop: 22, marginBottom: 8 }}>This week</Text>
      <Card>
        <Segmented value={metric} onChange={setMetric} options={[{ value: 'minutes', label: 'Walking minutes' }, { value: 'steps', label: 'Steps' }]} />
        <View style={{ marginTop: 8 }}><BarChart width={width - spacing.lg * 4} bars={bars} target={metric === 'steps' ? goal.goal : undefined} color={colors.info} /></View>
      </Card>
      {sessions.length > 0 && (
        <Card style={{ marginTop: 12, paddingVertical: 4 }}>
          {sessions.map((a, i) => (
            <Row key={a.id} style={{ justifyContent: 'space-between', paddingVertical: 10, borderTopWidth: i ? 1 : 0, borderTopColor: colors.border }}>
              <View style={{ flex: 1 }}>
                <Text style={{ fontWeight: '600' }}>{shortDay(a.date)} {a.date.slice(5)}{a.minutes ? ` · ${a.minutes} min` : ''}</Text>
                <Text variant="caption" muted>{[a.speedKmh ? `${a.speedKmh} km/h` : '', a.inclinePct ? `${a.inclinePct}% incline` : '', a.distanceKm ? `${a.distanceKm} km` : '', a.steps ? `${a.steps.toLocaleString()} steps` : '', a.caloriesBurned != null ? `${a.caloriesEstimated ? '~' : ''}${a.caloriesBurned} kcal` : ''].filter(Boolean).join(' · ')}</Text>
              </View>
              <Pressable accessibilityRole="button" accessibilityLabel="Delete session" hitSlop={8} onPress={() => Alert.alert('Delete this session?', undefined, [{ text: 'Cancel' }, { text: 'Delete', style: 'destructive', onPress: () => remove(a.id) }])}><Text color={colors.textFaint}>✕</Text></Pressable>
            </Row>
          ))}
        </Card>
      )}

      <Text variant="label" muted style={{ marginTop: 22, marginBottom: 8 }}>Walkpad & goal settings</Text>
      <Card>
        <Row style={{ justifyContent: 'space-between' }}>
          <View style={{ flex: 1, paddingRight: 10 }}><Text variant="heading" style={{ fontSize: 15 }}>My walkpad has incline</Text><Text variant="caption" muted>Off by default: most walkpads are flat. Turn on only if yours supports it.</Text></View>
          <Button small variant={fitness.walkpadIncline ? 'secondary' : 'primary'} title={fitness.walkpadIncline ? 'Yes' : 'No'} onPress={() => setFitness({ walkpadIncline: !fitness.walkpadIncline })} />
        </Row>
        <Row style={{ justifyContent: 'space-between', marginTop: 14 }}>
          <View style={{ flex: 1 }}><Text variant="heading" style={{ fontSize: 15 }}>Daily step goal</Text><Text variant="caption" muted>{goal.custom ? 'Custom' : `Programme (week ${goal.week})`}</Text></View>
          <Stepper value={goal.goal} min={1000} max={20000} step={500} onChange={(n) => setFitness({ stepGoalOverride: n })} format={(v) => v.toLocaleString()} />
        </Row>
        {goal.custom && <Button small variant="ghost" title="Use programme goal" onPress={() => setFitness({ stepGoalOverride: null })} />}
      </Card>
      <Text variant="label" muted style={{ marginTop: 22, marginBottom: 8 }}>Programme step ranges</Text>
      <Card>
        {[['Weeks 1–2', 1], ['Weeks 3–4', 3], ['Weeks 5–8', 5], ['Weeks 9–13', 9]].map(([label, w], i) => {
          const r = stepRangeForWeek(w as number);
          const cur = goal.week >= (w as number) && (i === 3 || goal.week < ([3, 5, 9][i] as number));
          return <Row key={label as string} style={{ justifyContent: 'space-between', paddingVertical: 6 }}><Text style={{ fontWeight: cur ? '800' : '400' }} color={cur ? colors.primary : colors.text}>{label as string}{cur ? ' ← now' : ''}</Text><Text muted>{r.min.toLocaleString()}–{r.max.toLocaleString()}</Text></Row>;
        })}
        <Text variant="caption" muted style={{ marginTop: 6 }}>Targets rise gradually. Build up only if it feels comfortable.</Text>
      </Card>
      <View style={{ marginTop: 12 }}><Banner tone="info">Calorie figures are estimates from the ACSM walking equation. They are not exact and shouldn't be used to “eat back” large amounts of food.</Banner></View>
    </StackScreen>
  );
}
