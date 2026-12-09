// A take-off from close to the pole with a knock number near the take-off risk (rule 23, rule 18,
// SRT-018). The knock number is rolled in the approach; the forefeet are kept off the pole while a
// take-off a little closer would still be clean. Where the number lies between the risk at the
// place where the forefoot was set down and the risk at the take-off, the two outcomes meet: a
// clean jump must still keep out of the poles, a knock must still bring the hooves to the pole
// (tolerances as in knock.test.js). Why not a unit test: it is the interplay of the sim, the stride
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

const cases = [
  ['vertical 0.7 at 5.8 m/s', { kind: 'vertical', height: 0.7, speed: 5.8 }],
  ['oxer 0.7/0.7 at 5.8 m/s', { kind: 'oxer', height: 0.7, spread: 0.7, speed: 5.8 }],
];

describe.each(['horse', 'pony'])(
  'borderline knock number, take-off below the near edge (%s)',
  (size) => {
    it.each(cases)(
      '%s: every outcome is a clean pass or a knock that reaches the pole',
      (_name, scenario) => {
        const el = makeElement(scenario.kind, scenario.height, { spread: scenario.spread || 0 });
        const z = zoneForElement(el, scenario.speed, TUNING);
        const riskAt = (d) =>
          takeoffRisk(el, { gait: 'canter', speed: scenario.speed, distance: d, angle: 0 }, TUNING);
        // from a roll of 0 up to a little above the risk at the last take-off point
        const uMax = Math.min(0.999, riskAt(z.lastPoint) * 1.05);
        const bad = [];
        let clean = 0;
        let knocks = 0;
        for (const d of [0.32, 0.37, 0.42, 0.47]) {
          for (let i = 0; i < ROLLS; i++) {
            const u = (uMax * (i + 0.5)) / ROLLS;
            const label = `take-off ${d} m, roll ${u.toFixed(3)}`;
            const k = measureKnocked({ ...scenario, size, rng: rollOf(u), dist: () => d });
            if (k.falls.length) {
              knocks++;
              const far = k.falls[0].hooves.some(
                (h) => Math.abs(h.dy) > HEIGHT_TOLERANCE || Math.abs(h.dz) > ALONG_TOLERANCE,
              );
              if (far) bad.push(`${label}: knock misses the pole`);
            } else {
              clean++;
              const c = measureClearance({ ...scenario, size, rng: rollOf(u), dist: () => d });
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
