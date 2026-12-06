// Knocked jumps (rule 23, SRT-016) on the real horse model: at the frame of the railDown event the
// touching hooves are at the pole, for the approaches listed in SRT-016 criterion 2 (take-off
// sweeps at 60 and 30 fps, beyond the zone, angled 20/28 deg, oxer hind contact on the front rail).
// The sim runs with the real frame time and feeds the real horse; the hooves are measured on the
// bones of the rendered model.
import { describe, expect, it } from 'vitest';
import { measureKnocked } from '../../../../tests/support/knock-helper.js';

// both sizes with the same limits (STA-009)
const SIZES = ['horse', 'pony'];

// hoof height within this of the pole top, along the jump within this of the pole (m)
const HEIGHT_TOLERANCE = 0.1;
const ALONG_TOLERANCE = 0.15;

const jumps = {
  'vertical 0.7 at gallop': { kind: 'vertical', height: 0.7, speed: 5.8 },
  'oxer 0.7/0.7 at gallop': { kind: 'oxer', height: 0.7, spread: 0.7, speed: 5.8 },
  'cross 0.45 at trot': { kind: 'cross', height: 0.45, speed: 3.0 },
  'cross 0.45 at canter': { kind: 'cross', height: 0.45, speed: 5.5 },
};

function sweep(scenario, dt, step, size, from = 0.3) {
  const bad = [];
  let rides = 0;
  for (let distance = from; distance <= 0.7001; distance += step) {
    const r = measureKnocked({ ...scenario, dt, size, dist: () => distance });
    if (r.falls.length === 0) continue; // a clean jump: nothing to check
    rides++;
    expect(r.falls).toHaveLength(1);
    for (const h of r.falls[0].hooves) {
      if (Math.abs(h.dy) > HEIGHT_TOLERANCE || Math.abs(h.dz) > ALONG_TOLERANCE) {
        bad.push(`${distance.toFixed(2)} m: dy ${h.dy.toFixed(2)}, dz ${h.dz.toFixed(2)}`);
      }
    }
  }
  return { bad, rides };
}

describe.each(SIZES)(
  'knocked jump: the hooves are at the pole at the frame it falls (take-off sweep) (%s)',
  (size) => {
    for (const [name, scenario] of Object.entries(jumps)) {
      for (const [dt, step] of [
        [1 / 60, 0.02],
        [1 / 30, 0.04],
      ]) {
        it(`${name}, take-off 0.30-0.70 m before the pole, ${Math.round(1 / dt)} fps`, () => {
          const { bad, rides } = sweep(scenario, dt, step, size);
          expect(rides).toBeGreaterThan(5);
          expect(bad).toEqual([]);
        }, 120000);
      }
    }
  },
);

describe.each(SIZES)(
  'knocked jump on an angled approach: the hoof offsets count along the jump (%s)',
  (size) => {
    const angled = {
      'vertical 0.7 at gallop': jumps['vertical 0.7 at gallop'],
      'vertical 0.85 at canter': { kind: 'vertical', height: 0.85, speed: 6.2 },
      'oxer 0.7/0.7 at canter': { kind: 'oxer', height: 0.7, spread: 0.7, speed: 5.8 },
    };
    for (const [name, scenario] of Object.entries(angled)) {
      for (const angle of [20, 28]) {
        it(`${name}, ${angle} deg: take-offs in the zone and beyond it`, () => {
          const bad = [];
          let rides = 0;
          const dists = [
            (z) => (z.center + z.near) / 2,
            (z) => z.center,
            (z) => z.far + 0.1 * (z.reach - z.far),
            (z) => z.far + 0.5 * (z.reach - z.far),
            (z) => z.far + 0.9 * (z.reach - z.far),
          ];
          for (const dist of dists) {
            const r = measureKnocked({ ...scenario, angle, size, dist });
            if (r.falls.length === 0) continue;
            rides++;
            for (const h of r.falls[0].hooves) {
              if (Math.abs(h.dy) > HEIGHT_TOLERANCE || Math.abs(h.dz) > ALONG_TOLERANCE) {
                bad.push(`dy ${h.dy.toFixed(2)}, dz ${h.dz.toFixed(2)}`);
              }
            }
          }
          expect(rides).toBeGreaterThan(2);
          expect(bad).toEqual([]);
        }, 60000);
      }
    }
  },
);

describe.each(SIZES)(
  'knocked jump: the touching hooves are at the pole, take-offs beyond the zone (%s)',
  (size) => {
    for (const [name, scenario] of Object.entries(jumps)) {
      it(`${name}: from the far edge to the reach`, () => {
        const bad = [];
        let rides = 0;
        for (const share of [0.1, 0.4, 0.7, 0.95]) {
          const r = measureKnocked({
            ...scenario,
            size,
            dist: (z) => z.far + (z.reach - z.far) * share,
          });
          if (r.falls.length === 0) continue;
          rides++;
          for (const h of r.falls[0].hooves) {
            if (Math.abs(h.dy) > HEIGHT_TOLERANCE || Math.abs(h.dz) > ALONG_TOLERANCE) {
              bad.push(`${share}: dy ${h.dy.toFixed(2)}, dz ${h.dz.toFixed(2)}`);
            }
          }
        }
        expect(rides).toBeGreaterThan(0);
        expect(bad).toEqual([]);
      }, 60000);
    }
  },
);

// Oxer, take-off between the zone centre and the far edge with some risk: the hind legs touch, and
// the rail choice (50 %) may pick the FRONT rail (rng 0), which the hind hooves reach while the
// back rail still stands 0.7 m further on (known limitation SRT-018: the held hind hoof can touch
// the standing back rail for a frame at the landing).
describe.each(SIZES)('knocked jump: oxer, hind contact on the front rail (%s)', (size) => {
  for (const [speed, angle] of [
    [5.8, 20],
    [7.5, 0],
    [8, 0],
  ]) {
    it(`oxer 0.7/0.7 at ${speed} m/s, ${angle} deg: the hind hooves are at the front pole`, () => {
      const bad = [];
      let rides = 0;
      for (const share of [0.2, 0.5, 0.8]) {
        const r = measureKnocked({
          kind: 'oxer',
          size,
          height: 0.7,
          spread: 0.7,
          speed,
          angle,
          dist: (z) => z.center + (z.far - z.center) * share,
        });
        const downs = r.events.filter((e) => e.type === 'railDown');
        if (downs.length === 0) continue;
        expect(downs).toHaveLength(1);
        expect(downs[0].rail, 'the front rail fell').toBe(0);
        rides++;
        for (const h of r.falls[0].hooves) {
          if (Math.abs(h.dy) > HEIGHT_TOLERANCE || Math.abs(h.dz) > ALONG_TOLERANCE) {
            bad.push(`${share}: dy ${h.dy.toFixed(2)}, dz ${h.dz.toFixed(2)}`);
          }
        }
      }
      expect(rides).toBeGreaterThan(0);
      expect(bad).toEqual([]);
    }, 60000);
  }
});
