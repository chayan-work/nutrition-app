import React from 'react';
import { View } from 'react-native';
import { Card, Segmented, Text } from '@/components/ui';
import { useAppStore } from '@/store/useAppStore';

export function AppSection() {
  const s = useAppStore((st) => st.settings);
  const update = useAppStore((st) => st.updateSettings);
  return (
    <View style={{ gap: 20 }}>
      <View>
        <Text variant="label" muted style={{ marginBottom: 8 }}>Theme</Text>
        <Segmented value={s.theme} onChange={(theme) => update({ theme })} options={[{ value: 'system', label: 'System' }, { value: 'light', label: 'Light' }, { value: 'dark', label: 'Dark' }]} />
      </View>
      <View>
        <Text variant="label" muted style={{ marginBottom: 8 }}>Weight</Text>
        <Segmented value={s.units.weight} onChange={(weight) => update({ units: { ...s.units, weight } })} options={[{ value: 'kg', label: 'Kilograms' }, { value: 'lb', label: 'Pounds' }]} />
      </View>
      <View>
        <Text variant="label" muted style={{ marginBottom: 8 }}>Height</Text>
        <Segmented value={s.units.height} onChange={(height) => update({ units: { ...s.units, height } })} options={[{ value: 'cm', label: 'Centimetres' }, { value: 'ft', label: 'Feet & inches' }]} />
      </View>
      <View>
        <Text variant="label" muted style={{ marginBottom: 8 }}>Liquids</Text>
        <Segmented value={s.units.volume} onChange={(volume) => update({ units: { ...s.units, volume } })} options={[{ value: 'ml', label: 'Millilitres' }, { value: 'oz', label: 'Fluid ounces' }]} />
      </View>
      <Card><Text variant="caption" muted>Units only change how values are displayed and entered. Everything is stored in kg, cm and ml, so switching never loses precision.</Text></Card>
    </View>
  );
}
