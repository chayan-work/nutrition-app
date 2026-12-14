import { addDays, daysBetween, weekStart } from './dates';
import type { StageId, WorkoutLog } from './types';
import { nextStage, stageDays, STAGE_BY_ID } from '@/data/workoutPlan';

/** 1-based week within the current stage. */
export const stageWeek = (stageStart: string | null, today: string) => (stageStart ? Math.floor(Math.max(0, daysBetween(stageStart, today)) / 7) + 1 : 1);

/**
 * Every 4th week of a stage is a deload week (one set fewer) so the body can adapt. This matters most when you are
 * rebuilding strength with low reserves or a fragile immune system: recovery is part of getting stronger.
 */
export const isDeloadWeek = (week: number) => week >= 4 && week % 4 === 0;

export interface Readiness { ready: boolean; next: StageId | null; reasons: string[]; sessionsDone: number; sessionsPlanned: number }

/**
 * Suggests (never forces) moving to the next stage: the recommended minimum weeks have passed, at least 70% of planned
 * strength sessions were completed over the last two weeks, and no recent exercise was rated "shaky".
 */
export function stageReadiness(stage: StageId, stageStart: string | null, logs: WorkoutLog[], today: string): Readiness {
  const next = nextStage(stage);
  const reasons: string[] = [];
  const wk = stageWeek(stageStart, today);
  const planned = stageDays(stage).filter((d) => d.kind === 'strength').length;
  if (!next) return { ready: false, next: null, reasons: ['You are on the final stage. Keep progressing with solid form.'], sessionsDone: 0, sessionsPlanned: planned * 2 };

  const from = addDays(weekStart(today), -7); // last full week + this week
  const recent = logs.filter((l) => l.status === 'completed' && l.kind === 'strength' && l.date >= from && (!stageStart || l.date >= stageStart));
  const need = Math.ceil(planned * 2 * 0.7);
  const min = STAGE_BY_ID[stage].minWeeks;
  if (wk < min) reasons.push(`Spend at least ${min} weeks here (you are in week ${wk}).`);
  if (recent.length < need) reasons.push(`Complete about ${need} strength sessions over two weeks first (${recent.length} so far).`);
  const lastForms = recent.flatMap((l) => l.steps.filter((s) => s.phase === 'main' && !s.skipped).map((s) => s.form)).filter(Boolean);
  if (lastForms.includes('poor')) reasons.push('Some recent exercises felt shaky. Get these solid before adding more.');
  return { ready: reasons.length === 0, next: next.id, reasons, sessionsDone: recent.length, sessionsPlanned: planned * 2 };
}
