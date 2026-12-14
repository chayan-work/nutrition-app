import React, { useMemo, useState } from 'react';
import { Pressable, View } from 'react-native';
import { ProgressRing } from '@/components/charts';
import { Banner, Button, Card, Chip, ChipRow, Field, Row, StackScreen, Text } from '@/components/ui';
import { formatVolume, ozToMl, round } from '@/core/units';
import { useDay, useTodayKey } from '@/hooks/useNutrition';
import { applyReminders } from '@/services/notifications';
import { useAppStore } from '@/store/useAppStore';
import { useTheme } from '@/theme';

const PRESETS = [100, 200, 250, 500];

export default function Water() {
  const { colors } = useTheme();
  const today = useTodayKey();
  const day = useDay(today);
  const targets = useAppStore((s) => s.targets)!;
  const unit = useAppStore((s) => s.settings.units.volume);
  const settings = useAppStore((s) => s.settings);
  const allWater = useAppStore((s) => s.waterLogs);
  const logs = useMemo(() => allWater.filter((w) => w.date === today), [allWater, today]);
  const add = useAppStore((s) => s.addWater);
  const remove = useAppStore((s) => s.removeWater);
  const update = useAppStore((s) => s.updateSettings);
  const [custom, setCustom] = useState('');
  const [err, setErr] = useState<string | undefined>();
  const [note, setNote] = useState<string | null>(null);

  const addCustom = () => {
    const v = Number(custom.replace(',', '.'));
    const ml = unit === 'oz' ? ozToMl(v) : v;
    if (!Number.isFinite(v) || ml <= 0 || ml > 3000) { setErr(`Enter between 1 and ${unit === 'oz' ? 100 : 3000} ${unit}`); return; }
    setErr(undefined); add(Math.round(ml)); setCustom('');
  };

  const toggleReminders = async (on: boolean) => {
    const next = { ...settings.notifications, water: on };
    update({ notifications: next });
    const r = await applyReminders(next);
    if (on && !r.permission) { update({ notifications: { ...next, water: false } }); setNote('Notifications are blocked. Enable them in system settings to get reminders.'); }
    else setNote(on ? `Reminders set every ${next.waterEveryHours} h between 8:00 and 21:00.` : 'Reminders turned off.');
  };

  return (
    <StackScreen title="Water">
      <Card style={{ alignItems: 'center' }}>
        <ProgressRing value={day.waterMl / targets.waterMl} size={190} stroke={16} color={colors.water} label="Water progress">
          <Text variant="display">{formatVolume(day.waterMl, unit).replace(' ', ' ')}</Text>
          <Text variant="caption" muted>of {formatVolume(targets.waterMl, unit)}</Text>
        </ProgressRing>
        {day.waterMl >= targets.waterMl && <Text color={colors.water} style={{ fontWeight: '700', marginTop: 8 }}>Goal reached 💧</Text>}
      </Card>

      <Text variant="label" muted style={{ marginTop: 22, marginBottom: 8 }}>Quick add</Text>
      <Row style={{ gap: 8, flexWrap: 'wrap' }}>{PRESETS.map((ml) => <Button key={ml} small variant="secondary" title={`+${unit === 'oz' ? round(ml / 29.5735, 1) + ' oz' : ml + ' ml'}`} onPress={() => add(ml)} />)}</Row>
      <Row style={{ gap: 10, alignItems: 'flex-end', marginTop: 14 }}>
        <View style={{ flex: 1 }}><Field label={`Custom amount (${unit})`} keyboardType="decimal-pad" value={custom} onChangeText={setCustom} error={err} /></View>
        <Button title="Add" onPress={addCustom} disabled={!custom.trim()} style={{ marginBottom: err ? 28 : 12 }} />
      </Row>

      <Text variant="label" muted style={{ marginTop: 14, marginBottom: 8 }}>Daily goal</Text>
      <ChipRow wrap>{[2000, 2500, 3000, 3500].map((g) => <Chip key={g} label={formatVolume(g, unit)} selected={targets.waterMl === g} onPress={() => useAppStore.getState().setTargets({ ...targets, waterMl: g, custom: true })} />)}</ChipRow>

      <Text variant="label" muted style={{ marginTop: 22, marginBottom: 8 }}>Hydration reminders</Text>
      <Card>
        <Row style={{ justifyContent: 'space-between' }}>
          <View style={{ flex: 1 }}><Text variant="heading">Remind me to drink</Text><Text variant="caption" muted>Every {settings.notifications.waterEveryHours} hours, 8:00–21:00</Text></View>
          <Button small variant={settings.notifications.water ? 'secondary' : 'primary'} title={settings.notifications.water ? 'On' : 'Turn on'} onPress={() => toggleReminders(!settings.notifications.water)} />
        </Row>
        <ChipRow>{[1, 2, 3, 4].map((h) => <Chip key={h} label={`${h} h`} selected={settings.notifications.waterEveryHours === h} onPress={async () => { const n = { ...settings.notifications, waterEveryHours: h }; update({ notifications: n }); if (n.water) await applyReminders(n); }} />)}</ChipRow>
      </Card>
      {note && <View style={{ marginTop: 10 }}><Banner tone="info">{note}</Banner></View>}

      {logs.length > 0 && (
        <>
          <Text variant="label" muted style={{ marginTop: 22, marginBottom: 8 }}>Today’s log</Text>
          <Card style={{ paddingVertical: 4 }}>
            {[...logs].reverse().map((w, i) => (
              <Row key={w.id} style={{ justifyContent: 'space-between', paddingVertical: 10, borderTopWidth: i ? 1 : 0, borderTopColor: colors.border }}>
                <Text muted>{new Date(w.createdAt).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' })}</Text>
                <Row style={{ gap: 14 }}><Text variant="heading">{formatVolume(w.ml, unit)}</Text>
                  <Pressable accessibilityRole="button" accessibilityLabel="Remove entry" hitSlop={8} onPress={() => remove(w.id)}><Text color={colors.textFaint}>✕</Text></Pressable></Row>
              </Row>
            ))}
          </Card>
        </>
      )}
    </StackScreen>
  );
}
