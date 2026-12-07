// The calm tier does no care motion at all (STA-011, A38): the step function of the care motion is not
// called for a calm horse, however often setCare and emote are called.
import { describe, expect, it, vi } from 'vitest';
import { DT, HALT, makeStableHorse } from './care-check.js';

const calls = vi.hoisted(() => ({ step: 0 }));

vi.mock('./care-motion.js', async (importOriginal) => {
  const real = await importOriginal();
  return {
    ...real,
    stepCareMotion: (...args) => {
      calls.step++;
      return real.stepCareMotion(...args);
    },
  };
});

describe('the calm tier (A38)', () => {
  it('never steps the care motion, and steps it once the horse is full again', () => {
    const th = makeStableHorse({ size: 'horse', seed: 3, tier: 'calm' });
    th.horse.setCare({ head: 'manger', eating: true, hoof: 'hoofFL' });
    expect(th.horse.emote('content')).toBeGreaterThan(0);
    for (let i = 0; i < 60; i++) th.horse.update(DT, HALT);
    expect(calls.step).toBe(0);
    th.horse.setTier('full');
    th.horse.update(DT, HALT);
    expect(calls.step).toBeGreaterThan(0);
    th.horse.dispose();
  });
});
