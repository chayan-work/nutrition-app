import { Ionicons } from '@expo/vector-icons';
import React, { useState } from 'react';
import { Alert, Pressable, Share, View } from 'react-native';
import { Button, Card, EmptyState, Field, Row, StackScreen, Text } from '@/components/ui';
import { useAppStore } from '@/store/useAppStore';
import { useTheme } from '@/theme';

export default function Shopping() {
  const { colors } = useTheme();
  const items = useAppStore((s) => s.shopping);
  const toggle = useAppStore((s) => s.toggleShopping);
  const remove = useAppStore((s) => s.removeShopping);
  const clear = useAppStore((s) => s.clearShopping);
  const add = useAppStore((s) => s.addShopping);
  const [name, setName] = useState('');
  const [qty, setQty] = useState('');

  const submit = () => {
    const n = name.trim();
    if (!n) return;
    const g = Number(qty.replace(',', '.'));
    add([{ name: n, grams: Number.isFinite(g) && g > 0 ? g : null }]);
    setName(''); setQty('');
  };
  const fmtQty = (g: number | null) => (g == null ? '' : g >= 1000 ? `${Math.round(g / 100) / 10} kg` : `${g} g`);
  const text = () => items.filter((i) => !i.checked).map((i) => `• ${i.name}${i.grams != null ? ` (${fmtQty(i.grams)})` : ''}`).join('\n');
  const remaining = items.filter((i) => !i.checked).length;

  return (
    <StackScreen title="Shopping list">
      <Card>
        <Row style={{ gap: 10, alignItems: 'flex-end' }}>
          <View style={{ flex: 2 }}><Field label="Item" value={name} onChangeText={setName} placeholder="e.g. Paneer" onSubmitEditing={submit} returnKeyType="done" /></View>
          <View style={{ flex: 1 }}><Field label="Grams" value={qty} onChangeText={setQty} keyboardType="decimal-pad" placeholder="500" /></View>
        </Row>
        <Button title="Add item" icon="add" small onPress={submit} disabled={!name.trim()} />
      </Card>

      {items.length === 0 ? (
        <EmptyState emoji="🛒" title="Your list is empty" body="Add ingredients from any recipe, or generate a list from your meal plan." />
      ) : (
        <>
          <Row style={{ justifyContent: 'space-between', marginTop: 20, marginBottom: 6 }}>
            <Text variant="label" muted>{remaining} to buy · {items.length - remaining} done</Text>
            <Row style={{ gap: 4 }}>
              <Button small variant="ghost" icon="share-outline" title="Share" onPress={() => Share.share({ message: `Shopping list\n${text()}` })} />
              <Button small variant="ghost" title="Clear done" onPress={() => clear(true)} />
            </Row>
          </Row>
          <Card style={{ paddingVertical: 4 }}>
            {items.map((i, idx) => (
              <Row key={i.id} style={{ paddingVertical: 11, borderTopWidth: idx ? 1 : 0, borderTopColor: colors.border, gap: 12 }}>
                <Pressable accessibilityRole="checkbox" accessibilityState={{ checked: i.checked }} accessibilityLabel={i.name} onPress={() => toggle(i.id)} hitSlop={8}>
                  <Ionicons name={i.checked ? 'checkmark-circle' : 'ellipse-outline'} size={26} color={i.checked ? colors.primary : colors.textFaint} />
                </Pressable>
                <Text style={{ flex: 1, textDecorationLine: i.checked ? 'line-through' : 'none', opacity: i.checked ? 0.5 : 1 }}>{i.name}</Text>
                <Text variant="caption" muted>{fmtQty(i.grams)}</Text>
                <Pressable accessibilityRole="button" accessibilityLabel={`Remove ${i.name}`} hitSlop={8} onPress={() => remove(i.id)}><Ionicons name="close" size={20} color={colors.textFaint} /></Pressable>
              </Row>
            ))}
          </Card>
          <Button variant="ghost" small title="Clear everything" onPress={() => Alert.alert('Clear the whole list?', undefined, [{ text: 'Cancel' }, { text: 'Clear', style: 'destructive', onPress: () => clear() }])} style={{ marginTop: 10 }} />
        </>
      )}
    </StackScreen>
  );
}
