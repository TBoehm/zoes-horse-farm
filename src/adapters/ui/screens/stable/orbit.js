// Pure helpers of walking around the horse while grooming (stable concept R40/R41, STA-031; spec
// docs/specs/pferdestall/STA-031-rundum-putzen.md). No DOM, no three.js, no state. The camera goes
// around the standing horse; `yaw` is the angle of the camera round it (0 = aisle side, growing to
// the tail side) and is never saved. `dir` is the direction in the picture: -1 left (a swipe to the
// left, the left button, ArrowLeft), 1 right. A swipe to the left turns the horse in the picture to
// the left, so `yaw` grows (the camera goes to its right, like a turntable seen from above).
import { TUNING } from '../../../../domain/sim/tuning.js';

const QUARTER = Math.PI / 2;
const TWO_PI = 2 * Math.PI;

/** The four view directions: aisle side, tail, wall side, head. */
export const ORBIT_STOPS = Object.freeze([0, QUARTER, Math.PI, 3 * QUARTER]);

/** A camera that is this close (rad) to a view direction already stands on it. */
export const STOP_EPS = 0.05;

/** The yaw after a swipe of `dx` pixels over a free picture of `freeWidth` pixels. */
export function swipeYaw(yaw, dx, freeWidth, turn = TUNING.stable.orbit.swipeTurn) {
  if (!(freeWidth > 0)) return yaw;
  return yaw - (dx / freeWidth) * turn;
}

/**
 * The next view direction in direction `dir` (-1 left: `yaw` grows, 1 right: it falls), unbounded
 * (four taps to the right are -2 pi). A camera on a view direction goes on to the following one.
 */
export function nextStop(yaw, dir) {
  if (dir === -1) return (Math.floor((yaw + STOP_EPS) / QUARTER) + 1) * QUARTER;
  return (Math.ceil((yaw - STOP_EPS) / QUARTER) - 1) * QUARTER;
}

/** The yaw of the whole round that `yaw` is nearest to (where "back" glides to). */
export const nearestRound = (yaw) => Math.round(yaw / TWO_PI) * TWO_PI;

/**
 * What a press means at its start: on a tool button it is the button's drag, on the horse it grooms,
 * anywhere else it may become walking around (rule 40: a press on the horse is never walking).
 * @returns {'button'|'groom'|'orbit'}
 */
export function pressKind({ onButton = false, onHorse = false } = {}) {
  if (onButton) return 'button';
  return onHorse ? 'groom' : 'orbit';
}

/**
 * Whether a press that began on free space turns the camera, from its start and its latest point
 * (`{ x, y }`) and the minimum travel (px): 'pending' until the way is `minTravel` long, then 'orbit'
 * when it runs more across than up or down, else 'none' (a vertical drag does nothing).
 */
export function orbitIntent(start, now, minTravel) {
  const dx = now.x - start.x;
  const dy = now.y - start.y;
  if (Math.hypot(dx, dy) < minTravel) return 'pending';
  return Math.abs(dx) > Math.abs(dy) ? 'orbit' : 'none';
}

/** The yaw from which the camera looks straight at `point` ({ x, z }) of a horse with `centre`. */
export function spotYaw(point, centre) {
  const dx = point.x - centre.x;
  const dz = point.z - centre.z;
  if (Math.hypot(dx, dz) < 0.05) return 0;
  return Math.atan2(dx, dz);
}

/** The signed way (rad, -pi..pi] from `from` to `to` round the circle. */
export function turnBetween(from, to) {
  let d = (to - from) % TWO_PI;
  if (d > Math.PI) d -= TWO_PI;
  else if (d <= -Math.PI) d += TWO_PI;
  return d;
}

/**
 * The hint after "this spot is already clean": `open` lists the open spots of the tool as
 * `{ spot, yaw, inView, dist }` (`yaw` the view direction that looks straight at the spot, `inView`
 * whether a tap from here meets it, `dist` the pixel distance of its point to the one just worked
 * on). A spot in view is the hint (the nearest one); else the button with the shorter turn to a
 * spot, the right one when both are as short. `null` when the tool has no open spot.
 * @returns {{ spot: string }|{ dir: -1|1 }|null}
 */
export function orbitHint(yaw, open) {
  if (!Array.isArray(open) || open.length === 0) return null;
  const seen = open.filter((entry) => entry.inView);
  if (seen.length > 0) {
    const best = seen.reduce((a, b) => (b.dist < a.dist ? b : a));
    return { spot: best.spot };
  }
  let left = Infinity; // the way that the left button (yaw grows) takes to the nearest spot
  let right = Infinity;
  for (const entry of open) {
    const d = turnBetween(yaw, entry.yaw);
    if (d > 0) left = Math.min(left, d);
    else right = Math.min(right, -d);
  }
  return { dir: left < right - STOP_EPS ? -1 : 1 };
}
