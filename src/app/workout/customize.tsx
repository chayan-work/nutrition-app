import React from 'react';
import { View } from 'react-native';
import { WeightChips } from '@/components/WorkoutBits';
import { Banner, Button, Card, Row, StackScreen, Stepper, Text } from '@/components/ui';
import { Alert } from 'react-native';
import { GENTLE_MAX_SETS, effectiveStep } from '@/core/workout';
import { isDeloadWeek, stageWeek } from '@/core/stages';
import { EXERCISE_BY_ID } from '@/data/exercises';
import { STAGES, STAGE_BY_ID, stageDays } from '@/data/workoutPlan';
import { useTodayKey } from '@/hooks/useNutrition';
import { useAppStore } from '@/store/useAppStore';
import { useTheme } from '@/theme';

export default function Customize() {
  const { colors } = useTheme();
  const today = useTodayKey();
  const fitness = useAppStore((s) => s.fitness);
  const plan = useAppStore((s) => s.plan);
  const setFitness = useAppStore((s) => s.setFitness);
  const setPref = useAppStore((s) => s.setExercisePref);
  const sw = stageWeek(fitness.stageStart, today);
  const deload = isDeloadWeek(sw);
  const setStage = useAppStore((st) => st.setStage);
  const resetPlan = useAppStore((st) => st.resetWorkoutPlan);
  const seen = new Set<string>();
  const mains = stageDays(fitness.stageId).flatMap((d) => d.main.map((s) => ({ day: d.title, s }))).filter(({ s }) => (seen.has(s.exerciseId) ? false : (seen.add(s.exerciseId), true)));

  return (
    <StackScreen title="Customize workouts">
      <Text variant="label" muted style={{ marginBottom: 8 }}>Training stage</Text>
      {STAGES.map((st, i) => {
        const cur = st.id === fitness.stageId;
        return (
          <Card key={st.id} style={{ marginBottom: 8, padding: 12, borderWidth: cur ? 2 : 0, borderColor: colors.primary }}>
            <Row style={{ justifyContent: 'space-between' }}>
              <View style={{ flex: 1, paddingRight: 8 }}>
                <Text variant="heading" style={{ fontSize: 15 }}>{st.emoji} {i + 1}. {st.label}{cur ? ` · week ${sw}` : ''}</Text>
                <Text variant="caption" muted>{st.days.filter((d) => d.kind === 'strength').length} strength days · {st.minWeeks ? `about ${st.minWeeks}+ weeks` : 'ongoing'}</Text>
              </View>
              {!cur && <Button small variant="secondary" title="Switch" onPress={() => Alert.alert(`Switch to ${st.label}?`, i < STAGES.findIndex((x) => x.id === fitness.stageId) ? 'Going back to an easier stage is always fine.' : 'Only move up when the current stage feels easy and your form is solid.', [{ text: 'Cancel' }, { text: 'Switch', onPress: () => setStage(st.id) }])} />}
            </Row>
          </Card>
        );
      })}
      <Text variant="caption" muted style={{ marginBottom: 6 }}>Every 4th week of a stage is a deload week (one set fewer){deload ? '. This is one now.' : '.'} Stages never change automatically.</Text>
      <Card style={{ marginTop: 6 }}>
        <Row style={{ justifyContent: 'space-between' }}>
          <View style={{ flex: 1, paddingRight: 10 }}><Text variant="heading">Gentle mode</Text><Text variant="caption" muted>Caps strength exercises at {GENTLE_MAX_SETS} sets in any stage. Handy during a low-energy or recovering-from-illness week.</Text></View>
          <Button small variant={fitness.gentleMode ? 'secondary' : 'primary'} title={fitness.gentleMode ? 'On' : 'Off'} onPress={() => setFitness({ gentleMode: !fitness.gentleMode })} />
        </Row>
      </Card>
      <Card style={{ marginTop: 12 }}>
        <Text variant="heading">Start over</Text>
        <Text variant="caption" muted style={{ marginTop: 4 }}>Resets to Foundation, week 1, clears your custom sets/reps/weights and ends any workout in progress. Your history is kept.</Text>
        <View style={{ marginTop: 10 }}><Button small variant="danger" title="Reset workout plan" onPress={() => Alert.alert('Reset the workout plan?', 'You will start again at Foundation, week 1. Your logged workouts are kept.', [{ text: 'Cancel' }, { text: 'Reset', style: 'destructive', onPress: resetPlan }])} /></View>
      </Card>
      <View style={{ marginTop: 12 }}><Banner tone="info">Changes apply to every future session. Progress weights or reps only when form is solid. The app only suggests progression after two clean sessions.</Banner></View>

      {mains.map(({ day, s }) => {
        const ex = EXERCISE_BY_ID[s.exerciseId];
        const e = effectiveStep(s, fitness.prefs, { gentle: false, deload: false, phase: 'main' });
        const p = fitness.prefs[ex.id] ?? {};
        const edit = (patch: object) => setPref(ex.id, { ...p, ...patch });
        const custom = Object.keys(p).length > 0;
        return (
          <Card key={ex.id} style={{ marginTop: 12 }}>
            <Row style={{ justifyContent: 'space-between' }}>
              <View style={{ flex: 1 }}><Text variant="heading" style={{ fontSize: 15 }}>{ex.emoji} {ex.name}</Text><Text variant="caption" muted>{day}</Text></View>
              {custom && <Button small variant="ghost" title="Reset" onPress={() => setPref(ex.id, null)} />}
            </Row>
            <Row style={{ justifyContent: 'space-between', marginTop: 10 }}><Text>Sets</Text><Stepper value={e.sets} min={1} max={6} onChange={(n) => edit({ sets: n })} /></Row>
            {ex.mode === 'reps'
              ? <Row style={{ justifyContent: 'space-between', marginTop: 8 }}><Text>Reps{ex.perSide ? ' / side' : ''}</Text><Stepper value={e.reps ?? 10} min={4} max={30} onChange={(n) => edit({ reps: n })} /></Row>
              : <Row style={{ justifyContent: 'space-between', marginTop: 8 }}><Text>Seconds</Text><Stepper value={e.seconds ?? 30} min={10} max={90} step={5} onChange={(n) => edit({ seconds: n })} /></Row>}
            <Row style={{ justifyContent: 'space-between', marginTop: 8 }}><Text>Rest (s)</Text><Stepper value={e.restSec} min={15} max={180} step={15} onChange={(n) => edit({ restSec: n })} /></Row>
            {ex.weightOptions.length > 1 && <View style={{ marginTop: 10 }}><Text variant="caption" muted style={{ marginBottom: 6 }}>Dumbbell weight</Text><WeightChips options={ex.weightOptions} value={e.weightKg} oneDumbbell={ex.oneDumbbell} onChange={(kg) => edit({ weightKg: kg })} /></View>}
          </Card>
        );
      })}
      <Text variant="caption" muted style={{ marginTop: 14, color: colors.textMuted }}>Walkpad settings (incline support, speed, step goal) are on the Walkpad tracker screen.</Text>
    </StackScreen>
  );
}
