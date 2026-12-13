// The pose of a horse that lies down, rolls and gets up (STA-033c, R45; docs/specs/pferdestall/STA-033-koppel.md,
// "Wälzen"). Pure: no three.js, no DOM, no clock; the time comes in as `dt`, the chance as `rng`. It grew from
// the pose table of the trial of STA-033a (dev/roll-trial-pose.js).
//
//   const l = createLying({ size, rng, side: 1, rounds: 1, restS: 1 });
//   const frame = stepLying(l, dt);    // → the frame for horse.setLying(frame), or null when the movement is over
//   lyingSeconds(l)                    // the whole time of the movement (s)
//   lyingPhase(l)                      // 'lieDown' | 'roll' | 'getUp' | 'shake'
//   hurryLying(l)                      // the horse has to get up now: on to the getUp at three times the pace, no shake
//
// A frame (reused by the next step) is what index.js puts on the bones, added to the standing horse:
//   lift, pitch, roll           the body: how far it sinks (m, negative), tilts forward and rolls about its axis (rad)
//   front.L/R {scapula, shoulder, elbow, knee, fetlock, splay}   the foreleg as bone angles (rad)
//   hind.L/R  {hip, stifle, hock, fetlock, splay}                the hind leg
//   fold { front, hind }        0..1 how far the legs are folded by hand (0: the leg IK keeps the hooves on the ground)
//   neck[4], neckYaw, neckRoll  added to neck1..neck3 and the head
//   tail[5]                     added to the five tail bones; hair 0..1 how far the hair lies still (no springs)
// The object itself is put on the ground by the horse (the lowest vertex of the body rests at ground level).
//
// The movement: down on the knees (the forelegs fold, the hind legs keep their hooves on the ground and bend), onto
// the breast bone, onto the side, over the back and back again (`rounds` times), up on the forelegs, up on the hind
// legs, then the shake. Angles: a positive `rx` swings what hangs under the bone backwards (towards the tail),
// a negative one forwards (skeleton.js). The size changes nothing in the angles (the lowest point is found on the
// model), only the legs of the pony are shorter, which the ground contact takes up.
import { clamp } from './math.js';

const FRONT0 = { scapula: 0, shoulder: 0, elbow: 0, knee: 0, fetlock: 0, splay: 0 };
const HIND0 = { hip: 0, stifle: 0, hock: 0, fetlock: 0, splay: 0 };

/** A pose of the table; what is not given is the standing horse. */
function pose(over = {}) {
  const { front = {}, hind = {}, ...rest } = over;
  return {
    lift: 0,
    pitch: 0,
    roll: 0,
    neck: [0, 0, 0, 0],
    neckYaw: 0,
    neckRoll: 0,
    tail: [0, 0, 0, 0, 0],
    hair: 0,
    foldF: 0,
    foldH: 0,
    ...rest,
    front: { L: { ...FRONT0, ...(front.L ?? front) }, R: { ...FRONT0, ...(front.R ?? front) } },
    hind: { L: { ...HIND0, ...(hind.L ?? hind) }, R: { ...HIND0, ...(hind.R ?? hind) } },
  };
}

const FOLDED_HIND = { hip: -0.9, stifle: 1.0, hock: -1.9 };
const FOLDED_FRONT = { shoulder: 0.9, elbow: -0.2, knee: 2.6 };
const SIDE_LEGS = {
  front: { shoulder: 0.5, elbow: 0.5, knee: 1.6 },
  hind: { hip: -0.5, stifle: 0.6, hock: -0.7 },
  neck: [0.3, 0.3, 0.2, 0],
};
const TAIL_UP = [0.9, 0, 0, 0, 0];
const TAIL_SIT = [1.3, 0.5, 0.2, 0, 0];

/** The poses of the movement; `t` is the time (s) in the table. */
export const POSES = Object.freeze({
  stand: pose(),
  bow0: pose({
    lift: -0.1,
    pitch: 0.05,
    foldF: 1,
    front: { shoulder: 0.1, knee: 0.9 },
  }),
  bow: pose({
    lift: -0.4,
    pitch: 0.1,
    foldF: 1,
    front: { shoulder: 0.3, knee: 1.2 },
    neck: [-0.1, 0, 0, 0],
  }),
  kneel: pose({
    lift: -0.52,
    pitch: 0.12,
    foldF: 1,
    front: { shoulder: 0.3, knee: 2.0 },
    neck: [-0.1, 0, 0, 0],
  }),
  settle: pose({
    lift: -0.66,
    foldF: 1,
    foldH: 0.5,
    tail: TAIL_UP,
    front: { shoulder: 0.5, elbow: -0.2, knee: 2.6 },
    hind: FOLDED_HIND,
    hair: 1,
  }),
  sternal: pose({
    lift: -0.7,
    foldF: 1,
    foldH: 1,
    tail: TAIL_UP,
    front: FOLDED_FRONT,
    hind: FOLDED_HIND,
    hair: 1,
  }),
  side: pose({ lift: -0.7, roll: 1.45, foldF: 1, foldH: 1, hair: 1, tail: TAIL_UP, ...SIDE_LEGS }),
  back: pose({ lift: -0.7, roll: 2.9, foldF: 1, foldH: 1, hair: 1, tail: TAIL_UP, ...SIDE_LEGS }),
  push: pose({
    lift: -0.7,
    pitch: -0.15,
    foldF: 1,
    foldH: 1,
    hair: 1,
    tail: TAIL_SIT,
    front: { shoulder: 0.5, elbow: 0.2, knee: 2.0 },
    hind: FOLDED_HIND,
    neck: [-0.1, 0, 0, 0],
  }),
  reach: pose({
    lift: -0.6,
    pitch: -0.3,
    foldF: 1,
    foldH: 1,
    hair: 1,
    tail: TAIL_SIT,
    front: { shoulder: -0.3, elbow: 0.8, knee: 2.0 },
    hind: FOLDED_HIND,
    neck: [-0.15, 0, 0, 0],
  }),
  sphinx: pose({
    lift: -0.55,
    pitch: -0.3,
    foldF: 1,
    foldH: 1,
    hair: 1,
    tail: TAIL_SIT,
    front: { shoulder: -0.8, elbow: -0.2, knee: 0.8 },
    hind: FOLDED_HIND,
    neck: [-0.2, 0, 0, 0],
  }),
  frontUp: pose({
    lift: -0.42,
    pitch: -0.55,
    foldF: 1,
    foldH: 1,
    hair: 1,
    tail: TAIL_SIT,
    front: { shoulder: -0.1 },
    hind: FOLDED_HIND,
    neck: [-0.2, 0, 0, 0],
  }),
});

const smooth = (x) => x * x * (3 - 2 * x);
const mix = (a, b, k) =>
  typeof a === 'number' ? a + (b - a) * k : a.map((v, i) => mix(v, b[i], k));
const blend = (a, b, k) => {
  if (typeof a === 'number' || Array.isArray(a)) return mix(a, b, k);
  return Object.fromEntries(Object.keys(a).map((key) => [key, blend(a[key], b[key], k)]));
};

const SHAKE = Object.freeze({ seconds: 2.2, hz: 5.5, roll: 0.07, yaw: 0.22 });

/** The key list (name, seconds from the start) of a movement with `rounds` rolls over the back and `restS` of rest. */
function timeline(rounds, restS) {
  const keys = [
    { phase: 'lieDown', t: 0, key: 'stand' },
    { phase: 'lieDown', t: 0.4, key: 'bow0' },
    { phase: 'lieDown', t: 0.9, key: 'bow' },
    { phase: 'lieDown', t: 1.8, key: 'kneel' },
    { phase: 'lieDown', t: 2.4, key: 'settle' },
    { phase: 'lieDown', t: 3.0, key: 'sternal' },
  ];
  let t = 3.0 + restS;
  if (restS > 0) keys.push({ phase: 'lieDown', t, key: 'sternal' });
  for (let r = 0; r < rounds; r += 1) {
    keys.push({ phase: 'roll', t: (t += 1.2), key: 'side' });
    keys.push({ phase: 'roll', t: (t += 1.4), key: 'back' });
    keys.push({ phase: 'roll', t: (t += 1.4), key: 'side' });
    keys.push({ phase: 'roll', t: (t += 1.2), key: 'sternal' });
  }
  keys.push({ phase: 'getUp', t: (t += 0.6), key: 'push' });
  keys.push({ phase: 'getUp', t: (t += 0.4), key: 'reach' });
  keys.push({ phase: 'getUp', t: (t += 0.4), key: 'sphinx' });
  keys.push({ phase: 'getUp', t: (t += 0.9), key: 'frontUp' });
  keys.push({ phase: 'getUp', t: (t += 1.5), key: 'stand' });
  return { keys, upS: t };
}

/**
 * A new movement. `side`: 1 rolls over the left side first, −1 over the right; `rounds`: how often it rolls to the back
 * and over (1 or 2); `restS`: the pause on the breast bone before it rolls.
 */
export function createLying({ side = 1, rounds = 1, restS = 1 } = {}) {
  const r = clamp(Math.round(rounds), 1, 3);
  const rest = clamp(restS, 0, 6);
  const { keys, upS } = timeline(r, rest);
  return {
    side: side < 0 ? -1 : 1,
    keys,
    upS,
    totalS: upS + SHAKE.seconds,
    t: 0,
    getUpS: keys.find((k) => k.phase === 'getUp').t,
    hurry: false,
    frame: makeFrame(),
    done: false,
  };
}

function makeFrame() {
  return {
    lift: 0,
    pitch: 0,
    roll: 0,
    front: { L: { ...FRONT0 }, R: { ...FRONT0 } },
    hind: { L: { ...HIND0 }, R: { ...HIND0 } },
    fold: { front: 0, hind: 0 },
    neck: [0, 0, 0, 0],
    neckYaw: 0,
    neckRoll: 0,
    tail: [0, 0, 0, 0, 0],
    hair: 0,
  };
}

export const lyingSeconds = (l) => l.totalS;

/** The pace at which a horse that has to get up now goes through the rest of its movement before the get-up. */
const HURRY_PACE = 3;

/** The horse has to get up now (it is called): the movement goes on at HURRY_PACE until the get-up, and ends standing. */
export function hurryLying(l) {
  l.hurry = true;
}

/** The phase of the movement at its time. */
export function lyingPhase(l) {
  if (l.t >= l.upS) return 'shake';
  let phase = 'lieDown';
  for (const k of l.keys) if (l.t >= k.t) phase = k.phase;
  return phase;
}

/** The pose of the table at `seconds` (the blend of the two keys round it), as a plain pose. */
function sample(l, seconds) {
  const keys = l.keys;
  const s = clamp(seconds, 0, l.upS);
  let i = 0;
  while (i < keys.length - 2 && s > keys[i + 1].t) i += 1;
  const a = keys[i];
  const b = keys[Math.min(i + 1, keys.length - 1)];
  const k = b.t === a.t ? 0 : smooth(clamp((s - a.t) / (b.t - a.t), 0, 1));
  return blend(POSES[a.key], POSES[b.key], k);
}

/** The frame of a pose of the table (turned to `side`), for tests and the developer page. */
export function poseFrame(p, side = 1, frame = makeFrame()) {
  put(frame, p, side < 0 ? -1 : 1);
  return frame;
}

/** Writes the pose of the table into the frame, turned to the side of the movement. */
function put(frame, p, side) {
  const m = side;
  frame.lift = p.lift;
  frame.pitch = p.pitch;
  frame.roll = p.roll * m;
  const legs = (to, from, keys) => {
    for (const key of keys) to[key] = from[key];
  };
  // mirrored: the left pose goes to the right leg
  for (const [dst, src] of [
    ['L', m > 0 ? 'L' : 'R'],
    ['R', m > 0 ? 'R' : 'L'],
  ]) {
    legs(frame.front[dst], p.front[src], ['scapula', 'shoulder', 'elbow', 'knee', 'fetlock']);
    frame.front[dst].splay = p.front[src].splay * m;
    legs(frame.hind[dst], p.hind[src], ['hip', 'stifle', 'hock', 'fetlock']);
    frame.hind[dst].splay = p.hind[src].splay * m;
  }
  frame.fold.front = p.foldF;
  frame.fold.hind = p.foldH;
  for (let i = 0; i < 4; i++) frame.neck[i] = p.neck[i];
  frame.neckYaw = p.neckYaw * m;
  frame.neckRoll = p.neckRoll * m;
  for (let i = 0; i < 5; i++) frame.tail[i] = p.tail[i];
  frame.hair = p.hair;
}

/** Advances the movement by `dt` seconds; the frame for `setLying`, or null when the movement is over. */
export function stepLying(l, dt) {
  if (l.done) return null;
  l.t += Math.max(0, dt) * (l.hurry && l.t < l.getUpS ? HURRY_PACE : 1);
  // (a horse that was hurried goes on at once when it stands: no shake)
  if (l.t >= l.totalS || (l.hurry && l.t >= l.upS)) {
    l.done = true;
    return null;
  }
  const frame = l.frame;
  if (l.t < l.upS) {
    put(frame, sample(l, l.t), l.side);
    return frame;
  }
  // the shake: standing, the body, the neck and the head turn quickly to and fro and fade out
  put(frame, POSES.stand, l.side);
  const u = (l.t - l.upS) / SHAKE.seconds;
  const fade = Math.sin(Math.PI * clamp(u, 0, 1)) ** 0.5 * (1 - u);
  const wave = Math.sin(2 * Math.PI * SHAKE.hz * (l.t - l.upS));
  frame.roll = SHAKE.roll * fade * wave;
  frame.neckYaw = SHAKE.yaw * fade * wave;
  frame.neck[3] = 0.1 * fade;
  frame.tail[0] = 0.5 * fade;
  return frame;
}
