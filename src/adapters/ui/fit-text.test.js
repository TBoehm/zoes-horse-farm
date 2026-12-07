import { describe, expect, it } from 'vitest';
import { fittingSize } from './fit-text.js';

describe('fittingSize', () => {
  it('keeps the start size when the text already fits', () => {
    const tried = [];
    const size = fittingSize({
      start: 10.5,
      min: 7,
      fits: (s) => {
        tried.push(s);
        return true;
      },
    });
    expect(size).toBe(10.5);
    expect(tried).toEqual([10.5]);
  });

  it('returns the largest size that fits, going down in half-pixel steps', () => {
    const tried = [];
    const size = fittingSize({
      start: 10.5,
      min: 7,
      fits: (s) => {
        tried.push(s);
        return s <= 9.6;
      },
    });
    expect(size).toBe(9.5);
    expect(tried).toEqual([10.5, 10, 9.5]);
  });

  it('stops at the smallest size when nothing fits', () => {
    const size = fittingSize({ start: 17.6, min: 12, step: 1, fits: () => false });
    expect(size).toBe(12);
  });

  it('never goes below the smallest size, even with a step that jumps over it', () => {
    const tried = [];
    fittingSize({
      start: 10,
      min: 8.2,
      step: 1,
      fits: (s) => {
        tried.push(s);
        return false;
      },
    });
    expect(tried).toEqual([10, 9, 8.2]);
  });

  it('rejects a smallest size above the start or a step that is not positive', () => {
    expect(() => fittingSize({ start: 8, min: 10, fits: () => true })).toThrow(/min/);
    expect(() => fittingSize({ start: 10, min: 8, step: 0, fits: () => true })).toThrow(/step/);
  });
});
