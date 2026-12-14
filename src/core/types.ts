export type Goal = 'lose_fat' | 'maintain' | 'build_muscle';
export type Gender = 'male' | 'female' | 'other';
export type ActivityLevel = 'sedentary' | 'light' | 'moderate' | 'active' | 'very_active';
export type DietPref = 'veg' | 'non_veg' | 'egg';
export type MealType = 'breakfast' | 'lunch' | 'snack' | 'dinner';
export type CookingPref = 'minimal' | 'normal';
export type UnitSystem = {
  weight: 'kg' | 'lb';
  height: 'cm' | 'ft';
  volume: 'ml' | 'oz';
};

export interface Macros {
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
  fiber: number;
}

export const ZERO_MACROS: Macros = { calories: 0, protein: 0, carbs: 0, fat: 0, fiber: 0 };

export interface Profile {
  name: string;
  age: number;
  gender: Gender | null;
  heightCm: number;
  weightKg: number;
  targetWeightKg: number;
  activity: ActivityLevel;
  goal: Goal;
  diet: DietPref;
  allergies: string[];
  dislikes: string[];
  mealsPerDay: number;
  cuisines: string[];
  cooking: CookingPref;
  waterGoalMl: number;
  workoutsPerWeek: number;
}

export interface Targets extends Macros {
  waterMl: number;
  /** true once the user has hand-edited targets (so profile edits don't silently overwrite them) */
  custom: boolean;
}

export type FoodDiet = 'veg' | 'egg' | 'non_veg';
/** 'estimated' = approximate reference values; 'user' = entered by the user. We never ship 'verified' data we have not verified. */
export type Verification = 'estimated' | 'user' | 'verified';
export type FoodState = 'raw' | 'cooked' | 'ready';

export interface Serving {
  label: string;
  grams: number;
}

export interface FoodItem {
  id: string;
  name: string;
  hindi?: string;
  category: string;
  /** values per 100 g of the food in the stated `state` */
  per100g: Macros;
  state: FoodState;
  /** link to the raw/cooked twin; factor = cooked grams obtained from 1 g raw */
  twin?: { id: string; cookedPerRaw: number };
  servings: Serving[];
  diet: FoodDiet;
  allergens: string[];
  verification: Verification;
  source: string;
  custom?: boolean;
}

export interface FoodLog {
  id: string;
  date: string; // YYYY-MM-DD (local)
  meal: MealType;
  foodId: string | null;
  recipeId?: string | null;
  name: string;
  grams: number;
  servingLabel: string;
  quantity: number;
  macros: Macros; // snapshot at time of logging
  estimated: boolean;
  createdAt: string;
}

export interface WeightLog { id: string; date: string; kg: number }
export interface WaterLog { id: string; date: string; ml: number; createdAt: string }
export type ActivityType = 'walking' | 'running' | 'strength' | 'cycling' | 'other';
export interface ActivityLog {
  id: string;
  date: string;
  type: ActivityType | 'steps';
  minutes: number;
  steps: number;
  caloriesBurned: number | null; // null = unknown (never fabricated)
  caloriesEstimated?: boolean; // true when computed by the app (never presented as exact)
  speedKmh?: number;
  distanceKm?: number;
  inclinePct?: number;
  source?: 'walkpad' | 'manual' | 'device';
}
export interface Measurement {
  id: string;
  date: string;
  waistCm?: number;
  hipsCm?: number;
  chestCm?: number;
  armCm?: number;
  thighCm?: number;
}

export type Phase = 'fat_loss' | 'maintenance' | 'muscle';
export type FormRating = 'good' | 'ok' | 'poor';
export type ExerciseCategory = 'strength' | 'cardio' | 'warmup' | 'mobility' | 'core';

export interface Exercise {
  id: string;
  name: string;
  category: ExerciseCategory;
  emoji: string;
  muscles: string[];
  equipment: ('bodyweight' | 'dumbbell' | 'walkpad')[];
  /** 'reps' sets are counted in repetitions; 'timed' sets in seconds (holds, stretches, walking). */
  mode: 'reps' | 'timed';
  perSide?: boolean;
  /** dumbbell weights (kg, per hand unless `oneDumbbell`) the user may pick from; 0 = bodyweight */
  weightOptions: number[];
  oneDumbbell?: boolean;
  startingPosition: string;
  steps: string[];
  modifications: string[];
  mistakes: string[];
  safety: string[];
}

export interface PlanStep { exerciseId: string; sets: number; reps?: number; seconds?: number; restSec: number; weightKg?: number }
export interface PlanDay {
  dow: number; // 1 = Monday … 7 = Sunday
  title: string;
  kind: 'strength' | 'walk' | 'recovery' | 'rest';
  summary: string;
  warmup: PlanStep[];
  main: PlanStep[];
  cooldown: PlanStep[];
}

export interface ExercisePref { sets?: number; reps?: number; seconds?: number; weightKg?: number; restSec?: number }

export interface SessionSet { target: number; done: boolean; reps: number | null; weightKg: number }
export interface SessionStep {
  id: string;
  exerciseId: string;
  phase: 'warmup' | 'main' | 'cooldown';
  mode: 'reps' | 'timed';
  restSec: number;
  sets: SessionSet[];
  form?: FormRating;
  skipped?: boolean;
}
export interface ActiveSession {
  id: string;
  dow: number;
  title: string;
  kind: PlanDay['kind'];
  date: string;
  startedAt: number;
  /** epoch ms when currently paused, else null */
  pausedAt: number | null;
  pausedTotalMs: number;
  stepIndex: number;
  restEndsAt: number | null;
  /** timed-set countdown (planks, stretches, walks) */
  holdEndsAt?: number | null;
  holdSet?: number | null;
  steps: SessionStep[];
  walkSpeedKmh: number;
}
export interface PersonalRecord { exerciseId: string; kind: 'weight' | 'reps' | 'time'; value: number }
export interface WorkoutLog {
  id: string;
  date: string;
  title: string;
  dow: number;
  kind: PlanDay['kind'];
  startedAt: number;
  durationSec: number;
  status: 'completed' | 'stopped';
  stopReason?: string;
  steps: SessionStep[];
  kcalEstimate: number;
  prs: PersonalRecord[];
}

export interface PlanState {
  phase: Phase;
  programStart: string;
  phaseStart: string;
  durationDays: number;
  surplusKcal: number;
  proteinPerKg: number;
  maintenanceWeeks: number;
  autoSuggest: boolean;
  /** calories when maintenance started, used for the gradual step-up */
  maintenanceFromKcal: number | null;
  /** weight at programme start (kg); 0 = use first weigh-in */
  startKg: number;
  history: { phase: Phase; start: string; end?: string }[];
}

export type StageId = 'foundation' | 'base' | 'build' | 'strength';

export interface FitnessSettings {
  /** caps strength exercises at 2 sets in every stage (for low-energy periods) */
  gentleMode: boolean;
  /** current training stage and when it started (stage changes are always manual) */
  stageId: StageId;
  stageStart: string | null;
  walkpadIncline: boolean;
  stepGoalOverride: number | null;
  walkSpeedKmh: number;
  prefs: Record<string, ExercisePref>;
}

export interface CheckIn {
  id: string;
  date: string;
  weekAvgKg: number | null;
  waistCm: number | null;
  energy: number; // 1–5
  hunger: number; // 1–5
  sleep: number; // 1–5
  note: string;
}
