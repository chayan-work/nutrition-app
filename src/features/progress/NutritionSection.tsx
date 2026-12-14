import React, { useMemo } from 'react';
import { View, useWindowDimensions } from 'react-native';
import { BarChart } from '@/components/charts';
import { Banner, Card, Row, SectionHeader, Text } from '@/components/ui';
import { lastNDays, shortDay } from '@/core/dates';
import { stepsByDate } from '@/core/healthMerge';
import { average, calorieAdherence, proteinAdherence, summarizeDays } from '@/core/progress';
import { useAppStore } from '@/store/useAppStore';
import { spacing, useTheme } from '@/theme';
import type { Range } from './WeightSection';

export function NutritionSection({ range, today }: { range: Range; today: string }) {
  const { colors } = useTheme();
  const { width } = useWindowDimensions();
  const logs = useAppStore((s) => s.foodLogs);
  const activity = useAppStore((s) => s.activityLogs);
  const targets = useAppStore((s) => s.targets)!;
  const chartW = width - spacing.lg * 2 - spacing.lg * 2;

  // For 30/90 day views we chart weekly-averaged daily intake to keep bars readable.
  const days = useMemo(() => summarizeDays(logs, lastNDays(range, today)), [logs, range, today]);
  const calAd = calorieAdherence(days, targets.calories);
  const proAd = proteinAdherence(days, targets.protein);
  const loggedDays = days.filter((d) => d.logged);

  const bucket = <T,>(vals: (T | null)[], size: number, f: (xs: T[]) => number | null) =>
    Array.from({ length: Math.ceil(vals.length / size) }, (_, i) => f(vals.slice(i * size, i * size + size).filter((v): v is T => v != null)));
  const size = range === 7 ? 1 : 7;
  const labels = range === 7 ? days.map((d) => shortDay(d.date)) : bucket(days.map((d) => d.date), 7, (xs) => 0).map((_, i) => `W${i + 1}`);
  const avgOf = (key: 'calories' | 'protein') => bucket(days.map((d) => (d.logged ? d[key] : null)), size, (xs) => average(xs as number[]));
  const calBars = avgOf('calories').map((v, i) => ({ label: labels[i], value: v }));
  const proBars = avgOf('protein').map((v, i) => ({ label: labels[i], value: v }));
  const stepBars = bucket((() => { const m = stepsByDate(activity); return lastNDays(range, today).map((d) => m.get(d) ?? 0); })(), size, (xs) => (xs.length ? average(xs as number[]) : null))
    .map((v, i) => ({ label: labels[i], value: v ? Math.round(v) : null }));

  const avgKcal = average(loggedDays.map((d) => d.calories));
  const avgPro = average(loggedDays.map((d) => d.protein));
  const noData = loggedDays.length === 0;

  return (
    <View>
      <SectionHeader title="Nutrition" />
      {noData && <Banner tone="info">Log food for a few days to see calorie and protein trends here.</Banner>}
      <Row style={{ gap: spacing.md, marginTop: noData ? spacing.md : 0 }}>
        <Card style={{ flex: 1 }}>
          <Text variant="label" muted>Calorie adherence</Text>
          <Text variant="title" style={{ marginTop: 4 }}>{calAd.pct == null ? '—' : `${calAd.pct}%`}</Text>
          <Text variant="caption" muted>{calAd.daysOnTarget}/{calAd.daysLogged} logged days within 80–105% of target</Text>
        </Card>
        <Card style={{ flex: 1 }}>
          <Text variant="label" muted>Protein adherence</Text>
          <Text variant="title" style={{ marginTop: 4 }}>{proAd.pct == null ? '—' : `${proAd.pct}%`}</Text>
          <Text variant="caption" muted>{proAd.daysOnTarget}/{proAd.daysLogged} days reached ≥90% of target</Text>
        </Card>
      </Row>

      <Card style={{ marginTop: spacing.md }}>
        <Row style={{ justifyContent: 'space-between' }}>
          <Text variant="heading">Calories {range === 7 ? 'per day' : 'weekly avg/day'}</Text>
          <Text variant="caption" muted>{avgKcal == null ? '' : `avg ${Math.round(avgKcal)} kcal`}</Text>
        </Row>
        <BarChart width={chartW} bars={calBars} target={targets.calories} />
        <Text variant="caption" muted>Dashed line = your target. Days with nothing logged are skipped, not counted as zero.</Text>
      </Card>
      <Card style={{ marginTop: spacing.md }}>
        <Row style={{ justifyContent: 'space-between' }}>
          <Text variant="heading">Protein {range === 7 ? 'per day' : 'weekly avg/day'}</Text>
          <Text variant="caption" muted>{avgPro == null ? '' : `avg ${Math.round(avgPro)} g`}</Text>
        </Row>
        <BarChart width={chartW} bars={proBars} target={targets.protein} color={colors.protein} unit="g" />
      </Card>
      <Card style={{ marginTop: spacing.md }}>
        <Text variant="heading">Daily steps</Text>
        {stepBars.some((b) => b.value) ? <BarChart width={chartW} bars={stepBars} color={colors.info} /> : <Text variant="caption" muted style={{ marginVertical: 12 }}>No steps logged in this period. Add steps from the Activity screen.</Text>}
      </Card>
    </View>
  );
}
