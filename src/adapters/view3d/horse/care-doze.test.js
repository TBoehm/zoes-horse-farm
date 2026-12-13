// The doze and the groom of the care horse (STA-033c, R45): the head and neck low, the ears to the side, the eyes
// half shut, a hind leg rested on its toe without a hoof in the ground; the neck turned to the partner
// when it grooms. Pure motion (care-motion.js) and the model (index.js) with the real geometry.
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { createCareMotion, setCareWant, stepCareMotion } from './care-motion.js';
import { DT, HALT, hoofPoints, makeStableHorse, mouthPoint, pollLocal } from './care-check.js';
import { createRng } from '../textures.js';

const settle = (th, seconds) => {
  for (let i = 0; i < seconds * 60; i += 1) th.horse.update(DT, HALT);
};

describe('the doze of the care motion (pure)', () => {
  const step = (c, seconds) => {
    for (let i = 0; i < seconds * 60; i += 1) stepCareMotion(c, DT);
  };

  it('half closes the eyes and lets the ears hang to the side, and opens them again after', () => {
    const c = createCareMotion({ size: 'horse', rng: createRng(3), goal: null });
    step(c, 2);
    expect(c.out.lid).toBeCloseTo(0, 2);
    const ears = [...c.out.ear];
    setCareWant(c, { doze: true });
    step(c, 5);
    expect(c.out.lid).toBeGreaterThan(0.4);
    expect(c.out.lid).toBeLessThan(0.7);
    expect(c.out.ear.some((e, i) => Math.abs(e - ears[i]) > 0.05)).toBe(true);
    setCareWant(c, { doze: false });
    step(c, 5);
    expect(c.out.lid).toBeCloseTo(0, 2);
  });

  it('rests one of the two hind legs, the same one all the time', () => {
    const legs = new Set();
    for (let seed = 1; seed <= 12; seed += 1) {
      const c = createCareMotion({ size: 'horse', rng: createRng(seed), goal: null });
      setCareWant(c, { doze: true });
      step(c, 6);
      expect(c.out.leg.index).toBeGreaterThanOrEqual(2);
      legs.add(c.out.leg.index);
      const first = c.out.leg.index;
      step(c, 10);
      expect(c.out.leg.index).toBe(first);
    }
    expect([...legs].sort()).toEqual([2, 3]);
  });

  it('takes only the given fields (a groom of 0, 1 or -1)', () => {
    const c = createCareMotion({ size: 'horse', rng: createRng(1), goal: null });
    setCareWant(c, { groom: 1 });
    expect(c.want.groom).toBe(1);
    setCareWant(c, { groom: -1 });
    expect(c.want.groom).toBe(-1);
    setCareWant(c, { groom: 7 });
    expect(c.want.groom).toBe(0);
    setCareWant(c, { doze: true });
    expect(c.want.doze).toBe(true);
    expect(c.want.groom).toBe(0);
  });
});

describe('the doze and the groom of the horse model', () => {
  for (const size of ['horse', 'pony']) {
    it(`lowers the head and neck of the ${size} when it dozes, with a hind hoof resting on its toe and no hoof in the ground`, () => {
      const th = makeStableHorse({ size, seed: 5 });
      settle(th, 3);
      const standing = mouthPoint(th).y;
      const hooves = () => hoofPoints(th).map((p) => p.y);
      const lowestBefore = Math.min(...hooves());
      th.horse.setCare({ doze: true });
      settle(th, 6);
      const dozing = mouthPoint(th).y;
      // the head hangs lower by a good third of the height of the head
      expect(standing - dozing).toBeGreaterThan(0.35);
      // no hoof is below the ground, the rested hoof touches it with its toe
      const after = hooves();
      for (const y of after) expect(y).toBeGreaterThan(lowestBefore - 0.02);
      // up again
      th.horse.setCare({ doze: false });
      settle(th, 6);
      expect(Math.abs(mouthPoint(th).y - standing)).toBeLessThan(0.12);
    });
  }

  it('turns the neck to the partner when it grooms, to the left for 1 and to the right for -1', () => {
    const th = makeStableHorse({ size: 'horse', seed: 5 });
    settle(th, 3);
    const side = (groom) => {
      th.horse.setCare({ groom });
      settle(th, 5);
      const mouth = th.horse.object.worldToLocal(mouthPoint(th, new THREE.Vector3()));
      const poll = pollLocal(th);
      return mouth.x - poll.x;
    };
    const left = side(1);
    const right = side(-1);
    const none = side(0);
    expect(Math.sign(left)).toBe(-Math.sign(right));
    expect(Math.abs(left)).toBeGreaterThan(0.15);
    expect(Math.abs(right)).toBeGreaterThan(0.15);
    expect(Math.abs(none)).toBeLessThan(0.1);
  });

  it('keeps the other care postures: eating and the head at the trough still work after a doze', () => {
    const th = makeStableHorse({ size: 'horse', seed: 5 });
    th.horse.setCare({ doze: true });
    settle(th, 4);
    th.horse.setCare({ doze: false, head: 'trough' });
    settle(th, 6);
    expect(th.horse.careState()).toBeTruthy();
    expect(mouthPoint(th).y).toBeLessThan(1.3);
  });
});
