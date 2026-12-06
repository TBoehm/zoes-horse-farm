// Tuning of a horse size (stable concept R12, R13): the riding horse uses TUNING as it is; the
// pony differs only in its length-dependent distances (`TUNING.sizes.pony`: fence distance and
// rear length), everything else (jump, speed, agility, scoring) is the very same object.
import { TUNING } from './tuning.js';

/**
 * @param {string} size 'horse' | 'pony'; anything else counts as 'horse'
 * @param {object} [base] the tuning to derive from (default TUNING)
 * @returns {object} `base` itself for the horse, a frozen copy with the pony's values otherwise
 */
export function tuningForSize(size, base = TUNING) {
  if (size !== 'pony') return base;
  return Object.freeze({
    ...base,
    horse: Object.freeze({ ...base.horse, ...base.sizes.pony }),
  });
}
