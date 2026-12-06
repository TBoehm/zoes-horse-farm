import { describe, expect, it } from 'vitest';
import { STABLE_ASSET_IDS, stableAssetPlan } from './stable-asset-plan.js';

describe('stableAssetPlan', () => {
  it('lists wood, straw, paving and brick at 128 px on low', () => {
    expect(stableAssetPlan('low')).toEqual([
      { id: 'stable-wood', edge: 128 },
      { id: 'stable-straw', edge: 128 },
      { id: 'stable-paving', edge: 128 },
      { id: 'stable-brick', edge: 128 },
    ]);
  });

  it('lists all seven textures at 256 px on medium', () => {
    expect(stableAssetPlan('medium')).toEqual([
      { id: 'stable-wood', edge: 256 },
      { id: 'stable-straw', edge: 256 },
      { id: 'stable-paving', edge: 256 },
      { id: 'stable-brick', edge: 256 },
      { id: 'stable-plaster', edge: 256 },
      { id: 'stable-tiles', edge: 256 },
      { id: 'stable-rubber', edge: 256 },
    ]);
  });

  it('uses 512 px for wood, straw, paving and brick on high', () => {
    const plan = stableAssetPlan('high');
    expect(plan.map((e) => e.id)).toEqual(STABLE_ASSET_IDS);
    expect(plan.map((e) => e.edge)).toEqual([512, 512, 512, 512, 256, 256, 256]);
  });

  it('treats an unknown level as low', () => {
    expect(stableAssetPlan('ultra')).toEqual(stableAssetPlan('low'));
    expect(stableAssetPlan(undefined)).toEqual(stableAssetPlan('low'));
  });

  it('is frozen, entries included', () => {
    for (const level of ['low', 'medium', 'high']) {
      const plan = stableAssetPlan(level);
      expect(Object.isFrozen(plan)).toBe(true);
      expect(plan.every((entry) => Object.isFrozen(entry))).toBe(true);
    }
  });

  it('returns the same list for the same level', () => {
    expect(stableAssetPlan('high')).toBe(stableAssetPlan('high'));
  });
});
