import React from 'react';
import { View } from 'react-native';
import type { Budget } from '@/core/nutrition';
import { useTheme } from '@/theme';
import { ProgressBar, Row, Text } from './ui';

export function MacroBars({ budget }: { budget: Budget }) {
  const { colors } = useTheme();
  const rows = [
    { key: 'protein', label: 'Protein', color: colors.protein },
    { key: 'carbs', label: 'Carbs', color: colors.carbs },
    { key: 'fat', label: 'Fat', color: colors.fat },
    { key: 'fiber', label: 'Fiber', color: colors.fiber },
  ] as const;
  return (
    <View style={{ gap: 14 }}>
      {rows.map((r) => {
        const cur = budget.consumed[r.key];
        const tgt = budget.target[r.key];
        const left = budget.remaining[r.key];
        return (
          <View key={r.key}>
            <Row style={{ justifyContent: 'space-between', marginBottom: 6 }}>
              <Text variant="caption" style={{ fontWeight: '700', fontSize: 14 }}>{r.label}</Text>
              <Text variant="caption" muted>
                <Text variant="caption" style={{ fontWeight: '800', fontSize: 14 }}>{Math.round(cur)}</Text> / {Math.round(tgt)} g
                {'  ·  '}{left >= 0 ? `${Math.round(left)} g left` : `${Math.round(-left)} g over`}
              </Text>
            </Row>
            <ProgressBar value={budget.pct[r.key]} color={r.color} label={`${r.label} progress`} />
          </View>
        );
      })}
    </View>
  );
}
