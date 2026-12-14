import '@/services/webAlert';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import React, { useEffect, useState } from 'react';
import { View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { Loading } from '@/components/ui';
import { initAuthListener } from '@/services/auth';
import { useHealthAutoSync } from '@/services/healthSync';
import { useReminders } from '@/services/notifications';
import { startSync } from '@/services/sync';
import { useAppStore } from '@/store/useAppStore';
import { useTheme } from '@/theme';

const queryClient = new QueryClient({ defaultOptions: { queries: { retry: 1, staleTime: 60_000 } } });

function useHydrated() {
  const [ready, setReady] = useState(useAppStore.persist.hasHydrated());
  useEffect(() => {
    const unsub = useAppStore.persist.onFinishHydration(() => setReady(true));
    setReady(useAppStore.persist.hasHydrated());
    return unsub;
  }, []);
  return ready;
}

function Guarded() {
  const { colors, isDark } = useTheme();
  const mode = useAppStore((s) => s.auth.mode);
  const onboarded = useAppStore((s) => s.onboarded);
  const hasAccess = mode !== 'none';
  return (
    <>
      <StatusBar style={isDark ? 'light' : 'dark'} />
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.bg }, animation: 'slide_from_right' }}>
        <Stack.Protected guard={!hasAccess}>
          <Stack.Screen name="(auth)/sign-in" />
        </Stack.Protected>
        <Stack.Protected guard={hasAccess && !onboarded}>
          <Stack.Screen name="onboarding" />
        </Stack.Protected>
        <Stack.Protected guard={hasAccess && onboarded}>
          <Stack.Screen name="(tabs)" />
          <Stack.Screen name="food/search" />
          <Stack.Screen name="food/[id]" />
          <Stack.Screen name="food/custom" />
          <Stack.Screen name="food/photo" />
          <Stack.Screen name="recipes" />
          <Stack.Screen name="recipe/[id]" />
          <Stack.Screen name="planner" />
          <Stack.Screen name="shopping" />
          <Stack.Screen name="assistant" />
          <Stack.Screen name="water" />
          <Stack.Screen name="activity" />
          <Stack.Screen name="settings/[section]" />
          <Stack.Screen name="workout/session" options={{ gestureEnabled: false }} />
          <Stack.Screen name="workout/library" />
          <Stack.Screen name="workout/exercise/[id]" />
          <Stack.Screen name="workout/history" />
          <Stack.Screen name="workout/customize" />
          <Stack.Screen name="walk" />
          <Stack.Screen name="plan" />
          <Stack.Screen name="checkin" />
        </Stack.Protected>
      </Stack>
    </>
  );
}

export default function RootLayout() {
  const hydrated = useHydrated();
  useHealthAutoSync();
  useReminders();
  useEffect(() => {
    const offAuth = initAuthListener();
    const offSync = startSync();
    return () => { offAuth(); offSync(); };
  }, []);
  return (
    <SafeAreaProvider>
      <QueryClientProvider client={queryClient}>
        {hydrated ? <Guarded /> : <View style={{ flex: 1 }}><Loading label="Loading your data" /></View>}
      </QueryClientProvider>
    </SafeAreaProvider>
  );
}
