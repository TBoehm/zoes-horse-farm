// Level-of-detail rule of the stable horses (stable concept rule 9). Pure: no three.js, no state.
//
//   horseTier({ level, box, focusBox }) → { tier: 'full' | 'calm', detail: 'low' | 'medium' | 'high' }
//
//   level      name of the graphics level ('low' | 'medium' | 'high'); unknown names count as 'low'
//   box        box number of the (occupied) horse that is asked about
//   focusBox   box in front of the camera; null or a free box means no horse is in front of it
//
// low:    the horse in front of the camera is full/low, all others calm/low
// medium: the horse in front of the camera is full/medium, all others calm/low
// high:   the horse in front of the camera is full/high, all others full/medium
// (the half frame rate of the other horses on 'high' is applied by the caller, not part of this)
const FULL = Object.freeze({
  low: Object.freeze({ tier: 'full', detail: 'low' }),
  medium: Object.freeze({ tier: 'full', detail: 'medium' }),
  high: Object.freeze({ tier: 'full', detail: 'high' }),
});
const CALM = Object.freeze({ tier: 'calm', detail: 'low' });

export function horseTier({ level, box, focusBox }) {
  const inFront = Number.isInteger(focusBox) && box === focusBox;
  if (level === 'high') return inFront ? FULL.high : FULL.medium;
  if (level === 'medium') return inFront ? FULL.medium : CALM;
  return inFront ? FULL.low : CALM;
}

// The horses on the pasture (STA-033a, rules 9 and 45): never calm, so that every behaviour shows.
//
//   pastureTier({ level, rank }) → { tier: 'full', detail, halfRate }
//   pastureShown({ outdoors, pastureView }) → whether the horses on the pasture are drawn
//
//   rank   0 for the horse nearest to the camera, 1 for the next one, and so on (unknown: the farthest)
//   high:   the four nearest horses are full/high, the others full/medium, all at the full frame rate
//   medium, low (and every unknown level): all horses are full/low, from rank 4 on at half the frame rate
//           (rule 45: half rate only on "Niedrig" and "Mittel")
const NEAR_HORSES = 4;
const PASTURE = Object.freeze({
  high: Object.freeze({
    near: Object.freeze({ tier: 'full', detail: 'high', halfRate: false }),
    far: Object.freeze({ tier: 'full', detail: 'medium', halfRate: false }),
  }),
  other: Object.freeze({
    near: Object.freeze({ tier: 'full', detail: 'low', halfRate: false }),
    far: Object.freeze({ tier: 'full', detail: 'low', halfRate: true }),
  }),
});

export function pastureTier({ level, rank }) {
  const set = level === 'high' ? PASTURE.high : PASTURE.other;
  return Number.isInteger(rank) && rank >= 0 && rank < NEAR_HORSES ? set.near : set.far;
}

/**
 * Are the horses on the pasture drawn? In the pasture view and from the yard and the lead path (the
 * camera outdoors) yes; in the aisle and the close view they may be off (rule 44).
 */
export function pastureShown({ outdoors = false, pastureView = false } = {}) {
  return Boolean(outdoors || pastureView);
}
