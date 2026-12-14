import { router } from 'expo-router';
import React from 'react';
import { View } from 'react-native';
import { Banner, Button, Card, Row, Stepper, Text } from '@/components/ui';
import { targetLabel } from '@/components/WorkoutBits';
import type { SessionStep, WorkoutLog } from '@/core/types';
import { EXERCISE_BY_ID } from '@/data/exercises';
import { sessionStats, volumeLoad } from '@/core/workout';
import { useTheme } from '@/theme';

export const mmss = (sec: number) => `${Math.floor(sec / 60)}:${String(Math.max(0, Math.floor(sec % 60))).padStart(2, '0')}`;

export function RestCard({ remaining, onAdd, onSkip }: { remaining: number; onAdd: () => void; onSkip: () => void }) {
  const { colors } = useTheme();
  return (
    <Card style={{ backgroundColor: colors.primarySoft, alignItems: 'center' }}>
      <Text variant="label" color={colors.primaryDark}>Rest</Text>
      <Text variant="display" color={colors.primaryDark} accessibilityLiveRegion="polite" accessibilityLabel={`Rest ${remaining} seconds remaining`}>{mmss(remaining)}</Text>
      <Row style={{ gap: 10, marginTop: 8 }}>
        <Button small variant="secondary" title="+15 s" onPress={onAdd} />
        <Button small title="Skip rest" onPress={onSkip} />
      </Row>
    </Card>
  );
}

export function SetRow({ index, set, mode, perSide, holdRemaining, disabled, onReps, onComplete, onUndo, onStartHold, onStopHold }: {
  index: number; set: SessionStep['sets'][number]; mode: 'reps' | 'timed'; perSide?: boolean; holdRemaining: number | null; disabled: boolean;
  onReps: (n: number) => void; onComplete: () => void; onUndo: () => void; onStartHold: () => void; onStopHold: () => void;
}) {
  const { colors } = useTheme();
  const done = set.done;
  return (
    <Row style={{ justifyContent: 'space-between', paddingVertical: 10, borderTopWidth: index ? 1 : 0, borderTopColor: colors.border, gap: 8 }}>
      <View style={{ width: 52 }}>
        <Text variant="heading" style={{ fontSize: 15 }}>Set {index + 1}</Text>
        <Text variant="caption" muted>{mode === 'reps' ? `${set.target} reps` : `${set.target} s`}{perSide ? ' /side' : ''}</Text>
      </View>
      {mode === 'reps' ? (
        <View style={{ opacity: done ? 0.6 : 1 }}>
          <Stepper value={set.reps ?? set.target} min={0} max={60} onChange={onReps} />
        </View>
      ) : (
        <Text variant="title" color={holdRemaining != null ? colors.primary : colors.textMuted}>{holdRemaining != null ? mmss(holdRemaining) : done ? mmss(set.reps ?? set.target) : mmss(set.target)}</Text>
      )}
      {done ? (
        <Button small variant="secondary" icon="checkmark" title="Done" onPress={onUndo} disabled={disabled} />
      ) : mode === 'timed' ? (
        holdRemaining != null ? <Button small title="Done" onPress={onStopHold} disabled={disabled} /> : <Button small icon="timer" title="Start" onPress={onStartHold} disabled={disabled} />
      ) : (
        <Button small title="Complete" onPress={onComplete} disabled={disabled} />
      )}
    </Row>
  );
}

export function FormRater({ value, onChange }: { value?: 'good' | 'ok' | 'poor'; onChange: (v: 'good' | 'ok' | 'poor') => void }) {
  const { colors } = useTheme();
  const opts: { v: 'good' | 'ok' | 'poor'; label: string; color: string }[] = [
    { v: 'good', label: '👍 Solid', color: colors.primary }, { v: 'ok', label: '😐 OK', color: colors.warn }, { v: 'poor', label: '👎 Shaky', color: colors.danger },
  ];
  return (
    <View style={{ marginTop: 10 }}>
      <Text variant="caption" muted style={{ marginBottom: 6 }}>How was your form? (progression only unlocks after solid sessions)</Text>
      <Row style={{ gap: 8 }}>
        {opts.map((o) => (
          <Button key={o.v} small variant={value === o.v ? 'primary' : 'secondary'} title={o.label} onPress={() => onChange(o.v)} style={{ flex: 1 }} />
        ))}
      </Row>
    </View>
  );
}

export function SessionSummary({ log }: { log: WorkoutLog }) {
  const { colors } = useTheme();
  const stats = sessionStats(log.steps);
  const unwell = log.status === 'stopped';
  const mains = log.steps.filter((s) => s.phase === 'main' && !s.skipped && s.sets.some((x) => x.done));
  return (
    <View style={{ gap: 14 }}>
      <Card style={{ alignItems: 'center' }}>
        <Text style={{ fontSize: 44 }}>{unwell ? '🛑' : '🎉'}</Text>
        <Text variant="title">{unwell ? 'Workout stopped' : 'Workout complete'}</Text>
        <Text muted>{log.title}</Text>
      </Card>
      {unwell && (
        <Banner tone="warn" icon="medkit">Good call stopping. Sit down, sip water and rest. If dizziness, chest pain, unusual breathlessness or weakness continues or returns, seek medical advice before training again. Your partial session was saved.</Banner>
      )}
      <Row style={{ gap: 10 }}>
        <Card style={{ flex: 1, alignItems: 'center', padding: 12 }}><Text variant="title">{mmss(log.durationSec)}</Text><Text variant="caption" muted>duration</Text></Card>
        <Card style={{ flex: 1, alignItems: 'center', padding: 12 }}><Text variant="title">~{log.kcalEstimate}</Text><Text variant="caption" muted>kcal (est.)</Text></Card>
      </Row>
      <Row style={{ gap: 10 }}>
        <Card style={{ flex: 1, alignItems: 'center', padding: 12 }}><Text variant="title">{stats.exercisesDone}/{stats.exercisesTotal}</Text><Text variant="caption" muted>exercises</Text></Card>
        <Card style={{ flex: 1, alignItems: 'center', padding: 12 }}><Text variant="title">{stats.doneSets}/{stats.totalSets}</Text><Text variant="caption" muted>sets</Text></Card>
      </Row>
      <Text variant="caption" muted>Calories are an estimate (±30%) from typical energy costs and your weight, not a measurement.</Text>

      {log.prs.length > 0 && (
        <Card>
          <Text variant="heading">🏆 Personal records</Text>
          {log.prs.map((p, i) => (
            <Text key={i} style={{ marginTop: 6 }}>{EXERCISE_BY_ID[p.exerciseId].name}: {p.kind === 'weight' ? `${p.value} kg (heaviest yet)` : p.kind === 'reps' ? `${p.value} reps (most at this weight)` : `${p.value} s hold (longest)`}</Text>
          ))}
        </Card>
      )}

      {mains.length > 0 && (
        <Card>
          <Text variant="heading">Sets & weights</Text>
          {mains.map((s) => {
            const ex = EXERCISE_BY_ID[s.exerciseId];
            const done = s.sets.filter((x) => x.done);
            return (
              <View key={s.id} style={{ marginTop: 10 }}>
                <Text style={{ fontWeight: '700' }}>{ex.emoji} {ex.name}{s.form ? ` · form ${s.form}` : ''}</Text>
                <Text variant="caption" muted>{done.map((x) => (s.mode === 'reps' ? `${x.reps ?? x.target}${x.weightKg ? ` × ${x.weightKg} kg` : ''}` : `${x.reps ?? x.target} s`)).join('  ·  ')}</Text>
              </View>
            );
          })}
          <Text variant="caption" muted style={{ marginTop: 10 }}>Volume lifted: {Math.round(volumeLoad(log.steps))} kg total</Text>
        </Card>
      )}
      <Button title="Done" icon="checkmark" onPress={() => router.replace('/(tabs)/workout')} />
      <Button variant="ghost" title="View history" onPress={() => router.replace('/workout/history')} />
    </View>
  );
}

export { targetLabel };
