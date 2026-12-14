import { addDays, daysBetween } from './dates';
import { weeklyAverages } from './forecast';
import { KCAL_PER_KG_FAT, macroSplit, tdee } from './nutrition';
import type { FoodLog, Phase, PlanState, Profile, Targets, WeightLog } from './types';
import { round } from './units';

export const PHASE_META: Record<Phase, { label: string; emoji: string; blurb: string }> = {
  fat_loss: { label: 'Fat loss', emoji: '🔥', blurb: 'Lose fat and build strength together: a moderate deficit, high protein and progressive strength training.' },
  maintenance: { label: 'Maintenance', emoji: '⚖️', blurb: 'Bring calories up gradually to maintenance and hold your weight steady.' },
  muscle: { label: 'Lean muscle', emoji: '💪', blurb: 'Small surplus, high protein and progressive overload.' },
};

export function defaultPlan(today: string, startKg = 0): PlanState {
  return {
    phase: 'fat_loss', programStart: today, phaseStart: today, durationDays: 90, surplusKcal: 200, proteinPerKg: 1.8,
    maintenanceWeeks: 5, autoSuggest: true, maintenanceFromKcal: null, startKg, history: [{ phase: 'fat_loss', start: today }],
  };
}

export const programDay = (plan: PlanState, today: string) => Math.max(1, daysBetween(plan.programStart, today) + 1);
/** 1-based week of the whole programme (drives walking & beginner progression). */
export const programWeek = (plan: PlanState, today: string) => Math.floor((programDay(plan, today) - 1) / 7) + 1;
export const phaseWeek = (plan: PlanState, today: string) => Math.floor(Math.max(0, daysBetween(plan.phaseStart, today)) / 7) + 1;

// ---------------------------------------------------------------- pace check

export interface PaceCheck {
  kgPerWeek: number;
  pctPerWeek: number;
  level: 'ok' | 'ambitious' | 'aggressive';
  sustainableKg: { low: number; high: number };
  message: string;
}

/** Is losing `startKg → targetKg` in `days` a sustainable pace? (0.5–1 % of bodyweight per week is the usual guidance.) */
export function paceCheck(startKg: number, targetKg: number, days: number): PaceCheck {
  const kgPerWeek = Math.max(0, startKg - targetKg) / (days / 7);
  const pct = (kgPerWeek / startKg) * 100;
  const low = round((startKg * 0.005 * days) / 7, 1);
  const high = round((startKg * 0.01 * days) / 7, 1);
  const level = pct <= 0.75 ? 'ok' : pct <= 1 ? 'ambitious' : 'aggressive';
  const message =
    level === 'ok' ? 'This pace is within the usual sustainable range.'
    : level === 'ambitious' ? 'This is at the top of the sustainable range. It only works if you stay consistent.'
    : `This needs ${round(kgPerWeek, 2)} kg/week (${round(pct, 1)}% of bodyweight), above the ~1%/week guideline. A sustainable pace is about ${low}–${high} kg in ${days} days, so treat day ${days} as a checkpoint, not a deadline.`;
  return { kgPerWeek, pctPerWeek: pct, level, sustainableKg: { low, high }, message };
}

// ---------------------------------------------------------------- milestones

export interface Milestone { kg: number; label: string }

export function weightMilestones(startKg: number, targetKg: number): Milestone[] {
  const total = startKg - targetKg;
  if (total <= 0) return [];
  const out: Milestone[] = [];
  for (const f of [0.2, 0.4, 0.6, 0.8, 1]) {
    const kg = f === 1 ? targetKg : Math.round((startKg - total * f) * 2) / 2;
    if (!out.some((m) => m.kg === kg)) out.push({ kg, label: f === 1 ? 'Target weight' : `${round(startKg - kg, 1)} kg lost` });
  }
  return out;
}

/** Current reference weight for milestones: latest weekly average, never a single day. */
export function referenceWeight(logs: WeightLog[]): number | null {
  const w = weeklyAverages(logs);
  return w.length ? w[w.length - 1].avgKg : logs.length ? logs[logs.length - 1].kg : null;
}

export function nextMilestone(startKg: number, targetKg: number, logs: WeightLog[]) {
  const ms = weightMilestones(startKg, targetKg);
  const ref = referenceWeight(logs);
  if (ref == null) return { next: ms[0] ?? null, remainingKg: ms[0] ? startKg - ms[0].kg : null, reached: [] as Milestone[], all: ms };
  const reached = ms.filter((m) => ref <= m.kg + 0.05);
  const next = ms.find((m) => ref > m.kg + 0.05) ?? null;
  return { next, remainingKg: next ? round(ref - next.kg, 1) : 0, reached, all: ms };
}

// ---------------------------------------------------------------- stability

export function weightStability(logs: WeightLog[], weeks = 3, tolKg = 0.8) {
  const w = weeklyAverages(logs).slice(-weeks);
  if (w.length < weeks) return { stable: false, weeks: w.length, rangeKg: null as number | null };
  const kgs = w.map((x) => x.avgKg);
  const range = Math.max(...kgs) - Math.min(...kgs);
  return { stable: range <= tolKg, weeks: w.length, rangeKg: round(range, 2) };
}

// ---------------------------------------------------------------- maintenance estimate

export interface MaintenanceEstimate { kcal: number; source: 'measured' | 'formula'; note: string }

/**
 * Energy balance estimate: maintenance ≈ average logged intake − (weekly weight change × 7700 / 7).
 * Needs ≥ 7 logged days and ≥ 2 weeks of weigh-ins in the last 3 weeks; otherwise falls back to the Mifflin formula.
 * Under-logging biases this low, so the result is clamped to ±25 % of the formula estimate.
 */
export function estimateMaintenance(profile: Profile, foodLogs: FoodLog[], weightLogs: WeightLog[], today: string): MaintenanceEstimate {
  const formula = Math.round(tdee(profile) / 10) * 10;
  const from = addDays(today, -20);
  const byDay = new Map<string, number>();
  for (const l of foodLogs) if (l.date >= from && l.date <= today) byDay.set(l.date, (byDay.get(l.date) ?? 0) + l.macros.calories);
  const days = [...byDay.values()].filter((k) => k > 600); // ignore obviously partial days
  const weeks = weeklyAverages(weightLogs.filter((w) => w.date >= from));
  if (days.length < 7 || weeks.length < 2) {
    return { kcal: formula, source: 'formula', note: 'Not enough logged days and weigh-ins yet, so this is a formula estimate (Mifflin-St Jeor × activity). It will improve as you log.' };
  }
  const x0 = daysBetween(weeks[0].weekStart, weeks[weeks.length - 1].weekStart) || 7;
  const slopeKgPerDay = (weeks[weeks.length - 1].avgKg - weeks[0].avgKg) / x0;
  const intake = days.reduce((a, b) => a + b, 0) / days.length;
  const measured = intake - slopeKgPerDay * KCAL_PER_KG_FAT;
  const kcal = Math.round(Math.min(formula * 1.25, Math.max(formula * 0.75, measured)) / 10) * 10;
  return { kcal, source: 'measured', note: `Based on your average logged intake (${Math.round(intake)} kcal over ${days.length} days) and weekly-average weight trend. Accuracy depends on how completely you log.` };
}

// ---------------------------------------------------------------- phase targets

export interface PhaseProposal { targets: Targets; note: string; warnings: string[] }

/** Proposed targets when entering a phase. The user always reviews/edits before applying. */
export function proposeTargets(phase: Phase, profile: Profile, est: MaintenanceEstimate, plan: PlanState, current: Targets, weekInPhase = 1): PhaseProposal {
  const warnings: string[] = [];
  const water = current.waterMl;
  if (phase === 'fat_loss') {
    return { targets: { ...current }, note: 'Keep your current deficit targets. Adjust them in Nutrition goals if progress is too fast or too slow.', warnings };
  }
  if (phase === 'maintenance') {
    const from = plan.maintenanceFromKcal ?? current.calories;
    const frac = Math.min(1, weekInPhase / Math.max(plan.maintenanceWeeks, 1));
    const calories = Math.round((from + (est.kcal - from) * frac) / 10) * 10;
    const m = macroSplit(calories, { goal: 'maintain', weightKg: profile.weightKg, targetWeightKg: profile.weightKg });
    const protein = Math.round(Math.max(m.protein, 1.6 * profile.weightKg));
    const fat = Math.round((calories * 0.28) / 9);
    const carbs = Math.max(0, Math.round((calories - protein * 4 - fat * 9) / 4));
    return {
      targets: { calories, protein, carbs, fat, fiber: m.fiber, waterMl: water, custom: true },
      note: `Week ${Math.min(weekInPhase, plan.maintenanceWeeks)} of ${plan.maintenanceWeeks}: calories step up gradually from ${from} toward your estimated maintenance of ${est.kcal} kcal. Protein stays high (≥1.6 g/kg).`,
      warnings,
    };
  }
  const surplus = Math.min(300, Math.max(100, plan.surplusKcal));
  if (plan.surplusKcal !== surplus) warnings.push('Surplus was limited to 100–300 kcal to avoid unnecessary fat gain.');
  const calories = Math.round((est.kcal + surplus) / 10) * 10;
  const perKg = Math.min(2.2, Math.max(1.6, plan.proteinPerKg));
  const protein = Math.round(perKg * profile.weightKg);
  const fat = Math.round((calories * 0.27) / 9);
  const carbs = Math.max(0, Math.round((calories - protein * 4 - fat * 9) / 4));
  return {
    targets: { calories, protein, carbs, fat, fiber: Math.round(Math.min(38, Math.max(25, (14 * calories) / 1000))), waterMl: water, custom: true },
    note: `Estimated maintenance ${est.kcal} kcal + ${surplus} kcal surplus. Protein ${round(perKg, 1)} g/kg. If your weekly average rises faster than ~0.25 kg/week, trim 100 kcal.`,
    warnings,
  };
}

export interface PhaseSuggestion { to: Phase; reason: string }

/** Milestone-based hints. Never auto-switches: only suggests. */
export function suggestTransition(plan: PlanState, profile: Profile, logs: WeightLog[], today: string): PhaseSuggestion | null {
  if (!plan.autoSuggest) return null;
  const ref = referenceWeight(logs);
  if (plan.phase === 'fat_loss' && ref != null && ref <= profile.targetWeightKg + 0.3) {
    return { to: 'maintenance', reason: `Your weekly average (${round(ref, 1)} kg) has reached your target.` };
  }
  if (plan.phase === 'maintenance') {
    const weeks = phaseWeek(plan, today) - 1;
    const st = weightStability(logs);
    if (weeks >= plan.maintenanceWeeks && st.stable) return { to: 'muscle', reason: `${weeks} weeks at maintenance with stable weight (±${st.rangeKg} kg).` };
  }
  return null;
}

export function transition(plan: PlanState, to: Phase, today: string, currentCalories: number): PlanState {
  const history = plan.history.map((h, i, a) => (i === a.length - 1 && !h.end ? { ...h, end: today } : h));
  return {
    ...plan, phase: to, phaseStart: today, history: [...history, { phase: to, start: today }],
    maintenanceFromKcal: to === 'maintenance' ? currentCalories : plan.maintenanceFromKcal,
  };
}

export const startWeight = (plan: PlanState, logs: WeightLog[], profile: Profile) => plan.startKg || logs[0]?.kg || profile.weightKg;
