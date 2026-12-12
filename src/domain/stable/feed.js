// Concentrate feed of the stable (stable concept R46, R47): a small portion at the feeding place
// that makes the horse faster and lets it jump higher for its next riding unit. It is no care: it
// satisfies no need, is no extra and does not count towards cared-for horses. The kind is not
// saved. Pure functions; inputs are never changed.

/** The kinds of concentrate feed; all three have the same effect. */
export const CONCENTRATES = Object.freeze(['oats', 'muesli', 'pellets']);

/** Closed list of reactions of `giveConcentrate` (`null` stands for an invalid kind). */
export const CONCENTRATE_REACTIONS = Object.freeze(['concentrate', 'alreadyBoosted']);

/**
 * Gives the horse its portion. At most one unused portion exists per horse (R46): a horse that has
 * one reacts with 'alreadyBoosted' and the record stays the very same object.
 * @param {object} record the horse record
 * @param {string} kind one of `CONCENTRATES`
 * @returns {{ record: object, reaction: 'concentrate'|'alreadyBoosted'|null }}
 */
export function giveConcentrate(record, kind) {
  if (!CONCENTRATES.includes(kind)) return { record, reaction: null };
  if (record.boost === true) return { record, reaction: 'alreadyBoosted' };
  return { record: { ...record, boost: true }, reaction: 'concentrate' };
}
