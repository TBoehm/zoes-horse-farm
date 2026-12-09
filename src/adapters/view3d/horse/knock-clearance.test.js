// A knocked jump adds no penetration of the poles that stay up (rule 23, SRT-018, criterion 4):
// the hooves touch the pole that falls, but legs and tail keep out of the standing poles as well as
// in a clean jump from the same take-off. The vertices of the rendered skinned mesh are measured
// (a unit test of the pose maths alone cannot say what the IK and the joint limiter make of it).
// Oxers too: the front pole falls and the horse clears the rear pole that stays up.
import { describe, expect, it } from 'vitest';
import { measureClearance } from '../../../../tests/support/pole-clearance.js';

// what a knocked jump may be deeper in a standing pole than the clean jump from the same take-off
const EXTRA = 0.01;
const CLEAN = () => 0.9999;
const KNOCKED = () => 0;

const cases = [
  { name: 'vertical 0.7 at 5.8 m/s', kind: 'vertical', height: 0.7, speed: 5.8 },
  { name: 'vertical 0.85 at 6.2 m/s', kind: 'vertical', height: 0.85, speed: 6.2 },
  { name: 'cross 0.45 at trot', kind: 'cross', height: 0.45, speed: 3.0 },
  { name: 'cross 0.45 at canter', kind: 'cross', height: 0.45, speed: 5.5 },
  { name: 'oxer 0.7/0.7 at 5.8 m/s', kind: 'oxer', height: 0.7, spread: 0.7, speed: 5.8 },
  { name: 'oxer 0.7/0.7 at 7.5 m/s', kind: 'oxer', height: 0.7, spread: 0.7, speed: 7.5 },
  { name: 'oxer 0.7/0.7 at 8 m/s', kind: 'oxer', height: 0.7, spread: 0.7, speed: 8 },
];
// take-off distances: the last point, the near edge, then towards the centre and the far edge
const takeoffs = [
  ['last point', (z) => z.lastPoint],
  ['near edge', (z) => z.near],
  ['between near edge and centre', (z) => (z.near + z.center) / 2],
  ['centre', (z) => z.center],
  ['between centre and far edge', (z) => (z.center + z.far) / 2],
];

function extra(c, dist, size) {
  const clean = measureClearance({ ...c, size, rng: CLEAN, dist, standing: true });
  const knocked = measureClearance({ ...c, size, rng: KNOCKED, dist, standing: true });
  const bad = [];
  for (const g of ['front', 'hind', 'tail']) {
    // deeper than the clean jump by more than EXTRA, and not within the tolerance of the pole
    if (knocked[g].v < clean[g].v - EXTRA && knocked[g].v < -EXTRA) {
      bad.push(`${g} ${knocked[g].v.toFixed(3)} (clean ${clean[g].v.toFixed(3)}) ${knocked[g].w}`);
    }
  }
  return bad;
}

describe.each(['horse', 'pony'])(
  'knocked jump: no extra penetration of standing poles (%s)',
  (size) => {
    it.each(cases)(
      '$name',
      (c) => {
        const bad = [];
        for (const [label, dist] of takeoffs) {
          for (const b of extra(c, dist, size)) bad.push(`${label}: ${b}`);
        }
        expect(bad).toEqual([]);
      },
      300000,
    );
  },
);
