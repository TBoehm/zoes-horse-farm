// The pony rides exactly like the horse (stable concept R12, R13; STA-015): only the fence stop
// distance and the rear length differ, everything else (jump, tempo, agility) is the same sim.
import { describe, expect, it } from 'vitest';
import { ARENA, TUNING } from './tuning.js';
import { tuningForSize } from './size-tuning.js';
import { blockExtents, zoneForElement } from './jump.js';
import { createRng } from './rng.js';
import {
  DEG,
  drive,
  makeElement,
  makeSim,
  ofType,
  placeBefore,
  pressAt,
} from '../../../tests/support/sim-utils.js';

const SIZES = ['horse', 'pony'];
const HALF_LENGTH = ARENA.length / 2;
const BACK = { throttle: -1 };
const sim = (size, elements = [], opts = {}) =>
  makeSim(elements, { ...opts, tuning: tuningForSize(size) });
const rearOf = (h, tuning) => ({
  x: h.x - Math.sin(h.heading) * tuning.horse.rearLength,
  z: h.z - Math.cos(h.heading) * tuning.horse.rearLength,
});

describe('fence stop (SRT rule 24, stable R12)', () => {
  for (const size of SIZES) {
    const tuning = tuningForSize(size);

    it(`${size}: frontal at gallop stops at its radius from the fence, halt, gallop off`, () => {
      const s = sim(size);
      s.reset({ x: 0, z: 20, heading: 0, speed: 6, gallop: true });
      const { events } = drive(
        s,
        { throttle: 1, gallop: true },
        { until: (x) => x.horse.z > 30, maxT: 10 },
      );
      const all = [...events, ...drive(s, {}, { maxT: 4 }).events];
      expect(ofType(all, 'fenceStop')).toHaveLength(1);
      expect(ofType(all, 'gallopEnded')).toHaveLength(1);
      expect(s.horse.gait).toBe('halt');
      expect(s.horse.speed).toBe(0);
      expect(s.horse.z).toBeCloseTo(HALF_LENGTH - tuning.horse.radius, 2);
    });

    it(`${size}: obliquely it glides along the fence at an unchanged speed`, () => {
      const s = sim(size);
      s.reset({ x: -5, z: 30, heading: 60 * DEG, speed: 3.2 });
      const { events } = drive(s, { throttle: 0 }, { maxT: 6 });
      expect(ofType(events, 'fenceStop')).toHaveLength(0);
      expect(s.horse.z).toBeLessThanOrEqual(HALF_LENGTH - tuning.horse.radius + 1e-9);
      expect(s.horse.z).toBeGreaterThan(HALF_LENGTH - tuning.horse.radius - 0.05);
      expect(s.horse.speed).toBeCloseTo(3.2, 6);
    });

    it(`${size}: backing into the fence keeps the hindquarters at their margin and ends`, () => {
      const s = sim(size);
      s.reset({ x: 0, z: 30, heading: Math.PI });
      const { events } = drive(s, BACK, {
        maxT: 20,
        onStep: (x) =>
          expect(rearOf(x.horse, tuning).z).toBeLessThanOrEqual(
            HALF_LENGTH - tuning.horse.rearMargin + 1e-9,
          ),
      });
      expect(s.horse.speed).toBe(0);
      expect(ofType(events, 'fenceStop')).toHaveLength(0);
      expect(rearOf(s.horse, tuning).z).toBeGreaterThan(
        HALF_LENGTH - tuning.horse.rearMargin - 0.1,
      );
    });

    it(`${size}: backing into a vertical stops before the rear point enters the block`, () => {
      const v = makeElement('vertical', 0.6, { id: 'v' });
      const s = sim(size, [v]);
      s.reset({ x: 0, z: -6, heading: Math.PI });
      const ext = blockExtents(v, tuning, tuning.reinBack.rearClearance);
      drive(s, BACK, {
        maxT: 30,
        onStep: (x) => {
          const rear = rearOf(x.horse, tuning);
          expect(Math.abs(rear.z) >= ext.along - 1e-6 || Math.abs(rear.x) >= ext.across).toBe(true);
        },
      });
      expect(s.horse.speed).toBe(0);
      expect(s.horse.z).toBeLessThan(-0.5);
    });
  }

  it('the pony stops closer to the fence than the horse by the difference of the radii', () => {
    const stop = (size) => {
      const s = sim(size);
      s.reset({ x: 0, z: 20, heading: 0, speed: 6, gallop: true });
      drive(s, { throttle: 1, gallop: true }, { maxT: 10, until: (x) => x.horse.z > 30 });
      drive(s, {}, { maxT: 4 });
      return s.horse.z;
    };
    expect(stop('pony') - stop('horse')).toBeCloseTo(
      TUNING.sizes.horse.radius - TUNING.sizes.pony.radius,
      2,
    );
  });
});

describe('jumps and the same ride on open ground (R13)', () => {
  const snapshot = (h) => JSON.stringify(h);
  // the sizes differ only at the fence: compare while the horse is far from it
  const openGround = (h) => Math.abs(h.x) < 15 && Math.abs(h.z) < 28;

  it('every jump situation ends the same for both sizes, step by step', () => {
    const kinds = [
      ['cross', 0.45, 0],
      ['vertical', 0.8, 0],
      ['oxer', 0.85, 0.7],
    ];
    let steps = 0;
    for (const [kind, height, spread] of kinds) {
      for (const speed of [3.2, 5.8]) {
        const el = makeElement(kind, height, { id: 'e', spread });
        const zone = zoneForElement(el, speed, TUNING);
        const distances = [zone.center, zone.reach + 0.5, zone.lastPoint * 0.6];
        for (const dist of distances) {
          for (const angle of [0, 12, 28]) {
            for (const seed of [1, 2, 3]) {
              const sims = SIZES.map((size) => {
                const s = sim(size, [el], { rng: createRng(seed) });
                placeBefore(s, el, 12, { speed, gallop: speed > 4, angle: angle * DEG });
                return { s, press: pressAt(speed > 4 ? { gallop: true } : {}, dist) };
              });
              for (let i = 0; i < 60 * 9 && openGround(sims[0].s.horse); i++) {
                const out = sims.map(({ s, press }) => {
                  const events = s.step(1 / 60, press(s));
                  return { events: JSON.stringify(events), horse: snapshot(s.horse) };
                });
                expect(out[1]).toEqual(out[0]);
                steps++;
              }
            }
          }
        }
      }
    }
    expect(steps).toBeGreaterThan(10000);
  });

  it('ten seconds of mixed input on open ground give the same path', () => {
    const input = (t) => ({
      throttle: t < 4 ? 1 : t < 7 ? 0 : -1,
      steer: Math.sin(t * 1.7),
      gallop: t > 2 && t < 6,
    });
    const paths = SIZES.map((size) => {
      const s = sim(size);
      s.reset({ x: 0, z: -10, heading: 0 });
      const path = [];
      let t = 0;
      drive(s, () => input((t += 1 / 60)), {
        maxT: 10,
        onStep: (x) => path.push(snapshot(x.horse)),
        until: (x) => !openGround(x.horse),
      });
      return path;
    });
    expect(paths[1]).toEqual(paths[0]);
  });
});
