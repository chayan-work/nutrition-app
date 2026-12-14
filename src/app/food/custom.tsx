import { zodResolver } from '@hookform/resolvers/zod';
import { router } from 'expo-router';
import React, { useState } from 'react';
import { Controller, useForm, useWatch } from 'react-hook-form';
import { View } from 'react-native';
import { z } from 'zod';
import { Banner, Button, Chip, ChipRow, Field, Row, StackScreen, Text } from '@/components/ui';
import { atwaterKcal } from '@/core/nutrition';
import { ALLERGEN_OPTIONS, FOOD_CATEGORIES } from '@/data/foods';
import { useAppStore } from '@/store/useAppStore';

const num = (label: string, max: number) =>
  z.string().trim().min(1, `Enter ${label}`).refine((v) => !Number.isNaN(Number(v)) && Number(v) >= 0, 'Enter a number ≥ 0')
    .transform(Number).pipe(z.number().max(max, `Max ${max}`));

const schema = z.object({
  name: z.string().trim().min(2, 'Give it a name').max(80),
  category: z.string(),
  diet: z.enum(['veg', 'egg', 'non_veg']),
  calories: num('calories', 900), protein: num('protein', 100), carbs: num('carbs', 100), fat: num('fat', 100), fiber: num('fiber', 100),
  servingLabel: z.string().trim().min(1, 'Name the serving').max(40),
  servingGrams: z.string().trim().min(1, 'Enter grams').refine((v) => Number(v) > 0, 'Must be above 0').transform(Number).pipe(z.number().max(2000)),
  allergens: z.array(z.string()),
});
type In = z.input<typeof schema>;
type Out = z.output<typeof schema>;

export default function CustomFood() {
  const add = useAppStore((s) => s.addCustomFood);
  const [saved, setSaved] = useState(false);
  const { control, handleSubmit, setValue, formState: { errors } } = useForm<In, unknown, Out>({
    resolver: zodResolver(schema),
    defaultValues: { name: '', category: 'Curries & Dishes', diet: 'veg', calories: '', protein: '', carbs: '', fat: '', fiber: '0', servingLabel: '1 serving', servingGrams: '100', allergens: [] },
  });
  const w = useWatch({ control });
  const k = Number(w.calories), pr = Number(w.protein) || 0, c = Number(w.carbs) || 0, f = Number(w.fat) || 0;
  const mismatch = k > 0 && Math.abs(k - atwaterKcal({ calories: 0, protein: pr, carbs: c, fat: f, fiber: 0 })) > Math.max(0.25 * k, 20);

  const submit = handleSubmit((v) => {
    add({
      name: v.name, category: v.category, diet: v.diet, allergens: v.allergens,
      per100g: { calories: v.calories, protein: v.protein, carbs: v.carbs, fat: v.fat, fiber: v.fiber },
      servings: [{ label: v.servingLabel, grams: v.servingGrams }, { label: '100 g', grams: 100 }],
    });
    setSaved(true);
    setTimeout(() => router.back(), 600);
  });

  const field = (name: keyof In, label: string, opts: { numeric?: boolean; placeholder?: string } = {}) => (
    <Controller control={control} name={name} render={({ field: fl }) => (
      <Field label={label} value={fl.value as string} onChangeText={fl.onChange} onBlur={fl.onBlur} keyboardType={opts.numeric ? 'decimal-pad' : 'default'} placeholder={opts.placeholder} error={errors[name]?.message as string | undefined} />
    )} />
  );

  return (
    <StackScreen title="Custom food">
      {field('name', 'Food name', { placeholder: 'e.g. Mom’s rajma' })}
      <Text variant="label" muted style={{ marginBottom: 8 }}>Nutrition per 100 g</Text>
      <Row style={{ gap: 10 }}><View style={{ flex: 1 }}>{field('calories', 'Calories (kcal)', { numeric: true })}</View><View style={{ flex: 1 }}>{field('protein', 'Protein (g)', { numeric: true })}</View></Row>
      <Row style={{ gap: 10 }}><View style={{ flex: 1 }}>{field('carbs', 'Carbs (g)', { numeric: true })}</View><View style={{ flex: 1 }}>{field('fat', 'Fat (g)', { numeric: true })}</View></Row>
      {field('fiber', 'Fiber (g)', { numeric: true })}
      {mismatch && <View style={{ marginBottom: 12 }}><Banner tone="warn">These calories don’t match the macros you entered (4×protein + 4×carbs + 9×fat ≈ {Math.round(atwaterKcal({ calories: 0, protein: pr, carbs: c, fat: f, fiber: 0 }))} kcal). Double-check the label.</Banner></View>}
      <Row style={{ gap: 10 }}><View style={{ flex: 2 }}>{field('servingLabel', 'Serving name')}</View><View style={{ flex: 1 }}>{field('servingGrams', 'Grams', { numeric: true })}</View></Row>
      <Text variant="label" muted style={{ marginBottom: 8 }}>Diet</Text>
      <ChipRow wrap>{([['veg', 'Veg'], ['egg', 'Egg'], ['non_veg', 'Non-veg']] as const).map(([d, l]) => <Chip key={d} label={l} selected={w.diet === d} onPress={() => setValue('diet', d)} />)}</ChipRow>
      <Text variant="label" muted style={{ marginTop: 16, marginBottom: 8 }}>Contains allergens</Text>
      <ChipRow wrap>{ALLERGEN_OPTIONS.map((a) => <Chip key={a} label={a} danger selected={(w.allergens ?? []).includes(a)} onPress={() => setValue('allergens', (w.allergens ?? []).includes(a) ? (w.allergens ?? []).filter((x) => x !== a) : [...(w.allergens ?? []), a])} />)}</ChipRow>
      <Text variant="label" muted style={{ marginTop: 16, marginBottom: 8 }}>Category</Text>
      <ChipRow>{FOOD_CATEGORIES.map((cat) => <Chip key={cat} label={cat} selected={w.category === cat} onPress={() => setValue('category', cat)} />)}</ChipRow>
      <View style={{ marginTop: 24 }}><Button title={saved ? 'Saved ✓' : 'Save food'} onPress={submit} disabled={saved} /></View>
    </StackScreen>
  );
}
