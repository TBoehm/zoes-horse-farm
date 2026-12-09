// How the new horses show on the results screen (STA-022b). Up to two get one chip each; on a
// tablet three or more share one line with their count (a name is not known yet, rule 26), so
// that the results do not scroll.

export const COMPACT_FROM = 3;
export const TABLET_MIN = Object.freeze({ width: 700, height: 521 });

/** @returns {'chips' | 'count'} */
export function newHorsesForm(count, viewport) {
  const tablet = viewport.width >= TABLET_MIN.width && viewport.height >= TABLET_MIN.height;
  return tablet && count >= COMPACT_FROM ? 'count' : 'chips';
}
