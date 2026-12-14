import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import React from 'react';
import { Pressable, View } from 'react-native';
import { Card, Row, Screen, Text } from '@/components/ui';
import { bmi, bmiCategory } from '@/core/nutrition';
import { formatHeight, formatWeight, round } from '@/core/units';
import { useAppStore } from '@/store/useAppStore';
import { useTheme } from '@/theme';

type IconName = keyof typeof Ionicons.glyphMap;
const LINKS: { to: string; label: string; sub: string; icon: IconName }[] = [
  { to: '/plan', label: 'Transformation plan', sub: 'Phases, milestones, maintenance & muscle mode', icon: 'trending-up-outline' },
  { to: '/checkin', label: 'Weekly check-in', sub: 'Review the week and get feedback', icon: 'clipboard-outline' },
  { to: '/workout/customize', label: 'Workout settings', sub: 'Stage, sets, reps, dumbbell weights', icon: 'barbell-outline' },
];
const ITEMS: { section: string; label: string; sub: string; icon: IconName }[] = [
  { section: 'personal', label: 'Personal information', sub: 'Name, age, body, goal', icon: 'person-circle-outline' },
  { section: 'targets', label: 'Nutrition goals', sub: 'Calories, protein, macros, water', icon: 'nutrition-outline' },
  { section: 'diet', label: 'Dietary preferences', sub: 'Diet, allergies, dislikes, cuisines', icon: 'leaf-outline' },
  { section: 'app', label: 'Units & theme', sub: 'kg/lb · cm/ft · ml/oz · dark mode', icon: 'color-palette-outline' },
  { section: 'health', label: 'Apple Health', sub: 'Steps, active energy, weight from your iPhone', icon: 'heart-outline' },
  { section: 'notifications', label: 'Notifications', sub: 'Meal, water and weigh-in reminders', icon: 'notifications-outline' },
  { section: 'privacy', label: 'Privacy, data & account', sub: 'Export, sync, sign out, delete', icon: 'shield-checkmark-outline' },
];

export default function Profile() {
  const { colors } = useTheme();
  const profile = useAppStore((s) => s.profile)!;
  const targets = useAppStore((s) => s.targets)!;
  const units = useAppStore((s) => s.settings.units);
  const auth = useAppStore((s) => s.auth);
  const b = bmi(profile.weightKg, profile.heightCm);
  return (
    <Screen bottomPad={110}>
      <Row style={{ gap: 14 }}>
        <View style={{ width: 64, height: 64, borderRadius: 32, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center' }}>
          <Text variant="title" color={colors.onPrimary}>{profile.name.slice(0, 1).toUpperCase()}</Text>
        </View>
        <View style={{ flex: 1 }}>
          <Text variant="title">{profile.name}</Text>
          <Text variant="caption" muted>{auth.mode === 'cloud' ? auth.email : 'Guest · data on this device'}</Text>
        </View>
      </Row>

      <Card style={{ marginTop: 18 }}>
        <Row style={{ justifyContent: 'space-around' }}>
          {[[formatWeight(profile.weightKg, units.weight), 'Weight'], [formatHeight(profile.heightCm, units.height), 'Height'], [`${round(b, 1)}`, `BMI · ${bmiCategory(b)}`]].map(([v, l]) => (
            <View key={l} style={{ alignItems: 'center' }}><Text variant="heading">{v}</Text><Text variant="caption" muted>{l}</Text></View>
          ))}
        </Row>
        <Text variant="caption" muted style={{ marginTop: 12, textAlign: 'center' }}>Daily targets: {targets.calories} kcal · {targets.protein} g protein{targets.custom ? ' (custom)' : ''}</Text>
      </Card>

      <View style={{ marginTop: 18, gap: 8 }}>
        {LINKS.map((it) => (
          <Pressable key={it.to} accessibilityRole="button" accessibilityLabel={it.label} onPress={() => router.push(it.to as never)}
            style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 14, padding: 14, borderRadius: 16, backgroundColor: colors.card, opacity: pressed ? 0.8 : 1 })}>
            <View style={{ width: 40, height: 40, borderRadius: 12, backgroundColor: colors.primarySoft, alignItems: 'center', justifyContent: 'center' }}><Ionicons name={it.icon} size={22} color={colors.primaryDark} /></View>
            <View style={{ flex: 1 }}><Text variant="heading" style={{ fontSize: 15 }}>{it.label}</Text><Text variant="caption" muted>{it.sub}</Text></View>
            <Ionicons name="chevron-forward" size={18} color={colors.textFaint} />
          </Pressable>
        ))}
        {ITEMS.map((it) => (
          <Pressable key={it.section} accessibilityRole="button" accessibilityLabel={it.label} onPress={() => router.push({ pathname: '/settings/[section]', params: { section: it.section } })}
            style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 14, padding: 14, borderRadius: 16, backgroundColor: colors.card, opacity: pressed ? 0.8 : 1 })}>
            <View style={{ width: 40, height: 40, borderRadius: 12, backgroundColor: colors.primarySoft, alignItems: 'center', justifyContent: 'center' }}><Ionicons name={it.icon} size={22} color={colors.primaryDark} /></View>
            <View style={{ flex: 1 }}><Text variant="heading" style={{ fontSize: 15 }}>{it.label}</Text><Text variant="caption" muted>{it.sub}</Text></View>
            <Ionicons name="chevron-forward" size={18} color={colors.textFaint} />
          </Pressable>
        ))}
      </View>
      <Text variant="caption" muted style={{ textAlign: 'center', marginTop: 24 }}>NutriTrack 1.0 · Nutrition values are estimates and not medical advice.</Text>
    </Screen>
  );
}
