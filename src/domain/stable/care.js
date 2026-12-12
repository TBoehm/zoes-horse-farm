// Care rules of the stable (stable concept R14, R16-R24): which needs a ride opens and what each
// care action does. Every action returns `{ horse, reaction, satisfied }`: the new horse (the same
// object when nothing changed), exactly one reaction from `REACTIONS` (`null` for an invalid
// input) and the need the action satisfied (or `null`). Pure functions; inputs are never changed.
import { TUNING } from '../sim/tuning.js';
import { BODY_TOOLS, spotDone, suggestedTool, TOOL_SPOTS, toolDone, TOOLS } from './grooming.js';
import { freshGrooming, hasOpenNeeds } from './horse-record.js';

/** Closed list of reactions; the view maps them to animation, sound and speech bubbles. */
export const REACTIONS = Object.freeze([
  'eats',
  'full',
  'drinks',
  'notThirsty',
  'dirtFalls',
  'spotDone',
  'toolDone',
  'alreadyClean',
  'spotClean',
  'toolClean',
  'enjoysPet',
  'mucked',
  'bedded',
  'boxTidy',
  'needsBedding',
  'needsMucking',
  'walkStart',
  'washStart',
  'blanketOn',
  'blanketOff',
]);

/** Treats that satisfy no need; all share one limit per care round (R18). */
export const EXTRAS = Object.freeze(['treat', 'carrot', 'apple']);

const result = (horse, reaction, satisfied = null) => ({ horse, reaction, satisfied });
const invalid = (horse) => result(horse, null);
const withNeed = (horse, need, value) => ({ ...horse, needs: { ...horse.needs, [need]: value } });

/** A ride opens all four needs, dirties the box and gives the horse new extras (R14). */
export function applyRideNeeds(horse) {
  return {
    ...horse,
    needs: {
      ...horse.needs,
      hunger: true,
      thirst: true,
      sweaty: true,
      grooming: freshGrooming(),
    },
    boxState: 'dirty',
    extrasGiven: 0,
  };
}

/** Hay satisfies hunger; an extra (`EXTRAS`) counts towards the limit and satisfies nothing. */
export function feed(horse, food, tuning = TUNING.stable) {
  if (food === 'hay') {
    return horse.needs.hunger
      ? result(withNeed(horse, 'hunger', false), 'eats', 'hunger')
      : result(horse, 'full');
  }
  if (!EXTRAS.includes(food)) return invalid(horse);
  return horse.extrasGiven < tuning.extrasLimit
    ? result({ ...horse, extrasGiven: horse.extrasGiven + 1 }, 'eats')
    : result(horse, 'full');
}

export function water(horse) {
  return horse.needs.thirst
    ? result(withNeed(horse, 'thirst', false), 'drinks', 'thirst')
    : result(horse, 'notThirsty');
}

// Shared by strokes and taps; `tap` completes the spot at once.
function groom(horse, tool, spot, tuning, tap) {
  const { strokesPerSpot } = tuning;
  if (!TOOLS.includes(tool) || !TOOL_SPOTS[tool].includes(spot)) return invalid(horse);
  const base = BODY_TOOLS.includes(tool) && horse.blanket ? { ...horse, blanket: false } : horse;
  const grooming = base.needs.grooming;
  if (grooming === null) return result(base, 'alreadyClean');
  if (spotDone(grooming, tool, spot, strokesPerSpot)) {
    // honest feedback (R41): say whether the tool or only this spot is finished
    const toolFinished = toolDone(grooming, tool, strokesPerSpot);
    return result(base, toolFinished ? 'toolClean' : 'spotClean');
  }
  const current = grooming[tool]?.[spot];
  const strokes = tap
    ? strokesPerSpot
    : (Number.isFinite(current) && current > 0 ? current : 0) + 1;
  const next = { ...grooming, [tool]: { ...grooming[tool], [spot]: strokes } };
  let reaction = 'dirtFalls';
  if (toolDone(next, tool, strokesPerSpot)) reaction = 'toolDone';
  else if (spotDone(next, tool, spot, strokesPerSpot)) reaction = 'spotDone';
  const allDone = suggestedTool(next, strokesPerSpot) === null;
  return result(
    withNeed(base, 'grooming', allDone ? null : next),
    reaction,
    allDone ? 'grooming' : null,
  );
}

/** One stroke with a tool on a spot (R19). */
export function groomStroke(horse, tool, spot, tuning = TUNING.stable) {
  return groom(horse, tool, spot, tuning, false);
}

/** Tapping a spot: the game performs the strokes, the spot is done at once. */
export function groomSpot(horse, tool, spot, tuning = TUNING.stable) {
  return groom(horse, tool, spot, tuning, true);
}

export function pet(horse) {
  return result(horse, 'enjoysPet');
}

export function muckOut(horse) {
  if (horse.boxState === 'dirty') return result({ ...horse, boxState: 'mucked' }, 'mucked');
  return result(horse, horse.boxState === 'mucked' ? 'needsBedding' : 'boxTidy');
}

export function bedDown(horse) {
  if (horse.boxState === 'mucked') return result({ ...horse, boxState: 'clean' }, 'bedded');
  return result(horse, horse.boxState === 'dirty' ? 'needsMucking' : 'boxTidy');
}

/** Bedding down is selectable once the box is no longer dirty (R21). */
export function canBedDown(horse) {
  return horse.boxState !== 'dirty';
}

/** Starts the dry walk or the wash (R22); both satisfy "sweaty", the wash removes the blanket. */
export function startAftercare(horse, kind) {
  if (kind !== 'dryWalk' && kind !== 'wash') return invalid(horse);
  let next = kind === 'wash' && horse.blanket ? { ...horse, blanket: false } : horse;
  const wasSweaty = next.needs.sweaty;
  if (wasSweaty) next = withNeed(next, 'sweaty', false);
  return result(next, kind === 'wash' ? 'washStart' : 'walkStart', wasSweaty ? 'sweaty' : null);
}

export function setBlanket(horse, on) {
  if (typeof on !== 'boolean') return invalid(horse);
  return result(
    horse.blanket === on ? horse : { ...horse, blanket: on },
    on ? 'blanketOn' : 'blanketOff',
  );
}

/** "Cared for" (R24): this action satisfied a need and no need is open any more. */
export function isCared(outcome) {
  return outcome.satisfied !== null && !hasOpenNeeds(outcome.horse);
}
