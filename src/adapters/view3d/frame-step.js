// Pure helper of the engine loop: the time step of a frame. The simulation never steps further
// than `TUNING.sim.maxDt`, so a frame after a pause (a tab in the background) does not jump ahead.
import { TUNING } from '../../domain/sim/tuning.js';

const FIRST_FRAME_S = 1 / 60;

/**
 * `time` and `last` are frame times in milliseconds (`last` is 0 before the first frame).
 * Returns `dt` (seconds, capped, for the simulation) and `rawDt` (seconds, as passed).
 */
export function frameStep(time, last) {
  if (!last) return { dt: FIRST_FRAME_S, rawDt: FIRST_FRAME_S };
  const rawDt = (time - last) / 1000;
  return { dt: Math.min(TUNING.sim.maxDt, rawDt), rawDt };
}
