// Stable use cases (stable concept R8, R14-R28, R32, R33, R46, R47): the one writer of the `stable` area.
// The rules live in domain/stable and domain/horse; this service reads the area (always sanitized),
// applies one rule and saves the result at once, and only when something changed (R32).
// Importing it registers the stable area, the migration from version 1 and `stableHelpSeen`.
import { isPlainObject } from '../shared/math.js';
import { COATS, MARKINGS, SIZES } from '../domain/horse/appearance.js';
import { cleanName } from '../domain/horse/horse-name.js';
import { BADGE_IDS, COURSE_IDS } from '../domain/progress/badges.js';
import { sanitizeProgress } from '../domain/progress/progress.js';
import { TUNING } from '../domain/sim/tuning.js';
import { BOX_COUNT, BOXES } from '../domain/stable/boxes.js';
import { giveConcentrate as giveHorseConcentrate } from '../domain/stable/feed.js';
import {
  applyRideNeeds as openRideNeeds,
  bedDown,
  canBedDown,
  feed,
  groomSpot,
  groomStroke,
  isCared,
  muckOut,
  pet,
  setBlanket,
  startAftercare,
  water,
} from '../domain/stable/care.js';
import {
  openSpots,
  SPOTS,
  spotDirt,
  suggestedTool,
  toolDone,
  TOOLS,
} from '../domain/stable/grooming.js';
import { openNeeds } from '../domain/stable/horse-record.js';
import { autoMove } from '../domain/stable/pasture.js';
import * as roster from '../domain/stable/roster.js';
import { metBoxes as conditionsMet } from '../domain/stable/unlocks.js';
import { sanitizeStable } from './stable-schema.js';

const isBox = (box) => Number.isInteger(box) && box >= 1 && box <= BOX_COUNT;

const read = (store) => sanitizeStable(store.get('stable'));

const horseAt = (stable, box) =>
  isBox(box) && isPlainObject(stable.horses[box]) ? stable.horses[box] : null;

const sameValue = (a, b) => JSON.stringify(a) === JSON.stringify(b);

/** Saves `next` when it differs from `before`; returns whether it was saved. */
function commit(store, before, next) {
  if (sameValue(before, next)) return false;
  store.update('stable', () => next);
  return true;
}

const withHorse = (stable, box, horse) => ({
  ...stable,
  horses: { ...stable.horses, [box]: horse },
});

function viewOf(stable, box) {
  const horse = horseAt(stable, box);
  if (horse === null) return null;
  const { grooming } = horse.needs;
  return {
    box,
    name: horse.name,
    nameKey: BOXES[box - 1].defaults.nameKey,
    size: horse.size,
    coat: horse.coat,
    marking: horse.marking,
    open: openNeeds(horse),
    grooming: grooming === null ? null : structuredClone(grooming),
    toolsDone: Object.fromEntries(TOOLS.map((tool) => [tool, toolDone(grooming, tool)])),
    openSpots: Object.fromEntries(TOOLS.map((tool) => [tool, openSpots(grooming, tool)])),
    suggestedTool: suggestedTool(grooming),
    spotDirt: Object.fromEntries(SPOTS.map((spot) => [spot, spotDirt(grooming, spot)])),
    extrasLeft: TUNING.stable.extrasLimit - horse.extrasGiven,
    boxState: horse.boxState,
    canBedDown: canBedDown(horse),
    blanket: horse.blanket,
    // unused concentrate feed (R46, R47)
    boost: horse.boost,
    // where the horse is (R43): 'box' | 'pasture'
    place: horse.place,
  };
}

/** All eight boxes with their move-in condition and horse (or `null`), pending move-ins, counter. */
export function stableView(store) {
  const stable = read(store);
  return {
    selectedBox: stable.selectedBox,
    caredCount: stable.caredCount,
    pending: roster.pendingMoveIns(stable),
    nameAnswered: stable.nameAnswered,
    boxes: BOXES.map(({ box, condition }) => ({
      box,
      condition: condition ? { ...condition } : null,
      horse: viewOf(stable, box),
    })),
  };
}

/** The horse in `box`, or `null` for a free or invalid box. */
export function horseView(store, box) {
  return viewOf(read(store), box);
}

/** The horse the child rides and sees in the greeting (R28, R30). */
export function selectedHorse(store) {
  const stable = read(store);
  return viewOf(stable, stable.selectedBox);
}

/** Selects an occupied box (R28); free and invalid boxes are ignored. */
export function selectHorse(store, box) {
  const stable = read(store);
  if (horseAt(stable, box) === null) return;
  commit(store, stable, { ...stable, selectedBox: box });
}

/**
 * Renames the horse of `box`. Typing the language default name means "no own name" (R27).
 * @returns {boolean} false for an invalid name or a free box (nothing is saved)
 */
export function renameHorse(store, box, input, { defaultName } = {}) {
  const stable = read(store);
  const horse = horseAt(stable, box);
  const typed = cleanName(input);
  if (horse === null || typed === null) return false;
  const name = defaultName !== undefined && typed === defaultName ? null : typed;
  commit(store, stable, withHorse(stable, box, { ...horse, name }));
  return true;
}

/**
 * Saves size, coat and/or marking (values outside the choices are ignored).
 * @returns {{ size: string, coat: string, marking: string }|null} the saved looks, `null` for a free box
 */
export function setHorseAppearance(store, box, { size, coat, marking } = {}) {
  const stable = read(store);
  const horse = horseAt(stable, box);
  if (horse === null) return null;
  const next = {
    ...horse,
    size: SIZES.includes(size) ? size : horse.size,
    coat: COATS.includes(coat) ? coat : horse.coat,
    marking: MARKINGS.includes(marking) ? marking : horse.marking,
  };
  commit(store, stable, withHorse(stable, box, next));
  return { size: next.size, coat: next.coat, marking: next.marking };
}

/** The name question was answered or skipped (SRT-R43). */
export function setNameAnswered(store) {
  const stable = read(store);
  if (stable.nameAnswered) return;
  commit(store, stable, { ...stable, nameAnswered: true });
}

const NO_OUTCOME = () => ({
  reaction: null,
  satisfied: null,
  cared: false,
  blanketRemoved: false,
  newHorses: [],
});

// Maps a care action to its domain rule; `null` for an unknown action.
function applyAction(horse, action) {
  switch (action.type) {
    case 'feed':
      return feed(horse, action.food);
    case 'water':
      return water(horse);
    case 'groomStroke':
      return groomStroke(horse, action.tool, action.spot);
    case 'groomSpot':
      return groomSpot(horse, action.tool, action.spot);
    case 'pet':
      return pet(horse);
    case 'muckOut':
      return muckOut(horse);
    case 'bedDown':
      return bedDown(horse);
    case 'dryWalk':
    case 'wash':
      return startAftercare(horse, action.type);
    case 'blanket':
      return setBlanket(horse, action.on);
    case 'concentrate': {
      const given = giveHorseConcentrate(horse, action.kind);
      if (given.reaction === null) return null;
      return { horse: given.record, reaction: given.reaction, satisfied: null };
    }
    default:
      return null;
  }
}

// The facts the move-in conditions read (R25): finished courses, earned badges, cared-for count.
function factsOf(store, caredCount) {
  const progress = sanitizeProgress(store.get('progress'));
  return {
    finishedCourses: COURSE_IDS.filter((id) => isPlainObject(progress.courses[id])).map(Number),
    badgeCount: BADGE_IDS.filter((id) => Object.hasOwn(progress.badges, id)).length,
    caredCount,
  };
}

// Notes every condition that is met and not noted yet; returns those boxes (ascending).
function noteMetBoxes(store) {
  const stable = read(store);
  const known = stable.metBoxes;
  const added = conditionsMet(factsOf(store, stable.caredCount)).filter(
    (box) => !known.includes(box),
  );
  if (added.length === 0) return [];
  const noted = [...known, ...added].sort((a, b) => a - b);
  store.update('stable', () => ({ ...stable, metBoxes: noted }));
  return added;
}

/**
 * One care action on the horse of `box`, saved at once (R16-R24, R32). `cared`: the action closed
 * the last open need, the counter rose; `newHorses`: boxes whose condition this rise met (R26).
 * @returns {{ reaction: string|null, satisfied: string|null, cared: boolean,
 *   blanketRemoved: boolean, newHorses: number[] }}
 */
export function careFor(store, box, action) {
  const stable = read(store);
  const horse = horseAt(stable, box);
  if (horse === null || !isPlainObject(action)) return NO_OUTCOME();
  const result = applyAction(horse, action);
  if (result === null) return NO_OUTCOME();
  const cared = isCared(result);
  const outcome = {
    reaction: result.reaction,
    satisfied: result.satisfied,
    cared,
    blanketRemoved: horse.blanket && !result.horse.blanket,
    newHorses: [],
  };
  let next = result.horse === horse ? stable : withHorse(stable, box, result.horse);
  if (cared) next = { ...next, caredCount: stable.caredCount + 1 };
  commit(store, stable, next);
  if (cared) {
    // only conditions that this very rise of the counter met are reported; others stay silent
    const before = new Set(conditionsMet(factsOf(store, stable.caredCount)));
    outcome.newHorses = noteMetBoxes(store).filter((newBox) => !before.has(newBox));
  }
  return outcome;
}

/** A ride opens the needs of the horse (R14), saved at once. */
export function applyRideNeeds(store, box) {
  const stable = read(store);
  const horse = horseAt(stable, box);
  if (horse === null) return;
  commit(store, stable, withHorse(stable, box, openRideNeeds(horse)));
}

/** The blanket comes off at the start of a riding unit (R22). */
export function takeOffBlanket(store, box) {
  const stable = read(store);
  const horse = horseAt(stable, box);
  if (horse === null || !horse.blanket) return;
  commit(store, stable, withHorse(stable, box, { ...horse, blanket: false }));
}

/**
 * Gives the horse of `box` its concentrate feed (R46), saved at once. It changes no need, no extra
 * and not the cared-for counter.
 * @returns {{ reaction: 'concentrate'|'alreadyBoosted'|null }} `null`: free box or unknown kind
 */
export function giveConcentrate(store, box, kind) {
  const stable = read(store);
  const horse = horseAt(stable, box);
  if (horse === null) return { reaction: null };
  const result = giveHorseConcentrate(horse, kind);
  commit(store, stable, withHorse(stable, box, result.record));
  return { reaction: result.reaction };
}

/**
 * The concentrate feed of the horse of `box` is used up (a riding unit begins, R47), saved at once.
 * @returns {boolean} whether the horse had one
 */
export function consumeConcentrate(store, box) {
  const stable = read(store);
  const horse = horseAt(stable, box);
  if (horse === null || !horse.boost) return false;
  commit(store, stable, withHorse(stable, box, { ...horse, boost: false }));
  return true;
}

// The one writer of the place (R43): the change counts from its start and is saved at once.
function putAt(store, box, place) {
  const stable = read(store);
  const horse = horseAt(stable, box);
  if (horse === null || horse.place === place) return false;
  return commit(store, stable, withHorse(stable, box, { ...horse, place }));
}

/** The horse of `box` goes out to the pasture (R43); false when it is already there or the box is free. */
export function sendOut(store, box) {
  return putAt(store, box, 'pasture');
}

/** The horse of `box` comes back into its box (R43); false when it is already there or the box is free. */
export function bringIn(store, box) {
  return putAt(store, box, 'box');
}

/**
 * One horse changes its place by itself (R43; the choice is `autoMove` of the domain, the chance comes
 * from `rng`), saved at once. `focusBox`: the box of the camera, `pinned`: boxes of horses that the child
 * moved in this visit, `busy`: another change runs.
 * @returns {{ box: number, to: 'box'|'pasture' }|null} who goes where, or `null` when nobody does
 */
export function autoMoveHorse(store, { focusBox = null, pinned = [], busy = false } = {}, rng) {
  const move = autoMove({ horses: read(store).horses, focusBox, pinned, busy }, rng);
  if (move === null) return null;
  putAt(store, move.box, move.to);
  return move;
}

/**
 * Notes the move-in conditions that are met by now (without announcing anything, R26).
 * @returns {number[]} the newly met boxes, ascending
 */
export function syncMoveIns(store) {
  return noteMetBoxes(store);
}

/** Boxes 2-8 whose condition is met and that have no horse yet (ascending). */
export function pendingMoveIns(store) {
  return roster.pendingMoveIns(read(store));
}

/** The horse of a pending box moves in (R8, R26, R27). @returns the view of the box afterwards */
export function moveIn(store, box) {
  const stable = read(store);
  commit(store, stable, roster.moveIn(stable, box));
  return horseView(store, box);
}

/** "Delete progress" for the stable (R33): only the start horse stays, everything else is new. */
export function resetStable(store) {
  store.update('stable', () => roster.resetStable(read(store)));
}
