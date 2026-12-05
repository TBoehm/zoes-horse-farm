import { describe, expect, it } from 'vitest';
import { horseTier } from './stable-lod.js';

const LEVELS = ['low', 'medium', 'high'];
const ALL_BOXES = [1, 2, 3, 4, 5, 6, 7, 8];
const FEW_BOXES = [1, 3, 7];

function tiersFor(level, boxes, focusBox) {
  return boxes.map((box) => horseTier({ level, box, focusBox }));
}

describe('horseTier', () => {
  for (const level of ['low', 'medium']) {
    describe(`level ${level}`, () => {
      for (const boxes of [ALL_BOXES, FEW_BOXES]) {
        it(`keeps only the horse in front of the camera full (${boxes.length} horses)`, () => {
          for (const focus of boxes) {
            const result = tiersFor(level, boxes, focus);
            result.forEach((r, i) => {
              if (boxes[i] === focus) {
                expect(r).toEqual({ tier: 'full', detail: level });
              } else {
                expect(r).toEqual({ tier: 'calm', detail: 'low' });
              }
            });
            expect(result.filter((r) => r.tier === 'full')).toHaveLength(1);
          }
        });

        it(`shows no full horse in front of a free box, null or undefined (${boxes.length} horses)`, () => {
          const free = boxes === FEW_BOXES ? [2, 5] : [];
          for (const focus of [...free, 4.5, 99, null, undefined]) {
            const result = tiersFor(level, boxes, focus);
            for (const r of result) expect(r).toEqual({ tier: 'calm', detail: 'low' });
          }
        });
      }

      it('swaps the roles when the horse in front of the camera changes (3 to 7)', () => {
        expect(horseTier({ level, box: 3, focusBox: 3 }).tier).toBe('full');
        expect(horseTier({ level, box: 7, focusBox: 3 }).tier).toBe('calm');
        expect(horseTier({ level, box: 3, focusBox: 7 }).tier).toBe('calm');
        expect(horseTier({ level, box: 7, focusBox: 7 }).tier).toBe('full');
      });
    });
  }

  describe('level high', () => {
    it('never shows a calm horse', () => {
      for (const boxes of [ALL_BOXES, FEW_BOXES]) {
        for (const focus of [...boxes, 4.5, null, undefined]) {
          for (const r of tiersFor('high', boxes, focus)) expect(r.tier).toBe('full');
        }
      }
    });

    it('gives only the horse in front of the camera the high detail', () => {
      for (const focus of ALL_BOXES) {
        const result = tiersFor('high', ALL_BOXES, focus);
        result.forEach((r, i) => {
          expect(r.detail).toBe(ALL_BOXES[i] === focus ? 'high' : 'medium');
        });
      }
    });

    it('gives no horse the high detail in front of a free box', () => {
      for (const focus of [4.5, null, undefined]) {
        for (const r of tiersFor('high', FEW_BOXES, focus)) {
          expect(r).toEqual({ tier: 'full', detail: 'medium' });
        }
      }
    });
  });

  it('treats an unknown level as low', () => {
    for (const level of ['ultra', undefined, null, 3]) {
      expect(horseTier({ level, box: 2, focusBox: 2 })).toEqual({ tier: 'full', detail: 'low' });
      expect(horseTier({ level, box: 2, focusBox: 5 })).toEqual({ tier: 'calm', detail: 'low' });
    }
  });

  it('returns frozen objects', () => {
    for (const level of LEVELS) {
      expect(Object.isFrozen(horseTier({ level, box: 1, focusBox: 1 }))).toBe(true);
      expect(Object.isFrozen(horseTier({ level, box: 1, focusBox: 2 }))).toBe(true);
    }
  });

  it('does not match a focus that is not an integer box number', () => {
    expect(horseTier({ level: 'low', box: 1, focusBox: '1' }).tier).toBe('calm');
    expect(horseTier({ level: 'low', box: NaN, focusBox: NaN }).tier).toBe('calm');
  });
});
