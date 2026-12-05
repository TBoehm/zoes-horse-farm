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
