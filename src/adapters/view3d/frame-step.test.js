import { describe, expect, it } from 'vitest';
import { TUNING } from '../../domain/sim/tuning.js';
import { frameStep } from './frame-step.js';

describe('frameStep', () => {
  it('takes 1/60 s for the first frame', () => {
    expect(frameStep(5000, 0)).toEqual({ dt: 1 / 60, rawDt: 1 / 60 });
  });

  it('passes a normal frame through', () => {
    const { dt, rawDt } = frameStep(1016, 1000);
    expect(dt).toBeCloseTo(0.016, 10);
    expect(rawDt).toBeCloseTo(0.016, 10);
  });

  it('caps the step after a 4 s pause at maxDt, the raw step stays 4 s (tab in the background)', () => {
    expect(TUNING.sim.maxDt).toBeLessThan(1);
    expect(frameStep(5000, 1000)).toEqual({ dt: TUNING.sim.maxDt, rawDt: 4 });
  });
});
