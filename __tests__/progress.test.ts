import { average, calorieAdherence, proteinAdherence, summarizeDays } from '@/core/progress';
import { computeStreak } from '@/core/streak';
import type { FoodLog } from '@/core/types';

const log = (date: string, calories: number, protein: number): FoodLog => ({
  id: date + calories, date, meal: 'lunch', foodId: null, name: 'x', grams: 100, servingLabel: '', quantity: 1,
  macros: { calories, protein, carbs: 0, fat: 0, fiber: 0 }, estimated: true, createdAt: '',
});

describe('adherence', () => {
  const days = summarizeDays(
    [log('2026-11-01', 1300, 100), log('2026-11-01', 100, 5), log('2026-11-02', 1900, 60), log('2026-11-03', 1000, 95)],
    ['2026-11-01', '2026-11-02', '2026-11-03', '2026-11-04'],
  );
  it('sums per day and flags logged days', () => {
    expect(days.map((d) => d.logged)).toEqual([true, true, true, false]);
    expect(days[0].calories).toBe(1400);
  });
  it('ignores unlogged days in calorie adherence', () => {
    const a = calorieAdherence(days, 1350); // 1400 ok, 1900 over, 1000 (74%) under
    expect(a.daysLogged).toBe(3);
    expect(a.daysOnTarget).toBe(1);
    expect(a.pct).toBe(33);
  });
  it('computes protein adherence', () => {
    const a = proteinAdherence(days, 105); // 105 ok, 60 no, 95 (90.5%) ok
    expect(a.daysOnTarget).toBe(2);
  });
  it('returns null pct with no data', () => {
    expect(calorieAdherence([], 1350).pct).toBeNull();
    expect(average([])).toBeNull();
  });
});

describe('streak', () => {
  it('counts consecutive logged days, today optional', () => {
    expect(computeStreak(['2026-11-19', '2026-11-20'], '2026-11-21')).toEqual({ current: 2, longest: 2 });
    expect(computeStreak(['2026-11-19', '2026-11-20', '2026-11-21'], '2026-11-21').current).toBe(3);
  });
  it('breaks after a gap and tracks longest', () => {
    const r = computeStreak(['2026-11-01', '2026-11-02', '2026-11-03', '2026-11-10'], '2026-11-21');
    expect(r).toEqual({ current: 0, longest: 3 });
  });
  it('handles empty', () => {
    expect(computeStreak([], '2026-11-21')).toEqual({ current: 0, longest: 0 });
  });
});
