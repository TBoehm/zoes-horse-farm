// The stable roster (stable concept R8, R25, R27, R33): which horses live in which box, which
// move-ins are pending and the reset. Works on the `stable` area of the save game. Pure functions;
// inputs are never changed, unknown fields are kept.
import { isPlainObject } from '../../shared/math.js';
import { BOX_COUNT } from './boxes.js';
import { createMoveInHorse, sanitizeHorse } from './horse-record.js';

const occupied = (stable, box) => isPlainObject(stable.horses) && isPlainObject(stable.horses[box]);

/** Boxes 2-8 (ascending, unique) whose condition is noted in `metBoxes` and that have no horse. */
export function pendingMoveIns(stable) {
  const met = Array.isArray(stable.metBoxes) ? stable.metBoxes : [];
  const boxes = [];
  for (let box = 2; box <= BOX_COUNT; box++) {
    if (met.includes(box) && !occupied(stable, box)) boxes.push(box);
  }
  return boxes;
}

/** The horse of `box` moves in; only for a pending move-in, otherwise the same `stable` comes back. */
export function moveIn(stable, box) {
  if (!pendingMoveIns(stable).includes(box)) return stable;
  return { ...stable, horses: { ...stable.horses, [box]: createMoveInHorse(box) } };
}

/** "Delete progress" (R33): only the start horse stays, with its name and looks; care state is new. */
export function resetStable(stable) {
  const start = sanitizeHorse(isPlainObject(stable.horses) ? stable.horses[1] : undefined, 1);
  return {
    ...stable,
    horses: {
      1: {
        ...start,
        needs: { ...start.needs, hunger: false, thirst: false, sweaty: false, grooming: null },
        extrasGiven: 0,
        boxState: 'clean',
        blanket: false,
        boost: false,
        place: 'box',
      },
    },
    selectedBox: 1,
    caredCount: 0,
    metBoxes: [],
  };
}
