// The rig of the stable horse for the care motion (STA-011): the chain neck1 → neck2 → neck3 → head
// (→ jaw) of a size as plain numbers, a forward calculation of it, and the targets of the head in the
// frame of `horse.object`, taken from the layout of the stable (stable/layout.js) and nowhere else.
// Pure: no three.js and no DOM at call time (the data come from the head tables of skeleton.js and
// geometry.js and the profile of the size), no state except the frozen rig of each size.
//
//   const rig = careRig('pony');             // memoized per size ('horse' | 'pony'; others: horse)
//   rig.pivot / rig.mouth / rig.star         rest points of the chain, the muzzle and the star
//   rig.targets                              hay, water, mangerLook, troughLook, camera
//   rig.walls                                planes and bodies that head and neck must keep out of
//   forward(rig, a, out)                     mouth, star, forehead normal, poll and the samples for
//                                            the pose `a` = [rx, ry] of neck1, neck2, neck3, head
//
// Everything is in the frame of horse.object: origin on the ground below the forelegs, +Z forward
// (towards the head wall), +X the left side of the horse (the aisle side), Y up. A bone turns about
// its own pivot by the Euler angles (rx, ry, 0) of three.js (order XYZ): + rx lowers what lies in
// front of it, + ry turns it to +X.
import { STABLE_LAYOUT, boxLayout } from '../stable/layout.js';
import { hayShape, waterShape } from '../stable/props.js';
import { closeShot } from '../stable/stable-camera.js';
import { bitRingPoint } from './geometry.js';
import { profileFor, restPoint } from './profile.js';
import { HEAD, headPoint } from './skeleton.js';

const SIZES = ['horse', 'pony'];
const WITHERS_M = 1.65;

/** The chain of bones that carries the head, in the order of the angle arrays. */
export const CHAIN = Object.freeze(['neck1', 'neck2', 'neck3', 'head']);

/**
 * Height of the muzzle over the water at which the horse points at the trough, and over the hay at
 * which it points at the manger (m, horse; the pony scales them). The spec said 0.35 m for both, but
 * the muzzle of the standing horse is only 0.12 m from the point 0.35 m over the hay (the head wall
 * is 8 cm in front of it), so standing and pointing at the manger could not be told apart.
 */
export const LOOK_ABOVE_HAY_M = 0.12;
/**
 * Where the horse points when it looks at the trough (m, horse; the pony scales them), relative to the
 * middle of the water: above it, towards the horse (+X, the aisle side) and forward (towards the head
 * wall). The trough is in the far back corner: the muzzle right over its middle would need a neck
 * turned 70 degrees away from the child, so the head would hide behind the neck. In front of the near
 * rim the head is turned about 35 degrees and the face stays in view.
 */
export const LOOK_TROUGH_M = Object.freeze({ up: 0.55, toward: 0.22, ahead: 0.3 });

// Hull of the head (s along the head, half width, forehead side, jaw side), see HEADT in geometry.js.
const HEAD_HULL = [
  [0.0, 0.095, 0.085, 0.135],
  [0.14, 0.124, 0.108, 0.195],
  [0.3, 0.1, 0.09, 0.155],
  [0.4, 0.084, 0.073, 0.106],
  [0.56, 0.086, 0.066, 0.084],
  [0.625, 0.068, 0.046, 0.064],
];

/** Spheres (radius in m, horse) along the neck: [bone of the chain that carries it, a, b, t, r]. */
const NECK_SPHERES = [
  [0, 0, 1, 0.5, 0.17],
  [1, 1, 1, 0, 0.15],
  [1, 1, 2, 0.5, 0.14],
  [2, 2, 2, 0, 0.13],
  [2, 2, 3, 0.5, 0.12],
];

const cache = new Map();

/** Rotates `p` about `piv` by Euler (rx, ry, 0) of order XYZ; writes into `p`. */
function turn(p, piv, rx, ry) {
  const x = p[0] - piv[0];
  const y = p[1] - piv[1];
  const z = p[2] - piv[2];
  const cy = Math.cos(ry);
  const sy = Math.sin(ry);
  const cx = Math.cos(rx);
  const sx = Math.sin(rx);
  const x1 = x * cy + z * sy;
  const z1 = -x * sy + z * cy;
  p[0] = piv[0] + x1;
  p[1] = piv[1] + y * cx - z1 * sx;
  p[2] = piv[2] + y * sx + z1 * cx;
  return p;
}

/** The same for a direction (no pivot). */
function turnDir(d, rx, ry) {
  return turn(d, [0, 0, 0], rx, ry);
}

/** Carries the point `p` (rest) of the bone `from` (0 neck1 … 3 head) through the chain. */
function through(rig, a, from, p) {
  for (let k = from; k >= 0; k--) turn(p, rig.pivot[k], a[k * 2], a[k * 2 + 1]);
  return p;
}

function build(size) {
  const profile = profileFor(size);
  const R = profile.rest;
  const oz = R.front.hoof[2];
  const obj = (p) => [p[0], p[1], p[2] - oz];
  const at = (v) => obj(restPoint(profile, v.toArray()));
  const mid = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2];
  const pivot = [obj(R.neck[0]), obj(R.neck[1]), obj(R.neck[2]), obj(R.head)];
  const scale = size === 'pony' ? STABLE_LAYOUT.ponyScale : 1;
  const head = pivot[3];
  // the muzzle: the middle of the two bit rings
  const ring = (s) => at(bitRingPoint(s));
  const mouth = mid(ring(1), ring(-1));
  // the star on the forehead
  const star = at(headPoint(0.155, 0.108, 0));
  const hs = size === 'pony' ? 0.8 : 1;
  const samples = [];
  for (const [s, w, up, down] of HEAD_HULL) {
    for (const [f, x] of [
      [up * 0.9, 0],
      [-down * 0.9, 0],
      [0, w * 0.9],
      [0, -w * 0.9],
    ]) {
      samples.push({ p: at(headPoint(s, f, x)), r: 0.02 * hs });
    }
  }
  const spheres = NECK_SPHERES.map(([bone, a, b, t, r]) => {
    const p = pivot[a].map((v, i) => v + (pivot[b][i] - v) * t);
    return { bone, p, r: r * (size === 'pony' ? 0.85 : 1) };
  });
  const dir = profile.place
    ? (() => {
        const p0 = at(HEAD.origin);
        const p1 = at(HEAD.origin.clone().addScaledVector(HEAD.dir, 0.4));
        const d = [p1[0] - p0[0], p1[1] - p0[1], p1[2] - p0[2]];
        const l = Math.hypot(...d);
        return d.map((v) => v / l);
      })()
    : HEAD.dir.toArray();
  return {
    size,
    scale,
    pivot,
    mouth,
    star,
    dir,
    front: HEAD.front.toArray(),
    poll: head,
    samples,
    spheres,
    // withers: the top of the back in front of the middle of the body (measured: 1.65 m; the pony is its scale of it)
    withers: WITHERS_M * scale,
    // the body the neck must keep out of: the barrel and the chest (a box) and the forelegs
    body: {
      min: [-0.3 * (profile.place ? 0.95 : 1), 0.5, -1.7],
      max: [
        0.3 * (profile.place ? 0.95 : 1),
        restPoint(profile, [0, 1.45, 0])[1],
        restPoint(profile, [0, 1.2, 0.9])[2] - oz,
      ],
    },
    legX: R.front.hoof[0],
    targets: targetsOf(size),
    walls: wallsOf(size),
  };
}

/** The point of the stable `p` in the frame of the horse of box 1 (object frame). */
function toObject(place, p) {
  const c = Math.cos(place.heading);
  const s = Math.sin(place.heading);
  const wx = p.x - place.x;
  const wz = p.z - place.z;
  return [wx * c - wz * s, p.y, wx * s + wz * c];
}

function targetsOf(size) {
  const l = boxLayout(1);
  const place = l.place[size];
  const k = size === 'pony' ? STABLE_LAYOUT.ponyScale : 1;
  const here = (x, y, z) => toObject(place, { x, y, z });
  const hay = hayShape(1);
  const water = waterShape(1);
  const hayAt = here(hay.x, hay.top, hay.z);
  // the muzzle goes into the water: the surface of a full trough
  const waterAt = here(water.x, water.y, water.z);
  const look = (p, above) => [p[0], p[1] + above * k, p[2]];
  const lt = LOOK_TROUGH_M;
  const troughAt = [waterAt[0] + lt.toward * k, waterAt[1] + lt.up * k, waterAt[2] + lt.ahead * k];
  const shot = closeShot(STABLE_LAYOUT, 4, size);
  // the camera of box 4 is moved to box 1 (the pose only depends on the place relative to the box)
  const dx = boxLayout(1).x0 - boxLayout(4).x0;
  const cam = here(shot.position.x + dx, shot.position.y, shot.position.z);
  return Object.freeze({
    hay: hayAt,
    water: waterAt,
    mangerLook: look(hayAt, LOOK_ABOVE_HAY_M),
    troughLook: troughAt,
    camera: cam,
  });
}

/** Planes and bodies of the box in the object frame: head wall, rear wall, manger, trough. */
function wallsOf(size) {
  const l = boxLayout(1);
  const place = l.place[size];
  const here = (x, y, z) => toObject(place, { x, y, z });
  const m = l.manger;
  const corner = [here(m.min.x, m.min.y, m.min.z), here(m.max.x, m.max.y, m.max.z)];
  const t = l.trough;
  const c = here(t.center.x, t.rim, t.center.z);
  return Object.freeze({
    // the head wall is at z = headWall (the horse faces +Z), the rear wall at x = rearWall (< 0)
    headWall: here(l.headWallX, 0, place.z)[2],
    rearWall: here(l.x0, 0, -STABLE_LAYOUT.box.depth)[0],
    manger: Object.freeze({
      min: [
        Math.min(corner[0][0], corner[1][0]),
        Math.min(corner[0][1], corner[1][1]),
        Math.min(corner[0][2], corner[1][2]),
      ],
      max: [
        Math.max(corner[0][0], corner[1][0]),
        Math.max(corner[0][1], corner[1][1]),
        Math.max(corner[0][2], corner[1][2]),
      ],
    }),
    trough: Object.freeze({ center: c, radius: t.radius, rim: t.rim, depth: t.depth }),
  });
}

/** The rig of a size (memoized and frozen at the top level; unknown sizes are the horse). */
export function careRig(size) {
  const key = SIZES.includes(size) ? size : 'horse';
  if (!cache.has(key)) cache.set(key, Object.freeze(build(key)));
  return cache.get(key);
}

/**
 * The pose `a` = [rx1, ry1, rx2, ry2, rx3, ry3, rxh, ryh] (absolute rotation of the bones, as the
 * bones carry them) puts the muzzle, the star, the forehead normal, the head axis, the poll and
 * the collision samples of head and neck in the object frame. `out` is reused.
 */
export function forward(rig, a, out = {}) {
  out.mouth = through(rig, a, 3, out.mouth ? set(out.mouth, rig.mouth) : [...rig.mouth]);
  out.star = through(rig, a, 3, out.star ? set(out.star, rig.star) : [...rig.star]);
  out.poll = through(rig, a, 2, out.poll ? set(out.poll, rig.poll) : [...rig.poll]);
  out.front = turnDir(set((out.front ??= [0, 0, 0]), rig.front), a[6], a[7]);
  out.dir = turnDir(set((out.dir ??= [0, 0, 0]), rig.dir), a[6], a[7]);
  for (let k = 2; k >= 0; k--) {
    turnDir(out.front, a[k * 2], a[k * 2 + 1]);
    turnDir(out.dir, a[k * 2], a[k * 2 + 1]);
  }
  out.head ??= rig.samples.map(() => [0, 0, 0]);
  rig.samples.forEach((s, i) => through(rig, a, 3, set(out.head[i], s.p)));
  out.neck ??= rig.spheres.map(() => [0, 0, 0]);
  rig.spheres.forEach((s, i) => through(rig, a, s.bone, set(out.neck[i], s.p)));
  return out;
}

function set(dst, src) {
  dst[0] = src[0];
  dst[1] = src[1];
  dst[2] = src[2];
  return dst;
}
