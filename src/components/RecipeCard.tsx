import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import React from 'react';
import { Pressable, View } from 'react-native';
import type { Macros } from '@/core/types';
import { recipeTotalMin, type Recipe } from '@/data/recipes';
import { radius, shadow, useTheme } from '@/theme';
import { Row, Text } from './ui';

const GRADIENTS: [string, string][] = [['#BDEFC9', '#7ED6A0'], ['#FFE2B8', '#FFC57A'], ['#D5E6FF', '#9CC4F7'], ['#F7D5E8', '#EFA6CF'], ['#E6DBFF', '#BBA3F5'], ['#FFD9CF', '#FFA98F']];
const hash = (s: string) => [...s].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7);

/** Shows the recipe photo when `imageUrl` exists; otherwise a gradient with the recipe emoji. */
export function RecipeImage({ recipe, height = 120, radiusPx = radius.lg }: { recipe: Recipe; height?: number; radiusPx?: number }) {
  const g = GRADIENTS[hash(recipe.id) % GRADIENTS.length];
  if (recipe.imageUrl) return <Image source={{ uri: recipe.imageUrl }} style={{ height, borderRadius: radiusPx }} contentFit="cover" accessibilityLabel={recipe.name} />;
  return (
    <LinearGradient colors={g} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ height, borderRadius: radiusPx, alignItems: 'center', justifyContent: 'center' }} accessibilityLabel={`${recipe.name} illustration`}>
      <Text style={{ fontSize: height * 0.45 }}>{recipe.emoji}</Text>
    </LinearGradient>
  );
}

export function RecipeCard({ recipe, nutrition, onPress, favorite, onToggleFavorite, note }: {
  recipe: Recipe; nutrition: Macros; onPress: () => void; favorite?: boolean; onToggleFavorite?: () => void; note?: string;
}) {
  const { colors, isDark } = useTheme();
  const stat = (label: string, v: number, c: string) => (
    <View style={{ alignItems: 'center', flex: 1 }}><Text variant="heading" color={c} style={{ fontSize: 15 }}>{Math.round(v)}</Text><Text variant="caption" muted style={{ fontSize: 11 }}>{label}</Text></View>
  );
  return (
    <View style={[{ backgroundColor: colors.card, borderRadius: radius.lg, padding: 10 }, shadow(colors, isDark)]}>
      <Pressable accessibilityRole="button" accessibilityLabel={`${recipe.name}, ${Math.round(nutrition.calories)} calories, ${Math.round(nutrition.protein)} grams protein`} onPress={onPress}
        style={({ pressed }) => ({ opacity: pressed ? 0.9 : 1 })}>
        <RecipeImage recipe={recipe} />
        <View style={{ paddingHorizontal: 4, paddingTop: 10 }}>
          <Text variant="heading" numberOfLines={2}>{recipe.name}</Text>
          {note ? <Text variant="caption" color={colors.primaryDark} style={{ fontWeight: '600' }} numberOfLines={1}>{note}</Text> : null}
          <Row style={{ marginTop: 10 }}>
            {stat('kcal', nutrition.calories, colors.text)}{stat('protein g', nutrition.protein, colors.protein)}{stat('carbs g', nutrition.carbs, colors.carbs)}{stat('fat g', nutrition.fat, colors.fat)}{stat('fiber g', nutrition.fiber, colors.fiber)}
          </Row>
          <Row style={{ marginTop: 10, gap: 12, flexWrap: 'wrap' }}>
            <Text variant="caption" muted>⏱ {recipeTotalMin(recipe)} min</Text>
            <Text variant="caption" muted>👩‍🍳 {recipe.difficulty}</Text>
            <Text variant="caption" muted>~₹{recipe.costPerServing}/serving</Text>
          </Row>
        </View>
      </Pressable>
      {onToggleFavorite && (
        <Pressable accessibilityRole="button" accessibilityLabel={favorite ? 'Remove favorite' : 'Save recipe'} onPress={onToggleFavorite} hitSlop={8}
          style={{ position: 'absolute', top: 18, right: 18, width: 34, height: 34, borderRadius: 17, backgroundColor: 'rgba(255,255,255,0.9)', alignItems: 'center', justifyContent: 'center' }}>
          <Ionicons name={favorite ? 'heart' : 'heart-outline'} size={20} color={favorite ? '#D64545' : '#333'} />
        </Pressable>
      )}
    </View>
  );
}
