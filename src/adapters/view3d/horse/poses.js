// Key poses for jump, hop and refusal (pure, no three.js).
// A pose vector holds body/neck values and, per leg, the hoof offset relative to the rest position
// in the local frame of the leg's parent bone (i.e. body-relative), plus flexions.
import { clamp } from '../../../shared/math.js';
import { REST } from './anatomy.js';

export const POSE_KEYS = [
  'pitch', // body pitch, + = nose down (rad)
  'dy', // extra body height (m)
  'bend', // back arch (bascule), + = round back
  'neck', // neck, + = forward/down
  'head', // head at the poll, + = nose towards the chest
  'tail', // tail lift
  'pivot', // z of the ground pivot for pitch (m)
];
const LEG_KEYS = ['dz', 'dy', 'flex', 'past'];
export const LEG_OFFSET = POSE_KEYS.length;
export const POSE_SIZE = POSE_KEYS.length + 4 * LEG_KEYS.length;

function pose(base, legs) {
  const v = new Array(POSE_SIZE).fill(0);
  POSE_KEYS.forEach((k, i) => (v[i] = base[k] ?? 0));
  legs.forEach((l, i) => {
    for (let j = 0; j < 4; j++) v[LEG_OFFSET + i * 4 + j] = l[j];
  });
  return v;
}

// Legs: [LF, RF, LH, RH] each [dz, dy, flex, past]. Approach on the left lead; landing first on
// the non-leading (RF), then on the leading foreleg (LF).
export const JUMP_KEYS = [
  // J = 0: approach (neutral)
  pose({ pivot: -0.6 }, [
    [0, 0, 0, 0],
    [0, 0, 0, 0],
    [0, 0, 0, 0],
    [0, 0, 0, 0],
  ]),
  // 0.5: take-off – forehand lifts, hind legs step far under
  pose({ pitch: -0.22, neck: -0.12, head: 0.05, tail: 0.2, pivot: -0.3 }, [
    [0.22, 0.4, 1.7, 0.9],
    [0.26, 0.3, 1.4, 0.7],
    [0.36, 0.0, 0.05, 0.0],
    [0.3, 0.0, 0.05, 0.0],
  ]),
  // 1.0: hindquarters push off, forelegs tightly folded
  pose({ pitch: -0.4, bend: 0.02, neck: 0.12, head: 0.08, tail: 0.4, pivot: -0.3 }, [
    [0.26, 0.66, 2.6, 1.3],
    [0.3, 0.62, 2.5, 1.25],
    [-0.08, 0.0, -0.15, -0.25],
    [-0.12, 0.0, -0.15, -0.25],
  ]),
  // 1.5: flight – bascule, neck long forward/down, hind legs trailing
  pose({ pitch: 0.04, bend: 0.14, neck: 0.42, head: 0.12, tail: 0.6, pivot: 0.1 }, [
    [0.18, 0.7, 2.8, 1.4],
    [0.21, 0.68, 2.75, 1.35],
    [-0.36, 0.3, 0.5, 0.6],
    [-0.4, 0.27, 0.5, 0.6],
  ]),
  // 2.0: forelegs extend for landing, hind legs folded
  pose({ pitch: 0.24, bend: 0.05, neck: 0.02, head: 0.02, tail: 0.5, pivot: 0.65 }, [
    [0.2, 0.12, 0.15, 0.15],
    [0.1, 0.02, 0.0, 0.0],
    [0.3, 0.3, 0.7, 0.8],
    [0.26, 0.28, 0.7, 0.8],
  ]),
  // 2.5: forehand landed, hind legs come forward under the body
  pose({ pitch: 0.1, bend: -0.02, neck: -0.18, head: -0.08, tail: 0.3, pivot: 0.65 }, [
    [0.06, 0.0, 0, 0],
    [-0.14, 0.0, 0, 0],
    [0.36, 0.16, 0.5, 0.5],
    [0.3, 0.22, 0.6, 0.5],
  ]),
  // 3.0: canter away (neutral)
  pose({ pivot: 0.65 }, [
    [0, 0, 0, 0],
    [0, 0, 0, 0],
    [0, 0, 0, 0],
    [0, 0, 0, 0],
  ]),
];

// refusal "stop": abrupt braking, forelegs braced, haunches lowered, head up
export const STOP_POSE = pose(
  { pitch: -0.1, dy: -0.05, neck: -0.5, head: -0.25, tail: 0.1, pivot: 0.7 },
  [
    [0.24, 0, -0.1, -0.15],
    [0.2, 0, -0.1, -0.15],
    [0.34, 0, 0.25, 0.1],
    [0.3, 0, 0.25, 0.1],
  ],
);

/** Phase + progress → continuous jump parameter J ∈ [0, 3]. */
export function jumpParam(jump) {
  if (!jump) return 0;
  const p = clamp(jump.progress ?? 0, 0, 1);
  if (jump.phase === 'takeoff') return p;
  if (jump.phase === 'flight') return 1 + p;
  return 2 + p;
}

/** Catmull-Rom over evenly spaced key poses (spacing 0.5 in J). */
export function samplePoses(keys, J, out = new Array(POSE_SIZE)) {
  const x = clamp(J / 0.5, 0, keys.length - 1);
  const i = Math.min(keys.length - 2, Math.floor(x));
  const t = x - i;
  const k0 = keys[Math.max(0, i - 1)];
  const k1 = keys[i];
  const k2 = keys[i + 1];
  const k3 = keys[Math.min(keys.length - 1, i + 2)];
  const t2 = t * t;
  const t3 = t2 * t;
  for (let j = 0; j < POSE_SIZE; j++) {
    out[j] =
      0.5 *
      (2 * k1[j] +
        (-k0[j] + k2[j]) * t +
        (2 * k0[j] - 5 * k1[j] + 4 * k2[j] - k3[j]) * t2 +
        (-k0[j] + 3 * k1[j] - 3 * k2[j] + k3[j]) * t3);
  }
  return out;
}

// Knocked jump (rule 23): the touching pair of legs is moved so that its hooves reach the pole.
// The domain announces the group, the pole top and the share of the jump at which the hooves reach
// the pole (horse.jump.contact*), plus the offsets of the hooves from the reference point
// (TUNING.jump.contact). Around that moment the view blends the hoof position of the two legs
// towards "pole top, contact offset", whatever the natural jump pose is at that moment. The
// blend is a smooth envelope over J, so there is no pop at any transition (rule 24).
// Leg order [LF, RF, LH, RH], each [dz, dy, flex, past] as in JUMP_KEYS.
const CONTACT_LEGS = { front: [0, 1], hind: [2, 3] };
// the hoof gets this far into the pole line (m) so the touch reads as a touch
const CONTACT_SINK = 0.02;
// the legs move to the pole over this much of J before the contact and release over this much after
const CONTACT_RISE = { front: 1.4, hind: 0.8 };
const CONTACT_FALL = 0.5;
// lowest leg pose height (m above the rest hoof) the legs reach down to in the contact pose: a
// foreleg cannot stretch fully in the air (soft reach zone in index.js), a hind leg can
const CONTACT_REACH_MIN = { front: 0.14, hind: -0.03 };
const REST_Z = [REST.front.hoof[2], REST.front.hoof[2], REST.hind.hoof[2], REST.hind.hoof[2]];
// the horse object origin is the ground under the front hooves at rest
const ORIGIN_Z = REST.front.hoof[2];

/** Smooth 0..1..0 envelope (raised cosine) around the contact parameter Jc. */
export function contactEnvelope(J, Jc, group = 'front') {
  const rise = CONTACT_RISE[group] ?? CONTACT_RISE.front;
  if (J <= Jc - rise || J >= Jc + CONTACT_FALL) return 0;
  const t = J < Jc ? (Jc - J) / rise : (J - Jc) / CONTACT_FALL;
  return 0.5 + 0.5 * Math.cos(Math.PI * t);
}

/**
 * Hoof of `leg` in a pose vector, relative to the horse origin on the ground (before the lift by
 * the domain height y): `along` ahead of the origin, `height` above the ground. The body pitch
 * turns the leg pose about the ground pivot, as the body is placed in index.js.
 */
export function hoofPoint(pose, leg, out = { along: 0, height: 0 }) {
  const p = pose[0];
  const piv = pose[6];
  const o = LEG_OFFSET + leg * 4;
  const yb = pose[o + 1];
  const zb = REST_Z[leg] + pose[o] - piv;
  out.height = yb * Math.cos(p) - zb * Math.sin(p);
  out.along = piv + yb * Math.sin(p) + zb * Math.cos(p) - ORIGIN_Z;
  return out;
}

/**
 * Moves the touching legs of the jump pose `out` (unweighted) so that at J == Jc their hooves are
 * at `lead` ahead of the origin (negative: behind) and at the pole top `top`, the body being `y`
 * above the ground. Elsewhere the hooves blend smoothly back to the natural pose.
 * @param {{group: 'front'|'hind', J: number, Jc: number, top: number, y: number, offset: number}} c
 */
export function applyContact(out, c) {
  const legs = CONTACT_LEGS[c.group];
  const e = contactEnvelope(c.J, c.Jc, c.group);
  if (!legs || e <= 0) return out;
  const piv = out[6];
  // wanted hoof points (relative to the ground pivot frame, before the pitch is changed)
  const want = legs.map((leg) => {
    const nat = hoofPoint(out, leg);
    return {
      leg,
      dyNat: out[LEG_OFFSET + leg * 4 + 1],
      h: nat.height + (c.top - CONTACT_SINK - c.y - nat.height) * e,
      a: nat.along + (c.offset - nat.along) * e + ORIGIN_Z - piv,
    };
  });
  // A nose-up pitch lifts the forelegs so far that they cannot reach down to the pole: flatten the
  // body just enough for the hooves to get there (at most fully, towards 0).
  const p0 = out[0];
  let k = 1;
  const reachMin = CONTACT_REACH_MIN[c.group];
  if (Math.min(...want.map((w) => bodyDy(w, p0))) < reachMin) {
    let lo = 0;
    let hi = 1;
    for (let i = 0; i < 14; i++) {
      const mid = (lo + hi) / 2;
      if (Math.min(...want.map((w) => bodyDy(w, p0 * mid))) < reachMin) hi = mid;
      else lo = mid;
    }
    k = lo;
  }
  const p = p0 * k;
  out[0] = p;
  const sp = Math.sin(p);
  const cp = Math.cos(p);
  for (const w of want) {
    const o = LEG_OFFSET + w.leg * 4;
    const dy = bodyDy(w, p);
    out[o] = -w.h * sp + w.a * cp - (REST_Z[w.leg] - piv);
    out[o + 1] = dy;
    // the leg unfolds as far as the hoof comes down
    const q = smooth01((w.dyNat - 0.02) / 0.18);
    const r = clamp(dy / Math.max(w.dyNat, 1e-3), 0, 1);
    const f = 1 + (r - 1) * q;
    out[o + 2] *= f;
    out[o + 3] *= f;
  }
  return out;
}

// leg pose height (body frame) of the wanted hoof point for the body pitch p
function bodyDy(w, p) {
  return w.h * Math.cos(p) + w.a * Math.sin(p);
}

function smooth01(x) {
  const t = clamp(x, 0, 1);
  return t * t * (3 - 2 * t);
}
