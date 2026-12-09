// A take-off from close to the pole with a knock number near the take-off risk (rule 23, rule 18,
// SRT-018). The knock number is rolled in the approach; the forefeet are kept off the pole while a
// take-off a little closer would still be clean. Where the number lies between the risk at the
// place where the forefoot was set down and the risk at the take-off, the two outcomes meet: a
// clean jump must still keep out of the poles (at most 1 cm of intrusion), a knock must still bring
// at least one touching hoof to the pole at the frame of the fall (0.15 m along, 0.1 m in height, as
// in knock.test.js; the stricter bar, every touching hoof, is not met by the forefoot that was held
// back). Why not a unit test: it is the interplay of the sim, the stride
// limit and the rendered legs.
import { describe, expect, it } from 'vitest';
import { takeoffRisk, zoneForElement } from '../../../domain/sim/jump.js';
import { TUNING } from '../../../domain/sim/tuning.js';
import { makeElement } from '../../../../tests/support/sim-utils.js';
import { measureKnocked } from '../../../../tests/support/knock-helper.js';
import { measureClearance } from '../../../../tests/support/pole-clearance.js';

const HEIGHT_TOLERANCE = 0.1;
const ALONG_TOLERANCE = 0.15;
const INTRUSION = 0.01;
const ROLLS = 25;

// The first draw of the sim is the knock number; the rail choice and anything else get 0.5.
const rollOf = (u) => {
  let n = 0;
  return () => (n++ === 0 ? u : 0.5);
};

const absolute = () => [0.32, 0.37, 0.42, 0.47];
const belowNear = (z) =>
  [0.4, 0.25, 0.1].map((below) => Math.max(z.lastPoint + 0.02, z.near - below));
const cases = [
  ['vertical 0.7 at 5.8 m/s', { kind: 'vertical', height: 0.7, speed: 5.8 }, absolute],
  ['vertical 0.85 at 6.2 m/s', { kind: 'vertical', height: 0.85, speed: 6.2 }, absolute],
  ['oxer 0.7/0.7 at 5.8 m/s', { kind: 'oxer', height: 0.7, spread: 0.7, speed: 5.8 }, absolute],
  ['cross 0.45 at trot (3 m/s)', { kind: 'cross', height: 0.45, speed: 3 }, belowNear],
  // the horse is not asked to jump: it jumps by itself at the last take-off point (higher risk)
  ['vertical 0.7 at 5.8 m/s, self-jump', { kind: 'vertical', height: 0.7, speed: 5.8 }, null],
];

describe.each(['horse', 'pony'])(
  'borderline knock number, take-off below the near edge (%s)',
  (size) => {
    it.each(cases)(
      '%s: every outcome is a clean pass or a knock that reaches the pole',
      (_name, scenario, takeoffs) => {
        const el = makeElement(scenario.kind, scenario.height, { spread: scenario.spread || 0 });
        const z = zoneForElement(el, scenario.speed, TUNING);
        const self = takeoffs === null;
        const gait = scenario.speed > 4.5 ? 'canter' : 'trot';
        const riskAt = (d) =>
          takeoffRisk(el, { gait, speed: scenario.speed, distance: d, angle: 0, self }, TUNING);
        // from a roll of 0 up to a little above the risk at the last take-off point
        const uMax = Math.min(0.999, riskAt(z.lastPoint) * 1.05);
        // a self-jump is never pressed: the take-off is at the last point
        const spots = self
          ? [{ label: 'self-jump', dist: () => -5 }]
          : takeoffs(z).map((d) => ({ label: `take-off ${d.toFixed(2)} m`, dist: () => d }));
        const bad = [];
        let clean = 0;
        let knocks = 0;
        for (const spot of spots) {
          for (let i = 0; i < ROLLS; i++) {
            const u = (uMax * (i + 0.5)) / ROLLS;
            const label = `${spot.label}, roll ${u.toFixed(3)}`;
            const k = measureKnocked({ ...scenario, size, rng: rollOf(u), dist: spot.dist });
            if (k.falls.length) {
              knocks++;
              // at the frame of the fall at least one touching hoof is at the pole, within the
              // tolerances of knock.test.js
              const touch = k.falls[0].hooves.some(
                (h) => Math.abs(h.dy) <= HEIGHT_TOLERANCE && Math.abs(h.dz) <= ALONG_TOLERANCE,
              );
              if (!touch) bad.push(`${label}: knock misses the pole`);
            } else {
              clean++;
              const c = measureClearance({ ...scenario, size, rng: rollOf(u), dist: spot.dist });
              for (const g of ['front', 'hind', 'tail']) {
                if (c[g].v < -INTRUSION)
                  bad.push(`${label}: ${g} ${c[g].v.toFixed(3)} (${c[g].w})`);
              }
            }
          }
        }
        expect(bad).toEqual([]);
        // both outcomes occur, so the sweep really crosses the border
        expect(clean).toBeGreaterThan(0);
        expect(knocks).toBeGreaterThan(0);
      },
      600000,
    );
  },
);
