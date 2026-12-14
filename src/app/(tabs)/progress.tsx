import React, { useState } from 'react';
import { Screen, Segmented, Text } from '@/components/ui';
import { useTodayKey } from '@/hooks/useNutrition';
import { FitnessSection, ProgressSummary } from '@/features/progress/SummarySection';
import { BodySection } from '@/features/progress/BodySection';
import { NutritionSection } from '@/features/progress/NutritionSection';
import { WeightSection, type Range } from '@/features/progress/WeightSection';

export default function Progress() {
  const today = useTodayKey();
  const [range, setRange] = useState<Range>(30);
  return (
    <Screen bottomPad={110}>
      <Text variant="title">Progress</Text>
      <Text muted style={{ marginBottom: 14 }}>Trends over time matter more than any single day.</Text>
      <Segmented<`${Range}`> value={`${range}`} onChange={(v) => setRange(Number(v) as Range)} options={[{ value: '7', label: 'Week' }, { value: '30', label: 'Month' }, { value: '90', label: '3 months' }]} />
      <ProgressSummary today={today} />
      <WeightSection range={range} today={today} />
      <NutritionSection range={range} today={today} />
      <FitnessSection today={today} />
      <BodySection today={today} />
    </Screen>
  );
}
