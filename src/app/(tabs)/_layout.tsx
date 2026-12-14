import { Ionicons } from '@expo/vector-icons';
import { Tabs } from 'expo-router';
import React, { useEffect } from 'react';
import { Platform } from 'react-native';
import { useAppStore } from '@/store/useAppStore';
import { useTheme } from '@/theme';

type IconName = keyof typeof Ionicons.glyphMap;
const TABS: { name: string; title: string; icon: IconName; active: IconName }[] = [
  { name: 'index', title: 'Home', icon: 'home-outline', active: 'home' },
  { name: 'food', title: 'Food', icon: 'restaurant-outline', active: 'restaurant' },
  { name: 'workout', title: 'Workout', icon: 'barbell-outline', active: 'barbell' },
  { name: 'progress', title: 'Progress', icon: 'stats-chart-outline', active: 'stats-chart' },
  { name: 'profile', title: 'Profile', icon: 'person-outline', active: 'person' },
];

export default function TabsLayout() {
  const { colors } = useTheme();
  const ensurePlan = useAppStore((s) => s.ensurePlan);
  const ensureStage = useAppStore((s) => s.ensureStage);
  useEffect(() => { ensurePlan(); ensureStage(); }, [ensurePlan, ensureStage]);
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.primary,
        tabBarInactiveTintColor: colors.textFaint,
        tabBarStyle: { backgroundColor: colors.card, borderTopColor: colors.border, height: Platform.OS === 'ios' ? 88 : 66, paddingTop: 6 },
        tabBarLabelStyle: { fontSize: 11, fontWeight: '600', marginBottom: Platform.OS === 'ios' ? 0 : 8 },
      }}
    >
      {TABS.map((t) => (
        <Tabs.Screen key={t.name} name={t.name} options={{
          title: t.title,
          tabBarAccessibilityLabel: `${t.title} tab`,
          tabBarIcon: ({ color, focused, size }) => <Ionicons name={focused ? t.active : t.icon} size={size} color={color as string} />,
        }} />
      ))}
    </Tabs>
  );
}
