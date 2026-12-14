import * as Haptics from 'expo-haptics';
import { router } from 'expo-router';
import React, { useEffect, useRef, useState } from 'react';
import { Alert, Platform, Pressable, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { Banner, Button, Card, EmptyState, ProgressBar, Row, StackScreen, Text } from '@/components/ui';
import { ExerciseDetails, WeightChips, targetLabel } from '@/components/WorkoutBits';
import { ExerciseAnimation } from '@/components/ExerciseAnimation';
import type { WorkoutLog } from '@/core/types';
import { elapsedMs, sessionStats } from '@/core/workout';
import { EXERCISE_BY_ID } from '@/data/exercises';
import { FormRater, RestCard, SessionSummary, SetRow, mmss } from '@/features/workout/SessionParts';
import { useNow } from '@/hooks/useFitness';
import { useAppStore } from '@/store/useAppStore';
import { spacing, useTheme } from '@/theme';

const buzz = () => { if (Platform.OS !== 'web') void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success); };

export default function Session() {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const session = useAppStore((s) => s.activeSession);
  const patch = useAppStore((s) => s.patchSession);
  const finishWorkout = useAppStore((s) => s.finishWorkout);
  const discardSession = useAppStore((s) => s.discardSession);
  const setPref = useAppStore((s) => s.setExercisePref);
  const prefs = useAppStore((s) => s.fitness.prefs);
  const [summary, setSummary] = useState<WorkoutLog | null>(null);
  const [showInfo, setShowInfo] = useState(false);
  const paused = session?.pausedAt != null;
  const now = useNow(250, !!session && !paused);
  const restWasActive = useRef(false);

  const restRemaining = session?.restEndsAt ? Math.max(0, Math.ceil((session.restEndsAt - (session.pausedAt ?? now)) / 1000)) : 0;
  const holdRemaining = session?.holdEndsAt ? Math.max(0, Math.ceil((session.holdEndsAt - (session.pausedAt ?? now)) / 1000)) : null;

  // end of rest / end of a timed set
  useEffect(() => {
    if (!session || paused) return;
    if (session.restEndsAt && now >= session.restEndsAt) { patch((s) => ({ ...s, restEndsAt: null })); buzz(); }
    restWasActive.current = !!session.restEndsAt;
    if (session.holdEndsAt && now >= session.holdEndsAt && session.holdSet != null) {
      const idx = session.stepIndex, si = session.holdSet;
      patch((s) => ({ ...s, holdEndsAt: null, holdSet: null, steps: s.steps.map((st, i) => (i === idx ? { ...st, sets: st.sets.map((x, j) => (j === si ? { ...x, done: true, reps: x.target } : x)) } : st)) }));
      buzz();
    }
  }, [now, session, paused, patch]);

  if (summary) return <StackScreen title="Summary"><SessionSummary log={summary} /></StackScreen>;
  if (!session) return <StackScreen title="Workout"><EmptyState emoji="🏋️" title="No workout in progress" action="Back to Workout" onAction={() => router.replace('/(tabs)/workout')} /></StackScreen>;

  const step = session.steps[session.stepIndex];
  const ex = EXERCISE_BY_ID[step.exerciseId];
  const stats = sessionStats(session.steps);
  const elapsed = Math.floor(elapsedMs(session, now) / 1000);
  const last = session.stepIndex === session.steps.length - 1;
  const allDone = step.sets.every((x) => x.done);
  const weight = step.sets.find((x) => !x.done)?.weightKg ?? step.sets[0]?.weightKg ?? 0;
  const PHASE = { warmup: 'Warm-up', main: 'Main set', cooldown: 'Cool-down' }[step.phase];

  const updateStep = (fn: (s: typeof step) => typeof step) => patch((s) => ({ ...s, steps: s.steps.map((st, i) => (i === s.stepIndex ? fn(st) : st)) }));
  const go = (delta: number) => patch((s) => ({ ...s, stepIndex: Math.max(0, Math.min(s.steps.length - 1, s.stepIndex + delta)), restEndsAt: null, holdEndsAt: null, holdSet: null }));

  const pause = () => patch((s) => ({ ...s, pausedAt: Date.now() }));
  const resume = () => patch((s) => {
    const gap = Date.now() - (s.pausedAt ?? Date.now());
    return { ...s, pausedAt: null, pausedTotalMs: s.pausedTotalMs + gap, restEndsAt: s.restEndsAt ? s.restEndsAt + gap : null, holdEndsAt: s.holdEndsAt ? s.holdEndsAt + gap : null };
  });

  const completeSet = (i: number) => {
    updateStep((st) => ({ ...st, sets: st.sets.map((x, j) => (j === i ? { ...x, done: true, reps: x.reps ?? x.target } : x)) }));
    const remainingSets = step.sets.filter((x, j) => j !== i && !x.done).length;
    if (remainingSets > 0 && step.restSec > 0) patch((s) => ({ ...s, restEndsAt: Date.now() + step.restSec * 1000 }));
    else patch((s) => ({ ...s, restEndsAt: null }));
  };
  const startHold = (i: number) => patch((s) => ({ ...s, holdSet: i, holdEndsAt: Date.now() + step.sets[i].target * 1000 }));
  const stopHold = (i: number) => {
    const spent = Math.max(1, step.sets[i].target - (holdRemaining ?? 0));
    updateStep((st) => ({ ...st, sets: st.sets.map((x, j) => (j === i ? { ...x, done: true, reps: spent } : x)) }));
    patch((s) => ({ ...s, holdEndsAt: null, holdSet: null, restEndsAt: step.restSec > 0 && step.sets.some((x, j) => j !== i && !x.done) ? Date.now() + step.restSec * 1000 : null }));
  };

  const finish = (early: boolean) => {
    const doIt = () => { const log = finishWorkout(stats.doneSets > 0 ? 'completed' : 'stopped', stats.doneSets > 0 ? undefined : 'ended with no sets completed'); if (log) setSummary(log); };
    if (stats.doneSets === 0) { Alert.alert('Nothing completed yet', 'Discard this workout?', [{ text: 'Keep going' }, { text: 'Discard', style: 'destructive', onPress: () => { discardSession(); router.replace('/(tabs)/workout'); } }]); return; }
    if (early && stats.pct < 1) Alert.alert('Finish now?', `${stats.doneSets} of ${stats.totalSets} sets done. Everything you completed will be saved.`, [{ text: 'Keep going' }, { text: 'Finish', onPress: doIt }]);
    else doIt();
  };

  const stopUnwell = () => Alert.alert('Stop because you feel unwell?', 'Dizzy, weak, nauseous, short of breath or in pain? Stopping is the right call. Your progress so far will be saved.', [
    { text: 'Keep going' },
    { text: 'Stop workout', style: 'destructive', onPress: () => { const log = finishWorkout('stopped', 'felt dizzy, weak or unwell'); if (log) setSummary(log); } },
  ]);

  const leave = () => { if (!paused) pause(); router.back(); };

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <View style={{ paddingTop: insets.top + 6, paddingHorizontal: 12, paddingBottom: 10, borderBottomWidth: 1, borderBottomColor: colors.border }}>
        <Row style={{ justifyContent: 'space-between' }}>
          <Pressable accessibilityRole="button" accessibilityLabel="Leave workout (progress is saved)" onPress={leave} hitSlop={10}><Ionicons name="chevron-down" size={28} color={colors.text} /></Pressable>
          <View style={{ alignItems: 'center' }}>
            <Text variant="heading">{session.title}</Text>
            <Text variant="caption" muted>{mmss(elapsed)}{paused ? ' · paused' : ''}</Text>
          </View>
          <Button small variant={paused ? 'primary' : 'secondary'} icon={paused ? 'play' : 'pause'} title={paused ? 'Resume' : 'Pause'} onPress={paused ? resume : pause} />
        </Row>
        <View style={{ marginTop: 10 }}><ProgressBar value={stats.pct} label="Workout progress" /></View>
        <Text variant="caption" muted style={{ marginTop: 4 }}>{stats.doneSets}/{stats.totalSets} sets · exercise {session.stepIndex + 1} of {session.steps.length}</Text>
      </View>

      <ScrollView contentContainerStyle={{ padding: spacing.lg, paddingBottom: 60, gap: 12 }} keyboardShouldPersistTaps="handled">
        {paused && <Banner tone="info" icon="pause-circle">Workout paused. Timers are stopped. Tap Resume when you are ready.</Banner>}
        {!paused && restRemaining > 0 && (
          <RestCard remaining={restRemaining} onAdd={() => patch((s) => ({ ...s, restEndsAt: (s.restEndsAt ?? Date.now()) + 15000 }))} onSkip={() => patch((s) => ({ ...s, restEndsAt: null }))} />
        )}

        <Card>
          <Text variant="label" color={colors.primary}>{PHASE}</Text>
          <Row style={{ gap: 10, marginTop: 4 }}>
            <Text style={{ fontSize: 34 }}>{ex.emoji}</Text>
            <View style={{ flex: 1 }}>
              <Text variant="title">{ex.name}</Text>
              <Text variant="caption" muted>{ex.muscles.join(' · ')}</Text>
            </View>
          </Row>
          <View style={{ marginTop: 10 }}><ExerciseAnimation key={ex.id} exerciseId={ex.id} weightKg={weight} height={150} /></View>
          <Text style={{ marginTop: 8, fontWeight: '700' }}>{targetLabel(step.mode, step.sets.length, step.sets[0].target, ex.perSide)}{step.restSec ? ` · rest ${step.restSec}s` : ''}</Text>

          {step.mode === 'reps' && ex.weightOptions.length > 1 && step.phase === 'main' && (
            <View style={{ marginTop: 10 }}>
              <Text variant="caption" muted style={{ marginBottom: 6 }}>Dumbbell weight (applies to remaining sets)</Text>
              <WeightChips options={ex.weightOptions} value={weight} oneDumbbell={ex.oneDumbbell}
                onChange={(kg) => { updateStep((st) => ({ ...st, sets: st.sets.map((x) => (x.done ? x : { ...x, weightKg: kg })) })); setPref(ex.id, { ...prefs[ex.id], weightKg: kg }); }} />
            </View>
          )}

          <Pressable accessibilityRole="button" onPress={() => setShowInfo(!showInfo)} style={{ marginTop: 12 }}>
            <Text variant="caption" color={colors.primary} style={{ fontWeight: '700', fontSize: 14 }}>{showInfo ? 'Hide instructions ▲' : 'Show instructions ▼'}</Text>
          </Pressable>
          {showInfo && <ExerciseDetails ex={ex} animation={false} />}
        </Card>

        <Card style={{ paddingVertical: 4 }}>
          {step.skipped ? <Text muted style={{ padding: 12 }}>Skipped</Text> : step.sets.map((set, i) => (
            <SetRow key={i} index={i} set={set} mode={step.mode} perSide={ex.perSide} disabled={paused}
              holdRemaining={session.holdSet === i ? holdRemaining : null}
              onReps={(n) => updateStep((st) => ({ ...st, sets: st.sets.map((x, j) => (j === i ? { ...x, reps: n } : x)) }))}
              onComplete={() => completeSet(i)}
              onUndo={() => updateStep((st) => ({ ...st, sets: st.sets.map((x, j) => (j === i ? { ...x, done: false, reps: null } : x)) }))}
              onStartHold={() => startHold(i)} onStopHold={() => stopHold(i)} />
          ))}
        </Card>

        {allDone && step.phase === 'main' && step.mode !== 'timed' && <FormRater value={step.form} onChange={(f) => updateStep((st) => ({ ...st, form: f }))} />}
        {allDone && step.phase === 'main' && step.form === 'poor' && <Banner tone="warn">Shaky form is a signal to keep the load the same (or lighter) next time. No progression is suggested until form is solid.</Banner>}

        <Row style={{ gap: 8 }}>
          <Button variant="secondary" title="Back" icon="chevron-back" onPress={() => go(-1)} disabled={session.stepIndex === 0 || paused} style={{ flex: 1 }} />
          {!allDone && <Button variant="ghost" title="Skip" onPress={() => { updateStep((st) => ({ ...st, skipped: true })); if (!last) go(1); }} disabled={paused} style={{ flex: 1 }} />}
          {last ? <Button title="Finish" icon="flag" onPress={() => finish(false)} disabled={paused} style={{ flex: 1.4 }} /> : <Button title="Next" icon="chevron-forward" onPress={() => go(1)} disabled={paused} style={{ flex: 1.4 }} />}
        </Row>
        <Button variant="secondary" small title="Finish workout now" onPress={() => finish(true)} disabled={paused} />
        <Button variant="danger" small icon="medkit" title="I feel dizzy / weak / unwell. Stop" onPress={stopUnwell} />
      </ScrollView>
    </View>
  );
}
