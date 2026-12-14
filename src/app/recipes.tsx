import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import React, { useMemo, useState } from 'react';
import { TextInput, View } from 'react-native';
import { RecipeCard } from '@/components/RecipeCard';
import { Banner, Chip, ChipRow, EmptyState, Row, StackScreen, Text } from '@/components/ui';
import { mealForHour } from '@/core/dates';
import { rankRecipes } from '@/core/recommend';
import type { MealType } from '@/core/types';
import { RECIPES, RECIPE_CATEGORIES, recipeNutrition } from '@/data/recipes';
import { useDay, useTodayKey } from '@/hooks/useNutrition';
import { useAppStore } from '@/store/useAppStore';
import { MEAL_META, MEAL_ORDER, spacing, useTheme } from '@/theme';

export default function Recipes() {
  const { colors } = useTheme();
  const profile = useAppStore((s) => s.profile)!;
  const favs = useAppStore((s) => s.favoriteRecipeIds);
  const toggleFav = useAppStore((s) => s.toggleFavoriteRecipe);
  const day = useDay(useTodayKey());
  const [text, setText] = useState('');
  const [have, setHave] = useState('');
  const [meal, setMeal] = useState<MealType | null>(null);
  const [cat, setCat] = useState<string | null>(null);
  const [maxMin, setMaxMin] = useState<number | null>(null);
  const [maxCost, setMaxCost] = useState<number | null>(null);
  const [fitOnly, setFitOnly] = useState(false);
  const [favOnly, setFavOnly] = useState(false);

  const remaining = day.budget!.remaining;
  const results = useMemo(() => {
    const haveList = have.split(/[,\s]+/).map((x) => x.trim()).filter(Boolean);
    let r = rankRecipes(RECIPES, {
      profile, meal: meal ?? undefined, maxMinutes: maxMin ?? undefined, maxCost: maxCost ?? undefined,
      remaining: { calories: Math.max(remaining.calories, 0), protein: Math.max(remaining.protein, 0) }, have: haveList.length ? haveList : undefined,
    });
    if (cat) { const c = RECIPE_CATEGORIES.find((x) => x.id === cat)!; r = r.filter((x) => c.test(x.recipe, x.nutrition)); }
    if (text.trim()) { const t = text.toLowerCase(); r = r.filter((x) => x.recipe.name.toLowerCase().includes(t) || x.recipe.description.toLowerCase().includes(t)); }
    if (fitOnly) r = r.filter((x) => x.fitsCalories);
    if (favOnly) r = r.filter((x) => favs.includes(x.recipe.id));
    return r;
  }, [profile, meal, maxMin, maxCost, remaining.calories, remaining.protein, have, cat, text, fitOnly, favOnly, favs]);

  const hiddenByDiet = RECIPES.length - rankRecipes(RECIPES, { profile }).length;
  const rec = results.find((r) => r.fitsCalories);
  const nowMeal = mealForHour(new Date().getHours());

  return (
    <StackScreen title="Recipes">
      <Text muted>Affordable Indian meals matched to your goals.</Text>

      <Row style={{ backgroundColor: colors.card, borderRadius: 16, paddingHorizontal: 12, borderWidth: 1, borderColor: colors.border, gap: 8, marginTop: spacing.md }}>
        <Ionicons name="search" size={20} color={colors.textFaint} />
        <TextInput value={text} onChangeText={setText} placeholder="Search recipes" placeholderTextColor={colors.textFaint} accessibilityLabel="Search recipes" style={{ flex: 1, fontSize: 16, paddingVertical: 12, color: colors.text }} />
      </Row>
      <Row style={{ backgroundColor: colors.card, borderRadius: 16, paddingHorizontal: 12, borderWidth: 1, borderColor: colors.border, gap: 8, marginTop: 8 }}>
        <Ionicons name="basket-outline" size={20} color={colors.textFaint} />
        <TextInput value={have} onChangeText={setHave} placeholder="Ingredients I have: egg, cucumber…" placeholderTextColor={colors.textFaint} accessibilityLabel="Ingredients you have" autoCapitalize="none" style={{ flex: 1, fontSize: 16, paddingVertical: 12, color: colors.text }} />
      </Row>

      <View style={{ marginTop: 12, gap: 8 }}>
        <ChipRow>
          <Chip label="Any meal" selected={!meal} onPress={() => setMeal(null)} />
          {MEAL_ORDER.map((m) => <Chip key={m} label={MEAL_META[m].label} emoji={MEAL_META[m].emoji} selected={meal === m} onPress={() => setMeal(meal === m ? null : m)} />)}
        </ChipRow>
        <ChipRow>
          {RECIPE_CATEGORIES.map((c) => <Chip key={c.id} label={c.label} emoji={c.emoji} selected={cat === c.id} onPress={() => setCat(cat === c.id ? null : c.id)} />)}
        </ChipRow>
        <ChipRow>
          <Chip label="≤ 15 min" selected={maxMin === 15} onPress={() => setMaxMin(maxMin === 15 ? null : 15)} />
          <Chip label="≤ 30 min" selected={maxMin === 30} onPress={() => setMaxMin(maxMin === 30 ? null : 30)} />
          <Chip label="≤ ₹30" selected={maxCost === 30} onPress={() => setMaxCost(maxCost === 30 ? null : 30)} />
          <Chip label="≤ ₹50" selected={maxCost === 50} onPress={() => setMaxCost(maxCost === 50 ? null : 50)} />
          <Chip label="Fits my calories" emoji="🎯" selected={fitOnly} onPress={() => setFitOnly(!fitOnly)} />
          <Chip label="Saved" emoji="💚" selected={favOnly} onPress={() => setFavOnly(!favOnly)} />
        </ChipRow>
      </View>

      <View style={{ marginTop: 12 }}>
        <Banner tone="info">{`Showing recipes safe for your ${profile.diet === 'veg' ? 'vegetarian' : profile.diet === 'egg' ? 'eggetarian' : 'non-vegetarian'} diet${profile.allergies.length ? `, avoiding ${profile.allergies.join(', ')}` : ''}${hiddenByDiet ? ` (${hiddenByDiet} hidden)` : ''}. Remaining today: ${Math.round(remaining.calories)} kcal, ${Math.max(0, Math.round(remaining.protein))} g protein.`}</Banner>
      </View>

      {rec && !text && !cat && !have && (
        <View style={{ marginTop: 16 }}>
          <Text variant="label" muted style={{ marginBottom: 8 }}>Best pick for {MEAL_META[nowMeal].label.toLowerCase()} right now</Text>
          <RecipeCard recipe={rec.recipe} nutrition={rec.nutrition} note={rec.reasons.join(' · ')} favorite={favs.includes(rec.recipe.id)} onToggleFavorite={() => toggleFav(rec.recipe.id)}
            onPress={() => router.push({ pathname: '/recipe/[id]', params: { id: rec.recipe.id } })} />
        </View>
      )}

      <Text variant="label" muted style={{ marginTop: 20, marginBottom: 8 }}>{results.length} recipe{results.length === 1 ? '' : 's'}</Text>
      {results.length === 0 ? (
        <EmptyState emoji="🥣" title="No recipes match" body="Loosen a filter, or check your allergy and dislike settings in Profile." />
      ) : (
        <View style={{ gap: spacing.md }}>
          {results.map((r) => (
            <RecipeCard key={r.recipe.id} recipe={r.recipe} nutrition={recipeNutrition(r.recipe).perServing} favorite={favs.includes(r.recipe.id)} onToggleFavorite={() => toggleFav(r.recipe.id)}
              note={r.matchedIngredients.length ? `uses ${r.matchedIngredients.join(', ')}` : r.fitsCalories ? undefined : 'over your remaining calories'}
              onPress={() => router.push({ pathname: '/recipe/[id]', params: { id: r.recipe.id } })} />
          ))}
        </View>
      )}
    </StackScreen>
  );
}
