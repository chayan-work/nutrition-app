import { router } from 'expo-router';
import React, { useMemo } from 'react';
import { View, useWindowDimensions } from 'react-native';
import { BarChart } from '@/components/charts';
import { Banner, Button, Card, ProgressBar, Row, SectionHeader, Text } from '@/components/ui';
import { addDays, lastNDays, shortDay } from '@/core/dates';
import { PHASE_META, referenceWeight, startWeight } from '@/core/phases';
import { formatWeight, round } from '@/core/units';
import { walkingStreak } from '@/core/walking';
import { stepsByDate } from '@/core/healthMerge';
import { ConsistencyChart, StrengthProgress } from '@/features/workout/StrengthSection';
import { useStepGoal } from '@/hooks/useFitness';
import { useAppStore } from '@/store/useAppStore';
import { spacing, useTheme } from '@/theme';

/** Headline numbers use the weekly average, never a single day's weight. */
export function ProgressSummary({ today }: { today: string }) {
  const { colors } = useTheme();
  const profile = useAppStore((s) => s.profile)!;
  const plan = useAppStore((s) => s.plan);
  const logs = useAppStore((s) => s.weightLogs);
  const meas = useAppStore((s) => s.measurements);
  const checkIns = useAppStore((s) => s.checkIns);
  const unit = useAppStore((s) => s.settings.units.weight);
  const startKg = plan ? startWeight(plan, logs, profile) : profile.weightKg;
  const ref = referenceWeight(logs) ?? profile.weightKg;
  const dir = profile.targetWeightKg < startKg ? 1 : -1;
  const changed = (startKg - ref) * dir;
  const remaining = Math.max(0, (ref - profile.targetWeightKg) * dir);
  const total = Math.abs(startKg - profile.targetWeightKg) || 1;
  const waists = meas.filter((m) => m.waistCm != null);
  const w0 = waists[0]?.waistCm, w1 = waists[waists.length - 1]?.waistCm;
  const lastCheck = checkIns[checkIns.length - 1];
  const due = !lastCheck || lastCheck.date <= addDays(today, -7);
  return (
    <View>
      <Card>
        <Row style={{ justifyContent: 'space-between' }}>
          <View><Text variant="label" muted>Current (weekly avg)</Text><Text variant="title">{formatWeight(ref, unit)}</Text></View>
          <View style={{ alignItems: 'flex-end' }}><Text variant="label" muted>Target</Text><Text variant="title">{formatWeight(profile.targetWeightKg, unit)}</Text></View>
        </Row>
        <View style={{ marginTop: 12 }}><ProgressBar value={Math.max(0, changed) / total} label="Progress to target" /></View>
        <Row style={{ justifyContent: 'space-between', marginTop: 12 }}>
          <View><Text variant="heading" color={changed >= 0 ? colors.primary : colors.warn}>{changed >= 0 ? '−' : '+'}{formatWeight(Math.abs(changed), unit)}</Text><Text variant="caption" muted>{dir === 1 ? 'total lost' : 'total gained'}</Text></View>
          <View style={{ alignItems: 'center' }}><Text variant="heading">{formatWeight(remaining, unit)}</Text><Text variant="caption" muted>remaining</Text></View>
          <View style={{ alignItems: 'flex-end' }}><Text variant="heading">{w1 ? `${round(w1, 1)} cm` : '—'}</Text><Text variant="caption" muted>waist{w0 && w1 && waists.length > 1 ? ` (${w1 - w0 > 0 ? '+' : ''}${round(w1 - w0, 1)})` : ''}</Text></View>
        </Row>
        {plan && <Text variant="caption" muted style={{ marginTop: 10 }}>{PHASE_META[plan.phase].emoji} {PHASE_META[plan.phase].label} phase. Totals compare weekly averages, so one heavy or light day can’t mislead you.</Text>}
      </Card>
      <View style={{ marginTop: spacing.md }}>
        <Card>
          <Row style={{ justifyContent: 'space-between' }}>
            <View style={{ flex: 1 }}><Text variant="heading">Weekly check-in</Text><Text variant="caption" muted>{lastCheck ? `Last: ${lastCheck.date}` : 'Not done yet'}</Text></View>
            <Button small variant={due ? 'primary' : 'secondary'} title={due ? 'Check in' : 'Open'} onPress={() => router.push('/checkin')} />
          </Row>
        </Card>
      </View>
    </View>
  );
}

export function FitnessSection({ today }: { today: string }) {
  const { colors } = useTheme();
  const { width } = useWindowDimensions();
  const activity = useAppStore((s) => s.activityLogs);
  const goal = useStepGoal(today);
  const streak = useMemo(() => walkingStreak(activity, today), [activity, today]);
  const stepMap = useMemo(() => stepsByDate(activity), [activity]);
  const bars = lastNDays(7, today).map((d) => ({ label: shortDay(d), value: stepMap.get(d) ?? 0 }));
  const avg = Math.round(bars.reduce((s, b) => s + (b.value ?? 0), 0) / 7);
  return (
    <View>
      <SectionHeader title="Workout & walking" />
      <ConsistencyChart today={today} />
      <Card style={{ marginTop: spacing.md }} onPress={() => router.push('/walk')}>
        <Row style={{ justifyContent: 'space-between' }}><Text variant="heading">Walking progress</Text><Text variant="caption" muted>🔥 {streak.current}-day streak</Text></Row>
        <BarChart width={width - spacing.lg * 4} bars={bars} target={goal.goal} color={colors.info} />
        <Text variant="caption" muted>Avg {avg.toLocaleString()} steps/day vs goal {goal.goal.toLocaleString()} (week {goal.week} range {goal.min.toLocaleString()}–{goal.max.toLocaleString()}).</Text>
      </Card>
      <View style={{ marginTop: spacing.md }}><StrengthProgress /></View>
      <View style={{ marginTop: spacing.md }}><Banner tone="info">Strength progress is shown by training volume (reps × weight) and the heaviest set. Both can plateau for a week or two; that’s normal.</Banner></View>
    </View>
  );
}
