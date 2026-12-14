import { useLocalSearchParams } from 'expo-router';
import React from 'react';
import { EmptyState, StackScreen } from '@/components/ui';
import { AppSection } from '@/features/settings/AppSection';
import { HealthSection } from '@/features/settings/HealthSection';
import { DietSection } from '@/features/settings/DietSection';
import { NotificationsSection } from '@/features/settings/NotificationsSection';
import { PersonalSection } from '@/features/settings/PersonalSection';
import { PrivacySection } from '@/features/settings/PrivacySection';
import { TargetsSection } from '@/features/settings/TargetsSection';

const SECTIONS: Record<string, { title: string; Component: React.ComponentType }> = {
  personal: { title: 'Personal information', Component: PersonalSection },
  targets: { title: 'Nutrition goals', Component: TargetsSection },
  diet: { title: 'Dietary preferences', Component: DietSection },
  app: { title: 'Units & theme', Component: AppSection },
  health: { title: 'Apple Health', Component: HealthSection },
  notifications: { title: 'Notifications', Component: NotificationsSection },
  privacy: { title: 'Privacy, data & account', Component: PrivacySection },
};

export default function SettingsSection() {
  const { section } = useLocalSearchParams<{ section: string }>();
  const s = SECTIONS[section];
  if (!s) return <StackScreen title="Settings"><EmptyState emoji="⚙️" title="Unknown settings page" /></StackScreen>;
  return <StackScreen title={s.title}><s.Component /></StackScreen>;
}
