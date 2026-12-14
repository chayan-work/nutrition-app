import { router, useLocalSearchParams } from 'expo-router';
import React, { useMemo } from 'react';
import { View } from 'react-native';
import { ExerciseDetails, targetLabel } from '@/components/WorkoutBits';
import { Button, Card, EmptyState, Row, StackScreen, Text } from '@/components/ui';
import { formatDate } from '@/core/dates';
import { EXERCISE_BY_ID } from '@/data/exercises';
import { stageDays } from '@/data/workoutPlan';
import { useAppStore } from '@/store/useAppStore';

export default function ExerciseScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const ex = EXERCISE_BY_ID[id];
  const logs = useAppStore((s) => s.workoutLogs);
  const prefs = useAppStore((s) => s.fitness.prefs[id]);
  const stageId = useAppStore((s) => s.fitness.stageId);
  const mine = useMemo(() => logs.filter((l) => l.status === 'completed').flatMap((l) => l.steps.filter((s) => s.exerciseId === id && s.phase === 'main' && !s.skipped).map((s) => ({ date: l.date, s }))).reverse(), [logs, id]);
  if (!ex) return <StackScreen title="Exercise"><EmptyState emoji="🤷" title="Exercise not found" /></StackScreen>;
  const planned = stageDays(stageId).flatMap((d) => d.main.filter((m) => m.exerciseId === id).map((m) => ({ day: d.title, m })));
  return (
    <StackScreen title={ex.name}>
      <Row style={{ gap: 12 }}><Text style={{ fontSize: 44 }}>{ex.emoji}</Text><View style={{ flex: 1 }}><Text variant="title">{ex.name}</Text><Text muted>{ex.category}{ex.perSide ? ' · per side' : ''}</Text></View></Row>
      {planned.length > 0 && (
        <Card style={{ marginTop: 14 }}>
          <Text variant="label" muted>In your current stage</Text>
          {planned.map((p, i) => <Text key={i} style={{ marginTop: 4 }}>{p.day}: {targetLabel(ex.mode, prefs?.sets ?? p.m.sets, (ex.mode === 'reps' ? (prefs?.reps ?? p.m.reps) : (prefs?.seconds ?? p.m.seconds)) ?? 10, ex.perSide)}{ex.weightOptions.length > 1 ? ` · ${prefs?.weightKg ?? p.m.weightKg ?? ex.weightOptions[0]} kg` : ''} · rest {prefs?.restSec ?? p.m.restSec}s</Text>)}
          <View style={{ marginTop: 10 }}><Button small variant="secondary" title="Customize sets, reps & weight" onPress={() => router.push('/workout/customize')} /></View>
        </Card>
      )}
      <View style={{ marginTop: 14 }}><ExerciseDetails ex={ex} /></View>
      {mine.length > 0 && (
        <Card style={{ marginTop: 18 }}>
          <Text variant="heading">Your history</Text>
          {mine.slice(0, 6).map(({ date, s }, i) => (
            <View key={i} style={{ marginTop: 8 }}>
              <Text variant="caption" muted>{formatDate(date)}{s.form ? ` · form ${s.form}` : ''}</Text>
              <Text>{s.sets.filter((x) => x.done).map((x) => (s.mode === 'reps' ? `${x.reps ?? x.target}${x.weightKg ? `×${x.weightKg}kg` : ''}` : `${x.reps ?? x.target}s`)).join('  ·  ') || 'no sets'}</Text>
            </View>
          ))}
        </Card>
      )}
    </StackScreen>
  );
}
