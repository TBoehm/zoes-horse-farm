// Tuning of a riding unit with concentrate feed (stable concept R47): faster at trot and canter,
// quicker to speed up, a visibly higher arc over a clean jump and the hop. The target speed range
// of the jumps grows with the same factor (`jump.speedBand.scale`), so full speed is not punished.
// Everything else (gait limits, agility, zone, window, risk, refusal, scoring) stays the very same
// object. The allowed time of a course never reads this tuning: it always uses the base TUNING.
import { TUNING } from './tuning.js';

/**
 * @param {object} [base] the tuning to derive from (default TUNING; the pony's for a pony)
 * @returns {object} a frozen copy of `base` with the concentrate values
 */
export function tuningForBoost(base = TUNING) {
  const { speedFactor, accelFactor, extraClearanceM } = base.boost ?? TUNING.boost;
  const s = base.speeds;
  const c = base.control;
  const j = base.jump;
  return Object.freeze({
    ...base,
    speeds: Object.freeze({
      ...s,
      trotMedium: s.trotMedium * speedFactor,
      trotMax: s.trotMax * speedFactor,
      canterMedium: s.canterMedium * speedFactor,
      canterMax: s.canterMax * speedFactor,
    }),
    control: Object.freeze({
      ...c,
      speedUp: c.speedUp * accelFactor,
      canterDepart: c.canterDepart * accelFactor,
    }),
    jump: Object.freeze({
      ...j,
      flight: Object.freeze({ ...j.flight, clearance: j.flight.clearance + extraClearanceM }),
      hop: Object.freeze({ ...j.hop, height: j.hop.height + extraClearanceM }),
      speedBand: Object.freeze({ ...j.speedBand, scale: j.speedBand.scale * speedFactor }),
    }),
  });
}
