import { useMutation } from '@tanstack/react-query';
import * as ImagePicker from 'expo-image-picker';
import { Image } from 'expo-image';
import { router, useLocalSearchParams } from 'expo-router';
import React, { useState } from 'react';
import { View } from 'react-native';
import { Banner, Button, Card, Chip, ChipRow, EmptyState, ErrorState, Field, Loading, Row, StackScreen, Text } from '@/components/ui';
import { toDateKey } from '@/core/dates';
import { makeFoodLog } from '@/core/diary';
import { searchFoods } from '@/core/foodSearch';
import type { FoodItem, MealType } from '@/core/types';
import { useAllFoods } from '@/hooks/useNutrition';
import { analyzeMealPhoto, LOGGING_METHODS } from '@/services/logging';
import { useAppStore } from '@/store/useAppStore';
import { MEAL_META, MEAL_ORDER, useTheme } from '@/theme';

interface Row_ { key: string; name: string; grams: string; confidence: string; matches: FoodItem[]; pick: FoodItem | null; include: boolean }

export default function PhotoLog() {
  const { colors } = useTheme();
  const { date: dateParam } = useLocalSearchParams<{ date?: string }>();
  const date = dateParam || toDateKey();
  const { foods } = useAllFoods();
  const addFoodLogs = useAppStore((s) => s.addFoodLogs);
  const [uri, setUri] = useState<string | null>(null);
  const [rows, setRows] = useState<Row_[]>([]);
  const [meal, setMeal] = useState<MealType>('lunch');
  const available = LOGGING_METHODS.find((m) => m.id === 'photo')!.available;

  const analyze = useMutation({
    mutationFn: async (asset: ImagePicker.ImagePickerAsset) => {
      if (!asset.base64) throw new Error('Could not read the image.');
      return analyzeMealPhoto(asset.base64);
    },
    onSuccess: (cands) => {
      setRows(cands.map((c, i) => {
        const matches = searchFoods(foods, c.name, 4);
        return { key: `${i}-${c.name}`, name: c.name, grams: String(c.estimatedGrams), confidence: c.confidence, matches, pick: matches[0] ?? null, include: matches.length > 0 };
      }));
    },
  });

  const pick = async (camera: boolean) => {
    const perm = camera ? await ImagePicker.requestCameraPermissionsAsync() : await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) return;
    const opts: ImagePicker.ImagePickerOptions = { mediaTypes: ['images'], quality: 0.4, base64: true };
    const res = camera ? await ImagePicker.launchCameraAsync(opts) : await ImagePicker.launchImageLibraryAsync(opts);
    if (res.canceled || !res.assets[0]) return;
    setUri(res.assets[0].uri); setRows([]);
    analyze.mutate(res.assets[0]);
  };

  const update = (key: string, patch: Partial<Row_>) => setRows((rs) => rs.map((r) => (r.key === key ? { ...r, ...patch } : r)));
  const chosen = rows.filter((r) => r.include && r.pick && Number(r.grams) > 0);

  if (!available) {
    return <StackScreen title="Photo logging"><EmptyState emoji="📷" title="Photo logging needs the cloud backend" body="This feature sends your photo to a secure server function for analysis. Configure Supabase and the AI function (see README) to enable it. It’s not available in local-only mode." /></StackScreen>;
  }

  return (
    <StackScreen title="Log from photo">
      <Banner tone="warn">AI photo analysis gives rough guesses of foods and portions. Nothing is logged until you review and confirm each item.</Banner>
      <Row style={{ gap: 10, marginTop: 14 }}>
        <Button title="Camera" icon="camera" onPress={() => pick(true)} style={{ flex: 1 }} />
        <Button title="Library" icon="images" variant="secondary" onPress={() => pick(false)} style={{ flex: 1 }} />
      </Row>
      {uri && <Image source={{ uri }} style={{ width: '100%', height: 200, borderRadius: 18, marginTop: 14 }} contentFit="cover" accessibilityLabel="Selected meal photo" />}
      {analyze.isPending && <Loading label="Analyzing photo" />}
      {analyze.isError && <View style={{ marginTop: 14 }}><ErrorState message={analyze.error instanceof Error ? analyze.error.message : 'Analysis failed'} onRetry={() => uri && pick(false)} /></View>}
      {analyze.isSuccess && rows.length === 0 && <EmptyState emoji="🤔" title="No foods recognised" body="Try a clearer, closer photo, or log manually." />}
      {rows.length > 0 && (
        <>
          <Text variant="label" muted style={{ marginTop: 20, marginBottom: 8 }}>Confirm items</Text>
          {rows.map((r) => (
            <Card key={r.key} style={{ marginBottom: 10 }}>
              <Row style={{ justifyContent: 'space-between' }}>
                <Text variant="heading" style={{ flex: 1 }}>{r.name}</Text>
                <Chip label={r.include ? 'Included' : 'Skipped'} selected={r.include} onPress={() => update(r.key, { include: !r.include })} />
              </Row>
              <Text variant="caption" muted>Confidence: {r.confidence}</Text>
              {r.matches.length === 0 ? <Text variant="caption" color={colors.warn} style={{ marginTop: 6 }}>No match in the food database. Add it as a custom food.</Text> : (
                <>
                  <ChipRow wrap>{r.matches.map((m) => <Chip key={m.id} label={m.name.split(' (')[0]} selected={r.pick?.id === m.id} onPress={() => update(r.key, { pick: m, include: true })} />)}</ChipRow>
                  <Field label="Estimated weight (g). Edit if wrong" keyboardType="decimal-pad" value={r.grams} onChangeText={(t) => update(r.key, { grams: t })} />
                </>
              )}
            </Card>
          ))}
          <ChipRow wrap>{MEAL_ORDER.map((m) => <Chip key={m} label={MEAL_META[m].label} selected={meal === m} onPress={() => setMeal(m)} />)}</ChipRow>
          <View style={{ marginTop: 16 }}>
            <Button title={`Log ${chosen.length} item${chosen.length === 1 ? '' : 's'} to ${MEAL_META[meal].label}`} disabled={chosen.length === 0} onPress={() => {
              addFoodLogs(chosen.map((r) => makeFoodLog(r.pick!, Number(r.grams), `${Math.round(Number(r.grams))} g (photo est.)`, 1, meal, date)));
              router.back();
            }} />
          </View>
        </>
      )}
    </StackScreen>
  );
}
