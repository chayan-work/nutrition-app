import { frameShapes, ground, LEN, lerpPose, poseAt, solve, VIEWBOX, type Shape } from '@/core/figure';
import { ANIMATIONS } from '@/data/animations';
import { EXERCISES } from '@/data/exercises';

const coords = (s: Shape): [number, number][] =>
  s.t === 'line' ? [[s.x1, s.y1], [s.x2, s.y2]] : s.t === 'circle' ? [[s.x - s.r, s.y - s.r], [s.x + s.r, s.y + s.r]] : [[s.x, s.y], [s.x + s.w, s.y + s.h]];

describe('exercise animations', () => {
  it('every exercise has an animation', () => {
    for (const e of EXERCISES) expect(ANIMATIONS[e.id]).toBeDefined();
  });
  it('keeps segment lengths constant (a rigid figure) and values finite', () => {
    for (const [id, a] of Object.entries(ANIMATIONS)) {
      for (let i = 0; i <= 12; i++) {
        const j = solve(poseAt(a, i / 12), a.view);
        const d = (p: { x: number; y: number }, q: { x: number; y: number }) => Math.hypot(p.x - q.x, p.y - q.y);
        expect(d(j.hipN, j.kneeN)).toBeCloseTo(LEN.thigh, 5);
        expect(d(j.kneeN, j.ankleN)).toBeCloseTo(LEN.shin, 5);
        expect(d(j.shoulderN, j.elbowN)).toBeCloseTo(LEN.upperArm, 5);
        for (const p of Object.values(j)) { expect(Number.isFinite(p.x)).toBe(true); expect(Number.isFinite(p.y)).toBe(true); }
        void id;
      }
    }
  });
  it('plants the floor at y = 0 and the anchor at x = 0', () => {
    const a = ANIMATIONS.goblet_squat;
    for (const ph of [0, 0.25, 0.5]) {
      const j = ground(solve(poseAt(a, ph), a.view), a.ground, a.anchor);
      expect(Math.min(j.ankleN.y, j.toeN.y, j.ankleF.y, j.toeF.y)).toBeCloseTo(0, 6);
      expect(j.ankleN.x).toBeCloseTo(0, 6); // planted foot does not slide
    }
  });
  it('never draws outside the frame at any phase (no clipped limbs or heads)', () => {
    const tol = 3;
    for (const [id, a] of Object.entries(ANIMATIONS)) {
      for (let i = 0; i < 24; i++) {
        for (const s of frameShapes(a, i / 24)) {
          if (s.t === 'line' && (s.role === 'floor' || s.role === 'prop')) continue;
          for (const [x, y] of coords(s)) {
            expect([id, x >= -tol && x <= VIEWBOX.w + tol]).toEqual([id, true]);
            expect([id, y >= -tol && y <= VIEWBOX.h + tol]).toEqual([id, true]);
          }
        }
      }
    }
  });
  it('interpolates far limbs from their near counterparts when a keyframe omits them', () => {
    const mid = lerpPose({ tn: 270 }, { tn: 350, tf: 250 }, 0.5);
    expect(mid.tf).toBeCloseTo((270 + 250) / 2, 6);
  });
});
