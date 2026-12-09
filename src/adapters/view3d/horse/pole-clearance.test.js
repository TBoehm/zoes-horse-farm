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
  { name: 'cross 0.45 at trot', kind: 'cross', height: 0.45, speed: 3.0 },
  { name: 'cross 0.45 at canter', kind: 'cross', height: 0.45, speed: 5.5 },
  { name: 'oxer 0.7/0.7 at 5.8 m/s', kind: 'oxer', height: 0.7, spread: 0.7, speed: 5.8 },
  { name: 'oxer 0.7/0.7 at 7.5 m/s', kind: 'oxer', height: 0.7, spread: 0.7, speed: 7.5 },
];

const CLEAN = () => 0.9999;
const ride = (c, share, size = 'horse') =>
  measureClearance({
    ...c,
    size,
    rng: CLEAN,
    dist: (z) => z.near + (z.far - z.near) * share,
  });

function worstOf(c, shares, size) {
  const bad = [];
  for (const share of shares) {
    const r = ride(c, share, size);
    for (const g of ['front', 'hind', 'tail']) {
      if (r[g].v < -INTRUSION) bad.push(`share ${share} ${g} ${r[g].v.toFixed(3)} (${r[g].w})`);
    }
  }
  return bad;
}

describe('clean jump: no leg or tail vertex in a standing pole (horse)', () => {
  // the forelegs of a cross at canter still touch the poles in the near quarter of the zone
  const NEAR_FREE = { 'cross 0.45 at canter': [0.5, 0.75, 1] };
  it.each(cases)(
    '$name, take-off from the near part of the zone to its far edge',
    (c) => {
      expect(worstOf(c, NEAR_FREE[c.name] ?? [0.25, 0.5, 0.75, 1])).toEqual([]);
    },
    300000,
  );

  // Known limit (SRT-018 stays open here): in the near quarter of the zone a forefoot is planted
  // under the pole by the gait and has to come up through it; the legs cannot get out of the pole
  // in the first frames of the take-off, and the forelegs are not raised in the approach because
  // a jump that is knocked there would then miss the pole (knock.test.js). These tests flip to a
  // failure when it is solved.
  it.fails(
    'cross 0.45 at trot, take-off at the near edge of the zone',
    () => {
      expect(worstOf(cases[2], [0])).toEqual([]);
    },
    300000,
  );
  it.fails(
    'cross 0.45 at canter, take-off in the near quarter of the zone',
    () => {
      expect(worstOf(cases[3], [0, 0.25])).toEqual([]);
    },
    300000,
  );
});
