// The reins of a saddled horse without a rider (the stable horse, STA-010): they rest over the neck
// like the reins of a horse standing tied, never through it. Pure geometry against the real skin.
import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { REIN_HALF_WIDTH, reinCurve, reinDrape } from './rein-drape.js';
import { bitRingPoint, buildBodyGeometry } from './geometry.js';
import { PROFILES, restPoint } from './profile.js';
import { createReins } from './reins.js';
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
      return new THREE.Vector3(x, y, z);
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
      // in front of the withers: the end lies forward (z) of the withers joint
      expect(end.z).toBeGreaterThan(profile.rest.spineFront[2]);
    },
  );

  it.each([1, -1])('side %i: the resting point keeps clear of the mane (STA-010)', (side) => {
    const maneBones = [1, 2, 3, 4, 5].map((i) => index[`mane${i}`]);
    const { position, skinIndex, skinWeight } = buildBodyGeometry(
      index,
      'high',
      profile,
    ).attributes;
    const mane = [];
    for (let i = 0; i < position.count; i++) {
      let w = 0;
      for (let c = 0; c < 4; c++) {
        if (maneBones.includes(skinIndex.getComponent(i, c))) w += skinWeight.getComponent(i, c);
      }
      if (w > 0.5)
        mane.push(new THREE.Vector3(position.getX(i), position.getY(i), position.getZ(i)));
    }
    expect(mane.length).toBeGreaterThan(100);
    const end = placed(side).at(-1);
    const nearest = Math.min(...mane.map((m) => m.distanceTo(end)));
    expect(nearest).toBeGreaterThanOrEqual(0.05);
  });

  // STA-010: the drawn rings (not the fine curve) must be spaced by arc length, else the loop of
  // the hanging rein is cut into a V instead of a U.
  it.each([1, -1])('side %i: the drawn rings are evenly spaced along the rein', (side) => {
    const reins = createReins();
    reins.setReinPath(0, placed(side));
    const pos = reins.mesh.geometry.attributes.position.array;
    const SIDES = 4;
    const SEG = pos.length / 3 / SIDES / 2 - 1;
    const ring = (i) => {
      const c = new THREE.Vector3();
      for (let j = 0; j < SIDES; j++) {
        const k = (i * SIDES + j) * 3;
        c.add(new THREE.Vector3(pos[k], pos[k + 1], pos[k + 2]));
      }
      return c.divideScalar(SIDES);
    };
    const steps = [];
    for (let i = 0; i < SEG; i++) steps.push(ring(i).distanceTo(ring(i + 1)));
    expect(Math.max(...steps) / Math.min(...steps)).toBeLessThan(1.1);
    reins.dispose();
  });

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
