// The stable time (stable concept R43): the time in which horses change their place by themselves.
// It runs only while the stable is open, the app is in the foreground and nothing blocks it: no run
// (aftercare, the way to the feeding place, going out, bringing in), no move-in, no getting ready,
// no tips and no "Look/Name". Pure: time arrives as steps, the clock of the screen is not read here and
// the chance comes from outside. The beat itself (about one change a minute) is `pastureTick`.
import { deferTick, pastureTick } from '../domain/stable/pasture.js';

/** The views of the flow in which the stable time runs. */
const RUNNING_VIEWS = Object.freeze(['aisle', 'close', 'pasture', 'rideChoice']);

/** A step is cut to this many seconds: a frame after a long pause counts as one short step. */
export const MAX_STEP_S = 0.25;

/**
 * Does the stable time run in this state of the flow? `foreground`: the app is in the foreground;
 * `ready`: the stable is on screen (no veil, no lost picture).
 */
export function stableTimeRuns(state, { foreground = true, ready = true } = {}) {
  if (!state || !foreground || !ready) return false;
  if (!RUNNING_VIEWS.includes(state.view)) return false;
  // a horse that is called in from the pasture view is a run too (R43)
  if (typeof state.bring?.current === 'number') return false;
  return (state.run ?? null) === null;
}

/**
 * The stable time of one visit. `advance(dt, running)` adds the step when `running` and returns true
 * once when a change is due (the caller then asks `autoMoveHorse`; with nobody to move it calls
 * `defer()`); `reset()` starts a new visit.
 */
export function createStableTime({ rng }) {
  let beat = null;
  return {
    advance(dt, running) {
      if (!running || !Number.isFinite(dt) || dt <= 0) return false;
      const out = pastureTick(beat, Math.min(dt, MAX_STEP_S), rng);
      beat = out.state;
      return out.due;
    },
    defer() {
      beat = deferTick();
    },
    reset() {
      beat = null;
    },
  };
}
