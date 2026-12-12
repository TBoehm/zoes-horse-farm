// The horse record of the stable (stable concept R3, R27, R47, SRT-R47): start state, move-in horses,
// repairing unreadable saved data and reading the open needs. Pure functions, no state, no time,
// no randomness; no function changes its input.
import { isPlainObject } from '../../shared/math.js';
import { COATS, MARKINGS, SIZES } from '../horse/appearance.js';
import { cleanName } from '../horse/horse-name.js';
import { TUNING } from '../sim/tuning.js';
import { BOX_COUNT, BOXES } from './boxes.js';
import { suggestedTool, TOOL_SPOTS, TOOLS } from './grooming.js';

/** The needs a horse can have, in the order `openNeeds` reports them. */
export const NEEDS = Object.freeze(['hunger', 'thirst', 'grooming', 'sweaty']);

const BOX_STATES = ['dirty', 'mucked', 'clean'];

/** Where a horse is (R43): in its box or on the pasture. Every horse is in exactly one of them. */
export const PLACES = Object.freeze(['box', 'pasture']);

const isBox = (value) => Number.isInteger(value) && value >= 1 && value <= BOX_COUNT;

// A name is readable when the name check would not change it.
const readableName = (value) =>
  typeof value === 'string' && cleanName(value) === value ? value : null;

const newHorse = ({ size, coat, marking }, name = null) => ({
  name,
  size,
  coat,
  marking,
  needs: { hunger: false, thirst: false, sweaty: false, grooming: null },
  extrasGiven: 0,
  boxState: 'clean',
  blanket: false,
  // unused concentrate feed (R47): consumed when a riding unit with this horse starts
  boost: false,
  // where the horse is (R43): every new horse stands in its box
  place: 'box',
});

/** Open cleanliness: every tool with each of its spots at 0 strokes (17 pairs); a new object. */
export function freshGrooming() {
  return Object.fromEntries(
    TOOLS.map((tool) => [tool, Object.fromEntries(TOOL_SPOTS[tool].map((spot) => [spot, 0]))]),
  );
}

/**
 * The grooming progress after the first `toolsDone` tools (in `TOOLS` order): every spot of those
 * tools has all `strokesPerSpot` strokes, all other spots 0; a new object. Values below 0 count as
 * 0, values above the tool count as all tools.
 */
export function groomingAfterTools(toolsDone, strokesPerSpot) {
  const grooming = freshGrooming();
  for (const tool of TOOLS.slice(0, Math.max(0, toolsDone))) {
    for (const spot of TOOL_SPOTS[tool]) grooming[tool][spot] = strokesPerSpot;
  }
  return grooming;
}

/**
 * The horse in box 1 at the first start (R3): always a horse, never a pony.
 * @param {{ name?: unknown, coat?: unknown, marking?: unknown }} [source] kept where valid
 */
export function createStartHorse(source) {
  const defaults = BOXES[0].defaults;
  const given = isPlainObject(source) ? source : {};
  return newHorse(
    {
      size: defaults.size,
      coat: COATS.includes(given.coat) ? given.coat : defaults.coat,
      marking: MARKINGS.includes(given.marking) ? given.marking : defaults.marking,
    },
    readableName(given.name),
  );
}

/** The horse that moves into box 1..8 (R27), or `null` for any other value. */
export function createMoveInHorse(box) {
  if (!isBox(box)) return null;
  if (box === 1) return createStartHorse();
  return newHorse(BOXES[box - 1].defaults);
}

const sanitizeGrooming = (raw, strokesPerSpot) => {
  if (!isPlainObject(raw)) return null;
  const grooming = {};
  for (const tool of TOOLS) {
    grooming[tool] = {};
    for (const spot of TOOL_SPOTS[tool]) {
      const value = isPlainObject(raw[tool]) ? raw[tool][spot] : undefined;
      grooming[tool][spot] = Number.isFinite(value)
        ? Math.min(strokesPerSpot, Math.max(0, Math.floor(value)))
        : 0;
    }
  }
  return suggestedTool(grooming, strokesPerSpot) === null ? null : grooming;
};

/**
 * Makes saved data readable: always a new, complete horse. Unreadable fields fall back to the
 * defaults of the box (invalid box = box 1); unknown fields are kept (SRT-R47).
 * @param {unknown} raw
 * @param {number} box
 * @param {{ extrasLimit: number, strokesPerSpot: number }} [tuning]
 */
export function sanitizeHorse(raw, box, tuning = TUNING.stable) {
  const number = isBox(box) ? box : 1;
  if (!isPlainObject(raw)) return createMoveInHorse(number);
  const defaults = BOXES[number - 1].defaults;
  const needs = isPlainObject(raw.needs) ? raw.needs : {};
  return {
    ...raw,
    name: readableName(raw.name),
    size: SIZES.includes(raw.size) ? raw.size : defaults.size,
    coat: COATS.includes(raw.coat) ? raw.coat : defaults.coat,
    marking: MARKINGS.includes(raw.marking) ? raw.marking : defaults.marking,
    needs: {
      ...needs,
      hunger: needs.hunger === true,
      thirst: needs.thirst === true,
      sweaty: needs.sweaty === true,
      grooming: sanitizeGrooming(needs.grooming, tuning.strokesPerSpot),
    },
    extrasGiven: Number.isFinite(raw.extrasGiven)
      ? Math.min(tuning.extrasLimit, Math.max(0, Math.floor(raw.extrasGiven)))
      : 0,
    boxState: BOX_STATES.includes(raw.boxState) ? raw.boxState : 'clean',
    blanket: raw.blanket === true,
    boost: raw.boost === true,
    place: PLACES.includes(raw.place) ? raw.place : 'box',
  };
}

/** The open needs in `NEEDS` order. Box state, extras and blanket are never needs. */
export function openNeeds(horse) {
  return NEEDS.filter((need) =>
    need === 'grooming' ? horse.needs.grooming !== null : horse.needs[need] === true,
  );
}

export function hasOpenNeeds(horse) {
  return openNeeds(horse).length > 0;
}
