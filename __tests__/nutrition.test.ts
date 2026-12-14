import {
  atwaterKcal, bmi, bmiCategory, bmr, computeBudget, computeTargets, convertRawCooked, macroSplit,
  macrosForGrams, recommendCalories, sumMacros, tdee, validateTargets,
} from '@/core/nutrition';
import type { Profile } from '@/core/types';

const base: Profile = {
  name: 'T', age: 30, gender: 'female', heightCm: 160, weightKg: 70, targetWeightKg: 60,
  activity: 'light', goal: 'lose_fat', diet: 'non_veg', allergies: [], dislikes: [], mealsPerDay: 4,
  cuisines: [], cooking: 'normal', waterGoalMl: 2500, workoutsPerWeek: 3,
};

describe('BMI / BMR / TDEE', () => {
  it('computes BMI', () => {
    expect(bmi(70, 175)).toBeCloseTo(22.86, 2);
    expect(bmiCategory(17)).toBe('underweight');
    expect(bmiCategory(22)).toBe('healthy');
    expect(bmiCategory(27)).toBe('overweight');
    expect(bmiCategory(32)).toBe('obese');
  });
  it('matches Mifflin-St Jeor reference values', () => {
    // male 80kg 180cm 30y: 800 + 1125 - 150 + 5 = 1780
    expect(bmr({ weightKg: 80, heightCm: 180, age: 30, gender: 'male' })).toBe(1780);
    // female same: 1780 - 166 = 1614
    expect(bmr({ weightKg: 80, heightCm: 180, age: 30, gender: 'female' })).toBe(1614);
    // unspecified = midpoint
    expect(bmr({ weightKg: 80, heightCm: 180, age: 30, gender: null })).toBe(1697);
  });
  it('applies activity multiplier', () => {
    expect(tdee({ ...base, gender: 'male', weightKg: 80, heightCm: 180, activity: 'sedentary' })).toBeCloseTo(1780 * 1.2, 5);
  });
});

describe('calorie recommendation', () => {
  it('creates a moderate deficit for fat loss, never below the floor', () => {
    const rec = recommendCalories(base);
    expect(rec.calories).toBeLessThan(rec.tdee);
    expect(rec.calories).toBeGreaterThanOrEqual(1200);
    expect(rec.weeklyChangeKg).toBeGreaterThan(-0.01 * base.weightKg);
    expect(rec.weeklyChangeKg).toBeLessThan(0);
  });
  it('applies the safety floor for small/sedentary users', () => {
    const rec = recommendCalories({ ...base, weightKg: 45, heightCm: 150, age: 55, activity: 'sedentary', targetWeightKg: 42 });
    expect(rec.calories).toBe(1200);
    expect(rec.floorApplied).toBe(true);
  });
  it('maintain = TDEE (rounded), build = surplus', () => {
    const m = recommendCalories({ ...base, goal: 'maintain' });
    expect(Math.abs(m.calories - m.tdee)).toBeLessThanOrEqual(5);
    const b = recommendCalories({ ...base, goal: 'build_muscle' });
    expect(b.calories).toBeGreaterThan(b.tdee);
  });
});

describe('macro split', () => {
  it('reproduces the suggested 1350 kcal profile (100-110 g protein, 40-45 g fat, 25-30 g fiber)', () => {
    const m = macroSplit(1350, { goal: 'lose_fat', weightKg: 62, targetWeightKg: 58 });
    expect(m.protein).toBeGreaterThanOrEqual(100);
    expect(m.protein).toBeLessThanOrEqual(110);
    expect(m.fat).toBeGreaterThanOrEqual(38);
    expect(m.fat).toBeLessThanOrEqual(45);
    expect(m.fiber).toBeGreaterThanOrEqual(25);
    expect(m.fiber).toBeLessThanOrEqual(30);
  });
  it('macros add back up to roughly the calorie target', () => {
    const m = macroSplit(1800, { goal: 'maintain', weightKg: 70, targetWeightKg: 70 });
    expect(Math.abs(atwaterKcal(m) - 1800)).toBeLessThan(30);
  });
  it('caps protein at 35% of calories', () => {
    const m = macroSplit(1200, { goal: 'build_muscle', weightKg: 120, targetWeightKg: 120 });
    expect(m.protein * 4).toBeLessThanOrEqual(1200 * 0.35 + 4);
  });
  it('computeTargets returns custom=false', () => {
    expect(computeTargets(base).targets.custom).toBe(false);
  });
});

describe('target safety validation', () => {
  it('flags extremely low calories as unsafe', () => {
    expect(validateTargets({ calories: 800, protein: 80 }, base).level).toBe('unsafe');
  });
  it('flags below-floor as caution', () => {
    expect(validateTargets({ calories: 1100, protein: 90 }, base).level).toBe('caution');
  });
  it('flags too-fast loss', () => {
    const r = validateTargets({ calories: 1200, protein: 100 }, { ...base, weightKg: 60, activity: 'very_active', gender: 'male', heightCm: 185 });
    expect(r.level).not.toBe('ok');
    expect(r.messages.join(' ')).toMatch(/kg\/week/);
  });
  it('flags under-18', () => {
    expect(validateTargets({ calories: 1800, protein: 80 }, { ...base, age: 16 }).level).toBe('unsafe');
  });
  it('accepts the suggested 1350 kcal target for a typical user', () => {
    const p: Profile = { ...base, weightKg: 62, heightCm: 163, activity: 'light' };
    expect(validateTargets({ calories: 1350, protein: 105 }, p).level).toBe('ok');
  });
});

describe('food math', () => {
  const dal = { per100g: { calories: 105, protein: 6.5, carbs: 14, fat: 2.5, fiber: 3 } };
  it('scales per-100g values to grams', () => {
    expect(macrosForGrams(dal, 150)).toEqual({ calories: 158, protein: 9.8, carbs: 21, fat: 3.8, fiber: 4.5 });
  });
  it('handles zero grams', () => {
    expect(macrosForGrams(dal, 0).calories).toBe(0);
  });
  it('sums macros', () => {
    const s = sumMacros([macrosForGrams(dal, 100), macrosForGrams(dal, 100)]);
    expect(s.calories).toBe(210);
  });
  it('converts raw <-> cooked weights', () => {
    expect(convertRawCooked(100, 'raw', 2.8)).toBeCloseTo(280);
    expect(convertRawCooked(280, 'cooked', 2.8)).toBeCloseTo(100);
  });
});

describe('daily budget', () => {
  it('computes remaining and flags overage', () => {
    const target = { calories: 1350, protein: 105, carbs: 150, fat: 42, fiber: 28 };
    const b = computeBudget({ calories: 500, protein: 40, carbs: 50, fat: 15, fiber: 8 }, target);
    expect(b.remaining.calories).toBe(850);
    expect(b.remaining.protein).toBe(65);
    expect(b.over).toBe(false);
    expect(computeBudget({ ...target, calories: 1500 }, target).over).toBe(true);
  });
  it('does not divide by zero', () => {
    const b = computeBudget({ calories: 10, protein: 1, carbs: 1, fat: 1, fiber: 1 }, { calories: 0, protein: 0, carbs: 0, fat: 0, fiber: 0 });
    expect(b.pct.calories).toBe(0);
  });
});
