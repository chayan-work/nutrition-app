import { Ionicons } from '@expo/vector-icons';
import { router, useLocalSearchParams } from 'expo-router';
import React, { useMemo, useState } from 'react';
import { Alert, FlatList, Pressable, TextInput, View } from 'react-native';
import { FoodResultRow } from '@/components/FoodRows';
import { Button, Card, Chip, ChipRow, EmptyState, Row, Segmented, StackScreen, Text } from '@/components/ui';
import { toDateKey } from '@/core/dates';
import { makeFoodLog } from '@/core/diary';
import { searchFoods } from '@/core/foodSearch';
import { isExcludedFood } from '@/core/exclusions';
import type { FoodItem, MealType } from '@/core/types';
import { CATEGORY_EMOJI, FOOD_CATEGORIES } from '@/data/foods';
import { useAllFoods, useRecentFoodIds } from '@/hooks/useNutrition';
import { useAppStore } from '@/store/useAppStore';
import { MEAL_META, MEAL_ORDER, spacing, useTheme } from '@/theme';

type Tab = 'all' | 'recent' | 'favorites' | 'meals';

export default function FoodSearch() {
  const { colors } = useTheme();
  const params = useLocalSearchParams<{ meal?: string; date?: string }>();
  const [meal, setMeal] = useState<MealType>((MEAL_ORDER as readonly string[]).includes(params.meal ?? '') ? (params.meal as MealType) : 'breakfast');
  const date = params.date || toDateKey();
  const [q, setQ] = useState('');
  const [tab, setTab] = useState<Tab>('all');
  const [category, setCategory] = useState<string | null>(null);
  const { foods: allFoods, byId } = useAllFoods();
  const excluded = useAppStore((st) => st.profile?.dislikes);
  const foods = useMemo(() => (excluded?.length ? allFoods.filter((f) => !isExcludedFood(f, excluded)) : allFoods), [allFoods, excluded]);
  const hiddenCount = allFoods.length - foods.length;
  const favs = useAppStore((s) => s.favoriteFoodIds);
  const savedMeals = useAppStore((s) => s.savedMeals);
  const addFoodLog = useAppStore((s) => s.addFoodLog);
  const addFoodLogs = useAppStore((s) => s.addFoodLogs);
  const removeSavedMeal = useAppStore((s) => s.removeSavedMeal);
  const recentIds = useRecentFoodIds();
  const [justAdded, setJustAdded] = useState<string | null>(null);

  const list: FoodItem[] = useMemo(() => {
    if (q.trim()) return searchFoods(foods, q).filter((f) => !category || f.category === category);
    if (tab === 'recent') return recentIds.map((id) => byId[id]).filter(Boolean);
    if (tab === 'favorites') return favs.map((id) => byId[id]).filter(Boolean);
    return foods.filter((f) => !category || f.category === category);
  }, [q, tab, category, foods, byId, recentIds, favs]);

  const quickAdd = (f: FoodItem) => {
    const s = f.servings[0];
    addFoodLog(makeFoodLog(f, s.grams, s.label, 1, meal, date));
    setJustAdded(`Added ${f.name.split(' (')[0]} to ${MEAL_META[meal].label}`);
    setTimeout(() => setJustAdded(null), 1800);
  };

  return (
    <StackScreen title={`Add to ${MEAL_META[meal].label}`} scroll={false}
      right={<Pressable accessibilityRole="button" accessibilityLabel="Add custom food" onPress={() => router.push('/food/custom')} hitSlop={8}><Ionicons name="create-outline" size={24} color={colors.primary} /></Pressable>}>
      <View style={{ paddingHorizontal: spacing.lg, paddingTop: spacing.md, gap: 10 }}>
        <ChipRow>
          {MEAL_ORDER.map((m) => <Chip key={m} label={MEAL_META[m].label} emoji={MEAL_META[m].emoji} selected={meal === m} onPress={() => setMeal(m)} />)}
        </ChipRow>
        <Row style={{ backgroundColor: colors.card, borderRadius: 16, paddingHorizontal: 12, borderWidth: 1, borderColor: colors.border, gap: 8 }}>
          <Ionicons name="search" size={20} color={colors.textFaint} />
          <TextInput value={q} onChangeText={setQ} placeholder="Search roti, dal, paneer, idli…" placeholderTextColor={colors.textFaint} accessibilityLabel="Search foods"
            style={{ flex: 1, fontSize: 16, paddingVertical: 12, color: colors.text }} autoCorrect={false} returnKeyType="search" />
          {q ? <Pressable accessibilityLabel="Clear search" onPress={() => setQ('')} hitSlop={8}><Ionicons name="close-circle" size={20} color={colors.textFaint} /></Pressable> : null}
        </Row>
        {!q && <Segmented value={tab} onChange={setTab} options={[{ value: 'all', label: 'All' }, { value: 'recent', label: 'Recent' }, { value: 'favorites', label: 'Favorites' }, { value: 'meals', label: 'My meals' }]} />}
        {tab !== 'meals' && (
          <ChipRow>
            <Chip label="All categories" selected={!category} onPress={() => setCategory(null)} />
            {FOOD_CATEGORIES.map((c) => <Chip key={c} label={c} emoji={CATEGORY_EMOJI[c]} selected={category === c} onPress={() => setCategory(category === c ? null : c)} />)}
          </ChipRow>
        )}
        {hiddenCount > 0 && !q && <Text variant="caption" muted>{hiddenCount} foods hidden by your dietary exclusions (Profile → Dietary preferences).</Text>}
        {justAdded && <Text variant="caption" color={colors.primaryDark} style={{ fontWeight: '700' }} accessibilityLiveRegion="polite">✓ {justAdded}</Text>}
      </View>

      <View style={{ flex: 1, paddingHorizontal: spacing.lg }}>
        {tab === 'meals' && !q ? (
          savedMeals.length === 0 ? <EmptyState emoji="🥘" title="No saved meals yet" body="In your diary, tap “Save as meal” on a meal you eat often. It’ll show up here for one-tap logging." /> : (
            <View style={{ paddingTop: 8 }}>
              {savedMeals.map((m) => {
                const kcal = Math.round(m.items.reduce((s, i) => s + i.macros.calories, 0));
                return (
                  <Card key={m.id} style={{ marginBottom: 10 }}>
                    <Text variant="heading">{m.name}</Text>
                    <Text variant="caption" muted>{m.items.length} items · {kcal} kcal</Text>
                    <Row style={{ gap: 8, marginTop: 10 }}>
                      <Button small title={`Log to ${MEAL_META[meal].label}`} onPress={() => {
                        addFoodLogs(m.items.map((i) => ({ date, meal, foodId: i.foodId, recipeId: null, name: i.name, grams: i.grams, servingLabel: `${Math.round(i.grams)} g`, quantity: 1, macros: i.macros, estimated: true })));
                        router.back();
                      }} />
                      <Button small variant="ghost" title="Delete" onPress={() => Alert.alert('Delete saved meal?', m.name, [{ text: 'Cancel' }, { text: 'Delete', style: 'destructive', onPress: () => removeSavedMeal(m.id) }])} />
                    </Row>
                  </Card>
                );
              })}
            </View>
          )
        ) : list.length === 0 ? (
          q ? <EmptyState emoji="🔎" title={`No match for “${q}”`} body="Try a simpler word, or add it as a custom food." action="Add custom food" onAction={() => router.push('/food/custom')} />
            : <EmptyState emoji={tab === 'favorites' ? '💚' : '🕘'} title={tab === 'favorites' ? 'No favorites yet' : 'Nothing recent'} body={tab === 'favorites' ? 'Tap the heart on a food to save it here.' : 'Foods you log will appear here for quick re-adding.'} />
        ) : (
          <FlatList data={list} keyExtractor={(f) => f.id} keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingBottom: 60 }}
            renderItem={({ item: f }) => (
              <FoodResultRow food={f} favorite={favs.includes(f.id)} onPress={() => router.push({ pathname: '/food/[id]', params: { id: f.id, meal, date } })} onQuickAdd={() => quickAdd(f)} />
            )} />
        )}
      </View>
    </StackScreen>
  );
}
