import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { Linking, Pressable, View } from 'react-native';
import type { Exercise } from '@/core/types';
import { Chip, ChipRow, Row, Text } from './ui';
import { ExerciseAnimation } from './ExerciseAnimation';
import { useTheme } from '@/theme';

export function targetLabel(mode: Exercise['mode'], sets: number, value: number, perSide?: boolean) {
  if (mode === 'timed') return value >= 120 ? `${Math.round(value / 60)} min` : `${sets > 1 ? `${sets} × ` : ''}${value} s${perSide ? ' / side' : ''}`;
  return `${sets} × ${value}${perSide ? ' / side' : ''}`;
}

export function WeightChips({ options, value, onChange, oneDumbbell }: { options: number[]; value: number; onChange: (kg: number) => void; oneDumbbell?: boolean }) {
  if (options.length <= 1) return null;
  return (
    <ChipRow wrap>
      {options.map((w) => <Chip key={w} label={w === 0 ? 'Bodyweight' : oneDumbbell ? `${w} kg` : `${w} kg each`} selected={value === w} onPress={() => onChange(w)} />)}
    </ChipRow>
  );
}

export function openDemo(name: string) {
  void Linking.openURL(`https://www.youtube.com/results?search_query=${encodeURIComponent(`${name} exercise proper form`)}`);
}

export function DemoLink({ name }: { name: string }) {
  const { colors } = useTheme();
  return (
    <Pressable accessibilityRole="link" accessibilityLabel={`Search a demo video for ${name}`} onPress={() => openDemo(name)} style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
      <Ionicons name="play-circle" size={20} color={colors.primary} />
      <Text variant="caption" color={colors.primary} style={{ fontWeight: '700', fontSize: 13.5 }}>Search a demo video</Text>
    </Pressable>
  );
}

/** Full instructions for an exercise (starting position, steps, modifications, mistakes, safety). */
export function ExerciseDetails({ ex, compact, animation = true, weightKg }: { ex: Exercise; compact?: boolean; animation?: boolean; weightKg?: number }) {
  const { colors } = useTheme();
  const list = (title: string, items: string[], numbered = false, tone?: string) => items.length ? (
    <View style={{ marginTop: 12 }}>
      <Text variant="label" color={tone ?? colors.textMuted}>{title}</Text>
      {items.map((t, i) => (
        <Row key={i} style={{ alignItems: 'flex-start', gap: 8, marginTop: 5 }}>
          <Text muted style={{ width: 18 }}>{numbered ? `${i + 1}.` : '•'}</Text>
          <Text style={{ flex: 1 }}>{t}</Text>
        </Row>
      ))}
    </View>
  ) : null;
  return (
    <View>
      {animation && <View style={{ marginBottom: 12 }}><ExerciseAnimation exerciseId={ex.id} weightKg={weightKg} /></View>}
      <Row style={{ gap: 6, flexWrap: 'wrap' }}>
        {ex.muscles.map((m) => <View key={m} style={{ paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999, backgroundColor: colors.primarySoft }}><Text variant="caption" color={colors.primaryDark} style={{ fontWeight: '700' }}>{m}</Text></View>)}
        {ex.equipment.map((m) => <View key={m} style={{ paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999, backgroundColor: colors.cardAlt }}><Text variant="caption" muted style={{ fontWeight: '700' }}>{m === 'dumbbell' ? 'Dumbbells' : m === 'walkpad' ? 'Walkpad' : 'Bodyweight'}</Text></View>)}
      </Row>
      <View style={{ marginTop: 12 }}><Text variant="label" muted>Starting position</Text><Text style={{ marginTop: 4 }}>{ex.startingPosition}</Text></View>
      {list('How to do it', ex.steps, true)}
      {list('Beginner modifications', ex.modifications)}
      {!compact && list('Common mistakes', ex.mistakes, false, colors.warn)}
      {list('Safety', ex.safety, false, colors.danger)}
      <View style={{ marginTop: 14 }}><DemoLink name={ex.name} /></View>
    </View>
  );
}
