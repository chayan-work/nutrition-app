import { Image } from 'expo-image';
import * as ImagePicker from 'expo-image-picker';
import React, { useState } from 'react';
import { Alert, Pressable, View } from 'react-native';
import { Banner, Button, Card, EmptyState, Field, Row, SectionHeader, Text } from '@/components/ui';
import { round } from '@/core/units';
import type { Measurement } from '@/core/types';
import { deletePhotoFile, persistPhoto } from '@/services/files';
import { useAppStore } from '@/store/useAppStore';
import { formatDate } from '@/core/dates';
import { spacing, useTheme } from '@/theme';

const PARTS: { key: keyof Omit<Measurement, 'id' | 'date'>; label: string }[] = [
  { key: 'waistCm', label: 'Waist' }, { key: 'hipsCm', label: 'Hips' }, { key: 'chestCm', label: 'Chest' }, { key: 'armCm', label: 'Arm' }, { key: 'thighCm', label: 'Thigh' },
];

export function BodySection({ today }: { today: string }) {
  const { colors } = useTheme();
  const meas = useAppStore((s) => s.measurements);
  const photos = useAppStore((s) => s.photos);
  const inches = useAppStore((s) => s.settings.units.height) === 'ft';
  const addMeasurement = useAppStore((s) => s.addMeasurement);
  const removeMeasurement = useAppStore((s) => s.removeMeasurement);
  const addPhoto = useAppStore((s) => s.addPhoto);
  const removePhoto = useAppStore((s) => s.removePhoto);
  const [open, setOpen] = useState(false);
  const [vals, setVals] = useState<Record<string, string>>({});
  const [err, setErr] = useState<string | undefined>();
  const u = inches ? 'in' : 'cm';
  const show = (cm?: number) => (cm == null ? '—' : `${round(inches ? cm / 2.54 : cm, 1)} ${u}`);

  const save = () => {
    const m: Omit<Measurement, 'id'> = { date: today };
    for (const p of PARTS) {
      const raw = vals[p.key]?.trim();
      if (!raw) continue;
      const n = Number(raw.replace(',', '.'));
      const cm = inches ? n * 2.54 : n;
      if (!Number.isFinite(n) || cm < 10 || cm > 250) { setErr(`${p.label}: enter a realistic value`); return; }
      m[p.key] = round(cm, 1);
    }
    if (PARTS.every((p) => m[p.key] == null)) { setErr('Enter at least one measurement'); return; }
    setErr(undefined); addMeasurement(m); setVals({}); setOpen(false);
  };

  const pick = async (camera: boolean) => {
    const perm = camera ? await ImagePicker.requestCameraPermissionsAsync() : await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) { Alert.alert('Permission needed', 'Allow access to add a progress photo.'); return; }
    const res = camera ? await ImagePicker.launchCameraAsync({ quality: 0.7 }) : await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.7 });
    if (res.canceled || !res.assets[0]) return;
    try { addPhoto(persistPhoto(res.assets[0].uri), today); } catch { Alert.alert('Could not save photo'); }
  };

  const latest = meas[meas.length - 1];
  const first = meas[0];

  return (
    <View>
      <SectionHeader title="Body measurements" action={open ? 'Cancel' : '+ Add'} onAction={() => setOpen(!open)} />
      {open && (
        <Card style={{ marginBottom: spacing.md }}>
          <Row style={{ flexWrap: 'wrap', gap: 10 }}>
            {PARTS.map((p) => <View key={p.key} style={{ width: '47%' }}><Field label={`${p.label} (${u})`} keyboardType="decimal-pad" value={vals[p.key] ?? ''} onChangeText={(t) => setVals({ ...vals, [p.key]: t })} /></View>)}
          </Row>
          {err && <Text variant="caption" color={colors.danger}>{err}</Text>}
          <Button title="Save measurements" onPress={save} style={{ marginTop: 6 }} />
        </Card>
      )}
      {!latest ? <EmptyState emoji="📏" title="No measurements yet" body="Waist and hip measurements often show fat loss before the scale does." /> : (
        <Card>
          <Text variant="caption" muted style={{ marginBottom: 6 }}>Latest · {formatDate(latest.date)}</Text>
          {PARTS.map((p) => {
            const d = latest[p.key] != null && first[p.key] != null && meas.length > 1 ? (latest[p.key]! - first[p.key]!) : null;
            return (
              <Row key={p.key} style={{ justifyContent: 'space-between', paddingVertical: 6 }}>
                <Text>{p.label}</Text>
                <Row style={{ gap: 10 }}>
                  {d != null && d !== 0 && <Text variant="caption" color={d < 0 ? colors.primary : colors.warn}>{d > 0 ? '+' : ''}{round(inches ? d / 2.54 : d, 1)} {u} since start</Text>}
                  <Text variant="heading" style={{ fontSize: 15 }}>{show(latest[p.key])}</Text>
                </Row>
              </Row>
            );
          })}
          <Button small variant="ghost" title="Delete latest entry" onPress={() => removeMeasurement(latest.id)} />
        </Card>
      )}

      <SectionHeader title="Progress photos" />
      <Banner tone="info" icon="lock-closed">Private by default: photos are stored only on this device and are never uploaded or included in sync.</Banner>
      <Row style={{ gap: 10, marginTop: spacing.md }}>
        <Button small icon="camera" title="Take photo" onPress={() => pick(true)} style={{ flex: 1 }} />
        <Button small icon="images" variant="secondary" title="From library" onPress={() => pick(false)} style={{ flex: 1 }} />
      </Row>
      {photos.length >= 2 && (
        <View style={{ marginTop: spacing.md }}>
          <Text variant="label" muted style={{ marginBottom: 6 }}>Before / after</Text>
          <Row style={{ gap: 8 }}>
            {[photos[0], photos[photos.length - 1]].map((p, i) => (
              <View key={p.id} style={{ flex: 1 }}>
                <Image source={{ uri: p.uri }} style={{ width: '100%', aspectRatio: 0.75, borderRadius: 14 }} contentFit="cover" accessibilityLabel={i === 0 ? 'Before photo' : 'Latest photo'} />
                <Text variant="caption" muted style={{ textAlign: 'center', marginTop: 4 }}>{i === 0 ? 'Before' : 'Latest'} · {formatDate(p.date)}</Text>
              </View>
            ))}
          </Row>
        </View>
      )}
      {photos.length > 0 && (
        <Row style={{ flexWrap: 'wrap', gap: 8, marginTop: spacing.md }}>
          {[...photos].reverse().map((p) => (
            <Pressable key={p.id} accessibilityRole="button" accessibilityLabel={`Progress photo from ${p.date}. Tap to delete`}
              onPress={() => Alert.alert('Delete photo?', formatDate(p.date), [{ text: 'Cancel' }, { text: 'Delete', style: 'destructive', onPress: () => { deletePhotoFile(p.uri); removePhoto(p.id); } }])}>
              <Image source={{ uri: p.uri }} style={{ width: 104, height: 138, borderRadius: 14 }} contentFit="cover" />
              <Text variant="caption" muted style={{ position: 'absolute', bottom: 4, left: 6, color: '#fff', fontWeight: '700' }}>{formatDate(p.date)}</Text>
            </Pressable>
          ))}
        </Row>
      )}
    </View>
  );
}
