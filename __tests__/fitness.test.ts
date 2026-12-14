import { estimateMaintenance, nextMilestone, paceCheck, proposeTargets, suggestTransition, transition, defaultPlan, weightMilestones, weightStability } from '@/core/phases';
import { distanceKm, estimateSteps, stepRangeForWeek, walkingKcal, walkingStreak } from '@/core/walking';
import { buildSteps, computePRs, effectiveStep, estimateSessionKcal, sessionStats, suggestProgression } from '@/core/workout';
import { EXERCISES, EXERCISE_BY_ID, OWNED_EQUIPMENT } from '@/data/exercises';
import { STAGE_BY_ID, WEEK_PLAN } from '@/data/workoutPlan';
import { addDays } from '@/core/dates';
import { validateTargets } from '@/core/nutrition';
import type { ActivityLog, FoodLog, Profile, SessionStep, WeightLog, WorkoutLog } from '@/core/types';

const me: Profile = {
  name: 'T', age: 27, gender: 'male', heightCm: 154, weightKg: 77, targetWeightKg: 65, activity: 'light', goal: 'lose_fat', diet: 'non_veg',
  allergies: [], dislikes: [], mealsPerDay: 4, cuisines: [], cooking: 'minimal', waterGoalMl: 2500, workoutsPerWeek: 5,
};
const wl = (start: string, kgs: number[], every = 1): WeightLog[] => kgs.map((kg, i) => ({ id: String(i), date: addDays(start, i * every), kg }));

describe('exercise library', () => {
  it('only uses equipment the user owns', () => {
    for (const e of EXERCISES) for (const q of e.equipment) expect(OWNED_EQUIPMENT).toContain(q);
  });
  it('has complete instructions for every exercise', () => {
    for (const e of EXERCISES) {
      expect(e.muscles.length).toBeGreaterThan(0);
      expect(e.startingPosition.length).toBeGreaterThan(10);
      expect(e.steps.length).toBeGreaterThan(0);
      expect(e.safety.length).toBeGreaterThan(0);
      expect(e.mistakes.length).toBeGreaterThan(0);
    }
    expect(Object.keys(EXERCISE_BY_ID)).toHaveLength(EXERCISES.length);
  });
  it('dumbbell exercises only offer 3 kg and 5 kg (or bodyweight)', () => {
    for (const e of EXERCISES) for (const w of e.weightOptions) expect([0, 3, 5]).toContain(w);
  });
});

describe('weekly plan', () => {
  it('references real exercises and matches the requested schedule', () => {
    for (const d of WEEK_PLAN) for (const s of [...d.warmup, ...d.main, ...d.cooldown]) expect(EXERCISE_BY_ID[s.exerciseId]).toBeDefined();
    expect(WEEK_PLAN.map((d) => d.title)).toEqual(['Lower body', 'Upper body', 'Walking + mobility', 'Back + shoulders', 'Full body', 'Active recovery', 'Rest day']);
    const mon = WEEK_PLAN[0].main.map((s) => [s.exerciseId, s.sets, s.reps]);
    // the originally requested exercises, sets and reps lead the day; supporting core work follows to fill ~45 minutes
    expect(mon.slice(0, 4)).toEqual([['goblet_squat', 3, 12], ['db_lunge', 3, 10], ['glute_bridge', 3, 15], ['calf_raise', 3, 15]]);
    expect(WEEK_PLAN[6].main).toHaveLength(0);
  });
  it('every training day has a warm-up and cool-down', () => {
    for (const d of WEEK_PLAN.filter((x) => x.kind !== 'rest')) { expect(d.warmup.length).toBeGreaterThan(0); expect(d.cooldown.length).toBeGreaterThan(0); }
  });
});

describe('session building', () => {
  const lower = WEEK_PLAN[0];
  it('gentle mode caps strength sets at 2 in any stage; user overrides win', () => {
    const lifts = (st: ReturnType<typeof buildSteps>) => st.filter((s) => s.phase === 'main' && EXERCISE_BY_ID[s.exerciseId].category === 'strength');
    const g = lifts(buildSteps(lower, {}, { gentle: true, deload: false }));
    expect(g.length).toBeGreaterThan(0);
    expect(g.every((s) => s.sets.length === 2)).toBe(true);
    const normal = lifts(buildSteps(lower, {}, { gentle: false, deload: false }));
    expect(normal.every((s) => s.sets.length === 3)).toBe(true);
    const custom = buildSteps(lower, { goblet_squat: { sets: 4, weightKg: 3 } }, { gentle: true, deload: false }).find((s) => s.exerciseId === 'goblet_squat')!;
    expect(custom.sets).toHaveLength(4);
    expect(custom.sets[0].weightKg).toBe(3);
  });
  it('a deload week removes one set but never goes below one', () => {
    const d = buildSteps(lower, {}, { gentle: false, deload: true }).filter((s) => s.phase === 'main');
    expect(d.every((s) => s.sets.length === 2)).toBe(true); // every main exercise drops from 3 to 2 sets
    const f = buildSteps(STAGE_BY_ID.foundation.days[0], {}, { gentle: true, deload: true }).filter((s) => s.phase === 'main' && s.exerciseId !== 'bird_dog');
    expect(f.every((s) => s.sets.length >= 1)).toBe(true);
  });
  it('computes effective step values', () => {
    const e = effectiveStep(WEEK_PLAN[1].main[0], { floor_press: { reps: 10 } }, { gentle: false, deload: false, phase: 'main' });
    expect(e.reps).toBe(10);
    expect(e.weightKg).toBe(5);
  });
  it('reports progress', () => {
    const steps = buildSteps(WEEK_PLAN[0], {}, { gentle: false, deload: false });
    expect(sessionStats(steps).pct).toBe(0);
    steps[0].sets.forEach((s) => (s.done = true));
    expect(sessionStats(steps).doneSets).toBe(steps[0].sets.length);
  });
});

describe('records and progression', () => {
  const step = (reps: number, weightKg: number, form?: SessionStep['form'], sets = 3): SessionStep => ({
    id: 'x', exerciseId: 'bicep_curl', phase: 'main', mode: 'reps', restSec: 45, form,
    sets: Array.from({ length: sets }, () => ({ target: 12, done: true, reps, weightKg })),
  });
  const log = (t: number, s: SessionStep): WorkoutLog => ({ id: String(t), date: '2026-11-01', title: 't', dow: 2, kind: 'strength', startedAt: t, durationSec: 1800, status: 'completed', steps: [s], kcalEstimate: 100, prs: [] });

  it('detects a weight PR only when there is history to beat', () => {
    expect(computePRs([step(12, 5)], [])).toEqual([]);
    expect(computePRs([step(12, 5)], [log(1, step(12, 3))])).toEqual([{ exerciseId: 'bicep_curl', kind: 'weight', value: 5 }]);
  });
  it('detects a reps PR at the same weight', () => {
    expect(computePRs([step(14, 3)], [log(1, step(12, 3))])[0]).toEqual({ exerciseId: 'bicep_curl', kind: 'reps', value: 14 });
  });
  it('suggests more reps after two clean sessions, never before', () => {
    expect(suggestProgression('bicep_curl', [log(1, step(12, 3, 'good'))], { reps: 12, weightKg: 3 })).toBeNull();
    const a = suggestProgression('bicep_curl', [log(1, step(12, 3, 'good')), log(2, step(12, 3, 'good'))], { reps: 12, weightKg: 3 })!;
    expect(a.action).toBe('increase_reps');
  });
  it('moves from 3 kg to 5 kg only at the rep ceiling', () => {
    const s = (t: number) => log(t, { ...step(15, 3, 'good'), sets: Array.from({ length: 3 }, () => ({ target: 15, done: true, reps: 15, weightKg: 3 })) });
    expect(suggestProgression('bicep_curl', [s(1), s(2)], { reps: 15, weightKg: 3 })!.action).toBe('increase_weight');
    expect(suggestProgression('bicep_curl', [s(1), s(2)], { reps: 15, weightKg: 5 })!.action).toBe('hold');
  });
  it('does not force progression when form is poor', () => {
    const a = suggestProgression('bicep_curl', [log(1, step(12, 3, 'good')), log(2, step(12, 3, 'poor'))], { reps: 12, weightKg: 3 })!;
    expect(a.action).toBe('reduce');
  });
  it('holds when sets were missed', () => {
    const a = suggestProgression('bicep_curl', [log(1, step(12, 3, 'good')), log(2, { ...step(9, 3, 'good') })], { reps: 12, weightKg: 3 })!;
    expect(a.action).toBe('hold');
  });
});

describe('energy estimates', () => {
  it('ACSM walking: 4.8 km/h flat ≈ 3.3 METs', () => {
    // 77 kg, 60 min: 3.29 METs × 3.5 × 77 × 60 / 200 ≈ 266
    expect(walkingKcal(4.8, 60, 77)).toBeGreaterThan(255);
    expect(walkingKcal(4.8, 60, 77)).toBeLessThan(280);
  });
  it('incline increases energy and zero inputs give zero', () => {
    expect(walkingKcal(4.8, 30, 77, 5)).toBeGreaterThan(walkingKcal(4.8, 30, 77, 0));
    expect(walkingKcal(0, 30, 77)).toBe(0);
    expect(walkingKcal(4, 0, 77)).toBe(0);
  });
  it('distance and step estimates', () => {
    expect(distanceKm(4.8, 30)).toBe(2.4);
    expect(estimateSteps(2.4, 154)).toBeGreaterThan(3500);
    expect(estimateSteps(2.4, 154)).toBeLessThan(4000);
  });
  it('session calories use MET for strength and ACSM for walking steps', () => {
    const strength = estimateSessionKcal([], 'strength', 2400, 77, 4);
    expect(strength).toBe(Math.round((3.5 * 77 * 2400) / 3600));
    const walkStep: SessionStep = { id: 'w', exerciseId: 'walkpad_walk', phase: 'main', mode: 'timed', restSec: 0, sets: [{ target: 1500, done: true, reps: 1500, weightKg: 0 }] };
    expect(estimateSessionKcal([walkStep], 'walk', 1800, 77, 4.8)).toBeGreaterThan(100);
  });
});

describe('walking goals and streak', () => {
  it('follows the programme step ranges', () => {
    expect(stepRangeForWeek(1)).toMatchObject({ min: 3000, max: 4000 });
    expect(stepRangeForWeek(3)).toMatchObject({ min: 5000, max: 6000 });
    expect(stepRangeForWeek(6)).toMatchObject({ min: 6000, max: 8000 });
    expect(stepRangeForWeek(10)).toMatchObject({ min: 8000, max: 10000 });
    expect(stepRangeForWeek(20).max).toBe(10000);
  });
  it('counts walking streaks', () => {
    const a = (date: string, minutes: number, steps = 0): ActivityLog => ({ id: date, date, type: 'walking', minutes, steps, caloriesBurned: null });
    const logs = [a('2026-11-19', 20), a('2026-11-20', 5, 3500), a('2026-11-21', 12)];
    expect(walkingStreak(logs, '2026-11-21')).toEqual({ current: 3, best: 3 });
    expect(walkingStreak([a('2026-11-10', 30)], '2026-11-21').current).toBe(0);
  });
});

describe('90-day plan realism and phases', () => {
  it('flags 77 → 65 kg in 90 days as too aggressive for a sustainable pace', () => {
    const p = paceCheck(77, 65, 90);
    expect(p.level).toBe('aggressive');
    expect(p.pctPerWeek).toBeGreaterThan(1);
    expect(p.sustainableKg.high).toBeLessThan(12);
  });
  it('accepts a gentle goal', () => expect(paceCheck(77, 72, 90).level).toBe('ok'));
  it('flags 1,350 kcal as below the male floor for this profile', () => {
    const r = validateTargets({ calories: 1350, protein: 105 }, me);
    expect(r.level).not.toBe('ok');
    expect(r.messages.join(' ')).toMatch(/1500/);
  });
  it('builds milestones and finds the next one from weekly averages', () => {
    const ms = weightMilestones(77, 65);
    expect(ms[ms.length - 1].kg).toBe(65);
    expect(ms.length).toBeGreaterThanOrEqual(4);
    const n = nextMilestone(77, 65, wl('2026-11-02', [77, 76.8, 76.5, 76.2, 75.8, 75.5, 75.2, 74.9, 74.6, 74.3, 74.0, 73.7, 73.4, 73.1]));
    expect(n.reached.length).toBeGreaterThan(0);
    expect(n.next!.kg).toBeLessThan(77);
  });
  it('detects weight stability only across consecutive stable weeks', () => {
    expect(weightStability(wl('2026-11-02', Array(21).fill(65))).stable).toBe(true);
    expect(weightStability(wl('2026-11-02', Array.from({ length: 21 }, (_, i) => 70 - i * 0.2))).stable).toBe(false);
  });
  it('estimates maintenance from intake and trend (measured) or falls back to formula', () => {
    const none = estimateMaintenance(me, [], [], '2026-12-01');
    expect(none.source).toBe('formula');
    // eats 1800/day while weight drops 0.5 kg/week → maintenance ≈ 1800 + 550 = 2350
    const today = '2026-12-01';
    const foods: FoodLog[] = Array.from({ length: 14 }, (_, i) => ({ id: String(i), date: addDays(today, -i), meal: 'lunch', foodId: null, name: 'x', grams: 1, servingLabel: '', quantity: 1, macros: { calories: 1800, protein: 100, carbs: 0, fat: 0, fiber: 0 }, estimated: true, createdAt: '' }));
    const weights = Array.from({ length: 21 }, (_, i) => ({ id: String(i), date: addDays(today, i - 20), kg: 77 - (i / 7) * 0.5 }));
    const m = estimateMaintenance(me, foods, weights, today);
    expect(m.source).toBe('measured');
    expect(m.kcal).toBeGreaterThan(2200);
    expect(m.kcal).toBeLessThan(2500);
  });
  it('maintenance steps calories up gradually; muscle uses a small surplus and 1.6–2.2 g/kg protein', () => {
    const plan = { ...defaultPlan('2026-11-01'), maintenanceFromKcal: 1350 };
    const est = { kcal: 2200, source: 'formula' as const, note: '' };
    const cur = { calories: 1350, protein: 105, carbs: 130, fat: 42, fiber: 28, waterMl: 2500, custom: true };
    const w1 = proposeTargets('maintenance', me, est, plan, cur, 1).targets.calories;
    const w5 = proposeTargets('maintenance', me, est, plan, cur, 5).targets.calories;
    expect(w1).toBeGreaterThan(1350); expect(w1).toBeLessThan(w5); expect(w5).toBe(2200);
    expect(proposeTargets('maintenance', me, est, plan, cur, 3).targets.protein).toBeGreaterThanOrEqual(Math.round(1.6 * 77));
    const m = proposeTargets('muscle', me, est, { ...plan, surplusKcal: 200, proteinPerKg: 1.8 }, cur);
    expect(m.targets.calories).toBe(2400);
    expect(m.targets.protein).toBe(Math.round(1.8 * 77));
    expect(proposeTargets('muscle', me, est, { ...plan, surplusKcal: 900, proteinPerKg: 3 }, cur).targets.calories).toBe(2500);
    expect(proposeTargets('muscle', me, est, { ...plan, surplusKcal: 900, proteinPerKg: 3 }, cur).targets.protein).toBe(Math.round(2.2 * 77));
  });
  it('only suggests transitions from milestones, and records history', () => {
    const plan = defaultPlan('2026-11-01');
    expect(suggestTransition(plan, me, wl('2026-11-02', Array(14).fill(70)), '2026-11-20')).toBeNull();
    expect(suggestTransition(plan, me, wl('2026-11-02', Array(14).fill(65)), '2026-11-20')?.to).toBe('maintenance');
    expect(suggestTransition({ ...plan, autoSuggest: false }, me, wl('2026-11-02', Array(14).fill(65)), '2026-11-20')).toBeNull();
    const next = transition(plan, 'maintenance', '2026-12-01', 1350);
    expect(next.phase).toBe('maintenance');
    expect(next.maintenanceFromKcal).toBe(1350);
    expect(next.history).toHaveLength(2);
    expect(next.history[0].end).toBe('2026-12-01');
  });
});

import { rankRecipes } from '@/core/recommend';
import { RECIPES, recipeNutrition, recipeOilGrams } from '@/data/recipes';
import { FOODS } from '@/data/foods';
import { MY_EXCLUSIONS, isExcludedFood } from '@/core/exclusions';
import { dayMacros, generatePlan, bestServings } from '@/core/planner';

describe('recipes for my diet (no paneer, tofu, oats, sattu, protein powder, puffed rice)', () => {
  const profile = { diet: 'non_veg' as const, allergies: [] as string[], dislikes: MY_EXCLUSIONS, cooking: 'minimal' as const };
  it('never returns an excluded ingredient', () => {
    const ranked = rankRecipes(RECIPES, { profile });
    expect(ranked.length).toBeGreaterThan(15);
    for (const r of ranked) {
      const names = r.recipe.ingredients.map((i) => FOODS.find((f) => f.id === i.foodId)!.name).join(' ').toLowerCase() + r.recipe.name.toLowerCase();
      for (const e of ['paneer', 'tofu', 'oats', 'sattu', 'protein powder', 'puffed rice']) expect(names).not.toContain(e);
    }
  });
  it('offers at least three alternatives for every meal type', () => {
    for (const meal of ['breakfast', 'lunch', 'snack', 'dinner'] as const) expect(rankRecipes(RECIPES, { profile, meal }).length).toBeGreaterThanOrEqual(3);
  });
  it('hides excluded foods from search lists', () => {
    const hidden = FOODS.filter((f) => isExcludedFood(f, MY_EXCLUSIONS)).map((f) => f.id);
    expect(hidden).toEqual(expect.arrayContaining(['paneer', 'tofu', 'oats_dry', 'sattu', 'whey', 'murmura']));
    expect(hidden).not.toContain('egg_boiled');
  });
  it('reports cooking oil per recipe', () => {
    expect(recipeOilGrams(RECIPES.find((r) => r.id === 'egg_bhurji_roti')!)).toBe(5);
    expect(recipeOilGrams(RECIPES.find((r) => r.id === 'sprouts_chaat')!)).toBe(0);
  });
  it('plans a week for this profile near calorie and protein targets with larger breakfast/lunch and lighter dinner', () => {
    const target = { calories: 1350, protein: 105, carbs: 130, fat: 42, fiber: 28 };
    const plan = generatePlan({ ...profile, mealsPerDay: 4 }, target, '2026-11-23', 7);
    for (const items of Object.values(plan)) {
      const m = dayMacros(items);
      expect(m.calories).toBeGreaterThan(1350 * 0.8);
      expect(m.calories).toBeLessThan(1350 * 1.2);
      const by = (meal: string) => dayMacros(items.filter((i) => i.meal === meal)).calories;
      expect(by('dinner')).toBeLessThan(by('lunch') + 50);
    }
  });
  it('swaps keep a slot near its calorie budget by scaling servings', () => {
    const r = RECIPES.find((x) => x.id === 'chana_salad_bowl')!;
    const per = recipeNutrition(r).perServing.calories;
    const s = bestServings(r, 400);
    expect(Math.abs(per * s - 400)).toBeLessThan(per * 0.3);
  });
});

import { combineDays, dailyFromStats, deviceKcalByDate, mergeDeviceActivity, mergeWeights, stepsByDate } from '@/core/healthMerge';

describe('Apple Health merge logic', () => {
  const d = (y: number, m: number, day: number) => new Date(y, m - 1, day, 0, 0, 0);
  it('maps statistics buckets to local-date keys and drops empty days', () => {
    const out = dailyFromStats([{ startDate: d(2026, 11, 20), sumQuantity: { quantity: 5234 } }, { startDate: d(2026, 11, 21), sumQuantity: { quantity: 0 } }, { startDate: d(2026, 11, 22) }]);
    expect(out).toEqual([{ date: '2026-11-20', value: 5234 }]);
  });
  it('combines metrics per day with nulls where missing', () => {
    const days = combineDays([{ date: '2026-11-20', value: 5234.4 }], [{ date: '2026-11-20', value: 187.6 }], [], []);
    expect(days).toEqual([{ date: '2026-11-20', steps: 5234, kcal: 188, distanceKm: null, exerciseMin: null }]);
  });
  const manual = { id: 'm1', date: '2026-11-20', type: 'walking' as const, minutes: 30, steps: 4000, caloriesBurned: 117, caloriesEstimated: true, source: 'walkpad' as const };
  it('re-syncing replaces device rows (no duplicates) and never touches manual entries', () => {
    const days = [{ date: '2026-11-20', steps: 5000, kcal: 200, distanceKm: 3.1, exerciseMin: 40 }];
    const once = mergeDeviceActivity([manual], days);
    const twice = mergeDeviceActivity(once, [{ ...days[0], steps: 5200 }]);
    expect(twice.filter((a) => a.source === 'device')).toHaveLength(1);
    expect(twice.find((a) => a.source === 'device')!.steps).toBe(5200);
    expect(twice.find((a) => a.id === 'm1')).toEqual(manual);
    expect(twice.find((a) => a.source === 'device')!.caloriesEstimated).toBe(false);
  });
  it('prefers the device step total over manual steps (no double counting)', () => {
    const logs = mergeDeviceActivity([manual, { ...manual, id: 'm2', date: '2026-11-21', steps: 3000 }], [{ date: '2026-11-20', steps: 5000, kcal: 200, distanceKm: null, exerciseMin: null }]);
    const m = stepsByDate(logs);
    expect(m.get('2026-11-20')).toBe(5000); // device, not 9000
    expect(m.get('2026-11-21')).toBe(3000); // manual only
    expect(deviceKcalByDate(logs).get('2026-11-20')).toBe(200);
    expect(deviceKcalByDate(logs).has('2026-11-21')).toBe(false);
  });
  it('device weights only fill days without a manual weigh-in and reject implausible values', () => {
    let n = 0;
    const out = mergeWeights([{ id: 'a', date: '2026-11-20', kg: 77 }], [{ date: '2026-11-20', kg: 90 }, { date: '2026-11-21', kg: 76.6 }, { date: '2026-11-22', kg: 5 }], () => `n${n++}`);
    expect(out.map((w) => [w.date, w.kg])).toEqual([['2026-11-20', 77], ['2026-11-21', 76.6]]);
  });
});
