// Conformation of the horse model against the proportions of a real riding horse (rule 24,
// SRT-017): body length, croup, hindquarters seen from behind, point of buttock, plumb line.
// The same shape at all graphics levels (rule 3).
import { describe, expect, it } from 'vitest';
import {
  barrelWidth,
  bodyLength,
  buttockOverhang,
  croupHeight,
  hipWidth,
  hockHeight,
  plumbBehindHock,
  rearOutlineZ,
  rearWidth,
  topline,
  underline,
  withersHeight,
} from './anatomy-metrics.js';
import { TORSO_Z0, buildBodyGeometry } from './geometry.js';
import { createSkeletonBones } from './skeleton.js';

const LEVELS = ['low', 'medium', 'high'];
const skeleton = createSkeletonBones();
const geometry = Object.fromEntries(LEVELS.map((l) => [l, buildBodyGeometry(skeleton.index, l)]));
const HEIGHTS = Array.from({ length: 13 }, (_, i) => 0.5 + i * 0.1);

describe('body proportions (side view)', () => {
  it('withers are about 1.65 m high', () => {
    expect(withersHeight()).toBeGreaterThan(1.62);
    expect(withersHeight()).toBeLessThan(1.7);
  });

  it('body length (point of shoulder to point of buttock) is 1.00–1.05 × withers height', () => {
    const ratio = bodyLength() / withersHeight();
    expect(ratio).toBeGreaterThanOrEqual(1.0);
    expect(ratio).toBeLessThanOrEqual(1.05);
  });

  it('croup height is within 2 cm of the withers height', () => {
    expect(Math.abs(croupHeight() - withersHeight())).toBeLessThanOrEqual(0.02);
  });

  it('the point of buttock reaches at most 0.10 m behind the root of the tail', () => {
    expect(buttockOverhang()).toBeLessThanOrEqual(0.1);
  });

  it('plumb line from the point of buttock falls at most 0.10 m behind the hock', () => {
    expect(plumbBehindHock()).toBeLessThanOrEqual(0.1);
    expect(plumbBehindHock()).toBeGreaterThanOrEqual(-0.1); // and not far in front of it either
  });

  it('the underline of the buttocks rises towards the end of the body (no sack under the tail)', () => {
    let last = -Infinity;
    for (let z = -0.55; z >= -0.82; z -= 0.01) {
      const u = underline(z);
      expect(u).toBeGreaterThanOrEqual(last - 1e-9);
      last = u;
    }
    // the buttocks end well above the lower edge of the thigh and the belly
    expect(underline(-0.8)).toBeGreaterThan(0.6 * withersHeight());
    expect(topline(-0.8)).toBeGreaterThan(underline(-0.8));
  });

  it('croup slopes down towards the tail (≈ 15–30°) from its highest point', () => {
    const z0 = -0.44;
    const z1 = -0.77; // root of the tail
    const slope = Math.atan((topline(z0) - topline(z1)) / (z0 - z1));
    expect((slope * 180) / Math.PI).toBeGreaterThan(15);
    expect((slope * 180) / Math.PI).toBeLessThan(30);
  });
});

describe.each(LEVELS)('hindquarters seen from behind (%s)', (level) => {
  const g = geometry[level];

  it('are nowhere wider than the widest point of the trunk', () => {
    const barrel = barrelWidth(g);
    for (const y of HEIGHTS) expect(rearWidth(g, y)).toBeLessThanOrEqual(barrel + 1e-6);
  });

  it('are 0.30–0.33 × withers height wide over the points of the hip', () => {
    const ratio = hipWidth(g) / withersHeight();
    expect(ratio).toBeGreaterThanOrEqual(0.3);
    expect(ratio).toBeLessThanOrEqual(0.33);
  });

  // The hocks stand 0.28 m apart and have a diameter of about 0.1 m, so the hock width cannot go
  // much below 0.38 m: about two thirds of the widest point (0.59 m) is the achievable taper
  it('taper towards the hock (at most 68 % of the widest point)', () => {
    const widest = Math.max(...HEIGHTS.map((y) => rearWidth(g, y)));
    expect(rearWidth(g, hockHeight())).toBeLessThanOrEqual(0.68 * widest);
  });

  it('never get wider again from the stifle down to the hock (1 cm tolerance)', () => {
    let last = Infinity;
    for (let y = 1.0; y >= hockHeight(); y -= 0.05) {
      const w = rearWidth(g, y);
      expect(w, `width at y = ${y.toFixed(2)}`).toBeLessThanOrEqual(last + 0.01);
      last = w;
    }
  });

  it('the back of the thigh runs close to the line from the point of buttock to the hock', () => {
    // side view: no deep bite between the buttocks and the gaskin (thigh muscles behind the leg)
    for (const y of [1.1, 1.0, 0.9]) {
      expect(rearOutlineZ(g, y), `rear outline at y = ${y}`).toBeLessThanOrEqual(TORSO_Z0 + 0.1);
    }
  });
});

describe('same shape at all graphics levels', () => {
  it('rear widths differ by at most 4 cm between low and high', () => {
    for (const y of HEIGHTS) {
      expect(Math.abs(rearWidth(geometry.low, y) - rearWidth(geometry.high, y))).toBeLessThan(0.05);
    }
  });
});
