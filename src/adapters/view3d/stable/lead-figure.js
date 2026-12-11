// Where the leader stands and how she walks (STA-028). Pure: no three.js, no DOM.
//
//   leaderPlace(sample, size, { door })   { x, z, heading } of the leader for a pose of the horse
//                                         (a sample of sampleWalk): at its left shoulder, and in
//                                         front of its head while the horse is in a door
//   doorPoint(box)                        the middle of the door of a box (the front of the box)
//   createGait()                          the state of the gait (the way she has walked)
//   leaderGait(state, travelled, dt)      the feet, the hip and the free hand for the way she
//                                         walked in this frame (in her own frame, see below)
//   ropeHands(leader, ring)               the world points of her two hands on the rope
//
// The frame of the leader: x to her left, y up, z ahead. The feet are at the ground (y 0) or
// lifted; the hip bob is added to the standing height of the figure (rider.js: standingHipHeight).
import { clamp } from '../../../shared/math.js';
import { STABLE_LAYOUT, boxLayout } from './layout.js';
import { HORSE_EXTENTS } from './stable-camera.js';

/** Side of the horse: the middle of the leader is this far from its middle line (m). */
export const LEADER_SIDE_M = 0.75;
export const LEADER_SIDE_PONY_M = 0.7;
/** She stands this far ahead of the origin of the horse (the front hooves), times the scale (m). */
export const LEADER_AHEAD_M = 0.1;
/** The space that she needs round her middle (m). */
export const LEADER_RADIUS = 0.2;
/** One step of the leader (m): the phase of the gait is the way in strides of two steps. */
export const STEP_M = 0.65;
/** The swing foot rises by at most this much (m). */
export const LIFT_M = 0.08;
/** Half the width between her feet (m). */
const FOOT_X = 0.1;
/** The share of a stride in which a foot is on the ground. */
const STANCE = 0.6;
/** The share at which she is beside the head; before it she goes ahead, after it in front. */
const STAGE = 0.45;
/** The speed (m/s) above which the gait is full; below it the feet go to the standing pose. */
const FULL_GAIT_SPEED = 0.35;
/** Where she is when the horse is in a door: this far in front of the head (m). */
const FRONT_OF_HEAD_M = 0.5;

/** Her shoulder height and the reach of her arm (m). */
const SHOULDER_Y = 1.3;
const SHOULDER_HALF = 0.2;
const ARM_REACH = 0.47;

const scaleOf = (size) => (size === 'pony' ? STABLE_LAYOUT.ponyScale : 1);
const smoothstep = (a, b, x) => {
  const t = clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};
const lerp = (a, b, t) => a + (b - a) * t;

/** The middle of the door of a box in the plane of its front (x, z). */
export function doorPoint(box) {
  return { x: boxLayout(box).center.x, z: 0 };
}

/** How long the leader looks ahead for the door, and how fast she changes her place (1 per s). */
const DOOR_LOOK_S = 1.4;
const DOOR_RATE = 0.8;
const TRACK_DT = 1 / 60;
/** The fastest that she walks in her track (m/s) and how hard she hurries after her place (1/s). */
export const TRACK_MAX_SPEED = 1.9;
const TRACK_PULL = 8;
/** Her place moves at most this far (m) in one step for the feed forward; a bigger move is a jump of it. */
/** She steps off this long (s) before the hold ends, so that she is out of the way of its first turn. */
export const STEP_OFF_EARLY_S = 0.1;
const FEED_MAX_M = 0.1;
/** The feed forward is for a horse that walks (m/s): at rest her place only moves with the share of the door. */
const FEED_MIN_SPEED = 0.3;
/** A jump of the horse of more than this (m) in one step is a cut: she goes with it. */
const CUT_M = 0.3;
/** A look ahead that lands this far (m) from the horse crosses a veil: the door of the far side does not count. */
const LOOK_JUMP_M = 3;
/** The share of the door goal from which a horse is squarely in front of its door. */
const SQUARE_AT_DOOR = 0.9;
/** Her goal keeps this much more room round the horse, so that she is not caught by its turn (m). */
const GOAL_ROOM_M = 0.25;
/** How fast she turns to look where she goes when she leaves (rad/s). */
const TRACK_TURN = 5;
const wrapAngle = (a) => Math.atan2(Math.sin(a), Math.cos(a));

/**
 * Whether the door is in front of the horse (1) or not (0): it faces the door (within about 25
 * degrees) and the door is ahead of its origin by less than 3.5 m; once the origin is past the
 * door by 0.9 m she is back at the shoulder.
 */
function doorGoal(sample, door) {
  const rx = door.x - sample.x;
  const rz = door.z - sample.z;
  const along = rx * Math.sin(sample.heading) + rz * Math.cos(sample.heading);
  const to = Math.atan2(rx, rz);
  let off = Math.abs(sample.heading - to) % (2 * Math.PI);
  if (off > Math.PI) off = 2 * Math.PI - off;
  const facing = 1 - smoothstep(0.45, 0.95, off);
  const near = 1 - smoothstep(2.4, 3.5, along);
  const past = smoothstep(-0.9, 0.3, along);
  return facing * near * past;
}

/**
 * Where the leader stands for a pose of the horse. `share` (0..1, from leaderTrack) is how far she
 * is on her way to the front of the head: side by side the two do not fit through a door that is
 * 1.2 m wide, so she goes ahead of the head first (still at its side), then to the middle line,
 * towards the door; she never stands in the body of the horse.
 */
export function leaderPlace(sample, size, { door = null, share = 0, aim = null } = {}) {
  const hull = HORSE_EXTENTS[size === 'pony' ? 'pony' : 'horse'];
  const side = size === 'pony' ? LEADER_SIDE_PONY_M : LEADER_SIDE_M;
  const h = sample.heading;
  const [fx, fz] = [Math.sin(h), Math.cos(h)];
  const [lx, lz] = [Math.cos(h), -Math.sin(h)];
  const ahead = LEADER_AHEAD_M * scaleOf(size);
  let x = sample.x + lx * side + fx * ahead;
  let z = sample.z + lz * side + fz * ahead;
  if (door && share > 0) {
    const head = hull.max[2] + FRONT_OF_HEAD_M;
    // the way to the door (`aim`, the heading that the horse has when it goes through): steady
    // while the horse turns on the spot
    // (towards the other side only a little: the line must not cross the head)
    let delta = (((aim ?? h) - h) % (2 * Math.PI)) + 2 * Math.PI;
    delta %= 2 * Math.PI;
    if (delta > Math.PI) delta -= 2 * Math.PI;
    const a = h + Math.max(delta, -0.6);
    const ux = Math.sin(a);
    const uz = Math.cos(a);
    // beside the head, then in front of it on the line to the door
    // (beside the head along the aim when the door is on her side, else along the horse)
    const bx = sample.x + lx * side + (a > h ? ux : fx) * head;
    const bz = sample.z + lz * side + (a > h ? uz : fz) * head;
    const cx = sample.x + ux * head;
    const cz = sample.z + uz * head;
    const t = clamp(share, 0, 1);
    if (t <= STAGE) {
      x = lerp(x, bx, t / STAGE);
      z = lerp(z, bz, t / STAGE);
    } else {
      x = lerp(bx, cx, (t - STAGE) / (1 - STAGE));
      z = lerp(bz, cz, (t - STAGE) / (1 - STAGE));
    }
  }
  return { x, z, heading: h };
}

/**
 * The front wall of the box (z -0.12 .. 0.16) is open only in the door: she never walks through it,
 * but stays on the side of it where the origin of the horse is (outside the door).
 */
function clearWall(place, sample, door) {
  // a funnel: the way through the wall narrows to the door (no jump when she enters it)
  const funnel = 8 * Math.max(0, 0.75 - Math.abs(place.x - door.x));
  return sample.z >= door.z
    ? { ...place, z: Math.max(place.z, 0.17 - funnel) }
    : { ...place, z: Math.min(place.z, -0.13 + funnel) };
}

/** Moves `pos` out of the body of the horse (and the room that she needs round it), the shortest way. */
function outOfHorse(pos, sample, size, extra = 0) {
  const hull = HORSE_EXTENTS[size === 'pony' ? 'pony' : 'horse'];
  const h = sample.heading;
  const dx = pos.x - sample.x;
  const dz = pos.z - sample.z;
  const lx = dx * Math.cos(h) - dz * Math.sin(h);
  const lz = dx * Math.sin(h) + dz * Math.cos(h);
  const room = LEADER_RADIUS + extra;
  const lo = [hull.min[0] - room, hull.min[2] - room];
  const hi = [hull.max[0] + room, hull.max[2] + room];
  if (lx <= lo[0] || lx >= hi[0] || lz <= lo[1] || lz >= hi[1]) return pos;
  const gaps = [
    [lx - lo[0], 'x', lo[0]],
    [hi[0] - lx, 'x', hi[0]],
    [lz - lo[1], 'z', lo[1]],
    [hi[1] - lz, 'z', hi[1]],
  ].sort((a, b) => a[0] - b[0]);
  const [, axis, to] = gaps[0];
  const px = axis === 'x' ? to : lx;
  const pz = axis === 'z' ? to : lz;
  return {
    x: sample.x + px * Math.cos(h) + pz * Math.sin(h),
    z: sample.z - px * Math.sin(h) + pz * Math.cos(h),
  };
}

/**
 * The leader on the whole way of a plan: `sampler(t)` is the pose of the horse (sampleWalk of the
 * plan), `door` the door of its box (doorPoint) or null. The share of the way to the front of the
 * head follows the door with a look ahead and a limited rate, so that she is in front of the head
 * before it is in the door and her steps stay those of a walking person. She is at her place at
 * t = 0, or at `start` ({ x, z }): then she walks from there to her place. From `leave.at` on she
 * goes through the points `leave.via` ({ x, z } each, the last is where she stops). Returns `at(t)`.
 */
export function leaderTrack(
  sampler,
  duration,
  size,
  door = null,
  { start = null, leave = null, holdS = 0 } = {},
) {
  const n = Math.ceil(duration / TRACK_DT) + 1;
  const shares = new Float64Array(n);
  const xs = new Float64Array(n);
  const zs = new Float64Array(n);
  const headings = new Float64Array(n);
  let share = 0;
  let pos = start ? { x: start.x, z: start.z } : null;
  let before = null;
  let leg = 0;
  let walkHeading = 0;
  let lastTarget = null;
  for (let i = 0; i < n; i += 1) {
    const t = Math.min(duration, i * TRACK_DT);
    const sample = sampler(t);
    // the horse that she looks at: the one in DOOR_LOOK_S, but not one beyond a veil (it is somewhere
    // else then: she is with the horse that she is with)
    const ahead = sampler(Math.min(duration, t + DOOR_LOOK_S));
    const seen = Math.hypot(ahead.x - sample.x, ahead.z - sample.z) > LOOK_JUMP_M ? sample : ahead;
    // while the horse stands for the halter (`holdS`) she is at its shoulder: the door ahead does not pull her
    const holding = t < holdS - STEP_OFF_EARLY_S;
    const wasHolding = i > 0 && t - TRACK_DT < holdS - STEP_OFF_EARLY_S && !holding;
    const goal = door && !holding ? doorGoal(seen, door) : 0;
    const here = door && !holding ? doorGoal(sample, door) : 0;
    const want = Math.max(goal, here);
    const jumped = before && Math.hypot(sample.x - before.x, sample.z - before.z) > CUT_M;
    // a veil that sets the horse down squarely in front of its door (dry walk) takes her along to the
    // front of its head; elsewhere she has the time to go there
    // the horse that turns to the door after the hold has her go ahead at once: its nose turns to her side
    if ((jumped && here > SQUARE_AT_DOOR) || (wasHolding && !holding)) share = want;
    else share += clamp(want - share, -DOOR_RATE * TRACK_DT, DOOR_RATE * TRACK_DT);
    shares[i] = share;
    // the heading that she aims for: the one that the horse will have when it faces the door
    const aim = door && doorGoal(seen, door) > 0.3 ? seen.heading : sample.heading;
    const raw = leaderPlace(sample, size, { door, share, aim });
    const place = door ? clearWall(raw, sample, door) : raw;
    // she walks to her place at a walking pace (the horse turns on the spot faster than she walks);
    // over a cut she goes with the horse
    let target = outOfHorse(place, sample, size, GOAL_ROOM_M);
    if (leave && t >= leave.at) {
      // she goes from point to point; a point is done when she is within 15 cm of it
      while (
        leg < leave.via.length - 1 &&
        pos &&
        Math.hypot(leave.via[leg].x - pos.x, leave.via[leg].z - pos.z) < 0.15
      )
        leg += 1;
      target = leave.via[leg];
    }
    if (!pos || (jumped && i > 0)) pos = { x: target.x, z: target.z };
    else {
      // the horse pushes her aside first; with what is left of her pace she walks towards her place
      // (never into the horse: she shortens her step until the whole move stays at a walking pace)
      const pushed = outOfHorse(pos, sample, size);
      // her place moves with the horse: she walks that step as well (a feed forward), so that she does
      // not trail by her pull (speed / TRACK_PULL) but stays at the shoulder; not on her way out and
      // not over a jump of the place
      const going = leave && t >= leave.at;
      const feed =
        !going &&
        sample.speed > FEED_MIN_SPEED &&
        lastTarget &&
        Math.hypot(target.x - lastTarget.x, target.z - lastTarget.z) < FEED_MAX_M
          ? { x: target.x - lastTarget.x, z: target.z - lastTarget.z }
          : { x: 0, z: 0 };
      const dx = target.x - pushed.x;
      const dz = target.z - pushed.z;
      const dist = Math.hypot(dx, dz);
      const sx = feed.x + Math.min(1, TRACK_PULL * TRACK_DT) * dx;
      const sz = feed.z + Math.min(1, TRACK_PULL * TRACK_DT) * dz;
      const length = Math.hypot(sx, sz);
      const full = Math.min(length, TRACK_MAX_SPEED * TRACK_DT, dist + Math.hypot(feed.x, feed.z));
      let next = pushed;
      for (const k of [1, 0.75, 0.5, 0.25, 0]) {
        const step = full * k;
        const free =
          length > 1e-9
            ? { x: pushed.x + (sx / length) * step, z: pushed.z + (sz / length) * step }
            : pushed;
        next = outOfHorse(free, sample, size);
        if (Math.hypot(next.x - pos.x, next.z - pos.z) <= TRACK_MAX_SPEED * TRACK_DT * 1.04) break;
      }
      pos = next;
    }
    before = sample;
    lastTarget = target;
    xs[i] = pos.x;
    zs[i] = pos.z;
    if (leave && t >= leave.at) {
      // on her way out she looks where she goes
      const to = Math.atan2(target.x - pos.x, target.z - pos.z);
      const turn = wrapAngle(to - walkHeading);
      walkHeading += clamp(turn, -TRACK_TURN * TRACK_DT, TRACK_TURN * TRACK_DT);
      headings[i] = walkHeading;
    } else {
      walkHeading = place.heading;
      headings[i] = place.heading;
    }
  }
  const index = (t) => {
    const k = clamp(t / TRACK_DT, 0, n - 1);
    const i = Math.floor(k);
    return [i, Math.min(n - 1, i + 1), k - i];
  };
  return {
    share(t) {
      const [i, j, f] = index(t);
      return lerp(shares[i], shares[j], f);
    },
    at(t) {
      const [i, j, f] = index(t);
      // across a cut the leader jumps with the horse: no blending over it
      const cut = Math.hypot(xs[j] - xs[i], zs[j] - zs[i]) > 1;
      const k = cut ? (f < 0.5 ? 0 : 1) : f;
      return {
        x: lerp(xs[i], xs[j], k),
        z: lerp(zs[i], zs[j], k),
        heading: headings[k < 0.5 ? i : j],
      };
    },
  };
}

/** A new gait: she stands. */
export function createGait() {
  return { distance: 0, blend: 0 };
}

/**
 * The gait for the way `travelled` (m) that she has walked in the time `dt`. The foot on the ground
 * stands still in the world (it moves back in her frame as fast as she walks), the swing foot comes
 * forward and rises by up to LIFT_M. Standing, both feet are side by side.
 */
export function leaderGait(state, travelled, dt) {
  state.distance += Math.max(0, travelled);
  const speed = dt > 0 ? travelled / dt : 0;
  const goal = clamp(speed / FULL_GAIT_SPEED, 0, 1);
  state.blend += (goal - state.blend) * Math.min(1, dt * 10);
  const phase = state.distance / (2 * STEP_M);
  const half = (STANCE * STEP_M * 2) / 2;
  const foot = (offset, x) => {
    const c = (((phase + offset) % 1) + 1) % 1;
    let z;
    let y = 0;
    if (c < STANCE) {
      z = lerp(half, -half, c / STANCE);
    } else {
      const u = (c - STANCE) / (1 - STANCE);
      z = lerp(-half, half, u * u * (3 - 2 * u));
      y = LIFT_M * Math.sin(Math.PI * u);
    }
    return { x, y: y * state.blend, z: z * state.blend };
  };
  return {
    phase,
    blend: state.blend,
    left: foot(0, FOOT_X),
    right: foot(0.5, -FOOT_X),
    // two bobs in a stride: the hip is lowest when both feet are on the ground
    hipBob: -0.012 * Math.cos(4 * Math.PI * phase) * state.blend,
    // the left hand swings a little (it holds only the end of the rope)
    handSwing: 0.05 * Math.sin(2 * Math.PI * phase) * state.blend + 0.05 * state.blend,
  };
}

/**
 * The world points of her hands: the right hand on the rope 0.3 m below the ring, as near as her
 * arm reaches; the left hand in front of her belly (it holds the end of the rope in loops).
 */
export function ropeHands(leader, ring) {
  const h = leader.heading;
  const fx = Math.sin(h);
  const fz = Math.cos(h);
  // her right is towards the horse: to the right of her heading (she stands on its left side)
  const rx = -Math.cos(h);
  const rz = Math.sin(h);
  const shoulder = {
    x: leader.x + rx * SHOULDER_HALF,
    y: SHOULDER_Y,
    z: leader.z + rz * SHOULDER_HALF,
  };
  // the hand tries for a point 0.3 m below the ring, a little towards her
  const toX = leader.x - ring.x;
  const toZ = leader.z - ring.z;
  const len = Math.hypot(toX, toZ) || 1;
  const goal = {
    x: ring.x + (toX / len) * 0.15,
    y: clamp(ring.y - 0.3, 0.95, 1.3),
    z: ring.z + (toZ / len) * 0.15,
  };
  const dx = goal.x - shoulder.x;
  const dy = goal.y - shoulder.y;
  const dz = goal.z - shoulder.z;
  const reach = Math.hypot(dx, dy, dz) || 1;
  const k = Math.min(1, ARM_REACH / reach);
  const right = { x: shoulder.x + dx * k, y: shoulder.y + dy * k, z: shoulder.z + dz * k };
  const left = {
    x: leader.x + fx * 0.28 + rx * 0.06,
    y: 1.05,
    z: leader.z + fz * 0.28 + rz * 0.06,
  };
  return { right, left };
}
