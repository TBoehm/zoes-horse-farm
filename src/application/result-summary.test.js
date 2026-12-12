import { describe, expect, it } from 'vitest';
import { summarizeResult } from './result-summary.js';
import { KNOCKDOWN_FAULTS, REFUSAL_FAULTS } from '../domain/course/scoring.js';
import { renameHorse } from './stable-service.js';
import { createMoveInHorse } from '../domain/stable/horse-record.js';
import { fakeStore } from '../../tests/support/test-ports.js';

const params = (over = {}) => ({
  courseId: 1,
  result: {
    courseId: 1,
    timeCs: 4827,
    faults: { knockdowns: 2, refusals: 1, timeFaults: 3, total: 15 },
    stars: 1,
  },
  isNewBest: true,
  unlockedCourse: 2,
  awarded: ['clean', 'unknownBadge'],
  ...over,
});

describe('summarizeResult', () => {
  it('turns fault counts into penalty points', () => {
    const { rows } = summarizeResult(fakeStore({ progress: { unlocked: 2 } }), params());
    expect(rows.knockdowns).toEqual({
      count: 2,
      points: 2 * KNOCKDOWN_FAULTS,
      each: KNOCKDOWN_FAULTS,
    });
    expect(rows.refusals).toEqual({ count: 1, points: REFUSAL_FAULTS, each: REFUSAL_FAULTS });
    expect(rows.timeFaults).toBe(3);
    expect(rows.total).toBe(15);
  });

  it('passes through time, stars, new best and unlocked course', () => {
    const s = summarizeResult(fakeStore({ progress: { unlocked: 2 } }), params());
    expect(s).toMatchObject({ courseId: 1, timeCs: 4827, stars: 1, isNewBest: true });
    expect(s.unlockedCourse).toBe(2);
  });

  it('describes the awarded badges and skips unknown ids', () => {
    const { badges } = summarizeResult(fakeStore({ progress: { unlocked: 2 } }), params());
    expect(badges).toEqual([{ id: 'clean', nameKey: 'badge.clean.name' }]);
  });

  it('offers the next course only when it is open', () => {
    expect(summarizeResult(fakeStore({ progress: { unlocked: 2 } }), params()).nextCourse).toBe(2);
    expect(
      summarizeResult(fakeStore({ progress: { unlocked: 1 } }), params()).nextCourse,
    ).toBeNull();
  });

  describe('horse and new horses', () => {
    const stableWithBox3 = () => {
      const store = fakeStore({ progress: { unlocked: 2 } });
      store.data.stable.horses[3] = createMoveInHorse(3);
      return store;
    };

    it('names the horse of the ride by its box', () => {
      const s = summarizeResult(stableWithBox3(), params({ horseBox: 3 }));
      expect(s.horse).toEqual({ box: 3, name: null, nameKey: 'horse.default.box3' });
    });

    it('uses the current name of that horse', () => {
      const store = stableWithBox3();
      renameHorse(store, 3, 'Star');
      expect(summarizeResult(store, params({ horseBox: 3 })).horse.name).toBe('Star');
    });

    it.each([undefined, 0, 9, 2.5, '3', 5])(
      'box %s without a horse gives the selected horse',
      (box) => {
        const store = stableWithBox3();
        store.data.stable.selectedBox = 3;
        expect(summarizeResult(store, params({ horseBox: box })).horse.box).toBe(3);
      },
    );

    it('passes the new horses on, as sorted unique whole boxes from 2 to 8', () => {
      const s = summarizeResult(fakeStore(), params({ newHorses: [5, 2, 5, 1, 9, 2.5, '3', 8] }));
      expect(s.newHorses).toEqual([2, 5, 8]);
    });

    it.each([undefined, null, 'x', 5, {}])('%j as new horses gives an empty list', (value) => {
      expect(summarizeResult(fakeStore(), params({ newHorses: value })).newHorses).toEqual([]);
    });
  });
});

describe('summarizeResult with concentrate feed (R48)', () => {
  it('reports it when the ride had concentrate feed', () => {
    const store = fakeStore({ progress: { unlocked: 2 } });
    expect(summarizeResult(store, params({ boosted: true })).boosted).toBe(true);
  });

  it.each([undefined, false, 'yes', 1, null])('reports none for %s', (boosted) => {
    const store = fakeStore({ progress: { unlocked: 2 } });
    expect(summarizeResult(store, params({ boosted })).boosted).toBe(false);
  });

  it('changes nothing else in the summary', () => {
    const store = fakeStore({ progress: { unlocked: 2 } });
    const { boosted: _a, ...plain } = summarizeResult(store, params());
    const { boosted: _b, ...high } = summarizeResult(store, params({ boosted: true }));
    expect(high).toEqual(plain);
  });
});
