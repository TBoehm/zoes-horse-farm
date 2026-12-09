// A knocked jump adds no penetration of the poles that stay up (rule 23, SRT-018, criterion 4):
// the hooves touch the pole that falls, but legs and tail keep out of the standing poles as well as
// in a clean jump from the same take-off. The vertices of the rendered skinned mesh are measured
// (a unit test of the pose maths alone cannot say what the IK and the joint limiter make of it).
// Oxers too: the front pole falls and the horse clears the rear pole that stays up.
import { describe, expect, it } from 'vitest';
import { rideKnocked } from '../../../../tests/support/knock-helper.js';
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

// An oxer knocked from beyond the far edge: the hind hooves trail into the rear pole (rail 1), and
// the front pole (rail 0) stays up under the forelegs: they must not go through it, and the legs
// and tail keep out of it as in the clean jump from the same take-off.
describe.each(['horse', 'pony'])(
  'oxer knocked on the rear pole: the standing front pole is kept clear (%s)',
  (size) => {
    const oxers = cases.filter((c) => c.kind === 'oxer');
    const far = [
      ['beyond the far edge', (z) => z.far + 0.2],
      ['at the reach', (z) => z.reach - 0.05],
    ];
    it.each(oxers)(
      '$name',
      (c) => {
        const bad = [];
        for (const [label, dist] of far) {
          const fallen = [];
          rideKnocked({ ...c, size, rng: KNOCKED, dist }, ({ events }) => {
            for (const e of events) if (e.type === 'railDown') fallen.push(e.rail);
          });
          // rail 1 is the rear pole: it falls, the front pole stays
          if (fallen.join() !== '1') bad.push(`${label}: rails down ${fallen.join() || 'none'}`);
          for (const b of extra(c, dist, size)) bad.push(`${label}: ${b}`);
        }
        expect(bad).toEqual([]);
      },
      300000,
    );
  },
);
