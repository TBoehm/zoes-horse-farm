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
import { HORSE_EXTENTS } from './stable-camera.js';
import { TRANSITION_S } from './stable-scene.js';
import { STABLE_LAYOUT, boxLayout, horsePlace, stableParts } from './layout.js';
import {
  ARC_M,
  ARC_SIDE,
  LEAD_ACCEL,
  LEAD_SPEED,
  MIN_JET_S,
  RUN_Z,
  TURN_MAX,
  VEIL_S,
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

  it.each([1, 3, 4, 5, 8])('the dry walk of box %i takes exactly the tuned time (A3)', (box) => {
    const plan = dryWalkPlan(box, size);
    expect(plan.duration).toBeCloseTo(TUNING.stable.aftercareDurationS, 6);
    expect(plan.cuts).toHaveLength(0);
    expect(plan.straight).toBeGreaterThanOrEqual(0.5);
    // the half turn turns the nose over the side of the aisle wall (+Z)
    const turn = plan.compiled.segments.find((s) => s.type === 'spin' && Math.abs(s.rad) > 3);
    const nose = (t) => {
      const s = sampleWalk(plan, t);
      return s.z + Math.cos(s.heading) * 1.0;
    };
    let top = -Infinity;
    for (let t = turn.t0; t <= turn.t0 + turn.duration; t += 0.05) top = Math.max(top, nose(t));
    expect(top).toBeGreaterThan(RUN_Z + 0.7);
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
  it('is the side of the way for the dry walk and the wash, and +1 for the move-in', () => {
    for (const box of [1, 2, 3, 4, 5, 6, 7, 8]) {
      for (const size of ['horse', 'pony']) {
        expect(dryWalkPlan(box, size).lead).toBe(walkLead(box));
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
    const early = sampleWalk(plan, 0.5);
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
