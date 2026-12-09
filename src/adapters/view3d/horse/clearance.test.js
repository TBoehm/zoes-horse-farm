// The clearance of the standing poles (rule 23, SRT-018): pure geometry of the raise of a hoof.
import { describe, expect, it } from 'vitest';
import { CLEARANCE, JUMP_KEYS, clearanceRaise, hoofOfBody, hoofPoint, posesFor } from './poses.js';
import { PROFILES } from './profile.js';

const pole = (along, top = 0.7, falls = false) => ({ along, top, falls, rail: 0 });
const FULL = CLEARANCE.margin; // hoof on the ground at the pole: top + margin - 0

describe('clearanceRaise', () => {
  it('needs no raise without poles', () => {
    expect(clearanceRaise(0, 0, [], 5)).toBe(0);
  });

  it('lifts a low hoof at the pole to the pole top plus the margin', () => {
    expect(clearanceRaise(1, 0.1, [pole(1)], 0)).toBeCloseTo(0.7 + CLEARANCE.margin - 0.1, 6);
  });

  it('needs no raise when the hoof is already above the pole', () => {
    expect(clearanceRaise(1, 0.7 + FULL + 0.01, [pole(1)], 0)).toBe(0);
  });

  it('holds the full raise in the window and eases it out on both sides', () => {
    const full = clearanceRaise(1, 0, [pole(1)], 0);
    expect(clearanceRaise(1 - CLEARANCE.holdAhead, 0, [pole(1)], 0)).toBeCloseTo(full, 6);
    expect(clearanceRaise(1 + CLEARANCE.holdBack, 0, [pole(1)], 0)).toBeCloseTo(full, 6);
    // eased out: between nothing and the full raise, falling with the distance
    let last = full;
    for (let d = 0.05; d < CLEARANCE.ease; d += 0.05) {
      const r = clearanceRaise(1 + CLEARANCE.holdBack + d, 0, [pole(1)], 0);
      expect(r).toBeLessThan(last);
      expect(r).toBeGreaterThan(0);
      last = r;
    }
    expect(clearanceRaise(1 + CLEARANCE.holdBack + CLEARANCE.ease, 0, [pole(1)], 0)).toBe(0);
    expect(clearanceRaise(1 - CLEARANCE.holdAhead - CLEARANCE.ease, 0, [pole(1)], 0)).toBe(0);
  });

  it('starts earlier before the pole the faster the horse is', () => {
    const slow = clearanceRaise(0, 0, [pole(1.2)], 2);
    const fast = clearanceRaise(0, 0, [pole(1.2)], 8);
    expect(fast).toBeGreaterThan(slow);
    expect(clearanceRaise(0, 0, [pole(3)], 0)).toBe(0);
  });

  it('takes the highest need of several poles', () => {
    const r = clearanceRaise(1, 0, [pole(1, 0.45), pole(1, 0.7)], 0);
    expect(r).toBeCloseTo(0.7 + CLEARANCE.margin, 6);
  });

  it('a leg that touches the falling pole ignores it, but not the others', () => {
    const poles = [pole(1, 0.7, true), pole(1.4, 0.7, false)];
    expect(clearanceRaise(1, 0.7, [poles[0]], 0, true)).toBe(0);
    expect(clearanceRaise(1, 0.7, [poles[0]], 0, false)).toBeGreaterThan(0);
    expect(clearanceRaise(1, 0.7, poles, 0, true)).toBeGreaterThan(0);
  });
});

describe('hoofOfBody', () => {
  it('is the hoof of hoofPoint for a pose', () => {
    const set = posesFor(PROFILES.horse);
    const pose = JUMP_KEYS[3];
    for (let leg = 0; leg < 4; leg++) {
      const o = 7 + leg * 4;
      const a = hoofPoint(pose, leg, undefined, 1, set);
      const b = hoofOfBody(leg, pose[o], pose[o + 1], pose[0], pose[6], undefined, set);
      expect(b.along).toBeCloseTo(a.along, 9);
      expect(b.height).toBeCloseTo(a.height, 9);
    }
  });
});
