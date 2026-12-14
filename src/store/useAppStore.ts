import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import { toDateKey } from '@/core/dates';
import { uuid } from '@/core/id';
import { computeTargets, macrosForGrams } from '@/core/nutrition';
import type {
  ActiveSession, ActivityLog, CheckIn, StageId, ExercisePref, FitnessSettings, FoodItem, FoodLog, Macros, Measurement, MealType, Phase, PlanState,
  Profile, Targets, UnitSystem, WaterLog, WeightLog, WorkoutLog,
} from '@/core/types';
import { defaultPlan, transition as planTransition } from '@/core/phases';
import { mergeDeviceActivity, mergeWeights, type DeviceDay } from '@/core/healthMerge';
import { buildSteps, computePRs, elapsedMs, estimateSessionKcal } from '@/core/workout';
import { planForDow, dowFromDate, GENTLE_DAY } from '@/data/workoutPlan';
import { isDeloadWeek, stageWeek } from '@/core/stages';
import type { MealPlan, PlanItem } from '@/core/planner';
import type { RecipeIngredient } from '@/data/recipes';

export interface SavedMealItem { foodId: string | null; name: string; grams: number; macros: Macros }
export interface SavedMeal { id: string; name: string; items: SavedMealItem[] }
export interface ShoppingItem { id: string; name: string; grams: number | null; checked: boolean; foodId?: string }
export interface ProgressPhoto { id: string; date: string; uri: string; note?: string }
export interface ChatMessage { id: string; role: 'user' | 'assistant'; text: string; createdAt: string; source?: 'cloud' | 'local'; recipeIds?: string[] }

export interface Settings {
  theme: 'system' | 'light' | 'dark';
  units: UnitSystem;
  notifications: {
    water: boolean; waterEveryHours: number;
    meals: boolean; mealTimes: Record<MealType, string>;
    weighIn: boolean; weighInTime: string;
  };
  privacy: { photosPrivate: boolean; cloudSync: boolean };
  health: { autoStepsEnabled: boolean; enabled: boolean; importWeight: boolean; lastSyncAt: string | null };
}

export interface AuthState { userId: string | null; email: string | null; mode: 'none' | 'guest' | 'cloud' }

interface State {
  onboarded: boolean;
  profile: Profile | null;
  targets: Targets | null;
  settings: Settings;
  auth: AuthState;
  foodLogs: FoodLog[];
  customFoods: FoodItem[];
  favoriteFoodIds: string[];
  favoriteRecipeIds: string[];
  savedMeals: SavedMeal[];
  weightLogs: WeightLog[];
  waterLogs: WaterLog[];
  activityLogs: ActivityLog[];
  measurements: Measurement[];
  photos: ProgressPhoto[];
  mealPlans: MealPlan[];
  activePlanId: string | null;
  shopping: ShoppingItem[];
  chat: ChatMessage[];
  plan: PlanState | null;
  fitness: FitnessSettings;
  workoutLogs: WorkoutLog[];
  activeSession: ActiveSession | null;
  checkIns: CheckIn[];
}

interface Actions {
  ensurePlan: () => void;
  applyDeviceHealth: (days: DeviceDay[], weights: { date: string; kg: number }[] | null) => void;
  setPlan: (patch: Partial<PlanState>) => void;
  changePhase: (to: Phase, targets?: Targets) => void;
  setFitness: (patch: Partial<FitnessSettings>) => void;
  setExercisePref: (exerciseId: string, pref: ExercisePref | null) => void;
  startWorkout: (dow?: number, opts?: { gentle?: boolean }) => ActiveSession | null;
  ensureStage: () => void;
  resetWorkoutPlan: () => void;
  setStage: (id: StageId) => void;
  patchSession: (fn: (s: ActiveSession) => ActiveSession) => void;
  finishWorkout: (status: 'completed' | 'stopped', reason?: string) => WorkoutLog | null;
  discardSession: () => void;
  removeWorkoutLog: (id: string) => void;
  addCheckIn: (c: Omit<CheckIn, 'id'>) => void;
  removeCheckIn: (id: string) => void;
  completeOnboarding: (p: Profile, targets?: Targets) => void;
  updateProfile: (patch: Partial<Profile>) => void;
  setTargets: (t: Targets) => void;
  resetTargetsToRecommended: () => void;
  updateSettings: (patch: Partial<Settings>) => void;
  setAuth: (a: AuthState) => void;

  addFoodLog: (l: Omit<FoodLog, 'id' | 'createdAt'>) => FoodLog;
  addFoodLogs: (l: Omit<FoodLog, 'id' | 'createdAt'>[]) => void;
  updateFoodLog: (id: string, patch: Partial<Pick<FoodLog, 'grams' | 'quantity' | 'servingLabel' | 'meal' | 'macros'>>) => void;
  removeFoodLog: (id: string) => void;
  copyMealFromDate: (from: string, to: string, meal: MealType) => number;

  addCustomFood: (f: Omit<FoodItem, 'id' | 'custom' | 'verification' | 'source' | 'state'>) => FoodItem;
  removeCustomFood: (id: string) => void;
  toggleFavoriteFood: (id: string) => void;
  toggleFavoriteRecipe: (id: string) => void;
  saveMeal: (name: string, items: SavedMealItem[]) => void;
  removeSavedMeal: (id: string) => void;

  logWeight: (kg: number, date?: string) => void;
  removeWeight: (id: string) => void;
  addWater: (ml: number, date?: string) => void;
  removeWater: (id: string) => void;
  addActivity: (a: Omit<ActivityLog, 'id'>) => void;
  removeActivity: (id: string) => void;
  addMeasurement: (m: Omit<Measurement, 'id'>) => void;
  removeMeasurement: (id: string) => void;
  addPhoto: (uri: string, date?: string) => void;
  removePhoto: (id: string) => void;

  savePlan: (p: MealPlan) => void;
  setActivePlan: (id: string | null) => void;
  deletePlan: (id: string) => void;
  updatePlanItem: (planId: string, date: string, item: PlanItem) => void;
  addPlanItem: (planId: string, date: string, item: PlanItem) => void;
  removePlanItem: (planId: string, date: string, itemId: string) => void;
  copyPlanDay: (planId: string, from: string, to: string) => void;
  togglePlanFavorite: (id: string) => void;

  addShopping: (items: { name: string; grams: number | null; foodId?: string }[]) => void;
  toggleShopping: (id: string) => void;
  removeShopping: (id: string) => void;
  clearShopping: (onlyChecked?: boolean) => void;

  addChat: (m: Omit<ChatMessage, 'id' | 'createdAt'>) => void;
  clearChat: () => void;
  replaceCloudData: (patch: Partial<State>) => void;
  resetAll: () => void;
}

export const DEFAULT_SETTINGS: Settings = {
  theme: 'system',
  units: { weight: 'kg', height: 'cm', volume: 'ml' },
  notifications: {
    water: false, waterEveryHours: 2,
    meals: false, mealTimes: { breakfast: '08:30', lunch: '13:00', snack: '17:00', dinner: '20:00' },
    weighIn: false, weighInTime: '07:30',
  },
  privacy: { photosPrivate: true, cloudSync: true },
  health: { autoStepsEnabled: false, enabled: false, importWeight: true, lastSyncAt: null },
};

export const DEFAULT_FITNESS: FitnessSettings = { gentleMode: false, stageId: 'foundation', stageStart: null, walkpadIncline: false, stepGoalOverride: null, walkSpeedKmh: 4, prefs: {} };

const initial: State = {
  onboarded: false, profile: null, targets: null, settings: DEFAULT_SETTINGS,
  auth: { userId: null, email: null, mode: 'none' },
  foodLogs: [], customFoods: [], favoriteFoodIds: [], favoriteRecipeIds: [], savedMeals: [],
  weightLogs: [], waterLogs: [], activityLogs: [], measurements: [], photos: [],
  mealPlans: [], activePlanId: null, shopping: [], chat: [],
  plan: null, fitness: DEFAULT_FITNESS, workoutLogs: [], activeSession: null, checkIns: [],
};

const toggle = (arr: string[], id: string) => (arr.includes(id) ? arr.filter((x) => x !== id) : [...arr, id]);
const mapPlan = (plans: MealPlan[], id: string, fn: (p: MealPlan) => MealPlan) => plans.map((p) => (p.id === id ? fn(p) : p));

export const useAppStore = create<State & Actions>()(
  persist(
    (set, get) => ({
      ...initial,

      applyDeviceHealth: (days, weights) => {
        const patch: Partial<State> = { activityLogs: mergeDeviceActivity(get().activityLogs, days) };
        if (weights?.length) {
          const logs = mergeWeights(get().weightLogs, weights, uuid);
          patch.weightLogs = logs;
          const profile = get().profile;
          if (profile && logs.length) patch.profile = { ...profile, weightKg: logs[logs.length - 1].kg };
        }
        const st = get().settings;
        set({ ...patch, settings: { ...st, health: { ...st.health, lastSyncAt: new Date().toISOString() } } });
      },
      ensurePlan: () => {
        if (get().plan) return;
        const first = get().weightLogs[0];
        set({ plan: defaultPlan(first?.date ?? toDateKey(), first?.kg ?? get().profile?.weightKg ?? 0) });
      },
      setPlan: (patch) => { const p = get().plan; if (p) set({ plan: { ...p, ...patch } }); },
      changePhase: (to, targets) => {
        const p = get().plan; const t = get().targets;
        if (!p || !t) return;
        set({ plan: planTransition(p, to, toDateKey(), t.calories), ...(targets ? { targets } : {}) });
      },
      setFitness: (patch) => set({ fitness: { ...get().fitness, ...patch } }),
      setExercisePref: (id, pref) => {
        const prefs = { ...get().fitness.prefs };
        if (pref == null) delete prefs[id]; else prefs[id] = pref;
        set({ fitness: { ...get().fitness, prefs } });
      },
      ensureStage: () => {
        const f = get().fitness;
        if (!f.stageStart) set({ fitness: { ...f, stageStart: toDateKey() } });
      },
      resetWorkoutPlan: () => set({ fitness: { ...get().fitness, stageId: 'foundation', stageStart: toDateKey(), prefs: {} }, activeSession: null }),
      setStage: (id) => set({ fitness: { ...get().fitness, stageId: id, stageStart: toDateKey() } }),
      startWorkout: (dow, opts) => {
        if (get().activeSession) return get().activeSession;
        const f = get().fitness;
        const today = toDateKey();
        const day = opts?.gentle ? GENTLE_DAY : planForDow(dow ?? dowFromDate(new Date()), f.stageId);
        if (day.kind === 'rest') return null;
        const deload = isDeloadWeek(stageWeek(f.stageStart, today));
        const session: ActiveSession = {
          id: uuid(), dow: day.dow, title: day.title, kind: day.kind, date: today, startedAt: Date.now(), pausedAt: null, pausedTotalMs: 0,
          stepIndex: 0, restEndsAt: null, walkSpeedKmh: f.walkSpeedKmh,
          steps: buildSteps(day, f.prefs, { gentle: f.gentleMode, deload }),
        };
        set({ activeSession: session });
        return session;
      },
      patchSession: (fn) => { const s = get().activeSession; if (s) set({ activeSession: fn(s) }); },
      finishWorkout: (status, reason) => {
        const s = get().activeSession;
        if (!s) return null;
        const now = Date.now();
        const durationSec = Math.round(elapsedMs(s, now) / 1000);
        const weight = get().profile?.weightKg ?? 70;
        const log: WorkoutLog = {
          id: s.id, date: s.date, title: s.title, dow: s.dow, kind: s.kind, startedAt: s.startedAt, durationSec, status, stopReason: reason,
          steps: s.steps, kcalEstimate: estimateSessionKcal(s.steps, s.kind, durationSec, weight, s.walkSpeedKmh),
          prs: status === 'completed' ? computePRs(s.steps, get().workoutLogs.filter((w) => w.status === 'completed')) : [],
        };
        set({ workoutLogs: [...get().workoutLogs, log], activeSession: null });
        return log;
      },
      discardSession: () => set({ activeSession: null }),
      removeWorkoutLog: (id) => set({ workoutLogs: get().workoutLogs.filter((w) => w.id !== id) }),
      addCheckIn: (c) => set({ checkIns: [...get().checkIns, { ...c, id: uuid() }].sort((a, b) => a.date.localeCompare(b.date)) }),
      removeCheckIn: (id) => set({ checkIns: get().checkIns.filter((c) => c.id !== id) }),

      completeOnboarding: (profile, targets) => {
        const computed = targets ?? computeTargets(profile).targets;
        const today = toDateKey();
        set({
          plan: get().plan ?? defaultPlan(today, profile.weightKg),
          onboarded: true, profile, targets: computed,
          weightLogs: get().weightLogs.length ? get().weightLogs : [{ id: uuid(), date: today, kg: profile.weightKg }],
        });
      },
      updateProfile: (patch) => {
        const profile = get().profile;
        if (!profile) return;
        const next = { ...profile, ...patch };
        const targets = get().targets;
        set({
          profile: next,
          // keep recommended targets in sync unless the user customized them
          targets: targets && !targets.custom ? computeTargets(next).targets : targets,
        });
      },
      setTargets: (t) => set({ targets: t }),
      resetTargetsToRecommended: () => {
        const p = get().profile;
        if (p) set({ targets: computeTargets(p).targets });
      },
      updateSettings: (patch) => set({ settings: { ...get().settings, ...patch } }),
      setAuth: (auth) => set({ auth }),

      addFoodLog: (l) => {
        const log: FoodLog = { ...l, id: uuid(), createdAt: new Date().toISOString() };
        set({ foodLogs: [...get().foodLogs, log] });
        return log;
      },
      addFoodLogs: (ls) => {
        const now = new Date().toISOString();
        set({ foodLogs: [...get().foodLogs, ...ls.map((l) => ({ ...l, id: uuid(), createdAt: now }))] });
      },
      updateFoodLog: (id, patch) => set({ foodLogs: get().foodLogs.map((l) => (l.id === id ? { ...l, ...patch } : l)) }),
      removeFoodLog: (id) => set({ foodLogs: get().foodLogs.filter((l) => l.id !== id) }),
      copyMealFromDate: (from, to, meal) => {
        const src = get().foodLogs.filter((l) => l.date === from && l.meal === meal);
        get().addFoodLogs(src.map(({ id: _i, createdAt: _c, ...rest }) => ({ ...rest, date: to })));
        return src.length;
      },

      addCustomFood: (f) => {
        const food: FoodItem = { ...f, id: `custom_${uuid()}`, custom: true, verification: 'user', source: 'Entered by you', state: 'ready' };
        set({ customFoods: [...get().customFoods, food] });
        return food;
      },
      removeCustomFood: (id) => set({ customFoods: get().customFoods.filter((f) => f.id !== id), favoriteFoodIds: get().favoriteFoodIds.filter((x) => x !== id) }),
      toggleFavoriteFood: (id) => set({ favoriteFoodIds: toggle(get().favoriteFoodIds, id) }),
      toggleFavoriteRecipe: (id) => set({ favoriteRecipeIds: toggle(get().favoriteRecipeIds, id) }),
      saveMeal: (name, items) => set({ savedMeals: [...get().savedMeals, { id: uuid(), name, items }] }),
      removeSavedMeal: (id) => set({ savedMeals: get().savedMeals.filter((m) => m.id !== id) }),

      logWeight: (kg, date = toDateKey()) => {
        const existing = get().weightLogs.find((w) => w.date === date); // one entry per day; latest wins, row id is kept
        const rest = get().weightLogs.filter((w) => w.date !== date);
        const logs = [...rest, { id: existing?.id ?? uuid(), date, kg }].sort((a, b) => a.date.localeCompare(b.date));
        const profile = get().profile;
        set({ weightLogs: logs, profile: profile ? { ...profile, weightKg: logs[logs.length - 1].kg } : profile });
      },
      removeWeight: (id) => set({ weightLogs: get().weightLogs.filter((w) => w.id !== id) }),
      addWater: (ml, date = toDateKey()) => set({ waterLogs: [...get().waterLogs, { id: uuid(), date, ml, createdAt: new Date().toISOString() }] }),
      removeWater: (id) => set({ waterLogs: get().waterLogs.filter((w) => w.id !== id) }),
      addActivity: (a) => set({ activityLogs: [...get().activityLogs, { ...a, id: uuid() }] }),
      removeActivity: (id) => set({ activityLogs: get().activityLogs.filter((a) => a.id !== id) }),
      addMeasurement: (m) => set({ measurements: [...get().measurements, { ...m, id: uuid() }].sort((a, b) => a.date.localeCompare(b.date)) }),
      removeMeasurement: (id) => set({ measurements: get().measurements.filter((m) => m.id !== id) }),
      addPhoto: (uri, date = toDateKey()) => set({ photos: [...get().photos, { id: uuid(), date, uri }] }),
      removePhoto: (id) => set({ photos: get().photos.filter((p) => p.id !== id) }),

      savePlan: (p) => set({ mealPlans: [...get().mealPlans.filter((x) => x.id !== p.id), p], activePlanId: p.id }),
      setActivePlan: (id) => set({ activePlanId: id }),
      deletePlan: (id) => set({ mealPlans: get().mealPlans.filter((p) => p.id !== id), activePlanId: get().activePlanId === id ? null : get().activePlanId }),
      updatePlanItem: (planId, date, item) =>
        set({ mealPlans: mapPlan(get().mealPlans, planId, (p) => ({ ...p, days: { ...p.days, [date]: (p.days[date] ?? []).map((i) => (i.id === item.id ? item : i)) } })) }),
      addPlanItem: (planId, date, item) =>
        set({ mealPlans: mapPlan(get().mealPlans, planId, (p) => ({ ...p, days: { ...p.days, [date]: [...(p.days[date] ?? []), item] } })) }),
      removePlanItem: (planId, date, itemId) =>
        set({ mealPlans: mapPlan(get().mealPlans, planId, (p) => ({ ...p, days: { ...p.days, [date]: (p.days[date] ?? []).filter((i) => i.id !== itemId) } })) }),
      copyPlanDay: (planId, from, to) =>
        set({
          mealPlans: mapPlan(get().mealPlans, planId, (p) => ({
            ...p,
            days: { ...p.days, [to]: (p.days[from] ?? []).map((i) => ({ ...i, id: uuid() })) },
          })),
        }),
      togglePlanFavorite: (id) => set({ mealPlans: mapPlan(get().mealPlans, id, (p) => ({ ...p, favorite: !p.favorite })) }),

      addShopping: (items) => {
        const cur = [...get().shopping];
        for (const it of items) {
          const existing = cur.find((c) => !c.checked && (it.foodId ? c.foodId === it.foodId : c.name.toLowerCase() === it.name.toLowerCase()));
          if (existing) existing.grams = existing.grams != null && it.grams != null ? existing.grams + it.grams : existing.grams ?? it.grams;
          else cur.push({ id: uuid(), name: it.name, grams: it.grams, checked: false, foodId: it.foodId });
        }
        set({ shopping: cur.map((c) => ({ ...c })) });
      },
      toggleShopping: (id) => set({ shopping: get().shopping.map((s) => (s.id === id ? { ...s, checked: !s.checked } : s)) }),
      removeShopping: (id) => set({ shopping: get().shopping.filter((s) => s.id !== id) }),
      clearShopping: (onlyChecked) => set({ shopping: onlyChecked ? get().shopping.filter((s) => !s.checked) : [] }),

      addChat: (m) => set({ chat: [...get().chat, { ...m, id: uuid(), createdAt: new Date().toISOString() }].slice(-60) }),
      clearChat: () => set({ chat: [] }),
      replaceCloudData: (patch) => set(patch),
      resetAll: () => set({ ...initial }),
    }),
    {
      name: 'nutritrack-v1',
      version: 1,
      storage: createJSONStorage(() => AsyncStorage),
      // Deep-merge nested settings so older saved data upgrades cleanly when new fields are added.
      merge: (persisted, current) => {
        const p = (persisted ?? {}) as Partial<State & Actions>;
        const cur = current as State & Actions;
        return {
          ...cur, ...p,
          settings: {
            ...cur.settings, ...p.settings,
            units: { ...cur.settings.units, ...p.settings?.units },
            notifications: { ...cur.settings.notifications, ...p.settings?.notifications, mealTimes: { ...cur.settings.notifications.mealTimes, ...p.settings?.notifications?.mealTimes } },
            privacy: { ...cur.settings.privacy, ...p.settings?.privacy },
            health: { ...cur.settings.health, ...p.settings?.health },
          },
          fitness: { ...cur.fitness, ...p.fitness, prefs: { ...p.fitness?.prefs } },
        } as State & Actions;
      },
      partialize: (s) => {
        const { ...rest } = s;
        // functions are not serializable; JSON storage drops them, but be explicit about what we keep
        return Object.fromEntries(Object.entries(rest).filter(([, v]) => typeof v !== 'function')) as unknown as State & Actions;
      },
    },
  ),
);

export const macrosForLog = (food: Pick<FoodItem, 'per100g'>, grams: number) => macrosForGrams(food, grams);
export type { RecipeIngredient };
