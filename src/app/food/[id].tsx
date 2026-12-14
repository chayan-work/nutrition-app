import { Ionicons } from '@expo/vector-icons';
import { router, useLocalSearchParams } from 'expo-router';
import React, { useMemo, useState } from 'react';
import { Pressable, View } from 'react-native';
import { VerificationTag } from '@/components/FoodRows';
import { Banner, Button, Card, Chip, ChipRow, EmptyState, Field, Row, StackScreen, Stepper, Text } from '@/components/ui';
import { toDateKey } from '@/core/dates';
import { makeFoodLog } from '@/core/diary';
import { convertRawCooked, macrosForGrams } from '@/core/nutrition';
import type { MealType } from '@/core/types';
import { useAllFoods } from '@/hooks/useNutrition';
import { useAppStore } from '@/store/useAppStore';
import { MEAL_META, MEAL_ORDER, useTheme } from '@/theme';

export default function FoodDetail() {
  const { colors } = useTheme();
  const p = useLocalSearchParams<{ id: string; meal?: string; date?: string; logId?: string }>();
  const { byId } = useAllFoods();
  const log = useAppStore((s) => s.foodLogs.find((l) => l.id === p.logId));
  const favs = useAppStore((s) => s.favoriteFoodIds);
  const toggleFav = useAppStore((s) => s.toggleFavoriteFood);
  const addFoodLog = useAppStore((s) => s.addFoodLog);
  const updateFoodLog = useAppStore((s) => s.updateFoodLog);
  const food = byId[p.id];

  const [meal, setMeal] = useState<MealType>(log?.meal ?? ((MEAL_ORDER as readonly string[]).includes(p.meal ?? '') ? (p.meal as MealType) : 'lunch'));
  // serving index; -1 = custom grams
  const [servingIdx, setServingIdx] = useState(log ? -1 : 0);
  const [qty, setQty] = useState(1);
  const [gramsText, setGramsText] = useState(log ? String(Math.round(log.grams)) : '100');

  const grams = useMemo(() => {
    if (!food) return 0;
    if (servingIdx === -1) return Math.max(0, Number(gramsText.replace(',', '.')) || 0);
    return food.servings[servingIdx].grams * qty;
  }, [food, servingIdx, qty, gramsText]);

  if (!food) return <StackScreen title="Food"><EmptyState emoji="🤷" title="Food not found" body="It may have been deleted." action="Go back" onAction={() => router.back()} /></StackScreen>;

  const m = macrosForGrams(food, grams);
  const twin = food.twin ? byId[food.twin.id] : undefined;
  const date = log?.date ?? p.date ?? toDateKey();
  const label = servingIdx === -1 ? `${Math.round(grams)} g` : `${qty} × ${food.servings[servingIdx].label}`;

  const save = () => {
    if (grams <= 0) return;
    if (log) {
      updateFoodLog(log.id, { grams: Math.round(grams * 10) / 10, macros: m, servingLabel: label, quantity: servingIdx === -1 ? 1 : qty, meal });
    } else {
      addFoodLog(makeFoodLog(food, grams, label, servingIdx === -1 ? 1 : qty, meal, date));
    }
    router.back();
  };

  return (
    <StackScreen title={food.name.split(' (')[0]}
      right={<Pressable accessibilityRole="button" accessibilityLabel={favs.includes(food.id) ? 'Remove from favorites' : 'Add to favorites'} hitSlop={8} onPress={() => toggleFav(food.id)}>
        <Ionicons name={favs.includes(food.id) ? 'heart' : 'heart-outline'} size={26} color={favs.includes(food.id) ? colors.danger : colors.text} /></Pressable>}>
      <Text variant="title">{food.name}</Text>
      {food.hindi && <Text muted>{food.hindi}</Text>}
      <Row style={{ gap: 8, marginTop: 8 }}>
        <VerificationTag food={food} />
        <Text variant="caption" muted>{food.state === 'raw' ? 'Raw weight' : food.state === 'cooked' ? 'Cooked weight' : 'As served'}</Text>
      </Row>

      <Card style={{ marginTop: 16, alignItems: 'center' }}>
        <Text variant="display">{Math.round(m.calories)}<Text variant="heading" muted> kcal</Text></Text>
        <Row style={{ gap: 18, marginTop: 10 }}>
          {([['Protein', m.protein, colors.protein], ['Carbs', m.carbs, colors.carbs], ['Fat', m.fat, colors.fat], ['Fiber', m.fiber, colors.fiber]] as const).map(([l, v, c]) => (
            <View key={l} style={{ alignItems: 'center' }}><Text variant="heading" color={c}>{v} g</Text><Text variant="caption" muted>{l}</Text></View>
          ))}
        </Row>
        <Text variant="caption" muted style={{ marginTop: 10 }}>for {Math.round(grams)} g · per 100 g: {food.per100g.calories} kcal, {food.per100g.protein} g protein</Text>
      </Card>

      <View style={{ marginTop: 12 }}>
        <Banner tone="warn" icon="alert-circle">
          {food.verification === 'user' ? 'You entered these values yourself.' : 'Estimated values from reference data. Real food varies by recipe, oil and brand. Treat as a good guide, not an exact count.'}
        </Banner>
      </View>

      {twin && food.twin && (
        <View style={{ marginTop: 12 }}>
          <Banner tone="info" icon="swap-horizontal">
            <View style={{ gap: 6 }}>
              <Text variant="caption" muted style={{ fontSize: 13 }}>
                {food.state === 'raw'
                  ? `Values are for RAW weight. 100 g raw ≈ ${Math.round(convertRawCooked(100, 'raw', food.twin.cookedPerRaw))} g cooked.`
                  : `Values are for COOKED weight. ${Math.round(convertRawCooked(100, 'cooked', food.twin.cookedPerRaw))} g raw ≈ 100 g cooked.`}
                {' '}Weigh it the same way the entry says. Cooked food holds water, so 100 g cooked has fewer calories than 100 g raw.
              </Text>
              <Button small variant="secondary" title={`Switch to ${twin.state} entry`} onPress={() => router.replace({ pathname: '/food/[id]', params: { id: twin.id, meal, date } })} />
            </View>
          </Banner>
        </View>
      )}

      <Text variant="label" muted style={{ marginTop: 22, marginBottom: 8 }}>Serving size</Text>
      <ChipRow wrap>
        {food.servings.map((s, i) => <Chip key={s.label} label={s.label} selected={servingIdx === i} onPress={() => setServingIdx(i)} />)}
        <Chip label="Custom grams" selected={servingIdx === -1} onPress={() => { setGramsText(String(Math.round(grams || 100))); setServingIdx(-1); }} />
      </ChipRow>

      <View style={{ marginTop: 16 }}>
        {servingIdx === -1 ? (
          <Field label="Weight (g)" keyboardType="decimal-pad" value={gramsText} onChangeText={setGramsText} error={grams <= 0 ? 'Enter a weight above 0' : undefined} />
        ) : (
          <Row style={{ justifyContent: 'space-between' }}><Text variant="heading">Quantity</Text><Stepper value={qty} step={0.5} min={0.5} max={20} onChange={setQty} /></Row>
        )}
      </View>

      <Text variant="label" muted style={{ marginTop: 18, marginBottom: 8 }}>Meal</Text>
      <ChipRow wrap>{MEAL_ORDER.map((mm) => <Chip key={mm} label={MEAL_META[mm].label} emoji={MEAL_META[mm].emoji} selected={meal === mm} onPress={() => setMeal(mm)} />)}</ChipRow>

      <View style={{ marginTop: 24 }}>
        <Button title={log ? 'Update entry' : `Add to ${MEAL_META[meal].label}`} icon="checkmark" onPress={save} disabled={grams <= 0} />
      </View>
    </StackScreen>
  );
}
