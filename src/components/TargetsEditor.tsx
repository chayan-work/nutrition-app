import React from 'react';
import { View } from 'react-native';
import { validateTargets } from '@/core/nutrition';
import type { Profile, Targets } from '@/core/types';
import { Banner, Field, Row, Text } from './ui';
import { spacing, useTheme } from '@/theme';

type K = 'calories' | 'protein' | 'carbs' | 'fat' | 'fiber' | 'waterMl';
const FIELDS: { key: K; label: string; unit: string }[] = [
  { key: 'calories', label: 'Calories', unit: 'kcal' },
  { key: 'protein', label: 'Protein', unit: 'g' },
  { key: 'carbs', label: 'Carbs', unit: 'g' },
  { key: 'fat', label: 'Fat', unit: 'g' },
  { key: 'fiber', label: 'Fiber', unit: 'g' },
  { key: 'waterMl', label: 'Water', unit: 'ml' },
];

/** Editable targets with live safety validation. Warnings never block saving; the user stays in control. */
export function TargetsEditor({ profile, targets, onChange }: { profile: Profile; targets: Targets; onChange: (t: Targets) => void }) {
  const { colors } = useTheme();
  const report = validateTargets(targets, profile);
  const set = (k: K, raw: string) => {
    const n = raw === '' ? 0 : Number(raw.replace(/[^0-9.]/g, ''));
    onChange({ ...targets, [k]: Number.isFinite(n) ? n : 0, custom: true });
  };
  return (
    <View>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.md }}>
        {FIELDS.map((f) => (
          <View key={f.key} style={{ width: '47%' }}>
            <Field label={`${f.label} (${f.unit})`} keyboardType="numeric" value={String(targets[f.key] || '')} onChangeText={(t) => set(f.key, t)} />
          </View>
        ))}
      </View>
      {report.level !== 'ok' ? (
        <Banner tone={report.level === 'unsafe' ? 'danger' : 'warn'}>
          <View style={{ gap: 4 }}>
            <Text variant="caption" color={report.level === 'unsafe' ? colors.danger : colors.warn} style={{ fontWeight: '800', fontSize: 13.5 }}>
              {report.level === 'unsafe' ? 'This target may be unsafe' : 'Please double-check this target'}
            </Text>
            {report.messages.map((m, i) => <Text key={i} variant="caption" muted style={{ fontSize: 13, lineHeight: 18 }}>• {m}</Text>)}
            <Text variant="caption" muted style={{ fontSize: 12 }}>You can still use it. It's your plan. Consider checking with a doctor or dietitian.</Text>
          </View>
        </Banner>
      ) : (
        <Banner tone="ok">This target looks reasonable for your profile.</Banner>
      )}
      <Row style={{ marginTop: 8 }}>
        <Text variant="caption" muted>Estimates only. Not medical advice.</Text>
      </Row>
    </View>
  );
}
