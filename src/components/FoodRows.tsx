import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { Pressable, View } from 'react-native';
import { macrosForGrams } from '@/core/nutrition';
import type { FoodItem, FoodLog } from '@/core/types';
import { useTheme } from '@/theme';
import { Row, Text } from './ui';

export function VerificationTag({ food }: { food: Pick<FoodItem, 'verification'> }) {
  const { colors } = useTheme();
  const label = food.verification === 'user' ? 'Your entry' : food.verification === 'verified' ? 'Verified' : 'Estimated';
  return (
    <View style={{ alignSelf: 'flex-start', paddingHorizontal: 8, paddingVertical: 2, borderRadius: 8, backgroundColor: food.verification === 'estimated' ? colors.warnSoft : colors.primarySoft }}>
      <Text variant="caption" color={food.verification === 'estimated' ? colors.warn : colors.primaryDark} style={{ fontSize: 11, fontWeight: '700' }}>{label}</Text>
    </View>
  );
}

export function FoodResultRow({ food, onPress, onQuickAdd, favorite }: { food: FoodItem; onPress: () => void; onQuickAdd?: () => void; favorite?: boolean }) {
  const { colors } = useTheme();
  const s = food.servings[0];
  const m = macrosForGrams(food, s.grams);
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, borderBottomWidth: 1, borderBottomColor: colors.border }}>
      <Pressable accessibilityRole="button" accessibilityLabel={`${food.name}, ${m.calories} calories per ${s.label}`} onPress={onPress}
        style={({ pressed }) => ({ flex: 1, paddingVertical: 12, opacity: pressed ? 0.7 : 1 })}>
        <Row style={{ gap: 6 }}>
          <Text variant="heading" style={{ fontSize: 15, flexShrink: 1 }} numberOfLines={2}>{food.name}</Text>
          {favorite && <Ionicons name="heart" size={13} color={colors.danger} />}
        </Row>
        <Text variant="caption" muted>{s.label} · {m.calories} kcal · P {m.protein} g · C {m.carbs} g · F {m.fat} g</Text>
        <Text variant="caption" muted style={{ fontSize: 11.5 }}>{food.state === 'raw' ? 'Raw weight' : food.state === 'cooked' ? 'Cooked weight' : 'As served'} · {food.verification === 'user' ? 'your entry' : 'estimated'}</Text>
      </Pressable>
      {onQuickAdd && (
        <Pressable accessibilityRole="button" accessibilityLabel={`Quick add ${food.name}`} hitSlop={8} onPress={onQuickAdd}
          style={{ width: 36, height: 36, borderRadius: 18, backgroundColor: colors.primarySoft, alignItems: 'center', justifyContent: 'center' }}>
          <Ionicons name="add" size={22} color={colors.primaryDark} />
        </Pressable>
      )}
    </View>
  );
}

export function DiaryRow({ log, onPress, onDelete }: { log: FoodLog; onPress: () => void; onDelete: () => void }) {
  const { colors } = useTheme();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
      <Pressable accessibilityRole="button" accessibilityLabel={`${log.name}, ${Math.round(log.macros.calories)} calories. Edit`} onPress={onPress}
        style={({ pressed }) => ({ flex: 1, flexDirection: 'row', alignItems: 'center', paddingVertical: 10, gap: 10, opacity: pressed ? 0.7 : 1 })}>
        <View style={{ flex: 1 }}>
          <Text variant="body" style={{ fontWeight: '600' }} numberOfLines={1}>{log.name}</Text>
          <Text variant="caption" muted>{log.servingLabel} · {Math.round(log.grams)} g · P {log.macros.protein} g</Text>
        </View>
        <Text variant="heading" style={{ fontSize: 15 }}>{log.estimated ? '~' : ''}{Math.round(log.macros.calories)}</Text>
      </Pressable>
      <Pressable accessibilityRole="button" accessibilityLabel={`Delete ${log.name}`} hitSlop={10} onPress={onDelete}>
        <Ionicons name="close-circle-outline" size={22} color={colors.textFaint} />
      </Pressable>
    </View>
  );
}
