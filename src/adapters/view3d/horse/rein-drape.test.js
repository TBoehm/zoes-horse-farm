// The reins of a saddled horse without a rider (the stable horse, STA-010): they rest over the neck
// like the reins of a horse standing tied, never through it. Pure geometry against the real skin.
import { describe, expect, it } from 'vitest';
import { REIN_HALF_WIDTH, reinCurve, reinDrape } from './rein-drape.js';
import { bitRingPoint, buildBodyGeometry } from './geometry.js';
import { PROFILES, restPoint } from './profile.js';
import { createSkeletonBones } from './skeleton.js';

const index = createSkeletonBones().index;

/** The skin (no hair, hooves, eyes, inner ears) of a size: positions and outward normals. */
function skinOf(profile) {
  const geo = buildBodyGeometry(index, 'high', profile);
  const { position, normal, aMat } = geo.attributes;
  const out = [];
  for (let i = 0; i < position.count; i++) {
    let sum = 0;
    for (let c = 0; c < 4; c++) sum += aMat.getComponent(i, c);
    if (sum > 0) continue;
    out.push({
      p: [position.getX(i), position.getY(i), position.getZ(i)],
      n: [normal.getX(i), normal.getY(i), normal.getZ(i)],
    });
  }
  return out;
}

/** Signed distance of a point to the nearest skin vertex along its normal (positive: outside). */
function clearance(skin, q) {
  let best = Infinity;
  let signed = Infinity;
  for (const { p, n } of skin) {
    const d = Math.hypot(q.x - p[0], q.y - p[1], q.z - p[2]);
    if (d < best) {
      best = d;
      signed = (q.x - p[0]) * n[0] + (q.y - p[1]) * n[1] + (q.z - p[2]) * n[2];
    }
  }
  return { distance: best, signed };
}

describe.each(['horse', 'pony'])('rein drape, size %s', (size) => {
  const profile = PROFILES[size];
  const skin = skinOf(profile);
  const placed = (side) =>
    reinDrape(side).map(({ point }) => {
      const [x, y, z] = restPoint(profile, point.toArray());
      return { x, y, z, isVector3: true };
    });
  const samples = (side) => reinCurve(placed(side), 60);

  it.each([1, -1])('side %i: no point of the rein lies inside the skin', (side) => {
    for (const q of samples(side)) {
      const { distance, signed } = clearance(skin, q);
      // far from the skin it is free; near it, the band (radius) must stay outside
      if (distance < 0.06) expect(signed).toBeGreaterThanOrEqual(REIN_HALF_WIDTH * 0.9);
    }
  });

  it.each([1, -1])(
    'side %i: starts at the bit ring and ends on the crest in front of the withers',
    (side) => {
      const pts = samples(side);
      const bit = restPoint(profile, bitRingPoint(side).toArray());
      expect(Math.hypot(pts[0].x - bit[0], pts[0].y - bit[1], pts[0].z - bit[2])).toBeLessThan(
        1e-6,
      );
      const end = pts[pts.length - 1];
      const { distance, signed } = clearance(skin, end);
      // on the crest: just above the neck surface, near the middle line, over the withers
      expect(signed).toBeGreaterThanOrEqual(REIN_HALF_WIDTH * 0.9);
      expect(distance).toBeLessThan(0.1);
      expect(Math.abs(end.x)).toBeLessThan(0.07);
      expect(Math.sign(end.x)).toBe(side);
    },
  );

  it.each([1, -1])('side %i: hangs in a soft loop, not a taut line', (side) => {
    const pts = samples(side);
    const a = pts[0];
    const b = pts[pts.length - 1];
    // the greatest distance of the rein below the straight line bit → crest (at equal parameter)
    let sag = 0;
    pts.forEach((q, i) => {
      const t = i / (pts.length - 1);
      sag = Math.max(sag, a.y + (b.y - a.y) * t - q.y);
    });
    expect(sag).toBeGreaterThan(0.04);
  });
});
