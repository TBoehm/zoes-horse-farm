import { describe, expect, it } from 'vitest';
import { BOX_COUNT } from '../../../domain/stable/boxes.js';
import { HORSE_EXTENTS } from './stable-camera.js';
import { STABLE_LAYOUT, boxLayout } from './layout.js';
import {
  LEADER_AHEAD_M,
  LEADER_RADIUS,
  LEADER_SIDE_M,
  LIFT_M,
  STEP_M,
  createGait,
  doorPoint,
  leaderGait,
  leaderPlace,
  leaderTrack,
  ropeHands,
} from './lead-figure.js';
import {
  bodyCentre,
  dryWalkPlan,
  moveInPlan,
  rideLeadPlan,
  sampleWalk,
  washPlan,
} from './walk-path.js';

const SIZES = ['horse', 'pony'];
const BOXES = Array.from({ length: BOX_COUNT }, (_, i) => i + 1);

const trackOf = (plan, size, box, options) =>
  leaderTrack((t) => sampleWalk(plan, t), plan.duration, size, doorPoint(box), options);

/** The leader in the frame of the horse: x to the left of the horse, z ahead of its origin. */
function inHorseFrame(sample, p) {
  const h = sample.heading;
  const dx = p.x - sample.x;
  const dz = p.z - sample.z;
  return { x: dx * Math.cos(h) - dz * Math.sin(h), z: dx * Math.sin(h) + dz * Math.cos(h) };
}

describe('leaderPlace', () => {
  it('puts the leader at the left shoulder of the horse, 0.75 m (pony 0.7 m) from the middle line', () => {
    for (const size of SIZES) {
      const sample = { x: 3, z: 2, heading: 0.7, speed: 1.4 };
      const local = inHorseFrame(sample, leaderPlace(sample, size));
      expect(local.x).toBeCloseTo(size === 'pony' ? 0.7 : LEADER_SIDE_M, 9);
      expect(Math.abs(local.z - LEADER_AHEAD_M * (size === 'pony' ? 0.85 : 1))).toBeLessThan(0.1);
    }
  });

  it('looks the way the horse does', () => {
    expect(leaderPlace({ x: 0, z: 0, heading: 1.2 }, 'horse').heading).toBeCloseTo(1.2, 9);
  });

  it('is on the side of the horse that is to the left of its heading', () => {
    // the horse walks along +x (heading pi/2): its left is -z
    const p = leaderPlace({ x: 0, z: 0, heading: Math.PI / 2 }, 'horse');
    expect(p.z).toBeLessThan(-0.7);
    // and along -x: its left is +z
    expect(leaderPlace({ x: 0, z: 0, heading: -Math.PI / 2 }, 'horse').z).toBeGreaterThan(0.7);
  });

  it('turns with the horse about the pivot when it turns on the spot (she walks round the outside)', () => {
    const plan = washPlan(3, 'horse');
    const track = trackOf(plan, 'horse', 3);
    let before = null;
    let moved = 0;
    for (let t = 0; t <= 4; t += 0.05) {
      const p = track.at(t);
      if (before) moved = Math.max(moved, Math.hypot(p.x - before.x, p.z - before.z));
      before = p;
    }
    // no jump: at most a few cm per 50 ms (the horse walks 1.4 m/s: 7 cm)
    expect(moved).toBeLessThan(0.45);
  });

  it('stays out of the hull of the horse and keeps going at its side while the horse walks the whole way', () => {
    for (const size of SIZES) {
      const hull = HORSE_EXTENTS[size];
      for (const box of BOXES) {
        for (const plan of [
          washPlan(box, size),
          moveInPlan(box, size),
          dryWalkPlan(box, size),
          rideLeadPlan(box, size),
        ]) {
          const track = trackOf(plan, size, box);
          for (let t = 0; t <= plan.duration; t += 0.05) {
            const s = sampleWalk(plan, t);
            const p = track.at(t);
            const local = inHorseFrame(s, p);
            const inside =
              local.x < hull.max[0] + LEADER_RADIUS - 0.02 &&
              local.x > hull.min[0] - LEADER_RADIUS + 0.02 &&
              local.z < hull.max[2] + LEADER_RADIUS - 0.02 &&
              local.z > hull.min[2] - LEADER_RADIUS + 0.02;
            expect(inside, `${size} box ${box} t ${t.toFixed(2)}`).toBe(false);
          }
        }
      }
    }
  });

  it('walks at a walking pace: at most 2.5 m/s, sampled at 60 fps, outside the veils, for every box, horse and pony', () => {
    for (const size of SIZES) {
      for (const box of BOXES) {
        for (const plan of [
          washPlan(box, size),
          moveInPlan(box, size),
          dryWalkPlan(box, size),
          rideLeadPlan(box, size),
        ]) {
          // the wash starts with her in the door (leadRun): she walks from there to the horse
          const start =
            plan.kind === 'wash' || plan.kind === 'dryWalk' || plan.kind === 'rideLead'
              ? { x: boxLayout(box).center.x, z: 0.45 }
              : null;
          const track = trackOf(plan, size, box, { start });
          let before = null;
          for (let t = 0; t <= plan.duration; t += 1 / 60) {
            const veiled = plan.cuts.some((c) => t >= c.from - 0.02 && t <= c.to + 0.02);
            const p = track.at(t);
            if (before && !veiled) {
              const v = Math.hypot(p.x - before.x, p.z - before.z) * 60;
              expect(v, `${size} ${plan.kind} box ${box} t ${t.toFixed(3)}`).toBeLessThanOrEqual(
                2.5,
              );
            }
            before = p;
          }
        }
      }
    }
  });

  it('goes ahead of the head through the door of the box and back to the shoulder in the aisle', () => {
    for (const size of SIZES) {
      for (const box of BOXES) {
        const plan = washPlan(box, size);
        const track = trackOf(plan, size, box);
        let atDoor = null;
        for (let t = 0; t <= plan.duration && !atDoor; t += 0.05) {
          const s = sampleWalk(plan, t);
          // the moment the origin of the horse (its front hooves) is in the door
          if (Math.abs(s.heading) < 0.1 && s.z > -0.05) atDoor = inHorseFrame(s, track.at(t));
        }
        // when she passes the door she is on the middle line, in front of the head
        expect(atDoor, `${size} box ${box}`).not.toBeNull();
        expect(Math.abs(atDoor.x)).toBeLessThan(0.45);
        expect(atDoor.z).toBeGreaterThan(HORSE_EXTENTS[size].max[2]);
        // out in the aisle she is at the shoulder again
        const out = sampleWalk(plan, Math.min(plan.duration, 7));
        const local = inHorseFrame(out, track.at(Math.min(plan.duration, 7)));
        expect(local.x).toBeGreaterThan(0.6);
      }
    }
  });

  it('stays inside the space of the stable while she is in the box, the door or the aisle', () => {
    const L = STABLE_LAYOUT;
    for (const size of SIZES) {
      for (const box of BOXES) {
        const l = boxLayout(box);
        for (const plan of [washPlan(box, size), dryWalkPlan(box, size)]) {
          const track = trackOf(plan, size, box);
          for (let t = 0; t <= plan.duration; t += 0.05) {
            const p = track.at(t);
            if (p.x < 0 || p.x > L.aisle.x1) continue; // the yard and the wash bay: other rules
            const inAisle = p.z >= 0.16 && p.z < L.aisle.z1 - 0.3;
            const inBox =
              p.z <= -0.12 && p.z > -L.box.depth + 0.25 && p.x > l.x0 + 0.25 && p.x < l.x1 - 0.25;
            // the front wall of the box (z -0.12 .. 0.16) is open only in the door
            const inDoor = p.z > -0.12 && p.z < 0.16 && Math.abs(p.x - l.center.x) < 0.75;
            expect(
              inAisle || inBox || inDoor,
              `${size} ${plan.kind} box ${box} t ${t.toFixed(2)} ${p.x} ${p.z}`,
            ).toBe(true);
          }
        }
      }
    }
  });

  it('is at the left shoulder of the horse, within 0.1 m, while the pair walks the lane and the round (dry walk)', () => {
    // her place moves with the horse and she walks that step as well (the feed forward of leaderTrack), so
    // she does not trail the shoulder by her speed over the pull; with the room round the horse that
    // leaderTrack gives her (the hull, her radius and 0.25 m: GOAL_ROOM_M) her place is further out than
    // the nominal one for the pony
    // (she comes out of the door of the box behind the horse and closes up on the way out of the
    // entrance: the first SETTLE_S seconds outdoors are left out)
    const SETTLE_S = 2.5;
    for (const size of SIZES) {
      const room = HORSE_EXTENTS[size].max[0] + LEADER_RADIUS + 0.25;
      for (const box of BOXES) {
        const plan = dryWalkPlan(box, size);
        const track = trackOf(plan, size, box, { start: { x: boxLayout(box).center.x, z: 0.45 } });
        const end = plan.cuts.at(-1).from;
        let outSince = null;
        let checked = 0;
        for (let t = 0; t <= end; t += 0.05) {
          const s = sampleWalk(plan, t);
          const out =
            bodyCentre(s, size).x < -0.5 && plan.cuts.every((c) => t < c.from || t > c.to);
          if (!out) {
            outSince = null;
            continue;
          }
          outSince ??= t;
          if (t < outSince + SETTLE_S) continue;
          const mine = inHorseFrame(s, track.at(t));
          const want = inHorseFrame(s, leaderPlace(s, size));
          const tag = `${size} box ${box} t ${t.toFixed(2)}`;
          expect(Math.abs(mine.z - want.z), tag).toBeLessThanOrEqual(0.1);
          expect(mine.x, tag).toBeGreaterThan(want.x - 0.1);
          expect(mine.x, tag).toBeLessThan(Math.max(want.x, room) + 0.1);
          checked += 1;
        }
        expect(checked).toBeGreaterThan(100);
      }
    }
  });
});

describe('leaderGait', () => {
  const walk = (seconds, speed = 1.3, dt = 1 / 60) => {
    const state = createGait();
    const frames = [];
    for (let i = 0; i < Math.round(seconds / dt); i += 1) {
      frames.push({ ...leaderGait(state, speed * dt, dt), distance: state.distance });
    }
    return frames;
  };

  it('puts a step every 0.65 m: the phase is the distance in strides of two steps', () => {
    const frames = walk(3);
    const last = frames[frames.length - 1];
    expect(last.phase).toBeCloseTo(last.distance / (2 * STEP_M), 6);
  });

  it('has a continuous phase and continuous feet', () => {
    const frames = walk(4);
    for (let i = 1; i < frames.length; i += 1) {
      const [a, b] = [frames[i - 1], frames[i]];
      expect(b.phase).toBeGreaterThanOrEqual(a.phase);
      for (const side of ['left', 'right']) {
        expect(
          Math.hypot(b[side].x - a[side].x, b[side].z - a[side].z, b[side].y - a[side].y),
        ).toBeLessThan(0.1);
      }
    }
  });

  it('keeps the feet on or above the ground and lifts the swing foot by at most 0.08 m', () => {
    const frames = walk(4);
    let highest = 0;
    for (const f of frames) {
      for (const side of ['left', 'right']) {
        expect(f[side].y).toBeGreaterThanOrEqual(0);
        highest = Math.max(highest, f[side].y);
      }
    }
    expect(highest).toBeLessThanOrEqual(LIFT_M + 1e-9);
    expect(highest).toBeGreaterThan(LIFT_M * 0.9);
  });

  it('lets the foot on the ground stand still in the world (at most 2 cm of slide)', () => {
    const dt = 1 / 60;
    const speed = 1.3;
    const frames = walk(5, speed, dt);
    // the world z of a foot is its z in the frame of the leader plus the way she has walked
    let worst = 0;
    for (let i = 60; i < frames.length - 1; i += 1) {
      for (const side of ['left', 'right']) {
        const [a, b] = [frames[i], frames[i + 1]];
        if (a[side].y > 0 || b[side].y > 0) continue;
        const slide = b[side].z + b.distance - (a[side].z + a.distance);
        worst = Math.max(worst, Math.abs(slide));
      }
    }
    expect(worst).toBeLessThanOrEqual(0.02);
  });

  it('puts both feet side by side when she stands, and does not bob', () => {
    const state = createGait();
    let f = null;
    for (let i = 0; i < 120; i += 1) f = leaderGait(state, 0, 1 / 60);
    expect(f.left.z).toBeCloseTo(f.right.z, 6);
    expect(f.left.y).toBe(0);
    expect(f.right.y).toBe(0);
    expect(f.hipBob).toBeCloseTo(0, 6);
    expect(f.left.x).toBeGreaterThan(f.right.x);
  });

  it('bobs the hip by about a centimetre and swings the left hand a little', () => {
    const frames = walk(4);
    const bob = frames.map((f) => f.hipBob);
    expect(Math.max(...bob) - Math.min(...bob)).toBeGreaterThan(0.01);
    expect(Math.max(...bob) - Math.min(...bob)).toBeLessThan(0.04);
    const swing = frames.map((f) => f.handSwing);
    expect(Math.max(...swing)).toBeLessThan(0.1);
    expect(Math.max(...swing)).toBeGreaterThan(0.02);
  });
});

describe('ropeHands', () => {
  const ring = { x: 4, y: 1.45, z: 2 };
  const leader = { x: 3.1, z: 1.3, heading: Math.PI / 2 };

  it('holds the right hand on the rope below the ring, reachable from her shoulder', () => {
    const { right } = ropeHands(leader, ring);
    expect(right.y).toBeGreaterThan(0.9);
    expect(right.y).toBeLessThan(ring.y);
    const shoulder = { x: leader.x, y: 1.42, z: leader.z + 0.2 };
    expect(
      Math.hypot(right.x - shoulder.x, right.y - shoulder.y, right.z - shoulder.z),
    ).toBeLessThan(0.7);
  });

  it('holds the left hand in front of her belly', () => {
    const { left } = ropeHands(leader, ring);
    expect(left.y).toBeGreaterThan(0.85);
    expect(left.y).toBeLessThan(1.25);
    expect(Math.hypot(left.x - leader.x, left.z - leader.z)).toBeLessThan(0.5);
  });

  it('keeps both hands within the length of the rope from the ring', () => {
    const { right, left } = ropeHands(leader, ring);
    for (const hand of [right, left]) {
      expect(Math.hypot(hand.x - ring.x, hand.y - ring.y, hand.z - ring.z)).toBeLessThan(1.6);
    }
  });

  it('is finite and stays near the leader for a ring far away', () => {
    const { right } = ropeHands(leader, { x: 40, y: 1.5, z: 2 });
    for (const v of [right.x, right.y, right.z]) expect(Number.isFinite(v)).toBe(true);
    expect(Math.hypot(right.x - leader.x, right.z - leader.z)).toBeLessThan(0.8);
  });
});
