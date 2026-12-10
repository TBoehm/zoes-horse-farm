// The lead rope as a curve (STA-028). Pure: no three.js, no DOM.
//
//   ropeCurve(ring, rightHand, leftHand, out)   ROPE_POINTS points of a rope of ROPE_LENGTH_M
//
// The rope runs from the ring of the halter to her right hand (a little slack), on to her left hand
// (a loop between the hands) and ends there in two small loops that hang from the hand. It goes
// through each hand and never round it. The slack is shared by the two parts so that the length of
// the rope stays the same whatever the distance of the hands (a rope does not stretch); when the
// hands are further apart than the rope allows, it hangs straight and is a little longer.
export const ROPE_LENGTH_M = 2.0;
/** Points of the curve: 8 segments to the right hand, 8 to the left hand, 2 x 4 for the loops. */
export const ROPE_POINTS = 25;

const SEGMENTS_A = 8;
const SEGMENTS_B = 8;
const LOOP_SEGMENTS = 4;
/** The radius of an end loop (m) and the rope that the two loops use (diamonds of 4 segments). */
const LOOP_RADIUS = 0.045;
const LOOP_ROPE = 2 * 4 * LOOP_RADIUS * Math.SQRT2;
/** No point of the rope is lower than this (m). */
const FLOOR_M = 0.3;

const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);

/** Writes `count` + 1 points of a sagging line from `a` to `b` (sag in m) into out[from..]. */
function sagging(out, from, count, a, b, sag) {
  for (let i = 0; i <= count; i += 1) {
    const u = i / count;
    const p = out[from + i];
    p.x = a.x + (b.x - a.x) * u;
    p.y = Math.max(FLOOR_M, a.y + (b.y - a.y) * u - sag * 4 * u * (1 - u));
    p.z = a.z + (b.z - a.z) * u;
  }
}

/** The sag of a line of chord `d` that has to be `extra` longer (parabola: arc = d + 8 h^2 / 3d). */
const sagFor = (d, extra) => Math.sqrt(Math.max(0, (3 * d * extra) / 8));

/**
 * The points of the rope. `out` (ROPE_POINTS points { x, y, z }) is filled and returned when it is
 * given, so that the frame allocates nothing.
 */
export function ropeCurve(ring, rightHand, leftHand, out = null) {
  const pts = out ?? Array.from({ length: ROPE_POINTS }, () => ({ x: 0, y: 0, z: 0 }));
  const dA = dist(ring, rightHand);
  const dB = dist(rightHand, leftHand);
  const target = ROPE_LENGTH_M - LOOP_ROPE;
  const shareA = dA / Math.max(1e-6, dA + dB);
  const shape = (extra) => {
    sagging(pts, 0, SEGMENTS_A, ring, rightHand, sagFor(dA, extra * shareA));
    sagging(pts, SEGMENTS_A, SEGMENTS_B, rightHand, leftHand, sagFor(dB, extra * (1 - shareA)));
    let sum = 0;
    for (let i = 1; i <= SEGMENTS_A + SEGMENTS_B; i += 1) sum += dist(pts[i], pts[i - 1]);
    return sum;
  };
  // the slack that makes the rope as long as it is: the length grows with it (bisection)
  let [lo, hi] = [0, 2];
  if (shape(0) < target) {
    for (let pass = 0; pass < 24; pass += 1) {
      const mid = (lo + hi) / 2;
      if (shape(mid) < target) lo = mid;
      else hi = mid;
    }
    shape(lo);
  }
  // two small loops that hang from the left hand: out and back to the hand (never round it)
  const base = SEGMENTS_A + SEGMENTS_B;
  const hx = rightHand.x - leftHand.x;
  const hz = rightHand.z - leftHand.z;
  const hl = Math.hypot(hx, hz) || 1;
  const tx = hx / hl;
  const tz = hz / hl;
  for (let loop = 0; loop < 2; loop += 1) {
    const sign = loop === 0 ? 1 : -1;
    for (let k = 1; k <= LOOP_SEGMENTS; k += 1) {
      const a = (k / LOOP_SEGMENTS) * 2 * Math.PI;
      const p = pts[base + loop * LOOP_SEGMENTS + k];
      p.x = leftHand.x + tx * sign * LOOP_RADIUS * Math.sin(a);
      p.z = leftHand.z + tz * sign * LOOP_RADIUS * Math.sin(a);
      p.y = Math.max(FLOOR_M, leftHand.y - LOOP_RADIUS * (1 - Math.cos(a)));
    }
  }
  return pts;
}
