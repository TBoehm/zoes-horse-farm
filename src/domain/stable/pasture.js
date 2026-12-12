// Who goes out to the pasture or comes back into the box by themselves (stable concept R43). Pure
// functions: the randomness is injected, time arrives as steps, nothing is changed in the inputs.
//
//   autoMove({ horses, focusBox, pinned, busy }, rng) → { box, to: 'box' | 'pasture' } | null
//   pastureTick(state, dt, rng) → { state, due }       the beat of the changes (about one a minute)
//   deferTick()                                         the short wait after a try that found nobody
import { isPlainObject } from '../../shared/math.js';
import { TUNING } from '../sim/tuning.js';
import { BOX_COUNT } from './boxes.js';
import { hasOpenNeeds } from './horse-record.js';

/**
 * Which horse changes its place by itself (R43). `horses` maps box → horse record (the sanitized
 * `stable.horses`); `focusBox` is the box in front of which the camera stands or whose close view is
 * open (that horse never goes); `pinned` are the boxes of horses that the child brought out or in
 * during this visit (they stay where they are until the stable is left); `busy`: another change
 * runs (at most one horse at a time). A horse in its box goes out only without an open need
 * (R14); a horse on the pasture may always come in. The choice among the candidates is by chance.
 * @returns {{ box: number, to: 'box'|'pasture' }|null}
 */
export function autoMove({ horses, focusBox = null, pinned = [], busy = false }, rng) {
  if (busy || !isPlainObject(horses)) return null;
  const candidates = [];
  for (let box = 1; box <= BOX_COUNT; box += 1) {
    const horse = horses[box];
    if (!isPlainObject(horse) || box === focusBox || pinned.includes(box)) continue;
    if (horse.place === 'pasture') candidates.push({ box, to: 'box' });
    else if (!hasOpenNeeds(horse)) candidates.push({ box, to: 'pasture' });
  }
  if (candidates.length === 0) return null;
  return candidates[Math.min(candidates.length - 1, Math.floor(rng() * candidates.length))];
}

/** The seconds to the next change: at least `minS`, and `meanS` on average (the rest is exponential). */
function wait(rng) {
  const { meanS, minS } = TUNING.stable.pasture.autoMove;
  return minS - (meanS - minS) * Math.log(1 - rng());
}

/**
 * The beat of the changes by themselves: `state` is `{ remainingS }` (or `null` at the start), `dt`
 * the stable time that has passed (only finite steps above 0 count). `due` is true once, when the
 * wait ends; the next wait is drawn then.
 * @returns {{ state: { remainingS: number }, due: boolean }}
 */
export function pastureTick(state, dt, rng) {
  const current = state ?? { remainingS: wait(rng) };
  if (!Number.isFinite(dt) || dt <= 0) return { state: current, due: false };
  const remainingS = current.remainingS - dt;
  if (remainingS > 0) return { state: { remainingS }, due: false };
  return { state: { remainingS: wait(rng) }, due: true };
}

/** The state after a try that found nobody who could go: the next try comes soon. */
export function deferTick() {
  return { remainingS: TUNING.stable.pasture.autoMove.retryS };
}
