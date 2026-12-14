import { create } from 'zustand';
import { useAppStore } from '@/store/useAppStore';
import type { FoodItem } from '@/core/types';
import { supabase } from './supabase';

type Row = Record<string, unknown>;

interface Collection {
  table: string;
  /** conflict target for upsert */
  onConflict: string;
  /** rows for the current store state, keyed by a stable string key */
  rows: (s: ReturnType<typeof useAppStore.getState>, uid: string) => Map<string, Row>;
  /** column(s) identifying a row for delete */
  deleteBy: (key: string) => Row;
  /** owner column used to scope deletes; null = rely on ON DELETE CASCADE from the parent table */
  ownerCol?: string | null;
}

const mapOf = (entries: [string, Row][]) => new Map(entries);

/** Ordered so parents are written before children. Deletes run in reverse. */
const COLLECTIONS: Collection[] = [
  {
    table: 'food_items', onConflict: 'id', deleteBy: (id) => ({ id }), ownerCol: 'owner_id',
    rows: (s, uid) => mapOf(s.customFoods.map((f) => [f.id, {
      id: f.id, owner_id: uid, name: f.name, hindi_name: f.hindi ?? null, category: f.category, state: f.state, diet: f.diet,
      allergens: f.allergens, servings: f.servings, is_custom: true,
    }])),
  },
  {
    table: 'food_nutrition', onConflict: 'food_id', deleteBy: (id) => ({ food_id: id }), ownerCol: null,
    rows: (s) => mapOf(s.customFoods.map((f: FoodItem) => [f.id, {
      food_id: f.id, calories_per_100g: f.per100g.calories, protein_g: f.per100g.protein, carbs_g: f.per100g.carbs,
      fat_g: f.per100g.fat, fiber_g: f.per100g.fiber, verification: 'user', source: 'Entered by user',
    }])),
  },
  {
    table: 'food_logs', onConflict: 'id', deleteBy: (id) => ({ id }),
    rows: (s, uid) => mapOf(s.foodLogs.map((l) => [l.id, {
      id: l.id, user_id: uid, logged_on: l.date, meal_category: l.meal, food_id: l.foodId, recipe_id: l.recipeId ?? null,
      name: l.name, grams: l.grams, serving_label: l.servingLabel, quantity: l.quantity,
      calories: l.macros.calories, protein_g: l.macros.protein, carbs_g: l.macros.carbs, fat_g: l.macros.fat, fiber_g: l.macros.fiber,
      estimated: l.estimated, created_at: l.createdAt,
    }])),
  },
  {
    table: 'weight_logs', onConflict: 'user_id,logged_on', deleteBy: (id) => ({ id }),
    rows: (s, uid) => mapOf(s.weightLogs.map((w) => [w.id, { id: w.id, user_id: uid, logged_on: w.date, weight_kg: w.kg }])),
  },
  {
    table: 'water_logs', onConflict: 'id', deleteBy: (id) => ({ id }),
    rows: (s, uid) => mapOf(s.waterLogs.map((w) => [w.id, { id: w.id, user_id: uid, logged_on: w.date, amount_ml: w.ml, created_at: w.createdAt }])),
  },
  {
    table: 'activity_logs', onConflict: 'id', deleteBy: (id) => ({ id }),
    rows: (s, uid) => mapOf(s.activityLogs.map((a) => [a.id, {
      id: a.id, user_id: uid, logged_on: a.date, activity_type: a.type, duration_min: a.minutes, steps: a.steps, calories_burned: a.caloriesBurned,
      calories_estimated: !!a.caloriesEstimated, speed_kmh: a.speedKmh ?? null, distance_km: a.distanceKm ?? null, incline_pct: a.inclinePct ?? null, source: a.source ?? null,
    }])),
  },
  {
    table: 'body_measurements', onConflict: 'id', deleteBy: (id) => ({ id }),
    rows: (s, uid) => mapOf(s.measurements.map((m) => [m.id, {
      id: m.id, user_id: uid, measured_on: m.date, waist_cm: m.waistCm ?? null, hips_cm: m.hipsCm ?? null, chest_cm: m.chestCm ?? null,
      arm_cm: m.armCm ?? null, thigh_cm: m.thighCm ?? null,
    }])),
  },
  {
    table: 'favorite_foods', onConflict: 'user_id,food_id', deleteBy: (k) => ({ food_id: k }),
    rows: (s, uid) => mapOf(s.favoriteFoodIds.map((id) => [id, { user_id: uid, food_id: id }])),
  },
  {
    table: 'favorite_recipes', onConflict: 'user_id,recipe_id', deleteBy: (k) => ({ recipe_id: k }),
    rows: (s, uid) => mapOf(s.favoriteRecipeIds.map((id) => [id, { user_id: uid, recipe_id: id }])),
  },
  {
    table: 'meal_plans', onConflict: 'id', deleteBy: (id) => ({ id }),
    rows: (s, uid) => mapOf(s.mealPlans.map((p) => [p.id, { id: p.id, user_id: uid, name: p.name, start_date: p.start, is_favorite: !!p.favorite, is_active: s.activePlanId === p.id }])),
  },
  {
    table: 'meal_plan_items', onConflict: 'id', deleteBy: (id) => ({ id }),
    rows: (s, uid) => mapOf(s.mealPlans.flatMap((p) => Object.entries(p.days).flatMap(([date, items]) => items.map((i): [string, Row] => [i.id, {
      id: i.id, user_id: uid, plan_id: p.id, plan_date: date, meal_category: i.meal, recipe_id: i.recipeId, servings: i.servings,
    }])))),
  },
  {
    table: 'workout_sessions', onConflict: 'id', deleteBy: (id) => ({ id }),
    rows: (s, uid) => mapOf(s.workoutLogs.map((w) => [w.id, {
      id: w.id, user_id: uid, logged_on: w.date, title: w.title, dow: w.dow, kind: w.kind, started_at: new Date(w.startedAt).toISOString(),
      duration_sec: w.durationSec, status: w.status, stop_reason: w.stopReason ?? null, kcal_estimate: w.kcalEstimate, steps: w.steps, prs: w.prs,
    }])),
  },
  {
    table: 'weekly_checkins', onConflict: 'id', deleteBy: (id) => ({ id }),
    rows: (s, uid) => mapOf(s.checkIns.map((c) => [c.id, {
      id: c.id, user_id: uid, checked_on: c.date, week_avg_kg: c.weekAvgKg, waist_cm: c.waistCm, energy: c.energy, hunger: c.hunger, sleep: c.sleep, note: c.note,
    }])),
  },
  {
    table: 'shopping_list_items', onConflict: 'id', deleteBy: (id) => ({ id }),
    rows: (s, uid) => mapOf(s.shopping.map((i) => [i.id, { id: i.id, user_id: uid, list_id: uid, name: i.name, grams: i.grams, checked: i.checked, food_id: i.foodId ?? null }])),
  },
];

export interface SyncStatus {
  state: 'idle' | 'syncing' | 'error' | 'disabled';
  lastSyncedAt: string | null;
  error: string | null;
}
export const useSyncStatus = create<SyncStatus>(() => ({ state: 'disabled', lastSyncedAt: null, error: null }));

type Snapshot = Map<string, Map<string, string>>; // table -> key -> json
let baseline: Snapshot | null = null;
let timer: ReturnType<typeof setTimeout> | null = null;
let running = false;
let dirtyAgain = false;

function snapshot(uid: string): { snap: Snapshot; rows: Map<string, Map<string, Row>> } {
  const s = useAppStore.getState();
  const snap: Snapshot = new Map();
  const rows = new Map<string, Map<string, Row>>();
  for (const c of COLLECTIONS) {
    const r = c.rows(s, uid);
    rows.set(c.table, r);
    snap.set(c.table, new Map([...r].map(([k, v]) => [k, JSON.stringify(v)])));
  }
  return { snap, rows };
}

async function profileUpsert(uid: string) {
  const { profile, targets, settings, onboarded } = useAppStore.getState();
  if (!supabase || !profile || !targets) return;
  const a = await supabase.from('profiles').upsert({
    id: uid, display_name: profile.name, age: profile.age, gender: profile.gender, height_cm: profile.heightCm,
    diet: profile.diet, allergies: profile.allergies, dislikes: profile.dislikes, meals_per_day: profile.mealsPerDay,
    cuisines: profile.cuisines, cooking: profile.cooking, settings, onboarded,
  });
  if (a.error) throw a.error;
  const b = await supabase.from('user_goals').upsert({
    user_id: uid, goal: profile.goal, activity_level: profile.activity, current_weight_kg: profile.weightKg,
    target_weight_kg: profile.targetWeightKg, workouts_per_week: profile.workoutsPerWeek,
    calories: targets.calories, protein_g: targets.protein, carbs_g: targets.carbs, fat_g: targets.fat, fiber_g: targets.fiber,
    water_ml: targets.waterMl, custom: targets.custom,
  }, { onConflict: 'user_id' });
  if (b.error) throw b.error;
}

async function planUpsert(uid: string) {
  const { plan, fitness } = useAppStore.getState();
  if (!supabase || !plan) return;
  const { error } = await supabase.from('user_plans').upsert({
    user_id: uid, phase: plan.phase, programme_start: plan.programStart, phase_start: plan.phaseStart, duration_days: plan.durationDays,
    surplus_kcal: plan.surplusKcal, protein_per_kg: plan.proteinPerKg, maintenance_weeks: plan.maintenanceWeeks, auto_suggest: plan.autoSuggest,
    maintenance_from_kcal: plan.maintenanceFromKcal, start_kg: plan.startKg, history: plan.history, fitness,
  }, { onConflict: 'user_id' });
  if (error) throw error;
}

async function streakUpsert(uid: string) {
  if (!supabase) return;
  const { computeStreak } = await import('@/core/streak');
  const { toDateKey } = await import('@/core/dates');
  const dates = useAppStore.getState().foodLogs.map((l) => l.date);
  const { current, longest } = computeStreak(dates, toDateKey());
  const last = [...dates].sort().pop() ?? null;
  const { error } = await supabase.from('user_streaks').upsert({ user_id: uid, current_streak: current, longest_streak: longest, last_logged_on: last });
  if (error) throw error;
}

export async function pushNow(): Promise<void> {
  const { auth, settings } = useAppStore.getState();
  if (!supabase || auth.mode !== 'cloud' || !auth.userId || !settings.privacy.cloudSync) return;
  if (running) { dirtyAgain = true; return; }
  running = true;
  useSyncStatus.setState({ state: 'syncing', error: null });
  try {
    const uid = auth.userId;
    await profileUpsert(uid);
    await planUpsert(uid);
    // default shopping list row shares the user's id
    await supabase.from('shopping_lists').upsert({ id: uid, user_id: uid, name: 'Shopping list' });
    const { snap, rows } = snapshot(uid);
    for (const c of COLLECTIONS) {
      const prev = baseline?.get(c.table) ?? new Map<string, string>();
      const cur = snap.get(c.table)!;
      const changed: Row[] = [];
      for (const [k, json] of cur) if (prev.get(k) !== json) changed.push(rows.get(c.table)!.get(k)!);
      for (let i = 0; i < changed.length; i += 200) {
        const { error } = await supabase.from(c.table).upsert(changed.slice(i, i + 200), { onConflict: c.onConflict });
        if (error) throw error;
      }
    }
    for (const c of [...COLLECTIONS].reverse()) {
      const prev = baseline?.get(c.table) ?? new Map<string, string>();
      const cur = snap.get(c.table)!;
      for (const k of prev.keys()) {
        if (cur.has(k)) continue;
        if (c.ownerCol === null) continue; // removed by cascade with its parent row
        const { error } = await supabase.from(c.table).delete().match({ [c.ownerCol ?? 'user_id']: uid, ...c.deleteBy(k) });
        if (error) throw error;
      }
    }
    await streakUpsert(uid);
    baseline = snap;
    useSyncStatus.setState({ state: 'idle', lastSyncedAt: new Date().toISOString(), error: null });
  } catch (e) {
    useSyncStatus.setState({ state: 'error', error: e instanceof Error ? e.message : String(e) });
  } finally {
    running = false;
    if (dirtyAgain) { dirtyAgain = false; schedulePush(); }
  }
}

export function schedulePush(delay = 2500) {
  if (timer) clearTimeout(timer);
  timer = setTimeout(() => { void pushNow(); }, delay);
}

/** Pull cloud rows and union-merge them into local state (by id). Called once after sign-in. */
export async function pullAndMerge(): Promise<void> {
  const { auth } = useAppStore.getState();
  if (!supabase || auth.mode !== 'cloud' || !auth.userId) return;
  useSyncStatus.setState({ state: 'syncing', error: null });
  try {
    const uid = auth.userId;
    const q = (t: string) => supabase!.from(t).select('*').eq('user_id', uid);
    const [logs, weights, water, act, meas, favF, favR, prof, goal, sessions, checks, planRow] = await Promise.all([
      q('food_logs'), q('weight_logs'), q('water_logs'), q('activity_logs'), q('body_measurements'),
      q('favorite_foods'), q('favorite_recipes'),
      supabase.from('profiles').select('*').eq('id', uid).maybeSingle(),
      supabase.from('user_goals').select('*').eq('user_id', uid).maybeSingle(),
      q('workout_sessions'), q('weekly_checkins'),
      supabase.from('user_plans').select('*').eq('user_id', uid).maybeSingle(),
    ]);
    for (const r of [logs, weights, water, act, meas, favF, favR, prof, goal, sessions, checks, planRow]) if (r.error) throw r.error;

    const st = useAppStore.getState();
    const union = <T extends { id: string }>(local: T[], remote: T[]) => {
      const ids = new Set(local.map((x) => x.id));
      return [...local, ...remote.filter((x) => !ids.has(x.id))];
    };
    type R = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any
    const patch: Parameters<typeof st.replaceCloudData>[0] = {
      foodLogs: union(st.foodLogs, (logs.data as R[]).map((r) => ({
        id: r.id, date: r.logged_on, meal: r.meal_category, foodId: r.food_id, recipeId: r.recipe_id, name: r.name,
        grams: Number(r.grams), servingLabel: r.serving_label, quantity: Number(r.quantity),
        macros: { calories: Number(r.calories), protein: Number(r.protein_g), carbs: Number(r.carbs_g), fat: Number(r.fat_g), fiber: Number(r.fiber_g) },
        estimated: r.estimated, createdAt: r.created_at,
      }))),
      weightLogs: union(st.weightLogs, (weights.data as R[]).map((r) => ({ id: r.id, date: r.logged_on, kg: Number(r.weight_kg) }))).sort((a, b) => a.date.localeCompare(b.date)),
      waterLogs: union(st.waterLogs, (water.data as R[]).map((r) => ({ id: r.id, date: r.logged_on, ml: Number(r.amount_ml), createdAt: r.created_at }))),
      activityLogs: union(st.activityLogs, (act.data as R[]).map((r) => ({
        id: r.id, date: r.logged_on, type: r.activity_type, minutes: r.duration_min, steps: r.steps, caloriesBurned: r.calories_burned,
        caloriesEstimated: r.calories_estimated, speedKmh: r.speed_kmh ?? undefined, distanceKm: r.distance_km ?? undefined, inclinePct: r.incline_pct ?? undefined, source: r.source ?? undefined,
      }))),
      workoutLogs: union(st.workoutLogs, (sessions.data as R[]).map((r) => ({
        id: r.id, date: r.logged_on, title: r.title, dow: r.dow, kind: r.kind, startedAt: new Date(r.started_at).getTime(), durationSec: r.duration_sec,
        status: r.status, stopReason: r.stop_reason ?? undefined, kcalEstimate: r.kcal_estimate, steps: r.steps, prs: r.prs,
      }))),
      checkIns: union(st.checkIns, (checks.data as R[]).map((r) => ({
        id: r.id, date: r.checked_on, weekAvgKg: r.week_avg_kg == null ? null : Number(r.week_avg_kg), waistCm: r.waist_cm == null ? null : Number(r.waist_cm),
        energy: r.energy, hunger: r.hunger, sleep: r.sleep, note: r.note,
      }))),
      measurements: union(st.measurements, (meas.data as R[]).map((r) => ({
        id: r.id, date: r.measured_on, waistCm: r.waist_cm ?? undefined, hipsCm: r.hips_cm ?? undefined, chestCm: r.chest_cm ?? undefined,
        armCm: r.arm_cm ?? undefined, thighCm: r.thigh_cm ?? undefined,
      }))),
      favoriteFoodIds: [...new Set([...st.favoriteFoodIds, ...(favF.data as R[]).map((r) => r.food_id)])],
      favoriteRecipeIds: [...new Set([...st.favoriteRecipeIds, ...(favR.data as R[]).map((r) => r.recipe_id)])],
    };
    // Restore profile only on a fresh device (nothing onboarded locally yet).
    if (!st.onboarded && prof.data && goal.data) {
      const p = prof.data as R; const g = goal.data as R;
      patch.onboarded = true;
      patch.profile = {
        name: p.display_name ?? '', age: p.age, gender: p.gender, heightCm: Number(p.height_cm), weightKg: Number(g.current_weight_kg),
        targetWeightKg: Number(g.target_weight_kg), activity: g.activity_level, goal: g.goal, diet: p.diet, allergies: p.allergies ?? [],
        dislikes: p.dislikes ?? [], mealsPerDay: p.meals_per_day, cuisines: p.cuisines ?? [], cooking: p.cooking,
        waterGoalMl: g.water_ml, workoutsPerWeek: g.workouts_per_week,
      };
      patch.targets = { calories: g.calories, protein: Number(g.protein_g), carbs: Number(g.carbs_g), fat: Number(g.fat_g), fiber: Number(g.fiber_g), waterMl: g.water_ml, custom: g.custom };
      if (p.settings && Object.keys(p.settings).length) patch.settings = { ...st.settings, ...p.settings };
    }
    if (!st.plan && planRow.data) {
      const r = planRow.data as R;
      patch.plan = {
        phase: r.phase, programStart: r.programme_start, phaseStart: r.phase_start, durationDays: r.duration_days, surplusKcal: r.surplus_kcal,
        proteinPerKg: Number(r.protein_per_kg), maintenanceWeeks: r.maintenance_weeks, autoSuggest: r.auto_suggest, maintenanceFromKcal: r.maintenance_from_kcal,
        startKg: Number(r.start_kg), history: r.history ?? [],
      };
      if (r.fitness && Object.keys(r.fitness).length) patch.fitness = { ...st.fitness, ...r.fitness };
    }
    st.replaceCloudData(patch);
    baseline = null; // push will upsert everything (idempotent) then track deltas
    useSyncStatus.setState({ state: 'idle', lastSyncedAt: new Date().toISOString(), error: null });
    await pushNow();
  } catch (e) {
    useSyncStatus.setState({ state: 'error', error: e instanceof Error ? e.message : String(e) });
  }
}

/** Start background sync: pull once on sign-in, then push debounced deltas on every store change. */
export function startSync(): () => void {
  let lastUser: string | null = null;
  const unsub = useAppStore.subscribe((s, prev) => {
    if (s.auth.mode !== 'cloud' || !s.auth.userId) {
      lastUser = null;
      baseline = null;
      useSyncStatus.setState({ state: 'disabled' });
      return;
    }
    if (s.auth.userId !== lastUser) {
      lastUser = s.auth.userId;
      void pullAndMerge();
      return;
    }
    if (s !== prev) schedulePush();
  });
  return () => { unsub(); if (timer) clearTimeout(timer); };
}
