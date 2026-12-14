import type {
  ActivityLevel, FoodItem, Gender, Goal, Macros, Profile, Serving, Targets,
} from './types';
import { ZERO_MACROS } from './types';
import { round } from './units';

export const ACTIVITY_FACTORS: Record<ActivityLevel, number> = {
  sedentary: 1.2,
  light: 1.375,
  moderate: 1.55,
  active: 1.725,
  very_active: 1.9,
};

export function bmi(weightKg: number, heightCm: number): number {
  const m = heightCm / 100;
  return weightKg / (m * m);
}

export function bmiCategory(value: number): 'underweight' | 'healthy' | 'overweight' | 'obese' {
  if (value < 18.5) return 'underweight';
  if (value < 25) return 'healthy';
  if (value < 30) return 'overweight';
  return 'obese';
}

/** Mifflin-St Jeor. For unspecified/other gender we use the midpoint of the male/female constants. */
export function bmr(p: Pick<Profile, 'weightKg' | 'heightCm' | 'age' | 'gender'>): number {
  const base = 10 * p.weightKg + 6.25 * p.heightCm - 5 * p.age;
  const constant: Record<Gender | 'unspecified', number> = {
    male: 5, female: -161, other: -78, unspecified: -78,
  };
  return base + constant[p.gender ?? 'unspecified'];
}

export function tdee(p: Pick<Profile, 'weightKg' | 'heightCm' | 'age' | 'gender' | 'activity'>): number {
  return bmr(p) * ACTIVITY_FACTORS[p.activity];
}

/** Lowest calorie target we consider safe to recommend without medical supervision. */
export function calorieFloor(gender: Gender | null): number {
  return gender === 'male' ? 1500 : 1200;
}

export const KCAL_PER_KG_FAT = 7700;

export interface CalorieRecommendation {
  bmi: number;
  bmr: number;
  tdee: number;
  calories: number;
  /** expected kg/week change implied by the target (negative = loss) */
  weeklyChangeKg: number;
  floorApplied: boolean;
}

export function recommendCalories(p: Profile): CalorieRecommendation {
  const b = bmr(p);
  const t = tdee(p);
  let calories = t;
  let floorApplied = false;

  if (p.goal === 'lose_fat') {
    // Aim for ~0.5% bodyweight/week (sustainable, muscle-sparing), capped at 1%/wk and 25% of TDEE.
    const lossKgPerWeek = Math.min(0.005 * p.weightKg, 0.01 * p.weightKg);
    const deficit = Math.min((lossKgPerWeek * KCAL_PER_KG_FAT) / 7, t * 0.25);
    calories = t - Math.max(deficit, 0);
    const floor = calorieFloor(p.gender);
    if (calories < floor) { calories = floor; floorApplied = true; }
  } else if (p.goal === 'build_muscle') {
    calories = t * 1.1; // modest surplus to limit fat gain
  }
  calories = Math.round(calories / 10) * 10;
  return {
    bmi: bmi(p.weightKg, p.heightCm),
    bmr: b,
    tdee: t,
    calories,
    weeklyChangeKg: ((calories - t) * 7) / KCAL_PER_KG_FAT,
    floorApplied,
  };
}

export function recommendWaterMl(weightKg: number): number {
  return Math.min(4000, Math.max(2000, Math.round((weightKg * 35) / 250) * 250));
}

/** Split a calorie target into macros. Protein per kg of a reference weight; fat ~28% kcal; carbs fill the rest. */
export function macroSplit(calories: number, p: Pick<Profile, 'goal' | 'weightKg' | 'targetWeightKg'>): Macros {
  const refKg = p.goal === 'lose_fat' && p.targetWeightKg < p.weightKg ? p.targetWeightKg : p.weightKg;
  const gPerKg = p.goal === 'maintain' ? 1.4 : 1.8;
  let protein = refKg * gPerKg;
  protein = Math.min(protein, (calories * 0.35) / 4); // never above 35% of calories
  protein = Math.max(protein, (calories * 0.15) / 4); // never below 15%
  const fat = Math.max((calories * 0.28) / 9, 0.6 * p.weightKg);
  const carbs = Math.max(0, (calories - protein * 4 - fat * 9) / 4);
  const fiber = Math.min(38, Math.max(25, (14 * calories) / 1000));
  return {
    calories: Math.round(calories),
    protein: Math.round(protein),
    fat: Math.round(fat),
    carbs: Math.round(carbs),
    fiber: Math.round(fiber),
  };
}

export function computeTargets(p: Profile): { targets: Targets; rec: CalorieRecommendation } {
  const rec = recommendCalories(p);
  const macros = macroSplit(rec.calories, p);
  return {
    rec,
    targets: { ...macros, waterMl: p.waterGoalMl || recommendWaterMl(p.weightKg), custom: false },
  };
}

// ---------------------------------------------------------------- safety

export type SafetyLevel = 'ok' | 'caution' | 'unsafe';
export interface SafetyReport {
  level: SafetyLevel;
  messages: string[];
}

/**
 * Validates (never enforces) a calorie/protein target. The UI shows these warnings and lets the user proceed.
 * Not medical advice: anyone with a medical condition, pregnancy, or an eating-disorder history should consult a clinician.
 */
export function validateTargets(
  t: Pick<Macros, 'calories' | 'protein'>,
  p: Pick<Profile, 'gender' | 'weightKg' | 'heightCm' | 'age' | 'activity' | 'goal'>,
): SafetyReport {
  const messages: string[] = [];
  let level: SafetyLevel = 'ok';
  const bump = (l: SafetyLevel) => {
    const order: SafetyLevel[] = ['ok', 'caution', 'unsafe'];
    if (order.indexOf(l) > order.indexOf(level)) level = l;
  };

  const floor = calorieFloor(p.gender);
  const maintenance = tdee(p);

  if (p.age < 18) {
    bump('unsafe');
    messages.push('Calorie targets for under-18s should be set with a doctor or dietitian.');
  }
  if (t.calories < 1000) {
    bump('unsafe');
    messages.push('Below 1,000 kcal/day is a very-low-calorie diet and should only be done under medical supervision.');
  } else if (t.calories < floor) {
    bump('caution');
    messages.push(`Below ${floor} kcal/day is lower than generally recommended without supervision.`);
  }
  if (p.goal === 'lose_fat') {
    const lossPerWeek = ((maintenance - t.calories) * 7) / KCAL_PER_KG_FAT;
    const pct = (lossPerWeek / p.weightKg) * 100;
    if (pct > 1) {
      bump('caution');
      messages.push(`This implies about ${round(lossPerWeek, 2)} kg/week (${round(pct, 1)}% of bodyweight). Over 1%/week raises the risk of muscle loss and rebound.`);
    }
    if (t.calories > maintenance) {
      bump('caution');
      messages.push('This target is above your estimated maintenance, so it will not produce fat loss.');
    }
  }
  if (p.goal === 'build_muscle' && t.calories < maintenance * 0.98) {
    bump('caution');
    messages.push('A calorie target below maintenance makes building muscle difficult.');
  }
  const perKg = t.protein / p.weightKg;
  if (perKg > 3) {
    bump('caution');
    messages.push('Protein above ~3 g/kg is unnecessary for most people.');
  } else if (perKg < 0.8) {
    bump('caution');
    messages.push('Protein below 0.8 g/kg is under the general minimum and risks muscle loss.');
  }
  return { level, messages };
}

// ---------------------------------------------------------------- food math

export const sumMacros = (list: Macros[]): Macros =>
  list.reduce(
    (a, m) => ({
      calories: a.calories + m.calories,
      protein: a.protein + m.protein,
      carbs: a.carbs + m.carbs,
      fat: a.fat + m.fat,
      fiber: a.fiber + m.fiber,
    }),
    { ...ZERO_MACROS },
  );

export const scaleMacros = (m: Macros, factor: number): Macros => ({
  calories: m.calories * factor,
  protein: m.protein * factor,
  carbs: m.carbs * factor,
  fat: m.fat * factor,
  fiber: m.fiber * factor,
});

export function roundMacros(m: Macros): Macros {
  return {
    calories: Math.round(m.calories),
    protein: round(m.protein, 1),
    carbs: round(m.carbs, 1),
    fat: round(m.fat, 1),
    fiber: round(m.fiber, 1),
  };
}

export function macrosForGrams(food: Pick<FoodItem, 'per100g'>, grams: number): Macros {
  return roundMacros(scaleMacros(food.per100g, grams / 100));
}

export function gramsForServing(serving: Pick<Serving, 'grams'>, quantity: number): number {
  return serving.grams * quantity;
}

/** Convert a weight between raw and cooked states using the food's yield factor. */
export function convertRawCooked(grams: number, from: 'raw' | 'cooked', cookedPerRaw: number): number {
  return from === 'raw' ? grams * cookedPerRaw : grams / cookedPerRaw;
}

/** Calories derived from macros (Atwater 4/4/9). Used for sanity checks. */
export const atwaterKcal = (m: Macros) => m.protein * 4 + m.carbs * 4 + m.fat * 9;

// ---------------------------------------------------------------- budget

export interface Budget {
  consumed: Macros;
  target: Macros;
  remaining: Macros;
  /** 0..1+ (can exceed 1 when over target) */
  pct: { calories: number; protein: number; carbs: number; fat: number; fiber: number };
  over: boolean;
}

export function computeBudget(consumed: Macros, target: Macros): Budget {
  const remaining: Macros = {
    calories: target.calories - consumed.calories,
    protein: target.protein - consumed.protein,
    carbs: target.carbs - consumed.carbs,
    fat: target.fat - consumed.fat,
    fiber: target.fiber - consumed.fiber,
  };
  const ratio = (c: number, t: number) => (t > 0 ? c / t : 0);
  return {
    consumed,
    target,
    remaining,
    over: remaining.calories < 0,
    pct: {
      calories: ratio(consumed.calories, target.calories),
      protein: ratio(consumed.protein, target.protein),
      carbs: ratio(consumed.carbs, target.carbs),
      fat: ratio(consumed.fat, target.fat),
      fiber: ratio(consumed.fiber, target.fiber),
    },
  };
}

/** The suggested starter fat-loss configuration (editable; validated, not enforced). */
export function starterTargets(waterMl: number): Targets {
  return { calories: 1350, protein: 105, carbs: 138, fat: 42, fiber: 28, waterMl, custom: true };
}
