import React, { useMemo, useState } from 'react';
import { Alert, Pressable, View, useWindowDimensions } from 'react-native';
import { LineChart } from '@/components/charts';
import { Banner, Button, Card, Chip, ChipRow, Field, ProgressBar, Row, SectionHeader, Text } from '@/components/ui';
import { addDays, daysBetween, formatDate, toDateKey } from '@/core/dates';
import { assessLossRate, forecastGoal, movingAverage, weeklyAverages } from '@/core/forecast';
import { formatWeight, kgToWeight, round, weightToKg } from '@/core/units';
import { useAppStore } from '@/store/useAppStore';
import { spacing, useTheme } from '@/theme';

export type Range = 7 | 30 | 90;

export function WeightSection({ range, today }: { range: Range; today: string }) {
  const { colors } = useTheme();
  const { width } = useWindowDimensions();
  const profile = useAppStore((s) => s.profile)!;
  const logs = useAppStore((s) => s.weightLogs);
  const unit = useAppStore((s) => s.settings.units.weight);
  const logWeight = useAppStore((s) => s.logWeight);
  const removeWeight = useAppStore((s) => s.removeWeight);
  const [text, setText] = useState('');
  const [when, setWhen] = useState<'today' | 'yesterday'>('today');
  const [err, setErr] = useState<string | undefined>();

  const start = addDays(today, -(range - 1));
  const inRange = useMemo(() => logs.filter((l) => l.date >= start), [logs, start]);
  const avg = useMemo(() => movingAverage(logs, 7).filter((p) => p.date >= start), [logs, start]);
  const weeks = useMemo(() => weeklyAverages(logs), [logs]);
  const forecast = useMemo(() => forecastGoal(logs, profile.targetWeightKg, today), [logs, profile.targetWeightKg, today]);
  const latest = logs[logs.length - 1];
  const first = logs[0];
  const startKg = first?.kg ?? profile.weightKg;
  const goalDir = profile.targetWeightKg < startKg ? -1 : 1;
  const totalNeeded = Math.abs(profile.targetWeightKg - startKg) || 1;
  const done = latest ? Math.max(0, Math.min(1, ((latest.kg - startKg) * goalDir) / totalNeeded)) : 0;
  const rate = forecast.weeklyRateKg != null && latest ? assessLossRate(forecast.weeklyRateKg, latest.kg) : null;
  const chartW = width - spacing.lg * 2 - spacing.lg * 2;

  const submit = () => {
    const v = Number(text.replace(',', '.'));
    const kg = weightToKg(v, unit);
    if (!Number.isFinite(v) || kg < 20 || kg > 400) { setErr(`Enter a weight between ${unit === 'kg' ? '20 and 400 kg' : '45 and 880 lb'}`); return; }
    setErr(undefined);
    logWeight(round(kg, 2), when === 'today' ? today : addDays(today, -1));
    setText('');
  };

  const toPts = (arr: { date: string; kg: number }[]) => arr.map((p) => ({ x: daysBetween(start, p.date), y: kgToWeight(p.kg, unit), label: formatDate(p.date) }));

  return (
    <View>
      <SectionHeader title="Weight" />
      <Card>
        <Row style={{ gap: 10, alignItems: 'flex-end' }}>
          <View style={{ flex: 1 }}><Field label={`Log weight (${unit})`} keyboardType="decimal-pad" value={text} onChangeText={setText} error={err} placeholder={latest ? String(round(kgToWeight(latest.kg, unit), 1)) : 'e.g. 70.5'} /></View>
          <Button title="Save" onPress={submit} disabled={!text.trim()} style={{ marginBottom: err ? 28 : 12 }} />
        </Row>
        <ChipRow><Chip label="Today" selected={when === 'today'} onPress={() => setWhen('today')} /><Chip label="Yesterday" selected={when === 'yesterday'} onPress={() => setWhen('yesterday')} /></ChipRow>
        <Text variant="caption" muted style={{ marginTop: 10 }}>Weigh at the same time each morning. Day-to-day swings of 0.5–1 kg are normal (water, salt, digestion); judge progress by the weekly average.</Text>
      </Card>

      {logs.length === 0 ? null : (
        <Card style={{ marginTop: spacing.md }}>
          <Row style={{ justifyContent: 'space-between' }}>
            <View><Text variant="label" muted>Latest</Text><Text variant="title">{formatWeight(latest.kg, unit)}</Text></View>
            <View style={{ alignItems: 'center' }}><Text variant="label" muted>Week avg</Text><Text variant="title">{weeks.length ? formatWeight(weeks[weeks.length - 1].avgKg, unit) : '—'}</Text></View>
            <View style={{ alignItems: 'flex-end' }}><Text variant="label" muted>Target</Text><Text variant="title">{formatWeight(profile.targetWeightKg, unit)}</Text></View>
          </Row>
          <View style={{ marginTop: 12 }}>
            <ProgressBar value={done} label="Progress to target weight" />
            <Text variant="caption" muted style={{ marginTop: 4 }}>{Math.round(done * 100)}% of the way from {formatWeight(startKg, unit)} to {formatWeight(profile.targetWeightKg, unit)}</Text>
          </View>
          <View style={{ marginTop: 12 }}>
            <LineChart width={chartW} height={190} points={toPts(inRange)} secondary={avg.length > 1 ? toPts(avg) : undefined} refLine={kgToWeight(profile.targetWeightKg, unit)} refLabel="target" />
            <Text variant="caption" muted style={{ marginTop: 4 }}>Thin line: daily weigh-ins · thick line: 7-day average</Text>
          </View>
        </Card>
      )}

      <Card style={{ marginTop: spacing.md }}>
        <Text variant="heading">Forecast</Text>
        {forecast.status === 'ok' && forecast.etaDate ? (
          <>
            <Text variant="title" style={{ marginTop: 6 }}>≈ {formatDate(forecast.etaDate)}</Text>
            <Text muted>about {forecast.weeksRemaining} weeks at {round(Math.abs(forecast.weeklyRateKg ?? 0), 2)} kg/week</Text>
          </>
        ) : forecast.status === 'reached' ? <Text variant="title" style={{ marginTop: 6 }}>🎉 At target</Text> : null}
        <Text variant="caption" muted style={{ marginTop: 6 }}>{forecast.note}</Text>
        {rate === 'too_fast' && <View style={{ marginTop: 10 }}><Banner tone="warn">That pace is above ~1% of bodyweight per week. Consider eating a little more to protect muscle, and check how you feel.</Banner></View>}
        {rate === 'good' && profile.goal === 'lose_fat' && <View style={{ marginTop: 10 }}><Banner tone="ok">That’s a healthy, sustainable pace.</Banner></View>}
      </Card>

      {weeks.length >= 2 && (
        <>
          <SectionHeader title="Weekly change" />
          <Card>
            {weeks.slice(-8).map((w, i, arr) => {
              if (i === 0) return null;
              const d = w.avgKg - arr[i - 1].avgKg;
              const good = (d <= 0) === (goalDir === -1);
              return (
                <Row key={w.weekStart} style={{ paddingVertical: 6, gap: 10 }}>
                  <Text variant="caption" muted style={{ width: 70 }}>{formatDate(w.weekStart)}</Text>
                  <View style={{ flex: 1, height: 10, justifyContent: 'center' }}>
                    <View style={{ height: 10, width: `${Math.min(100, (Math.abs(d) / 1.5) * 100)}%`, minWidth: 4, borderRadius: 6, backgroundColor: good ? colors.primary : colors.warn }} />
                  </View>
                  <Text variant="caption" style={{ width: 70, textAlign: 'right', fontWeight: '700' }}>{d > 0 ? '+' : ''}{round(kgToWeight(Math.abs(d), unit) * Math.sign(d), 2)} {unit}</Text>
                </Row>
              );
            })}
            <Text variant="caption" muted style={{ marginTop: 4 }}>Change in weekly average vs the previous week. Weeks with few weigh-ins are less reliable.</Text>
          </Card>
        </>
      )}

      {logs.length > 0 && (
        <>
          <SectionHeader title="History" />
          <Card style={{ paddingVertical: 6 }}>
            {[...logs].reverse().slice(0, 10).map((l, i) => (
              <Row key={l.id} style={{ justifyContent: 'space-between', paddingVertical: 10, borderTopWidth: i ? 1 : 0, borderTopColor: colors.border }}>
                <Text muted>{l.date === toDateKey() ? 'Today' : formatDate(l.date)}</Text>
                <Row style={{ gap: 14 }}>
                  <Text variant="heading">{formatWeight(l.kg, unit)}</Text>
                  <Pressable accessibilityRole="button" accessibilityLabel={`Delete weight entry for ${l.date}`} hitSlop={8} onPress={() => Alert.alert('Delete this entry?', formatWeight(l.kg, unit), [{ text: 'Cancel' }, { text: 'Delete', style: 'destructive', onPress: () => removeWeight(l.id) }])}>
                    <Text color={colors.textFaint}>✕</Text>
                  </Pressable>
                </Row>
              </Row>
            ))}
          </Card>
        </>
      )}
    </View>
  );
}
