import { router } from 'expo-router';
import React, { useMemo, useState } from 'react';
import { Alert, Pressable, View } from 'react-native';
import { Button, Card, EmptyState, Row, SectionHeader, StackScreen, Text } from '@/components/ui';
import { formatDate } from '@/core/dates';
import { sessionStats } from '@/core/workout';
import { EXERCISE_BY_ID } from '@/data/exercises';
import { mmss } from '@/features/workout/SessionParts';
import { ConsistencyChart, StrengthProgress } from '@/features/workout/StrengthSection';
import { useTodayKey } from '@/hooks/useNutrition';
import { useAppStore } from '@/store/useAppStore';
import { useTheme } from '@/theme';

export default function History() {
  const { colors } = useTheme();
  const today = useTodayKey();
  const logs = useAppStore((s) => s.workoutLogs);
  const remove = useAppStore((s) => s.removeWorkoutLog);
  const [open, setOpen] = useState<string | null>(null);
  const sorted = useMemo(() => [...logs].sort((a, b) => b.startedAt - a.startedAt), [logs]);
  const prs = useMemo(() => sorted.flatMap((l) => l.prs.map((p) => ({ ...p, date: l.date }))).slice(0, 8), [sorted]);
  return (
    <StackScreen title="History & records">
      {logs.length === 0 ? <EmptyState emoji="🏋️" title="No workouts yet" body="Finish a session and it will be saved here with sets, weights and records." action="Go to Workout" onAction={() => router.replace('/(tabs)/workout')} /> : (
        <>
          <ConsistencyChart today={today} />
          <View style={{ height: 12 }} />
          <StrengthProgress />
          {prs.length > 0 && (
            <>
              <SectionHeader title="🏆 Recent personal records" />
              <Card>
                {prs.map((p, i) => <Text key={i} style={{ paddingVertical: 4 }}>{formatDate(p.date)} · {EXERCISE_BY_ID[p.exerciseId].name}: {p.kind === 'weight' ? `${p.value} kg` : p.kind === 'reps' ? `${p.value} reps` : `${p.value} s`}</Text>)}
              </Card>
            </>
          )}
          <SectionHeader title="Sessions" />
          {sorted.map((l) => {
            const st = sessionStats(l.steps);
            const isOpen = open === l.id;
            return (
              <Card key={l.id} style={{ marginBottom: 10 }}>
                <Pressable accessibilityRole="button" accessibilityLabel={`${l.title} on ${l.date}`} onPress={() => setOpen(isOpen ? null : l.id)}>
                  <Row style={{ justifyContent: 'space-between' }}>
                    <View style={{ flex: 1 }}>
                      <Text variant="heading" style={{ fontSize: 15 }}>{l.title}{l.status === 'stopped' ? ' (stopped)' : ''}</Text>
                      <Text variant="caption" muted>{formatDate(l.date)} · {mmss(l.durationSec)} · {st.doneSets}/{st.totalSets} sets · ~{l.kcalEstimate} kcal (est.)</Text>
                    </View>
                    <Text color={colors.textFaint}>{isOpen ? '▲' : '▼'}</Text>
                  </Row>
                </Pressable>
                {isOpen && (
                  <View style={{ marginTop: 8 }}>
                    {l.steps.filter((s) => s.phase === 'main' && !s.skipped).map((s) => (
                      <Text key={s.id} variant="caption" style={{ marginTop: 4 }}>{EXERCISE_BY_ID[s.exerciseId].name}: {s.sets.filter((x) => x.done).map((x) => (s.mode === 'reps' ? `${x.reps ?? x.target}${x.weightKg ? `×${x.weightKg}kg` : ''}` : `${x.reps ?? x.target}s`)).join(', ') || '—'}{s.form ? ` (form ${s.form})` : ''}</Text>
                    ))}
                    {l.stopReason && <Text variant="caption" color={colors.warn} style={{ marginTop: 6 }}>Stopped: {l.stopReason}</Text>}
                    <Button small variant="ghost" title="Delete session" onPress={() => Alert.alert('Delete this session?', undefined, [{ text: 'Cancel' }, { text: 'Delete', style: 'destructive', onPress: () => remove(l.id) }])} />
                  </View>
                )}
              </Card>
            );
          })}
        </>
      )}
    </StackScreen>
  );
}
