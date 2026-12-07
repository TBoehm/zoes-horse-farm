// Hit maths of the stable (STA-014a): ray against cuboid, the volume of a box, the box under a ray
// and the ray through a pixel. Pure, no WebGL.
import { describe, expect, it } from 'vitest';
import { STABLE_LAYOUT, boxLayout, horsePlace } from './layout.js';
import { frontDecorParts } from './decor-plan.js';
import { HORSE_EXTENTS, TEST_RECTS, aisleShot, projectToView } from './stable-camera.js';
import {
  BOX_VOLUMES,
  boxVolume,
  pickBox,
  rayHitsAabb,
  rayAxisDistance,
  rayHitsCapsule,
  rayThroughPixel,
} from './pick-math.js';

const p = (x, y, z) => ({ x, y, z });
const ray = (origin, direction) => ({ origin, direction });
const MIN = p(0, 0, 0);
const MAX = p(1, 1, 1);
const BOXES = [1, 2, 3, 4, 5, 6, 7, 8];
const EPS = 1e-9;

describe('rayHitsAabb', () => {
  it('returns the distance factor of the first contact', () => {
    expect(rayHitsAabb(ray(p(-2, 0.5, 0.5), p(1, 0, 0)), MIN, MAX)).toBeCloseTo(2, 12);
    expect(rayHitsAabb(ray(p(-2, 0.5, 0.5), p(2, 0, 0)), MIN, MAX)).toBeCloseTo(1, 12);
    expect(rayHitsAabb(ray(p(0.5, 3, 0.5), p(0, -1, 0)), MIN, MAX)).toBeCloseTo(2, 12);
  });

  it('misses a box that the ray passes beside', () => {
    expect(rayHitsAabb(ray(p(-2, 1.5, 0.5), p(1, 0, 0)), MIN, MAX)).toBeNull();
    expect(rayHitsAabb(ray(p(-2, 0.5, 0.5), p(1, 0.5, 0)), MIN, MAX)).toBeNull();
  });

  it('misses a box behind the origin', () => {
    expect(rayHitsAabb(ray(p(3, 0.5, 0.5), p(1, 0, 0)), MIN, MAX)).toBeNull();
  });

  it('handles rays parallel to an axis, inside and outside the slab', () => {
    expect(rayHitsAabb(ray(p(0.5, 0.5, 5), p(0, 0, -1)), MIN, MAX)).toBeCloseTo(4, 12);
    expect(rayHitsAabb(ray(p(1.5, 0.5, 5), p(0, 0, -1)), MIN, MAX)).toBeNull();
    expect(rayHitsAabb(ray(p(-0.5, 0.5, 5), p(0, 0, -1)), MIN, MAX)).toBeNull();
  });

  it('returns 0 for a ray that starts inside', () => {
    expect(rayHitsAabb(ray(p(0.5, 0.5, 0.5), p(0.3, 0.2, 0.1)), MIN, MAX)).toBe(0);
  });

  it('does not need a unit direction', () => {
    const a = rayHitsAabb(ray(p(-2, 0.5, 0.5), p(1, 0, 0)), MIN, MAX);
    const b = rayHitsAabb(ray(p(-2, 0.5, 0.5), p(40, 0, 0)), MIN, MAX);
    expect(b * 40).toBeCloseTo(a, 12);
  });

  it('hits a corner diagonally', () => {
    expect(rayHitsAabb(ray(p(-1, -1, -1), p(1, 1, 1)), MIN, MAX)).toBeCloseTo(1, 12);
  });
});

describe('boxVolume', () => {
  const L = STABLE_LAYOUT;

  it('is one cuboid per box with the decided values', () => {
    for (const box of BOXES) {
      const l = boxLayout(box);
      const v = boxVolume(box);
      expect(v.min.x).toBeCloseTo(l.x0 - L.box.wall / 2, 12);
      expect(v.max.x).toBeCloseTo(l.x1 + L.box.wall / 2, 12);
      expect(v.min.y).toBe(0);
      expect(v.max.y).toBeCloseTo(2.46, 12);
      expect(v.min.z).toBe(-L.box.depth);
      expect(v.max.z).toBe(0.15);
    }
    expect(BOX_VOLUMES).toHaveLength(8);
  });

  it('leaves no gap and no overlap between neighbours', () => {
    for (let box = 1; box < 8; box += 1) {
      expect(Math.abs(boxVolume(box).max.x - boxVolume(box + 1).min.x)).toBeLessThan(EPS);
    }
    expect(boxVolume(1).min.x).toBeCloseTo(-0.05, 12);
    expect(boxVolume(8).max.x).toBeCloseTo(L.aisle.x1 - 0.05, 9);
  });

  it('throws for a number that is no box', () => {
    for (const bad of [0, 9, 1.5, -1, '1', null, undefined, Number.NaN]) {
      expect(() => boxVolume(bad)).toThrow(/Unknown box/);
    }
  });

  it('holds the hull of horse and pony above the floor, as they stand in the box', () => {
    for (const box of BOXES) {
      const v = boxVolume(box);
      for (const size of ['horse', 'pony']) {
        const place = horsePlace(box, size);
        const { min, max } = HORSE_EXTENTS[size];
        const c = Math.cos(place.heading);
        const s = Math.sin(place.heading);
        for (const lx of [min[0], max[0]]) {
          for (const ly of [min[1], max[1]]) {
            for (const lz of [min[2], max[2]]) {
              const x = place.x + lx * c + lz * s;
              const z = place.z - lx * s + lz * c;
              const y = Math.max(0, ly);
              const at = `${size} box ${box} corner ${lx},${ly},${lz}`;
              expect(x, at).toBeGreaterThanOrEqual(v.min.x - EPS);
              expect(x, at).toBeLessThanOrEqual(v.max.x + EPS);
              expect(y, at).toBeLessThanOrEqual(v.max.y);
              expect(z, at).toBeGreaterThanOrEqual(v.min.z);
              expect(z, at).toBeLessThanOrEqual(v.max.z);
            }
          }
        }
      }
    }
  });

  it('holds the name board, hook and halter of the front', () => {
    for (const box of BOXES) {
      const v = boxVolume(box);
      const x0 = boxLayout(box).x0;
      for (const part of frontDecorParts()) {
        for (const corner of [part.min, part.max]) {
          expect(corner.x + x0, part.name).toBeGreaterThanOrEqual(v.min.x);
          expect(corner.x + x0, part.name).toBeLessThanOrEqual(v.max.x);
          expect(corner.y, part.name).toBeLessThanOrEqual(v.max.y);
          expect(corner.z, part.name).toBeLessThanOrEqual(v.max.z);
          expect(corner.z, part.name).toBeGreaterThanOrEqual(v.min.z);
        }
      }
    }
  });
});

describe('pickBox', () => {
  const toward = (origin, target) =>
    ray(origin, p(target.x - origin.x, target.y - origin.y, target.z - origin.z));

  it('returns the box whose front the ray meets', () => {
    for (const box of BOXES) {
      const c = boxLayout(box).center.x;
      expect(pickBox(toward(p(c, 1.6, 3.6), p(c, 1.2, 0)))).toBe(box);
      expect(pickBox(toward(p(c, 1.6, 3.6), p(c, 1.2, -2)))).toBe(box);
    }
  });

  it('returns null for floor, roof, the space beside the row and rays that miss', () => {
    expect(pickBox(toward(p(5, 1.6, 3.6), p(5, 0, 1)))).toBeNull();
    expect(pickBox(toward(p(5, 1.6, 3.6), p(5, 3.6, 0)))).toBeNull();
    expect(pickBox(toward(p(5, 1.6, 3.6), p(-3, 1.2, 0)))).toBeNull();
    expect(pickBox(toward(p(5, 1.6, 3.6), p(40, 1.2, 0)))).toBeNull();
    expect(pickBox(ray(p(5, 1.6, 3.6), p(0, 0, 1)))).toBeNull();
  });

  it('takes the volume entered first', () => {
    // from the side along the row the first volume is the nearest one
    expect(pickBox(ray(p(-5, 1, -1), p(1, 0, 0)))).toBe(1);
    expect(pickBox(ray(p(40, 1, -1), p(-1, 0, 0)))).toBe(8);
  });

  it('takes the smaller number when the ray enters two volumes at the same distance', () => {
    const border = boxVolume(2).min.x;
    // a ray from above straight down onto the border enters both at the same height
    expect(pickBox(ray(p(border, 5, -1), p(0, -1, 0)))).toBe(1);
  });
});

describe('rayThroughPixel', () => {
  const norm = (d) => Math.hypot(d.x, d.y, d.z);

  it('gives a unit direction that starts at the camera', () => {
    const pose = aisleShot(STABLE_LAYOUT, 3);
    const r = rayThroughPixel(pose, TEST_RECTS[2], 100, 40);
    expect(r.origin).toEqual(pose.position);
    expect(norm(r.direction)).toBeCloseTo(1, 12);
  });

  it('goes through the target at the middle of the view', () => {
    const pose = aisleShot(STABLE_LAYOUT, 4);
    const r = rayThroughPixel(pose, TEST_RECTS[2], 284, 160);
    const t = (pose.target.z - r.origin.z) / r.direction.z;
    expect(r.origin.x + r.direction.x * t).toBeCloseTo(pose.target.x, 9);
    expect(r.origin.y + r.direction.y * t).toBeCloseTo(pose.target.y, 9);
  });

  it('is the inverse of projectToView, at both view sizes and for every box', () => {
    for (const view of [TEST_RECTS[2], TEST_RECTS[5]]) {
      for (const box of BOXES) {
        const pose = aisleShot(STABLE_LAYOUT, box);
        for (const w of [
          p(boxLayout(box).x0 + 0.3, 0.4, 0.1),
          p(boxLayout(box).x1, 2, -1),
          p(boxLayout(box).center.x + 2, 1.2, -3),
        ]) {
          const px = projectToView(pose, w, view);
          if (!px) continue;
          const r = rayThroughPixel(pose, view, px.x, px.y);
          const t = (w.z - r.origin.z) / r.direction.z;
          expect(
            Math.hypot(r.origin.x + r.direction.x * t - w.x, r.origin.y + r.direction.y * t - w.y),
          ).toBeLessThan(1e-6);
          const far = {
            x: r.origin.x + r.direction.x * 7,
            y: r.origin.y + r.direction.y * 7,
            z: r.origin.z + r.direction.z * 7,
          };
          const back = projectToView(pose, far, view);
          expect(Math.hypot(back.x - px.x, back.y - px.y)).toBeLessThan(1e-6);
        }
      }
    }
  });
});

describe('rayHitsCapsule (STA-014b)', () => {
  const A = p(0, 0, 0);
  const B = p(0, 2, 0);

  it('returns the distance factor of the first contact with the side', () => {
    expect(rayHitsCapsule(ray(p(-3, 1, 0), p(1, 0, 0)), A, B, 0.5)).toBeCloseTo(2.5, 12);
    expect(rayHitsCapsule(ray(p(-3, 1, 0), p(2, 0, 0)), A, B, 0.5)).toBeCloseTo(1.25, 12);
  });

  it('hits the end caps like spheres', () => {
    expect(rayHitsCapsule(ray(p(0, 5, 0), p(0, -1, 0)), A, B, 0.5)).toBeCloseTo(2.5, 12);
    expect(rayHitsCapsule(ray(p(0, -5, 0), p(0, 1, 0)), A, B, 0.5)).toBeCloseTo(4.5, 12);
    // a slanted ray that touches the cap beyond the end of the segment
    const t = rayHitsCapsule(ray(p(-2, 2.3, 0), p(1, 0, 0)), A, B, 0.5);
    expect(t).toBeCloseTo(2 - Math.sqrt(0.25 - 0.09), 12);
  });

  it('misses a capsule that the ray passes beside', () => {
    expect(rayHitsCapsule(ray(p(-3, 1, 0.6), p(1, 0, 0)), A, B, 0.5)).toBeNull();
    expect(rayHitsCapsule(ray(p(-3, 2.6, 0), p(1, 0, 0)), A, B, 0.5)).toBeNull();
    expect(rayHitsCapsule(ray(p(-3, 1, 0), p(1, 0.6, 0)), A, B, 0.5)).toBeNull();
  });

  it('misses a capsule behind the origin', () => {
    expect(rayHitsCapsule(ray(p(3, 1, 0), p(1, 0, 0)), A, B, 0.5)).toBeNull();
  });

  it('returns 0 for a ray that starts inside', () => {
    expect(rayHitsCapsule(ray(p(0.1, 1, 0), p(1, 0, 0)), A, B, 0.5)).toBe(0);
    expect(rayHitsCapsule(ray(p(0, 2.2, 0), p(0, 1, 0)), A, B, 0.5)).toBe(0);
  });

  it('treats a segment of length 0 as a sphere', () => {
    expect(rayHitsCapsule(ray(p(-3, 0, 0), p(1, 0, 0)), A, A, 0.5)).toBeCloseTo(2.5, 12);
    expect(rayHitsCapsule(ray(p(-3, 0.6, 0), p(1, 0, 0)), A, A, 0.5)).toBeNull();
  });

  it('measures from the origin when the closest line point lies behind it', () => {
    expect(rayAxisDistance(ray(p(3, 3, 0), p(1, 0, 0)), A, B)).toBeCloseTo(Math.hypot(3, 1), 12);
  });

  it('handles a ray parallel to the axis, beside and inside', () => {
    expect(rayHitsCapsule(ray(p(0.7, -3, 0), p(0, 1, 0)), A, B, 0.5)).toBeNull();
    expect(rayHitsCapsule(ray(p(0.3, -3, 0), p(0, 1, 0)), A, B, 0.5)).toBeGreaterThan(2);
  });

  it('does not depend on the length of the direction', () => {
    const t1 = rayHitsCapsule(ray(p(-3, 1, 0), p(1, 0.1, 0)), A, B, 0.5);
    const t2 = rayHitsCapsule(ray(p(-3, 1, 0), p(7, 0.7, 0)), A, B, 0.5);
    expect(t1).toBeCloseTo(t2 * 7, 9);
  });

  it('works for a slanted capsule', () => {
    const t = rayHitsCapsule(ray(p(-3, 1, 1), p(1, 0, 0)), p(0, 0, 0), p(2, 2, 2), 0.3);
    expect(t).not.toBeNull();
    const q = p(-3 + t, 1, 1);
    // distance of the entry point to the segment equals the radius
    const d = p(2, 2, 2);
    const s = Math.max(0, Math.min(1, (q.x * d.x + q.y * d.y + q.z * d.z) / 12));
    expect(Math.hypot(q.x - d.x * s, q.y - d.y * s, q.z - d.z * s)).toBeCloseTo(0.3, 9);
  });
});

describe('rayAxisDistance (STA-014b)', () => {
  const A = p(0, 0, 0);
  const B = p(0, 2, 0);

  it('is the distance of the ray from the middle of a segment it crosses sideways', () => {
    expect(rayAxisDistance(ray(p(-3, 1, 0), p(1, 0, 0)), A, B)).toBeCloseTo(0, 12);
    expect(rayAxisDistance(ray(p(-3, 1, 0.4), p(1, 0, 0)), A, B)).toBeCloseTo(0.4, 12);
    expect(rayAxisDistance(ray(p(-3, 1, 0.4), p(2, 0, 0)), A, B)).toBeCloseTo(0.4, 12);
  });

  it('measures to the nearest end of the segment when the ray passes beyond it', () => {
    expect(rayAxisDistance(ray(p(-3, 3, 0), p(1, 0, 0)), A, B)).toBeCloseTo(1, 12);
    expect(rayAxisDistance(ray(p(-3, -0.5, 0.5), p(1, 0, 0)), A, B)).toBeCloseTo(
      Math.hypot(0.5, 0.5),
      12,
    );
  });

  it('does not look behind the origin of the ray', () => {
    expect(rayAxisDistance(ray(p(3, 1, 0), p(1, 0, 0)), A, B)).toBeCloseTo(3, 12);
  });

  it('measures from the origin when the closest line point lies behind it', () => {
    expect(rayAxisDistance(ray(p(3, 3, 0), p(1, 0, 0)), A, B)).toBeCloseTo(Math.hypot(3, 1), 12);
  });

  it('handles a ray parallel to the segment and a segment that is a point', () => {
    expect(rayAxisDistance(ray(p(0.3, -1, 0), p(0, 1, 0)), A, B)).toBeCloseTo(0.3, 12);
    expect(rayAxisDistance(ray(p(-3, 0, 0), p(1, 0, 0)), A, A)).toBeCloseTo(0, 12);
  });
});
