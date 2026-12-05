import { describe, expect, it } from 'vitest';
import { metBoxes } from './unlocks.js';

describe('metBoxes', () => {
  it('meets the course boxes by finished course number', () => {
    expect(metBoxes({ finishedCourses: [1] })).toEqual([2]);
    expect(metBoxes({ finishedCourses: [3] })).toEqual([3]);
    expect(metBoxes({ finishedCourses: [5] })).toEqual([4]);
    expect(metBoxes({ finishedCourses: [2, 4] })).toEqual([]);
  });

  it('does not count course numbers given as text', () => {
    expect(metBoxes({ finishedCourses: ['1', '3', '5'] })).toEqual([]);
  });

  it('meets the badge boxes from the badge count', () => {
    expect(metBoxes({ badgeCount: 2 })).toEqual([]);
    for (const count of [3, 4, 5]) expect(metBoxes({ badgeCount: count })).toEqual([5]);
    for (const count of [6, 8]) expect(metBoxes({ badgeCount: count })).toEqual([5, 6]);
  });

  it('meets the cared boxes from the cared count', () => {
    expect(metBoxes({ caredCount: 4 })).toEqual([]);
    for (const count of [5, 14]) expect(metBoxes({ caredCount: count })).toEqual([7]);
    for (const count of [15, 40]) expect(metBoxes({ caredCount: count })).toEqual([7, 8]);
  });

  it('reads only its own condition', () => {
    expect(metBoxes({ badgeCount: 3 })).toEqual([5]);
    expect(metBoxes({ finishedCourses: [5] })).toEqual([4]);
  });

  it('returns boxes ascending, whatever the order of the facts', () => {
    expect(metBoxes({ finishedCourses: [5, 1], badgeCount: 7, caredCount: 4 })).toEqual([
      2, 4, 5, 6,
    ]);
    expect(metBoxes({ finishedCourses: [5, 4, 3, 2, 1], badgeCount: 8, caredCount: 15 })).toEqual([
      2, 3, 4, 5, 6, 7, 8,
    ]);
  });

  it('meets nothing for no or invalid facts', () => {
    expect(metBoxes({ finishedCourses: [], badgeCount: 0, caredCount: 0 })).toEqual([]);
    expect(metBoxes({})).toEqual([]);
    expect(metBoxes(undefined)).toEqual([]);
    expect(metBoxes(null)).toEqual([]);
    expect(metBoxes('x')).toEqual([]);
    expect(metBoxes({ finishedCourses: 'abc', badgeCount: '9', caredCount: Number.NaN })).toEqual(
      [],
    );
    expect(metBoxes({ badgeCount: Infinity, caredCount: -5 })).toEqual([]);
  });

  it('returns a new list and does not change the facts', () => {
    const facts = Object.freeze({ finishedCourses: Object.freeze([1]), badgeCount: 3 });
    const a = metBoxes(facts);
    expect(a).not.toBe(metBoxes(facts));
    expect(a).toEqual([2, 5]);
  });
});
