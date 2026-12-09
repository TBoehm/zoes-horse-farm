import { describe, expect, it } from 'vitest';
import { STABLE_LEVELS, levelRules } from './stable-levels.js';

describe('the rules of the levels of the stable', () => {
  it('has one frozen row for each level', () => {
    expect(Object.keys(STABLE_LEVELS)).toEqual(['low', 'medium', 'high']);
    expect(Object.isFrozen(STABLE_LEVELS)).toBe(true);
    for (const rules of Object.values(STABLE_LEVELS)) expect(Object.isFrozen(rules)).toBe(true);
  });

  it('draws more priorities on every higher level, and A on all of them', () => {
    expect(STABLE_LEVELS.low.priorities).toEqual(['A']);
    expect(STABLE_LEVELS.medium.priorities).toEqual(['A', 'B']);
    expect(STABLE_LEVELS.high.priorities).toEqual(['A', 'B', 'C']);
  });

  it('uses coarser cells of the baked light, one ridge, no tiles and fewer details on low', () => {
    const [low, medium] = [STABLE_LEVELS.low, STABLE_LEVELS.medium];
    expect(low.wallStep).toBeGreaterThan(medium.wallStep);
    expect(low.ridges).toBe(1);
    expect(medium.ridges).toBe(2);
    expect(low.tiled).toBe(false);
    expect(medium.tiled).toBe(true);
    expect(low.halters).toBeLessThan(medium.halters);
    expect(low.bucketSides).toBeLessThan(medium.bucketSides);
    expect(low.extinguisherLever).toBe(false);
  });

  it('shows the dust on high only', () => {
    expect(
      Object.entries(STABLE_LEVELS)
        .filter(([, r]) => r.dust)
        .map(([k]) => k),
    ).toEqual(['high']);
  });

  it('falls back to low for a level that does not exist', () => {
    expect(levelRules('ultra')).toBe(STABLE_LEVELS.low);
    expect(levelRules('high')).toBe(STABLE_LEVELS.high);
  });
});
