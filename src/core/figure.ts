/**
 * Stick-figure ("dummy") kinematics for exercise demos. Pure maths: no React, no rendering.
 * Angles are absolute degrees in a y-up plane: 0° = right, 90° = up, 180° = left, 270° = down. The figure faces right.
 * Continuous values are allowed (e.g. 435° = 75°) so interpolation takes the intended path.
 */
export type View = 'side' | 'front';

export interface Pose {
  /** lower / upper torso */ tl: number; tu: number;
  /** head */ hd: number;
  /** near thigh, shin, foot */ tn: number; sn: number; fn: number;
  /** far thigh, shin, foot (default: same as near, mirrored in front view) */ tf?: number; sf?: number; ff?: number;
  /** near upper arm, forearm */ an: number; en: number;
  /** far upper arm, forearm */ af?: number; ef?: number;
  /** front view only: hip sway, shoulder lift, torso length scale */ sx?: number; sy?: number; ts?: number;
}

export const BASE: Pose = { tl: 90, tu: 90, hd: 90, tn: 270, sn: 270, fn: 360, an: 270, en: 270 };

export type Ground = 'feet' | 'feetHands' | 'all';
export type AnchorJoint = 'toeN' | 'ankleN' | 'hip';

export interface Pt { x: number; y: number }
export interface Joints {
  hip: Pt; mid: Pt; neck: Pt; head: Pt;
  shoulderN: Pt; shoulderF: Pt; hipN: Pt; hipF: Pt;
  kneeN: Pt; ankleN: Pt; toeN: Pt; kneeF: Pt; ankleF: Pt; toeF: Pt;
  elbowN: Pt; handN: Pt; elbowF: Pt; handF: Pt;
}

export const LEN = { lumbar: 17, thoracic: 17, neck: 5, headR: 6.5, thigh: 26, shin: 26, foot: 9, upperArm: 17, forearm: 16, halfShoulder: 12, halfHip: 6 };

const rad = (d: number) => (d * Math.PI) / 180;
const go = (p: Pt, len: number, deg: number): Pt => ({ x: p.x + len * Math.cos(rad(deg)), y: p.y + len * Math.sin(rad(deg)) });
const mirror = (deg: number) => 180 - deg;

export const full = (p: Partial<Pose>): Pose => ({ ...BASE, ...p });

export function solve(poseIn: Partial<Pose>, view: View): Joints {
  const p = full(poseIn);
  const tf = p.tf ?? p.tn, sf = p.sf ?? p.sn, ff = p.ff ?? p.fn;
  const af = p.af ?? p.an, ef = p.ef ?? p.en;
  const ts = view === 'front' ? p.ts ?? 1 : 1;
  const sx = view === 'front' ? p.sx ?? 0 : 0;
  const sy = view === 'front' ? p.sy ?? 0 : 0;

  const hip = { x: sx, y: 0 };
  const mid = go(hip, LEN.lumbar * ts, p.tl);
  const neck = go(mid, LEN.thoracic * ts, p.tu);
  const head = go(neck, LEN.neck + LEN.headR, p.hd);

  let hipN = hip, hipF = hip, shoulderN = neck, shoulderF = neck;
  if (view === 'front') {
    hipN = { x: hip.x + LEN.halfHip, y: hip.y }; hipF = { x: hip.x - LEN.halfHip, y: hip.y };
    shoulderN = { x: neck.x + LEN.halfShoulder, y: neck.y + sy }; shoulderF = { x: neck.x - LEN.halfShoulder, y: neck.y + sy };
  }
  const f = (a: number | undefined) => (view === 'front' ? mirror(a as number) : (a as number));

  const kneeN = go(hipN, LEN.thigh, p.tn), ankleN = go(kneeN, LEN.shin, p.sn), toeN = go(ankleN, LEN.foot, p.fn);
  const kneeF = go(hipF, LEN.thigh, f(tf)), ankleF = go(kneeF, LEN.shin, f(sf)), toeF = go(ankleF, LEN.foot, f(ff));
  const elbowN = go(shoulderN, LEN.upperArm, p.an), handN = go(elbowN, LEN.forearm, p.en);
  const elbowF = go(shoulderF, LEN.upperArm, f(af)), handF = go(elbowF, LEN.forearm, f(ef));
  return { hip, mid, neck, head, shoulderN, shoulderF, hipN, hipF, kneeN, ankleN, toeN, kneeF, ankleF, toeF, elbowN, handN, elbowF, handF };
}

/** Shift so the floor is y = 0 and the anchor joint sits at x = 0 (planted foot stays put while the body moves). */
export function ground(j: Joints, mode: Ground, anchor: AnchorJoint): Joints {
  const ys = [j.ankleN.y, j.toeN.y, j.ankleF.y, j.toeF.y];
  if (mode === 'feetHands') ys.push(j.handN.y, j.handF.y);
  if (mode === 'all') ys.push(j.kneeN.y, j.kneeF.y, j.hip.y, j.neck.y, j.mid.y, j.head.y - LEN.headR);
  const floor = Math.min(...ys);
  const ax = anchor === 'hip' ? j.hip.x : anchor === 'ankleN' ? j.ankleN.x : j.toeN.x;
  const out = {} as Joints;
  for (const k of Object.keys(j) as (keyof Joints)[]) out[k] = { x: j[k].x - ax, y: j[k].y - floor };
  return out;
}

export function lerpPose(a: Partial<Pose>, b: Partial<Pose>, t: number): Pose {
  const A = full(a), B = full(b);
  const keys = new Set<keyof Pose>([...(Object.keys(A) as (keyof Pose)[]), ...(Object.keys(B) as (keyof Pose)[])]);
  const out: Partial<Pose> = {};
  for (const k of keys) {
    const av = A[k] ?? (k === 'ts' ? 1 : 0), bv = B[k] ?? (k === 'ts' ? 1 : 0);
    // optional far-limb angles fall back to their near counterpart on the other keyframe
    const fa = A[k] ?? (k === 'tf' ? A.tn : k === 'sf' ? A.sn : k === 'ff' ? A.fn : k === 'af' ? A.an : k === 'ef' ? A.en : av);
    const fb = B[k] ?? (k === 'tf' ? B.tn : k === 'sf' ? B.sn : k === 'ff' ? B.fn : k === 'af' ? B.an : k === 'ef' ? B.en : bv);
    (out as Record<string, number>)[k] = fa + (fb - fa) * t;
  }
  return out as Pose;
}

// ───────────────────────── animation description

export type DumbbellKind = 'ring' | 'vbar';
export interface Anim {
  view: View;
  ground: Ground;
  anchor: AnchorJoint;
  /** two keyframes eased back and forth (A → B → A), or a continuous function of phase 0..1 */
  frames?: [Partial<Pose>, Partial<Pose>];
  fn?: (phase: number) => Partial<Pose>;
  seconds: number;
  /** horizontal centring offset in drawing units */
  cx?: number;
  /** <1 zooms out (overhead moves) */
  zoom?: number;
  dumbbell?: { kind: DumbbellKind; at: 'hands' | 'near' };
  props?: { k: 'box' | 'wall' | 'frame'; x: number; y?: number; w?: number; h?: number }[];
}

export function poseAt(anim: Anim, phase: number): Partial<Pose> {
  if (anim.fn) return anim.fn(phase % 1);
  const e = 0.5 - 0.5 * Math.cos(2 * Math.PI * (phase % 1));
  return lerpPose(anim.frames![0], anim.frames![1], e);
}

// ───────────────────────── drawing (renderer-agnostic)

export type Shape =
  | { t: 'line'; x1: number; y1: number; x2: number; y2: number; role: 'far' | 'body' | 'near' | 'prop' | 'floor'; w: number }
  | { t: 'circle'; x: number; y: number; r: number; role: 'head' | 'db' | 'joint' | 'prop'; fill?: boolean }
  | { t: 'rect'; x: number; y: number; w: number; h: number; role: 'db' | 'prop' };

export const VIEWBOX = { w: 170, h: 124, floorPad: 10 };

/** Convert joints to drawable shapes in SVG coordinates (y down, floor near the bottom). */
export function shapesFor(j: Joints, anim: Anim): Shape[] {
  const cx = anim.cx ?? 0;
  const z = anim.zoom ?? 1;
  // far limbs are nudged back a little so overlapping legs/arms read as two limbs
  const dep = (role: string) => (role === 'far' && anim.view === 'side' ? -3.5 : 0);
  const X = (x: number, role = '') => VIEWBOX.w / 2 + z * (x + cx + dep(role));
  const Y = (y: number) => VIEWBOX.h - VIEWBOX.floorPad - z * y;
  const line = (a: Pt, b: Pt, role: 'far' | 'body' | 'near', w = 6.5): Shape => ({ t: 'line', x1: X(a.x, role), y1: Y(a.y), x2: X(b.x, role), y2: Y(b.y), role, w });
  const front = anim.view === 'front';
  const out: Shape[] = [];

  out.push({ t: 'line', x1: 4, y1: Y(0) + 4, x2: VIEWBOX.w - 4, y2: Y(0) + 4, role: 'floor', w: 2 });
  for (const p of anim.props ?? []) {
    if (p.k === 'box') out.push({ t: 'rect', x: X(p.x), y: Y((p.y ?? 0) + (p.h ?? 20)), w: p.w ?? 20, h: p.h ?? 20, role: 'prop' });
    if (p.k === 'wall') out.push({ t: 'line', x1: X(p.x), y1: Y(0) + 4, x2: X(p.x), y2: Y(100), role: 'prop', w: 3 });
    if (p.k === 'frame') { out.push({ t: 'line', x1: X(-p.x), y1: Y(0) + 4, x2: X(-p.x), y2: Y(100), role: 'prop', w: 3 }); out.push({ t: 'line', x1: X(p.x), y1: Y(0) + 4, x2: X(p.x), y2: Y(100), role: 'prop', w: 3 }); }
  }

  // far limbs first
  out.push(line(front ? j.hipF : j.hip, j.kneeF, 'far'), line(j.kneeF, j.ankleF, 'far'), line(j.ankleF, j.toeF, 'far', 5));
  out.push(line(j.shoulderF, j.elbowF, 'far'), line(j.elbowF, j.handF, 'far', 5.5));
  // trunk
  out.push(line(j.hip, j.mid, 'body', 8), line(j.mid, j.neck, 'body', 8));
  if (front) { out.push(line(j.shoulderF, j.shoulderN, 'body', 6), line(j.hipF, j.hipN, 'body', 6)); }
  out.push(line(j.neck, { x: j.head.x * 0.55 + j.neck.x * 0.45, y: j.head.y * 0.55 + j.neck.y * 0.45 }, 'body', 4));
  // near limbs
  out.push(line(front ? j.hipN : j.hip, j.kneeN, 'near'), line(j.kneeN, j.ankleN, 'near'), line(j.ankleN, j.toeN, 'near', 5));
  out.push(line(j.shoulderN, j.elbowN, 'near'), line(j.elbowN, j.handN, 'near', 5.5));
  out.push({ t: 'circle', x: X(j.head.x), y: Y(j.head.y), r: LEN.headR, role: 'head', fill: true });

  if (anim.dumbbell) {
    const hands = anim.dumbbell.at === 'near' ? [j.handN] : [j.handN, j.handF];
    for (const h of front ? [j.handN, j.handF] : hands) {
      if (anim.dumbbell.kind === 'ring') out.push({ t: 'circle', x: X(h.x), y: Y(h.y), r: 5, role: 'db', fill: true });
      else out.push({ t: 'rect', x: X(h.x) - 3, y: Y(h.y) - 8, w: 6, h: 16, role: 'db' });
    }
  }
  return out;
}

export function frameShapes(anim: Anim, phase: number): Shape[] {
  const j = ground(solve(poseAt(anim, phase), anim.view), anim.ground, anim.anchor);
  return shapesFor(j, anim);
}
