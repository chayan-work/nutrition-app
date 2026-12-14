import { router } from 'expo-router';
import React, { useState } from 'react';
import { View } from 'react-native';
import { Button, Chip, ChipRow, Field, Row, Segmented, Stepper, Text } from '@/components/ui';
import { ALLERGEN_OPTIONS, CUISINE_OPTIONS } from '@/data/foods';
import { parseList } from '@/features/onboarding/schema';
import { useAppStore } from '@/store/useAppStore';

export function DietSection() {
  const p = useAppStore((s) => s.profile)!;
  const update = useAppStore((s) => s.updateProfile);
  const [diet, setDiet] = useState(p.diet);
  const [allergies, setAllergies] = useState(p.allergies);
  const [dislikes, setDislikes] = useState(p.dislikes.join(', '));
  const [cuisines, setCuisines] = useState(p.cuisines);
  const [meals, setMeals] = useState(p.mealsPerDay);
  const [cooking, setCooking] = useState(p.cooking);
  const toggle = (arr: string[], v: string) => (arr.includes(v) ? arr.filter((x) => x !== v) : [...arr, v]);

  return (
    <View>
      <Text variant="label" muted style={{ marginBottom: 8 }}>Diet</Text>
      <ChipRow wrap>{([['veg', 'Vegetarian', '🥬'], ['egg', 'Eggetarian', '🥚'], ['non_veg', 'Non-vegetarian', '🍗']] as const).map(([d, l, e]) => <Chip key={d} label={l} emoji={e} selected={diet === d} onPress={() => setDiet(d)} />)}</ChipRow>
      <Text variant="label" muted style={{ marginTop: 20, marginBottom: 8 }}>Allergies (recipes containing these are never shown)</Text>
      <ChipRow wrap>{ALLERGEN_OPTIONS.map((a) => <Chip key={a} label={a} danger selected={allergies.includes(a)} onPress={() => setAllergies(toggle(allergies, a))} />)}</ChipRow>
      <View style={{ height: 14 }} />
      <Field label="Foods you dislike (comma-separated)" value={dislikes} onChangeText={setDislikes} autoCapitalize="none" />
      <Text variant="label" muted style={{ marginBottom: 8 }}>Cuisines</Text>
      <ChipRow wrap>{CUISINE_OPTIONS.map((c) => <Chip key={c} label={c} selected={cuisines.includes(c)} onPress={() => setCuisines(toggle(cuisines, c))} />)}</ChipRow>
      <Row style={{ justifyContent: 'space-between', marginTop: 20 }}><Text variant="heading">Meals per day</Text><Stepper value={meals} min={2} max={6} onChange={setMeals} /></Row>
      <Text variant="label" muted style={{ marginTop: 18, marginBottom: 8 }}>Cooking</Text>
      <Segmented value={cooking} onChange={setCooking} options={[{ value: 'minimal', label: 'Minimal cooking' }, { value: 'normal', label: 'Normal cooking' }]} />
      <View style={{ marginTop: 22 }}><Button title="Save" onPress={() => { update({ diet, allergies, dislikes: parseList(dislikes), cuisines, mealsPerDay: meals, cooking }); router.back(); }} /></View>
    </View>
  );
}
