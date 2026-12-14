import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import React, { useMemo } from 'react';
import { Pressable, View, useWindowDimensions } from 'react-native';
import { LineChart, ProgressRing } from '@/components/charts';
import { MacroBars } from '@/components/MacroBars';
import { Banner, Button, Card, EmptyState, ProgressBar, Row, Screen, SectionHeader, Text } from '@/components/ui';
import { addDays, formatDate, mealForHour } from '@/core/dates';
import { forecastGoal, weeklyAverages } from '@/core/forecast';
import { formatVolume, formatWeight, round } from '@/core/units';
import { rankRecipes } from '@/core/recommend';
import { RECIPES } from '@/data/recipes';
import { useDay, useStreak, useTodayKey } from '@/hooks/useNutrition';
import { useStepGoal, useTodayDow, useWeekPlan } from '@/hooks/useFitness';
import { PHASE_META, nextMilestone, programDay, startWeight } from '@/core/phases';
import { buildSteps, estimateDurationMin } from '@/core/workout';
import { isDeloadWeek, stageWeek } from '@/core/stages';
import { useAppStore } from '@/store/useAppStore';
import { MEAL_META, MEAL_ORDER, spacing, useTheme } from '@/theme';

export default function Home() {
  const { colors } = useTheme();
  const { width } = useWindowDimensions();
  const today = useTodayKey();
  const profile = useAppStore((s) => s.profile)!;
  const targets = useAppStore((s) => s.targets)!;
  const units = useAppStore((s) => s.settings.units);
  const weightLogs = useAppStore((s) => s.weightLogs);
  const addWater = useAppStore((s) => s.addWater);
  const day = useDay(today);
  const plan = useAppStore((s) => s.plan);
  const fitness = useAppStore((s) => s.fitness);
  const activeSession = useAppStore((s) => s.activeSession);
  const startWorkout = useAppStore((s) => s.startWorkout);
  const week = useWeekPlan(today);
  const stepGoal = useStepGoal(today);
  const todayDow = useTodayDow(today);
  const todayPlan = week.days.find((d) => d.dow === todayDow)!;
  const workoutMin = useMemo(() => (todayPlan.kind === 'rest' ? 0 : estimateDurationMin(buildSteps(todayPlan, fitness.prefs, { gentle: fitness.gentleMode, deload: isDeloadWeek(stageWeek(fitness.stageStart, today)) }))), [todayPlan, fitness, plan, today]);
  const milestone = useMemo(() => (plan ? nextMilestone(startWeight(plan, weightLogs, profile), profile.targetWeightKg, weightLogs) : null), [plan, weightLogs, profile]);
  const streak = useStreak(today);
  const budget = day.budget!;
  const hour = new Date().getHours();

  const weekly = useMemo(() => weeklyAverages(weightLogs), [weightLogs]);
  const latest = weightLogs[weightLogs.length - 1];
  const forecast = useMemo(() => forecastGoal(weightLogs, profile.targetWeightKg, today), [weightLogs, profile.targetWeightKg, today]);
  const weekDelta = weekly.length >= 2 ? weekly[weekly.length - 1].avgKg - weekly[weekly.length - 2].avgKg : null;

  const ideas = useMemo(
    () => rankRecipes(RECIPES, { profile, meal: mealForHour(hour), remaining: { calories: budget.remaining.calories, protein: budget.remaining.protein } })
      .filter((r) => r.fitsCalories).slice(0, 4),
    [profile, hour, budget.remaining.calories, budget.remaining.protein],
  );

  const remaining = Math.round(budget.remaining.calories);
  const cardW = width - spacing.lg * 2 - spacing.lg * 2;
  const logMeal = mealForHour(hour);

  return (
    <Screen bottomPad={110}>
      <Row style={{ justifyContent: 'space-between' }}>
        <View>
          <Text variant="caption" muted>{new Date().toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long' })}</Text>
          <Text variant="title">Hi {profile.name} 👋</Text>
        </View>
        <Pressable accessibilityRole="button" accessibilityLabel={`${streak.current} day logging streak`} onPress={() => router.push('/(tabs)/food')}
          style={{ flexDirection: 'row', alignItems: 'center', backgroundColor: colors.warnSoft, paddingHorizontal: 12, paddingVertical: 8, borderRadius: 999, gap: 4 }}>
          <Text>🔥</Text><Text variant="heading" color={colors.warn}>{streak.current}</Text>
        </Pressable>
      </Row>

      {/* Calorie budget */}
      <Card delay={0} style={{ marginTop: spacing.lg, alignItems: 'center' }}>
        <ProgressRing value={budget.pct.calories} size={196} stroke={16} label={`Calories ${Math.round(budget.consumed.calories)} of ${targets.calories}`}>
          <Text variant="display" color={remaining < 0 ? colors.danger : colors.text}>{Math.abs(remaining).toLocaleString()}</Text>
          <Text variant="caption" muted>{remaining < 0 ? 'kcal over target' : 'kcal remaining'}</Text>
        </ProgressRing>
        <Row style={{ justifyContent: 'space-around', alignSelf: 'stretch', marginTop: 18 }}>
          {[['Eaten', Math.round(budget.consumed.calories)], ['Target', targets.calories], ['Protein left', `${Math.max(0, Math.round(budget.remaining.protein))} g`]].map(([l, val]) => (
            <View key={l as string} style={{ alignItems: 'center' }}><Text variant="heading">{typeof val === 'number' ? val.toLocaleString() : val}</Text><Text variant="caption" muted>{l}</Text></View>
          ))}
        </Row>
        {budget.over && <View style={{ marginTop: 14, alignSelf: 'stretch' }}><Banner tone="warn">You’re over today’s target. One day barely moves your weekly trend. Just carry on tomorrow.</Banner></View>}
        {day.dayLogs.length === 0 && <View style={{ marginTop: 14, alignSelf: 'stretch' }}><Banner tone="info">Nothing logged yet today. Add your first meal to see your budget update live.</Banner></View>}
      </Card>

      <View style={{ marginTop: spacing.md }}>
        <Button title={`Log ${MEAL_META[logMeal].label.toLowerCase()}`} icon="add-circle" onPress={() => router.push({ pathname: '/food/search', params: { meal: logMeal } })} />
      </View>

      {/* Phase + today's workout */}
      {plan && (
        <Pressable accessibilityRole="button" accessibilityLabel="Open transformation plan" onPress={() => router.push('/plan')} style={{ marginTop: spacing.md, flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          <Text variant="caption" muted>{PHASE_META[plan.phase].emoji} {PHASE_META[plan.phase].label} · day {programDay(plan, today)} of {plan.durationDays}</Text>
          <Ionicons name="chevron-forward" size={14} color={colors.textFaint} />
        </Pressable>
      )}
      <Card style={{ marginTop: spacing.sm }} delay={40}>
        <Row style={{ justifyContent: 'space-between' }}>
          <View style={{ flex: 1 }}>
            <Text variant="label" muted>Today's workout</Text>
            <Text variant="title">{todayPlan.title}</Text>
            <Text variant="caption" muted>{todayPlan.kind === 'rest' ? 'Recovery is part of the plan' : `~${workoutMin} min · ${todayPlan.summary}`}</Text>
          </View>
          <Text style={{ fontSize: 34 }}>{todayPlan.kind === 'rest' ? '😴' : todayPlan.kind === 'strength' ? '🏋️' : '🚶'}</Text>
        </Row>
        {todayPlan.kind !== 'rest' && (
          <View style={{ marginTop: 12 }}>
            {todayPlan.done && !activeSession ? <Text variant="caption" color={colors.primary} style={{ fontWeight: '700', marginBottom: 8 }}>✓ Completed today</Text> : null}
            <Button title={activeSession ? 'Resume workout' : todayPlan.done ? 'Do it again' : 'Start workout'} icon="play" onPress={() => { if (activeSession || startWorkout(todayPlan.dow)) router.push('/workout/session'); }} />
          </View>
        )}
      </Card>

      <Row style={{ gap: spacing.md, marginTop: spacing.md, alignItems: 'stretch' }}>
        <Card style={{ flex: 1 }} onPress={() => router.push('/walk')}>
          <Text variant="label" muted>Walking target</Text>
          <Text variant="title" style={{ marginTop: 4 }}>{day.steps.toLocaleString()}</Text>
          <Text variant="caption" muted style={{ marginBottom: 8 }}>of {stepGoal.goal.toLocaleString()} steps</Text>
          <ProgressBar value={day.steps / stepGoal.goal} color={colors.info} label="Step goal progress" />
        </Card>
        <Card style={{ flex: 1 }} onPress={() => router.push('/plan')}>
          <Text variant="label" muted>Next milestone</Text>
          <Text variant="title" style={{ marginTop: 4 }}>{milestone?.next ? formatWeight(milestone.next.kg, units.weight) : '🎉'}</Text>
          <Text variant="caption" muted>{milestone?.next ? `${milestone.remainingKg} ${units.weight === 'kg' ? 'kg' : 'kg'} to go (weekly avg)` : 'All reached'}</Text>
          <Text variant="caption" muted style={{ marginTop: 6 }}>This week: {week.done}/{week.planned} workouts</Text>
        </Card>
      </Row>

      {/* Macros */}
      <SectionHeader title="Macros" />
      <Card delay={80}><MacroBars budget={budget} /></Card>

      {/* Meals */}
      <SectionHeader title="Today's meals" action="Open diary" onAction={() => router.push('/(tabs)/food')} />
      <Card delay={120} style={{ paddingVertical: 6 }}>
        {MEAL_ORDER.map((m, i) => (
          <Pressable key={m} accessibilityRole="button" accessibilityLabel={`${MEAL_META[m].label}, ${Math.round(day.mealTotals[m].calories)} calories. Add food`}
            onPress={() => router.push({ pathname: '/food/search', params: { meal: m } })}
            style={{ flexDirection: 'row', alignItems: 'center', paddingVertical: 12, borderTopWidth: i ? 1 : 0, borderTopColor: colors.border }}>
            <Text style={{ fontSize: 22, width: 36 }}>{MEAL_META[m].emoji}</Text>
            <View style={{ flex: 1 }}>
              <Text variant="heading" style={{ fontSize: 15 }}>{MEAL_META[m].label}</Text>
              <Text variant="caption" muted>{day.byMeal[m].length ? `${day.byMeal[m].length} item${day.byMeal[m].length > 1 ? 's' : ''} · ${Math.round(day.mealTotals[m].protein)} g protein` : 'Nothing logged'}</Text>
            </View>
            <Text variant="heading" style={{ marginRight: 10 }}>{Math.round(day.mealTotals[m].calories)} <Text variant="caption" muted>kcal</Text></Text>
            <Ionicons name="add-circle" size={26} color={colors.primary} />
          </Pressable>
        ))}
      </Card>

      {/* Water + steps + exercise */}
      <SectionHeader title="Activity" />
      <Row style={{ gap: spacing.md, alignItems: 'stretch' }}>
        <Card style={{ flex: 1 }}>
          <Pressable accessibilityRole="button" accessibilityLabel="Open water tracker" onPress={() => router.push('/water')}>
          <Text variant="label" muted>Water</Text>
          <Text variant="title" style={{ marginTop: 4 }}>{formatVolume(day.waterMl, units.volume)}</Text>
          <Text variant="caption" muted style={{ marginBottom: 8 }}>of {formatVolume(targets.waterMl, units.volume)}</Text>
          <ProgressBar value={day.waterMl / targets.waterMl} color={colors.water} label="Water progress" />
          </Pressable>
          <Button title="+250 ml" small variant="secondary" style={{ marginTop: 10 }} onPress={() => addWater(250)} />
        </Card>
        <Card style={{ flex: 1 }} onPress={() => router.push('/activity')}>
          <Text variant="label" muted>Steps</Text>
          <Text variant="title" style={{ marginTop: 4 }}>{day.steps ? day.steps.toLocaleString() : '—'}</Text>
          <Text variant="caption" muted>{day.steps ? `of ${stepGoal.goal.toLocaleString()} goal` : 'not logged yet'}</Text>
          {day.exerciseKcal != null ? (
            <Text variant="caption" style={{ marginTop: 10, fontWeight: '700' }}>🔥 {day.exerciseSource === 'device' ? `${day.exerciseKcal} kcal active · Health` : `~${day.exerciseKcal} kcal (est.)`}</Text>
          ) : (
            <Text variant="caption" muted style={{ marginTop: 10 }}>{day.minutes ? `${day.minutes} active min` : 'Tap to add activity'}</Text>
          )}
        </Card>
      </Row>

      {/* Weight */}
      <SectionHeader title="Weight" action="Details" onAction={() => router.push('/(tabs)/progress')} />
      <Card onPress={() => router.push('/(tabs)/progress')}>
        <Row style={{ justifyContent: 'space-between' }}>
          <View>
            <Text variant="title">{latest ? formatWeight(latest.kg, units.weight) : '—'}</Text>
            <Text variant="caption" muted>Target {formatWeight(profile.targetWeightKg, units.weight)}</Text>
          </View>
          <View style={{ alignItems: 'flex-end' }}>
            <Text variant="label" muted>Weekly avg trend</Text>
            <Text variant="heading" color={weekDelta == null ? colors.textMuted : (weekDelta <= 0) === (profile.targetWeightKg < profile.weightKg) ? colors.primary : colors.warn}>
              {weekDelta == null ? 'Need 2 weeks' : `${weekDelta > 0 ? '+' : ''}${round(weekDelta, 2)} kg / wk`}
            </Text>
          </View>
        </Row>
        {weekly.length >= 2 ? (
          <View style={{ marginTop: 8 }}>
            <LineChart width={cardW} height={120} points={weekly.slice(-8).map((w, i) => ({ x: i, y: w.avgKg, label: formatDate(w.weekStart) }))} refLine={profile.targetWeightKg} refLabel="target" />
          </View>
        ) : (
          <Text variant="caption" muted style={{ marginTop: 10 }}>Log your weight a few times a week. We’ll show your weekly average. Daily numbers bounce around from water and salt.</Text>
        )}
        {forecast.status === 'ok' && forecast.etaDate && <Text variant="caption" muted style={{ marginTop: 8 }}>On this trend you could reach your target around {formatDate(forecast.etaDate)} (estimate).</Text>}
      </Card>

      {/* Ideas */}
      <SectionHeader title={`Ideas that fit your ${MEAL_META[logMeal].label.toLowerCase()}`} action="All recipes" onAction={() => router.push('/recipes')} />
      {ideas.length === 0 ? (
        <EmptyState emoji="🍽️" title="No recipe fits your remaining calories" body="Try a light snack, or ask the assistant for ideas." />
      ) : (
        <View style={{ gap: spacing.sm }}>
          {ideas.map((r) => (
            <Card key={r.recipe.id} onPress={() => router.push({ pathname: '/recipe/[id]', params: { id: r.recipe.id } })} style={{ padding: 12 }}>
              <Row style={{ gap: 12 }}>
                <View style={{ width: 48, height: 48, borderRadius: 14, backgroundColor: colors.primarySoft, alignItems: 'center', justifyContent: 'center' }}><Text style={{ fontSize: 26 }}>{r.recipe.emoji}</Text></View>
                <View style={{ flex: 1 }}>
                  <Text variant="heading" style={{ fontSize: 15 }} numberOfLines={1}>{r.recipe.name}</Text>
                  <Text variant="caption" muted>{Math.round(r.nutrition.calories)} kcal · {Math.round(r.nutrition.protein)} g protein · {r.recipe.prepMin + r.recipe.cookMin} min</Text>
                </View>
                <Ionicons name="chevron-forward" size={18} color={colors.textFaint} />
              </Row>
            </Card>
          ))}
        </View>
      )}

      <Row style={{ gap: spacing.md, marginTop: spacing.lg }}>
        <Card style={{ flex: 1, padding: 12 }} onPress={() => router.push('/recipes')}><Text style={{ fontSize: 24 }}>🍛</Text><Text variant="heading" style={{ marginTop: 4, fontSize: 14 }}>Recipes</Text><Text variant="caption" muted>Indian meal ideas</Text></Card>
        <Card style={{ flex: 1, padding: 12 }} onPress={() => router.push('/planner')}><Text style={{ fontSize: 24 }}>🗓️</Text><Text variant="heading" style={{ marginTop: 4, fontSize: 14 }}>Meal planner</Text><Text variant="caption" muted>Plan your week</Text></Card>
        <Card style={{ flex: 1, padding: 12 }} onPress={() => router.push('/assistant')}><Text style={{ fontSize: 24 }}>💬</Text><Text variant="heading" style={{ marginTop: 4, fontSize: 14 }}>Assistant</Text><Text variant="caption" muted>Ask anything</Text></Card>
      </Row>
    </Screen>
  );
}
