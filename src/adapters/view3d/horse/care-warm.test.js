// The poses of the head are solved when the stable horse is built, never in a frame of the animation
// (STA-011). This file is its own test module, so no other test has warmed the memo before.
import { describe, expect, it } from 'vitest';
import { createCareMotion, setCareWant, stepCareMotion } from './care-motion.js';
import { DT, HALT, makeStableHorse } from './care-check.js';
import { solveGoal } from './care-solve.js';

const GOALS = ['hay', 'water', 'mangerLook', 'troughLook', 'camera'];

describe('the poses of the head', () => {
  it('are ready (memoized) as soon as a stable horse exists, and a frame does not solve', () => {
    const th = makeStableHorse({ size: 'pony', seed: 4 });
    for (const goal of GOALS) {
      const t0 = performance.now();
      solveGoal('pony', goal);
      // a cold solve takes tens of ms, a lookup microseconds
      expect(performance.now() - t0, goal).toBeLessThan(5);
    }
    th.horse.setCare({ head: 'trough', eating: true });
    th.horse.emote('drink');
    for (let i = 0; i < 30; i++) {
      const t0 = performance.now();
      th.horse.update(DT, HALT);
      expect(performance.now() - t0, `frame ${i}`).toBeLessThan(20);
    }
    th.horse.dispose();
  });

  it('are handed to the care motion: it plays pointing with plain numbers and no solver', () => {
    const goals = { mangerLook: [0.4, 0, 0.1, 0], hay: [0.8, 0, 0, 0] };
    const c = createCareMotion({ size: 'horse', rng: () => 0.5, goal: (name) => goals[name] });
    setCareWant(c, { head: 'manger' });
    let out;
    for (let i = 0; i < 300; i++) out = stepCareMotion(c, DT);
    const pitch = out.neckX[0] + out.neckX[1] + out.neckX[2];
    expect(pitch).toBeCloseTo(0.4, 2);
    expect(out.headX).toBeCloseTo(0.1, 2);
  });
});
