import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import React, { useMemo, useState } from 'react';
import { Pressable, View } from 'react-native';
import { targetLabel, WeightChips } from '@/components/WorkoutBits';
import { Banner, Button, Card, Row, Screen, SectionHeader, Text } from '@/components/ui';
import { formatDate } from '@/core/dates';
import { PHASE_META, programDay } from '@/core/phases';
import { isDeloadWeek, stageReadiness, stageWeek } from '@/core/stages';
import { nextStage, STAGE_BY_ID } from '@/data/workoutPlan';
import type { PlanStep } from '@/core/types';
import { effectiveStep, estimateDurationMin, buildSteps, suggestProgression } from '@/core/workout';
import { EXERCISE_BY_ID } from '@/data/exercises';
import { useTodayDow, useWeekPlan } from '@/hooks/useFitness';
import { useTodayKey } from '@/hooks/useNutrition';
import { useAppStore } from '@/store/useAppStore';
import { spacing, useTheme } from '@/theme';

const DAY = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const KIND_ICON = { strength: 'barbell', walk: 'walk', recovery: 'leaf', rest: 'moon' } as const;

export default function WorkoutTab() {
  const { colors } = useTheme();
  const today = useTodayKey();
  const todayDow = useTodayDow(today);
  const week = useWeekPlan(today);
  const plan = useAppStore((s) => s.plan);
  const fitness = useAppStore((s) => s.fitness);
  const active = useAppStore((s) => s.activeSession);
  const history = useAppStore((s) => s.workoutLogs);
  const startWorkout = useAppStore((s) => s.startWorkout);
  const setPref = useAppStore((s) => s.setExercisePref);
  const [dow, setDow] = useState(todayDow);
  const day = week.days.find((d) => d.dow === dow)!;
  const stage = STAGE_BY_ID[fitness.stageId];
  const sw = stageWeek(fitness.stageStart, today);
  const deload = isDeloadWeek(sw);
  const setStage = useAppStore((s) => s.setStage);
  const [tips, setTips] = useState(false);

  const steps = useMemo(() => buildSteps(day, fitness.prefs, { gentle: fitness.gentleMode, deload }), [day, fitness, deload]);
  const minutes = day.kind === 'rest' ? 0 : estimateDurationMin(steps);
  const completed = useMemo(() => history.filter((h) => h.status === 'completed'), [history]);
  const readiness = useMemo(() => stageReadiness(fitness.stageId, fitness.stageStart, history, today), [fitness.stageId, fitness.stageStart, history, today]);
  const upNext = nextStage(fitness.stageId);

  const start = () => {
    if (active) { router.push('/workout/session'); return; }
    if (startWorkout(day.dow)) router.push('/workout/session');
  };

  const row = (s: PlanStep, phase: 'warmup' | 'main' | 'cooldown') => {
    const ex = EXERCISE_BY_ID[s.exerciseId];
    const e = effectiveStep(s, fitness.prefs, { gentle: fitness.gentleMode, deload, phase });
    const val = ex.mode === 'reps' ? (e.reps ?? 10) : (e.seconds ?? 30);
    const hasWeights = ex.weightOptions.length > 1 && phase === 'main';
    const advice = phase === 'main' ? suggestProgression(ex.id, completed, { reps: e.reps, seconds: e.seconds, weightKg: e.weightKg }) : null;
    return (
      <View key={`${phase}-${s.exerciseId}-${s.sets}`} style={{ paddingVertical: 10, borderTopWidth: 1, borderTopColor: colors.border }}>
        <Pressable accessibilityRole="button" accessibilityLabel={`${ex.name}, details`} onPress={() => router.push({ pathname: '/workout/exercise/[id]', params: { id: ex.id } })}>
          <Row style={{ gap: 10 }}>
            <Text style={{ fontSize: 22, width: 30 }}>{ex.emoji}</Text>
            <View style={{ flex: 1 }}>
              <Text variant="heading" style={{ fontSize: 15 }}>{ex.name}</Text>
              <Text variant="caption" muted>{targetLabel(ex.mode, e.sets, val, ex.perSide)}{ex.mode === 'reps' && e.weightKg > 0 ? ` · ${e.weightKg} kg${ex.oneDumbbell ? '' : ' each'}` : ''}{phase === 'main' && e.restSec ? ` · rest ${e.restSec}s` : ''}</Text>
            </View>
            <Ionicons name="chevron-forward" size={16} color={colors.textFaint} />
          </Row>
        </Pressable>
        {hasWeights && <View style={{ marginTop: 8, marginLeft: 40 }}><WeightChips options={ex.weightOptions} value={e.weightKg} oneDumbbell={ex.oneDumbbell} onChange={(kg) => setPref(ex.id, { ...fitness.prefs[ex.id], weightKg: kg })} /></View>}
        {advice && (
          <View style={{ marginTop: 8, marginLeft: 40 }}>
            <Banner tone={advice.action === 'reduce' ? 'warn' : advice.action === 'hold' ? 'info' : 'ok'} icon={advice.action === 'reduce' ? 'warning' : 'trending-up'}>
              <View style={{ gap: 6 }}>
                <Text variant="caption" muted style={{ fontSize: 13 }}>{advice.text}</Text>
                {advice.next && <Button small variant="secondary" title="Apply suggestion" onPress={() => setPref(ex.id, { ...fitness.prefs[ex.id], ...advice.next })} />}
              </View>
            </Banner>
          </View>
        )}
      </View>
    );
  };

  return (
    <Screen bottomPad={110}>
      <Row style={{ justifyContent: 'space-between' }}>
        <View>
          <Text variant="title">Workout</Text>
          <Text variant="caption" muted>{`${stage.emoji} ${stage.label} · week ${sw}`}{plan ? ` · ${PHASE_META[plan.phase].emoji} ${PHASE_META[plan.phase].label} day ${programDay(plan, today)}` : ''}</Text>
        </View>
        <Pressable accessibilityRole="button" accessibilityLabel="Training plan and phases" onPress={() => router.push('/plan')} style={{ padding: 10, borderRadius: 999, backgroundColor: colors.primarySoft }}>
          <Ionicons name="trending-up" size={20} color={colors.primaryDark} />
        </Pressable>
      </Row>

      {active && (
        <Card style={{ marginTop: spacing.lg, backgroundColor: colors.primary }} onPress={() => router.push('/workout/session')}>
          <Row style={{ gap: 12 }}>
            <Ionicons name="play-circle" size={36} color={colors.onPrimary} />
            <View style={{ flex: 1 }}><Text variant="heading" color={colors.onPrimary}>Workout in progress</Text><Text variant="caption" color={colors.onPrimary}>{active.title} · tap to resume</Text></View>
          </Row>
        </Card>
      )}

      {/* Stage */}
      <Card style={{ marginTop: spacing.lg }}>
        <Row style={{ justifyContent: 'space-between' }}>
          <View style={{ flex: 1, paddingRight: 8 }}>
            <Text variant="label" muted>Stage {['foundation', 'base', 'build', 'strength'].indexOf(stage.id) + 1} of 4</Text>
            <Text variant="title">{stage.emoji} {stage.label}</Text>
          </View>
          <Pressable accessibilityRole="button" accessibilityLabel="Change stage" onPress={() => router.push('/workout/customize')} hitSlop={8}><Text variant="caption" color={colors.primary} style={{ fontWeight: '700' }}>Change</Text></Pressable>
        </Row>
        <Text style={{ marginTop: 6 }}>{stage.blurb}</Text>
        <Text variant="caption" muted style={{ marginTop: 6 }}>How it should feel: {stage.effort}</Text>
        {upNext && (
          <View style={{ marginTop: 12 }}>
            {readiness.ready ? (
              <Banner tone="ok" icon="trending-up">
                <View style={{ gap: 6 }}>
                  <Text variant="caption" muted style={{ fontSize: 13.5 }}>You've been consistent. You're ready for <Text variant="caption" style={{ fontWeight: '800' }}>{upNext.label}</Text> whenever you want. Moving up is your choice.</Text>
                  <Button small title={`Move up to ${upNext.label}`} onPress={() => setStage(upNext.id)} />
                </View>
              </Banner>
            ) : (
              <Text variant="caption" muted>Next: {upNext.label}. {readiness.reasons.join(' ')}</Text>
            )}
          </View>
        )}
      </Card>

      {/* Week strip */}
      <Row style={{ justifyContent: 'space-between', marginTop: spacing.lg }}>
        {week.days.map((d, i) => {
          const sel = d.dow === dow;
          return (
            <Pressable key={d.dow} accessibilityRole="button" accessibilityState={{ selected: sel }} accessibilityLabel={`${DAY[i]}: ${d.title}${d.done ? ', completed' : ''}`} onPress={() => setDow(d.dow)}
              style={{ width: 44, alignItems: 'center', paddingVertical: 8, borderRadius: 16, backgroundColor: sel ? colors.primary : colors.card, borderWidth: d.isToday && !sel ? 1.5 : 0, borderColor: colors.primary }}>
              <Text variant="caption" color={sel ? colors.onPrimary : colors.textMuted} style={{ fontWeight: '700' }}>{DAY[i]}</Text>
              <Ionicons name={d.done ? 'checkmark-circle' : KIND_ICON[d.kind]} size={20} color={sel ? colors.onPrimary : d.done ? colors.primary : colors.textFaint} style={{ marginTop: 4 }} />
            </Pressable>
          );
        })}
      </Row>
      <Text variant="caption" muted style={{ marginTop: 8 }}>This week: {week.done} of {week.planned} workouts done</Text>

      {/* Selected day */}
      <Card style={{ marginTop: spacing.md }}>
        <Row style={{ justifyContent: 'space-between' }}>
          <View style={{ flex: 1 }}>
            <Text variant="label" muted>{day.isToday ? 'Today' : formatDate(day.date)}</Text>
            <Text variant="title">{day.title}</Text>
            <Text variant="caption" muted>{day.summary}</Text>
          </View>
          {day.kind !== 'rest' && <View style={{ alignItems: 'flex-end' }}><Text variant="heading">~{minutes}</Text><Text variant="caption" muted>min</Text></View>}
        </Row>

        {day.kind === 'rest' ? (
          <View style={{ marginTop: 14 }}><Banner tone="ok" icon="moon">Rest is part of the plan. Sleep well, eat enough protein and stay hydrated. A gentle walk is fine if you want one.</Banner></View>
        ) : (
          <>
            {deload && day.kind === 'strength' && <View style={{ marginTop: 12 }}><Banner tone="info" icon="battery-charging">Deload week: one set fewer on each exercise so your body can recover and adapt. This is part of getting stronger.</Banner></View>}
            <Text variant="label" muted style={{ marginTop: 16 }}>Warm-up</Text>
            {day.warmup.map((s) => row(s, 'warmup'))}
            <Text variant="label" muted style={{ marginTop: 16 }}>Main</Text>
            {day.main.map((s) => row(s, 'main'))}
            <Text variant="label" muted style={{ marginTop: 16 }}>Cool-down</Text>
            {day.cooldown.map((s) => row(s, 'cooldown'))}
            <View style={{ marginTop: 16 }}>
              <Button title={active ? 'Resume workout' : day.done ? 'Do it again' : 'Start workout'} icon="play" onPress={start} />
              {day.done && <Text variant="caption" muted style={{ marginTop: 6, textAlign: 'center' }}>✓ Completed on {formatDate(day.date)}</Text>}
            </View>
          </>
        )}
      </Card>

      <View style={{ marginTop: spacing.md }}>
        <Banner tone="warn" icon="medkit">Stop and rest if you feel dizzy, faint or unwell, or if something hurts. If you have a heart, joint or other medical condition (or are unsure), check with a doctor before intense exercise. Progress only when your form is solid.</Banner>
      </View>

      <Card style={{ marginTop: spacing.md }}>
        <Text variant="heading">Not feeling your best today?</Text>
        <Text variant="caption" muted style={{ marginTop: 4 }}>Low energy, a mild cold, a rough night? Swap today for a gentle 10-minute walk and stretching instead of skipping everything. With a fever, chest symptoms or body aches, just rest.</Text>
        <View style={{ marginTop: 10 }}><Button small variant="secondary" icon="leaf" title={active ? 'Finish your current workout first' : 'Do a gentle session instead'} disabled={!!active} onPress={() => { if (startWorkout(undefined, { gentle: true })) router.push('/workout/session'); }} /></View>
        <Pressable accessibilityRole="button" onPress={() => setTips(!tips)} style={{ marginTop: 12 }}><Text variant="caption" color={colors.primary} style={{ fontWeight: '700', fontSize: 14 }}>{tips ? 'Hide tips ▲' : 'Training with low energy or low immunity ▼'}</Text></Pressable>
        {tips && (
          <View style={{ marginTop: 8, gap: 6 }}>
            {[
              'Steady and moderate beats hard and exhausting. Very hard training on top of poor sleep or under-eating can leave you more run-down. Aim for effort 5–6 out of 10.',
              'Sleep 7–9 hours, eat enough protein every day (eggs, chicken, dal, chana, curd) and include fruit and vegetables. Don’t crash-diet while rebuilding.',
              'Stay hydrated and keep up the daily walking. It helps energy and recovery.',
              'Rest completely with a fever, chest symptoms or body aches. For a mild head cold with no fever, an easy walk is fine if you feel up to it. Ease back in after being ill.',
              'If you often feel weak or get infections, ask a doctor whether tests make sense (for example vitamin D, B12, iron or thyroid). This app can’t diagnose causes.',
            ].map((t, i) => <Row key={i} style={{ alignItems: 'flex-start', gap: 8 }}><Text muted style={{ width: 14 }}>•</Text><Text variant="caption" style={{ flex: 1, fontSize: 13.5, lineHeight: 19 }}>{t}</Text></Row>)}
          </View>
        )}
      </Card>

      <SectionHeader title="Tools" />
      <Row style={{ gap: spacing.md, alignItems: 'stretch' }}>
        {[
          { icon: 'walk', label: 'Walkpad tracker', sub: 'Sessions & step goal', to: '/walk' },
          { icon: 'book', label: 'Exercise library', sub: 'Instructions & form', to: '/workout/library' },
        ].map((t) => (
          <Card key={t.label} style={{ flex: 1 }} onPress={() => router.push(t.to as never)}>
            <Ionicons name={t.icon as 'walk'} size={26} color={colors.primary} /><Text variant="heading" style={{ marginTop: 6, fontSize: 15 }}>{t.label}</Text><Text variant="caption" muted>{t.sub}</Text>
          </Card>
        ))}
      </Row>
      <Row style={{ gap: spacing.md, alignItems: 'stretch', marginTop: spacing.md }}>
        {[
          { icon: 'time', label: 'History & PRs', sub: `${completed.length} workouts`, to: '/workout/history' },
          { icon: 'options', label: 'Customize', sub: 'Sets, reps, weights', to: '/workout/customize' },
        ].map((t) => (
          <Card key={t.label} style={{ flex: 1 }} onPress={() => router.push(t.to as never)}>
            <Ionicons name={t.icon as 'time'} size={26} color={colors.primary} /><Text variant="heading" style={{ marginTop: 6, fontSize: 15 }}>{t.label}</Text><Text variant="caption" muted>{t.sub}</Text>
          </Card>
        ))}
      </Row>
    </Screen>
  );
}
