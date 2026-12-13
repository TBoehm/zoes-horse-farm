import { describe, expect, it } from 'vitest';
import { createMoveInHorse, createStartHorse, hasOpenNeeds, openNeeds } from './horse-record.js';
import { moveIn, pendingMoveIns, resetStable } from './roster.js';

const deepFreeze = (value) => {
  if (value && typeof value === 'object' && !Object.isFrozen(value)) {
    Object.freeze(value);
    Object.values(value).forEach(deepFreeze);
  }
  return value;
};
const stableWith = (boxes, extra = {}) =>
  deepFreeze({
    horses: Object.fromEntries(boxes.map((box) => [box, createMoveInHorse(box)])),
    selectedBox: 1,
    caredCount: 0,
    metBoxes: [],
    ...extra,
  });

describe('pendingMoveIns', () => {
  it('lists the met boxes without a horse, ascending', () => {
    expect(pendingMoveIns(stableWith([1], { metBoxes: [7, 2] }))).toEqual([2, 7]);
    expect(pendingMoveIns(stableWith([1], { metBoxes: [] }))).toEqual([]);
  });

  it('skips occupied boxes, box 1, duplicates and invalid entries', () => {
    expect(pendingMoveIns(stableWith([1, 2], { metBoxes: [2, 3, 3, 1, 9, '4', 2.5] }))).toEqual([
      3,
    ]);
  });

  it('is empty when all eight boxes are occupied', () => {
    const all = [1, 2, 3, 4, 5, 6, 7, 8];
    expect(pendingMoveIns(stableWith(all, { metBoxes: [2, 3, 4, 5, 6, 7, 8] }))).toEqual([]);
  });

  it('counts a box as occupied when its horse is an object', () => {
    const stable = { horses: { 1: {}, 2: null, 3: 'x' }, metBoxes: [2, 3] };
    expect(pendingMoveIns(stable)).toEqual([2, 3]);
  });
});

describe('moveIn', () => {
  it('puts the move-in horse into the box and changes nothing else', () => {
    const stable = stableWith([1], { metBoxes: [7, 2], selectedBox: 1, caredCount: 6 });
    const out = moveIn(stable, 7);
    expect(out.horses[7]).toEqual(createMoveInHorse(7));
    expect(pendingMoveIns(out)).toEqual([2]);
    expect(out.horses[1]).toBe(stable.horses[1]);
    expect(out.selectedBox).toBe(1);
    expect(out.caredCount).toBe(6);
    expect(out.metBoxes).toEqual([7, 2]);
    expect(out).not.toBe(stable);
    expect(stable.horses[7]).toBeUndefined();
  });

  it('keeps the other horses and unknown fields', () => {
    const stable = stableWith([1], { metBoxes: [2], future: { a: 1 } });
    const out = moveIn(stable, 2);
    expect(out.future).toEqual({ a: 1 });
  });

  it('returns the same stable for an occupied box, box 1, an unmet box or an invalid box', () => {
    const horse = {
      ...createMoveInHorse(2),
      name: 'Bella',
      coat: 'grey',
      needs: { hunger: true, thirst: true, sweaty: true, grooming: {} },
    };
    const stable = deepFreeze({
      horses: { 1: createStartHorse(), 2: horse },
      selectedBox: 2,
      caredCount: 1,
      metBoxes: [2, 3],
    });
    for (const box of [2, 1, 4, 0, 9, 2.5, '3', undefined, null]) {
      expect(moveIn(stable, box)).toBe(stable);
    }
  });
});

describe('resetStable', () => {
  const messy = () =>
    deepFreeze({
      horses: {
        1: {
          ...createStartHorse({ name: 'Bella', coat: 'dun', marking: 'blaze' }),
          size: 'pony',
          needs: { hunger: true, thirst: true, sweaty: true, grooming: { curry: { croup: 1 } } },
          extrasGiven: 2,
          boxState: 'dirty',
          blanket: true,
          boost: true,
          place: 'pasture',
          future: 'kept',
        },
        2: createMoveInHorse(2),
        3: createMoveInHorse(3),
        5: createMoveInHorse(5),
      },
      selectedBox: 5,
      caredCount: 9,
      metBoxes: [2, 3, 5],
      nameAnswered: true,
      futureSection: { a: 1 },
    });

  it('keeps only box 1 and selects it', () => {
    const out = resetStable(messy());
    expect(Object.keys(out.horses)).toEqual(['1']);
    expect(out.selectedBox).toBe(1);
  });

  it('keeps name, size, coat and marking of the start horse', () => {
    const horse = resetStable(messy()).horses[1];
    expect(horse).toMatchObject({ name: 'Bella', size: 'pony', coat: 'dun', marking: 'blaze' });
  });

  it('puts the start horse back into its box (R33, R43)', () => {
    expect(resetStable(messy()).horses[1].place).toBe('box');
  });

  it('resets counters, conditions and the care state like a first start', () => {
    const out = resetStable(messy());
    expect(out.caredCount).toBe(0);
    expect(out.metBoxes).toEqual([]);
    expect(pendingMoveIns(out)).toEqual([]);
    const horse = out.horses[1];
    expect(openNeeds(horse)).toEqual([]);
    expect(hasOpenNeeds(horse)).toBe(false);
    expect(horse.needs.grooming).toBeNull();
    expect(horse.extrasGiven).toBe(0);
    expect(horse.boxState).toBe('clean');
    expect(horse.blanket).toBe(false);
    expect(horse.boost).toBe(false);
  });

  it('keeps nameAnswered and unknown fields of the area and of the horse', () => {
    const out = resetStable(messy());
    expect(out.nameAnswered).toBe(true);
    expect(out.futureSection).toEqual({ a: 1 });
    expect(out.horses[1].future).toBe('kept');
  });

  it('does not change its input and repairs an unreadable box 1', () => {
    const input = messy();
    const copy = structuredClone(input);
    resetStable(input);
    expect(input).toEqual(copy);
    expect(resetStable({ horses: {} }).horses[1]).toEqual(createStartHorse());
    expect(resetStable({}).horses[1]).toEqual(createStartHorse());
  });
});
