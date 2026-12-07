// Hit maths of the stable (STA-014a; docs/specs/pferdestall/STA-014a-zeiger-box-treffer.md).
// Pure: no three.js, no DOM, no state. Metres, the aisle runs along +X, the boxes stand on the -Z
// side. A point is { x, y, z }; a ray is { origin, direction } (the direction need not be normal).
//
//   rayHitsAabb(ray, min, max)   distance factor t >= 0 where the ray first touches the box
//                                (0 when it starts inside), null for a miss
//   rayHitsCapsule(ray, a, b, r)  distance factor t >= 0 where the ray first touches the capsule (the
//                                segment a-b with radius r; a sphere when a = b), 0 when it starts
//                                inside, null for a miss (STA-014b)
//   rayAxisDistance(ray, a, b)   the least distance between the ray (from its origin on) and the
//                                segment a-b (STA-014b)
//   boxVolume(box)               { min, max } of the one cuboid of box 1..8; throws for others
//   BOX_VOLUMES                  the eight volumes, in the order of the box numbers
//   pickBox(ray)                 the box number whose volume the ray enters first, or null
//   rayThroughPixel(pose, view, x, y)   the ray of a camera pose through a pixel of the view
//
// The volume of a box is one cuboid: it holds the front with all it carries (name board, hook,
// halter, bolt), the closed door, the box itself and the hull of horse and pony over the floor.
// It does not depend on who stands in the box.
import { STABLE_LAYOUT, boxLayout, checkBox } from './layout.js';
import { CAMERA_FOV } from './stable-camera.js';

/** Metres of the volume above the running rail of the door (the top of the rail, 0.06 m high). */
const RAIL_HEIGHT = 0.06;
/** The front rule of decor-plan.js: nothing sits deeper into the aisle than z = 0.15. */
const FRONT_REACH = 0.15;
const PARALLEL = 1e-12;
/** Distances of two entries that differ by less than this count as the same. */
const TIE = 1e-9;

const point = (x, y, z) => ({ x, y, z });
const AXES = ['x', 'y', 'z'];

/**
 * Slab method (Williams et al. 2005) for a ray against an axis-aligned box `min`..`max`. Returns the
 * factor t >= 0 of the first contact (0 when the origin is inside), or null.
 */
export function rayHitsAabb(ray, min, max) {
  let enter = -Infinity;
  let exit = Infinity;
  for (const axis of AXES) {
    const o = ray.origin[axis];
    const d = ray.direction[axis];
    if (Math.abs(d) < PARALLEL) {
      if (o < min[axis] || o > max[axis]) return null;
      continue;
    }
    const a = (min[axis] - o) / d;
    const b = (max[axis] - o) / d;
    enter = Math.max(enter, Math.min(a, b));
    exit = Math.min(exit, Math.max(a, b));
  }
  if (enter > exit || exit < 0) return null;
  return Math.max(enter, 0);
}

const dot = (u, v) => u.x * v.x + u.y * v.y + u.z * v.z;
const sub = (u, v) => point(u.x - v.x, u.y - v.y, u.z - v.z);

/** Smallest t >= 0 of the ray against a sphere (centre c, radius r), or null; `inside` gives 0. */
function raySphere(origin, dir, c, r) {
  const oc = sub(origin, c);
  const a = dot(dir, dir);
  const b = dot(oc, dir);
  const k = dot(oc, oc) - r * r;
  if (k <= 0) return 0;
  const disc = b * b - a * k;
  if (disc < 0) return null;
  const t = (-b - Math.sqrt(disc)) / a;
  return t >= 0 ? t : null;
}

/**
 * Ray against a capsule (segment a-b, radius r): the first contact with the cylinder side or one of
 * the two end spheres (Quilez, "Ray-surface intersectors", capIntersect). Returns t >= 0 (0 when the
 * origin is inside) or null. The direction need not be normal; t is in units of that direction.
 */
export function rayHitsCapsule(ray, a, b, r) {
  const { origin, direction: dir } = ray;
  const ba = sub(b, a);
  const baba = dot(ba, ba);
  const caps = [raySphere(origin, dir, a, r), raySphere(origin, dir, b, r)].filter(
    (t) => t !== null,
  );
  let best = caps.length ? Math.min(...caps) : null;
  if (best === 0) return 0;
  if (baba > PARALLEL) {
    const oa = sub(origin, a);
    const along = Math.max(0, Math.min(1, dot(oa, ba) / baba));
    const off = sub(oa, point(ba.x * along, ba.y * along, ba.z * along));
    if (dot(off, off) <= r * r) return 0;
    const bad = dot(ba, dir);
    const baoa = dot(ba, oa);
    const qa = baba * dot(dir, dir) - bad * bad;
    if (qa > PARALLEL) {
      const qb = baba * dot(dir, oa) - baoa * bad;
      const qc = baba * dot(oa, oa) - baoa * baoa - r * r * baba;
      const disc = qb * qb - qa * qc;
      if (disc >= 0) {
        const t = (-qb - Math.sqrt(disc)) / qa;
        const s = baoa + t * bad; // position along the segment, scaled by baba
        if (t >= 0 && s >= 0 && s <= baba && (best === null || t < best)) best = t;
      }
    }
  }
  return best;
}

/**
 * The least distance between the ray (t >= 0) and the segment a-b: how close the ray runs to the axis
 * of a capsule. The direction need not be normal.
 */
export function rayAxisDistance(ray, a, b) {
  const { origin, direction: d } = ray;
  const u = sub(b, a);
  const w = sub(origin, a);
  const dd = dot(d, d);
  const uu = dot(u, u);
  const du = dot(d, u);
  const det = dd * uu - du * du;
  // minimise |w + s d - t u| over s >= 0 and 0 <= t <= 1
  let t = det > PARALLEL ? (dd * dot(u, w) - du * dot(d, w)) / det : 0;
  t = Math.max(0, Math.min(1, t));
  let s = (t * du - dot(d, w)) / dd;
  if (s < 0) {
    // the nearest point of the line lies behind the origin: measure from the origin itself
    s = 0;
    t = uu > PARALLEL ? Math.max(0, Math.min(1, dot(u, w) / uu)) : 0;
  }
  const off = sub(
    point(w.x + d.x * s, w.y + d.y * s, w.z + d.z * s),
    point(u.x * t, u.y * t, u.z * t),
  );
  return Math.hypot(off.x, off.y, off.z);
}

function buildVolume(box) {
  const l = boxLayout(box);
  const half = STABLE_LAYOUT.box.wall / 2;
  const top = STABLE_LAYOUT.front.railY + RAIL_HEIGHT;
  return Object.freeze({
    min: Object.freeze(point(l.x0 - half, 0, -STABLE_LAYOUT.box.depth)),
    // the border to the next box is the same number for both (pitch * box - half): no gap by rounding
    max: Object.freeze(point(STABLE_LAYOUT.box.pitch * box - half, top, FRONT_REACH)),
  });
}

/** The volumes of box 1 .. 8: they touch their neighbours and do not overlap. */
export const BOX_VOLUMES = Object.freeze(
  Array.from({ length: STABLE_LAYOUT.box.count }, (_, i) => buildVolume(i + 1)),
);

/** The volume { min, max } of a box; throws for a number that is not a box. */
export function boxVolume(box) {
  checkBox(box);
  return BOX_VOLUMES[box - 1];
}

/** The box number whose volume the ray enters first (the smaller number on a tie), or null. */
export function pickBox(ray) {
  let best = null;
  let bestT = Infinity;
  BOX_VOLUMES.forEach((volume, i) => {
    const t = rayHitsAabb(ray, volume.min, volume.max);
    if (t !== null && t < bestT - TIE) {
      best = i + 1;
      bestT = t;
    }
  });
  return best;
}

/**
 * The ray through the pixel (x, y) (CSS pixels from the top left) of a view { viewWidth,
 * viewHeight } seen from `pose` ({ position, target }). Inverse of projectToView; the direction is
 * a unit vector. Camera maths as in stable-camera.js: no roll, vertical field of view CAMERA_FOV.
 */
export function rayThroughPixel(pose, view, x, y) {
  const d = {
    x: pose.target.x - pose.position.x,
    y: pose.target.y - pose.position.y,
    z: pose.target.z - pose.position.z,
  };
  const yaw = Math.atan2(d.x, -d.z);
  const pitch = Math.atan2(d.y, Math.hypot(d.x, d.z));
  const cp = Math.cos(pitch);
  const f = point(Math.sin(yaw) * cp, Math.sin(pitch), -Math.cos(yaw) * cp);
  const r = point(Math.cos(yaw), 0, Math.sin(yaw));
  const u = point(r.y * f.z - r.z * f.y, r.z * f.x - r.x * f.z, r.x * f.y - r.y * f.x);
  const tanV = Math.tan((CAMERA_FOV * Math.PI) / 360);
  const tanH = tanV * (view.viewWidth / view.viewHeight);
  const sx = (2 * x) / view.viewWidth - 1;
  const sy = 1 - (2 * y) / view.viewHeight;
  const dir = point(
    f.x + r.x * sx * tanH + u.x * sy * tanV,
    f.y + r.y * sx * tanH + u.y * sy * tanV,
    f.z + r.z * sx * tanH + u.z * sy * tanV,
  );
  const len = Math.hypot(dir.x, dir.y, dir.z);
  return {
    origin: point(pose.position.x, pose.position.y, pose.position.z),
    direction: point(dir.x / len, dir.y / len, dir.z / len),
  };
}
