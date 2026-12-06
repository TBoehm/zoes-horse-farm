// Size profiles of the horse model (STA-009): everything that differs between the riding horse and
// the pony, in one place. Pure: no three.js, no DOM, no state at module level except the frozen
// profiles; no randomness, no clock.
//
//   const profile = profileFor('pony');       // unknown sizes give PROFILES.horse
//   profile.place(p, out)                      // reference space of the horse → space of this size
//   profile.rest / profile.seat                // rest pose (like REST in anatomy.js), rider's seat
//
// The horse is the reference profile: `place` is null and all values are the constants that the
// code used before there were sizes (the riding horse stays bit-identical). The shape tables
// (torso, neck, head, legs, tack) exist once, in the reference space of the horse; the pony is built
// from them through `place`, a smooth, invertible map (see docs/specs/pferdestall/architecture.md,
// "Festlegungen zum Pony-Körperbau"). These are display constants (like DETAIL and GAITS), not game
// values: those stay in domain/sim/tuning.js.
import { REST } from './anatomy.js';
import { smoothstep } from './math.js';

// --- the map of the pony ------------------------------------------------------------------------
// Body (everything but the head): x' = BODY_X · x, z' = BODY_Z · z, y' = Y(y). The slope of Y is
// the leg factor: hoof band HOOF, legs LEG, 1 from the underline of the chest up (the body above
// is only moved down), smooth steps in between. Measured on the model: withers 1.40 m, chest depth
// 0.52 × withers, body length (point of shoulder to point of buttock) 1.05 × withers.
const BODY_X = 0.95;
const BODY_Z = 0.87;
const HOOF = 0.85;
const LEG = 0.7;
// [from y, to y, slope at from, slope at to]
const SLOPES = Object.freeze([
  [0, 0.06, HOOF, HOOF],
  [0.06, 0.15, HOOF, LEG],
  [0.15, 0.75, LEG, LEG],
  [0.75, 1.05, LEG, 1],
]);
const Y_TOP = 1.05;
// ∫ smoothstep over [0, t]
const smoothIntegral = (t) => t * t * t - (t * t * t * t) / 2;

function pieceIntegral([a, b, s0, s1], y) {
  const t = Math.min(1, Math.max(0, (y - a) / (b - a)));
  return (Math.min(y, b) - a) * s0 + (s1 - s0) * (b - a) * smoothIntegral(t);
}
const Y_AT_TOP = SLOPES.reduce((sum, piece) => sum + pieceIntegral(piece, Y_TOP), 0);

/** Height of a body point of the pony for the height `y` of the reference space. */
function mapY(y) {
  if (y <= 0) return HOOF * y;
  if (y >= Y_TOP) return Y_AT_TOP + (y - Y_TOP);
  let sum = 0;
  for (const piece of SLOPES) {
    if (y <= piece[0]) break;
    sum += pieceIntegral(piece, y);
  }
  return sum;
}

// Head: scaled about the poll g (HEAD_SCALE), blended with the body map over a band of
// HEAD_BAND (m) in front of the plane through the poll with the normal HEAD_PLANE: the bisector
// of the end tangent of the neck and the axis of the head (the head hangs 55° below the tangent of
// the neck, so a plane normal to that tangent would cut the head).
const HEAD_SCALE = 0.85;
const HEAD_BAND = 0.12;
const HEAD_ANGLE = (55 * Math.PI) / 180;
const NECK_END = [0, 0.15, 0.165]; // last segment of the neck curve (neck.js), direction only
const HEAD_AXIS = [0, -Math.sin(HEAD_ANGLE), Math.cos(HEAD_ANGLE)];
const unit = (v) => {
  const l = Math.hypot(v[0], v[1], v[2]);
  return [v[0] / l, v[1] / l, v[2] / l];
};
const HEAD_PLANE = unit(
  ((a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]])(unit(NECK_END), HEAD_AXIS),
);
const POLL = REST.head;

/** The map of the pony; reads p, writes out (may be the same object) and returns out. */
function placePony(p, out) {
  const x = p.x;
  const y = p.y;
  const z = p.z;
  const bx = BODY_X * x;
  const by = mapY(y);
  const bz = BODY_Z * z;
  const d =
    (x - POLL[0]) * HEAD_PLANE[0] + (y - POLL[1]) * HEAD_PLANE[1] + (z - POLL[2]) * HEAD_PLANE[2];
  const w = smoothstep(-HEAD_BAND, 0, d);
  if (w <= 0) {
    out.x = bx;
    out.y = by;
    out.z = bz;
    return out;
  }
  const gy = mapY(POLL[1]);
  const gz = BODY_Z * POLL[2];
  const hx = BODY_X * POLL[0] + HEAD_SCALE * (x - POLL[0]);
  const hy = gy + HEAD_SCALE * (y - POLL[1]);
  const hz = gz + HEAD_SCALE * (z - POLL[2]);
  out.x = bx + (hx - bx) * w;
  out.y = by + (hy - by) * w;
  out.z = bz + (hz - bz) * w;
  return out;
}

// --- profiles -----------------------------------------------------------------------------------

const SEAT = [0, 1.63, 0.08]; // rider's seat point of the horse (skeleton.js SADDLE_SEAT)

const clone = (v) =>
  Array.isArray(v)
    ? v.map(clone)
    : v && typeof v === 'object'
      ? Object.fromEntries(Object.entries(v).map(([k, c]) => [k, clone(c)]))
      : v;

function deepFreeze(value) {
  if (value && typeof value === 'object') {
    for (const child of Object.values(value)) deepFreeze(child);
    Object.freeze(value);
  }
  return value;
}

const tmp = { x: 0, y: 0, z: 0 };
/** `[x, y, z]` of the reference space in the space of `profile` (a new array). */
export function restPoint(profile, a) {
  if (!profile.place) return [a[0], a[1], a[2]];
  tmp.x = a[0];
  tmp.y = a[1];
  tmp.z = a[2];
  profile.place(tmp, tmp);
  return [tmp.x, tmp.y, tmp.z];
}

/** The rest pose (shape of REST) of the pony: every point of REST through `place`. */
function placedRest(rest, place) {
  const at = (a) => {
    tmp.x = a[0];
    tmp.y = a[1];
    tmp.z = a[2];
    place(tmp, tmp);
    return [tmp.x, tmp.y, tmp.z];
  };
  const out = {};
  for (const [k, v] of Object.entries(rest)) {
    if (Array.isArray(v) && typeof v[0] === 'number') out[k] = at(v);
    else if (Array.isArray(v)) out[k] = v.map(at);
    else out[k] = Object.fromEntries(Object.entries(v).map(([n, a]) => [n, at(a)]));
  }
  return out;
}

const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);

const HORSE_HAIR = {
  maneThickness: 1, // × thickness of the mane
  maneFall: 0, // rad added to the spread of the mane over the side of the neck
  forelockThickness: 1,
  forelockEnd: 0.1, // end of the forelock along the head (m), without the jitter of the shape
  tailExtra: [], // points added to the centre line of the tail (reference space)
  tailRadius: 1,
};

const PONY_REST = placedRest(REST, placePony);
const PONY_LEG = dist(PONY_REST.front.shoulder, PONY_REST.front.hoof);
const HORSE_LEG = dist(REST.front.shoulder, REST.front.hoof);
const PONY_LEG_SCALE = PONY_LEG / HORSE_LEG;

export const PROFILES = deepFreeze({
  horse: {
    size: 'horse',
    place: null,
    rest: clone(REST),
    seat: [...SEAT],
    hair: { ...HORSE_HAIR, tailExtra: [] },
    earScale: 1,
    // length of the leg (shoulder joint to hoof) against the horse; the cadence follows from it
    legScale: 1,
    cadence: 1,
    // factor on the soft zone of the leg reach (index.js)
    softReach: 1,
    jump: { hindLift: 0 }, // extra lift of the hind hooves in the flight (m), see poses.js
  },
  pony: {
    size: 'pony',
    place: placePony,
    rest: PONY_REST,
    seat: restPoint({ place: placePony }, SEAT),
    hair: {
      maneThickness: 1.8,
      maneFall: 0.35,
      forelockThickness: 1.5,
      forelockEnd: 0.0975,
      tailExtra: [[0, 0.32, -0.93]],
      tailRadius: 1.25,
    },
    earScale: 0.85,
    legScale: PONY_LEG_SCALE,
    // Stride frequency against the horse. Similar motion at equal Froude number would ask for
    // 1 / √legScale (≈ 1.13), but then the stance leg of the pony turns the shoulder joint faster
    // than the limits of rule 24 allow (0.35-0.37 rad per frame at the start of a canter against
    // 0.35), and every value between 1.0 and 1.13 trades one limit of the continuity tests for
    // another (measured). The pony therefore keeps the cadence of the horse: its legs and strides
    // are shorter by `legScale`, and the model has the factor ready for STA-015 to set.
    cadence: 1,
    // Factor on the soft zone of the leg reach (index.js). The shorter leg turns its joints further
    // for the same hoof path, and the joint limits of rule 24 lag it behind the pole in a close
    // take-off; a zone of 1.28 times the scaled one (measured sweep 1.0-1.75: 1.25-1.3 keeps the hooves within 0.15 m
    // of the pole at every distance at 60 and 30 fps) keeps the legs ahead of the limits.
    softReach: 1.28 * PONY_LEG_SCALE,
    jump: { hindLift: 0 },
  },
});

/** The profile of a size ('horse' | 'pony'); anything else is the horse. */
export function profileFor(size) {
  return typeof size === 'string' && Object.hasOwn(PROFILES, size)
    ? PROFILES[size]
    : PROFILES.horse;
}
