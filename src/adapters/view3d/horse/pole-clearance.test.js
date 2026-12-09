// Clean jumps of the riding horse keep legs and tail out of the standing poles (rule 23, SRT-018,
// criterion 1). The vertices of the rendered skinned mesh are measured against the pole cylinders
// of the element in every frame of the jump and 30 frames after it. Why not a unit test of the
// pose maths alone: the clearance is what the IK, the joint limiter and the gait make of it on the
// real model (see clearance.test.js for the pure part).
import { describe, expect, it } from 'vitest';
import { measureClearance } from '../../../../tests/support/pole-clearance.js';

// a vertex may be at most this far inside a pole (m)
const INTRUSION = 0.01;

const cases = [
  { name: 'vertical 0.7 at 5.8 m/s', kind: 'vertical', height: 0.7, speed: 5.8 },
  { name: 'vertical 0.7 at 7.5 m/s', kind: 'vertical', height: 0.7, speed: 7.5 },
  { name: 'vertical 0.85 at 6.2 m/s', kind: 'vertical', height: 0.85, speed: 6.2 },
  { name: 'cross 0.45 at trot', kind: 'cross', height: 0.45, speed: 3.0 },
  { name: 'cross 0.45 at canter', kind: 'cross', height: 0.45, speed: 5.5 },
  { name: 'oxer 0.7/0.7 at 5.8 m/s', kind: 'oxer', height: 0.7, spread: 0.7, speed: 5.8 },
  { name: 'oxer 0.7/0.7 at 7.5 m/s', kind: 'oxer', height: 0.7, spread: 0.7, speed: 7.5 },
];

// Where the take-off is: close to the pole (m from the front pole; the part below the near edge
// of the zone is where the forefoot stands next to the pole when the jump starts), at the near
// edge of the zone and a quarter into it, then up to the far edge.
const TAKEOFFS = [
  ...[0.3, 0.35, 0.4, 0.45, 0.5, 0.55, 0.6, 0.65, 0.7].map((d) => ({
    name: `${d} m before the pole`,
    dist: () => d,
  })),
  ...[0, 0.25, 0.5, 0.75, 1].map((share) => ({
    name: share === 0 ? 'the near edge of the zone' : `${share * 100} % into the zone`,
    dist: (z) => z.near + (z.far - z.near) * share,
  })),
];

const CLEAN = () => 0.9999;
const ride = (c, take, size) => measureClearance({ ...c, size, rng: CLEAN, dist: take.dist });

function worstOf(c, takes, size) {
  const bad = [];
  for (const take of takes) {
    const r = ride(c, take, size);
    for (const g of ['front', 'hind', 'tail']) {
      if (r[g].v < -INTRUSION) bad.push(`${take.name} ${g} ${r[g].v.toFixed(3)} (${r[g].w})`);
    }
  }
  return bad;
}

describe.each(['horse', 'pony'])(
  'clean jump: no leg or tail vertex in a standing pole (%s)',
  (size) => {
    it.each(cases)(
      '$name, from close to the pole up to the far edge of the zone',
      (c) => {
        expect(worstOf(c, TAKEOFFS, size)).toEqual([]);
      },
      600000,
    );
  },
);
