import { describe, expect, it } from 'vitest';
import { JUMP_KEYS, LEG_OFFSET, POSE_KEYS, posesFor, STOP_POSE } from './poses.js';
import { PROFILES } from './profile.js';

describe('posesFor', () => {
  const PIVOT = POSE_KEYS.indexOf('pivot');
  const legDz = (leg) => LEG_OFFSET + leg * 4;
  const legDy = (leg) => LEG_OFFSET + leg * 4 + 1;

  it('gives the horse its module constants themselves', () => {
    const set = posesFor(PROFILES.horse);
    expect(set.jumpKeys).toBe(JUMP_KEYS);
    expect(set.stopPose).toBe(STOP_POSE);
    expect(posesFor()).toBe(set);
  });

  it('scales the pony offsets by body length and leg height, angles stay', () => {
    const horse = posesFor(PROFILES.horse);
    const pony = posesFor(PROFILES.pony);
    const sz = pony.restZ[0] / horse.restZ[0];
    const len = PROFILES.pony.legScale;
    expect(sz).not.toBe(1);
    [...JUMP_KEYS.keys()].forEach((k) => {
      const a = JUMP_KEYS[k];
      const b = pony.jumpKeys[k];
      expect(b[PIVOT]).toBeCloseTo(a[PIVOT] * sz, 12);
      for (let leg = 0; leg < 4; leg++) {
        expect(b[legDz(leg)]).toBeCloseTo(a[legDz(leg)] * sz, 12);
        expect(b[legDy(leg)]).toBeCloseTo(a[legDy(leg)] * len, 12);
        expect(b[legDz(leg) + 2]).toBe(a[legDz(leg) + 2]);
        expect(b[legDz(leg) + 3]).toBe(a[legDz(leg) + 3]);
      }
      POSE_KEYS.forEach((name, i) => {
        if (name !== 'pivot') expect(b[i]).toBe(a[i]);
      });
    });
    expect(pony.stopPose[legDy(0)]).toBeCloseTo(STOP_POSE[legDy(0)] * len, 12);
    expect(pony.stopPose[PIVOT]).toBeCloseTo(STOP_POSE[PIVOT] * sz, 12);
    expect(pony.originZ).toBe(pony.restZ[0]);
    expect(pony.reachMin.front).toBeCloseTo(horse.reachMin.front * len, 12);
    expect(pony.reachMin.hind).toBeCloseTo(horse.reachMin.hind * len, 12);
    expect(posesFor(PROFILES.pony)).toBe(pony);
  });

  it('hindLift raises only the hind hooves of the flight keys 3 to 5', () => {
    const base = posesFor(PROFILES.pony);
    const lifted = posesFor({ ...PROFILES.pony, jump: { hindLift: 0.05 } });
    JUMP_KEYS.forEach((_, k) => {
      for (let leg = 0; leg < 4; leg++) {
        const want = base.jumpKeys[k][legDy(leg)] + (leg >= 2 && k >= 3 && k <= 5 ? 0.05 : 0);
        expect(lifted.jumpKeys[k][legDy(leg)]).toBeCloseTo(want, 12);
      }
    });
  });
});
