import { router } from 'expo-router';
import React, { useMemo, useState } from 'react';
import { View } from 'react-native';
import { Banner, Button, Card, ProgressBar, Row, StackScreen, Stepper, Text } from '@/components/ui';
import { addDays, formatDate, toDateKey } from '@/core/dates';
import { forecastGoal } from '@/core/forecast';
import { computeTargets, validateTargets } from '@/core/nutrition';
import {
  PHASE_META, estimateMaintenance, nextMilestone, paceCheck, phaseWeek, programDay, proposeTargets, startWeight, suggestTransition, weightStability,
} from '@/core/phases';
import type { Phase } from '@/core/types';
import { formatWeight, round } from '@/core/units';
import { useAppStore } from '@/store/useAppStore';
import { useTheme } from '@/theme';

const PHASES: Phase[] = ['fat_loss', 'maintenance', 'muscle'];
const GOAL_OF: Record<Phase, 'lose_fat' | 'maintain' | 'build_muscle'> = { fat_loss: 'lose_fat', maintenance: 'maintain', muscle: 'build_muscle' };

export default function PlanScreen() {
  const { colors } = useTheme();
  const today = toDateKey();
  const plan = useAppStore((s) => s.plan);
  const profile = useAppStore((s) => s.profile)!;
  const targets = useAppStore((s) => s.targets)!;
  const unit = useAppStore((s) => s.settings.units.weight);
  const weightLogs = useAppStore((s) => s.weightLogs);
  const foodLogs = useAppStore((s) => s.foodLogs);
  const setPlan = useAppStore((s) => s.setPlan);
  const setTargets = useAppStore((s) => s.setTargets);
  const changePhase = useAppStore((s) => s.changePhase);
  const updateProfile = useAppStore((s) => s.updateProfile);
  const [review, setReview] = useState<Phase | null>(null);

  const est = useMemo(() => estimateMaintenance(profile, foodLogs, weightLogs, today), [profile, foodLogs, weightLogs, today]);
  if (!plan) return <StackScreen title="Plan"><Text muted>Loading…</Text></StackScreen>;

  const day = programDay(plan, today);
  const startKg = startWeight(plan, weightLogs, profile);
  const pace = paceCheck(startKg, profile.targetWeightKg, plan.durationDays);
  const forecast = forecastGoal(weightLogs, profile.targetWeightKg, today);
  const ms = nextMilestone(startKg, profile.targetWeightKg, weightLogs);
  const suggestion = suggestTransition(plan, profile, weightLogs, today);
  const stab = weightStability(weightLogs);
  const wkInPhase = phaseWeek(plan, today);
  const proposal = review ? proposeTargets(review, profile, est, plan, targets, review === 'maintenance' ? 1 : wkInPhase) : null;
  const safety = proposal ? validateTargets(proposal.targets, { ...profile, goal: GOAL_OF[review!] }) : null;
  const weekly = plan.phase === 'maintenance' ? proposeTargets('maintenance', profile, est, plan, targets, wkInPhase) : null;
  const day90 = addDays(plan.programStart, plan.durationDays - 1);

  return (
    <StackScreen title="Transformation plan">
      <Card>
        <Text variant="label" muted>Current phase</Text>
        <Text variant="title">{PHASE_META[plan.phase].emoji} {PHASE_META[plan.phase].label}</Text>
        <Text muted style={{ marginTop: 2 }}>{PHASE_META[plan.phase].blurb}</Text>
        <View style={{ marginTop: 12 }}>
          <ProgressBar value={Math.min(1, day / plan.durationDays)} label="Programme progress" />
          <Text variant="caption" muted style={{ marginTop: 4 }}>Day {day} of {plan.durationDays} (checkpoint {formatDate(day90)}) · phase week {wkInPhase}</Text>
        </View>
      </Card>

      {suggestion && (
        <View style={{ marginTop: 12 }}>
          <Banner tone="ok" icon="flag">
            <View style={{ gap: 6 }}>
              <Text variant="caption" muted style={{ fontSize: 13.5 }}>{suggestion.reason} Ready for <Text variant="caption" style={{ fontWeight: '800' }}>{PHASE_META[suggestion.to].label}</Text>?</Text>
              <Button small title="Review transition" onPress={() => setReview(suggestion.to)} />
            </View>
          </Banner>
        </View>
      )}

      {plan.phase === 'fat_loss' && (
        <>
          <Text variant="label" muted style={{ marginTop: 22, marginBottom: 8 }}>Is the goal realistic?</Text>
          <Card>
            <Row style={{ justifyContent: 'space-between' }}>
              <View><Text variant="heading">{formatWeight(startKg, unit)} → {formatWeight(profile.targetWeightKg, unit)}</Text><Text variant="caption" muted>in {plan.durationDays} days = {round(pace.kgPerWeek, 2)} kg/week ({round(pace.pctPerWeek, 1)}%)</Text></View>
            </Row>
            <View style={{ marginTop: 10 }}><Banner tone={pace.level === 'ok' ? 'ok' : pace.level === 'ambitious' ? 'info' : 'warn'}>{pace.message}</Banner></View>
            <Text variant="caption" muted style={{ marginTop: 10 }}>
              {forecast.status === 'ok' && forecast.etaDate ? `Based on your real weekly-average trend, you're on track to reach ${formatWeight(profile.targetWeightKg, unit)} around ${formatDate(forecast.etaDate)}. ` : forecast.note + ' '}
              The 90-day target is ambitious, not guaranteed; your trend decides the date.
            </Text>
            <Text variant="caption" muted style={{ marginTop: 6 }}>Calories: {targets.calories} kcal. {validateTargets(targets, profile).level !== 'ok' ? 'See the warning in Nutrition goals. Consider a smaller deficit if you feel tired or hungry.' : 'Looks reasonable for your profile.'}</Text>
            <View style={{ marginTop: 8 }}><Button small variant="secondary" title="Edit calorie & macro targets" onPress={() => router.push({ pathname: '/settings/[section]', params: { section: 'targets' } })} /></View>
          </Card>

          {(() => {
            const rec = computeTargets(profile).targets;
            const gap = rec.calories - targets.calories;
            if (gap < 150) return null;
            return (
              <>
                <Text variant="label" muted style={{ marginTop: 22, marginBottom: 8 }}>Eat enough to get stronger</Text>
                <Card>
                  <Text>Your target is <Text style={{ fontWeight: '800' }}>{targets.calories} kcal</Text>, about {gap} kcal below a moderate-deficit target of <Text style={{ fontWeight: '800' }}>{rec.calories} kcal</Text> ({rec.protein} g protein) for your size and activity.</Text>
                  <Text variant="caption" muted style={{ marginTop: 8 }}>Building muscle and keeping your energy and immunity up works best with a moderate deficit. Eating very little while you are weak or often unwell can slow strength gains, hurt recovery and often backfires. Fat loss is slower but steadier, and you keep the muscle.</Text>
                  <View style={{ marginTop: 10, gap: 8 }}>
                    <Button small title={`Use ${rec.calories} kcal · ${rec.protein} g protein`} onPress={() => setTargets({ ...rec, waterMl: targets.waterMl, custom: true })} />
                    <Text variant="caption" muted>You can keep your current target; this is only a suggestion.</Text>
                  </View>
                </Card>
              </>
            );
          })()}

          <Text variant="label" muted style={{ marginTop: 22, marginBottom: 8 }}>Milestones</Text>
          <Card>
            {ms.all.map((m) => {
              const reached = ms.reached.some((r) => r.kg === m.kg);
              return <Row key={m.kg} style={{ justifyContent: 'space-between', paddingVertical: 7 }}><Text color={reached ? colors.primary : colors.text} style={{ fontWeight: reached ? '800' : '400' }}>{reached ? '✓ ' : '○ '}{m.label}</Text><Text muted>{formatWeight(m.kg, unit)}</Text></Row>;
            })}
            <Text variant="caption" muted style={{ marginTop: 6 }}>Milestones use your weekly average weight, never a single day.</Text>
          </Card>
        </>
      )}

      {weekly && (
        <>
          <Text variant="label" muted style={{ marginTop: 22, marginBottom: 8 }}>Maintenance</Text>
          <Card>
            <Text variant="heading">Estimated maintenance: {est.kcal} kcal</Text>
            <Text variant="caption" muted style={{ marginTop: 4 }}>{est.note}</Text>
            <Text style={{ marginTop: 10 }}>{weekly.note}</Text>
            <Text variant="caption" muted style={{ marginTop: 6 }}>Weight stability: {stab.weeks < 3 ? `need ${3 - stab.weeks} more week(s) of weigh-ins` : stab.stable ? `stable (±${stab.rangeKg} kg over 3 weeks) ✓` : `not stable yet (range ${stab.rangeKg} kg)`}</Text>
            <View style={{ marginTop: 10 }}>
              <Button small title={`Apply this week's target (${weekly.targets.calories} kcal)`} onPress={() => setTargets(weekly.targets)} disabled={weekly.targets.calories === targets.calories} />
            </View>
          </Card>
        </>
      )}

      {plan.phase === 'muscle' && (
        <View style={{ marginTop: 22 }}><Banner tone="info" icon="barbell">Track strength on the Workout → History screen. Aim for slow weight gain (≤ ~0.25 kg/week on the weekly average) and progress lifts only with solid form.</Banner></View>
      )}

      <Text variant="label" muted style={{ marginTop: 22, marginBottom: 8 }}>Switch phase</Text>
      {PHASES.map((p) => (
        <Card key={p} style={{ marginBottom: 10 }}>
          <Row style={{ justifyContent: 'space-between' }}>
            <View style={{ flex: 1, paddingRight: 8 }}>
              <Text variant="heading">{PHASE_META[p].emoji} {PHASE_META[p].label}{p === plan.phase ? ' · current' : ''}</Text>
              <Text variant="caption" muted>{p === 'fat_loss' ? 'Deficit · protein 100–110 g · fibre 25–30 g' : p === 'maintenance' ? `${plan.maintenanceWeeks} weeks · calories step up gradually` : `+${plan.surplusKcal} kcal over maintenance · ${plan.proteinPerKg} g/kg protein`}</Text>
            </View>
            {p !== plan.phase && <Button small variant="secondary" title="Review" onPress={() => setReview(p)} />}
          </Row>
        </Card>
      ))}

      {review && proposal && safety && (
        <Card style={{ marginTop: 6, borderWidth: 2, borderColor: colors.primary }}>
          <Text variant="heading">Switch to {PHASE_META[review].label}</Text>
          <Text variant="caption" muted style={{ marginTop: 4 }}>{est.note}</Text>
          <Row style={{ justifyContent: 'space-around', marginVertical: 12 }}>
            {[['kcal', proposal.targets.calories], ['protein g', proposal.targets.protein], ['carbs g', proposal.targets.carbs], ['fat g', proposal.targets.fat], ['fiber g', proposal.targets.fiber]].map(([l, v]) => (
              <View key={l as string} style={{ alignItems: 'center' }}><Text variant="heading">{v}</Text><Text variant="caption" muted>{l}</Text></View>
            ))}
          </Row>
          <Text>{proposal.note}</Text>
          {[...proposal.warnings, ...safety.messages].map((m, i) => <Text key={i} variant="caption" color={colors.warn} style={{ marginTop: 4 }}>• {m}</Text>)}
          {review === 'muscle' && stab.weeks >= 1 && !stab.stable && <Text variant="caption" color={colors.warn} style={{ marginTop: 6 }}>• Your weight hasn't been stable at maintenance yet. Moving on early is allowed, but consider waiting.</Text>}
          <Row style={{ gap: 8, marginTop: 14, flexWrap: 'wrap' }}>
            <Button title="Apply & switch" onPress={() => { changePhase(review, proposal.targets); updateProfile({ goal: GOAL_OF[review] }); setReview(null); }} />
            <Button variant="secondary" title="Switch, keep my targets" onPress={() => { changePhase(review); updateProfile({ goal: GOAL_OF[review] }); setReview(null); }} />
            <Button variant="ghost" title="Cancel" onPress={() => setReview(null)} />
          </Row>
        </Card>
      )}

      <Text variant="label" muted style={{ marginTop: 22, marginBottom: 8 }}>Settings</Text>
      <Card>
        {[
          { l: 'Programme length (days)', v: plan.durationDays, min: 30, max: 240, step: 15, on: (n: number) => setPlan({ durationDays: n }), f: (v: number) => String(v) },
          { l: 'Maintenance weeks', v: plan.maintenanceWeeks, min: 4, max: 6, step: 1, on: (n: number) => setPlan({ maintenanceWeeks: n }), f: (v: number) => String(v) },
          { l: 'Muscle phase surplus (kcal)', v: plan.surplusKcal, min: 100, max: 300, step: 50, on: (n: number) => setPlan({ surplusKcal: n }), f: (v: number) => String(v) },
          { l: 'Muscle phase protein (g/kg)', v: plan.proteinPerKg, min: 1.6, max: 2.2, step: 0.1, on: (n: number) => setPlan({ proteinPerKg: n }), f: (v: number) => v.toFixed(1) },
        ].map((r) => (
          <Row key={r.l} style={{ justifyContent: 'space-between', paddingVertical: 8 }}><Text style={{ flex: 1 }}>{r.l}</Text><Stepper value={r.v} min={r.min} max={r.max} step={r.step} onChange={r.on} format={r.f} /></Row>
        ))}
        <Row style={{ justifyContent: 'space-between', paddingVertical: 8 }}>
          <View style={{ flex: 1, paddingRight: 8 }}><Text>Suggest phase changes at milestones</Text><Text variant="caption" muted>Never switches automatically; only suggests.</Text></View>
          <Button small variant={plan.autoSuggest ? 'secondary' : 'primary'} title={plan.autoSuggest ? 'On' : 'Off'} onPress={() => setPlan({ autoSuggest: !plan.autoSuggest })} />
        </Row>
      </Card>

      <Text variant="label" muted style={{ marginTop: 22, marginBottom: 8 }}>History</Text>
      <Card>{plan.history.map((h, i) => <Text key={i} style={{ paddingVertical: 4 }}>{PHASE_META[h.phase].emoji} {PHASE_META[h.phase].label}: {formatDate(h.start)} → {h.end ? formatDate(h.end) : 'now'}</Text>)}</Card>
      <Text variant="caption" muted style={{ marginTop: 14 }}>These are general guidelines, not medical advice. If you have a medical condition, talk to a doctor or dietitian before changing your diet or training.</Text>
    </StackScreen>
  );
}
