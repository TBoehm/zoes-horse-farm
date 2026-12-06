// Horse appearance values the player can choose from (concept: "My horse", stable concept R3, R11).
// The five original coats stay first; dun and palomino were added after them.
export const COATS = ['chestnut', 'bay', 'black', 'grey', 'pinto', 'dun', 'palomino'];
export const MARKINGS = ['none', 'star', 'blaze', 'snip'];
/** Horse sizes; the size is not stored in the save game yet. */
export const SIZES = Object.freeze(['horse', 'pony']);

/** Appearance of a new horse; single source for the save schema and the 3D view. */
export const DEFAULT_APPEARANCE = Object.freeze({ coat: 'bay', marking: 'star', size: 'horse' });
