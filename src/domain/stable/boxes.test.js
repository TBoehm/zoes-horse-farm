import { describe, expect, it } from 'vitest';
import { COATS, DEFAULT_APPEARANCE, MARKINGS, SIZES } from '../horse/appearance.js';
import { BOX_COUNT, BOXES, neighbourBox } from './boxes.js';

describe('BOXES', () => {
  it('has eight boxes numbered 1 to 8', () => {
    expect(BOX_COUNT).toBe(8);
    expect(BOXES).toHaveLength(BOX_COUNT);
    expect(BOXES.map((b) => b.box)).toEqual([1, 2, 3, 4, 5, 6, 7, 8]);
  });

  it('box 1 has no condition, every other box exactly one', () => {
    expect(BOXES[0].condition).toBeNull();
    for (const b of BOXES.slice(1)) {
      expect(Object.keys(b.condition).sort(), `box ${b.box}`).toEqual(['kind', 'value']);
    }
  });

  it('the move-in conditions', () => {
    expect(BOXES.slice(1).map((b) => [b.condition.kind, b.condition.value])).toEqual([
      ['course', 1],
      ['course', 3],
      ['course', 5],
      ['badges', 3],
      ['badges', 6],
      ['cared', 5],
      ['cared', 15],
    ]);
  });

  it('the defaults of every box (constants, no randomness)', () => {
    expect(BOXES.map((b) => b.defaults)).toEqual([
      { nameKey: 'horse.defaultName', size: 'horse', coat: 'bay', marking: 'star' },
      { nameKey: 'horse.default.box2', size: 'pony', coat: 'palomino', marking: 'blaze' },
      { nameKey: 'horse.default.box3', size: 'horse', coat: 'black', marking: 'star' },
      { nameKey: 'horse.default.box4', size: 'horse', coat: 'grey', marking: 'none' },
      { nameKey: 'horse.default.box5', size: 'pony', coat: 'pinto', marking: 'snip' },
      { nameKey: 'horse.default.box6', size: 'horse', coat: 'chestnut', marking: 'blaze' },
      { nameKey: 'horse.default.box7', size: 'pony', coat: 'dun', marking: 'star' },
      { nameKey: 'horse.default.box8', size: 'horse', coat: 'black', marking: 'snip' },
    ]);
  });

  it('box 1 starts with the default appearance of the horse domain', () => {
    const { nameKey, ...appearance } = BOXES[0].defaults;
    expect(nameKey).toBe('horse.defaultName');
    expect(appearance).toEqual(DEFAULT_APPEARANCE);
  });

  it('every default uses selectable values only', () => {
    for (const { box, defaults } of BOXES) {
      expect(SIZES, `box ${box} size`).toContain(defaults.size);
      expect(COATS, `box ${box} coat`).toContain(defaults.coat);
      expect(MARKINGS, `box ${box} marking`).toContain(defaults.marking);
    }
  });

  it('name keys are unique', () => {
    const keys = BOXES.map((b) => b.defaults.nameKey);
    expect(new Set(keys).size).toBe(keys.length);
  });

  it('is frozen, also nested', () => {
    expect(Object.isFrozen(BOXES)).toBe(true);
    for (const b of BOXES) {
      expect(Object.isFrozen(b), `box ${b.box}`).toBe(true);
      expect(Object.isFrozen(b.defaults), `box ${b.box} defaults`).toBe(true);
      if (b.condition) expect(Object.isFrozen(b.condition), `box ${b.box} condition`).toBe(true);
    }
  });
});

describe('neighbourBox in the aisle (occupiedOnly false)', () => {
  it('is box plus direction, also when the neighbour is free', () => {
    for (let box = 1; box <= 8; box++) {
      expect(neighbourBox([], box, 1)).toBe(box === 8 ? null : box + 1);
      expect(neighbourBox([], box, -1)).toBe(box === 1 ? null : box - 1);
    }
  });

  it('does not depend on the occupied boxes', () => {
    expect(neighbourBox([1], 1, 1)).toBe(2);
    expect(neighbourBox([1, 2, 3, 4, 5, 6, 7, 8], 4, -1)).toBe(3);
  });

  it('gives null beyond box 1 and box 8', () => {
    expect(neighbourBox([1], 1, -1)).toBeNull();
    expect(neighbourBox([1], 8, 1)).toBeNull();
  });
});

describe('neighbourBox in the close-up (occupiedOnly true)', () => {
  const near = (occupied, box, dir) => neighbourBox(occupied, box, dir, { occupiedOnly: true });

  it('finds the next occupied box in both directions', () => {
    expect(near([1, 3, 7], 1, 1)).toBe(3);
    expect(near([1, 3, 7], 3, 1)).toBe(7);
    expect(near([1, 3, 7], 7, -1)).toBe(3);
    expect(near([1, 3, 7], 3, -1)).toBe(1);
  });

  it('gives null past the last occupied box', () => {
    expect(near([1, 3, 7], 7, 1)).toBeNull();
    expect(near([1, 3, 7], 1, -1)).toBeNull();
  });

  it('the start box does not have to be occupied and is never the result', () => {
    expect(near([1, 3, 7], 4, 1)).toBe(7);
    expect(near([1, 3, 7], 4, -1)).toBe(3);
    expect(near([3], 3, 1)).toBeNull();
  });

  it('a single horse has no neighbour', () => {
    expect(near([1], 1, 1)).toBeNull();
    expect(near([1], 1, -1)).toBeNull();
  });

  it('works with an unsorted list and does not change it', () => {
    const occupied = [7, 1, 3];
    expect(near(occupied, 1, 1)).toBe(3);
    expect(near(occupied, 7, -1)).toBe(3);
    expect(occupied).toEqual([7, 1, 3]);
  });

  it('ignores values outside 1 to 8', () => {
    expect(near([0, 1, 9, 12], 1, 1)).toBeNull();
    expect(near([0, 1, 9, 12], 1, -1)).toBeNull();
  });
});

describe('neighbourBox with invalid input', () => {
  it('gives null for a box that is not an integer from 1 to 8', () => {
    for (const box of [0, 9, 1.5, -1, NaN, '2', null, undefined]) {
      expect(neighbourBox([1, 2], box, 1), String(box)).toBeNull();
      expect(neighbourBox([1, 2], box, 1, { occupiedOnly: true }), String(box)).toBeNull();
    }
  });

  it('gives null for a direction that is not -1 or 1', () => {
    for (const dir of [0, 2, -2, 0.5, '1', null, undefined]) {
      expect(neighbourBox([1, 2], 1, dir), String(dir)).toBeNull();
      expect(neighbourBox([1, 2], 1, dir, { occupiedOnly: true }), String(dir)).toBeNull();
    }
  });
});
