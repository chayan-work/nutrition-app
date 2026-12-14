import React, { useState } from 'react';
import { Alert, View } from 'react-native';
import { router } from 'expo-router';
import { Banner, Button, Card, Row, Text } from '@/components/ui';
import { deleteCloudAccount, signOut } from '@/services/auth';
import { deletePhotoFile, shareExport } from '@/services/files';
import { isCloudConfigured } from '@/services/supabase';
import { useSyncStatus } from '@/services/sync';
import { useAppStore } from '@/store/useAppStore';

export function PrivacySection() {
  const auth = useAppStore((s) => s.auth);
  const privacy = useAppStore((s) => s.settings.privacy);
  const settings = useAppStore((s) => s.settings);
  const update = useAppStore((s) => s.updateSettings);
  const sync = useSyncStatus();
  const [msg, setMsg] = useState<{ tone: 'ok' | 'warn' | 'danger'; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

  const doExport = async (kind: 'json' | 'csv') => {
    try {
      const r = await shareExport(kind);
      setMsg(r === 'unsupported' ? { tone: 'warn', text: 'Sharing isn’t available on this device.' } : { tone: 'ok', text: kind === 'json' ? 'Full data export ready.' : 'Food log exported as CSV.' });
    } catch (e) { setMsg({ tone: 'danger', text: e instanceof Error ? e.message : 'Export failed' }); }
  };

  const wipeLocal = () => {
    Alert.alert('Delete all data on this device?', 'This removes your profile, logs, plans, and photos from this device. It cannot be undone. Export first if you want a copy.', [
      { text: 'Cancel' },
      { text: 'Delete everything', style: 'destructive', onPress: () => {
        useAppStore.getState().photos.forEach((p) => deletePhotoFile(p.uri));
        useAppStore.getState().resetAll();
        router.replace('/');
      } },
    ]);
  };

  const deleteAccount = () => {
    Alert.alert('Delete your account?', 'This permanently deletes your cloud account and all synced data. Data on this device is kept until you also delete it. This cannot be undone.', [
      { text: 'Cancel' },
      { text: 'Delete account', style: 'destructive', onPress: async () => {
        setBusy(true);
        try { await deleteCloudAccount(); useAppStore.getState().setAuth({ userId: null, email: null, mode: 'none' }); }
        catch (e) { setMsg({ tone: 'danger', text: e instanceof Error ? e.message : 'Could not delete account' }); }
        finally { setBusy(false); }
      } },
    ]);
  };

  return (
    <View style={{ gap: 14 }}>
      <Card>
        <Text variant="heading">Account</Text>
        <Text muted style={{ marginTop: 4 }}>{auth.mode === 'cloud' ? `Signed in as ${auth.email}` : auth.mode === 'guest' ? 'Guest mode: data stays on this device.' : 'Not signed in'}</Text>
        {auth.mode === 'cloud' && <Text variant="caption" muted style={{ marginTop: 4 }}>Sync: {sync.state === 'syncing' ? 'syncing…' : sync.state === 'error' ? `error (${sync.error})` : sync.lastSyncedAt ? `last synced ${new Date(sync.lastSyncedAt).toLocaleTimeString()}` : 'idle'}</Text>}
        <Row style={{ gap: 8, marginTop: 12, flexWrap: 'wrap' }}>
          {auth.mode === 'cloud' && <Button small variant="secondary" title="Sign out" onPress={() => signOut()} />}
          {auth.mode === 'guest' && isCloudConfigured && <Button small title="Create account / sign in" onPress={() => useAppStore.getState().setAuth({ userId: null, email: null, mode: 'none' })} />}
          {auth.mode === 'cloud' && <Button small variant="danger" title="Delete account" onPress={deleteAccount} loading={busy} />}
        </Row>
      </Card>

      {auth.mode === 'cloud' && (
        <Card>
          <Row style={{ justifyContent: 'space-between' }}>
            <View style={{ flex: 1, paddingRight: 10 }}><Text variant="heading" style={{ fontSize: 15 }}>Cloud backup & sync</Text><Text variant="caption" muted>Food, weight, water and plans are saved to your private account. Pause to keep data on this device only.</Text></View>
            <Button small variant={privacy.cloudSync ? 'secondary' : 'primary'} title={privacy.cloudSync ? 'On' : 'Off'} onPress={() => update({ privacy: { ...settings.privacy, cloudSync: !privacy.cloudSync } })} />
          </Row>
        </Card>
      )}

      <Card>
        <Text variant="heading">Your data</Text>
        <Text variant="caption" muted style={{ marginTop: 4, marginBottom: 10 }}>Download everything we store about you. Progress photos stay on your device and are not included in the export.</Text>
        <Row style={{ gap: 8, flexWrap: 'wrap' }}>
          <Button small icon="download-outline" title="Export JSON" onPress={() => doExport('json')} />
          <Button small icon="document-text-outline" variant="secondary" title="Food log CSV" onPress={() => doExport('csv')} />
        </Row>
      </Card>

      <Banner tone="info" icon="lock-closed">Progress photos are private by default: stored only on this device, never uploaded. Your data is never sold or used for advertising. Cloud data is protected by row-level security so only you can read it.</Banner>
      {msg && <Banner tone={msg.tone}>{msg.text}</Banner>}
      <Button variant="danger" title="Delete all data on this device" onPress={wipeLocal} />
    </View>
  );
}
