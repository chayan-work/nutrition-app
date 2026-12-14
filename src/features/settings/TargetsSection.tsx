import { router } from 'expo-router';
import React, { useState } from 'react';
import { View } from 'react-native';
import { TargetsEditor } from '@/components/TargetsEditor';
import { Button, Card, Row, Text } from '@/components/ui';
import { computeTargets } from '@/core/nutrition';
import { round } from '@/core/units';
import { useAppStore } from '@/store/useAppStore';

export function TargetsSection() {
  const profile = useAppStore((s) => s.profile)!;
  const saved = useAppStore((s) => s.targets)!;
  const setTargets = useAppStore((s) => s.setTargets);
  const [draft, setDraft] = useState(saved);
  const { rec, targets: recommended } = computeTargets(profile);
  const changed = JSON.stringify(draft) !== JSON.stringify(saved);

  return (
    <View>
      <Card>
        <Row style={{ justifyContent: 'space-around' }}>
          {[['BMI', round(rec.bmi, 1)], ['BMR', Math.round(rec.bmr)], ['TDEE', Math.round(rec.tdee)]].map(([l, v]) => (
            <View key={l as string} style={{ alignItems: 'center' }}><Text variant="title">{v}</Text><Text variant="caption" muted>{l}</Text></View>
          ))}
        </Row>
        <Text variant="caption" muted style={{ marginTop: 10 }}>Recommended for your goal: {recommended.calories} kcal · {recommended.protein} g protein · {recommended.carbs} g carbs · {recommended.fat} g fat · {recommended.fiber} g fiber.</Text>
      </Card>
      <View style={{ marginTop: 16 }}><TargetsEditor profile={profile} targets={draft} onChange={setDraft} /></View>
      <View style={{ marginTop: 16, gap: 8 }}>
        <Button title="Save targets" onPress={() => { setTargets(draft); router.back(); }} disabled={!changed} />
        <Button variant="ghost" title="Reset to recommended" onPress={() => setDraft(recommended)} />
      </View>
    </View>
  );
}
