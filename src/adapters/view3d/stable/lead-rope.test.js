import { describe, expect, it } from 'vitest';
import { ROPE_LENGTH_M, ROPE_POINTS, ropeCurve } from './lead-rope.js';

const ring = { x: 4.1, y: 1.4, z: 2.0 };
const right = { x: 3.5, y: 1.1, z: 1.55 };
const left = { x: 3.3, y: 1.05, z: 1.3 };

const length = (pts) => {
  let sum = 0;
  for (let i = 1; i < pts.length; i += 1) {
    sum += Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y, pts[i].z - pts[i - 1].z);
  }
  return sum;
};
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);

describe('ropeCurve', () => {
  const pts = ropeCurve(ring, right, left);

  it('has ROPE_POINTS finite points that start at the ring', () => {
    expect(pts).toHaveLength(ROPE_POINTS);
    for (const p of pts) for (const v of [p.x, p.y, p.z]) expect(Number.isFinite(v)).toBe(true);
    expect(dist(pts[0], ring)).toBeLessThan(1e-9);
  });

  it('goes through the right hand and on to the left hand', () => {
    const near = (hand) => Math.min(...pts.map((p) => dist(p, hand)));
    expect(near(right)).toBeLessThan(1e-6);
    expect(near(left)).toBeLessThan(1e-6);
    // the right hand comes first
    const index = (hand) => pts.findIndex((p) => dist(p, hand) < 1e-6);
    expect(index(right)).toBeLessThan(index(left));
  });

  it('is 2 m long, plus or minus 5 per cent', () => {
    expect(length(pts)).toBeGreaterThan(ROPE_LENGTH_M * 0.95);
    expect(length(pts)).toBeLessThan(ROPE_LENGTH_M * 1.05);
  });

  it('has no point below 0.3 m and the loop between the hands no lower than 0.35 m', () => {
    for (const p of pts) expect(p.y).toBeGreaterThanOrEqual(0.3);
    const between = pts.filter(
      (_, i) =>
        i >= pts.findIndex((p) => dist(p, right) < 1e-6) &&
        i <= pts.findIndex((p) => dist(p, left) < 1e-6),
    );
    for (const p of between) expect(p.y).toBeGreaterThanOrEqual(0.35);
  });

  it('does not wind round a hand: the parts to the hands advance steadily and the loops stay small', () => {
    const iRight = pts.findIndex((p) => dist(p, right) < 1e-6);
    const iLeft = pts.findIndex((p) => dist(p, left) < 1e-6);
    // from the ring to the right hand, and from the right to the left hand, the rope goes on
    // along the line between its ends: it never turns back (no turn round a hand)
    const along = (from, to, i) => {
      const [dx, dy, dz] = [to.x - from.x, to.y - from.y, to.z - from.z];
      const len = Math.hypot(dx, dy, dz);
      return ((pts[i].x - from.x) * dx + (pts[i].y - from.y) * dy + (pts[i].z - from.z) * dz) / len;
    };
    for (let i = 1; i <= iRight; i += 1) {
      expect(along(ring, right, i)).toBeGreaterThan(along(ring, right, i - 1));
    }
    for (let i = iRight + 1; i <= iLeft; i += 1) {
      expect(along(right, left, i)).toBeGreaterThan(along(right, left, i - 1));
    }
    // the end loops hang from the left hand (never further than 0.2 m from it)
    for (let i = iLeft; i < pts.length; i += 1) expect(dist(pts[i], left)).toBeLessThan(0.2);
  });

  it('keeps its length for hands at different distances and heights', () => {
    for (const [r, l] of [
      [
        { x: 3.6, y: 1.0, z: 1.7 },
        { x: 3.4, y: 1.1, z: 1.4 },
      ],
      [
        { x: 3.4, y: 1.25, z: 1.45 },
        { x: 3.2, y: 0.95, z: 1.2 },
      ],
      [
        { x: 3.9, y: 1.1, z: 1.8 },
        { x: 3.8, y: 1.0, z: 1.5 },
      ],
    ]) {
      const curve = ropeCurve(ring, r, l);
      expect(length(curve)).toBeGreaterThan(ROPE_LENGTH_M * 0.95);
      expect(length(curve)).toBeLessThan(ROPE_LENGTH_M * 1.05);
    }
  });

  it('writes into `out` when it is given (no new points for each frame)', () => {
    const out = Array.from({ length: ROPE_POINTS }, () => ({ x: 0, y: 0, z: 0 }));
    const again = ropeCurve(ring, right, left, out);
    expect(again).toBe(out);
    expect(out[ROPE_POINTS - 1]).toEqual(pts[ROPE_POINTS - 1]);
  });
});
