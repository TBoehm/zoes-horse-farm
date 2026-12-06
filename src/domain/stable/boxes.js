// The eight stable boxes: move-in conditions (stable concept R25), defaults of the moving-in
// horses (R27) and the neighbour rule (R4, R6). Pure data and functions, no state, no time, no
// randomness.
import { DEFAULT_APPEARANCE } from '../horse/appearance.js';

export const BOX_COUNT = 8;

const entry = (number, condition, defaults) =>
  Object.freeze({
    box: number,
    condition: condition && Object.freeze(condition),
    defaults: Object.freeze(defaults),
  });

/**
 * Per box: the condition under which its horse moves in (`null` = lives there from the start) and
 * the defaults of that horse. `condition.kind`: 'course' (course n finished), 'badges' (n badges
 * earned) or 'cared' (n horses fully cared for).
 */
export const BOXES = Object.freeze([
  entry(1, null, { nameKey: 'horse.defaultName', ...DEFAULT_APPEARANCE }),
  entry(
    2,
    { kind: 'course', value: 1 },
    {
      nameKey: 'horse.default.box2',
      size: 'pony',
      coat: 'palomino',
      marking: 'blaze',
    },
  ),
  entry(
    3,
    { kind: 'course', value: 3 },
    {
      nameKey: 'horse.default.box3',
      size: 'horse',
      coat: 'black',
      marking: 'star',
    },
  ),
  entry(
    4,
    { kind: 'course', value: 5 },
    {
      nameKey: 'horse.default.box4',
      size: 'horse',
      coat: 'grey',
      marking: 'none',
    },
  ),
  entry(
    5,
    { kind: 'badges', value: 3 },
    {
      nameKey: 'horse.default.box5',
      size: 'pony',
      coat: 'pinto',
      marking: 'snip',
    },
  ),
  entry(
    6,
    { kind: 'badges', value: 6 },
    {
      nameKey: 'horse.default.box6',
      size: 'horse',
      coat: 'chestnut',
      marking: 'blaze',
    },
  ),
  entry(
    7,
    { kind: 'cared', value: 5 },
    {
      nameKey: 'horse.default.box7',
      size: 'pony',
      coat: 'dun',
      marking: 'star',
    },
  ),
  entry(
    8,
    { kind: 'cared', value: 15 },
    {
      nameKey: 'horse.default.box8',
      size: 'horse',
      coat: 'black',
      marking: 'snip',
    },
  ),
]);

const isBox = (value) => Number.isInteger(value) && value >= 1 && value <= BOX_COUNT;

/**
 * Neighbour of a box. In the aisle (default) that is `box + dir`, also when it is free, and `null`
 * beyond box 1 and 8. With `occupiedOnly` it is the next box of `occupied` in direction `dir`, or
 * `null`. `occupied` may be unsorted and is not changed; values outside 1..8 do not count. The
 * start box need not be occupied and is never the result.
 * @param {number[]} occupied
 * @param {number} box 1..8
 * @param {-1|1} dir
 * @returns {number|null}
 */
export function neighbourBox(occupied, box, dir, { occupiedOnly = false } = {}) {
  if (!isBox(box) || (dir !== -1 && dir !== 1)) return null;
  if (!occupiedOnly) {
    const next = box + dir;
    return isBox(next) ? next : null;
  }
  for (let next = box + dir; isBox(next); next += dir) {
    if (occupied.includes(next)) return next;
  }
  return null;
}
