import React, { useCallback, useEffect, useState } from 'react';
import { Linking, Platform, View } from 'react-native';
import { Banner, Button, Card, Row, Text } from '@/components/ui';
import healthkit from '@/services/healthkit';
import type { HealthSnapshot } from '@/services/healthkit.types';
import { syncAppleHealth } from '@/services/healthSync';
import { useAppStore } from '@/store/useAppStore';
import { useTheme } from '@/theme';

export function HealthSection() {
  const { colors } = useTheme();
  const health = useAppStore((s) => s.settings.health);
  const settings = useAppStore((s) => s.settings);
  const update = useAppStore((s) => s.updateSettings);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ tone: 'ok' | 'warn' | 'danger'; text: string } | null>(null);
  const [snap, setSnap] = useState<HealthSnapshot | null>(null);

  const refreshSnap = useCallback(async () => { if (healthkit.isSupported && healthkit.isAvailable()) setSnap(await healthkit.readSnapshot()); }, []);
  useEffect(() => { if (health.enabled) void refreshSnap(); }, [health.enabled, refreshSnap]);

  if (Platform.OS !== 'ios') {
    return <Banner tone="info">Apple Health is only available on iPhone. Steps can still be entered manually on the Walkpad screen.</Banner>;
  }

  if (!healthkit.isSupported) {
    return (
      <View style={{ gap: 14 }}>
        <Banner tone="warn" icon="construct">Apple Health can’t run inside Expo Go, because Apple’s HealthKit needs native code. It works in a <Text variant="caption" style={{ fontWeight: '800' }}>development build</Text> of this app. Everything else keeps working in Expo Go.</Banner>
        <Card>
          <Text variant="heading">How to enable it</Text>
          {[
            'Use a unique bundle identifier in app.json (ios.bundleIdentifier) that belongs to your Apple Developer account.',
            'Run: npx eas-cli build --profile development --platform ios (needs an Expo account and an Apple Developer account).',
            'Install the build on your iPhone, then start the dev server with: npx expo start --dev-client',
            'Open Profile → Apple Health and tap Connect.',
          ].map((t, i) => <Row key={i} style={{ alignItems: 'flex-start', gap: 8, marginTop: 8 }}><Text muted style={{ width: 18 }}>{i + 1}.</Text><Text style={{ flex: 1 }}>{t}</Text></Row>)}
        </Card>
      </View>
    );
  }

  const connect = async () => {
    setBusy(true); setMsg(null);
    try {
      if (!healthkit.isAvailable()) { setMsg({ tone: 'danger', text: 'Health data is not available on this device.' }); return; }
      const ok = await healthkit.requestAccess();
      if (!ok) { setMsg({ tone: 'warn', text: 'Permission was not completed. You can try again.' }); return; }
      update({ health: { ...health, enabled: true } });
      const r = await syncAppleHealth();
      setMsg(r.ok ? { tone: 'ok', text: r.days ? `Synced ${r.days} days from Apple Health.` : 'Connected, but no data came back. If you expected steps, check Settings → Health → Data Access & Devices → NutriTrack and allow Steps.' } : { tone: 'danger', text: r.reason });
      await refreshSnap();
    } finally { setBusy(false); }
  };

  const syncNow = async () => {
    setBusy(true); setMsg(null);
    const r = await syncAppleHealth();
    setMsg(r.ok ? { tone: 'ok', text: `Synced ${r.days} days${r.weights ? ` and ${r.weights} weigh-ins` : ''}.` } : { tone: 'danger', text: r.reason });
    await refreshSnap(); setBusy(false);
  };

  const cell = (label: string, v: string) => <View style={{ width: '47%', paddingVertical: 8 }}><Text variant="heading">{v}</Text><Text variant="caption" muted>{label}</Text></View>;

  return (
    <View style={{ gap: 14 }}>
      <Card>
        <Row style={{ justifyContent: 'space-between' }}>
          <View style={{ flex: 1, paddingRight: 10 }}>
            <Text variant="heading">{health.enabled ? 'Connected to Apple Health' : 'Apple Health'}</Text>
            <Text variant="caption" muted>{health.lastSyncAt ? `Last synced ${new Date(health.lastSyncAt).toLocaleString()}` : 'Read steps, active energy, distance, exercise minutes, weight and resting heart rate.'}</Text>
          </View>
          {!health.enabled && <Button small title="Connect" onPress={connect} loading={busy} />}
        </Row>
        {health.enabled && (
          <Row style={{ gap: 8, marginTop: 12, flexWrap: 'wrap' }}>
            <Button small variant="secondary" icon="sync" title="Sync now" onPress={syncNow} loading={busy} />
            <Button small variant="ghost" title="Disconnect" onPress={() => update({ health: { ...health, enabled: false } })} />
          </Row>
        )}
      </Card>

      {health.enabled && (
        <>
          <Card>
            <Text variant="label" muted>Today from Apple Health</Text>
            <Row style={{ flexWrap: 'wrap', marginTop: 4 }}>
              {cell('steps', snap?.steps != null ? snap.steps.toLocaleString() : '—')}
              {cell('active kcal', snap?.activeKcal != null ? String(Math.round(snap.activeKcal)) : '—')}
              {cell('walking + running', snap?.distanceKm != null ? `${snap.distanceKm} km` : '—')}
              {cell('exercise min', snap?.exerciseMin != null ? String(snap.exerciseMin) : '—')}
              {cell('resting heart rate', snap?.restingHr != null ? `${snap.restingHr} bpm` : '—')}
            </Row>
          </Card>
          <Card>
            <Row style={{ justifyContent: 'space-between' }}>
              <View style={{ flex: 1, paddingRight: 10 }}><Text variant="heading" style={{ fontSize: 15 }}>Import body weight</Text><Text variant="caption" muted>Adds weigh-ins from a smart scale or the Health app. Days you logged yourself are never overwritten.</Text></View>
              <Button small variant={health.importWeight ? 'secondary' : 'primary'} title={health.importWeight ? 'On' : 'Off'} onPress={() => update({ health: { ...settings.health, importWeight: !health.importWeight } })} />
            </Row>
          </Card>
          <Banner tone="info">Apple Health steps and active energy replace manual step entries for the same day (so walkpad steps you typed in aren’t counted twice). Active energy from Health is a measurement; calories the app estimates are shown with “~”.</Banner>
          <Banner tone="info">Apple doesn’t tell apps which permissions you denied. If numbers look empty, open Settings → Health → Data Access & Devices → NutriTrack and turn the categories on. <Text variant="caption" color={colors.primary} style={{ fontWeight: '800' }} onPress={() => Linking.openURL('x-apple-health://')}>Open Health</Text></Banner>
        </>
      )}
      {msg && <Banner tone={msg.tone}>{msg.text}</Banner>}
      <Text variant="caption" muted>This app only reads from Apple Health. Nothing is written back or shared. Health data stays on your device unless you turn on cloud sync, which then includes your daily step totals.</Text>
    </View>
  );
}
