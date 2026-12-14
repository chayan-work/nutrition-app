import { assessLossRate, forecastGoal, movingAverage, weeklyAverages } from '@/core/forecast';
import { addDays } from '@/core/dates';
import type { WeightLog } from '@/core/types';

const mk = (start: string, kgs: number[]): WeightLog[] => kgs.map((kg, i) => ({ id: String(i), date: addDays(start, i), kg }));

describe('weekly averages', () => {
  it('buckets by Monday week and averages', () => {
    const logs = mk('2026-11-16', [70, 71, 69, 70, 70, 70, 70, 68, 68]);
    const w = weeklyAverages(logs);
    expect(w).toHaveLength(2);
    expect(w[0].avgKg).toBeCloseTo(70, 5);
    expect(w[1].avgKg).toBeCloseTo(68, 5);
  });
  it('smooths daily noise with a moving average', () => {
    const ma = movingAverage(mk('2026-11-01', [70, 72, 70, 72, 70, 72, 70]), 7);
    expect(ma[6].kg).toBeCloseTo(70.857, 2);
  });
});

describe('goal forecast', () => {
  it('refuses to forecast with too little data', () => {
    expect(forecastGoal(mk('2026-11-01', [70, 70.2]), 65, '2026-11-03').status).toBe('insufficient_data');
  });
  it('projects an ETA from the weekly-average trend, ignoring daily noise', () => {
    // ~0.5kg/week loss over 4 weeks with +/-0.6 daily noise
    const kgs = Array.from({ length: 28 }, (_, d) => 80 - (d / 7) * 0.5 + (d % 2 ? 0.6 : -0.6));
    const f = forecastGoal(mk('2026-10-05', kgs), 75, '2026-11-01');
    expect(f.status).toBe('ok');
    expect(f.weeklyRateKg).toBeLessThan(-0.3);
    expect(f.weeklyRateKg).toBeGreaterThan(-0.7);
    expect(f.etaDate! > '2026-11-01').toBe(true);
  });
  it('does not forecast when the trend is moving away from target', () => {
    const kgs = Array.from({ length: 21 }, (_, d) => 70 + d * 0.05);
    expect(forecastGoal(mk('2026-10-05', kgs), 65, '2026-10-26').status).toBe('not_trending');
  });
  it('detects target reached', () => {
    const kgs = Array.from({ length: 14 }, () => 65.1);
    expect(forecastGoal(mk('2026-10-05', kgs), 65, '2026-10-19').status).toBe('reached');
  });
});

describe('loss-rate assessment', () => {
  it('classifies pace', () => {
    expect(assessLossRate(-1, 70)).toBe('too_fast');
    expect(assessLossRate(-0.4, 70)).toBe('good');
    expect(assessLossRate(-0.1, 70)).toBe('slow');
    expect(assessLossRate(0, 70)).toBe('flat');
  });
});
