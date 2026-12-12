import { describe, expect, it } from 'vitest';
import { COURSES } from '../course/courses.js';
import { allowedTime } from '../course/scoring.js';
import { selfMinSpeed, speedBand, takeoffRisk, zoneForElement } from './jump.js';
import { tuningForBoost } from './boost-tuning.js';
import { tuningForSize } from './size-tuning.js';
import { TUNING } from './tuning.js';

const B = TUNING.boost;
const allElements = COURSES.flatMap((c) => c.obstacles.flatMap((o) => o.elements));
const BASES = { horse: TUNING, pony: tuningForSize('pony') };

describe('boost values in tuning.js (R47)', () => {
  it('has exactly the three values', () => {
    expect(Object.keys(B).sort()).toEqual(['accelFactor', 'extraClearanceM', 'speedFactor']);
  });

  it('the speed and acceleration factors are +5 to +15 %, the guide value is +10 %', () => {
    expect(B.speedFactor).toBeGreaterThanOrEqual(1.05);
    expect(B.speedFactor).toBeLessThanOrEqual(1.15);
    expect(B.accelFactor).toBeGreaterThanOrEqual(1.05);
    expect(B.accelFactor).toBeLessThanOrEqual(1.15);
    expect(B.speedFactor).toBe(1.1);
    expect(B.accelFactor).toBe(1.1);
  });

  it('the extra height of a jump and the hop is 0.15 to 0.20 m, the guide value is 0.18 m', () => {
    expect(B.extraClearanceM).toBeGreaterThanOrEqual(0.15);
    expect(B.extraClearanceM).toBeLessThanOrEqual(0.2);
    expect(B.extraClearanceM).toBe(0.18);
  });

  it('the plain tuning does not scale the target speed range', () => {
    expect(TUNING.jump.speedBand.scale).toBe(1);
  });
});

describe('tuningForBoost', () => {
  it.each(Object.keys(BASES))('%s: raises exactly the speeds and the acceleration', (size) => {
    const base = BASES[size];
    const t = tuningForBoost(base);
    for (const key of ['trotMedium', 'trotMax', 'canterMedium', 'canterMax']) {
      expect(t.speeds[key]).toBeCloseTo(base.speeds[key] * B.speedFactor, 9);
    }
    expect(t.control.speedUp).toBeCloseTo(base.control.speedUp * B.accelFactor, 9);
    expect(t.control.canterDepart).toBeCloseTo(base.control.canterDepart * B.accelFactor, 9);
  });

  it.each(Object.keys(BASES))('%s: keeps the gait limits, agility and braking', (size) => {
    const base = BASES[size];
    const t = tuningForBoost(base);
    for (const key of ['haltBelow', 'walkMax', 'trotMin', 'canterMin']) {
      expect(t.speeds[key]).toBe(base.speeds[key]);
    }
    const { speedUp, canterDepart, ...others } = t.control;
    const { speedUp: _a, canterDepart: _b, ...baseOthers } = base.control;
    expect(others).toEqual(baseOthers);
    expect(t.reinBack).toBe(base.reinBack);
    expect(t.refusal).toBe(base.refusal);
    expect(t.scoring).toBe(base.scoring);
    expect(t.horse).toBe(base.horse);
    expect(speedUp).toBeGreaterThan(0);
    expect(canterDepart).toBeGreaterThan(0);
  });

  it('keeps the trot below the canter minimum (the gaits stay apart)', () => {
    const t = tuningForBoost();
    expect(t.speeds.trotMax).toBeLessThan(t.speeds.canterMin);
  });

  it.each(Object.keys(BASES))('%s: lifts a clean jump and the hop by the extra height', (size) => {
    const base = BASES[size];
    const t = tuningForBoost(base);
    expect(t.jump.flight.clearance).toBeCloseTo(base.jump.flight.clearance + B.extraClearanceM, 9);
    expect(t.jump.hop.height).toBeCloseTo(base.jump.hop.height + B.extraClearanceM, 9);
    // a knocked jump touches the pole as before (R47)
    expect(t.jump.flight.knockClearance).toBe(base.jump.flight.knockClearance);
    expect(t.jump.hop.duration).toBe(base.jump.hop.duration);
  });

  it.each(Object.keys(BASES))('%s: scales the target speed range by the speed factor', (size) => {
    expect(tuningForBoost(BASES[size]).jump.speedBand.scale).toBe(B.speedFactor);
  });

  it('shares zone, window, risk, refusal and the other jump blocks as the very same objects', () => {
    const base = TUNING;
    const t = tuningForBoost(base);
    for (const key of Object.keys(base.jump)) {
      if (['flight', 'hop', 'speedBand'].includes(key)) continue;
      expect(t.jump[key], key).toBe(base.jump[key]);
    }
    expect(t.jump.zone).toBe(base.jump.zone);
    expect(t.jump.window).toBe(base.jump.window);
    expect(t.jump.risk).toBe(base.jump.risk);
    expect(t.refusal).toBe(base.refusal);
    expect(t.course).toBe(base.course);
    expect(t.sizes).toBe(base.sizes);
  });

  it('keeps the length-dependent distances of the pony', () => {
    const t = tuningForBoost(tuningForSize('pony'));
    expect(t.horse.radius).toBe(TUNING.sizes.pony.radius);
    expect(t.horse.rearLength).toBe(TUNING.sizes.pony.rearLength);
  });

  it('does not change its base and freezes the result', () => {
    const before = JSON.stringify(TUNING);
    const t = tuningForBoost();
    expect(JSON.stringify(TUNING)).toBe(before);
    for (const part of [t, t.speeds, t.control, t.jump, t.jump.flight, t.jump.hop]) {
      expect(Object.isFrozen(part)).toBe(true);
    }
  });
});

describe('target speed range with concentrate feed (R47, decision A1)', () => {
  it.each(Object.keys(BASES))(
    '%s: every element of every course scales by the speed factor',
    (size) => {
      const base = BASES[size];
      const boosted = tuningForBoost(base);
      const f = B.speedFactor;
      expect(allElements.length).toBeGreaterThan(20);
      for (const el of allElements) {
        const plain = speedBand(el, base);
        const band = speedBand(el, boosted);
        expect(band.min, `${el.id} min`).toBeCloseTo(f * plain.min, 9);
        expect(band.max, `${el.id} max`).toBeCloseTo(f * plain.max, 9);
        expect(selfMinSpeed(el, boosted), `${el.id} self`).toBeCloseTo(
          f * selfMinSpeed(el, base),
          9,
        );
        expect(band.max).toBeLessThanOrEqual(boosted.speeds.canterMax + 1e-9);
      }
    },
  );

  it('the same share of the band and the same distance to the zone give the same risk', () => {
    const boosted = tuningForBoost();
    for (const el of allElements) {
      const plain = speedBand(el, TUNING);
      const band = speedBand(el, boosted);
      for (const share of [0, 0.5, 1]) {
        const speed = plain.min + share * (plain.max - plain.min);
        const speedBoosted = band.min + share * (band.max - band.min);
        const zone = zoneForElement(el, speed, TUNING);
        const zoneBoosted = zoneForElement(el, speedBoosted, boosted);
        // a take-off in the zone, one in front of it and one behind it: the same distance to it
        const spots = [
          [zone.center, zoneBoosted.center],
          [zone.near - 0.3, zoneBoosted.near - 0.3],
          [zone.far + 0.3, zoneBoosted.far + 0.3],
        ];
        for (const [d, dBoosted] of spots) {
          const at = { gait: 'canter', angle: 0.05 };
          const risk = takeoffRisk(el, { ...at, speed, distance: d }, TUNING);
          const riskBoosted = takeoffRisk(
            el,
            { ...at, speed: speedBoosted, distance: dBoosted },
            boosted,
          );
          expect(riskBoosted, `${el.id} share ${share}`).toBeCloseTo(risk, 9);
        }
      }
    }
  });

  it('zone, window, risk and refusal are the same objects with and without concentrate feed', () => {
    const boosted = tuningForBoost();
    expect(boosted.jump.zone).toBe(TUNING.jump.zone);
    expect(boosted.jump.window).toBe(TUNING.jump.window);
    expect(boosted.jump.risk).toBe(TUNING.jump.risk);
    expect(boosted.refusal).toBe(TUNING.refusal);
  });

  it('a boosted horse above the target range still knocks more often, as before', () => {
    const boosted = tuningForBoost();
    for (const el of allElements) {
      const band = speedBand(el, boosted);
      const zone = zoneForElement(el, band.max + 1, boosted);
      const at = { gait: 'canter', angle: 0, distance: zone.center };
      expect(takeoffRisk(el, { ...at, speed: band.max + 1 }, boosted)).toBeGreaterThan(
        takeoffRisk(el, { ...at, speed: band.max }, boosted),
      );
    }
  });
});

describe('allowed time stays the same (R47, SRT-R34)', () => {
  it('every course gets the same number from the plain tuning, whatever the unit uses', () => {
    for (const course of COURSES) {
      const plain = allowedTime(course);
      expect(course.allowedTimeS).toBe(plain);
      // the stored time never reads the (boosted) values of a riding unit
      const reference =
        course.pace === 'trot'
          ? tuningForBoost().speeds.trotMedium
          : tuningForBoost().speeds.canterMedium;
      expect(allowedTime(course, reference)).toBeLessThanOrEqual(plain);
    }
  });
});
