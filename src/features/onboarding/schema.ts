import { z } from 'zod';
import { MY_EXCLUSIONS } from '@/core/exclusions';
import { ftInToCm, lbToKg } from '@/core/units';
import type { ActivityLevel, CookingPref, DietPref, Gender, Goal, Profile, UnitSystem } from '@/core/types';

const numStr = (label: string, min: number, max: number, int = false) =>
  z.string().trim().min(1, `Enter ${label}`)
    .refine((v) => !Number.isNaN(Number(v)), 'Enter a number')
    .transform(Number)
    .pipe(z.number().min(min, `Must be at least ${min}`).max(max, `Must be at most ${max}`).refine((n) => !int || Number.isInteger(n), 'Whole numbers only'));

/** Ranges are validated in the units the user is typing in. */
export function makeSchema(u: UnitSystem) {
  const kg = u.weight === 'kg';
  return z.object({
    name: z.string().trim().min(1, 'Enter your name').max(40, 'Too long'),
    age: numStr('your age', 13, 100, true),
    gender: z.enum(['male', 'female', 'other', '']),
    heightCm: u.height === 'cm' ? numStr('your height', 100, 230) : z.string(),
    heightFt: u.height === 'ft' ? numStr('feet', 3, 7, true) : z.string(),
    heightIn: u.height === 'ft' ? numStr('inches', 0, 11, true) : z.string(),
    weight: numStr('your weight', kg ? 30 : 66, kg ? 300 : 660),
    targetWeight: numStr('a target weight', kg ? 30 : 66, kg ? 300 : 660),
    activity: z.enum(['sedentary', 'light', 'moderate', 'active', 'very_active']),
    goal: z.enum(['lose_fat', 'maintain', 'build_muscle']),
    workouts: z.number().int().min(0).max(14),
    diet: z.enum(['veg', 'non_veg', 'egg']),
    allergies: z.array(z.string()),
    dislikes: z.string().max(200, 'Keep this short'),
    mealsPerDay: z.number().int().min(2).max(6),
    cuisines: z.array(z.string()),
    cooking: z.enum(['minimal', 'normal']),
    waterMl: numStr('a water goal', 500, 6000, true),
  });
}

export type FormInput = z.input<ReturnType<typeof makeSchema>>;
export type FormOutput = z.output<ReturnType<typeof makeSchema>>;

export const STEP_FIELDS: (keyof FormInput)[][] = [
  ['name', 'age', 'gender'],
  ['heightCm', 'heightFt', 'heightIn', 'weight', 'targetWeight'],
  ['goal', 'activity', 'workouts'],
  ['diet', 'allergies', 'dislikes', 'mealsPerDay', 'cuisines', 'cooking'],
  ['waterMl'],
];

export const parseList = (s: string) => s.split(/[,\n]/).map((x) => x.trim().toLowerCase()).filter(Boolean);

export function toProfile(v: FormOutput, u: UnitSystem): Profile {
  const weightKg = u.weight === 'kg' ? v.weight : lbToKg(v.weight);
  const targetKg = u.weight === 'kg' ? v.targetWeight : lbToKg(v.targetWeight);
  return {
    name: v.name, age: v.age, gender: (v.gender || null) as Gender | null,
    heightCm: u.height === 'cm' ? Number(v.heightCm) : ftInToCm(Number(v.heightFt), Number(v.heightIn)),
    weightKg: Math.round(weightKg * 10) / 10, targetWeightKg: Math.round(targetKg * 10) / 10,
    activity: v.activity as ActivityLevel, goal: v.goal as Goal, diet: v.diet as DietPref,
    allergies: v.allergies, dislikes: parseList(v.dislikes), mealsPerDay: v.mealsPerDay, cuisines: v.cuisines,
    cooking: v.cooking as CookingPref, waterGoalMl: v.waterMl, workoutsPerWeek: v.workouts,
  };
}

/** Pre-filled with the owner's starting profile (27 y, male, 154 cm, 77 → 65 kg, Indian/eggs/chicken, exclusions). All editable. */
export const defaultValues = (u: UnitSystem): FormInput => ({
  name: '', age: '27', gender: 'male',
  heightCm: u.height === 'cm' ? '154' : '', heightFt: u.height === 'ft' ? '5' : '', heightIn: u.height === 'ft' ? '1' : '0',
  weight: u.weight === 'kg' ? '77' : '170', targetWeight: u.weight === 'kg' ? '65' : '143',
  activity: 'light', goal: 'lose_fat', workouts: 5, diet: 'non_veg', allergies: [], dislikes: MY_EXCLUSIONS.join(', '), mealsPerDay: 4,
  cuisines: ['North Indian'], cooking: 'minimal', waterMl: '2500',
});

export const ACTIVITY_OPTIONS: { value: ActivityLevel; label: string; sub: string }[] = [
  { value: 'sedentary', label: 'Mostly sitting', sub: 'Desk job, little exercise' },
  { value: 'light', label: 'Lightly active', sub: 'Light exercise 1–3 days/week' },
  { value: 'moderate', label: 'Moderately active', sub: 'Exercise 3–5 days/week' },
  { value: 'active', label: 'Very active', sub: 'Hard exercise 6–7 days/week' },
  { value: 'very_active', label: 'Athlete / physical job', sub: 'Twice-daily training or heavy labour' },
];
export const GOAL_OPTIONS: { value: Goal; label: string; emoji: string; sub: string }[] = [
  { value: 'lose_fat', label: 'Lose fat', emoji: '🔥', sub: 'Moderate deficit, high protein to keep muscle' },
  { value: 'maintain', label: 'Maintain', emoji: '⚖️', sub: 'Stay at your current weight' },
  { value: 'build_muscle', label: 'Build muscle', emoji: '💪', sub: 'Small surplus with high protein' },
];
