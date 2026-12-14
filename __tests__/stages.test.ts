import { isDeloadWeek, stageReadiness, stageWeek } from '@/core/stages';
import { buildSteps, estimateDurationMin } from '@/core/workout';
import type { SessionStep, WorkoutLog } from '@/core/types';
import { EXERCISE_BY_ID, OWNED_EQUIPMENT } from '@/data/exercises';
import { GENTLE_DAY, nextStage, planForDow, STAGES, STAGE_BY_ID, WEEK_PLAN } from '@/data/workoutPlan';

const strengthSteps = (d: (typeof STAGES)[number]['days'][number]) => d.main.filter((m) => EXERCISE_BY_ID[m.exerciseId].category === 'strength' || EXERCISE_BY_ID[m.exerciseId].category === 'core');

describe('staged programme', () => {
  it('has four stages in order, ending in the exact weekly schedule that was requested', () => {
    expect(STAGES.map((s) => s.id)).toEqual(['foundation', 'base', 'build', 'strength']);
    expect(WEEK_PLAN).toBe(STAGE_BY_ID.strength.days);
    expect(WEEK_PLAN.map((d) => d.title)).toEqual(['Lower body', 'Upper body', 'Walking + mobility', 'Back + shoulders', 'Full body', 'Active recovery', 'Rest day']);
  });
  it('every stage covers all seven days with a warm-up and cool-down on training days', () => {
    for (const st of STAGES) {
      expect(st.days.map((d) => d.dow).sort()).toEqual([1, 2, 3, 4, 5, 6, 7]);
      for (const d of st.days.filter((x) => x.kind !== 'rest')) { expect(d.warmup.length).toBeGreaterThan(0); expect(d.cooldown.length).toBeGreaterThan(0); }
      expect(st.days.some((d) => d.kind === 'rest')).toBe(true);
    }
  });
  it('only references real exercises and owned equipment', () => {
    for (const st of STAGES) for (const d of st.days) for (const m of [...d.warmup, ...d.main, ...d.cooldown, ...GENTLE_DAY.main]) {
      const ex = EXERCISE_BY_ID[m.exerciseId];
      expect(ex).toBeDefined();
      for (const q of ex.equipment) expect(OWNED_EQUIPMENT).toContain(q);
      if (m.weightKg != null) expect([0, 3, 5]).toContain(m.weightKg);
    }
  });
  it('Foundation is gentle: 3 strength days, 2 sets each, shorter walks, more rest between sets', () => {
    const f = STAGE_BY_ID.foundation;
    expect(f.days.filter((d) => d.kind === 'strength')).toHaveLength(3);
    for (const d of f.days.filter((x) => x.kind === 'strength')) for (const m of strengthSteps(d)) { expect(m.sets).toBe(2); expect(m.restSec).toBeGreaterThanOrEqual(45); }
    const walk = (st: typeof f) => st.days.find((d) => d.kind === 'walk')!.main[0].seconds!;
    expect(walk(f)).toBeLessThan(walk(STAGE_BY_ID.strength));
  });
  it('volume and strength days build up stage by stage', () => {
    const volume = (id: 'foundation' | 'base' | 'build' | 'strength') => STAGE_BY_ID[id].days.filter((d) => d.kind === 'strength').flatMap((d) => d.main).reduce((a, m) => a + m.sets, 0);
    expect(volume('base')).toBeGreaterThan(volume('foundation'));
    expect(volume('build')).toBeGreaterThan(volume('base'));
    expect(STAGE_BY_ID.build.days.filter((d) => d.kind === 'strength').length).toBe(4);
  });
  it('easier push-up and squat variations come first, full push-up only in the final stage', () => {
    const uses = (id: string, ex: string) => STAGE_BY_ID[id as 'foundation'].days.some((d) => d.main.some((m) => m.exerciseId === ex));
    expect(uses('foundation', 'pushup')).toBe(false);
    expect(uses('base', 'pushup')).toBe(false);
    expect(uses('build', 'pushup')).toBe(false);
    expect(uses('strength', 'pushup')).toBe(true);
    expect(uses('foundation', 'sit_to_stand')).toBe(true);
  });
  it('planForDow resolves per stage and the gentle day is a short easy walk', () => {
    expect(planForDow(1, 'foundation').title).toMatch(/Foundation A/);
    expect(planForDow(1).title).toBe('Lower body');
    expect(GENTLE_DAY.main[0].seconds).toBe(600);
    expect(GENTLE_DAY.kind).toBe('recovery');
  });
  it('can be started as a session (builds steps) in every stage', () => {
    for (const st of STAGES) for (const d of st.days.filter((x) => x.kind !== 'rest')) expect(buildSteps(d, {}, { gentle: false, deload: false }).length).toBeGreaterThan(0);
  });
  it('nextStage walks the ladder and ends', () => {
    expect(nextStage('foundation')?.id).toBe('base');
    expect(nextStage('strength')).toBeNull();
  });
});

describe('45-minute sessions with a walking warm-up', () => {
  const strengthDays = STAGES.flatMap((st) => st.days.filter((d) => d.kind === 'strength').map((d) => ({ stage: st.id, d })));
  it('every strength session is about 45 minutes (40–50)', () => {
    for (const { stage, d } of strengthDays) {
      const m = estimateDurationMin(buildSteps(d, {}, { gentle: false, deload: false }));
      expect([stage, d.title, m >= 40 && m <= 50]).toEqual([stage, d.title, true]);
    }
  });
  it('every strength session starts with a walkpad walk as part of the warm-up (8–12 min)', () => {
    for (const { d } of strengthDays) {
      expect(d.warmup[0].exerciseId).toBe('walkpad_walk');
      expect(d.warmup[0].seconds).toBeGreaterThanOrEqual(8 * 60);
      expect(d.warmup[0].seconds).toBeLessThanOrEqual(12 * 60);
      expect(d.main.some((m) => m.exerciseId === 'walkpad_walk')).toBe(false);
    }
  });
  it('a deload week shortens the session and gentle mode shortens it further', () => {
    const d = STAGE_BY_ID.base.days[0];
    const full = estimateDurationMin(buildSteps(d, {}, { gentle: false, deload: false }));
    expect(estimateDurationMin(buildSteps(d, {}, { gentle: false, deload: true }))).toBeLessThan(full);
    expect(estimateDurationMin(buildSteps(d, {}, { gentle: true, deload: false }))).toBeLessThan(full);
  });
  it('per-side work counts twice in the estimate', () => {
    const one = (perSide: boolean) => estimateDurationMin([{ id: 'x', exerciseId: perSide ? 'db_lunge' : 'bw_squat', phase: 'main', mode: 'reps', restSec: 0, sets: [{ target: 30, done: false, reps: null, weightKg: 0 }] }]);
    expect(one(true)).toBeGreaterThan(one(false));
  });
});

describe('stage timing, deload and readiness', () => {
  it('counts weeks within a stage and defaults to week 1', () => {
    expect(stageWeek('2026-11-02', '2026-11-02')).toBe(1);
    expect(stageWeek('2026-11-02', '2026-11-09')).toBe(2);
    expect(stageWeek(null, '2026-11-09')).toBe(1);
  });
  it('deloads every fourth week', () => {
    expect([1, 2, 3, 4, 5, 8, 12].map(isDeloadWeek)).toEqual([false, false, false, true, false, true, true]);
  });
  const step = (form?: SessionStep['form']): SessionStep => ({ id: 'x', exerciseId: 'goblet_squat', phase: 'main', mode: 'reps', restSec: 60, form, sets: [{ target: 8, done: true, reps: 8, weightKg: 3 }] });
  const log = (date: string, form?: SessionStep['form']): WorkoutLog => ({ id: date, date, title: 't', dow: 1, kind: 'strength', startedAt: Date.parse(date), durationSec: 1500, status: 'completed', steps: [step(form)], kcalEstimate: 90, prs: [] });
  it('is not ready too early, even with perfect attendance', () => {
    const logs = ['2026-11-09', '2026-11-11', '2026-11-13', '2026-11-16', '2026-11-18', '2026-11-20'].map((d) => log(d, 'good'));
    const r = stageReadiness('foundation', '2026-11-09', logs, '2026-11-20'); // week 2 of 3
    expect(r.ready).toBe(false);
    expect(r.reasons.join(' ')).toMatch(/at least 3 weeks/);
  });
  it('is ready after the minimum weeks with ≥70% of sessions and no shaky form', () => {
    const logs = ['2026-11-16', '2026-11-18', '2026-11-20', '2026-11-23', '2026-11-25', '2026-11-27'].map((d) => log(d, 'good'));
    const r = stageReadiness('foundation', '2026-11-02', logs, '2026-11-27'); // week 4
    expect(r.ready).toBe(true);
    expect(r.next).toBe('base');
  });
  it('is not ready with poor attendance or shaky form, and never suggests anything after the last stage', () => {
    expect(stageReadiness('foundation', '2026-11-02', [log('2026-11-25', 'good')], '2026-11-27').ready).toBe(false);
    const shaky = ['2026-11-16', '2026-11-18', '2026-11-20', '2026-11-23', '2026-11-25'].map((d, i) => log(d, i === 3 ? 'poor' : 'good'));
    const r = stageReadiness('foundation', '2026-11-02', shaky, '2026-11-27');
    expect(r.ready).toBe(false);
    expect(r.reasons.join(' ')).toMatch(/shaky/);
    expect(stageReadiness('strength', '2026-01-05', [], '2026-11-27').ready).toBe(false);
  });
});
