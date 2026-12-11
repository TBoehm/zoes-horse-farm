import { describe, expect, it } from 'vitest';
import { TUNING } from '../../../../domain/sim/tuning.js';
import {
  ORBIT_STOPS,
  nearestRound,
  nextStop,
  orbitHint,
  orbitIntent,
  pressKind,
  spotYaw,
  swipeYaw,
  turnBetween,
} from './orbit.js';

const Q = Math.PI / 2;

describe('ORBIT_STOPS', () => {
  it('are aisle side, tail, wall side and head, in this order', () => {
    expect(ORBIT_STOPS).toEqual([0, Q, Math.PI, 3 * Q]);
    expect(Object.isFrozen(ORBIT_STOPS)).toBe(true);
  });
});

describe('swipeYaw', () => {
  it('a swipe to the left makes the yaw grow, to the right makes it fall', () => {
    expect(swipeYaw(1, -100, 1000)).toBeGreaterThan(1);
    expect(swipeYaw(1, 100, 1000)).toBeLessThan(1);
  });

  it('the whole width of the free picture is half a round (the tuning value)', () => {
    expect(TUNING.stable.orbit.swipeTurn).toBe(Math.PI);
    expect(swipeYaw(0, -800, 800)).toBeCloseTo(Math.PI, 9);
    expect(swipeYaw(0, 400, 800)).toBeCloseTo(-Math.PI / 2, 9);
    expect(swipeYaw(2, -200, 800, 2)).toBeCloseTo(2.5, 9);
  });

  it('a zero or invalid width leaves the yaw as it is', () => {
    expect(swipeYaw(1.5, -50, 0)).toBe(1.5);
    expect(swipeYaw(1.5, -50, Number.NaN)).toBe(1.5);
  });
});

describe('nextStop', () => {
  it('from a view direction the left button goes on to the next one with a growing yaw', () => {
    expect(nextStop(0, -1)).toBeCloseTo(Q, 9);
    expect(nextStop(Q, -1)).toBeCloseTo(Math.PI, 9);
    expect(nextStop(3 * Q, -1)).toBeCloseTo(2 * Math.PI, 9);
  });

  it('the right button goes to the next one with a falling yaw', () => {
    expect(nextStop(0, 1)).toBeCloseTo(-Q, 9);
    expect(nextStop(Math.PI, 1)).toBeCloseTo(Q, 9);
  });

  it('between two view directions it goes to the next one in its direction', () => {
    expect(nextStop(0.3, -1)).toBeCloseTo(Q, 9);
    expect(nextStop(0.3, 1)).toBeCloseTo(0, 9);
    expect(nextStop(-0.3, 1)).toBeCloseTo(-Q, 9);
    expect(nextStop(Q + 0.3, -1)).toBeCloseTo(Math.PI, 9);
  });

  it('a camera just beside a view direction counts as standing on it', () => {
    expect(nextStop(0.04, -1)).toBeCloseTo(Q, 9);
    expect(nextStop(-0.04, -1)).toBeCloseTo(Q, 9);
    expect(nextStop(0.04, 1)).toBeCloseTo(-Q, 9);
    expect(nextStop(-0.04, 1)).toBeCloseTo(-Q, 9);
    // just outside of the margin it goes to the near one
    expect(nextStop(0.06, -1)).toBeCloseTo(Q, 9);
    expect(nextStop(0.06, 1)).toBeCloseTo(0, 9);
  });

  it('four taps to the right are once all the way round, without a jump at 2 pi', () => {
    let yaw = 0;
    for (let i = 0; i < 4; i += 1) yaw = nextStop(yaw, 1);
    expect(yaw).toBeCloseTo(-2 * Math.PI, 9);
    let left = 0;
    for (let i = 0; i < 5; i += 1) left = nextStop(left, -1);
    expect(left).toBeCloseTo(2.5 * Math.PI, 9);
  });
});

describe('nearestRound', () => {
  it('is the whole round that the yaw is nearest to', () => {
    expect(nearestRound(0.4)).toBe(0);
    expect(nearestRound(Math.PI + 0.1)).toBeCloseTo(2 * Math.PI, 9);
    expect(nearestRound(-2 * Math.PI - 0.5)).toBeCloseTo(-2 * Math.PI, 9);
  });
});

describe('pressKind', () => {
  it('a press on the horse grooms, even when it also lies on a button area', () => {
    expect(pressKind({ onHorse: true })).toBe('groom');
  });

  it('a press on a button is the button, free space may become walking around', () => {
    expect(pressKind({ onButton: true })).toBe('button');
    expect(pressKind({ onButton: true, onHorse: true })).toBe('button');
    expect(pressKind({})).toBe('orbit');
    expect(pressKind()).toBe('orbit');
  });
});

describe('orbitIntent', () => {
  const start = { x: 100, y: 100 };
  it('is pending below the minimum travel', () => {
    expect(orbitIntent(start, { x: 120, y: 105 }, 40)).toBe('pending');
    expect(orbitIntent(start, start, 40)).toBe('pending');
  });

  it('is orbit for a way that runs more across, also a slanted one', () => {
    expect(orbitIntent(start, { x: 200, y: 100 }, 40)).toBe('orbit');
    expect(orbitIntent(start, { x: 20, y: 150 }, 40)).toBe('orbit');
  });

  it('is none for a way that runs more up or down', () => {
    expect(orbitIntent(start, { x: 110, y: 200 }, 40)).toBe('none');
    expect(orbitIntent(start, { x: 100, y: 10 }, 40)).toBe('none');
    // equal across and down: not more across
    expect(orbitIntent(start, { x: 160, y: 160 }, 40)).toBe('none');
  });
});

describe('spotYaw and turnBetween', () => {
  const centre = { x: 10, z: -2 };
  it('looks from the side where the point is', () => {
    expect(spotYaw({ x: 10, z: 0 }, centre)).toBeCloseTo(0, 9);
    expect(spotYaw({ x: 12, z: -2 }, centre)).toBeCloseTo(Q, 9);
    expect(Math.abs(spotYaw({ x: 10, z: -4 }, centre))).toBeCloseTo(Math.PI, 9);
    expect(spotYaw({ x: 8, z: -2 }, centre)).toBeCloseTo(-Q, 9);
  });

  it('a point on the centre has no side: the aisle side', () => {
    expect(spotYaw({ x: 10.01, z: -2 }, centre)).toBe(0);
  });

  it('turnBetween is the short way, signed', () => {
    expect(turnBetween(0, 1)).toBeCloseTo(1, 9);
    expect(turnBetween(0, -1)).toBeCloseTo(-1, 9);
    expect(turnBetween(0.1, 2 * Math.PI - 0.1)).toBeCloseTo(-0.2, 9);
    expect(turnBetween(5 * Math.PI, 0)).toBeCloseTo(Math.PI, 9);
  });
});

describe('orbitHint', () => {
  const spot = (name, yaw, inView, dist = 0) => ({ spot: name, yaw, inView, dist });

  it('is null when the tool has no open spot', () => {
    expect(orbitHint(0, [])).toBeNull();
    expect(orbitHint(0, undefined)).toBeNull();
  });

  it('an open spot in view is the hint, the one nearest to the worked spot', () => {
    expect(orbitHint(0, [spot('legFL', 0, true, 90), spot('legHL', 0, true, 30)])).toEqual({
      spot: 'legHL',
    });
    expect(orbitHint(0, [spot('legFR', Math.PI, false), spot('legFL', 0, true, 10)])).toEqual({
      spot: 'legFL',
    });
  });

  it('without a spot in view the button with the shorter turn lights up', () => {
    // the spot lies a quarter round to the tail: the left button (yaw grows)
    expect(orbitHint(0, [spot('tail', Q, false)])).toEqual({ dir: -1 });
    expect(orbitHint(0, [spot('mane', -Q, false)])).toEqual({ dir: 1 });
    expect(orbitHint(0, [spot('legFR', 2.5, false), spot('mane', -0.5, false)])).toEqual({
      dir: 1,
    });
  });

  it('works over 2 pi and for a yaw beyond one round', () => {
    expect(orbitHint(2 * Math.PI - 0.2, [spot('tail', 0.3, false)])).toEqual({ dir: -1 });
    expect(orbitHint(-2 * Math.PI - 0.2, [spot('tail', -0.5, false)])).toEqual({ dir: 1 });
    expect(orbitHint(7 * Math.PI, [spot('a', Math.PI + 0.4, false)])).toEqual({ dir: -1 });
  });

  it('two ways that are equally long take the right button', () => {
    expect(orbitHint(0, [spot('a', Q, false), spot('b', -Q, false)])).toEqual({ dir: 1 });
    // exactly opposite: the way is a half round both ways
    expect(orbitHint(0, [spot('a', Math.PI, false)])).toEqual({ dir: -1 });
    expect(orbitHint(0, [spot('a', Math.PI, false), spot('b', -Math.PI + 0.02, false)])).toEqual({
      dir: 1,
    });
  });
});
