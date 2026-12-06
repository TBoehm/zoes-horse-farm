import { describe, expect, it } from 'vitest';
import {
  FOLLOW_HEADING_MAX_RATE,
  FOLLOW_HEADING_STIFFNESS,
  followFraming,
  followHeading,
  RIDER_HEADING_STIFFNESS,
} from './camera-math.js';
import { TUNING } from '../../domain/sim/tuning.js';
import { wrapAngle } from '../../domain/sim/geometry.js';
import { SADDLE_SEAT } from './horse/anatomy.js';
import { profileFor } from './horse/profile.js';

const DT = 1 / 60;

describe('followHeading (calm camera heading)', () => {
  it('moves towards the target without overshooting', () => {
    let h = 0;
    for (let i = 0; i < 120; i++) {
      h = followHeading(h, 1, 4, DT);
      expect(h).toBeGreaterThanOrEqual(0);
      expect(h).toBeLessThanOrEqual(1);
    }
    expect(h).toBeGreaterThan(0.99);
  });

  it('takes the short way around the circle (wrap at ±π)', () => {
    const h = followHeading(Math.PI - 0.05, -Math.PI + 0.05, 4, DT);
    // continues over +π instead of swinging back through 0
    expect(Math.abs(h)).toBeGreaterThan(Math.PI - 0.05);
  });

  it('keeps the result in (−π, π]', () => {
    let h = Math.PI - 0.01;
    for (let i = 0; i < 30; i++) {
      h = followHeading(h, -Math.PI + 0.3, 4, DT);
      expect(Math.abs(h)).toBeLessThanOrEqual(Math.PI + 1e-9);
    }
  });

  it('does not move at all when already on target or with dt = 0', () => {
    expect(followHeading(0.7, 0.7, 4, DT)).toBeCloseTo(0.7, 12);
    expect(followHeading(0.2, 1.5, 4, 0)).toBeCloseTo(0.2, 12);
  });

  it('limits the camera swing rate to maxRate (rad/s) on big heading jumps', () => {
    const h = followHeading(0, 2, 4, DT, 1.5);
    expect(Math.abs(h)).toBeLessThanOrEqual(1.5 * DT + 1e-12);
  });
});

describe('camera heading constants (SRT-009: on-the-spot turns)', () => {
  const MAX_TURN = TUNING.control.turnInPlace; // fastest the player can turn the horse (rad/s)

  /** Holds a constant turn rate for `seconds` and returns the largest lag (rad) seen. */
  function maxLag(turnRate, seconds, stiffness, maxRate) {
    let horse = 0;
    let cam = 0;
    let worst = 0;
    for (let i = 0; i < Math.round(seconds / DT); i++) {
      horse = wrapAngle(horse + turnRate * DT);
      cam = followHeading(cam, horse, stiffness, DT, maxRate);
      worst = Math.max(worst, Math.abs(wrapAngle(horse - cam)));
    }
    return worst;
  }

  it('the follow camera keeps up with the fastest turn: the lag stays bounded for 20 s', () => {
    const steady = MAX_TURN / FOLLOW_HEADING_STIFFNESS;
    const lag = maxLag(MAX_TURN, 20, FOLLOW_HEADING_STIFFNESS, FOLLOW_HEADING_MAX_RATE);
    // near the steady-state value of an exponential follower, never a whole turn behind
    expect(lag).toBeLessThan(steady * 1.1);
    expect(lag).toBeLessThan((60 * Math.PI) / 180);
  });

  it('the rider view keeps up with the fastest turn too', () => {
    const steady = MAX_TURN / RIDER_HEADING_STIFFNESS;
    expect(maxLag(MAX_TURN, 20, RIDER_HEADING_STIFFNESS, Infinity)).toBeLessThan(steady * 1.1);
  });

  it('the swing-rate cap lies safely above the fastest player turn', () => {
    expect(FOLLOW_HEADING_MAX_RATE).toBeGreaterThan(MAX_TURN * 1.1);
  });

  it('still limits the swing on a sudden big heading jump', () => {
    const h = followHeading(0, Math.PI, FOLLOW_HEADING_STIFFNESS, DT, FOLLOW_HEADING_MAX_RATE);
    expect(Math.abs(h)).toBeLessThanOrEqual(FOLLOW_HEADING_MAX_RATE * DT + 1e-12);
  });
});

describe('followFraming (default camera per horse size, STA-015)', () => {
  it('is the unchanged framing of the riding horse', () => {
    expect(followFraming('horse')).toEqual({
      back: 7.5,
      height: 3.6,
      lookAhead: 6,
      lookHeight: 1.1,
      stiffness: 5,
    });
  });

  it('lowers only height and look height of the pony by its lower seat', () => {
    const horse = followFraming('horse');
    const pony = followFraming('pony');
    const drop = SADDLE_SEAT[1] - profileFor('pony').seat[1];
    expect(drop).toBeGreaterThan(0.2);
    expect(pony.height).toBeCloseTo(horse.height - drop, 9);
    expect(pony.lookHeight).toBeCloseTo(horse.lookHeight - drop, 9);
    expect(pony.back).toBe(horse.back);
    expect(pony.lookAhead).toBe(horse.lookAhead);
    expect(pony.stiffness).toBe(horse.stiffness);
  });

  it('treats unknown sizes as the horse and returns frozen objects', () => {
    expect(followFraming('unicorn')).toBe(followFraming('horse'));
    expect(followFraming(undefined)).toBe(followFraming('horse'));
    expect(Object.isFrozen(followFraming('horse'))).toBe(true);
    expect(Object.isFrozen(followFraming('pony'))).toBe(true);
  });
});
