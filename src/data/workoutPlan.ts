import type { PlanDay, PlanStep, StageId } from '@/core/types';

const timed = (exerciseId: string, seconds: number, sets = 1, restSec = 0): PlanStep => ({ exerciseId, sets, seconds, restSec });
const reps = (exerciseId: string, sets: number, r: number, restSec: number, weightKg?: number): PlanStep => ({ exerciseId, sets, reps: r, restSec, weightKg });

/**
 * Every strength session is built to run about 45 minutes: a walkpad walk (part of the warm-up) plus dynamic mobility,
 * the main block, and a short stretching cool-down.
 */
const warm = (walkMin: number, lower = false): PlanStep[] => [
  timed('walkpad_walk', walkMin * 60), timed('arm_circles', 30), timed('hip_circles', 30), ...(lower ? [reps('cat_cow', 1, 8, 0)] : []),
];
const COOL_LOWER: PlanStep[] = [timed('quad_stretch', 30), timed('hamstring_stretch', 30), timed('calf_stretch', 30), timed('childs_pose', 45)];
const COOL_UPPER: PlanStep[] = [timed('chest_stretch', 30), timed('shoulder_rolls', 30), timed('thoracic_rotation', 30), timed('childs_pose', 45)];
/** Foundation sessions add a little more mobility and stretching, since the strength volume is deliberately low. */
const warmF = (lower = false): PlanStep[] => [...warm(10, lower), timed('shoulder_rolls', 30), reps('thoracic_rotation', 1, 8, 0)];
const COOL_LOWER_F: PlanStep[] = [...COOL_LOWER, timed('hip_flexor_stretch', 30)];
const COOL_UPPER_F: PlanStep[] = [...COOL_UPPER, timed('hamstring_stretch', 30)];
const COOL_EASY: PlanStep[] = [timed('hamstring_stretch', 30), timed('calf_stretch', 30), timed('childs_pose', 45)];

const rest = (dow: number): PlanDay => ({
  dow, title: 'Rest day', kind: 'rest',
  summary: 'Rest is when your body repairs and gets stronger. Sleep well, eat enough protein and stay hydrated. A light walk is fine if you feel like it.',
  warmup: [], main: [], cooldown: [],
});
const walk = (dow: number, minutes: number, title = 'Walking + mobility'): PlanDay => ({
  dow, title, kind: 'walk', summary: `Easy walkpad session (${minutes} min) and gentle mobility. You should be able to talk in full sentences.`,
  warmup: [timed('shoulder_rolls', 30), timed('hip_circles', 30)],
  main: [timed('walkpad_walk', minutes * 60, 1, 0), reps('thoracic_rotation', 1, 8, 0), timed('hip_flexor_stretch', 30, 1, 0)],
  cooldown: COOL_EASY,
});
const recovery = (dow: number, minutes: number): PlanDay => ({
  dow, title: 'Active recovery', kind: 'recovery', summary: 'Easy walk and light stretching. Optionally something enjoyable: cycling, a sport, a hike. Keep it gentle.',
  warmup: [timed('shoulder_rolls', 30)], main: [timed('easy_walk', minutes * 60, 1, 0)], cooldown: [timed('hip_flexor_stretch', 30), timed('hamstring_stretch', 30), timed('childs_pose', 45)],
});

// ─────────────────────────────────────────── STAGE 1: FOUNDATION (weeks 1–3)
// 3 full-body sessions of ~45 min: 8-minute easy walk warm-up, 2 easy sets of 7 exercises with long rests, slow controlled reps.
const FOUNDATION_A: PlanDay = {
  dow: 1, title: 'Foundation A · full body', kind: 'strength', summary: '45 min: easy walk warm-up, then 2 easy sets of each exercise. Slow, controlled reps; leave 2–3 reps in reserve.',
  warmup: warmF(true),
  main: [reps('sit_to_stand', 2, 10, 105), reps('incline_pushup', 2, 6, 105), reps('single_arm_row', 2, 8, 105, 3), reps('glute_bridge', 2, 12, 90, 0), reps('bird_dog', 2, 6, 75), reps('calf_raise', 2, 12, 75, 0), timed('plank', 15, 2, 60), reps('bicep_curl', 2, 8, 90, 3)],
  cooldown: COOL_LOWER_F,
};
const FOUNDATION_B: PlanDay = {
  dow: 3, title: 'Foundation B · full body', kind: 'strength', summary: '45 min: light dumbbells, 2 sets each. Stop every set with 2–3 reps still in reserve.',
  warmup: warmF(),
  main: [reps('goblet_squat', 2, 8, 105, 3), reps('floor_press', 2, 8, 105, 3), reps('bicep_curl', 2, 8, 90, 3), reps('bent_over_row', 2, 8, 105, 3), reps('db_shoulder_press', 2, 8, 90, 3), reps('dead_bug', 2, 6, 75), reps('glute_bridge', 2, 12, 75, 0), reps('calf_raise', 2, 12, 75, 0), reps('bird_dog', 2, 6, 75)],
  cooldown: COOL_UPPER_F,
};

// ─────────────────────────────────────────── STAGE 2: BASE (weeks 4–7)
const BASE_A: PlanDay = {
  dow: 1, title: 'Base A · full body', kind: 'strength', summary: '45 min: 8-minute walk warm-up, third set added. Reps 8–12 with good form before adding weight.',
  warmup: warm(10, true),
  main: [reps('goblet_squat', 3, 10, 75, 3), reps('incline_pushup', 3, 8, 75), reps('single_arm_row', 3, 10, 75, 3), reps('glute_bridge', 3, 12, 60, 0), reps('calf_raise', 3, 12, 60, 0), timed('plank', 20, 3, 60)],
  cooldown: COOL_LOWER,
};
const BASE_B: PlanDay = {
  dow: 3, title: 'Base B · full body', kind: 'strength', summary: '45 min: legs, pressing and core. Keep the pace controlled.',
  warmup: warm(10),
  main: [reps('db_lunge', 3, 8, 75, 3), reps('floor_press', 3, 10, 75, 3), reps('db_shoulder_press', 3, 10, 75, 3), reps('bicep_curl', 3, 10, 60, 3), reps('overhead_triceps', 3, 10, 60, 3), reps('dead_bug', 3, 8, 60)],
  cooldown: COOL_UPPER,
};
const BASE_C: PlanDay = {
  dow: 5, title: 'Base C · full body', kind: 'strength', summary: '45 min: a mix of everything. Try the heavier dumbbell only if the last sessions felt solid.',
  warmup: warm(10, true),
  main: [reps('goblet_squat', 3, 12, 75, 3), reps('incline_pushup', 3, 10, 75), reps('bent_over_row', 3, 10, 75, 3), reps('glute_bridge', 3, 15, 60, 0), reps('lateral_raise', 3, 10, 60, 3), reps('bird_dog', 3, 8, 60)],
  cooldown: COOL_LOWER,
};

// ─────────────────────────────────────────── STAGE 3: BUILD (weeks 8–11)
// Body-part split with 4 strength days, 6 exercises each. Same moves as the final plan, fewer reps and the easier push-up.
const BUILD_LOWER: PlanDay = {
  dow: 1, title: 'Lower body', kind: 'strength', summary: '45 min: 10-minute walk warm-up, then legs and glutes. 3 sets, controlled tempo.',
  warmup: warm(10, true),
  main: [reps('goblet_squat', 3, 10, 75, 5), reps('db_lunge', 3, 8, 75, 3), reps('glute_bridge', 3, 15, 60, 0), reps('calf_raise', 3, 15, 60, 3), reps('sit_to_stand', 3, 12, 60), reps('dead_bug', 3, 8, 60)],
  cooldown: COOL_LOWER,
};
const BUILD_UPPER: PlanDay = {
  dow: 2, title: 'Upper body', kind: 'strength', summary: '45 min: chest, shoulders and arms.',
  warmup: warm(10),
  main: [reps('floor_press', 3, 10, 75, 5), reps('db_shoulder_press', 3, 8, 75, 3), reps('incline_pushup', 3, 10, 75), reps('bicep_curl', 3, 10, 60, 3), reps('overhead_triceps', 3, 10, 60, 3), reps('lateral_raise', 3, 10, 60, 3), timed('plank', 25, 3, 60)],
  cooldown: COOL_UPPER,
};
const BUILD_PULL: PlanDay = {
  dow: 4, title: 'Back + shoulders', kind: 'strength', summary: '45 min: pulling muscles and rear/side shoulders, plus core.',
  warmup: warm(10),
  main: [reps('bent_over_row', 3, 10, 75, 5), reps('single_arm_row', 3, 10, 75, 3), reps('lateral_raise', 3, 10, 60, 3), reps('reverse_fly', 3, 10, 60, 3), reps('bird_dog', 3, 8, 60), timed('plank', 25, 3, 60)],
  cooldown: COOL_UPPER,
};
const BUILD_FULL: PlanDay = {
  dow: 5, title: 'Full body', kind: 'strength', summary: '45 min: quality reps over speed. Move to the full push-up only when 10 incline push-ups are easy.',
  warmup: warm(10, true),
  main: [reps('bw_squat', 3, 10, 60), reps('incline_pushup', 3, 10, 75), reps('single_arm_row', 3, 10, 75, 5), reps('glute_bridge', 3, 15, 60, 0), reps('db_lunge', 3, 8, 75, 3), reps('dead_bug', 3, 8, 60)],
  cooldown: [...COOL_LOWER.slice(0, 2), ...COOL_UPPER.slice(0, 1), timed('childs_pose', 45)],
};

// ─────────────────────────────────────────── STAGE 4: STRENGTH (week 12 onward): the full weekly schedule
// The exercises originally requested are all here with their original sets and reps; supporting core/accessory work rounds each day out to ~45 min.
const STRENGTH_LOWER: PlanDay = {
  dow: 1, title: 'Lower body', kind: 'strength', summary: '45 min: walk warm-up, then legs and glutes. Controlled reps, 60 s rest.',
  warmup: warm(10, true),
  main: [reps('goblet_squat', 3, 12, 75, 5), reps('db_lunge', 3, 10, 75, 3), reps('glute_bridge', 3, 15, 60, 0), reps('calf_raise', 3, 15, 60, 0), reps('dead_bug', 3, 8, 60), reps('bird_dog', 3, 8, 60)],
  cooldown: COOL_LOWER,
};
const STRENGTH_UPPER: PlanDay = {
  dow: 2, title: 'Upper body', kind: 'strength', summary: '45 min: chest, shoulders and arms.',
  warmup: warm(10),
  main: [reps('floor_press', 3, 12, 75, 5), reps('db_shoulder_press', 3, 10, 75, 3), reps('bicep_curl', 3, 12, 60, 3), reps('overhead_triceps', 3, 12, 60, 3), reps('incline_pushup', 3, 10, 75), reps('lateral_raise', 3, 12, 60, 3), timed('plank', 30, 3, 60)],
  cooldown: COOL_UPPER,
};
const STRENGTH_PULL: PlanDay = {
  dow: 4, title: 'Back + shoulders', kind: 'strength', summary: '45 min: pulling muscles and rear/side shoulders, plus core.',
  warmup: warm(10),
  main: [reps('bent_over_row', 3, 12, 75, 5), reps('lateral_raise', 3, 12, 60, 3), reps('reverse_fly', 3, 12, 60, 3), timed('plank', 30, 3, 60), reps('single_arm_row', 3, 10, 75, 5), reps('dead_bug', 3, 8, 60)],
  cooldown: COOL_UPPER,
};
const STRENGTH_FULL: PlanDay = {
  dow: 5, title: 'Full body', kind: 'strength', summary: '45 min: a bit of everything. Quality reps over speed.',
  warmup: warm(10, true),
  main: [reps('bw_squat', 3, 12, 60), reps('pushup', 3, 8, 75), reps('single_arm_row', 3, 12, 75, 5), reps('glute_bridge', 3, 15, 60, 0), reps('db_lunge', 3, 8, 75, 3)],
  cooldown: [...COOL_LOWER.slice(0, 2), ...COOL_UPPER.slice(0, 1), timed('childs_pose', 45)],
};

export interface Stage {
  id: StageId;
  label: string;
  emoji: string;
  /** recommended minimum weeks before moving on (you can move earlier or later) */
  minWeeks: number;
  blurb: string;
  /** how it should feel */
  effort: string;
  days: PlanDay[];
}

export const STAGES: Stage[] = [
  {
    id: 'foundation', label: 'Foundation', emoji: '🌱', minWeeks: 3,
    blurb: 'Three short full-body sessions plus easy walking. Learn the movements, build the habit and let your body adapt without draining you.',
    effort: 'Easy to moderate (about 5 out of 10). You should finish every set feeling you could do 3 more reps.',
    days: [FOUNDATION_A, walk(2, 15), FOUNDATION_B, walk(4, 20), { ...FOUNDATION_A, dow: 5, title: 'Foundation A · full body (repeat)' }, recovery(6, 20), rest(7)],
  },
  {
    id: 'base', label: 'Base strength', emoji: '🧱', minWeeks: 4,
    blurb: 'Three full-body sessions with a third set, plus longer walks. Reps climb before weights do.',
    effort: 'Moderate (about 6 out of 10). Finish with 2 reps left in the tank.',
    days: [BASE_A, walk(2, 25), BASE_B, walk(4, 25), BASE_C, recovery(6, 25), rest(7)],
  },
  {
    id: 'build', label: 'Build', emoji: '🏗️', minWeeks: 4,
    blurb: 'Four strength days in a body-part split (lower, upper, back + shoulders, full body) with a mid-week walk and a recovery day.',
    effort: 'Moderate to somewhat hard (6–7 out of 10). Last 1–2 reps should feel challenging but clean.',
    days: [BUILD_LOWER, BUILD_UPPER, walk(3, 30), BUILD_PULL, BUILD_FULL, recovery(6, 30), rest(7)],
  },
  {
    id: 'strength', label: 'Strength', emoji: '💪', minWeeks: 0,
    blurb: 'The full weekly schedule: full reps, walking day and active recovery. Keep progressing with solid form.',
    effort: 'Somewhat hard (7 out of 10) on strength days. Never train to failure while you are rebuilding.',
    days: [STRENGTH_LOWER, STRENGTH_UPPER, walk(3, 30), STRENGTH_PULL, STRENGTH_FULL, recovery(6, 30), rest(7)],
  },
];

export const STAGE_BY_ID: Record<StageId, Stage> = Object.fromEntries(STAGES.map((s) => [s.id, s])) as Record<StageId, Stage>;
export const nextStage = (id: StageId): Stage | null => { const i = STAGES.findIndex((s) => s.id === id); return STAGES[i + 1] ?? null; };

/** The final (Strength-stage) weekly schedule. */
export const WEEK_PLAN: PlanDay[] = STAGE_BY_ID.strength.days;

export const stageDays = (stage: StageId): PlanDay[] => STAGE_BY_ID[stage].days;
export const planForDow = (dow: number, stage: StageId = 'strength'): PlanDay => stageDays(stage).find((d) => d.dow === dow)!;
/** JS getDay() (0 = Sunday) → 1..7 Monday-first */
export const dowFromDate = (d: Date): number => ((d.getDay() + 6) % 7) + 1;

/** A deliberately gentle session for days you feel run-down: a short easy walk and breathing-paced stretching. */
export const GENTLE_DAY: PlanDay = {
  dow: 0, title: 'Gentle day', kind: 'recovery',
  summary: 'For days you feel low on energy or a bit unwell (symptoms above the neck only). A short easy walk and gentle stretching. Skip it and rest if you have a fever or feel worse.',
  warmup: [timed('shoulder_rolls', 30)], main: [timed('easy_walk', 10 * 60, 1, 0)], cooldown: [timed('hamstring_stretch', 30), timed('childs_pose', 60)],
};
