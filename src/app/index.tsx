import { Redirect } from 'expo-router';
import { useAppStore } from '@/store/useAppStore';

export default function Index() {
  const mode = useAppStore((s) => s.auth.mode);
  const onboarded = useAppStore((s) => s.onboarded);
  if (mode === 'none') return <Redirect href="/(auth)/sign-in" />;
  if (!onboarded) return <Redirect href="/onboarding" />;
  return <Redirect href="/(tabs)" />;
}
