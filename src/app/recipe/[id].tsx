import { Ionicons } from '@expo/vector-icons';
import { router, useLocalSearchParams } from 'expo-router';
import React, { useMemo, useState } from 'react';
import { Pressable, View } from 'react-native';
import { RecipeImage } from '@/components/RecipeCard';
import { Banner, Button, Card, Chip, ChipRow, EmptyState, ProgressBar, Row, StackScreen, Stepper, Text } from '@/components/ui';
import { mealForHour, toDateKey } from '@/core/dates';
import { makeRecipeLog } from '@/core/diary';
import { norm } from '@/core/recommend';
import type { MealType } from '@/core/types';
import { RECIPE_BY_ID, recipeAllergens, recipeNutrition, recipeOilGrams, recipeTotalMin } from '@/data/recipes';
import { convertRawCooked } from '@/core/nutrition';
import { useAllFoods } from '@/hooks/useNutrition';
import { useAppStore } from '@/store/useAppStore';
import { MEAL_META, MEAL_ORDER, spacing, useTheme } from '@/theme';

export default function RecipeDetail() {
  const { colors } = useTheme();
  const { id } = useLocalSearchParams<{ id: string }>();
  const recipe = RECIPE_BY_ID[id];
  const { byId } = useAllFoods();
  const profile = useAppStore((s) => s.profile)!;
  const targets = useAppStore((s) => s.targets)!;
  const favs = useAppStore((s) => s.favoriteRecipeIds);
  const toggleFav = useAppStore((s) => s.toggleFavoriteRecipe);
  const addShopping = useAppStore((s) => s.addShopping);
  const addFoodLog = useAppStore((s) => s.addFoodLog);
  const [cookFor, setCookFor] = useState(recipe?.servings ?? 1);
  const [eat, setEat] = useState(1);
  const [meal, setMeal] = useState<MealType>(mealForHour(new Date().getHours()));
  const [done, setDone] = useState<string | null>(null);

  const nutrition = useMemo(() => (recipe ? recipeNutrition(recipe) : null), [recipe]);
  if (!recipe || !nutrition) return <StackScreen title="Recipe"><EmptyState emoji="🍳" title="Recipe not found" action="Go back" onAction={() => router.back()} /></StackScreen>;

  const per = nutrition.perServing;
  const scale = cookFor / recipe.servings;
  const allergenHits = recipeAllergens(recipe, byId).filter((a) => profile.allergies.map(norm).includes(norm(a)));
  const flash = (t: string) => { setDone(t); setTimeout(() => setDone(null), 2200); };

  return (
    <StackScreen title={recipe.name}
      right={<Pressable accessibilityRole="button" accessibilityLabel={favs.includes(recipe.id) ? 'Remove favorite' : 'Save recipe'} hitSlop={8} onPress={() => toggleFav(recipe.id)}>
        <Ionicons name={favs.includes(recipe.id) ? 'heart' : 'heart-outline'} size={26} color={favs.includes(recipe.id) ? colors.danger : colors.text} /></Pressable>}>
      <RecipeImage recipe={recipe} height={180} />
      <Text variant="title" style={{ marginTop: 14 }}>{recipe.name}</Text>
      <Text muted style={{ marginTop: 4 }}>{recipe.description}</Text>
      <Row style={{ gap: 14, marginTop: 10, flexWrap: 'wrap' }}>
        <Text variant="caption" muted>⏱ Prep {recipe.prepMin} + cook {recipe.cookMin} = {recipeTotalMin(recipe)} min</Text>
        <Text variant="caption" muted>👩‍🍳 {recipe.difficulty}</Text>
        <Text variant="caption" muted>≈ ₹{recipe.costPerServing}/serving (estimate)</Text>
      </Row>
      {allergenHits.length > 0 && <View style={{ marginTop: 12 }}><Banner tone="danger">This recipe contains {allergenHits.join(', ')}, which you listed as an allergy.</Banner></View>}

      <Text variant="label" muted style={{ marginTop: 22, marginBottom: 8 }}>Nutrition per serving (estimated)</Text>
      <Card>
        <Text variant="display">{Math.round(per.calories)}<Text variant="heading" muted> kcal</Text></Text>
        <Text variant="caption" muted style={{ marginBottom: 12 }}>{Math.round((per.calories / targets.calories) * 100)}% of your daily target</Text>
        {([['Protein', per.protein, targets.protein, colors.protein], ['Carbs', per.carbs, targets.carbs, colors.carbs], ['Fat', per.fat, targets.fat, colors.fat], ['Fiber', per.fiber, targets.fiber, colors.fiber]] as const).map(([l, v, t, c]) => (
          <View key={l} style={{ marginBottom: 10 }}>
            <Row style={{ justifyContent: 'space-between', marginBottom: 4 }}><Text variant="caption" style={{ fontWeight: '700' }}>{l}</Text><Text variant="caption" muted>{v} g · {Math.round((v / t) * 100)}% of daily</Text></Row>
            <ProgressBar value={v / t} color={c} />
          </View>
        ))}
        <Text variant="caption" muted>Calculated from ingredient weights using estimated food data.</Text>
      </Card>

      <Row style={{ justifyContent: 'space-between', marginTop: 24, marginBottom: 8 }}>
        <Text variant="heading">Ingredients</Text>
        <Stepper value={cookFor} min={1} max={12} onChange={setCookFor} format={(v) => `${v} serving${v > 1 ? 's' : ''}`} />
      </Row>
      <Card>
        {recipe.ingredients.map((ing, i) => {
          const f = byId[ing.foodId];
          return (
            <Row key={i} style={{ paddingVertical: 8, borderTopWidth: i ? 1 : 0, borderTopColor: colors.border, justifyContent: 'space-between' }}>
              <View style={{ flex: 1, paddingRight: 8 }}>
                <Text style={{ fontWeight: '600' }}>{f?.name.split(' (')[0] ?? ing.foodId}</Text>
                {ing.note ? <Text variant="caption" muted>{ing.note}</Text> : null}
                {f?.twin && (f.state === 'raw' || f.state === 'cooked') ? (
                  <Text variant="caption" color={colors.primaryDark} style={{ fontWeight: '600' }}>
                    {f.state === 'cooked' ? `≈ ${Math.round(convertRawCooked(ing.grams * scale, 'cooked', f.twin.cookedPerRaw))} g raw` : `≈ ${Math.round(convertRawCooked(ing.grams * scale, 'raw', f.twin.cookedPerRaw))} g cooked`}
                  </Text>
                ) : null}
              </View>
              <Text variant="heading" style={{ fontSize: 15 }}>{Math.round(ing.grams * scale)} g{f?.state === 'raw' ? ' raw' : f?.state === 'cooked' ? ' cooked' : ''}</Text>
            </Row>
          );
        })}
      </Card>
      <Text variant="caption" muted style={{ marginTop: 8 }}>🛢 Cooking oil: {recipeOilGrams(recipe, scale)} g{recipeOilGrams(recipe, scale) > 0 ? ` (≈ ${Math.round((recipeOilGrams(recipe, scale) / 5) * 10) / 10} tsp)` : ''}. Measure it; oil is the easiest hidden calorie.</Text>
      <View style={{ marginTop: 10 }}>
        <Button variant="secondary" icon="cart-outline" title="Add ingredients to shopping list" onPress={() => {
          addShopping(recipe.ingredients.map((ing) => ({ name: byId[ing.foodId]?.name.split(' (')[0] ?? ing.foodId, grams: Math.round(ing.grams * scale), foodId: ing.foodId })));
          flash(`Added ${recipe.ingredients.length} ingredients to your shopping list`);
        }} />
      </View>

      <Text variant="heading" style={{ marginTop: 24, marginBottom: 8 }}>Method</Text>
      <View style={{ gap: spacing.md }}>
        {recipe.steps.map((s, i) => (
          <Row key={i} style={{ alignItems: 'flex-start', gap: 12 }}>
            <View style={{ width: 28, height: 28, borderRadius: 14, backgroundColor: colors.primarySoft, alignItems: 'center', justifyContent: 'center' }}><Text variant="caption" color={colors.primaryDark} style={{ fontWeight: '800' }}>{i + 1}</Text></View>
            <Text style={{ flex: 1 }}>{s}</Text>
          </Row>
        ))}
      </View>

      <Text variant="label" muted style={{ marginTop: 26, marginBottom: 8 }}>Add to food diary</Text>
      <Card>
        <Row style={{ justifyContent: 'space-between' }}><Text variant="heading">I'm eating</Text><Stepper value={eat} step={0.5} min={0.5} max={6} onChange={setEat} format={(v) => `${v} serving${v === 1 ? '' : 's'}`} /></Row>
        <View style={{ marginVertical: 12 }}><ChipRow wrap>{MEAL_ORDER.map((m) => <Chip key={m} label={MEAL_META[m].label} emoji={MEAL_META[m].emoji} selected={meal === m} onPress={() => setMeal(m)} />)}</ChipRow></View>
        <Text variant="caption" muted style={{ marginBottom: 10 }}>Adds {Math.round(per.calories * eat)} kcal · {Math.round(per.protein * eat)} g protein to {MEAL_META[meal].label}.</Text>
        <Button title={`Add to ${MEAL_META[meal].label}`} icon="add-circle" onPress={() => { addFoodLog(makeRecipeLog(recipe, eat, meal, toDateKey())); flash(`Logged to ${MEAL_META[meal].label}`); }} />
      </Card>
      {done && <View style={{ marginTop: 12 }} accessibilityLiveRegion="polite"><Banner tone="ok" icon="checkmark-circle">{done}</Banner></View>}
    </StackScreen>
  );
}
