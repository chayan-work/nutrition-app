import type { Anim, Pose } from '@/core/figure';

const sin = (p: number) => Math.sin(2 * Math.PI * p);
const cos = (p: number) => Math.cos(2 * Math.PI * p);
const pos = (x: number) => Math.max(0, x);

/** Upright figure with arms hanging; reused as keyframe A for many standing moves. */
const SQUAT: Partial<Pose> = { tl: 68, tu: 62, hd: 75, tn: 352, sn: 248 };
const LYING: Partial<Pose> = { tl: 180, tu: 180, hd: 182, tn: 62, sn: 292, fn: 360 };
const HINGE: Partial<Pose> = { tl: 48, tu: 48, hd: 38, tn: 288, sn: 256 };

const walk = (phase: number, speed = 1): Partial<Pose> => {
  const p = phase * 2 * Math.PI * speed;
  const near = Math.sin(p), far = -near;
  const thigh = (s: number, c: number) => 270 + 26 * s;
  return {
    tl: 86, tu: 86, hd: 88,
    tn: thigh(near, Math.cos(p)), sn: thigh(near, 0) - 8 - 36 * pos(Math.cos(p)),
    tf: thigh(far, 0), sf: thigh(far, 0) - 8 - 36 * pos(-Math.cos(p)),
    an: 270 - 24 * near, en: 270 - 24 * near + 28, af: 270 - 24 * far, ef: 270 - 24 * far + 28,
  };
};

export const ANIMATIONS: Record<string, Anim> = {
  sit_to_stand: { view: 'side', ground: 'feet', anchor: 'ankleN', seconds: 4, cx: 8, props: [{ k: 'box', x: -36, y: 0, w: 22, h: 26 }],
    frames: [{ tl: 78, tu: 72, hd: 80, tn: 2, sn: 270, an: 8, en: 8 }, { tl: 90, tu: 90, hd: 90, tn: -90, sn: 270, an: 8, en: 8 }] },
  incline_pushup: { view: 'side', ground: 'feet', anchor: 'toeN', seconds: 3.4, cx: -42, props: [{ k: 'box', x: 74, y: 0, w: 26, h: 30 }],
    frames: [{ tl: 40, tu: 40, hd: 48, tn: 220, sn: 220, fn: 300, an: 270, en: 270 }, { tl: 22, tu: 22, hd: 34, tn: 202, sn: 202, fn: 300, an: 160, en: 300 }] },
  bird_dog: { view: 'side', ground: 'all', anchor: 'hip', seconds: 4.4, cx: -14,
    frames: [{ tl: 8, tu: 8, hd: -6, tn: 270, sn: 180, fn: 180, an: 270, en: 270 }, { tl: 8, tu: 8, hd: 2, tn: 270, sn: 180, fn: 180, an: 360, en: 360, tf: 184, sf: 184, ff: 184 }] },
  dead_bug: { view: 'side', ground: 'all', anchor: 'hip', seconds: 4.6, cx: 30,
    frames: [{ tl: 180, tu: 180, hd: 182, tn: 90, sn: 360, fn: 360, an: 90, en: 90 }, { tl: 180, tu: 180, hd: 182, tn: 90, sn: 360, fn: 360, tf: 18, sf: 18, ff: 18, an: 90, en: 90, af: 180, ef: 180 }] },
  goblet_squat: { view: 'side', ground: 'feet', anchor: 'ankleN', seconds: 4, cx: 6, dumbbell: { kind: 'vbar', at: 'near' },
    frames: [{ an: 262, en: 98 }, { ...SQUAT, an: 250, en: 98 }] },
  bw_squat: { view: 'side', ground: 'feet', anchor: 'ankleN', seconds: 3.6, cx: 6,
    frames: [{ an: 5, en: 5 }, { ...SQUAT, an: 5, en: 5 }] },
  db_lunge: { view: 'side', ground: 'feet', anchor: 'ankleN', seconds: 4.4, cx: 4, dumbbell: { kind: 'ring', at: 'hands' },
    frames: [{}, { tn: 350, sn: 272, tf: 254, sf: 188, ff: 330 }] },
  glute_bridge: { view: 'side', ground: 'all', anchor: 'ankleN', seconds: 3.6, cx: 38,
    frames: [{ ...LYING, an: 355, en: 355 }, { ...LYING, tl: 205, tu: 193, hd: 186, tn: 22, sn: 298, an: 355, en: 355 }] },
  calf_raise: { view: 'side', ground: 'feet', anchor: 'toeN', seconds: 3, cx: 0,
    frames: [{}, { fn: 305 }] },
  floor_press: { view: 'side', ground: 'all', anchor: 'ankleN', seconds: 3.8, cx: 38, dumbbell: { kind: 'ring', at: 'near' },
    frames: [{ ...LYING, an: 352, en: 92 }, { ...LYING, an: 90, en: 90 }] },
  db_shoulder_press: { view: 'side', ground: 'feet', anchor: 'ankleN', seconds: 3.6, zoom: 0.8, dumbbell: { kind: 'ring', at: 'near' },
    frames: [{ an: 258, en: 82 }, { an: 92, en: 90 }] },
  pushup: { view: 'side', ground: 'feetHands', anchor: 'toeN', seconds: 3.4, cx: -46,
    frames: [{ tl: 17, tu: 17, hd: 34, tn: 197, sn: 197, fn: 300, an: 270, en: 270 }, { tl: 1, tu: 1, hd: 20, tn: 181, sn: 181, fn: 300, an: 165, en: 305 }] },
  bicep_curl: { view: 'side', ground: 'feet', anchor: 'ankleN', seconds: 3.2, dumbbell: { kind: 'ring', at: 'near' },
    frames: [{ an: 272, en: 272 }, { an: 272, en: 440 }] },
  overhead_triceps: { view: 'side', ground: 'feet', anchor: 'ankleN', seconds: 3.6, zoom: 0.8, dumbbell: { kind: 'vbar', at: 'near' },
    frames: [{ an: 90, en: 212 }, { an: 90, en: 90 }] },
  bent_over_row: { view: 'side', ground: 'feet', anchor: 'ankleN', seconds: 3.4, cx: 4, dumbbell: { kind: 'ring', at: 'near' },
    frames: [{ ...HINGE, an: 270, en: 270 }, { ...HINGE, an: 228, en: 286 }] },
  single_arm_row: { view: 'side', ground: 'feet', anchor: 'ankleN', seconds: 3.4, cx: 4, dumbbell: { kind: 'ring', at: 'near' },
    props: [{ k: 'box', x: 27, y: 0, w: 22, h: 24 }],
    frames: [{ tl: 28, tu: 28, hd: 30, tn: 286, sn: 254, an: 270, en: 270, af: 292, ef: 292 }, { tl: 28, tu: 28, hd: 30, tn: 286, sn: 254, an: 226, en: 288, af: 292, ef: 292 }] },
  lateral_raise: { view: 'front', ground: 'feet', anchor: 'hip', seconds: 3.6, dumbbell: { kind: 'ring', at: 'hands' },
    frames: [{ an: 282, en: 284 }, { an: 368, en: 368 }] },
  reverse_fly: { view: 'front', ground: 'feet', anchor: 'hip', seconds: 3.6, dumbbell: { kind: 'ring', at: 'hands' },
    frames: [{ ts: 0.5, hd: 90, an: 272, en: 272 }, { ts: 0.5, hd: 90, an: 372, en: 368 }] },
  plank: { view: 'side', ground: 'feetHands', anchor: 'toeN', seconds: 4, cx: -46,
    frames: [{ tl: 6, tu: 6, hd: 14, tn: 186, sn: 186, fn: 300, an: 270, en: 360 }, { tl: 7, tu: 7, hd: 15, tn: 187, sn: 187, fn: 300, an: 270, en: 360 }] },
  walkpad_walk: { view: 'side', ground: 'feet', anchor: 'hip', seconds: 1.3, fn: (p) => walk(p), props: [{ k: 'box', x: -44, y: 0, w: 86, h: 5 }] },
  easy_walk: { view: 'side', ground: 'feet', anchor: 'hip', seconds: 1.6, fn: (p) => walk(p) },
  march_in_place: { view: 'side', ground: 'feet', anchor: 'hip', seconds: 1.4, fn: (p) => {
    const s = sin(p), n = pos(s), f = pos(-s);
    return { tl: 90, tu: 90, hd: 90, tn: 270 + 78 * n, sn: 270 + 78 * n - 80 * n, tf: 270 + 78 * f, sf: 270 + 78 * f - 80 * f,
      an: 270 - 40 * s, en: 270 - 40 * s + 70, af: 270 + 40 * s, ef: 270 + 40 * s + 70 };
  } },
  arm_circles: { view: 'side', ground: 'feet', anchor: 'ankleN', seconds: 2.6, zoom: 0.85, fn: (p) => ({ an: 270 + 360 * p, en: 270 + 360 * p }) },
  hip_circles: { view: 'front', ground: 'feet', anchor: 'hip', seconds: 3, fn: (p) => ({ sx: 7 * cos(p), tu: 90 - 10 * cos(p), tl: 90 + 6 * cos(p), an: 300, en: 330 }) },
  cat_cow: { view: 'side', ground: 'all', anchor: 'hip', seconds: 4.4, cx: -16,
    frames: [{ tl: 24, tu: -4, hd: -35, tn: 270, sn: 180, fn: 180, an: 270, en: 270 }, { tl: -4, tu: 22, hd: 28, tn: 270, sn: 180, fn: 180, an: 270, en: 270 }] },
  shoulder_rolls: { view: 'front', ground: 'feet', anchor: 'hip', seconds: 2.4, fn: (p) => ({ sy: 6 * (0.5 + 0.5 * sin(p)), an: 278, en: 280 }) },
  thoracic_rotation: { view: 'side', ground: 'all', anchor: 'ankleN', seconds: 4.2, cx: 38,
    frames: [{ ...LYING, tn: 40, sn: 300, an: 6, en: 6 }, { ...LYING, tn: 40, sn: 300, an: 186, en: 186 }] },
  hip_flexor_stretch: { view: 'side', ground: 'all', anchor: 'hip', seconds: 4.6, cx: 0,
    frames: [{}, { tn: 358, sn: 270, tf: 268, sf: 182, ff: 182, tl: 92, tu: 92, an: 300, en: 330 }] },
  quad_stretch: { view: 'side', ground: 'feet', anchor: 'ankleN', seconds: 4.4, props: [{ k: 'wall', x: 34 }],
    frames: [{ an: 20, en: 20 }, { tf: 270, sf: 128, ff: 120, an: 20, en: 20, af: -70, ef: -145 }] },
  hamstring_stretch: { view: 'side', ground: 'all', anchor: 'hip', seconds: 4.4, cx: -18,
    frames: [{ tl: 90, tu: 90, hd: 90, tn: 0, sn: 0, fn: 85, tf: 55, sf: 300, ff: 360, an: 300, en: 330 }, { tl: 52, tu: 38, hd: 30, tn: 0, sn: 0, fn: 85, tf: 55, sf: 300, ff: 360, an: 355, en: 5 }] },
  calf_stretch: { view: 'side', ground: 'feet', anchor: 'toeN', seconds: 4.4, cx: -6, props: [{ k: 'wall', x: 58 }],
    frames: [{ an: 15, en: 15 }, { tl: 72, tu: 72, hd: 66, tn: 338, sn: 268, tf: 244, sf: 244, ff: 360, an: 12, en: 12 }] },
  chest_stretch: { view: 'front', ground: 'feet', anchor: 'hip', seconds: 4, props: [{ k: 'frame', x: 33 }],
    frames: [{ an: 2, en: 92, ts: 1 }, { an: 2, en: 92, ts: 0.9, hd: 84 }] },
  childs_pose: { view: 'side', ground: 'all', anchor: 'hip', seconds: 4.8, cx: -4,
    frames: [{ tn: 270, sn: 180, fn: 180, an: 270, en: 270 }, { tl: 22, tu: 8, hd: -8, tn: 352, sn: 180, fn: 180, an: 4, en: 4 }] },
};
