// The ways of the horses in the stable sequences (STA-013b; docs/specs/pferdestall/STA-013b-stall-ablaeufe.md).
// Pure: no three.js, no DOM, no clock. A plan is the whole way of one sequence as a function of time:
//
//   dryWalkPlan(box, size)         the halter on, out of the box (a veil in the aisle from box 2), out of
//                                  the entrance, one whole lap round the island on the lead path, one
//                                  veil to the door of the box, into the box (STA-029)
//   feedWalkPlan(box, size)        the halter on, out of the box (a veil in the aisle from box 2), out of the
//                                  entrance, along the lane and a left turn to the feeding place, where the
//                                  horse stands while it is fed (`plan.stand`), one veil to the door of the
//                                  box, into the box (STA-032b)
//   washPlan(box, size, opts)      out of the box, to the wash bay (a veil hides the long way), the jet,
//                                  back (again under a veil), into the box
//   rideLeadPlan(box, size)        the lead of the saddled horse to the gate of the arena (STA-030): out of
//                                  the box, the aisle (a veil from box 3), the lane, a quarter of the round,
//                                  the gate path, standing at the gate
//   moveInPlan(box, size)          from the entrance of the aisle into the box
//   outdoorTestPlan(size)          the test way of the yard (STA-028): from the entrance along the lane to
//                                  the south point of the round, one lap clockwise and a quarter, then
//                                  north to the gate; the stable never plays it (the test hook does)
//   sampleWalk(plan, t)            { x, z, heading, speed, turnRate, gait } of horse.object at time t
//   bodyCentre(sample, size)       the middle of the body (nose to tail) of a sample, { x, z }
//   walkLead(box)                  +1 for the boxes 1 to 4 (the way goes towards +X), -1 for 5 to 8
//   LEAD_SPEED, LEAD_ACCEL, TURN_MAX, RUN_Z, VEIL_S, ...   the values of the ways (presentation values)
//
// A way is a list of pieces for the pivot of the horse (the middle between the fore and the hind
// hooves of the rest pose):
//   { walk: m, turn: rad }   a path of m metres whose heading changes by `turn` rad (left is positive)
//                            with a curvature that starts and ends at 0 (curvature (1 - cos) shaped,
//                            so the turn rate has no jump); the speed is capped so that the turn rate
//                            never exceeds TURN_MAX; the pieces between two stops form one run
//   { spin: rad, about }     turns on the spot about the world point `about` (default: the pivot);
//                            the rate rises with SPIN_ACCEL to SPIN_RATE and falls alike
//   { hold: seconds }        stands
//   { cut: pose }            a veil: the horse walks on for the first half of VEIL_S, then stands on `pose`
//
// A run starts at rest and ends at rest (or, before a cut, at walking speed); the speed follows the
// limit by curvature and the acceleration LEAD_ACCEL. Position, speed and turn rate are continuous.
// sampleWalk returns the origin of horse.object (the front hooves); `heading` is rotation.y in
// (-pi, pi], `turnRate = -d heading / dt` (the sim sign: positive = right).
import { TUNING } from '../../../domain/sim/tuning.js';
import { GRAZING } from '../horse/grazing-logic.js';
import { profileFor } from '../horse/profile.js';
import { STABLE_LAYOUT, YARD, boxLayout, checkBox, feedStandPlace, horsePlace } from './layout.js';
import { LEADER_SIDE_M, LEADER_SIDE_PONY_M, TRACK_MAX_SPEED } from './lead-figure.js';
import { HORSE_EXTENTS } from './stable-camera.js';

/** Speed of the led horse (m/s): the walking pace of the person at its head. */
export const LEAD_SPEED = 1.4;
/** The fastest the led pony walks (m/s): its legs reach no further, a faster step would drag a hoof. */
const PONY_SPEED_CAP = 1.4;
const speedCap = (size) => (size === 'pony' ? PONY_SPEED_CAP : TUNING.speeds.walkMax);

/** Acceleration and braking of the led horse (m/s^2); the tests hold |dv/dt| to 2. */
export const LEAD_ACCEL = 1.9;
/** The turn rate never exceeds this (rad/s), on the spot and in arcs. */
export const TURN_MAX = 2.0;
/** The speed in arcs is capped to this turn rate: a little under the limit, so that the limit holds in the nodes in between. */
const TURN_CAP = TURN_MAX * 0.97;
/** z of the line that the horses walk along the aisle (the middle of the aisle, the free way of the yard). */
export const RUN_Z = 2.0;
/** z of the pivot at the start of the arc out of a box and at its end into a box. */
export const ARC_Z = 1.0;
/** A turn on the spot speeds up with SPIN_ACCEL to SPIN_RATE (rad/s), turns on and slows down alike. */
export const SPIN_RATE = 1.95;
export const SPIN_ACCEL = 7.5;

/** Seconds that a turn on the spot of `rad` takes (the speed-up, a steady turn, the slow-down). */
export function spinSeconds(rad) {
  const a = Math.abs(rad);
  const ramp = SPIN_RATE / SPIN_ACCEL;
  if (a >= SPIN_RATE * ramp) return a / SPIN_RATE + ramp;
  return 2 * Math.sqrt(a / SPIN_ACCEL);
}

/** The share (0..1) of the turn that is done after `tau` seconds, and the rate (rad/s per rad of the turn). */
function spinProgress(rad, tau) {
  const a = Math.abs(rad);
  const total = spinSeconds(rad);
  const peak = Math.min(SPIN_RATE, Math.sqrt(a * SPIN_ACCEL));
  const ramp = peak / SPIN_ACCEL;
  const t = Math.min(Math.max(tau, 0), total);
  let angle;
  let rate;
  if (t < ramp) {
    angle = 0.5 * SPIN_ACCEL * t * t;
    rate = SPIN_ACCEL * t;
  } else if (t > total - ramp) {
    const left = total - t;
    angle = a - 0.5 * SPIN_ACCEL * left * left;
    rate = SPIN_ACCEL * left;
  } else {
    angle = 0.5 * SPIN_ACCEL * ramp * ramp + peak * (t - ramp);
    rate = peak;
  }
  return { angle: Math.sign(rad) * angle, rate: Math.sign(rad) * rate };
}
/** The veil of a cut: seconds of the whole cut (half to fade out, half to fade in). */
export const VEIL_S = 0.6;
/** Where the horse stands in the line of the way into the box: the middle of the body on the door. */
const DOOR_CENTRE_Z = Object.freeze({ out: -1.7, in: -1.75 });
/** A way to the wash bay that is shorter than this has no cut (m). */
const NO_CUT_BELOW = 3.0;
/** Seconds of walking on the aisle line before the first veil of the wash way. */
const WASH_LEAD_S = 1.0;
/** Metres of the way on the aisle line after the second veil (before the arc into the box). */
const WASH_RETURN_M = 2.5;
/** Shortest jet (a presentation floor). */
export const MIN_JET_S = 2.5;
/** The way of the move-in: start of the origin, and when it gets a veil. */
const MOVE_IN_START_X = -0.5;
const MOVE_IN_CUT_ABOVE_M = 6;
const MOVE_IN_FIRST_M = 3;
const MOVE_IN_LAST_M = 2.5;
/** Spacing of the nodes of a run (m). */
const NODE_DS = 0.005;
/** The turn on the spot stands out of the rear gate of the door by this much (m). */
const DOOR_TAIL_BEHIND_M = 0.3;

const TWO_PI = Math.PI * 2;

/** An angle in (-pi, pi]. */
export function normalizeAngle(a) {
  let r = a % TWO_PI;
  if (r > Math.PI) r -= TWO_PI;
  if (r <= -Math.PI) r += TWO_PI;
  return r;
}

const scaleOf = (size) => (size === 'pony' ? STABLE_LAYOUT.ponyScale : 1);

/** The pivot is this far behind the origin of horse.object (m). */
export function pivotBehind(size) {
  const rest = profileFor(size).rest;
  return (rest.front.hoof[2] - rest.hind.hoof[2]) / 2;
}

/** The middle of the body is this far behind the origin of horse.object (m). */
const centreBehind = (size) => GRAZING.bodyOffset * scaleOf(size);

/** The way is walked towards +X from the boxes 1 to 4 and towards -X from the boxes 5 to 8. */
export function walkLead(box) {
  checkBox(box);
  return box <= STABLE_LAYOUT.box.count / 2 ? 1 : -1;
}

/** The unit vector of the heading (x, z). */
const fwd = (h) => ({ x: Math.sin(h), z: Math.cos(h) });
/** A vector turned the way that horse.object turns for the angle `a` (rotation about Y). */
const turned = (x, z, a) => ({
  x: x * Math.cos(a) + z * Math.sin(a),
  z: -x * Math.sin(a) + z * Math.cos(a),
});

/** The pivot pose { x, z, h } for the origin pose { x, z, h }. */
function pivotOf(origin, size) {
  const f = fwd(origin.h);
  const b = pivotBehind(size);
  return { x: origin.x - f.x * b, z: origin.z - f.z * b, h: origin.h };
}

/** The origin of horse.object for a pivot pose. */
function originOf(pivot, size) {
  const f = fwd(pivot.h);
  const b = pivotBehind(size);
  return { x: pivot.x + f.x * b, z: pivot.z + f.z * b, h: pivot.h };
}

/** The body centre { x, z } of an origin pose (a sample of sampleWalk or { x, z, heading }). */
export function bodyCentre(sample, size) {
  const h = sample.heading ?? sample.h;
  const f = fwd(h);
  const b = centreBehind(size);
  return { x: sample.x - f.x * b, z: sample.z - f.z * b };
}

/** The pivot pose that has its body centre at `c` with the heading `h`. */
function pivotWithCentre(c, h, size) {
  const f = fwd(h);
  const ahead = pivotBehind(size) - centreBehind(size); // the centre is this far ahead of the pivot
  return { x: c.x - f.x * ahead, z: c.z - f.z * ahead, h };
}

/** The point about which a quarter turn `rad` moves the body centre `c0` to `c1`. */
function spinCentre(c0, c1, rad) {
  // c1 = Q + R (c0 - Q)  =>  (I - R) Q = c1 - R c0, R = [[cos, sin], [-sin, cos]]
  const cos = Math.cos(rad);
  const sin = Math.sin(rad);
  const a = 1 - cos;
  const b = -sin;
  const c = sin;
  const d = 1 - cos;
  const r0 = turned(c0.x, c0.z, rad);
  const rx = c1.x - r0.x;
  const rz = c1.z - r0.z;
  const det = a * d - b * c;
  return { x: (d * rx - b * rz) / det, z: (-c * rx + a * rz) / det };
}

// --- arcs (curvature with a (1 - cos) profile) --------------------------------------------------

const arcCache = new Map();

/** The heading of the arc at the share u of its length (0 at the start, `turn` at the end). */
const arcHeading = (turn, u) => turn * (u - Math.sin(TWO_PI * u) / TWO_PI);
/** d heading / d s of the arc (1 / m, signed). */
const arcCurvature = (turn, m, u) => (turn / m) * (1 - Math.cos(TWO_PI * u));

/**
 * A steady arc (a piece with `ramp`): the curvature rises over `ramp` m to its steady value, stays
 * there and falls over `ramp` m, so that a round has the curvature of its circle and the turn rate
 * has no jump. The heading and the curvature at the way `s` of an arc of length m.
 */
function steadyHeading(turn, m, ramp, s) {
  const k = turn / (m - ramp);
  const rise = (x) => (x / 2 - (ramp / TWO_PI) * Math.sin((Math.PI * x) / ramp)) * k;
  if (s < ramp) return rise(s);
  if (s > m - ramp) return turn - rise(m - s);
  return k * (ramp / 2 + (s - ramp));
}
function steadyCurvature(turn, m, ramp, s) {
  const k = turn / (m - ramp);
  if (s < ramp) return (k * (1 - Math.cos((Math.PI * s) / ramp))) / 2;
  if (s > m - ramp) return (k * (1 - Math.cos((Math.PI * (m - s)) / ramp))) / 2;
  return k;
}

const GAUSS = [
  [0.5 - Math.sqrt(0.15), 5 / 18],
  [0.5, 8 / 18],
  [0.5 + Math.sqrt(0.15), 5 / 18],
];

/** The nodes of an arc that starts at the origin with heading 0: [{ s, x, z, h, k }]. */
function arcNodes(turn, m, ramp = 0) {
  const key = `${turn}/${m}/${ramp}`;
  if (arcCache.has(key)) return arcCache.get(key);
  const headingAt =
    ramp > 0 ? (u) => steadyHeading(turn, m, ramp, u * m) : (u) => arcHeading(turn, u);
  const curvatureAt =
    ramp > 0 ? (u) => steadyCurvature(turn, m, ramp, u * m) : (u) => arcCurvature(turn, m, u);
  const n = Math.max(1, Math.ceil(m / NODE_DS));
  const nodes = [];
  let x = 0;
  let z = 0;
  for (let i = 0; i <= n; i += 1) {
    const u = i / n;
    nodes.push({ s: u * m, x, z, h: headingAt(u), k: curvatureAt(u) });
    if (i === n) break;
    let dx = 0;
    let dz = 0;
    for (const [g, w] of GAUSS) {
      const h = headingAt((i + g) / n);
      dx += w * Math.sin(h);
      dz += w * Math.cos(h);
    }
    x += (dx * m) / n;
    z += (dz * m) / n;
  }
  arcCache.set(key, nodes);
  return nodes;
}

/** How far a 90 degree arc of length m goes straight on (m) and to the side. */
function arcReach(turn, m) {
  const last = arcNodes(turn, m).at(-1);
  return { forward: last.z, side: last.x };
}

/** The length of the arc of a quarter turn whose forward reach is `forward` (bisection). */
function arcLengthFor(turn, forward) {
  let lo = Math.abs(turn);
  let hi = Math.abs(turn) * 6;
  for (let i = 0; i < 60; i += 1) {
    const mid = (lo + hi) / 2;
    if (arcReach(turn, mid).forward < forward) lo = mid;
    else hi = mid;
  }
  return (lo + hi) / 2;
}

const QUARTER = Math.PI / 2;
/** The arc between the box line and the aisle line: forward reach RUN_Z - ARC_Z, length by that. */
export const ARC_M = arcLengthFor(QUARTER, RUN_Z - ARC_Z);
/** The side reach of that arc (m). */
export const ARC_SIDE = arcReach(QUARTER, ARC_M).side;

// --- runs ---------------------------------------------------------------------------------------

/** A run of consecutive walk pieces from `pose`; `open` ends at walking speed (before a cut). */
function compileRun(pieces, pose, { open, vMax }) {
  const nodes = [];
  let at = { ...pose };
  let s = 0;
  for (const piece of pieces) {
    const turn = piece.turn ?? 0;
    const cap = piece.cap ?? Infinity;
    const local = turn === 0 ? null : arcNodes(turn, piece.walk, piece.ramp ?? 0);
    const count = turn === 0 ? Math.max(1, Math.ceil(piece.walk / NODE_DS)) : local.length - 1;
    for (let i = 0; i <= count; i += 1) {
      if (i === 0 && nodes.length) continue;
      let node;
      if (turn === 0) {
        const d = (i / count) * piece.walk;
        const f = fwd(at.h);
        node = { s: s + d, x: at.x + f.x * d, z: at.z + f.z * d, h: at.h, k: 0, cap };
      } else {
        const l = local[i];
        const p = turned(l.x, l.z, at.h);
        node = { s: s + l.s, x: at.x + p.x, z: at.z + p.z, h: at.h + l.h, k: l.k, cap };
      }
      nodes.push(node);
    }
    const end = nodes.at(-1);
    s = end.s;
    at = { x: end.x, z: end.z, h: end.h };
  }
  // speed along the run: the curvature limit, then the acceleration passes
  const n = nodes.length;
  const v = nodes.map((node) =>
    Math.min(vMax, node.cap, node.k === 0 ? Infinity : TURN_CAP / Math.abs(node.k)),
  );
  v[0] = 0;
  for (let i = 1; i < n; i += 1) {
    const ds = nodes[i].s - nodes[i - 1].s;
    v[i] = Math.min(v[i], Math.sqrt(v[i - 1] * v[i - 1] + 2 * LEAD_ACCEL * ds));
  }
  if (!open) v[n - 1] = 0;
  for (let i = n - 2; i >= 0; i -= 1) {
    const ds = nodes[i + 1].s - nodes[i].s;
    v[i] = Math.min(v[i], Math.sqrt(v[i + 1] * v[i + 1] + 2 * LEAD_ACCEL * ds));
  }
  const t = [0];
  for (let i = 1; i < n; i += 1) {
    const ds = nodes[i].s - nodes[i - 1].s;
    t.push(t[i - 1] + (2 * ds) / (v[i] + v[i - 1]));
  }
  return { type: 'run', nodes, v, t, duration: t[n - 1], end: { ...at }, endSpeed: v[n - 1] };
}

function sampleRun(run, tau) {
  const { nodes, v, t } = run;
  const clamped = Math.min(Math.max(tau, 0), run.duration);
  let lo = 0;
  let hi = t.length - 1;
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1;
    if (t[mid] <= clamped) lo = mid;
    else hi = mid;
  }
  const dt = t[hi] - t[lo];
  const ds = nodes[hi].s - nodes[lo].s;
  const local = clamped - t[lo];
  const accel = (v[hi] * v[hi] - v[lo] * v[lo]) / (2 * ds);
  const along = Math.min(ds, v[lo] * local + 0.5 * accel * local * local);
  const u = dt > 0 ? along / ds : 0;
  const a = nodes[lo];
  const b = nodes[hi];
  const speed = Math.max(0, v[lo] + accel * local);
  const k = a.k + (b.k - a.k) * u;
  return {
    x: a.x + (b.x - a.x) * u,
    z: a.z + (b.z - a.z) * u,
    h: a.h + (b.h - a.h) * u,
    speed,
    dh: k * speed,
  };
}

// --- the timeline -------------------------------------------------------------------------------

/**
 * Compiles pieces into timed segments. `start` is the pivot pose; `vMax` caps the speed.
 * Returns { segments, duration, cuts, pose (the pivot pose at the end) }.
 */
function compile(pieces, start, vMax) {
  const segments = [];
  const cuts = [];
  let pose = { ...start };
  let t = 0;
  let i = 0;
  while (i < pieces.length) {
    const piece = pieces[i];
    if (piece.walk !== undefined) {
      const group = [];
      while (i < pieces.length && pieces[i].walk !== undefined) group.push(pieces[i++]);
      const open = pieces[i]?.cut !== undefined;
      const run = compileRun(group, pose, { open, vMax });
      segments.push({ ...run, t0: t });
      t += run.duration;
      pose = run.end;
      continue;
    }
    if (piece.spin !== undefined) {
      const about = piece.about ?? { x: pose.x, z: pose.z };
      const seg = {
        type: 'spin',
        t0: t,
        duration: spinSeconds(piece.spin),
        rad: piece.spin,
        about,
        from: { ...pose },
      };
      segments.push(seg);
      t += seg.duration;
      const rel = turned(pose.x - about.x, pose.z - about.z, piece.spin);
      pose = { x: about.x + rel.x, z: about.z + rel.z, h: pose.h + piece.spin };
    } else if (piece.hold !== undefined) {
      segments.push({ type: 'hold', t0: t, duration: piece.hold, at: { ...pose } });
      t += piece.hold;
    } else {
      const prev = segments.at(-1);
      const speed = prev?.type === 'run' ? prev.endSpeed : 0;
      segments.push({
        type: 'cut',
        t0: t,
        duration: VEIL_S,
        from: { ...pose },
        speed,
        to: { ...piece.cut },
      });
      cuts.push({ at: t + VEIL_S / 2, from: t, to: t + VEIL_S });
      t += VEIL_S;
      pose = { ...piece.cut };
    }
    i += 1;
  }
  return { segments, duration: t, cuts, pose };
}

/** The pivot pose { x, z, h, speed, dh } of a compiled timeline at time t. */
function sampleSegments(compiled, t) {
  const { segments } = compiled;
  const clamped = Math.min(Math.max(t, 0), compiled.duration);
  let seg = segments.at(-1);
  for (const candidate of segments) {
    if (clamped < candidate.t0 + candidate.duration) {
      seg = candidate;
      break;
    }
  }
  const tau = clamped - seg.t0;
  if (seg.type === 'run') return sampleRun(seg, tau);
  if (seg.type === 'hold') return { ...seg.at, speed: 0, dh: 0 };
  if (seg.type === 'cut') {
    if (tau < VEIL_S / 2) {
      const f = fwd(seg.from.h);
      return {
        x: seg.from.x + f.x * seg.speed * tau,
        z: seg.from.z + f.z * seg.speed * tau,
        h: seg.from.h,
        speed: seg.speed,
        dh: 0,
      };
    }
    return { ...seg.to, speed: 0, dh: 0 };
  }
  const { angle, rate } = spinProgress(seg.rad, tau);
  const rel = turned(seg.from.x - seg.about.x, seg.from.z - seg.about.z, angle);
  return {
    x: seg.about.x + rel.x,
    z: seg.about.z + rel.z,
    h: seg.from.h + angle,
    speed: 0,
    dh: rate,
  };
}

/** Builds a plan from pieces (see the header); `extra` adds the fields of the kind. */
function makePlan(kind, box, size, pieces, startPivot, vMax, extra = {}) {
  const compiled = compile(pieces, startPivot, vMax);
  const plan = {
    kind,
    box,
    size,
    lead: extra.lead ?? walkLead(box),
    duration: compiled.duration,
    cuts: compiled.cuts,
    jet: null,
    compiled,
    ...extra,
  };
  plan.doorCloseAt = Math.min(tailInAt(plan), plan.duration);
  return plan;
}

/** The origin sample { x, z, heading, speed, turnRate, gait } of a plan at time t (clamped to the plan). */
export function sampleWalk(plan, t) {
  const p = sampleSegments(plan.compiled, t);
  const o = originOf(p, plan.size);
  return {
    x: o.x,
    z: o.z,
    heading: normalizeAngle(p.h),
    speed: p.speed,
    turnRate: p.dh === 0 ? 0 : -p.dh,
    gait: p.speed >= TUNING.speeds.haltBelow ? 'walk' : 'halt',
  };
}

/** The last time after which the tail of the horse stays further than 0.3 m behind the fronts. */
function tailInAt(plan) {
  const ext = HORSE_EXTENTS[plan.size === 'pony' ? 'pony' : 'horse'];
  const rear = [ext.min[0], ext.max[0]];
  const back = ext.min[2];
  let at = plan.duration;
  for (let t = plan.duration; t >= 0; t -= 0.02) {
    const s = sampleWalk(plan, t);
    let zMax = -Infinity;
    for (const lx of rear) {
      const w = turned(lx, back, s.heading);
      zMax = Math.max(zMax, s.z + w.z);
    }
    if (zMax > -DOOR_TAIL_BEHIND_M) break;
    at = t;
  }
  return at;
}

// --- the pieces of the ways ---------------------------------------------------------------------

/** The pivot at the place of the box. */
function placePivot(box, size) {
  const place = horsePlace(box, size);
  return pivotOf({ x: place.x, z: place.z, h: place.heading }, size);
}

/** The pieces and the end pose of the way out of the box towards `lead` (the pivot is at the aisle line). */
function outOfBox(box, size, lead) {
  const l = boxLayout(box);
  const start = placePivot(box, size);
  const cx = l.center.x;
  const c0 = bodyCentre({ ...originOf(start, size), h: start.h }, size);
  const c1 = { x: cx, z: DOOR_CENTRE_Z.out };
  const about = spinCentre(c0, c1, QUARTER);
  const pieces = [{ spin: QUARTER, about }];
  const afterSpin = pivotWithCentre(c1, 0, size);
  pieces.push({ walk: ARC_Z - afterSpin.z, turn: 0 });
  pieces.push({ walk: ARC_M, turn: lead * QUARTER });
  const arcEnd = { x: cx + lead * ARC_SIDE, z: RUN_Z, h: lead * QUARTER };
  return { start, pieces, arcEnd };
}

/**
 * The pieces of the way into the box. The horse stops on the aisle line in front of the door, turns
 * a quarter on the spot (the nose never gets nearer to the fronts than the aisle line allows, so
 * it cannot touch a plate), walks straight through the door and turns into its place.
 * `cameFrom` is the side of the aisle it comes from (+1: from +X, walking towards -X).
 */
function intoBox(box, size, cameFrom) {
  const l = boxLayout(box);
  const place = horsePlace(box, size);
  const c1 = bodyCentre({ x: place.x, z: place.z, heading: place.heading }, size);
  const cx = l.center.x;
  const c0 = { x: cx, z: DOOR_CENTRE_Z.in };
  const about = spinCentre(c0, c1, QUARTER);
  const turn = cameFrom > 0 ? -QUARTER : QUARTER;
  const pivotIn = pivotWithCentre(c0, Math.PI, size);
  return {
    // `along` is the way on the aisle line to the stop in front of the door
    pieces: (along) => [
      ...(along > 0 ? [{ walk: along, turn: 0 }] : []),
      { spin: turn },
      { walk: RUN_Z - pivotIn.z, turn: 0 },
      { spin: QUARTER, about },
    ],
    stopX: cx,
    // the pose after the turn in front of the door (the horse faces the box) and the rest of the way
    facing: { x: cx, z: RUN_Z, h: turn > 0 ? Math.PI : -Math.PI },
    finish: [
      { walk: RUN_Z - pivotIn.z, turn: 0 },
      { spin: QUARTER, about },
    ],
  };
}

// --- the dry walk on the lead path (STA-029) --------------------------------------------------------

/** Seconds that the horse stands at the start: she comes through the door and puts the halter on (rule 38). */
export const START_HOLD_S = 1.8;
/** A box whose door is no further than this from the entrance (m, x of its middle) has no veil in the aisle (rule 22). */
export const NO_CUT_BELOW_LEAD = 5;
/** A box with a veil in the aisle walks this far on the aisle line before it (m). */
const AISLE_LEAD_M = 0.2;
/** After the veil in the aisle the pair stands this far inside the entrance (x, m) and walks out of it. */
const AISLE_EXIT_X = 0.7;
/** The horse walks the dry walk this fast at most (m/s): she has to catch up with it at the shoulder, her pace is TRACK_MAX_SPEED. */
const DRY_WALK_SPEED = 1.5;
/** The curvature of the round takes this long to rise to its steady value (m). */
const ROUND_RAMP_M = 1.2;
/** The round is one whole lap (rad): "eine Runde" (rule 22). */
const ROUND = 2 * Math.PI;

/** She walks this far (m) outside her nominal place on the round (leaderTrack keeps more room round the horse). */
const ROUND_LEADER_ROOM_M = 0.1;
/** The horse speed on the round (m/s): on the outside of it the leader walks faster by her share of the radius. */
function roundSpeedCap(size) {
  const side = size === 'pony' ? LEADER_SIDE_PONY_M : LEADER_SIDE_M;
  return (0.95 * TRACK_MAX_SPEED) / (1 + (side + ROUND_LEADER_ROOM_M) / YARD.ring.radius);
}

/**
 * Where the round starts on the lane line (x, m): the curvature of an arc rises over its ramp, so the
 * steady circle of the round is a little off the point where it starts; the start is put so that this
 * circle is the one of the ring (the pivot goes round the island at the radius of the ring).
 */
const ROUND_START_X = (() => {
  const ring = YARD.ring;
  const nodes = arcNodes(-Math.PI, Math.PI * ring.radius + ROUND_RAMP_M, ROUND_RAMP_M);
  const mid = nodes[Math.floor(nodes.length / 2)];
  // the centre of the circle (local: the start heads +z), to the right of the path
  const centreZ = mid.z + ring.radius * Math.sin(mid.h);
  return ring.x + centreZ;
})();

/** Whether the way out of the dry walk of a box has a veil in the aisle (rule 22: the way of box 1 is too short for one). */
export const dryWalkHasAisleCut = (box) => boxLayout(box).center.x > NO_CUT_BELOW_LEAD;

/**
 * The pieces of the dry walk of a box: out of the box and along the aisle (a veil in the aisle from
 * the second box on), out of the entrance and along the lane, one whole lap to the right (clockwise
 * seen from above, the leader on the outside) round the island, then the only veil of the way back: it
 * takes the pair to the front of the door of the box (the way back is the way out), and in.
 */
function dryWalkPieces(box, size) {
  const ring = YARD.ring;
  const out = outOfBox(box, size, -1);
  const into = intoBox(box, size, 1);
  const pieces = [{ hold: START_HOLD_S }, ...out.pieces];
  let x = out.arcEnd.x;
  if (dryWalkHasAisleCut(box)) {
    pieces.push({ walk: AISLE_LEAD_M, turn: 0 });
    pieces.push({ cut: { x: AISLE_EXIT_X, z: RUN_Z, h: -QUARTER } });
    x = AISLE_EXIT_X;
  }
  pieces.push({ walk: x - ROUND_START_X, turn: 0 });
  pieces.push({
    walk: ROUND * ring.radius + ROUND_RAMP_M,
    turn: -ROUND,
    ramp: ROUND_RAMP_M,
    cap: roundSpeedCap(size),
  });
  pieces.push({ cut: into.facing }, ...into.finish);
  return { out, pieces };
}

/**
 * The plan of the dry walk (STA-029, rule 22): the leader comes through the door and puts the halter on
 * (the horse stands for START_HOLD_S), the pair walks out of the box, along the aisle (a veil in the
 * aisle from the second box on), out of the entrance and along the lane, one whole lap to the right round
 * the island, a veil takes it to the front of the door, and the horse goes into its box. The plan takes
 * its natural length at walking pace (15 to 30 s for every box, horse and pony; TUNING.stable
 * .dryWalkDurationS is the guide value).
 */
export function dryWalkPlan(box, size) {
  checkBox(box);
  const vMax = Math.min(speedCap(size), DRY_WALK_SPEED);
  const { out, pieces } = dryWalkPieces(box, size);
  const plan = makePlan('dryWalk', box, size, pieces, out.start, vMax, {
    // the camera of the aisle follows from the side of the boxes (a camera ahead of the pair would
    // stand at the end of the aisle and lose the mouth at the entrance)
    lead: 1,
    startHoldS: START_HOLD_S,
  });
  plan.speedMax = vMax;
  plan.round = ROUND;
  return plan;
}

// --- the walk to the feeding place (STA-032b) ------------------------------------------------------

/**
 * The pieces of the walk to the feeding place: like the dry walk out of the box and (from box 2) one
 * veil in the aisle, then along the lane, a quarter turn to the left (to the leader, who is on the
 * left of the horse) and straight to the trough, where the horse stands for `standS` seconds (the
 * choice of the feed and the eating, the sequence stops the clock while it waits for the choice);
 * one veil takes the pair to the front of the door of the box, and in.
 */
function feedWalkPieces(box, size, standS) {
  const out = outOfBox(box, size, -1);
  const into = intoBox(box, size, 1);
  const stand = feedStandPlace(size);
  const stop = pivotOf({ x: stand.x, z: stand.z, h: stand.heading }, size);
  const pieces = [{ hold: START_HOLD_S }, ...out.pieces];
  let x = out.arcEnd.x;
  if (dryWalkHasAisleCut(box)) {
    pieces.push({ walk: AISLE_LEAD_M, turn: 0 });
    pieces.push({ cut: { x: AISLE_EXIT_X, z: RUN_Z, h: -QUARTER } });
    x = AISLE_EXIT_X;
  }
  // the quarter arc to the left reaches RUN_Z - ARC_Z ahead and ARC_SIDE to the side
  const turnX = stop.x + (RUN_Z - ARC_Z);
  pieces.push({ walk: x - turnX, turn: 0 });
  pieces.push({ walk: ARC_M, turn: QUARTER });
  pieces.push({ walk: stop.z - (RUN_Z + ARC_SIDE), turn: 0 });
  pieces.push({ hold: standS });
  pieces.push({ cut: into.facing }, ...into.finish);
  return { out, pieces };
}

/**
 * The plan of the way to the feeding place (STA-032b, rule 46): the leader comes through the door and
 * puts the halter on (the horse stands for START_HOLD_S), the pair walks out of the box, along the
 * aisle (a veil from the second box on), out of the entrance, along the lane and to the feeding place
 * and stands there (`plan.stand = { t0, t1 }`, `t0` is the time of arrival and the length of the way
 * there, `t1 - t0` the time of the feed, TUNING.stable.feedWalk.eatS); then one veil takes it to the
 * door of the box and the horse goes in. The way there takes its natural length at walking pace (8 to
 * 15 s for every box, horse and pony; TUNING.stable.feedWalk.outS is the guide value).
 */
export function feedWalkPlan(box, size) {
  checkBox(box);
  const vMax = Math.min(speedCap(size), DRY_WALK_SPEED);
  const standS = TUNING.stable.feedWalk.eatS;
  const { out, pieces } = feedWalkPieces(box, size, standS);
  const plan = makePlan('feedWalk', box, size, pieces, out.start, vMax, {
    lead: 1,
    startHoldS: START_HOLD_S,
  });
  const stand = plan.compiled.segments.find((seg) => seg.type === 'hold' && seg.t0 > START_HOLD_S);
  plan.stand = { t0: stand.t0, t1: stand.t0 + stand.duration };
  plan.speedMax = vMax;
  return plan;
}

/** The pivot pose at the wash place. */
function washPivot(size) {
  const p = STABLE_LAYOUT.washBay.place;
  return pivotOf({ x: p.x, z: p.z, h: p.heading }, size);
}

/** The pieces of the wash way for the lengths `lead` (before the first veil), `back` (after the second) and the jet seconds. */
function washPieces(box, size, leadIn, backM, jetS, forceCut) {
  const out = outOfBox(box, size, 1);
  const into = intoBox(box, size, 1);
  const wash = washPivot(size);
  const pieces = [...out.pieces];
  const cutNeeded = forceCut || wash.x - (out.arcEnd.x + leadIn) >= NO_CUT_BELOW;
  if (cutNeeded) {
    pieces.push({ walk: leadIn, turn: 0 });
    pieces.push({ cut: wash });
  } else {
    pieces.push({ walk: wash.x - out.arcEnd.x, turn: 0 });
  }
  pieces.push({ hold: jetS });
  const again = { x: into.stopX + backM, z: RUN_Z, h: -QUARTER };
  pieces.push({ cut: again });
  pieces.push(...into.pieces(backM));
  return { out, pieces: pieces.filter((p) => p.walk === undefined || p.walk > 0), cutNeeded, wash };
}

/** The plan of the wash: out, to the wash bay, the jet, back, into the box. The jet takes the rest of `duration`. */
export function washPlan(box, size, { duration = TUNING.stable.aftercareDurationS } = {}) {
  checkBox(box);
  let vMax = LEAD_SPEED;
  let leadIn = LEAD_SPEED * WASH_LEAD_S;
  let backM = WASH_RETURN_M;
  let forceCut = false;
  const without = (jet) => washPieces(box, size, leadIn, backM, jet, forceCut);
  const restOf = () => compile(without(0).pieces, without(0).out.start, vMax).duration;
  while (duration - restOf() < MIN_JET_S) {
    if (leadIn > 0 || backM > 0) {
      leadIn = Math.max(0, leadIn - 0.1);
      backM = Math.max(0, backM - 0.1);
    } else if (!forceCut && !without(0).cutNeeded) {
      forceCut = true; // a short way to the wash bay does not leave room for the jet: cut it as well
    } else if (vMax < speedCap(size)) {
      vMax = Math.min(speedCap(size), vMax + 0.05);
    } else break;
  }
  const jetS = Math.max(MIN_JET_S, duration - restOf());
  const built = without(jetS);
  const plan = makePlan('wash', box, size, built.pieces, built.out.start, vMax);
  const hold = plan.compiled.segments.find((s) => s.type === 'hold');
  plan.jet = { start: hold.t0, end: hold.t0 + hold.duration };
  plan.washPivot = built.wash;
  plan.speedMax = vMax;
  return plan;
}

// --- the paddock door at the back of the box (STA-033b) -------------------------------------------

/** The rear wall of the box: the paddock door is in it (m, z). */
const REAR_WALL_Z = -3.5;
/** The horse is this far outside the rear wall (m) when it counts as out of the box / not yet in. */
const OUTSIDE_MARGIN_M = 0.4;
/** Seconds that the door is open before the horse moves (the child or the herd opens it). */
export const PADDOCK_HOLD_S = 0.8;
/** The body centre in the box for the turn at the paddock door (m, z; the mirror of DOOR_CENTRE_Z.out). */
const PADDOCK_CENTRE_Z = { out: -3.5 - DOOR_CENTRE_Z.out, in: -1.75 };

const extentsOf = (size) => HORSE_EXTENTS[size === 'pony' ? 'pony' : 'horse'];

/**
 * The plan of a horse that goes out to the paddock by its own door (rule 42): the door opens, the horse
 * turns on the spot to the door (a quarter to the right, towards the back of the box), walks straight
 * through it until the tail is out of the box and then the way ends in a veil. The way is only the
 * box and the door; the aisle, the halter and the saddle do not appear. `plan.handover` is
 * `{ at, from, to }`: the horse is a horse of the pasture from `at` (the middle of the veil; for a
 * pass without a veil the end of the walk, `from`).
 */
export function turnOutPlan(box, size) {
  checkBox(box);
  const l = boxLayout(box);
  const start = placePivot(box, size);
  const c0 = bodyCentre({ ...originOf(start, size), h: start.h }, size);
  const c1 = { x: l.center.x, z: PADDOCK_CENTRE_Z.out };
  const about = spinCentre(c0, c1, -QUARTER);
  const afterSpin = pivotWithCentre(c1, -Math.PI, size);
  const outsideOrigin = REAR_WALL_Z - OUTSIDE_MARGIN_M - extentsOf(size).min[2] * -1;
  const origin = originOf(afterSpin, size);
  const walk = Math.max(0.5, origin.z - outsideOrigin);
  const exit = { x: l.center.x, z: outsideOrigin, h: -Math.PI };
  const pieces = [
    { hold: PADDOCK_HOLD_S },
    { spin: -QUARTER, about },
    { walk, turn: 0 },
    { cut: pivotOf(exit, size) },
  ];
  const plan = makePlan('turnOut', box, size, pieces, start, LEAD_SPEED, { lead: 1 });
  const cut = plan.cuts[0];
  plan.handover = { at: cut.at, from: cut.from, to: cut.to };
  plan.exit = { x: exit.x, z: exit.z, heading: normalizeAngle(exit.h) };
  return plan;
}

/**
 * The plan of a horse that comes in from the paddock through the door at the back (rule 43): it
 * stands in front of the door (the point `bringInStart(box, size)`), the door opens, it walks straight
 * into the box and turns on the spot (a quarter to the right) into its place, where the plan ends.
 */
export function bringInPlan(box, size) {
  checkBox(box);
  const l = boxLayout(box);
  const place = horsePlace(box, size);
  const c1 = bodyCentre({ x: place.x, z: place.z, heading: place.heading }, size);
  const c0 = { x: l.center.x, z: PADDOCK_CENTRE_Z.in };
  const about = spinCentre(c0, c1, -QUARTER);
  const startPose = bringInStart(box, size);
  const pivotIn = pivotWithCentre(c0, 0, size);
  const walk = pivotIn.z - pivotOf(startPose, size).z;
  const pieces = [{ hold: PADDOCK_HOLD_S }, { walk, turn: 0 }, { spin: -QUARTER, about }];
  return makePlan('bringIn', box, size, pieces, pivotOf(startPose, size), LEAD_SPEED, { lead: 1 });
}

/** The origin pose { x, z, h } of a horse that waits outside the door of a box to be brought in. */
export function bringInStart(box, size) {
  checkBox(box);
  const l = boxLayout(box);
  const outside = REAR_WALL_Z - OUTSIDE_MARGIN_M - extentsOf(size).max[2];
  return { x: l.center.x, z: outside, h: 0 };
}

/** The plan of the move-in: from the entrance of the aisle along the aisle line into the box. */
export function moveInPlan(box, size) {
  checkBox(box);
  const into = intoBox(box, size, -1);
  const startOrigin = { x: MOVE_IN_START_X, z: RUN_Z, h: QUARTER };
  const start = pivotOf(startOrigin, size);
  const toStop = into.stopX - start.x;
  const pieces = [];
  if (toStop > MOVE_IN_CUT_ABOVE_M) {
    pieces.push({ walk: MOVE_IN_FIRST_M, turn: 0 });
    pieces.push({ cut: { x: into.stopX - MOVE_IN_LAST_M, z: RUN_Z, h: QUARTER } });
    pieces.push(...into.pieces(MOVE_IN_LAST_M));
  } else {
    pieces.push(...into.pieces(toStop));
  }
  return makePlan('moveIn', box, size, pieces, start, LEAD_SPEED, { lead: 1 });
}

/** The length of an arc of `turn` rad whose end points lie on a circle of radius `radius` (bisection). */
function arcLengthForRadius(turn, radius) {
  const radiusOf = (m) => {
    const end = arcNodes(turn, m).at(-1);
    return Math.hypot(end.x, end.z) / (2 * Math.sin(Math.abs(turn) / 2));
  };
  let lo = Math.abs(turn) * radius * 0.5;
  let hi = Math.abs(turn) * radius * 2;
  for (let i = 0; i < 60; i += 1) {
    const mid = (lo + hi) / 2;
    if (radiusOf(mid) < radius) lo = mid;
    else hi = mid;
  }
  return (lo + hi) / 2;
}

/** The arcs that one piece of the round has (an eighth of a turn each). */
const ROUND_STEP = Math.PI / 4;
/** Eighths of the way round: a lap and a quarter. */
const ROUND_PIECES = 10;
/** The pivot stops this far before the gate (m): the leader at the shoulder is ahead of it. */
const GATE_STOP_BEFORE_M = 1.6;

/** The lead to the gate has no veil in the aisle for a box whose door is no further than this from the entrance (m). */
export const RIDE_NO_CUT_BELOW = 6;
/** Seconds that the horse stands at the start of the lead to the gate: she comes through the door to its shoulder (halter on already). */
export const RIDE_HOLD_S = 1.2;
/** The pivot stops this far before the gate (m). */
const RIDE_GATE_STOP_M = 1.0;

/** Whether the lead to the gate from a box has a veil in the aisle (rule 39: from the third box on). */
export const rideLeadHasAisleCut = (box) => boxLayout(box).center.x > RIDE_NO_CUT_BELOW;

/**
 * The plan of leading the saddled horse to the gate of the arena (STA-030, rule 39): the leader comes
 * through the door to the shoulder (the halter is on already), the pair walks out of the box, along the
 * aisle (a veil in the aisle from the third box on, none outdoors), out of the entrance, along the lane,
 * a quarter of the round to the right and north on the gate path, and stands at the gate. The plan takes
 * its natural length at walking pace (15 to 25 s for every box, horse and pony; TUNING.stable
 * .rideLeadDurationS is the guide value).
 */
export function rideLeadPlan(box, size) {
  checkBox(box);
  const piece = arcLengthForRadius(-ROUND_STEP, YARD.ring.radius);
  const out = outOfBox(box, size, -1);
  const pieces = [{ hold: RIDE_HOLD_S }, ...out.pieces];
  let x = out.arcEnd.x;
  if (rideLeadHasAisleCut(box)) {
    pieces.push({ walk: AISLE_LEAD_M, turn: 0 });
    pieces.push({ cut: { x: AISLE_EXIT_X, z: RUN_Z, h: -QUARTER } });
    x = AISLE_EXIT_X;
  }
  pieces.push({ walk: x - YARD.ring.x, turn: 0 });
  pieces.push({ walk: piece, turn: -ROUND_STEP }, { walk: piece, turn: -ROUND_STEP });
  pieces.push({ walk: YARD.ring.z - (YARD.gate.z + RIDE_GATE_STOP_M), turn: 0 });
  const vMax = Math.min(speedCap(size), DRY_WALK_SPEED);
  const plan = makePlan('rideLead', box, size, pieces, out.start, vMax, {
    lead: 1,
    startHoldS: RIDE_HOLD_S,
  });
  plan.speedMax = vMax;
  return plan;
}

/**
 * The test way of the yard (STA-028): from the entrance (x 0.5, the lane z = RUN_Z) straight to the
 * south point of the round, one lap clockwise (to the right) and a quarter, then north on the gate path
 * to the gate, ending at rest. The pivot goes on the circle of the round (YARD.ring.radius), the
 * leader on the outside. A plan of kind 'outdoor' that only the test hook and the tests play.
 */
export function outdoorTestPlan(size) {
  const radius = YARD.ring.radius;
  const piece = arcLengthForRadius(-ROUND_STEP, radius);
  const start = pivotOf({ x: 0.5, z: RUN_Z, h: -QUARTER }, size);
  const lane = start.x - YARD.ring.x;
  const toGate = YARD.ring.z - (YARD.gate.z + GATE_STOP_BEFORE_M);
  const pieces = [{ walk: lane, turn: 0 }];
  for (let i = 0; i < ROUND_PIECES; i += 1) pieces.push({ walk: piece, turn: -ROUND_STEP });
  pieces.push({ walk: toGate, turn: 0 });
  return makePlan('outdoor', 1, size, pieces, start, LEAD_SPEED, { lead: 1 });
}
