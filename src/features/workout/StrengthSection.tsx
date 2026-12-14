import React, { useMemo, useState } from 'react';
import { View, useWindowDimensions } from 'react-native';
import { BarChart, LineChart } from '@/components/charts';
import { Card, Chip, ChipRow, EmptyState, Row, Text } from '@/components/ui';
import { addDays, formatDate, weekStart } from '@/core/dates';
import type { WorkoutLog } from '@/core/types';
import { EXERCISE_BY_ID } from '@/data/exercises';
import { useAppStore } from '@/store/useAppStore';
import { spacing, useTheme } from '@/theme';

const done = (l: WorkoutLog) => l.status === 'completed';

/** Completed sessions per week for the last 8 weeks. */
export function ConsistencyChart({ today }: { today: string }) {
  const logs = useAppStore((s) => s.workoutLogs);
  const { width } = useWindowDimensions();
  const bars = useMemo(() => {
    const start = weekStart(today);
    return Array.from({ length: 8 }, (_, i) => {
      const ws = addDays(start, (i - 7) * 7);
      const we = addDays(ws, 6);
      return { label: formatDate(ws).replace(/ \d{4}$/, ''), value: logs.filter((l) => done(l) && l.date >= ws && l.date <= we).length };
    });
  }, [logs, today]);
  const total = bars.reduce((a, b) => a + (b.value ?? 0), 0);
  return (
    <Card>
      <Row style={{ justifyContent: 'space-between' }}><Text variant="heading">Workout consistency</Text><Text variant="caption" muted>{total} sessions in 8 weeks</Text></Row>
      <BarChart width={width - spacing.lg * 4} bars={bars} target={5} />
      <Text variant="caption" muted>Weekly sessions (dashed = 5 planned training days). Consistency beats intensity.</Text>
    </Card>
  );
}

interface Point { date: string; top: number; volume: number }

export function StrengthProgress() {
  const { colors } = useTheme();
  const { width } = useWindowDimensions();
  const logs = useAppStore((s) => s.workoutLogs);
  const byExercise = useMemo(() => {
    const m = new Map<string, Point[]>();
    for (const l of logs.filter(done).sort((a, b) => a.startedAt - b.startedAt)) {
      for (const s of l.steps) {
        const ex = EXERCISE_BY_ID[s.exerciseId];
        if (!ex || s.phase !== 'main' || s.skipped || s.mode !== 'reps' || ex.category !== 'strength') continue;
        const sets = s.sets.filter((x) => x.done);
        if (!sets.length) continue;
        const top = Math.max(...sets.map((x) => x.weightKg));
        const volume = sets.reduce((a, x) => a + (x.reps ?? x.target) * (x.weightKg || 0), 0);
        m.set(s.exerciseId, [...(m.get(s.exerciseId) ?? []), { date: l.date, top, volume }]);
      }
    }
    return m;
  }, [logs]);
  const ids = [...byExercise.keys()];
  const [sel, setSel] = useState<string | null>(null);
  const id = sel && byExercise.has(sel) ? sel : ids[0];
  if (!ids.length) return <Card><EmptyState emoji="📈" title="No strength data yet" body="Complete a strength workout and your weights and volume will chart here." /></Card>;
  const pts = byExercise.get(id)!;
  return (
    <Card>
      <Text variant="heading">Strength progression</Text>
      <View style={{ marginVertical: 8 }}><ChipRow>{ids.map((x) => <Chip key={x} label={EXERCISE_BY_ID[x].name} selected={x === id} onPress={() => setSel(x)} />)}</ChipRow></View>
      <Row style={{ gap: 18, marginBottom: 6 }}>
        <View><Text variant="title">{Math.max(...pts.map((p) => p.top))} kg</Text><Text variant="caption" muted>heaviest set</Text></View>
        <View><Text variant="title" color={colors.primary}>{Math.round(pts[pts.length - 1].volume)}</Text><Text variant="caption" muted>latest volume (kg)</Text></View>
      </Row>
      {pts.length >= 2
        ? <LineChart width={width - spacing.lg * 4} height={150} decimals={0} points={pts.map((p, i) => ({ x: i, y: p.volume, label: formatDate(p.date) }))} />
        : <Text variant="caption" muted>Do this exercise in 2+ sessions to see a trend.</Text>}
      <Text variant="caption" muted>Volume = reps × weight, summed over sets. Bodyweight sets count as 0 kg.</Text>
    </Card>
  );
}
