// The ways of the horses in the stable sequences (STA-013b): shape, timing, smoothness, the end at the
// place, and the real vertices of horse and pony against walls, fronts, door leaf and decoration.
import { beforeAll, describe, expect, it } from 'vitest';
import { installFakeCanvas } from '../../../../tests/support/fake-canvas.js';
import { TUNING } from '../../../domain/sim/tuning.js';
import { createRng } from '../textures.js';
import { createMotion, stepMotion } from '../horse/motion.js';
import { PROFILES } from '../horse/profile.js';
import { inside, makeStableHorse, objectVertices } from '../horse/care-check.js';
import { decorParts, frontDecorParts } from './decor-plan.js';
import { outdoorSolids } from './outdoor-plan.js';
import { HORSE_EXTENTS } from './stable-camera.js';
import { TRANSITION_S } from './stable-scene.js';
import { LEAD_FREE, STABLE_LAYOUT, YARD, boxLayout, horsePlace, stableParts } from './layout.js';
import { leaderPlace } from './lead-figure.js';
import {
  ARC_M,
  ARC_SIDE,
  LEAD_ACCEL,
  LEAD_SPEED,
  MIN_JET_S,
  NO_CUT_BELOW_LEAD,
  RUN_Z,
  START_HOLD_S,
  TURN_MAX,
  VEIL_S,
  bodyCentre,
  dryWalkHasAisleCut,
  dryWalkPlan,
  moveInPlan,
  normalizeAngle,
  pivotBehind,
  sampleWalk,
  walkLead,
  washPlan,
} from './walk-path.js';

beforeAll(() => installFakeCanvas());

const SIZES = ['horse', 'pony'];
const BOXES = [1, 4, 5, 8];
const FRAME = 1 / 60;
const PLANS = Object.freeze({ dryWalk: dryWalkPlan, wash: washPlan, moveIn: moveInPlan });
const angleGap = (a, b) => Math.abs(normalizeAngle(a - b));

/** Times of a plan that are not under a veil (the pose jumps there). */
const outsideVeils = (plan, t) => !plan.cuts.some((c) => t > c.from - 1e-9 && t < c.to + 1e-9);
const frames = (plan) => Array.from({ length: Math.ceil(plan.duration / FRAME) + 1 }, (_, i) => i);

describe('lead and constants', () => {
  it('walks towards +X from the boxes 1 to 4 and towards -X from 5 to 8', () => {
    expect([1, 2, 3, 4].map(walkLead)).toEqual([1, 1, 1, 1]);
    expect([5, 6, 7, 8].map(walkLead)).toEqual([-1, -1, -1, -1]);
    expect(() => walkLead(9)).toThrow();
  });

  it('has an arc that ends on the aisle line with a side reach of about one metre', () => {
    expect(ARC_M).toBeGreaterThan(1.2);
    expect(ARC_SIDE).toBeGreaterThan(0.5);
    expect(RUN_Z).toBe(STABLE_LAYOUT.washBay.place.z);
  });

  it('stays below the limits of the spec: speed at the walk of the tuning, turn rate 2 rad/s', () => {
    expect(LEAD_SPEED).toBeLessThanOrEqual(TUNING.speeds.walkMax);
    expect(TURN_MAX).toBeLessThanOrEqual(2.0);
    expect(LEAD_ACCEL).toBeLessThanOrEqual(2.0);
  });
});

describe.each(SIZES)('plans of the %s', (size) => {
  describe.each(Object.keys(PLANS))('%s', (kind) => {
    it.each(BOXES)('box %i starts and ends at rest, the end exactly at its place (A15)', (box) => {
      const plan = PLANS[kind](box, size);
      const place = horsePlace(box, size);
      const end = sampleWalk(plan, plan.duration);
      expect(end.x).toBeCloseTo(place.x, 6);
      expect(end.z).toBeCloseTo(place.z, 6);
      expect(angleGap(end.heading, place.heading)).toBeLessThan(1e-6);
      for (const s of [sampleWalk(plan, 0), end]) {
        expect(s.speed).toBe(0);
        expect(s.turnRate).toBeCloseTo(0, 9);
        expect(s.gait).toBe('halt');
      }
      if (kind !== 'moveIn') {
        const start = sampleWalk(plan, 0);
        expect(start.x).toBeCloseTo(place.x, 6);
        expect(start.z).toBeCloseTo(place.z, 6);
      } else {
        const start = sampleWalk(plan, 0);
        expect(start.x).toBeCloseTo(-0.5, 6);
        expect(start.z).toBeCloseTo(RUN_Z, 6);
        expect(angleGap(start.heading, Math.PI / 2)).toBeLessThan(1e-9);
      }
    });

    it.each(BOXES)('box %i moves without a jump and within the limits (A15)', (box) => {
      const plan = PLANS[kind](box, size);
      let prev = null;
      let maxSpeed = 0;
      let maxTurn = 0;
      let maxAccel = 0;
      let maxTurnAccel = 0;
      for (const i of frames(plan)) {
        const t = Math.min(plan.duration, i * FRAME);
        const s = sampleWalk(plan, t);
        maxSpeed = Math.max(maxSpeed, s.speed);
        maxTurn = Math.max(maxTurn, Math.abs(s.turnRate));
        if (prev && outsideVeils(plan, t) && outsideVeils(plan, prev.t)) {
          const step = Math.hypot(s.x - prev.s.x, s.z - prev.s.z);
          // the origin of the horse moves by at most the speed (plus the rotation of the pivot)
          expect(step, `${kind} box ${box} t ${t.toFixed(2)}`).toBeLessThan(0.07);
          maxAccel = Math.max(maxAccel, Math.abs(s.speed - prev.s.speed) / FRAME);
          maxTurnAccel = Math.max(maxTurnAccel, Math.abs(s.turnRate - prev.s.turnRate) / FRAME);
          expect(angleGap(s.heading, prev.s.heading)).toBeLessThan(0.05);
        }
        prev = { s, t };
      }
      expect(maxSpeed).toBeLessThanOrEqual(plan.speedMax ?? LEAD_SPEED);
      expect(maxTurn).toBeLessThanOrEqual(TURN_MAX + 1e-6);
      expect(maxAccel).toBeLessThanOrEqual(2);
      expect(maxTurnAccel).toBeLessThanOrEqual(8);
    });
  });

  it.each([1, 3, 4, 5, 7, 8])('the wash of box %i takes exactly the tuned time (A3)', (box) => {
    const plan = washPlan(box, size);
    expect(plan.duration).toBeCloseTo(TUNING.stable.aftercareDurationS, 6);
    expect(plan.jet.end - plan.jet.start).toBeGreaterThanOrEqual(MIN_JET_S - 1e-9);
    expect(plan.cuts.length).toBeGreaterThanOrEqual(1);
    expect(plan.cuts.length).toBeLessThanOrEqual(2);
    // the horse stands on the wash place while the jet runs
    const place = STABLE_LAYOUT.washBay.place;
    const mid = sampleWalk(plan, (plan.jet.start + plan.jet.end) / 2);
    expect(mid.x).toBeCloseTo(place.x, 6);
    expect(mid.z).toBeCloseTo(place.z, 6);
    expect(angleGap(mid.heading, place.heading)).toBeLessThan(1e-9);
    expect(mid.speed).toBe(0);
    // the jet starts after the first veil and ends before the second
    const [first, ...rest] = plan.cuts;
    expect(plan.jet.start).toBeGreaterThanOrEqual(first.to - 1e-9);
    expect(plan.jet.end).toBeLessThanOrEqual(rest.at(-1).from + 1e-9);
  });

  it.each([1, 2, 4, 8])('the move-in of box %i ends in the box and cuts only a long way', (box) => {
    const plan = moveInPlan(box, size);
    expect(plan.duration).toBeGreaterThan(4);
    const toStop = boxLayout(box).center.x - (-0.5 - pivotBehind(size));
    expect(plan.cuts.length).toBe(toStop > 6 ? 1 : 0);
  });

  it('closes the door when the tail is behind the front, before the end by the door time (A13)', () => {
    const ext = HORSE_EXTENTS[size];
    for (const kind of Object.keys(PLANS)) {
      for (const box of BOXES) {
        const plan = PLANS[kind](box, size);
        expect(plan.doorCloseAt).toBeLessThanOrEqual(plan.duration);
        expect(plan.doorCloseAt).toBeGreaterThan(plan.duration * 0.5);
        // from the time the door starts to close the rear corners of the horse stay inside
        const closeAt = Math.min(plan.doorCloseAt, plan.duration - TRANSITION_S.door);
        for (let t = closeAt; t <= plan.duration; t += 0.1) {
          const s = sampleWalk(plan, t);
          const c = Math.cos(s.heading);
          const sn = Math.sin(s.heading);
          for (const lx of [ext.min[0], ext.max[0]]) {
            const lz = ext.min[2];
            const z = s.z + (-lx * sn + lz * c);
            expect(z, `${kind} box ${box} t ${t.toFixed(1)}`).toBeLessThan(-0.2);
          }
        }
      }
    }
  });
});

describe('the side of the follow camera', () => {
  it('is the side of the way for the wash, +1 for the move-in and the dry walk (the box side)', () => {
    for (const box of [1, 2, 3, 4, 5, 6, 7, 8]) {
      for (const size of ['horse', 'pony']) {
        const dry = dryWalkPlan(box, size);
        expect(dry.lead).toBe(1);
        expect(washPlan(box, size).lead).toBe(walkLead(box));
        expect(moveInPlan(box, size).lead).toBe(1);
      }
    }
  });
});

describe('sampleWalk', () => {
  it('reports a walk from the halt speed of the sim on and a halt below, and the sign of the turn rate of the sim', () => {
    const plan = dryWalkPlan(1, 'horse');
    const seen = new Set();
    for (let t = 0; t <= plan.duration; t += 0.05) {
      const s = sampleWalk(plan, t);
      seen.add(s.gait);
      expect(s.gait).toBe(s.speed >= TUNING.speeds.haltBelow ? 'walk' : 'halt');
    }
    expect([...seen].sort()).toEqual(['halt', 'walk']);
    // the first quarter turn is to the left (heading grows, the sim turn rate is negative)
    const early = sampleWalk(plan, START_HOLD_S + 0.5);
    expect(early.turnRate).toBeLessThan(0);
  });

  it('clamps the time to the plan', () => {
    const plan = dryWalkPlan(2, 'pony');
    expect(sampleWalk(plan, -5)).toEqual(sampleWalk(plan, 0));
    expect(sampleWalk(plan, plan.duration + 5)).toEqual(sampleWalk(plan, plan.duration));
  });

  it('puts the veil in the middle of the cut and stands after it', () => {
    const plan = washPlan(2, 'horse');
    const cut = plan.cuts[0];
    expect(cut.to - cut.from).toBeCloseTo(VEIL_S, 9);
    expect(cut.at).toBeCloseTo(cut.from + VEIL_S / 2, 9);
    const before = sampleWalk(plan, cut.at - 0.01);
    const after = sampleWalk(plan, cut.at + 0.01);
    expect(before.speed).toBeGreaterThan(0.5);
    expect(after.speed).toBe(0);
    expect(Math.hypot(after.x - before.x, after.z - before.z)).toBeGreaterThan(2);
  });
});

// --- the hooves (A15) ---------------------------------------------------------------------------

describe.each(SIZES)('hooves of the %s on the straights (A15)', (size) => {
  it('do not slide more than 1 mm per frame and the plan keeps the gait pace', () => {
    const profile = PROFILES[size];
    const legZ = [profile.rest.front.hoof[2], profile.rest.front.hoof[2]];
    legZ.push(profile.rest.hind.hoof[2], profile.rest.hind.hoof[2]);
    const legX = [1, -1, 1, -1].map(
      (side, k) => side * (k < 2 ? profile.rest.front.hoof[0] : profile.rest.hind.hoof[0]),
    );
    const originZ = profile.rest.front.hoof[2];
    for (const kind of Object.keys(PLANS)) {
      for (const [box, warm] of [
        [4, 0],
        [1, 0.45],
        [8, 0.9],
      ]) {
        const plan = PLANS[kind](box, size);
        const m = createMotion({ rng: createRng(5), profile });
        // the horse stands (and breathes) for a while first: the stride phase at the start differs
        for (let t = 0; t < warm; t += FRAME) {
          stepMotion(m, FRAME, { gait: 'halt', speed: 0, turnRate: 0, y: 0 });
        }
        const prev = [null, null, null, null];
        let worst = 0;
        let counted = 0;
        for (const i of frames(plan)) {
          const t = Math.min(plan.duration, i * FRAME);
          const s = sampleWalk(plan, t);
          stepMotion(m, FRAME, { gait: s.gait, speed: s.speed, turnRate: s.turnRate, y: 0 });
          m.legs.forEach((leg, k) => {
            const local = { x: legX[k], z: legZ[k] + leg.dz - originZ };
            const w = {
              x: s.x + local.x * Math.cos(s.heading) + local.z * Math.sin(s.heading),
              z: s.z - local.x * Math.sin(s.heading) + local.z * Math.cos(s.heading),
            };
            // a hoof in its stance on the ground (the model lifts it off at the rear limit of its
            // reach in one frame, that frame is a swing and is not counted)
            const planted = leg.inStance && leg.y === 0 && !leg.squaring;
            const straight = Math.abs(s.turnRate) < 0.05 && s.speed > 0 && outsideVeils(plan, t);
            if (prev[k]?.planted && planted && straight) {
              worst = Math.max(worst, Math.hypot(w.x - prev[k].w.x, w.z - prev[k].w.z));
              counted += 1;
            }
            prev[k] = { w, planted };
          });
        }
        expect(counted, kind).toBeGreaterThan(200);
        expect(worst, `${kind} ${size} box ${box} warm ${warm}`).toBeLessThanOrEqual(0.001);
      }
    }
  });
});

// --- the real vertices against the building (A13, X2) ---------------------------------------------

const WANTED =
  /^(partition|rearWall|entrance\.(west|east|lintel)|boxRow|aisleWall|washBay\.(aisleWall|sideWall|endWall|holder|hose|nozzle|ring))/;

function obstacles(box) {
  const l = boxLayout(box);
  const list = [];
  for (const p of stableParts('high')) {
    if (WANTED.test(p.name) && p.max.y > 0.02) list.push({ name: p.name, min: p.min, max: p.max });
  }
  const seen = new Set();
  for (const level of ['low', 'medium', 'high']) {
    for (const p of decorParts(level)) {
      if (seen.has(p.name) || p.max.y <= 0.02) continue;
      seen.add(p.name);
      list.push({ name: `decor ${p.name}`, min: p.min, max: p.max });
    }
  }
  // the fronts of every box: the plates up to the rail, the decoration of the left plate, the open leaf
  for (let b = 1; b <= STABLE_LAYOUT.box.count; b += 1) {
    const f = boxLayout(b);
    f.front.plates.forEach((plate, i) =>
      list.push({
        name: `front ${b} plate ${i}`,
        min: { x: plate.x0, y: 0, z: f.front.z0 },
        max: { x: plate.x1, y: f.front.railY, z: f.front.z1 },
      }),
    );
    const d = f.door;
    list.push({
      name: `door ${b} (open)`,
      min: { x: d.openX - d.width / 2, y: 0, z: d.z0 },
      max: { x: d.openX + d.width / 2, y: d.height, z: d.z1 },
    });
    for (const p of frontDecorParts()) {
      list.push({
        name: `front ${b} ${p.name}`,
        min: { x: p.min.x + f.x0, y: p.min.y, z: p.min.z },
        max: { x: p.max.x + f.x0, y: p.max.y, z: p.max.z },
      });
    }
  }
  void l;
  return list;
}

describe.each(SIZES)('the %s keeps out of the building and the decoration (A13, X2)', (size) => {
  let verts;
  beforeAll(() => {
    verts = objectVertices(makeStableHorse({ size, box: 1 }));
  });

  const REACH = 2.6; // a circle round the origin that holds the whole horse

  function violation(plan, list, t) {
    const s = sampleWalk(plan, t);
    const near = list.filter(
      (o) =>
        o.max.x > s.x - REACH &&
        o.min.x < s.x + REACH &&
        o.max.z > s.z - REACH &&
        o.min.z < s.z + REACH,
    );
    const c = Math.cos(s.heading);
    const sn = Math.sin(s.heading);
    for (let i = 0; i < verts.length; i += 3) {
      const p = {
        x: s.x + verts[i] * c + verts[i + 2] * sn,
        y: verts[i + 1],
        z: s.z - verts[i] * sn + verts[i + 2] * c,
      };
      for (const o of near)
        if (inside(p, o.min, o.max, 0.005)) return `${o.name} at t ${t.toFixed(2)}`;
    }
    return null;
  }

  for (const kind of Object.keys(PLANS)) {
    it.each(BOXES)(`${kind} of box %i`, (box) => {
      const plan = PLANS[kind](box, size);
      const list = obstacles(box);
      const bad = [];
      for (let t = 0; t <= plan.duration + 1e-9; t += 0.1) {
        if (!outsideVeils(plan, t)) continue;
        const v = violation(plan, list, Math.min(t, plan.duration));
        if (v) bad.push(v);
      }
      expect(bad).toEqual([]);
    });
  }
});

describe('the turn in front of the door (STA-028, rule 38)', () => {
  // The spin on the aisle line in front of the door is the one that faces the horse to the door: the
  // segment before the straight run through the door. The leader walks at the LEFT shoulder of the
  // horse; the heading grows towards the left of the horse (fwd = (sin h, cos h), left = (cos h, -sin h)),
  // so a positive spin turns the horse towards her and she walks round the outside of it
  // (lead-figure.test.js, "walks at a walking pace"); a negative spin turns it away from her.
  const doorSpin = (plan) => {
    const run = plan.compiled.segments.filter((s) => s.type === 'run').at(-1);
    return plan.compiled.segments.filter((s) => s.type === 'spin' && s.t0 < run.t0).at(-1);
  };

  it.each(SIZES)('turns the %s to the left (towards the leader) when it moves in', (size) => {
    // allowed for now: the move-in path is unchanged (STA-028 mini-spec, "Weg unverändert"); new
    // plans (STA-029/030) can turn away from the leader
    for (const box of BOXES) {
      expect(doorSpin(moveInPlan(box, size)).rad, `box ${box}`).toBeCloseTo(Math.PI / 2, 9);
    }
  });

  it.each(SIZES)(
    'turns the %s to the right (away from the leader) when the wash brings it back',
    (size) => {
      for (const box of BOXES) {
        expect(doorSpin(washPlan(box, size)).rad, `box ${box}`).toBeCloseTo(-Math.PI / 2, 9);
      }
    },
  );
});

describe('the dry walk on the lead path (STA-029, rules 22 and 38)', () => {
  const ALL_BOXES = [1, 2, 3, 4, 5, 6, 7, 8];
  const spins = (plan) => plan.compiled.segments.filter((x) => x.type === 'spin');

  it.each(SIZES)(
    'takes 15 to 25 seconds for every box of the %s and the tuned time where the way allows',
    (size) => {
      const target = TUNING.stable.dryWalkDurationS;
      expect(target).toBe(20);
      for (const box of ALL_BOXES) {
        const plan = dryWalkPlan(box, size);
        expect(plan.duration, `box ${box}`).toBeGreaterThanOrEqual(15);
        expect(plan.duration, `box ${box}`).toBeLessThanOrEqual(25);
        // a half lap is the least of the round: the way out and in of the far boxes is shorter, so it is solved there
        if (plan.round > Math.PI + 1e-9) {
          expect(Math.abs(plan.duration - target), `box ${box}`).toBeLessThanOrEqual(0.05);
        } else {
          expect(plan.duration, `box ${box}`).toBeGreaterThanOrEqual(target - 0.05);
        }
      }
    },
  );

  it('takes the tuned time for the boxes that have a veil in the aisle, horse and pony', () => {
    for (const size of SIZES) {
      for (const box of ALL_BOXES.filter(dryWalkHasAisleCut)) {
        expect(Math.abs(dryWalkPlan(box, size).duration - 20), `${size} box ${box}`).toBeLessThan(
          0.05,
        );
      }
    }
  });

  it('takes the duration that it is given and keeps it within a whole lap', () => {
    const longer = dryWalkPlan(5, 'horse', { duration: 21.5 });
    expect(Math.abs(longer.duration - 21.5)).toBeLessThan(0.05);
    const long = dryWalkPlan(5, 'horse', { duration: 40 });
    expect(long.round).toBeCloseTo(2 * Math.PI, 9);
    expect(long.duration).toBeLessThan(40);
  });

  it.each(SIZES)('stands at its place while she puts the halter on, then goes (the %s)', (size) => {
    for (const box of [1, 5, 8]) {
      const plan = dryWalkPlan(box, size);
      const place = horsePlace(box, size);
      expect(plan.startHoldS).toBe(START_HOLD_S);
      for (let t = 0; t <= START_HOLD_S; t += 0.1) {
        const s = sampleWalk(plan, t);
        expect([s.x, s.z, s.speed]).toEqual([
          expect.closeTo(place.x, 9),
          expect.closeTo(place.z, 9),
          0,
        ]);
      }
      expect(sampleWalk(plan, START_HOLD_S + 0.3).turnRate).not.toBe(0);
    }
  });

  it('has the veil in the aisle from the third box on and in the yard for the boxes 1 and 2', () => {
    expect(NO_CUT_BELOW_LEAD).toBe(6);
    expect(ALL_BOXES.map(dryWalkHasAisleCut)).toEqual([
      false,
      false,
      true,
      true,
      true,
      true,
      true,
      true,
    ]);
    for (const size of SIZES) {
      for (const box of ALL_BOXES) {
        const plan = dryWalkPlan(box, size);
        expect(plan.cuts).toHaveLength(2);
        const before = sampleWalk(plan, plan.cuts[0].from);
        // the first veil starts in the aisle (a box with a veil there) or out in the yard (the boxes 1 and 2)
        if (dryWalkHasAisleCut(box)) expect(before.x, `box ${box}`).toBeGreaterThan(1);
        else expect(bodyCentre(before, size).x, `box ${box}`).toBeLessThan(-0.5);
        expect(plan.cuts[1].from).toBeGreaterThan(plan.cuts[0].to);
        expect(plan.duration - plan.cuts[1].to).toBeGreaterThan(3);
      }
    }
  });

  it.each(SIZES)(
    'goes round the island to the right, never turns left outdoors and keeps on the round (the %s)',
    (size) => {
      for (const box of ALL_BOXES) {
        const plan = dryWalkPlan(box, size);
        const [first, second] = plan.cuts;
        expect(plan.round).toBeGreaterThanOrEqual(Math.PI - 1e-9);
        expect(plan.round).toBeLessThanOrEqual(2 * Math.PI + 1e-9);
        // after the veil it stands on the lane in front of the south point of the round, heading west
        const landed = sampleWalk(plan, first.to);
        expect(landed.speed).toBe(0);
        expect(angleGap(landed.heading, -Math.PI / 2)).toBeLessThan(1e-9);
        expect(landed.z).toBeCloseTo(RUN_Z, 9);
        let turned = 0;
        let before = sampleWalk(plan, first.to);
        let worst = 0;
        for (let t = first.to; t <= second.from; t += 1 / 60) {
          const s = sampleWalk(plan, t);
          let d = s.heading - before.heading;
          if (d > Math.PI) d -= 2 * Math.PI;
          if (d < -Math.PI) d += 2 * Math.PI;
          expect(d, `box ${box} t ${t.toFixed(2)}`).toBeLessThan(1e-9);
          turned += d;
          before = s;
          const pivot = {
            x: s.x - Math.sin(s.heading) * pivotBehind(size),
            z: s.z - Math.cos(s.heading) * pivotBehind(size),
          };
          const r = Math.hypot(pivot.x - YARD.ring.x, pivot.z - YARD.ring.z);
          if (t > first.to + 2.5) worst = Math.max(worst, Math.abs(r - YARD.ring.radius));
        }
        expect(-turned, `box ${box}`).toBeGreaterThan(plan.round - 0.05);
        // the pivot is on the circle of the round (the steady curvature starts a little before it)
        expect(worst, `box ${box}`).toBeLessThan(0.15);
      }
    },
  );

  it.each(SIZES)(
    'keeps horse and leader on the lane and the round while it is outdoors (the %s)',
    (size) => {
      const onGround = (p) =>
        LEAD_FREE.rects.some((r) => p.x >= r.x0 && p.x <= r.x1 && p.z >= r.z0 && p.z <= r.z1) ||
        LEAD_FREE.rings.some((r) => {
          const d = Math.hypot(p.x - r.x, p.z - r.z);
          return d >= r.r0 && d <= r.r1;
        });
      for (const box of ALL_BOXES) {
        const plan = dryWalkPlan(box, size);
        let outdoors = 0;
        for (let t = 0; t <= plan.duration; t += 0.05) {
          const s = sampleWalk(plan, t);
          const c = bodyCentre(s, size);
          if (c.x > -0.2 || !outsideVeils(plan, t)) continue;
          outdoors += 1;
          for (const p of [c, leaderPlace(s, size)]) {
            expect(
              onGround(p),
              `box ${box} t ${t.toFixed(2)} ${p.x.toFixed(2)} ${p.z.toFixed(2)}`,
            ).toBe(true);
          }
        }
        expect(outdoors).toBeGreaterThan(100);
      }
    },
  );

  it.each(SIZES)(
    'keeps the hull of the %s (0.2 m more) and the leader (0.3 m) out of every solid part of the yard',
    (size) => {
      const solids = outdoorSolids('high').filter(
        (p) => p.max.y > 0.02 && p.min.y < 2.3 && p.kind !== 'backdrop',
      );
      expect(solids.some((p) => p.kind === 'island' && p.radius > 0)).toBe(true);
      const hull = HORSE_EXTENTS[size];
      const margin = 0.2;
      const rim = [];
      for (let i = 0; i <= 8; i += 1) {
        for (let j = 0; j <= 8; j += 1) {
          if (i % 8 && j % 8) continue;
          rim.push([
            hull.min[0] - margin + ((hull.max[0] - hull.min[0] + 2 * margin) * i) / 8,
            hull.min[2] - margin + ((hull.max[2] - hull.min[2] + 2 * margin) * j) / 8,
          ]);
        }
      }
      const hits = (p, r) => {
        const round = p.kind === 'island' || p.kind === 'tree';
        if (round) return Math.hypot(r.x - p.x, r.z - p.z) <= p.radius + (r.r ?? 0);
        const rr = r.r ?? 0;
        return (
          r.x >= p.min.x - rr && r.x <= p.max.x + rr && r.z >= p.min.z - rr && r.z <= p.max.z + rr
        );
      };
      for (const box of ALL_BOXES) {
        const plan = dryWalkPlan(box, size);
        for (let t = 0; t <= plan.duration; t += 0.1) {
          if (!outsideVeils(plan, t)) continue;
          const s = sampleWalk(plan, t);
          const points = rim.map(([lx, lz]) => ({
            x: s.x + lx * Math.cos(s.heading) + lz * Math.sin(s.heading),
            z: s.z - lx * Math.sin(s.heading) + lz * Math.cos(s.heading),
          }));
          points.push({ ...leaderPlace(s, size), r: 0.3 });
          for (const point of points) {
            if (point.x > -0.2) continue; // in the entrance and the aisle: the tests of the stable
            for (const part of solids) {
              expect(hits(part, point), `box ${box} t ${t.toFixed(1)} ${part.name}`).toBe(false);
            }
          }
        }
      }
    },
  );

  it.each(SIZES)(
    'turns away from the leader in front of the door and towards the door out of the box (the %s)',
    (size) => {
      for (const box of ALL_BOXES) {
        const plan = dryWalkPlan(box, size);
        const list = spins(plan);
        // out of the box (the box is too small for the horse to turn the other way: 'where the way allows')
        expect(list[0].rad, `box ${box}`).toBeCloseTo(Math.PI / 2, 9);
        // in front of the door of the box after the second veil: to the right, away from her (the veil comes first)
        const back = plan.cuts.at(-1);
        expect(list).toHaveLength(2);
        expect(list[1].t0, `box ${box}`).toBeGreaterThan(back.to);
        expect(list[1].rad, `box ${box}`).toBeCloseTo(Math.PI / 2, 9);
      }
    },
  );
});
