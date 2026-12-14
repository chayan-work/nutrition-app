import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import React, { useMemo, useState } from 'react';
import { Alert, Pressable, View } from 'react-native';
import { RecipePicker } from '@/components/RecipePicker';
import { Banner, Button, Card, Chip, ChipRow, EmptyState, ProgressBar, Row, StackScreen, Stepper, Text } from '@/components/ui';
import { addDays, fromDateKey, shortDay, toDateKey } from '@/core/dates';
import { uuid } from '@/core/id';
import { makeRecipeLog } from '@/core/diary';
import { dayMacros, generatePlan, itemMacros, newPlanItem, type MealPlan, type PlanItem } from '@/core/planner';
import { shoppingFromPlan } from '@/core/shopping';
import type { MealType } from '@/core/types';
import { RECIPE_BY_ID, recipeOilGrams } from '@/data/recipes';
import { useAllFoods } from '@/hooks/useNutrition';
import { useAppStore } from '@/store/useAppStore';
import { MEAL_META, MEAL_ORDER, spacing, useTheme } from '@/theme';

export default function Planner() {
  const { colors } = useTheme();
  const today = toDateKey();
  const profile = useAppStore((s) => s.profile)!;
  const targets = useAppStore((s) => s.targets)!;
  const plans = useAppStore((s) => s.mealPlans);
  const activeId = useAppStore((s) => s.activePlanId);
  const { savePlan, setActivePlan, deletePlan, updatePlanItem, addPlanItem, removePlanItem, copyPlanDay, togglePlanFavorite, addShopping, addFoodLog } = useAppStore.getState();
  const plan = plans.find((p) => p.id === activeId) ?? null;
  const { byId } = useAllFoods();
  const [dayIdx, setDayIdx] = useState(0);
  const [picker, setPicker] = useState<{ meal: MealType; swapId?: string } | null>(null);
  const [copying, setCopying] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const flash = (t: string) => { setToast(t); setTimeout(() => setToast(null), 2200); };
  const dates = plan ? Object.keys(plan.days).sort() : [];
  const date = dates[Math.min(dayIdx, Math.max(dates.length - 1, 0))];
  const items = plan && date ? plan.days[date] ?? [] : [];
  const totals = useMemo(() => dayMacros(items), [items]);
  const kcalPct = totals.calories / targets.calories;
  const offTarget = items.length > 0 && (kcalPct < 0.85 || kcalPct > 1.1);

  const generate = () => {
    const days = generatePlan(profile, targets, today, 7);
    const p: MealPlan = { id: uuid(), name: `Week of ${fromDateKey(today).toLocaleDateString(undefined, { day: 'numeric', month: 'short' })}`, start: today, days };
    savePlan(p); setDayIdx(0);
    if (Object.values(days).every((d) => d.length === 0)) flash('No recipes match your diet and allergies.');
  };

  const makeShopping = () => {
    if (!plan) return;
    const entries = shoppingFromPlan(Object.values(plan.days).flat(), byId);
    addShopping(entries.map((e) => ({ name: e.name, grams: e.grams, foodId: e.foodId })));
    router.push('/shopping');
  };

  return (
    <StackScreen title="Meal planner"
      right={plan ? <Pressable accessibilityRole="button" accessibilityLabel={plan.favorite ? 'Unfavorite plan' : 'Favorite plan'} hitSlop={8} onPress={() => togglePlanFavorite(plan.id)}><Ionicons name={plan.favorite ? 'heart' : 'heart-outline'} size={26} color={plan.favorite ? colors.danger : colors.text} /></Pressable> : undefined}>
      {!plan ? (
        <>
          <EmptyState emoji="🗓️" title="Plan your week" body={`Generate a 7-day Indian meal plan around ${targets.calories} kcal and ${targets.protein} g protein, respecting your diet and allergies.`} />
          <Button title="Generate 7-day plan" icon="sparkles" onPress={generate} />
          <View style={{ marginTop: 12 }}><Banner tone="info">Plans are built by a rule-based planner from your recipe library and targets. You can swap any meal or change servings afterwards.</Banner></View>
        </>
      ) : (
        <>
          <Row style={{ justifyContent: 'space-between' }}>
            <View><Text variant="title">{plan.name}</Text><Text variant="caption" muted>{items.length ? `${Math.round(totals.calories)} kcal · ${Math.round(totals.protein)} g protein` : 'No meals this day'}</Text></View>
            <Button small variant="secondary" icon="refresh" title="Regenerate" onPress={() => Alert.alert('Replace this plan?', 'This creates a new plan and keeps the old one in saved plans.', [{ text: 'Cancel' }, { text: 'Regenerate', onPress: generate }])} />
          </Row>

          <View style={{ marginTop: spacing.md }}>
            <ChipRow>{dates.map((d, i) => <Chip key={d} label={`${shortDay(d)} ${fromDateKey(d).getDate()}`} selected={i === dayIdx} onPress={() => { setDayIdx(i); setCopying(false); }} />)}</ChipRow>
          </View>

          <Card style={{ marginTop: spacing.md }}>
            <Row style={{ justifyContent: 'space-between' }}><Text variant="caption" style={{ fontWeight: '700' }}>Calories</Text><Text variant="caption" muted>{Math.round(totals.calories)} / {targets.calories}</Text></Row>
            <ProgressBar value={kcalPct} />
            <Row style={{ justifyContent: 'space-between', marginTop: 10 }}><Text variant="caption" style={{ fontWeight: '700' }}>Protein</Text><Text variant="caption" muted>{Math.round(totals.protein)} / {targets.protein} g</Text></Row>
            <ProgressBar value={totals.protein / targets.protein} color={colors.protein} />
            {offTarget && <View style={{ marginTop: 10 }}><Banner tone="warn">{kcalPct < 0.85 ? 'This day is well under your calorie target. Add a meal or raise servings.' : 'This day is over your calorie target. Lower servings or swap a meal.'}</Banner></View>}
          </Card>

          {MEAL_ORDER.map((meal) => {
            const rows = items.filter((i) => i.meal === meal);
            const slotActive = rows.length > 0 || profile.mealsPerDay >= 4 || (meal !== 'snack' && (meal !== 'breakfast' || profile.mealsPerDay >= 3));
            if (!slotActive) return null;
            return (
              <View key={meal} style={{ marginTop: spacing.lg }}>
                <Row style={{ justifyContent: 'space-between', marginBottom: 6 }}>
                  <Text variant="heading">{MEAL_META[meal].emoji} {MEAL_META[meal].label}</Text>
                  <Button small variant="ghost" icon="add" title="Add" onPress={() => setPicker({ meal })} />
                </Row>
                {rows.length === 0 && <Text variant="caption" muted>Nothing planned.</Text>}
                {rows.map((it) => <PlanRow key={it.id} item={it} onServings={(s) => updatePlanItem(plan.id, date, { ...it, servings: s })}
                  onSwap={() => setPicker({ meal, swapId: it.id })} onRemove={() => removePlanItem(plan.id, date, it.id)}
                  onLog={() => { const r = RECIPE_BY_ID[it.recipeId]; addFoodLog(makeRecipeLog(r, it.servings, it.meal, date)); flash(`Logged ${r.name} to ${date === today ? 'today' : date}`); }}
                  onOpen={() => router.push({ pathname: '/recipe/[id]', params: { id: it.recipeId } })} />)}
              </View>
            );
          })}

          <Row style={{ gap: 8, marginTop: spacing.lg, flexWrap: 'wrap' }}>
            <Button small variant="secondary" icon="copy-outline" title="Copy this day to…" onPress={() => setCopying(!copying)} disabled={!items.length} />
            <Button small icon="cart-outline" title="Shopping list for week" onPress={makeShopping} />
          </Row>
          {copying && (
            <Card style={{ marginTop: 10 }}>
              <Text variant="caption" muted style={{ marginBottom: 8 }}>Replace which day with {shortDay(date)}’s meals?</Text>
              <ChipRow wrap>{dates.filter((d) => d !== date).map((d) => <Chip key={d} label={`${shortDay(d)} ${fromDateKey(d).getDate()}`} onPress={() => { copyPlanDay(plan.id, date, d); setCopying(false); flash(`Copied to ${shortDay(d)}`); }} />)}</ChipRow>
            </Card>
          )}

          {plans.length > 1 && (
            <>
              <Text variant="label" muted style={{ marginTop: 28, marginBottom: 8 }}>Saved plans</Text>
              {[...plans].sort((a, b) => Number(!!b.favorite) - Number(!!a.favorite)).map((p) => (
                <Card key={p.id} style={{ marginBottom: 8, padding: 12 }}>
                  <Row style={{ justifyContent: 'space-between' }}>
                    <Pressable accessibilityRole="button" style={{ flex: 1 }} onPress={() => { setActivePlan(p.id); setDayIdx(0); }}>
                      <Text variant="heading" style={{ fontSize: 15 }}>{p.favorite ? '💚 ' : ''}{p.name}{p.id === plan.id ? ' · active' : ''}</Text>
                    </Pressable>
                    <Button small variant="ghost" title="Delete" onPress={() => Alert.alert('Delete plan?', p.name, [{ text: 'Cancel' }, { text: 'Delete', style: 'destructive', onPress: () => deletePlan(p.id) }])} />
                  </Row>
                </Card>
              ))}
            </>
          )}
        </>
      )}
      {toast && <View style={{ marginTop: 12 }} accessibilityLiveRegion="polite"><Banner tone="ok" icon="checkmark-circle">{toast}</Banner></View>}

      {picker && plan && (
        <RecipePicker visible meal={picker.meal} title={picker.swapId ? `Swap ${MEAL_META[picker.meal].label.toLowerCase()}` : `Add to ${MEAL_META[picker.meal].label.toLowerCase()}`} onClose={() => setPicker(null)}
          slotKcal={picker.swapId ? Math.max(150, itemMacros(items.find((i) => i.id === picker.swapId)!).calories) : Math.max(150, targets.calories - totals.calories)}
          slotProtein={picker.swapId ? itemMacros(items.find((i) => i.id === picker.swapId)!).protein : Math.max(0, targets.protein - totals.protein)}
          onPick={(rid, servings) => {
            if (picker.swapId) { const old = items.find((i) => i.id === picker.swapId); if (old) updatePlanItem(plan.id, date, { ...old, recipeId: rid, servings }); }
            else addPlanItem(plan.id, date, newPlanItem(picker.meal, rid, servings));
          }} />
      )}
    </StackScreen>
  );
}

function PlanRow({ item, onServings, onSwap, onRemove, onLog, onOpen }: { item: PlanItem; onServings: (s: number) => void; onSwap: () => void; onRemove: () => void; onLog: () => void; onOpen: () => void }) {
  const r = RECIPE_BY_ID[item.recipeId];
  const m = itemMacros(item);
  if (!r) return null;
  return (
    <Card style={{ marginBottom: 8, padding: 12 }}>
      <Pressable accessibilityRole="button" onPress={onOpen}>
        <Text variant="heading" style={{ fontSize: 15 }}>{r.emoji} {r.name}</Text>
        <Text variant="caption" muted>{Math.round(m.calories)} kcal · {Math.round(m.protein)} g protein · {Math.round(m.fiber)} g fiber · oil {recipeOilGrams(r, item.servings / r.servings)} g</Text>
        <Text variant="caption" muted style={{ fontSize: 11.5 }}>Tap for ingredients (raw & cooked weights) and method</Text>
      </Pressable>
      <Row style={{ justifyContent: 'space-between', marginTop: 8, flexWrap: 'wrap', gap: 6 }}>
        <Stepper value={item.servings} step={0.25} min={0.25} max={4} onChange={onServings} format={(v) => `${v}×`} />
        <Row style={{ gap: 2 }}>
          <Button small variant="ghost" title="Swap" onPress={onSwap} />
          <Button small variant="ghost" title="Log" onPress={onLog} />
          <Button small variant="ghost" title="Remove" onPress={onRemove} />
        </Row>
      </Row>
    </Card>
  );
}
