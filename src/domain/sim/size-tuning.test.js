import { describe, expect, it } from 'vitest';
import { tuningForSize } from './size-tuning.js';
import { TUNING } from './tuning.js';

const BASE = {
  horse: { radius: 1, rearLength: 2, halfWidth: 0.5 },
  sizes: { horse: { radius: 1, rearLength: 2 }, pony: { radius: 0.5, rearLength: 1.5 } },
  speeds: { walkMax: 1 },
  control: { turnInPlace: 2 },
};

describe('tuningForSize', () => {
  it('returns the base object itself for the horse and for unknown sizes', () => {
    expect(tuningForSize('horse')).toBe(TUNING);
    expect(tuningForSize('unicorn')).toBe(TUNING);
    expect(tuningForSize(undefined)).toBe(TUNING);
    expect(tuningForSize('horse', BASE)).toBe(BASE);
  });

  it('changes only horse.radius and horse.rearLength for the pony', () => {
    const pony = tuningForSize('pony', BASE);
    expect(pony.horse).toEqual({ radius: 0.5, rearLength: 1.5, halfWidth: 0.5 });
    expect(pony.speeds).toBe(BASE.speeds);
    expect(pony.control).toBe(BASE.control);
    expect(pony.sizes).toBe(BASE.sizes);
  });

  it('does not change the base and freezes the result', () => {
    const pony = tuningForSize('pony', BASE);
    expect(BASE.horse.radius).toBe(1);
    expect(Object.isFrozen(pony)).toBe(true);
    expect(Object.isFrozen(pony.horse)).toBe(true);
  });

  it('uses the real pony values and shares every other block with TUNING', () => {
    const pony = tuningForSize('pony');
    expect(pony.horse.radius).toBe(TUNING.sizes.pony.radius);
    expect(pony.horse.rearLength).toBe(TUNING.sizes.pony.rearLength);
    for (const key of Object.keys(TUNING)) {
      if (key !== 'horse') expect(pony[key]).toBe(TUNING[key]);
    }
    expect(pony.horse.halfWidth).toBe(TUNING.horse.halfWidth);
    expect(pony.horse.rearMargin).toBe(TUNING.horse.rearMargin);
    expect(pony.horse.frontMargin).toBe(TUNING.horse.frontMargin);
  });
});
