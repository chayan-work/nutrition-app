import { zodResolver } from '@hookform/resolvers/zod';
import { router } from 'expo-router';
import React, { useMemo } from 'react';
import { Controller, useForm, useWatch } from 'react-hook-form';
import { View } from 'react-native';
import { Button, Chip, ChipRow, Field, Row, Stepper, Text } from '@/components/ui';
import { cmToFtIn, kgToWeight, round } from '@/core/units';
import { ACTIVITY_OPTIONS, GOAL_OPTIONS, makeSchema, toProfile, type FormInput, type FormOutput } from '@/features/onboarding/schema';
import { useAppStore } from '@/store/useAppStore';

export function PersonalSection() {
  const profile = useAppStore((s) => s.profile)!;
  const units = useAppStore((s) => s.settings.units);
  const update = useAppStore((s) => s.updateProfile);
  const logWeight = useAppStore((s) => s.logWeight);
  const schema = useMemo(() => makeSchema(units), [units]);
  const ft = cmToFtIn(profile.heightCm);
  const form = useForm<FormInput, unknown, FormOutput>({
    resolver: zodResolver(schema),
    defaultValues: {
      name: profile.name, age: String(profile.age), gender: profile.gender ?? '',
      heightCm: String(round(profile.heightCm, 1)), heightFt: String(ft.ft), heightIn: String(ft.inch),
      weight: String(round(kgToWeight(profile.weightKg, units.weight), 1)), targetWeight: String(round(kgToWeight(profile.targetWeightKg, units.weight), 1)),
      activity: profile.activity, goal: profile.goal, workouts: profile.workoutsPerWeek,
      // fields not edited here are carried through unchanged
      diet: profile.diet, allergies: profile.allergies, dislikes: profile.dislikes.join(', '), mealsPerDay: profile.mealsPerDay,
      cuisines: profile.cuisines, cooking: profile.cooking, waterMl: String(profile.waterGoalMl),
    },
  });
  const { control, setValue, handleSubmit, formState: { errors, isDirty } } = form;
  const v = useWatch({ control });

  const save = handleSubmit((vals) => {
    const next = toProfile(vals, units);
    const weightChanged = Math.abs(next.weightKg - profile.weightKg) > 0.04;
    update({ ...next });
    if (weightChanged) logWeight(next.weightKg);
    router.back();
  });

  const text = (name: keyof FormInput, label: string, kb: 'default' | 'decimal-pad' | 'number-pad' = 'default') => (
    <Controller control={control} name={name} render={({ field }) => (
      <Field label={label} value={field.value as string} onChangeText={field.onChange} onBlur={field.onBlur} keyboardType={kb} error={errors[name]?.message as string | undefined} />
    )} />
  );

  return (
    <View>
      {text('name', 'Name')}
      {text('age', 'Age', 'number-pad')}
      <Text variant="caption" muted style={{ fontWeight: '600', marginBottom: 6 }}>Gender (optional)</Text>
      <ChipRow wrap>{(['male', 'female', 'other'] as const).map((g) => <Chip key={g} label={g[0].toUpperCase() + g.slice(1)} selected={v.gender === g} onPress={() => setValue('gender', v.gender === g ? '' : g, { shouldDirty: true })} />)}</ChipRow>
      <View style={{ height: 14 }} />
      {units.height === 'cm' ? text('heightCm', 'Height (cm)', 'decimal-pad') : (
        <Row style={{ gap: 10 }}><View style={{ flex: 1 }}>{text('heightFt', 'Height (ft)', 'number-pad')}</View><View style={{ flex: 1 }}>{text('heightIn', 'inches', 'number-pad')}</View></Row>
      )}
      {text('weight', `Current weight (${units.weight})`, 'decimal-pad')}
      {text('targetWeight', `Target weight (${units.weight})`, 'decimal-pad')}
      <Text variant="label" muted style={{ marginTop: 6, marginBottom: 8 }}>Goal</Text>
      <ChipRow wrap>{GOAL_OPTIONS.map((g) => <Chip key={g.value} label={g.label} emoji={g.emoji} selected={v.goal === g.value} onPress={() => setValue('goal', g.value, { shouldDirty: true })} />)}</ChipRow>
      <Text variant="label" muted style={{ marginTop: 18, marginBottom: 8 }}>Activity level</Text>
      <ChipRow wrap>{ACTIVITY_OPTIONS.map((a) => <Chip key={a.value} label={a.label} selected={v.activity === a.value} onPress={() => setValue('activity', a.value, { shouldDirty: true })} />)}</ChipRow>
      <Row style={{ justifyContent: 'space-between', marginTop: 18 }}><Text variant="heading">Workouts per week</Text><Stepper value={v.workouts ?? 0} max={14} onChange={(n) => setValue('workouts', n, { shouldDirty: true })} /></Row>
      <Text variant="caption" muted style={{ marginTop: 12 }}>If you haven’t customised your targets, they update automatically when you change these.</Text>
      <View style={{ marginTop: 20 }}><Button title="Save" onPress={save} disabled={!isDirty} /></View>
    </View>
  );
}
