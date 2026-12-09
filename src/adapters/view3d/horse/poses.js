// Key poses for jump, hop and refusal (pure, no three.js).
// A pose vector holds body/neck values and, per leg, the hoof offset relative to the rest position
// in the local frame of the leg's parent bone (i.e. body-relative), plus flexions.
import { clamp } from '../../../shared/math.js';
import { REST } from './anatomy.js';
import { PROFILES } from './profile.js';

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
const PIVOT = POSE_KEYS.indexOf('pivot');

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

// --- sizes (STA-009) -----------------------------------------------------------------------------
// The key poses above are those of the horse. A profile gets its own copy: the fore/aft offsets of
// the hooves go with the length of the body (BODY_Z of profile.js, the ratio of the placed to the
// reference z of the hooves), the heights with the length of the legs (profile.legScale), the pivot
// of the body pitch with the length; angles stay. `profile.jump.hindLift` raises the hind hooves
// in the flight (keys J = 1.5, 2.0, 2.5), a hook for STA-015 (0 for both sizes today).
const LIFT_KEYS = [3, 4, 5];
const sizedPoses = new WeakMap();

function scalePose(key, sz, len) {
  const out = key.slice();
  out[PIVOT] *= sz;
  for (let leg = 0; leg < 4; leg++) {
    const o = LEG_OFFSET + leg * 4;
    out[o] *= sz;
    out[o + 1] *= len;
  }
  return out;
}

/**
 * Key poses, stop pose and the reference points of the hooves for a profile:
 * { jumpKeys, stopPose, restZ (per leg), originZ, reachMin }. For the horse these are the module
 * constants themselves.
 */
export function posesFor(profile = PROFILES.horse) {
  if (profile === PROFILES.horse) return HORSE_POSES;
  let set = sizedPoses.get(profile);
  if (!set) {
    const restZ = restZOf(profile.rest);
    const sz = restZ[0] / REST_Z[0];
    const len = profile.legScale;
    const jumpKeys = JUMP_KEYS.map((key, k) => {
      const out = scalePose(key, sz, len);
      if (LIFT_KEYS.includes(k)) {
        for (const leg of [2, 3]) out[LEG_OFFSET + leg * 4 + 1] += profile.jump.hindLift;
      }
      return out;
    });
    set = Object.freeze({
      jumpKeys,
      stopPose: scalePose(STOP_POSE, sz, len),
      restZ,
      originZ: restZ[0],
      reachMin: Object.freeze({
        front: CONTACT_REACH_MIN.front * len,
        hind: CONTACT_REACH_MIN.hind * len,
      }),
    });
    sizedPoses.set(profile, set);
  }
  return set;
}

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
// (TUNING.jump.contact) and whether the pole has fallen yet (horse.jump.fallen). Towards that
// moment the view blends the hoof position of the two legs towards "pole top, contact offset",
// whatever the natural jump pose is at that moment. The blend rises over J (so it starts at 0 at
// the start of the jump), is held until the pole has fallen (a frame may land a little after the
// contact share, and at a low frame rate several tenths of J) and is released over a fixed time,
// not over J, so that the release takes the same number of frames however fast the take-off is.
// Rule 24: the flattening of the body pitch that the reach needs is slew-limited per second.
// Leg order [LF, RF, LH, RH], each [dz, dy, flex, past] as in JUMP_KEYS.
export const CONTACT_LEGS = { front: [0, 1], hind: [2, 3] };
// the hoof gets this far into the pole line (m) so the touch reads as a touch
const CONTACT_SINK = 0.02;
// the legs move to the pole over this much of J before the contact (but not before J = 0)
const CONTACT_RISE = { front: 1.4, hind: 0.8 };
// J-based release, used when no time state is given
const CONTACT_FALL = 0.5;
// the contact is released over this time (s) once the pole has fallen; the hind hooves are held
// further behind the body and need longer to come back (the leg joints turn at most 20 rad/s)
export const CONTACT_RELEASE = 0.1;
export const CONTACT_RELEASE_HIND = 0.2;
// the body pitch that the reach needs to flatten changes by at most this much per second (rad)
const CONTACT_PITCH_SLEW = 8;
// while the legs leave the pole the body goes back to its pitch more slowly: a fast move of the
// pitch moves the hind hooves (long lever) by 0.1 m or more in the first frame after the fall
const CONTACT_PITCH_SLEW_RELEASE = 2;
// lowest leg pose height (m above the rest hoof) the legs reach down to in the contact pose: a
// foreleg cannot stretch fully in the air (soft reach zone in index.js), a hind leg can
const CONTACT_REACH_MIN = { front: 0.14, hind: -0.03 };
const restZOf = (rest) => [
  rest.front.hoof[2],
  rest.front.hoof[2],
  rest.hind.hoof[2],
  rest.hind.hoof[2],
];
const REST_Z = restZOf(REST);
// the horse object origin is the ground under the front hooves at rest
const ORIGIN_Z = REST.front.hoof[2];
const HORSE_POSES = Object.freeze({
  jumpKeys: JUMP_KEYS,
  stopPose: STOP_POSE,
  restZ: REST_Z,
  originZ: ORIGIN_Z,
  reachMin: CONTACT_REACH_MIN,
});

/** Time state of the contact pose of one horse (reset it when no knocked jump runs). */
export function createContactState() {
  return { sinceFall: -1, pitch: null, e: 0, rate: 0, lastJ: null, snap: null };
}

export function resetContactState(state) {
  state.sinceFall = -1;
  state.pitch = null;
  state.e = 0;
  state.rate = 0;
  state.lastJ = null;
  state.snap = null;
  return state;
}

const releaseTmp = new Array(POSE_SIZE);

/**
 * Smooth 0..1..0 envelope (raised cosine) around the contact parameter Jc. It rises over J up to
 * Jc (from 0 at J = 0 at the earliest). After Jc it falls over CONTACT_FALL of J, or, with
 * `held` (0..1), it is that factor instead (1 while the pole is still up).
 */
export function contactEnvelope(J, Jc, group = 'front', held = undefined) {
  const rise = CONTACT_RISE[group] ?? CONTACT_RISE.front;
  if (J >= Jc) {
    if (held !== undefined) return held;
    if (J >= Jc + CONTACT_FALL) return 0;
    return 0.5 + 0.5 * Math.cos((Math.PI * (J - Jc)) / CONTACT_FALL);
  }
  const start = Math.max(0, Jc - rise);
  if (J <= start) return 0;
  return 0.5 + 0.5 * Math.cos((Math.PI * (Jc - J)) / (Jc - start));
}

/**
 * Factor 1 → 0 of the release `t` seconds after the pole has fallen (raised cosine) over
 * `duration` s (CONTACT_RELEASE for the forelegs, CONTACT_RELEASE_HIND for the hind legs).
 */
export function contactRelease(t, duration = CONTACT_RELEASE) {
  if (t <= 0) return 1;
  if (t >= duration) return 0;
  return 0.5 + 0.5 * Math.cos((Math.PI * t) / duration);
}

/**
 * Hoof of `leg` in a pose vector, relative to the horse origin on the ground (before the lift by
 * the domain height y): `along` ahead of the origin, `height` above the ground. The body pitch
 * turns the leg pose about the ground pivot, as the body is placed in index.js. `w`: weight of the
 * pose in the body (pitch and pivot count by this much).
 */
export function hoofPoint(pose, leg, out = { along: 0, height: 0 }, w = 1, set = HORSE_POSES) {
  const p = pose[0] * w;
  const piv = pose[6] * w;
  const o = LEG_OFFSET + leg * 4;
  const yb = pose[o + 1];
  const zb = set.restZ[leg] + pose[o] - piv;
  out.height = yb * Math.cos(p) - zb * Math.sin(p);
  out.along = piv + yb * Math.sin(p) + zb * Math.cos(p) - set.originZ;
  return out;
}

/**
 * Moves the touching legs of the jump pose `out` (unweighted) so that at J == Jc their hooves are
 * at `offset` ahead of the origin (negative: behind) and at the pole top `top`, the body being `y`
 * above the ground. Elsewhere the hooves blend smoothly back to the natural pose.
 * `w` is the weight of the jump pose in the body (the pitch and the pivot only count by this much
 * when the horse is built, so the hoof target is computed for the pitch that is really there).
 * With `time` ({ state, dt, fallen }) the release is by time and the pitch change is slew-limited;
 * the envelope of this frame is left in time.state.e.
 * @param {{group: 'front'|'hind', J: number, Jc: number, top: number, y: number, offset: number,
 *   w?: number}} c
 * @param {{state: {sinceFall: number, pitch: number|null, e: number}, dt: number, fallen: boolean}} [time]
 * @param {object} [set] posesFor(profile): the reference points of the hooves of the size
 */
export function applyContact(out, c, time = null, set = HORSE_POSES) {
  const legs = CONTACT_LEGS[c.group];
  if (!legs) return out;
  const w = c.w ?? 1;
  let held;
  if (time) {
    const st = time.state;
    st.sinceFall = time.fallen ? (st.sinceFall < 0 ? 0 : st.sinceFall + time.dt) : -1;
    const release = c.group === 'hind' ? CONTACT_RELEASE_HIND : CONTACT_RELEASE;
    held = time.fallen ? contactRelease(st.sinceFall, release) : 1;
  }
  const e = contactEnvelope(c.J, c.Jc, c.group, held);
  if (time) {
    const st = time.state;
    st.e = e;
    // how fast the jump parameter runs (per second), to know where the pose will be
    if (st.lastJ !== null && time.dt > 0) {
      const inst = Math.max(0, (c.J - st.lastJ) / time.dt);
      st.rate = st.rate > 0 ? st.rate + 0.3 * (inst - st.rate) : inst;
    }
    st.lastJ = c.J;
  }
  if (e <= 0 && !(time && time.state.pitch !== null)) return out;
  const releasing = time && time.fallen && time.state.sinceFall > 0 && time.state.snap && e > 0;
  const piv = out[6] * w;
  // wanted hoof points (relative to the ground pivot frame, before the pitch is changed)
  const p0 = out[0];
  const want = legs.map((leg) => {
    const nat = hoofPoint(out, leg, undefined, w, set);
    return {
      leg,
      dyNat: out[LEG_OFFSET + leg * 4 + 1],
      h: nat.height + (c.top - CONTACT_SINK - c.y - nat.height) * e,
      a: nat.along + (c.offset - nat.along) * e + set.originZ - piv,
    };
  });
  // A nose-up pitch lifts the forelegs so far that they cannot reach down to the pole: flatten the
  // body just enough for the hooves to get there (at most fully, towards 0).
  let k = 1;
  const reachMin = set.reachMin[c.group];
  if (!releasing && e > 0 && Math.min(...want.map((q) => bodyDy(q, p0 * w))) < reachMin) {
    let lo = 0;
    let hi = 1;
    for (let i = 0; i < 14; i++) {
      const mid = (lo + hi) / 2;
      if (Math.min(...want.map((q) => bodyDy(q, p0 * w * mid))) < reachMin) hi = mid;
      else lo = mid;
    }
    k = lo;
  }
  let p = p0 * k;
  if (time) {
    // the pitch of the body that is really shown changes by at most this much per second
    const st = time.state;
    const last = st.pitch ?? p0;
    const slew = (releasing ? CONTACT_PITCH_SLEW_RELEASE : CONTACT_PITCH_SLEW) * time.dt;
    p = last + clamp(p - last, -slew, slew);
    st.pitch = e <= 0 && Math.abs(p - p0) < 1e-4 ? null : p;
  }
  out[0] = p;
  if (releasing) {
    // Rule 24: the touching legs leave the pole towards the pose they will have at the END of the
    // release (the natural pose a little later, by the pace of the jump), in one smooth move from
    // where they were held. A release towards the pose of this moment chases a pose that runs
    // away (the landing) and whips the hoof back, forward and back.
    const st = time.state;
    const duration = c.group === 'hind' ? CONTACT_RELEASE_HIND : CONTACT_RELEASE;
    const Jend = clamp(c.J + st.rate * Math.max(0, duration - st.sinceFall), 0, 3);
    samplePoses(set.jumpKeys, Jend, releaseTmp);
    const share = 1 - contactRelease(st.sinceFall, duration);
    for (const leg of legs) {
      const o = LEG_OFFSET + leg * 4;
      for (let i = 0; i < 4; i++) {
        out[o + i] = st.snap[leg][i] + (releaseTmp[o + i] - st.snap[leg][i]) * share;
      }
    }
    return out;
  }
  const pa = p * w; // the pitch of the body as it is built
  const sp = Math.sin(pa);
  const cp = Math.cos(pa);
  for (const q of want) {
    const o = LEG_OFFSET + q.leg * 4;
    const dy = bodyDy(q, pa);
    out[o] = -q.h * sp + q.a * cp - (set.restZ[q.leg] - piv);
    out[o + 1] = dy;
    // the leg unfolds as far as the hoof comes down
    const f1 = smooth01((q.dyNat - 0.02) / 0.18);
    const r = clamp(dy / Math.max(q.dyNat, 1e-3), 0, 1);
    const f = 1 + (r - 1) * f1;
    out[o + 2] *= f;
    out[o + 3] *= f;
  }
  if (time) {
    // where the legs are held, for the release
    const st = time.state;
    st.snap ??= [];
    for (const leg of legs)
      st.snap[leg] = out.slice(LEG_OFFSET + leg * 4, LEG_OFFSET + leg * 4 + 4);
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

// --- Clearance of the standing poles (rule 23, SRT-018) -----------------------------------------
// A clean jump must not take a leg through a standing pole. The domain announces the poles that
// still stand (`along` ahead of the reference point, `top`); a hoof that is within the window
// around a pole is held above its top by `margin`, whatever the pose or the gait puts there, and
// eased back outside the window. The raise is geometric, so it needs no state of its own; the
// leg joint limiter of index.js keeps the movement smooth.
export const CLEARANCE = Object.freeze({
  // the hoof is held above the pole top by this much (m)
  margin: 0.08,
  // the raise is full while the hoof is within this of the pole: behind it / before it (m); before
  // it the window is longer by what the horse covers in `lead` s, so that the legs, which turn at
  // a limited speed, start early enough
  holdBack: 0.3,
  holdAhead: 0.45,
  lead: 0.15,
  // a raise that is not needed any more goes away at most this fast (m/s)
  release: 4,
  // and eased out over this much more (m)
  ease: 0.35,
  // joint folds that go with a raise of 1 m of the hoof, per pair of legs: [flex, past]
  fold: Object.freeze({ front: [4, 2], hind: [1.7, 2] }),
});

/**
 * How far (m) a hoof at `along` ahead of the reference point and `height` above the ground must
 * be raised to clear the standing `poles` ([{ along, top, falls }], see the riding sim) at the
 * horse's `speed` (m/s). Legs that touch the falling pole (`touching`) ignore that one.
 */
export function clearanceRaise(along, height, poles, speed = 0, touching = false) {
  const k = CLEARANCE;
  const lead = speed * k.lead;
  let raise = 0;
  for (const pole of poles) {
    if (touching && pole.falls) continue;
    const gap = pole.along - along;
    const e = gap > 0 ? (gap - k.holdAhead - lead) / (k.ease + lead) : (-gap - k.holdBack) / k.ease;
    const bump = 1 - smooth01(e);
    if (bump > 0) raise = Math.max(raise, (pole.top + k.margin - height) * bump);
  }
  return raise;
}

/** Hoof of `leg` for a body frame: leg pose offsets (dz, dy) as in JUMP_KEYS, body pitch, pivot. */
export function hoofOfBody(
  leg,
  dz,
  dy,
  pitch,
  pivot,
  out = { along: 0, height: 0 },
  set = HORSE_POSES,
) {
  const zb = set.restZ[leg] + dz - pivot;
  out.height = dy * Math.cos(pitch) - zb * Math.sin(pitch);
  out.along = pivot + dy * Math.sin(pitch) + zb * Math.cos(pitch) - set.originZ;
  return out;
}

// --- Clean take-off from close to a pole (rule 23, SRT-018) ------------------------------------
// A forefoot that stands next to the pole when the jump starts has a few frames to come up above
// its top, and the leg joints turn at a limited speed. A horse that takes off from a deep spot
// rocks back: the trunk comes up steeper, the forearms and knees come up first, the hooves stay
// under the forearms instead of reaching forward (Bobbert and Santamaria 2005, see the appendix of
// the mini-spec). That is done only in a clean jump; the hanging leg of a knocked one reaches the
// rail from the front (contact, see applyContact). These are look values: Zoe checks them on the
// device.
export const TAKEOFF_CLEAR = Object.freeze({
  deep: Object.freeze({
    // gap (m) from the reference point to the nearest standing pole at the take-off: the rock back
    // is full up to `full` and gone from `none` on
    full: 0.4,
    none: 1.2,
    // forehooves pulled back (m), and the carpus folded more (rad)
    dz: 0.3,
    flex: 0.5,
    // extra nose-up pitch (rad); the shown body pitch changes at most `pitchSlew` rad/s in such a
    // jump, so that the root and the rider keep the angular speed of the other jumps
    pitch: 0.5,
    // over which part of the jump parameter J it comes in and goes out
    on: Object.freeze([0, 0.25]),
    off: Object.freeze([1.0, 2.0]),
  }),
  pitchSlew: 7,
  // a foreleg is raised over the poles at most this fast (m/s): a one-frame jump of the target
  // makes the joint limiter swing the hoof forward before it rises
  riseRate: 2,
  // hold of the rendered foreleg behind the pole: it keeps at least `gap` (m) behind the pole until
  // its lowest point (hoof or knee) is above the top by `above`; `k` is the gain per frame
  hold: Object.freeze({ gap: 0.2, above: 0.15, k: 1 }),
});

/** Share (0..1) of the deep take-off for the gap (m) between the reference point and the pole. */
export function deepOf(gap) {
  const d = TAKEOFF_CLEAR.deep;
  return 1 - smooth01((gap - d.full) / (d.none - d.full));
}

/**
 * Adds the deep take-off (`deep` 0..1, from deepOf) to the pose `out` at the jump parameter `J`:
 * the body rocks back (nose up) and the forelegs are pulled back and folded. Returns `out`.
 */
export function applyDeep(out, J, deep) {
  const d = TAKEOFF_CLEAR.deep;
  const k =
    deep *
    smooth01((J - d.on[0]) / (d.on[1] - d.on[0])) *
    (1 - smooth01((J - d.off[0]) / (d.off[1] - d.off[0])));
  if (k <= 0) return out;
  out[POSE_KEYS.indexOf('pitch')] -= d.pitch * k;
  for (const leg of [0, 1]) {
    const o = LEG_OFFSET + leg * 4;
    out[o] -= d.dz * k;
    out[o + 2] += d.flex * k;
  }
  return out;
}

/** 1 while the lowest point `low` (m) of a foreleg is below the pole top, 0 above top + margin. */
export function holdWeight(low, top) {
  return 1 - smooth01((low - top) / TAKEOFF_CLEAR.hold.above);
}

/**
 * One frame of the hold: the distance (m) a foreleg is shifted back so that its rendered front
 * (hoof or knee, `front` m ahead of the reference point) stays `hold.gap` behind the pole at
 * `poleAlong`, counting the `v · dt` the horse covers in the frame. `back` is the shift so far.
 */
export function holdBackStep(back, front, poleAlong, v, dt) {
  const h = TAKEOFF_CLEAR.hold;
  return Math.max(0, back + h.k * (front + v * dt - (poleAlong - h.gap)));
}
