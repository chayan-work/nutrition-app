import { EXERCISE_BY_ID } from '@/data/exercises';
import { walkingKcal } from './walking';
import type { ActiveSession, ExercisePref, PersonalRecord, PlanDay, PlanStep, SessionStep, WorkoutLog } from './types';

/** Gentle mode caps strength exercises at this many sets, in every stage. */
export const GENTLE_MAX_SETS = 2;

export interface EffectiveStep {
  exerciseId: string; sets: number; reps?: number; seconds?: number; restSec: number; weightKg: number;
}

/** Planned step merged with the user's overrides. Gentle mode caps sets at 2; a deload week removes one set (never below 1). */
export function effectiveStep(step: PlanStep, prefs: Record<string, ExercisePref>, opts: { gentle: boolean; deload: boolean; phase: 'warmup' | 'main' | 'cooldown' }): EffectiveStep {
  const ex = EXERCISE_BY_ID[step.exerciseId];
  const p = prefs[step.exerciseId] ?? {};
  let sets = p.sets ?? step.sets;
  if (opts.phase === 'main' && p.sets == null && (ex.category === 'strength' || ex.category === 'core')) {
    if (opts.gentle && ex.category === 'strength') sets = Math.min(sets, GENTLE_MAX_SETS);
    if (opts.deload) sets = Math.max(1, sets - 1);
  }
  const weightKg = p.weightKg ?? step.weightKg ?? (ex.weightOptions.includes(0) ? 0 : ex.weightOptions[0]);
  return {
    exerciseId: step.exerciseId, sets: Math.max(1, sets),
    reps: ex.mode === 'reps' ? (p.reps ?? step.reps) : undefined,
    seconds: ex.mode === 'timed' ? (p.seconds ?? step.seconds) : undefined,
    restSec: p.restSec ?? step.restSec, weightKg,
  };
}

let n = 0;
const sid = () => `s${Date.now().toString(36)}${n++}`;

export function buildSteps(day: PlanDay, prefs: Record<string, ExercisePref>, opts: { gentle: boolean; deload: boolean }): SessionStep[] {
  const phases: ['warmup' | 'main' | 'cooldown', PlanStep[]][] = [['warmup', day.warmup], ['main', day.main], ['cooldown', day.cooldown]];
  return phases.flatMap(([phase, steps]) => steps.map((s): SessionStep => {
    const e = effectiveStep(s, prefs, { ...opts, phase });
    const ex = EXERCISE_BY_ID[s.exerciseId];
    const target = ex.mode === 'reps' ? (e.reps ?? 10) : (e.seconds ?? 30);
    return {
      id: sid(), exerciseId: s.exerciseId, phase, mode: ex.mode, restSec: e.restSec,
      sets: Array.from({ length: e.sets }, () => ({ target, done: false, reps: null, weightKg: e.weightKg })),
    };
  }));
}

export function sessionStats(steps: SessionStep[]) {
  const live = steps.filter((s) => !s.skipped);
  const total = live.reduce((a, s) => a + s.sets.length, 0);
  const done = live.reduce((a, s) => a + s.sets.filter((x) => x.done).length, 0);
  return { totalSets: total, doneSets: done, pct: total ? done / total : 0, exercisesDone: live.filter((s) => s.sets.length > 0 && s.sets.every((x) => x.done)).length, exercisesTotal: live.length };
}

export const elapsedMs = (s: Pick<ActiveSession, 'startedAt' | 'pausedAt' | 'pausedTotalMs'>, now: number) =>
  Math.max(0, (s.pausedAt ?? now) - s.startedAt - s.pausedTotalMs);

// ---------------------------------------------------------------- calories (estimates only)

/** MET values from the Compendium of Physical Activities (approximate): light resistance training 3.5, stretching 2.3. */
export function estimateSessionKcal(steps: SessionStep[], kind: PlanDay['kind'], durationSec: number, weightKg: number, walkSpeedKmh: number): number {
  let walkSec = 0;
  for (const s of steps) {
    if (s.skipped || (s.exerciseId !== 'walkpad_walk' && s.exerciseId !== 'easy_walk')) continue;
    for (const set of s.sets) if (set.done) walkSec += set.reps ?? set.target;
  }
  const rest = Math.max(0, durationSec - walkSec);
  const met = kind === 'strength' ? 3.5 : 2.3;
  const walk = walkingKcal(walkSpeedKmh, walkSec / 60, weightKg);
  return Math.round(walk + (met * weightKg * rest) / 3600);
}

// ---------------------------------------------------------------- personal records

export function computePRs(steps: SessionStep[], history: WorkoutLog[]): PersonalRecord[] {
  const prs: PersonalRecord[] = [];
  for (const s of steps) {
    if (s.skipped || s.phase !== 'main' || s.exerciseId === 'walkpad_walk' || s.exerciseId === 'easy_walk') continue;
    const done = s.sets.filter((x) => x.done);
    if (!done.length) continue;
    const prev = history.flatMap((h) => h.steps).filter((x) => x.exerciseId === s.exerciseId).flatMap((x) => x.sets.filter((y) => y.done));
    if (!prev.length) continue; // first time: baseline, nothing to beat
    if (s.mode === 'timed') {
      const best = Math.max(...done.map((d) => d.reps ?? d.target));
      if (best > Math.max(...prev.map((d) => d.reps ?? d.target))) prs.push({ exerciseId: s.exerciseId, kind: 'time', value: best });
      continue;
    }
    const maxW = Math.max(...done.map((d) => d.weightKg));
    const prevMaxW = Math.max(...prev.map((d) => d.weightKg));
    if (maxW > prevMaxW) { prs.push({ exerciseId: s.exerciseId, kind: 'weight', value: maxW }); continue; }
    const repsNow = Math.max(...done.filter((d) => d.weightKg === maxW).map((d) => d.reps ?? d.target));
    const repsBefore = prev.filter((d) => d.weightKg >= maxW).map((d) => d.reps ?? d.target);
    if (repsBefore.length && repsNow > Math.max(...repsBefore)) prs.push({ exerciseId: s.exerciseId, kind: 'reps', value: repsNow });
  }
  return prs;
}

export const volumeLoad = (steps: SessionStep[]) =>
  steps.filter((s) => s.phase === 'main' && s.mode === 'reps' && !s.skipped).reduce((a, s) => a + s.sets.filter((x) => x.done).reduce((b, x) => b + (x.reps ?? x.target) * x.weightKg, 0), 0);

// ---------------------------------------------------------------- progression (suggest, never force)

export interface ProgressionAdvice { action: 'increase_reps' | 'increase_weight' | 'hold' | 'reduce'; text: string; next?: { reps?: number; seconds?: number; weightKg?: number } }

/**
 * Looks at the last two completed sessions of an exercise. Only suggests progression when both were fully completed with
 * form rated "good". Any "poor" rating suggests holding or reducing. No data → no advice (the user decides).
 */
export function suggestProgression(exerciseId: string, history: WorkoutLog[], current: { reps?: number; seconds?: number; weightKg: number }): ProgressionAdvice | null {
  const ex = EXERCISE_BY_ID[exerciseId];
  if (!ex || ex.category === 'cardio' || ex.category === 'warmup' || ex.category === 'mobility') return null;
  const recent = [...history].sort((a, b) => b.startedAt - a.startedAt).map((h) => h.steps.find((s) => s.exerciseId === exerciseId && s.phase === 'main' && !s.skipped)).filter(Boolean) as SessionStep[];
  if (recent.length === 0) return null;
  const last = recent[0];
  if (last.form === 'poor') return { action: 'reduce', text: 'Form felt poor last time. Stay at this load (or drop a level) until it feels controlled. Quality first.' };
  const clean = (s: SessionStep) => s.sets.every((x) => x.done && (x.reps ?? x.target) >= x.target) && s.form === 'good';
  if (recent.length < 2) return last.form == null ? { action: 'hold', text: 'Rate your form after this exercise to unlock progression suggestions.' } : null;
  if (!clean(recent[0]) || !clean(recent[1])) return { action: 'hold', text: 'Repeat this load until two sessions in a row are complete with good form.' };
  if (ex.mode === 'timed') {
    const secs = current.seconds ?? 20;
    return secs < 60 ? { action: 'increase_reps', text: `Two clean sessions. Try ${secs + 5} seconds.`, next: { seconds: secs + 5 } } : { action: 'hold', text: 'Great hold times. Try a harder variation (e.g. a straight-arm plank) when ready.' };
  }
  const reps = current.reps ?? 10;
  if (reps < 15) return { action: 'increase_reps', text: `Two clean sessions. Add reps: try ${Math.min(15, reps + 2)} per set before adding weight.`, next: { reps: Math.min(15, reps + 2) } };
  const higher = ex.weightOptions.filter((w) => w > current.weightKg).sort((a, b) => a - b)[0];
  return higher != null
    ? { action: 'increase_weight', text: `You hit ${reps} clean reps twice. Try ${higher} kg and drop back to 10 reps.`, next: { weightKg: higher, reps: 10 } }
    : { action: 'hold', text: 'You are at the heaviest dumbbell you own. Slow the lowering phase (3 s) or add a pause to make it harder.' };
}

/** Rough session length in minutes: ~4 s per controlled rep + rest between sets, timed steps at face value, ~15 s to set up each exercise; per-side work counts twice. */
export function estimateDurationMin(steps: SessionStep[]): number {
  let sec = 0;
  for (const s of steps) {
    if (s.skipped) continue;
    const sides = EXERCISE_BY_ID[s.exerciseId]?.perSide ? 2 : 1; // per-side work is done twice
    sec += s.mode === 'reps' ? 15 : 5;
    for (let i = 0; i < s.sets.length; i++) {
      const work = s.mode === 'reps' ? s.sets[i].target * 4 : s.sets[i].target;
      sec += work * sides + (i < s.sets.length - 1 ? s.restSec : 0);
    }
  }
  return Math.max(1, Math.round(sec / 60));
}
