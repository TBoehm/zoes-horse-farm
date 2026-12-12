// The pose of the roll trial (STA-033a, not shipped): pure keyframes of the bones of the horse as angles
// (rad) and meters, no three.js. Angles are the Euler angles of the bones of skeleton.js: a positive `rx`
// swings what hangs under the bone backwards (towards the tail), a negative one forwards.

const FRONT = { scapula: 0, shoulder: 0, elbow: 0, knee: 0, fetlock: 0, splay: 0 };
const HIND = { hip: 0, stifle: 0, hock: 0, fetlock: 0, splay: 0 };

/** A full pose; what is not given is the standing horse. */
export function pose(over = {}) {
  const { front = {}, hind = {}, ...rest } = over;
  return {
    drop: 0,
    pitch: 0,
    roll: 0,
    neck: [0, 0, 0, 0],
    neckYaw: 0,
    neckRoll: 0,
    tail: 0,
    ...rest,
    front: {
      L: { ...FRONT, ...(front.L ?? front) },
      R: { ...FRONT, ...(front.R ?? front) },
    },
    hind: {
      L: { ...HIND, ...(hind.L ?? hind) },
      R: { ...HIND, ...(hind.R ?? hind) },
    },
  };
}

const FOLDED_HIND = { hip: -0.9, stifle: 1.4, hock: -1.9 };
const FOLDED_FRONT = { shoulder: 0.9, elbow: -0.2, knee: 2.6 };
const SIDE_LEGS = {
  front: { shoulder: 0.5, elbow: 0.5, knee: 1.6 },
  hind: { hip: -0.5, stifle: 0.6, hock: -0.7 },
  neck: [0.3, 0.3, 0.2, 0],
  tail: 0.9,
};

// the movement: down on the knees, onto the breast bone, onto the side, over the back and back again,
// up on the forelegs, up on the hindlegs
export const ROLL_KEYS = [
  { name: 'stand', t: 0, pose: pose() },
  {
    name: 'kneel',
    t: 1,
    pose: pose({
      drop: 0.3,
      pitch: 0.15,
      front: { shoulder: 0.3, knee: 2.0 },
      neck: [-0.1, 0, 0, 0],
    }),
  },
  {
    name: 'sternal',
    t: 2.2,
    pose: pose({ drop: 0.7, tail: 0.9, front: FOLDED_FRONT, hind: FOLDED_HIND }),
  },
  { name: 'side', t: 3.4, pose: pose({ drop: 0.7, roll: 1.45, ...SIDE_LEGS }) },
  { name: 'back', t: 4.8, pose: pose({ drop: 0.7, roll: 2.9, ...SIDE_LEGS }) },
  { name: 'side-again', t: 6.2, pose: pose({ drop: 0.7, roll: 1.45, ...SIDE_LEGS }) },
  {
    name: 'sternal-again',
    t: 7.4,
    pose: pose({ drop: 0.7, tail: 0.9, front: FOLDED_FRONT, hind: FOLDED_HIND }),
  },
  {
    name: 'front-up',
    t: 8.4,
    pose: pose({
      drop: 0.55,
      pitch: -0.3,
      tail: 0.5,
      front: { shoulder: -0.1 },
      hind: FOLDED_HIND,
      neck: [-0.2, 0, 0, 0],
    }),
  },
  { name: 'up', t: 10, pose: pose() },
];
export const ROLL_SECONDS = 10;

const smooth = (x) => x * x * (3 - 2 * x);
const mix = (a, b, k) =>
  typeof a === 'number' ? a + (b - a) * k : a.map((v, i) => mix(v, b[i], k));
const blend = (a, b, k) => {
  if (typeof a === 'number' || Array.isArray(a)) return mix(a, b, k);
  return Object.fromEntries(Object.keys(a).map((key) => [key, blend(a[key], b[key], k)]));
};

/** The pose at `seconds` of the movement; `over` replaces the pose with one made by hand. */
export function rollPose(seconds, over = null) {
  if (over) return pose(over);
  const keys = ROLL_KEYS;
  const s = Math.max(0, Math.min(ROLL_SECONDS, seconds));
  let i = 0;
  while (i < keys.length - 2 && s > keys[i + 1].t) i += 1;
  const a = keys[i];
  const b = keys[Math.min(i + 1, keys.length - 1)];
  const k = b.t === a.t ? 0 : smooth(Math.max(0, Math.min(1, (s - a.t) / (b.t - a.t))));
  return blend(a.pose, b.pose, k);
}
