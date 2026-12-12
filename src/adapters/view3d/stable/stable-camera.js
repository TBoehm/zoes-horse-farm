// The camera of the stable (STA-013a; docs/specs/pferdestall/STA-013a-stall-pferde-kamera.md).
// Pure: no three.js, no DOM, no state. Metres, the aisle runs along +X, the camera stands in the
// aisle (z from 0.5 to 3.8) and looks towards -Z into the boxes. A pose is { position, target }
// with { x, y, z } points; a rect is { x, y, width, height, viewWidth, viewHeight } in CSS pixels
// from the top left (the free area of the screen inside the whole view).
//
//   CAMERA_FOV, CORRIDOR, clampToCorridor(point)
//   aisleShot(layout, box)                    the camera in front of the box, looking at its front
//   closeShot(layout, box, size, viewRect)    the pose that fits horse, manger, trough and bedding
//                                             of the box into `viewRect`
//   orbitShot(layout, box, size, viewRect, yaw)  the close shot turned round the horse (STA-031)
//   cutPlane(pose, box, size, margin)         the plane that cuts away what stands between camera and horse
//   followShot(layout, at, size, lead)        the camera that follows a led animal (STA-013b)
//   outdoorShot(layout, pair, size)           the camera outside, beside the led pair (STA-028)
//   pairCentre(centre, heading, size)         the middle of horse and leader from the body centre
//   createOutdoorFollow()                     the critically damped follow of the outdoor camera
//   entranceBlend(inside, outside, u)         the pose between the two shots, through the opening
//   glideSeconds(fromX, toBox, { reducedMotion })
//   glidePose(from, to, t, seconds)           cubic Hermite from `from` (with its velocity in m/s)
//                                             to `to` at rest; { position, target, velocity }
//   HORSE_EXTENTS                             hull box of the calm horse and pony (frame of horse.object)
//   TEST_RECTS                                the fixed free areas that the unit tests fit into
//   projectToView(pose, point, view)          pixel of a point, null when it is behind the camera
//   pastureShot(layout, viewRect)             the viewpoint of the pasture: the whole pasture in the picture (STA-033a)
//   pasturePoints()                           the points that the viewpoint must show
//
// The `layout` parameter of aisleShot and closeShot is reserved for the contract: the poses always
// come from STABLE_LAYOUT (layout.js: boxLayout, horsePlace); a different layout is not supported.
import { clamp } from '../../../shared/math.js';
import { TUNING } from '../../../domain/sim/tuning.js';
import {
  PASTURE,
  PASTURE_CAMERA,
  STABLE_LAYOUT,
  YARD_CAMERA,
  horsePlace,
  boxLayout,
} from './layout.js';

/** Vertical field of view in degrees: the one of the engine camera, the scene never changes it. */
export const CAMERA_FOV = 58;
/**
 * The camera never leaves this box: free of fronts, doors and the decoration of the wall. Past x 28
 * only the move-in into the last box goes (`pastBoxRow`); a horse may stand there.
 */
export const CORRIDOR = Object.freeze({
  // past 28.0 only the move-in into the last box goes (followShot)
  x: Object.freeze([0.8, 31.0]),
  y: Object.freeze([0.9, 2.5]),
  z: Object.freeze([0.5, 3.8]),
});

const AISLE_CAMERA = Object.freeze({ y: 1.6, z: 3.6, targetY: 1.25 });
const CLOSE_Y = 1.45;
const CLOSE_Z = Object.freeze({ from: 1.2, to: 3.8, step: 0.02 });
const CLOSE_LOW_STEP = 0.1;
const FIT_MARGIN = 0.04;
/** Seconds of a glide: 0.45 + 0.12 per box passed, at most 1.2; with reduced motion 0.15. */
export const GLIDE = Object.freeze({ base: 0.45, perBox: 0.12, max: 1.2, reduced: 0.15 });
/** Pitch of the box in the aisle (x of the camera → box number, as a real number). */
const BOX_PITCH = 3.6;
const FIRST_BOX_X = 1.75;

/**
 * Hull box of the calm horse and pony in the frame of `horse.object` (origin below the forelegs,
 * the head towards +Z): the vertices of the quiet pose plus 0.08 m for the quiet movements. A unit
 * test holds it against the real geometry.
 */
export const HORSE_EXTENTS = Object.freeze({
  horse: Object.freeze({
    min: Object.freeze([-0.38, -0.01, -1.98]),
    max: Object.freeze([0.38, 2.28, 1.2]),
  }),
  pony: Object.freeze({
    min: Object.freeze([-0.37, -0.01, -1.77]),
    max: Object.freeze([0.37, 1.97, 1.03]),
  }),
});

/** Free areas of the screen next to rows or columns of 64 px buttons (8 px gaps), see the spec. */
/** The default view (1280 x 800) when no size or free area is known. */
export const FULL_VIEW = Object.freeze({
  x: 0,
  y: 0,
  width: 1280,
  height: 800,
  viewWidth: 1280,
  viewHeight: 800,
});

export const TEST_RECTS = Object.freeze([
  Object.freeze({ x: 0, y: 0, width: 568, height: 168, viewWidth: 568, viewHeight: 320 }),
  Object.freeze({ x: 0, y: 0, width: 416, height: 320, viewWidth: 568, viewHeight: 320 }),
  Object.freeze({ x: 0, y: 0, width: 568, height: 320, viewWidth: 568, viewHeight: 320 }),
  Object.freeze({ x: 0, y: 0, width: 1280, height: 648, viewWidth: 1280, viewHeight: 800 }),
  Object.freeze({ x: 0, y: 0, width: 1128, height: 800, viewWidth: 1280, viewHeight: 800 }),
  Object.freeze({ x: 0, y: 0, width: 1280, height: 800, viewWidth: 1280, viewHeight: 800 }),
]);

const point = (x, y, z) => ({ x, y, z });

export function clampToCorridor(p) {
  return point(
    clamp(p.x, CORRIDOR.x[0], CORRIDOR.x[1]),
    clamp(p.y, CORRIDOR.y[0], CORRIDOR.y[1]),
    clamp(p.z, CORRIDOR.z[0], CORRIDOR.z[1]),
  );
}

/** The camera in the aisle in front of the box, looking at its front (the same for any box). */
export function aisleShot(layout, box) {
  const cx = boxLayout(box).center.x;
  return {
    position: point(cx, AISLE_CAMERA.y, AISLE_CAMERA.z),
    target: point(cx, AISLE_CAMERA.targetY, 0),
  };
}

/** The follow shot: the camera stands this far ahead of the animal in the way of the lead, high and at the aisle wall. */
export const FOLLOW = Object.freeze({ ahead: 3.2, y: 1.75, z: 3.4, targetY: 1.0 });
/** The end of the aisle for the follow camera of walks into the wash bay (m): see `followShot`. */
const FOLLOW_AISLE_X_MAX = 28.0;

/**
 * The camera that follows a led animal: `at` is the middle of its body { x, z }, `size` 'horse' or
 * 'pony', `lead` +1 or -1 the side of the aisle (the camera stands `ahead` m to that side of the
 * animal). Inside the corridor (so it never meets a front, a door, a horse or the decoration of the
 * wall); the target is the body of the animal. Walks that lead into the wash bay keep the camera
 * in the aisle (x up to 28.0: ahead of the animal in the wash bay would be its end wall); the
 * move-in into the last box (`pastBoxRow`) may use the corridor up to its end, so the camera keeps
 * its distance and the mouth stays in the picture.
 */
export function followShot(layout, at, size, lead, { pastBoxRow = false } = {}) {
  const s = size === 'pony' ? STABLE_LAYOUT.ponyScale : 1;
  const ahead = point(at.x + FOLLOW.ahead * lead, FOLLOW.y, FOLLOW.z);
  const limited = pastBoxRow
    ? ahead
    : point(Math.min(ahead.x, FOLLOW_AISLE_X_MAX), ahead.y, ahead.z);
  return {
    position: clampToCorridor(limited),
    target: point(at.x, FOLLOW.targetY * s, at.z),
  };
}

// --- the camera outside (STA-028) -----------------------------------------------------------------

/**
 * The shot outside: the camera stands on the side of the leader (the left of the horse), 35 degrees
 * ahead of the cross axis, `distance` m from the middle of the pair, 1.7 m high, looking at the
 * middle at 1.1 m. `settleS` is the time in which the follow settles (outdoorFollow).
 */
export const OUTDOOR = Object.freeze({
  distance: 4.5,
  ponyDistance: 4.0,
  y: 1.7,
  targetY: 1.1,
  ahead: (35 * Math.PI) / 180,
  settleS: 0.6,
});

/** How far the leader walks from the middle of the pair to the left of the horse (m), half her side. */
const PAIR_SIDE = Object.freeze({ horse: 0.375, pony: 0.35 });

/** The middle of horse and leader, { x, z, heading }, from the body centre of the horse and its heading. */
export function pairCentre(centre, heading, size) {
  const side = size === 'pony' ? PAIR_SIDE.pony : PAIR_SIDE.horse;
  return {
    x: centre.x + Math.cos(heading) * side,
    z: centre.z - Math.sin(heading) * side,
    heading,
  };
}

/** Pushes a ground point out of the keep-out discs of the yard camera. */
function outOfKeepOut(p) {
  let { x, z } = p;
  for (const disc of YARD_CAMERA.keepOut) {
    const dx = x - disc.x;
    const dz = z - disc.z;
    const d = Math.hypot(dx, dz);
    if (d < disc.r) {
      const k = d < 1e-6 ? 1 : disc.r / d;
      x = disc.x + (d < 1e-6 ? disc.r : dx * k);
      z = disc.z + (d < 1e-6 ? 0 : dz * k);
    }
  }
  return { x, z };
}

/** A camera position inside YARD_CAMERA: the box, then out of the discs, then the box again. */
export function clampToYard(p) {
  const x = clamp(p.x, YARD_CAMERA.x[0], YARD_CAMERA.x[1]);
  const y = clamp(p.y, YARD_CAMERA.y[0], YARD_CAMERA.y[1]);
  const z = clamp(p.z, YARD_CAMERA.z[0], YARD_CAMERA.z[1]);
  const out = outOfKeepOut({ x, z });
  return point(
    clamp(out.x, YARD_CAMERA.x[0], YARD_CAMERA.x[1]),
    y,
    clamp(out.z, YARD_CAMERA.z[0], YARD_CAMERA.z[1]),
  );
}

/**
 * The camera outside for the pair `{ x, z, heading }` (the middle of horse and leader, the heading of
 * the horse; see pairCentre) of `size`. Inside YARD_CAMERA (the fence, the building, the island and
 * the round are never in the way); the target is the middle of the pair.
 */
export function outdoorShot(layout, pair, size) {
  const distance = size === 'pony' ? OUTDOOR.ponyDistance : OUTDOOR.distance;
  const h = pair.heading;
  const left = { x: Math.cos(h), z: -Math.sin(h) };
  const ahead = { x: Math.sin(h), z: Math.cos(h) };
  const c = Math.cos(OUTDOOR.ahead);
  const s = Math.sin(OUTDOOR.ahead);
  const position = clampToYard(
    point(
      pair.x + (left.x * c + ahead.x * s) * distance,
      OUTDOOR.y,
      pair.z + (left.z * c + ahead.z * s) * distance,
    ),
  );
  return { position, target: point(pair.x, OUTDOOR.targetY, pair.z) };
}

/** x of (1 + x) e^-x = 0.02: a critically damped step is within 2 percent after x / omega. */
const SETTLE_X = 5.834;

/**
 * The follow of the outdoor camera in the run: a critically damped spring on position and target.
 * `settleS` (0.6 s) is the time it takes to settle to 2 percent of a step (omega = 5.834 / settleS):
 * with a time constant of 0.6 s it would trail the pair by 1.7 m at the walking pace and lose it
 * from the picture. `step(goal, dt)` returns { position, target }; `reset(pose)` sets it at once.
 */
export function createOutdoorFollow({ settleS = OUTDOOR.settleS } = {}) {
  const omega = SETTLE_X / settleS;
  let state = null;
  const axis = (x, v, goal, dt) => {
    const delta = x - goal;
    const temp = (v + omega * delta) * dt;
    const decay = Math.exp(-omega * dt);
    return { x: goal + (delta + temp) * decay, v: (v - omega * temp) * decay };
  };
  const stepPoint = (cur, goal, dt) => {
    const out = {};
    for (const a of ['x', 'y', 'z']) out[a] = axis(cur[a].x, cur[a].v, goal[a], dt);
    return out;
  };
  const toState = (p) => ({
    x: { x: p.x, v: 0 },
    y: { x: p.y, v: 0 },
    z: { x: p.z, v: 0 },
  });
  const read = (st) => point(st.x.x, st.y.x, st.z.x);
  return {
    reset(pose) {
      state = { position: toState(pose.position), target: toState(pose.target) };
      return { position: { ...pose.position }, target: { ...pose.target } };
    },
    step(goal, dt) {
      if (!state) return this.reset(goal);
      state = {
        position: stepPoint(state.position, goal.position, dt),
        target: stepPoint(state.target, goal.target, dt),
      };
      return { position: read(state.position), target: read(state.target) };
    },
  };
}

/** The centre of the opening of the entrance and its free width (the wall is x from -0.1 to 0). */
export const ENTRANCE = Object.freeze({ x: -0.05, z: 2.0, y: 1.7 });

/**
 * The pose between the camera inside (`inside`) and outside (`outside`) at `u` (0..1): the position
 * goes through the middle of the opening of the entrance (never into the wall), the target blends
 * straight. `u` is not smoothed: the caller passes the eased value.
 */
export function entranceBlend(inside, outside, u) {
  const k = clamp(u, 0, 1);
  const e = k;
  const through = point(ENTRANCE.x, ENTRANCE.y, ENTRANCE.z);
  const mix = (a, b, t) =>
    point(a.x + (b.x - a.x) * t, a.y + (b.y - a.y) * t, a.z + (b.z - a.z) * t);
  const position =
    e < 0.5 ? mix(inside.position, through, e * 2) : mix(through, outside.position, e * 2 - 1);
  return { position, target: mix(inside.target, outside.target, e) };
}

// --- projection -----------------------------------------------------------------------------

/** Forward, right and up of a camera that looks with yaw (about Y, 0 = towards -Z) and pitch. */
function basis(yaw, pitch) {
  const cp = Math.cos(pitch);
  const f = point(Math.sin(yaw) * cp, Math.sin(pitch), -Math.cos(yaw) * cp);
  const r = point(Math.cos(yaw), 0, Math.sin(yaw));
  // up = right × forward
  const u = point(r.y * f.z - r.z * f.y, r.z * f.x - r.x * f.z, r.x * f.y - r.y * f.x);
  return { f, r, u };
}

const dot = (a, b) => a.x * b.x + a.y * b.y + a.z * b.z;
const sub = (a, b) => point(a.x - b.x, a.y - b.y, a.z - b.z);
const NEAR = 0.05;

function projectWith(b, position, p, view) {
  const d = sub(p, position);
  const depth = dot(d, b.f);
  if (depth <= NEAR) return null;
  const tanV = Math.tan((CAMERA_FOV * Math.PI) / 360);
  const tanH = tanV * (view.viewWidth / view.viewHeight);
  return {
    x: ((dot(d, b.r) / (depth * tanH) + 1) / 2) * view.viewWidth,
    y: ((1 - dot(d, b.u) / (depth * tanV)) / 2) * view.viewHeight,
    depth,
  };
}

/** Yaw and pitch of the direction from `position` to `target`. */
function anglesOf(position, target) {
  const d = sub(target, position);
  return { yaw: Math.atan2(d.x, -d.z), pitch: Math.atan2(d.y, Math.hypot(d.x, d.z)) };
}

/** Pixel position of a point seen from a pose (null behind the camera); the view is { viewWidth, viewHeight }. */
export function projectToView(pose, p, view) {
  const { yaw, pitch } = anglesOf(pose.position, pose.target);
  const hit = projectWith(basis(yaw, pitch), pose.position, p, view);
  return hit && { x: hit.x, y: hit.y };
}

// --- the close shot -------------------------------------------------------------------------

/** The eight corners of the hull box of an animal standing at `place`, in world coordinates. */
function horseCorners(box, size) {
  const place = horsePlace(box, size);
  const { min, max } = HORSE_EXTENTS[size === 'pony' ? 'pony' : 'horse'];
  const out = [];
  for (const lx of [min[0], max[0]]) {
    for (const ly of [min[1], max[1]]) {
      for (const lz of [min[2], max[2]]) {
        // rotation about Y by the heading (-pi/2): x' = x cos + z sin, z' = -x sin + z cos
        const c = Math.cos(place.heading);
        const s = Math.sin(place.heading);
        out.push(point(place.x + lx * c + lz * s, ly, place.z - lx * s + lz * c));
      }
    }
  }
  return out;
}

/** What has to be in the picture of the close view: animal, manger, trough and the floor. */
export function closePoints(box, size) {
  const l = boxLayout(box);
  const pts = horseCorners(box, size);
  const { min, max } = l.manger;
  for (const x of [min.x, max.x]) {
    for (const y of [min.y, max.y]) for (const z of [min.z, max.z]) pts.push(point(x, y, z));
  }
  const t = l.trough;
  pts.push(
    point(t.center.x - t.radius, t.rim, t.center.z),
    point(t.center.x + t.radius, t.rim, t.center.z),
    point(t.center.x, t.rim, t.center.z - t.radius),
    point(t.center.x, t.rim, t.center.z + t.radius),
  );
  pts.push(
    point((l.bedding.min.x + l.bedding.max.x) / 2, 0, (l.bedding.min.z + l.bedding.max.z) / 2),
  );
  return pts;
}

/**
 * Turns the camera at `position` so that the centre of the pixel hull of `points` falls on the
 * centre of `rect`. Returns { yaw, pitch, hull } (hull = pixel rectangle) or null when a point is
 * behind the camera.
 */
function aimAt(position, points, rect) {
  const tanV = Math.tan((CAMERA_FOV * Math.PI) / 360);
  const focal = rect.viewHeight / 2 / tanV;
  const goal = { x: rect.x + rect.width / 2, y: rect.y + rect.height / 2 };
  let centre = point(0, 0, 0);
  for (const p of points) centre = point(centre.x + p.x, centre.y + p.y, centre.z + p.z);
  centre = point(centre.x / points.length, centre.y / points.length, centre.z / points.length);
  let { yaw, pitch } = anglesOf(position, centre);
  let hull = null;
  for (let i = 0; i < 8; i += 1) {
    const b = basis(yaw, pitch);
    hull = { x0: Infinity, y0: Infinity, x1: -Infinity, y1: -Infinity };
    for (const p of points) {
      const px = projectWith(b, position, p, rect);
      if (!px) return null;
      hull.x0 = Math.min(hull.x0, px.x);
      hull.x1 = Math.max(hull.x1, px.x);
      hull.y0 = Math.min(hull.y0, px.y);
      hull.y1 = Math.max(hull.y1, px.y);
    }
    const errX = (hull.x0 + hull.x1) / 2 - goal.x;
    const errY = (hull.y0 + hull.y1) / 2 - goal.y;
    if (Math.abs(errX) < 0.25 && Math.abs(errY) < 0.25) break;
    yaw += Math.atan(errX / focal);
    pitch -= Math.atan(errY / focal);
  }
  return { yaw, pitch, hull };
}

const fits = (hull, rect) => {
  const mx = rect.width * FIT_MARGIN;
  const my = rect.height * FIT_MARGIN;
  return (
    hull.x0 >= rect.x + mx - 0.5 &&
    hull.x1 <= rect.x + rect.width - mx + 0.5 &&
    hull.y0 >= rect.y + my - 0.5 &&
    hull.y1 <= rect.y + rect.height - my + 0.5
  );
};

function poseFrom(position, aim, points) {
  const b = basis(aim.yaw, aim.pitch);
  let farthest = 0;
  for (const p of points)
    farthest += Math.hypot(p.x - position.x, p.y - position.y, p.z - position.z);
  const dist = Math.max(1, farthest / points.length);
  return {
    position,
    target: point(position.x + b.f.x * dist, position.y + b.f.y * dist, position.z + b.f.z * dist),
  };
}

/**
 * The pose of the close view of `box` for an animal of `size`: the camera at 1.45 m stands as far
 * from the box as it takes for horse, manger, trough and the middle of the bedding to lie in
 * `viewRect` with a margin of 4 percent, the centre of all of them on the centre of the rect. Without
 * a rect the whole view of 1280 x 800 counts.
 */
export function closeShot(layout, box, size, viewRect) {
  const rect = viewRect ?? FULL_VIEW;
  const points = closePoints(box, size);
  const xs = points.map((p) => p.x);
  const cx = clamp((Math.min(...xs) + Math.max(...xs)) / 2, CORRIDOR.x[0], CORRIDOR.x[1]);
  const tryAt = (y, z) => {
    const position = point(cx, y, z);
    const aim = aimAt(position, points, rect);
    return aim && fits(aim.hull, rect) ? poseFrom(position, aim, points) : null;
  };
  const steps = Math.round((CLOSE_Z.to - CLOSE_Z.from) / CLOSE_Z.step);
  for (let i = 0; i <= steps; i += 1) {
    const hit = tryAt(CLOSE_Y, CLOSE_Z.from + i * CLOSE_Z.step);
    if (hit) return hit;
  }
  for (let y = CLOSE_Y - CLOSE_LOW_STEP; y >= CORRIDOR.y[0] - 1e-9; y -= CLOSE_LOW_STEP) {
    const hit = tryAt(y, CLOSE_Z.to);
    if (hit) return hit;
  }
  const position = point(cx, CLOSE_Y, CLOSE_Z.to);
  return poseFrom(
    position,
    aimAt(position, points, rect) ?? anglesOf(position, point(cx, 1, -2)),
    points,
  );
}

// --- walking round the horse (STA-031) --------------------------------------------------------

const TAU = 2 * Math.PI;
const ORBIT_PUSH_STEP = 0.02;
const ORBIT_PUSH_MAX = 12;
/** The angle from the aisle side from which the look is aimed at the horse alone (rad). */
const ORBIT_AIM_RAD = 0.5;

/** The middle of the horse on the ground, { x, z }: the mean of the corners of its hull. */
export function horseCentre(box, size) {
  const corners = horseCorners(box, size);
  return {
    x: corners.reduce((sum, p) => sum + p.x, 0) / corners.length,
    z: corners.reduce((sum, p) => sum + p.z, 0) / corners.length,
  };
}

/** The four corners of the hind face of the hull (the quarters of the horse) in world coordinates. */
export function hindCorners(box, size) {
  const place = horsePlace(box, size);
  const { min, max } = HORSE_EXTENTS[size === 'pony' ? 'pony' : 'horse'];
  const c = Math.cos(place.heading);
  const s = Math.sin(place.heading);
  const out = [];
  for (const lx of [min[0], max[0]]) {
    for (const ly of [min[1], max[1]]) {
      const lz = min[2];
      out.push(point(place.x + lx * c + lz * s, ly, place.z - lx * s + lz * c));
    }
  }
  return out;
}

/** Turns `p` about the vertical axis through `centre` by `yaw` (the camera goes to the tail side as yaw grows). */
function turnAbout(p, centre, yaw) {
  const ox = p.x - centre.x;
  const oz = p.z - centre.z;
  const c = Math.cos(yaw);
  const s = Math.sin(yaw);
  return point(centre.x + ox * c + oz * s, p.y, centre.z - ox * s + oz * c);
}

/** The pixel hull of the corners seen from `pose`, or null when one is behind the camera. */
function cornerHull(pose, corners, view) {
  const { yaw, pitch } = anglesOf(pose.position, pose.target);
  const b = basis(yaw, pitch);
  const hull = { x0: Infinity, y0: Infinity, x1: -Infinity, y1: -Infinity };
  for (const p of corners) {
    const px = projectWith(b, pose.position, p, view);
    if (!px) return null;
    hull.x0 = Math.min(hull.x0, px.x);
    hull.x1 = Math.max(hull.x1, px.x);
    hull.y0 = Math.min(hull.y0, px.y);
    hull.y1 = Math.max(hull.y1, px.y);
  }
  return hull;
}

/**
 * Does the horse show well from `pose`: its corners inside `rect` with the margin, the camera at
 * least `tailClearM` from the quarters, and a free strip of `swipeStripPx` beside the horse (the
 * picture is free there: no button stands in `rect`)? Returns the hull of the corners or null.
 */
export function orbitFits(pose, box, size, rect) {
  const hull = cornerHull(pose, horseCorners(box, size), rect);
  if (!hull || !fits(hull, rect)) return null;
  const { tailClearM, swipeStripPx } = TUNING.stable.orbit;
  const near = Math.min(
    ...hindCorners(box, size).map((p) =>
      Math.hypot(p.x - pose.position.x, p.y - pose.position.y, p.z - pose.position.z),
    ),
  );
  if (near < tailClearM) return null;
  const strip = Math.max(hull.x0 - rect.x, rect.x + rect.width - hull.x1);
  return strip >= swipeStripPx ? hull : null;
}

/**
 * The close shot turned round the horse: the pose of `closeShot` turned by `yaw` (rad, 0 = aisle
 * side, growing to the tail side) about the vertical axis through the middle of the horse, at the
 * same height and with the same look. At `yaw` 0 (or a whole round) it is `closeShot`. Where the
 * horse would not fit `viewRect` with the margin, the camera would stand nearer than `tailClearM`
 * behind it or no free strip was left beside the horse, the camera moves outwards on the ray from
 * the middle in steps of 0.02 m; it never moves nearer.
 */
export function orbitShot(layout, box, size, viewRect, yaw) {
  const base = closeShot(layout, box, size, viewRect);
  const turn = ((yaw % TAU) + TAU) % TAU;
  if (turn < 1e-9 || TAU - turn < 1e-9) return base;
  const rect = viewRect ?? FULL_VIEW;
  const centre = horseCentre(box, size);
  const corners = horseCorners(box, size);
  const position = turnAbout(base.position, centre, turn);
  const turned = turnAbout(base.target, centre, turn);
  // the close view looks at horse, manger, trough and floor together; going round, the look moves
  // to the horse itself (the more the further round), so that it uses the picture as well as it can
  const mix = smoothAway(turn);
  const look = (at) => {
    const aim = aimAt(at, corners, rect);
    if (!aim) return turned;
    const aimed = poseFrom(at, aim, corners).target;
    return point(
      turned.x + (aimed.x - turned.x) * mix,
      turned.y + (aimed.y - turned.y) * mix,
      turned.z + (aimed.z - turned.z) * mix,
    );
  };
  const away = { x: position.x - centre.x, z: position.z - centre.z };
  const length = Math.hypot(away.x, away.z) || 1;
  let at = position;
  for (let i = 0; i < ORBIT_PUSH_MAX / ORBIT_PUSH_STEP; i += 1) {
    const pose = { position: at, target: look(at) };
    if (orbitFits(pose, box, size, rect)) return pose;
    at = point(
      at.x + (away.x / length) * ORBIT_PUSH_STEP,
      at.y,
      at.z + (away.z / length) * ORBIT_PUSH_STEP,
    );
  }
  return { position, target: look(position) };
}

/** 0 on the aisle side, 1 from `ORBIT_AIM_RAD` away from it, smooth between (an angle in 0..2 pi). */
function smoothAway(turn) {
  const t = clamp(Math.min(turn, TAU - turn) / ORBIT_AIM_RAD, 0, 1);
  return t * t * (3 - 2 * t);
}

/**
 * The plane that cuts away what stands between the camera and the horse, in the form of a three.js
 * `Plane` (`normal`, `constant`; what lies on the camera side, with a negative distance, is cut):
 * the normal is the horizontal look from the camera to the middle of the horse, and the plane lies
 * `margin` m behind the nearest point of the hull of the horse, inside the hull. The horse is never
 * cut, so this is safe for it; it has to reach in because the head of the horse touches its head
 * wall: a plane in front of the hull would leave the wall standing in front of the face.
 */
export function cutPlane(pose, box, size, margin = TUNING.stable.orbit.cutMarginM) {
  const centre = horseCentre(box, size);
  const dx = centre.x - pose.position.x;
  const dz = centre.z - pose.position.z;
  const length = Math.hypot(dx, dz) || 1;
  const normal = point(dx / length, 0, dz / length);
  const nearest = Math.min(...horseCorners(box, size).map((p) => normal.x * p.x + normal.z * p.z));
  return { normal, constant: -(nearest + margin) };
}

// --- the glide ------------------------------------------------------------------------------

/** Box number (a real number) that the camera x stands in front of. */
const boxAtX = (x) => (x - FIRST_BOX_X) / BOX_PITCH + 1;

export function glideSeconds(fromX, toBox, { reducedMotion = false } = {}) {
  if (reducedMotion) return GLIDE.reduced;
  const passed = Math.abs(toBox - boxAtX(fromX));
  return Math.min(GLIDE.max, GLIDE.base + GLIDE.perBox * passed);
}

const hermite = (t) => {
  const t2 = t * t;
  const t3 = t2 * t;
  return {
    p0: 2 * t3 - 3 * t2 + 1,
    m0: t3 - 2 * t2 + t,
    p1: -2 * t3 + 3 * t2,
    d0: 6 * t2 - 6 * t,
    dm0: 3 * t2 - 4 * t + 1,
    d1: -6 * t2 + 6 * t,
  };
};

const ZERO = point(0, 0, 0);

/**
 * The pose `t` (0..1) of the way from `from` to `to` that takes `seconds`: a cubic Hermite curve of
 * position and target, starting with the velocity `from.velocity` ({ position, target } in m/s) and
 * ending at rest. The position stays in the corridor. Returns { position, target, velocity }.
 */
export function glidePose(from, to, t, seconds, { corridor = true } = {}) {
  const u = clamp(t, 0, 1);
  const h = hermite(u);
  const v0 = from.velocity ?? { position: ZERO, target: ZERO };
  const curve = (key) => {
    const out = {};
    const vel = {};
    for (const axis of ['x', 'y', 'z']) {
      const p0 = from[key][axis];
      const p1 = to[key][axis];
      const m0 = v0[key][axis] * seconds;
      out[axis] = h.p0 * p0 + h.m0 * m0 + h.p1 * p1;
      vel[axis] = (h.d0 * p0 + h.dm0 * m0 + h.d1 * p1) / seconds;
    }
    return { value: out, velocity: vel };
  };
  const position = curve('position');
  const target = curve('target');
  return {
    position: corridor ? clampToCorridor(position.value) : position.value,
    target: target.value,
    velocity: { position: position.velocity, target: target.velocity },
  };
}

// --- the pasture (STA-033a) -----------------------------------------------------------------------

/** The points that the viewpoint of the pasture shows: the four corners of the grass, on the ground and head high. */
export function pasturePoints() {
  const a = PASTURE.area;
  const out = [];
  for (const x of [a.x0, a.x1]) {
    for (const z of [a.z0, a.z1]) {
      for (const y of [0, PASTURE_CAMERA.headY]) out.push(point(x, y, z));
    }
  }
  return out;
}

const PASTURE_STEP = 0.25;

/**
 * The camera of the pasture view: it stands at the viewpoint outside the north-west corner of the fence,
 * on the line from the middle of the grass in the direction of PASTURE_CAMERA, at the shortest distance at
 * which the whole pasture lies inside `viewRect` (the free area of the screen, as for the close shot; the
 * whole view without it). The `layout` parameter is reserved like the one of aisleShot.
 */
export function pastureShot(layout, viewRect) {
  const rect = viewRect ?? FULL_VIEW;
  const { target, direction, distance } = PASTURE_CAMERA;
  const points = pasturePoints();
  const margin = FIT_MARGIN * Math.min(rect.width, rect.height);
  const at = (d) =>
    point(target.x + direction.x * d, target.y + direction.y * d, target.z + direction.z * d);
  const fitsAt = (d) => {
    const pose = { position: at(d), target: point(target.x, target.y, target.z) };
    return points.every((p) => {
      const px = projectToView(pose, p, rect);
      return (
        px !== null &&
        px.x >= rect.x + margin &&
        px.x <= rect.x + rect.width - margin &&
        px.y >= rect.y + margin &&
        px.y <= rect.y + rect.height - margin
      );
    });
  };
  let d = distance[0];
  while (d < distance[1] && !fitsAt(d)) d += PASTURE_STEP;
  return { position: at(d), target: point(target.x, target.y, target.z) };
}
