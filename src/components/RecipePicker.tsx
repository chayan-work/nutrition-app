import React, { useMemo, useState } from 'react';
import { FlatList, Modal, Pressable, TextInput, View } from 'react-native';
import { rankRecipes } from '@/core/recommend';
import { bestServings } from '@/core/planner';
import type { MealType } from '@/core/types';
import { RECIPES } from '@/data/recipes';
import { useAppStore } from '@/store/useAppStore';
import { MEAL_META, spacing, useTheme } from '@/theme';
import { Button, EmptyState, Row, Text } from './ui';

/** Modal list of recipes safe for the user, ranked for a meal slot. */
export function RecipePicker({ visible, meal, title, onPick, onClose, slotKcal, slotProtein }: { visible: boolean; meal: MealType; title: string; onPick: (recipeId: string, servings: number) => void; onClose: () => void; slotKcal?: number; slotProtein?: number }) {
  const { colors } = useTheme();
  const profile = useAppStore((s) => s.profile)!;
  const [q, setQ] = useState('');
  const [allMeals, setAllMeals] = useState(false);
  const list = useMemo(() => {
    const r = rankRecipes(RECIPES, { profile, meal: allMeals ? undefined : meal, remaining: slotKcal ? { calories: slotKcal * 1.1, protein: slotProtein ?? 0 } : undefined });
    return q.trim() ? r.filter((x) => x.recipe.name.toLowerCase().includes(q.toLowerCase())) : r;
  }, [profile, meal, allMeals, q, slotKcal, slotProtein]);
  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose} transparent>
      <View style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.4)', justifyContent: 'flex-end' }}>
        <View style={{ backgroundColor: colors.bg, borderTopLeftRadius: 24, borderTopRightRadius: 24, maxHeight: '82%', padding: spacing.lg }}>
          <Row style={{ justifyContent: 'space-between', marginBottom: 10 }}>
            <Text variant="heading">{title}</Text>
            <Button small variant="ghost" title="Close" onPress={onClose} />
          </Row>
          {slotKcal ? <Text variant="caption" muted style={{ marginBottom: 6 }}>Servings are auto-adjusted to keep this meal near {Math.round(slotKcal)} kcal, so your daily targets stay on track.</Text> : null}
          <TextInput value={q} onChangeText={setQ} placeholder="Search recipes" placeholderTextColor={colors.textFaint} accessibilityLabel="Search recipes"
            style={{ backgroundColor: colors.card, borderRadius: 14, padding: 12, fontSize: 16, color: colors.text, borderWidth: 1, borderColor: colors.border }} />
          <Row style={{ marginVertical: 8 }}>
            <Pressable accessibilityRole="button" onPress={() => setAllMeals(!allMeals)}><Text variant="caption" color={colors.primary} style={{ fontWeight: '700' }}>{allMeals ? `Show ${MEAL_META[meal].label.toLowerCase()} ideas only` : 'Show all meal types'}</Text></Pressable>
          </Row>
          <FlatList data={list} keyExtractor={(x) => x.recipe.id} ListEmptyComponent={<EmptyState emoji="🥣" title="No matching recipes" />}
            renderItem={({ item }) => (
              <Pressable accessibilityRole="button" onPress={() => { onPick(item.recipe.id, slotKcal ? bestServings(item.recipe, slotKcal) : 1); onClose(); }} style={{ paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: colors.border }}>
                <Text variant="heading" style={{ fontSize: 15 }}>{item.recipe.emoji} {item.recipe.name}</Text>
                {(() => { const sv = slotKcal ? bestServings(item.recipe, slotKcal) : 1; return (
                  <Text variant="caption" muted>{sv !== 1 ? `${sv}× → ` : ''}{Math.round(item.nutrition.calories * sv)} kcal · {Math.round(item.nutrition.protein * sv)} g protein · {item.recipe.prepMin + item.recipe.cookMin} min · ₹{item.recipe.costPerServing}</Text>); })()}
              </Pressable>
            )} />
        </View>
      </View>
    </Modal>
  );
}
