// The poses of the head are solved when the stable horse is built, never in a frame of the animation
// (STA-011). This file is its own test module, so no other test has warmed the memo before.
import { describe, expect, it, vi } from 'vitest';
import { createCareMotion, setCareWant, stepCareMotion } from './care-motion.js';
import { DT, HALT, makeStableHorse } from './care-check.js';

const GOALS = ['hay', 'water', 'mangerLook', 'troughLook', 'camera'];

// A solve is counted, not timed (timing would flake on a loaded machine): the solver memoizes, so
// every cold solve returns a result object that no earlier call returned.
const seen = vi.hoisted(() => new Set());
vi.mock('./care-solve.js', async (importOriginal) => {
  const real = await importOriginal();
  return {
    ...real,
    solveAllGoals: (size) => {
      real.solveAllGoals(size);
      for (const name of GOALS) seen.add(real.solveGoal(size, name));
    },
    solveGoal: (...args) => {
      const result = real.solveGoal(...args);
      seen.add(result);
      return result;
    },
  };
});

describe('the poses of the head', () => {
  it('are all solved when the stable horse is built, and no frame or call after that solves', () => {
    const th = makeStableHorse({ size: 'pony', seed: 4 });
    // the five poses of the pony (hay, water, mangerLook, troughLook, camera) exist now
    expect(seen.size).toBe(5);
    th.horse.setCare({ head: 'trough', eating: true });
    th.horse.emote('drink');
    for (let i = 0; i < 600; i++) th.horse.update(DT, HALT);
    th.horse.setCare({ head: 'manger' });
    th.horse.emote('nudge');
    th.horse.setCare({ head: 'camera' });
    for (let i = 0; i < 300; i++) th.horse.update(DT, HALT);
    expect(seen.size).toBe(5);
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
