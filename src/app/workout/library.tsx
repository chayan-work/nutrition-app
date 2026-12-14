import { router } from 'expo-router';
import React, { useMemo, useState } from 'react';
import { Pressable, TextInput, View } from 'react-native';
import { Chip, ChipRow, EmptyState, Row, StackScreen, Text } from '@/components/ui';
import { EXERCISES, EXERCISE_CATEGORIES } from '@/data/exercises';
import { useTheme } from '@/theme';

export default function Library() {
  const { colors } = useTheme();
  const [q, setQ] = useState('');
  const [cat, setCat] = useState<string>('all');
  const list = useMemo(() => EXERCISES.filter((e) => (cat === 'all' || e.category === cat) && (!q.trim() || `${e.name} ${e.muscles.join(' ')}`.toLowerCase().includes(q.toLowerCase()))), [q, cat]);
  return (
    <StackScreen title="Exercise library">
      <TextInput value={q} onChangeText={setQ} placeholder="Search exercises or muscles" placeholderTextColor={colors.textFaint} accessibilityLabel="Search exercises"
        style={{ backgroundColor: colors.card, borderRadius: 14, padding: 12, fontSize: 16, color: colors.text, borderWidth: 1, borderColor: colors.border }} />
      <View style={{ marginVertical: 10 }}><ChipRow>{EXERCISE_CATEGORIES.map((c) => <Chip key={c.id} label={c.label} selected={cat === c.id} onPress={() => setCat(c.id)} />)}</ChipRow></View>
      <Text variant="caption" muted style={{ marginBottom: 6 }}>{list.length} exercises · bodyweight, 3 kg / 5 kg dumbbells and walkpad only</Text>
      {list.length === 0 ? <EmptyState emoji="🔎" title="No exercises match" /> : list.map((e) => (
        <Pressable key={e.id} accessibilityRole="button" onPress={() => router.push({ pathname: '/workout/exercise/[id]', params: { id: e.id } })} style={{ paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: colors.border }}>
          <Row style={{ gap: 12 }}>
            <Text style={{ fontSize: 26, width: 34 }}>{e.emoji}</Text>
            <View style={{ flex: 1 }}><Text variant="heading" style={{ fontSize: 15 }}>{e.name}</Text><Text variant="caption" muted>{e.muscles.join(' · ')}</Text></View>
          </Row>
        </Pressable>
      ))}
    </StackScreen>
  );
}
