import { zodResolver } from '@hookform/resolvers/zod';
import React, { useMemo, useState } from 'react';
import { Controller, useForm, useWatch } from 'react-hook-form';
import { Pressable, View } from 'react-native';
import Animated, { FadeInRight } from 'react-native-reanimated';
import { TargetsEditor } from '@/components/TargetsEditor';
import { Banner, Button, Card, Chip, ChipRow, Field, ProgressBar, Row, Screen, Segmented, Stepper, Text } from '@/components/ui';
import { KCAL_PER_KG_FAT, bmi, bmiCategory, computeTargets, starterTargets, validateTargets } from '@/core/nutrition';
import type { Targets } from '@/core/types';
import { formatWeight, round } from '@/core/units';
import { ALLERGEN_OPTIONS, CUISINE_OPTIONS } from '@/data/foods';
import {
  ACTIVITY_OPTIONS, GOAL_OPTIONS, STEP_FIELDS, defaultValues, makeSchema, toProfile, type FormInput, type FormOutput,
} from '@/features/onboarding/schema';
import { useAppStore } from '@/store/useAppStore';
import { radius, useTheme } from '@/theme';

const TITLES = ['About you', 'Your body', 'Your goal', 'Your food', 'Your plan'];

export default function Onboarding() {
  const { colors } = useTheme();
  const units = useAppStore((s) => s.settings.units);
  const updateSettings = useAppStore((s) => s.updateSettings);
  const complete = useAppStore((s) => s.completeOnboarding);
  const schema = useMemo(() => makeSchema(units), [units]);
  const [step, setStep] = useState(0);
  const [custom, setCustom] = useState<Targets | null>(null);
  const [starterApplied, setStarterApplied] = useState(false);

  const form = useForm<FormInput, unknown, FormOutput>({ resolver: zodResolver(schema), defaultValues: defaultValues(units), mode: 'onTouched' });
  const { control, trigger, handleSubmit, setValue, formState: { errors } } = form;
  const v = useWatch({ control });

  const parsed = useMemo(() => { const r = schema.safeParse(v); return r.success ? toProfile(r.data, units) : null; }, [schema, v, units]);
  const computed = useMemo(() => (parsed ? computeTargets(parsed) : null), [parsed]);
  const targets = custom ?? computed?.targets ?? null;

  const next = async () => {
    const ok = await trigger(STEP_FIELDS[step] as never);
    if (!ok) return;
    // Pre-select the 1,350 kcal starter plan for fat loss (still validated and editable on the next screen).
    if (step === 3 && !starterApplied && v.goal === 'lose_fat') { setCustom(starterTargets(Number(v.waterMl) || 2500)); setStarterApplied(true); }
    setStep((s) => Math.min(4, s + 1));
  };

  const finish = handleSubmit((vals) => {
    const profile = toProfile(vals, units);
    complete(profile, targets ?? computeTargets(profile).targets);
  });

  const toggleIn = (key: 'allergies' | 'cuisines', val: string) => {
    const cur = (v[key] as string[] | undefined) ?? [];
    setValue(key, cur.includes(val) ? cur.filter((x) => x !== val) : [...cur, val], { shouldDirty: true });
  };

  return (
    <Screen>
      <Row style={{ justifyContent: 'space-between', marginBottom: 8 }}>
        {step > 0 ? <Button title="Back" variant="ghost" small onPress={() => setStep(step - 1)} /> : <View />}
        <Text variant="caption" muted>Step {step + 1} of 5</Text>
      </Row>
      <ProgressBar value={(step + 1) / 5} height={6} label="Onboarding progress" />
      <Text variant="title" style={{ marginTop: 18, marginBottom: 14 }}>{TITLES[step]}</Text>

      <Animated.View key={step} entering={FadeInRight.duration(250)}>
        {step === 0 && (
          <>
            <Controller control={control} name="name" render={({ field }) => <Field label="First name" value={field.value} onChangeText={field.onChange} onBlur={field.onBlur} error={errors.name?.message} autoCapitalize="words" placeholder="Your name" />} />
            <Controller control={control} name="age" render={({ field }) => <Field label="Age" value={field.value} onChangeText={field.onChange} onBlur={field.onBlur} keyboardType="number-pad" error={errors.age?.message} placeholder="e.g. 28" />} />
            <Text variant="caption" muted style={{ fontWeight: '600', marginBottom: 6 }}>Gender (optional, improves calorie estimate)</Text>
            <ChipRow wrap>
              {(['male', 'female', 'other'] as const).map((g) => <Chip key={g} label={g[0].toUpperCase() + g.slice(1)} selected={v.gender === g} onPress={() => setValue('gender', v.gender === g ? '' : g)} />)}
            </ChipRow>
            <Text variant="caption" muted style={{ marginTop: 10 }}>If you skip this we use a neutral formula.</Text>
          </>
        )}

        {step === 1 && (
          <>
            <Text variant="caption" muted style={{ fontWeight: '600', marginBottom: 6 }}>Units</Text>
            <Segmented value={units.weight} onChange={(w) => { updateSettings({ units: { weight: w, height: w === 'kg' ? 'cm' : 'ft', volume: w === 'kg' ? 'ml' : 'oz' } }); setValue('weight', ''); setValue('targetWeight', ''); }} options={[{ value: 'kg', label: 'kg · cm' }, { value: 'lb', label: 'lb · ft/in' }]} />
            <View style={{ height: 14 }} />
            {units.height === 'cm' ? (
              <Controller control={control} name="heightCm" render={({ field }) => <Field label="Height (cm)" value={field.value} onChangeText={field.onChange} onBlur={field.onBlur} keyboardType="decimal-pad" error={errors.heightCm?.message} placeholder="e.g. 165" />} />
            ) : (
              <Row style={{ gap: 12 }}>
                <View style={{ flex: 1 }}><Controller control={control} name="heightFt" render={({ field }) => <Field label="Height (ft)" value={field.value} onChangeText={field.onChange} keyboardType="number-pad" error={errors.heightFt?.message} placeholder="5" />} /></View>
                <View style={{ flex: 1 }}><Controller control={control} name="heightIn" render={({ field }) => <Field label="inches" value={field.value} onChangeText={field.onChange} keyboardType="number-pad" error={errors.heightIn?.message} placeholder="6" />} /></View>
              </Row>
            )}
            <Controller control={control} name="weight" render={({ field }) => <Field label={`Current weight (${units.weight})`} value={field.value} onChangeText={field.onChange} onBlur={field.onBlur} keyboardType="decimal-pad" error={errors.weight?.message} placeholder="e.g. 70" />} />
            <Controller control={control} name="targetWeight" render={({ field }) => <Field label={`Target weight (${units.weight})`} value={field.value} onChangeText={field.onChange} onBlur={field.onBlur} keyboardType="decimal-pad" error={errors.targetWeight?.message} placeholder="e.g. 62" />} />
            {parsed && (
              <Banner tone="info">{`Your BMI is ${round(bmi(parsed.weightKg, parsed.heightCm), 1)} (${bmiCategory(bmi(parsed.weightKg, parsed.heightCm))}). BMI is a rough screening number, not a verdict on your health.`}</Banner>
            )}
          </>
        )}

        {step === 2 && (
          <>
            <View style={{ gap: 10 }}>
              {GOAL_OPTIONS.map((g) => (
                <Card key={g.value} onPress={() => setValue('goal', g.value)} style={v.goal === g.value ? { borderWidth: 2, borderColor: colors.primary } : undefined}>
                  <Row style={{ gap: 12 }}><Text style={{ fontSize: 28 }}>{g.emoji}</Text><View style={{ flex: 1 }}><Text variant="heading">{g.label}</Text><Text variant="caption" muted>{g.sub}</Text></View></Row>
                </Card>
              ))}
            </View>
            <Text variant="label" muted style={{ marginTop: 22, marginBottom: 8 }}>Activity level</Text>
            <View style={{ gap: 8 }}>
              {ACTIVITY_OPTIONS.map((a) => (
                <Pressable key={a.value} accessibilityRole="radio" accessibilityState={{ selected: v.activity === a.value }} onPress={() => setValue('activity', a.value)}
                  style={{ padding: 12, borderRadius: radius.md, backgroundColor: v.activity === a.value ? colors.primarySoft : colors.card, borderWidth: 1, borderColor: v.activity === a.value ? colors.primary : colors.border }}>
                  <Text variant="heading" style={{ fontSize: 15 }}>{a.label}</Text><Text variant="caption" muted>{a.sub}</Text>
                </Pressable>
              ))}
            </View>
            <Row style={{ justifyContent: 'space-between', marginTop: 20 }}>
              <Text variant="heading">Workouts per week</Text>
              <Stepper value={v.workouts ?? 0} min={0} max={14} onChange={(n) => setValue('workouts', n)} />
            </Row>
          </>
        )}

        {step === 3 && (
          <>
            <Text variant="label" muted style={{ marginBottom: 8 }}>Diet</Text>
            <ChipRow wrap>
              {([['veg', 'Vegetarian', '🥬'], ['egg', 'Eggetarian', '🥚'], ['non_veg', 'Non-vegetarian', '🍗']] as const).map(([d, l, e]) => <Chip key={d} label={l} emoji={e} selected={v.diet === d} onPress={() => setValue('diet', d)} />)}
            </ChipRow>
            <Text variant="label" muted style={{ marginTop: 20, marginBottom: 8 }}>Allergies (never recommended)</Text>
            <ChipRow wrap>{ALLERGEN_OPTIONS.map((a) => <Chip key={a} label={a} danger selected={(v.allergies ?? []).includes(a)} onPress={() => toggleIn('allergies', a)} />)}</ChipRow>
            <View style={{ height: 14 }} />
            <Controller control={control} name="dislikes" render={({ field }) => <Field label="Foods you dislike (comma-separated)" value={field.value} onChangeText={field.onChange} error={errors.dislikes?.message} placeholder="e.g. mushroom, bhindi" autoCapitalize="none" />} />
            <Text variant="label" muted style={{ marginBottom: 8 }}>Preferred cuisines</Text>
            <ChipRow wrap>{CUISINE_OPTIONS.map((c) => <Chip key={c} label={c} selected={(v.cuisines ?? []).includes(c)} onPress={() => toggleIn('cuisines', c)} />)}</ChipRow>
            <Row style={{ justifyContent: 'space-between', marginTop: 22 }}>
              <Text variant="heading">Meals per day</Text>
              <Stepper value={v.mealsPerDay ?? 4} min={2} max={6} onChange={(n) => setValue('mealsPerDay', n)} />
            </Row>
            <Text variant="label" muted style={{ marginTop: 20, marginBottom: 8 }}>Cooking</Text>
            <Segmented value={(v.cooking ?? 'normal') as 'minimal' | 'normal'} onChange={(c) => setValue('cooking', c)} options={[{ value: 'minimal', label: 'Minimal cooking' }, { value: 'normal', label: 'Normal cooking' }]} />
          </>
        )}

        {step === 4 && parsed && computed && targets && (
          <>
            <Card>
              <Row style={{ justifyContent: 'space-between' }}>
                {[['BMI', round(computed.rec.bmi, 1)], ['BMR', Math.round(computed.rec.bmr)], ['TDEE', Math.round(computed.rec.tdee)]].map(([l, val]) => (
                  <View key={l as string} style={{ alignItems: 'center', flex: 1 }}><Text variant="title">{val}</Text><Text variant="caption" muted>{l}{l !== 'BMI' ? ' kcal' : ''}</Text></View>
                ))}
              </Row>
              <Text variant="caption" muted style={{ marginTop: 10 }}>
                BMR (Mifflin-St Jeor) is your resting burn; TDEE adds your activity. {parsed.goal === 'lose_fat' && `At ${targets.calories} kcal the implied pace is about ${round(Math.max(0, ((computed.rec.tdee - targets.calories) * 7) / KCAL_PER_KG_FAT), 2)} kg/week (${round(Math.max(0, ((computed.rec.tdee - targets.calories) * 7) / KCAL_PER_KG_FAT / parsed.weightKg * 100), 1)}% of bodyweight). Keep it at or below ~1%.`}
              </Text>
            </Card>
            {computed.rec.floorApplied && <View style={{ marginTop: 12 }}><Banner tone="warn">Your calories were raised to a safe minimum. A larger deficit isn’t recommended without medical supervision.</Banner></View>}
            <Text variant="label" muted style={{ marginTop: 20, marginBottom: 8 }}>Daily targets (editable)</Text>
            <TargetsEditor profile={parsed} targets={targets} onChange={setCustom} />
            {parsed.goal === 'lose_fat' && (
              <View style={{ marginTop: 14, gap: 8 }}>
                <Button variant="secondary" small title="Use starter plan: 1,350 kcal · 105 g protein" onPress={() => setCustom(starterTargets(targets.waterMl))} />
                <Button variant="ghost" small title="Reset to recommended" onPress={() => setCustom(null)} />
                {custom && validateTargets(custom, parsed).level !== 'ok' && <Text variant="caption" muted>The starter plan is just a preset. It may be too aggressive for some bodies; read the warning above.</Text>}
              </View>
            )}
            <Controller control={control} name="waterMl" render={({ field }) => <View style={{ marginTop: 16 }}><Field label="Daily water goal (ml)" value={field.value} onChangeText={(t) => { field.onChange(t); if (custom) setCustom({ ...custom, waterMl: Number(t) || custom.waterMl }); }} keyboardType="number-pad" error={errors.waterMl?.message} /></View>} />
            <Text variant="caption" muted>Current weight {formatWeight(parsed.weightKg, units.weight)} → target {formatWeight(parsed.targetWeightKg, units.weight)}</Text>
          </>
        )}
        {step === 4 && !parsed && <Banner tone="warn">Some earlier answers are incomplete. Go back and check them.</Banner>}
      </Animated.View>

      <View style={{ marginTop: 28 }}>
        {step < 4 ? <Button title="Continue" onPress={next} /> : <Button title="Start tracking" onPress={finish} disabled={!parsed} />}
      </View>
    </Screen>
  );
}
