import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import React, { useState } from 'react';
import { Alert, Pressable, View } from 'react-native';
import { DiaryRow } from '@/components/FoodRows';
import { Banner, Button, Card, EmptyState, Row, Screen, Text } from '@/components/ui';
import { addDays, formatDate } from '@/core/dates';
import { LOGGING_METHODS } from '@/services/logging';
import { useDay, useTodayKey } from '@/hooks/useNutrition';
import { useAppStore } from '@/store/useAppStore';
import { MEAL_META, MEAL_ORDER, spacing, useTheme } from '@/theme';

export default function FoodDiary() {
  const { colors } = useTheme();
  const today = useTodayKey();
  const [date, setDate] = useState(today);
  const day = useDay(date);
  const targets = useAppStore((s) => s.targets)!;
  const remove = useAppStore((s) => s.removeFoodLog);
  const copy = useAppStore((s) => s.copyMealFromDate);
  const saveMeal = useAppStore((s) => s.saveMeal);
  const isToday = date === today;

  // running "what's left" after each meal
  let runKcal = targets.calories;
  let runProtein = targets.protein;

  const confirmSaveMeal = (meal: (typeof MEAL_ORDER)[number]) => {
    const logs = day.byMeal[meal];
    if (!logs.length) return;
    saveMeal(`${MEAL_META[meal].label} · ${logs.map((l) => l.name.split(' (')[0]).slice(0, 2).join(' + ')}`.slice(0, 60),
      logs.map((l) => ({ foodId: l.foodId, name: l.name, grams: l.grams, macros: l.macros })));
    Alert.alert('Saved', 'Find it under “My meals” when you add food.');
  };

  return (
    <Screen bottomPad={110}>
      <Row style={{ justifyContent: 'space-between' }}>
        <Text variant="title">Food diary</Text>
        <Row style={{ gap: 4 }}>
          <Pressable accessibilityLabel="Previous day" accessibilityRole="button" hitSlop={10} onPress={() => setDate(addDays(date, -1))}><Ionicons name="chevron-back" size={24} color={colors.text} /></Pressable>
          <Pressable accessibilityRole="button" onPress={() => setDate(today)}><Text variant="heading" style={{ minWidth: 76, textAlign: 'center' }}>{isToday ? 'Today' : formatDate(date)}</Text></Pressable>
          <Pressable accessibilityLabel="Next day" accessibilityRole="button" hitSlop={10} disabled={isToday} onPress={() => setDate(addDays(date, 1))}><Ionicons name="chevron-forward" size={24} color={isToday ? colors.border : colors.text} /></Pressable>
        </Row>
      </Row>

      <Card style={{ marginTop: spacing.lg }}>
        <Row style={{ justifyContent: 'space-around' }}>
          {[['Eaten', Math.round(day.consumed.calories), 'kcal'], ['Left', Math.round(targets.calories - day.consumed.calories), 'kcal'], ['Protein left', Math.round(targets.protein - day.consumed.protein), 'g']].map(([l, v, u]) => (
            <View key={l as string} style={{ alignItems: 'center' }}>
              <Text variant="title" color={(v as number) < 0 ? colors.danger : colors.text}>{(v as number).toLocaleString()}</Text>
              <Text variant="caption" muted>{l} ({u})</Text>
            </View>
          ))}
        </Row>
      </Card>

      <Row style={{ gap: spacing.md, marginTop: spacing.md }}>
        <Card style={{ flex: 1, padding: 12 }} onPress={() => router.push('/recipes')}><Text style={{ fontSize: 22 }}>🍛</Text><Text variant="heading" style={{ fontSize: 14, marginTop: 4 }}>Recipes</Text><Text variant="caption" muted>Ideas & alternatives</Text></Card>
        <Card style={{ flex: 1, padding: 12 }} onPress={() => router.push('/planner')}><Text style={{ fontSize: 22 }}>🗓️</Text><Text variant="heading" style={{ fontSize: 14, marginTop: 4 }}>Meal planner</Text><Text variant="caption" muted>Day & week plans</Text></Card>
        <Card style={{ flex: 1, padding: 12 }} onPress={() => router.push('/water')}><Text style={{ fontSize: 22 }}>💧</Text><Text variant="heading" style={{ fontSize: 14, marginTop: 4 }}>Water</Text><Text variant="caption" muted>Hydration</Text></Card>
      </Row>
      <Row style={{ gap: 8, marginTop: spacing.md, flexWrap: 'wrap' }}>
        {LOGGING_METHODS.map((m) => (
          <Pressable key={m.id} accessibilityRole="button" accessibilityState={{ disabled: !m.available }}
            onPress={() => {
              if (!m.available) { Alert.alert(`${m.label} logging unavailable`, m.unavailableReason); return; }
              router.push(m.id === 'photo' ? { pathname: '/food/photo', params: { date } } : { pathname: '/food/search', params: { meal: 'lunch', date } });
            }}
            style={{ paddingHorizontal: 12, paddingVertical: 8, borderRadius: 999, backgroundColor: m.available ? colors.primarySoft : colors.cardAlt, opacity: m.available ? 1 : 0.7 }}>
            <Text variant="caption" color={m.available ? colors.primaryDark : colors.textFaint} style={{ fontWeight: '700', fontSize: 13 }}>
              {{ manual: '🔍', photo: '📷', barcode: '▦', voice: '🎙️' }[m.id]} {m.label}{m.available ? '' : ' · soon'}
            </Text>
          </Pressable>
        ))}
      </Row>

      {MEAL_ORDER.map((meal) => {
        const logs = day.byMeal[meal];
        const tot = day.mealTotals[meal];
        runKcal -= tot.calories; runProtein -= tot.protein;
        return (
          <Card key={meal} style={{ marginTop: spacing.lg }}>
            <Row style={{ justifyContent: 'space-between' }}>
              <Row style={{ gap: 8 }}><Text style={{ fontSize: 22 }}>{MEAL_META[meal].emoji}</Text><Text variant="heading">{MEAL_META[meal].label}</Text></Row>
              <Text variant="heading">{Math.round(tot.calories)} <Text variant="caption" muted>kcal</Text></Text>
            </Row>
            {logs.length === 0 ? (
              <Text variant="caption" muted style={{ marginVertical: 12 }}>Nothing logged.</Text>
            ) : (
              <View style={{ marginTop: 6 }}>
                {logs.map((l) => (
                  <DiaryRow key={l.id} log={l}
                    onPress={() => l.foodId ? router.push({ pathname: '/food/[id]', params: { id: l.foodId, logId: l.id } }) : router.push({ pathname: '/recipe/[id]', params: { id: l.recipeId ?? '' } })}
                    onDelete={() => remove(l.id)} />
                ))}
                <Text variant="caption" muted style={{ marginTop: 4 }}>P {Math.round(tot.protein)} g · C {Math.round(tot.carbs)} g · F {Math.round(tot.fat)} g · Fiber {Math.round(tot.fiber)} g</Text>
              </View>
            )}
            <Row style={{ gap: 8, marginTop: 10, flexWrap: 'wrap' }}>
              <Button small variant="secondary" icon="add" title="Add food" onPress={() => router.push({ pathname: '/food/search', params: { meal, date } })} />
              {logs.length === 0 && (
                <Button small variant="ghost" icon="copy-outline" title="Copy yesterday" onPress={() => {
                  const n = copy(addDays(date, -1), date, meal);
                  if (!n) Alert.alert('Nothing to copy', `No ${MEAL_META[meal].label.toLowerCase()} logged the day before.`);
                }} />
              )}
              {logs.length > 0 && <Button small variant="ghost" icon="bookmark-outline" title="Save as meal" onPress={() => confirmSaveMeal(meal)} />}
            </Row>
            {logs.length > 0 && (
              <View style={{ marginTop: 10, paddingTop: 8, borderTopWidth: 1, borderTopColor: colors.border }}>
                <Text variant="caption" color={runKcal < 0 ? colors.danger : colors.primaryDark} style={{ fontWeight: '700' }}>
                  After {MEAL_META[meal].label.toLowerCase()}: {runKcal < 0 ? `${Math.round(-runKcal)} kcal over` : `${Math.round(runKcal)} kcal`} · {runProtein > 0 ? `${Math.round(runProtein)} g protein to go` : 'protein target met ✓'}
                </Text>
              </View>
            )}
          </Card>
        );
      })}

      {day.dayLogs.length === 0 && <EmptyState emoji="🍽️" title="Your diary is empty" body={isToday ? 'Add what you ate to see your remaining calories and protein.' : 'No food was logged on this day.'} action="Add food" onAction={() => router.push({ pathname: '/food/search', params: { meal: 'breakfast', date } })} />}
      <View style={{ marginTop: 16 }}><Banner tone="info">Values marked “~” are estimates from reference food data. Real calories vary with recipe, oil and portion.</Banner></View>
    </Screen>
  );
}
