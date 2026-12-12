// The camera outside (STA-028): the shot beside the led pair, its follow, the way through the
// entrance, and the test way of the yard (lane, one lap clockwise, gate path) that the pair walks.
import { describe, expect, it } from 'vitest';
import { hitBoxes, hitTriangles, lookDirection } from '../../../../tests/support/ray-cast.js';
import { decorParts } from './decor-plan.js';
import { LEADER_SIDE_M, LEADER_SIDE_PONY_M, leaderPlace } from './lead-figure.js';
import { LEAD_FREE, STABLE_LAYOUT, YARD, YARD_CAMERA, stableParts } from './layout.js';
import { outdoorGeometry, outdoorSolids } from './outdoor-plan.js';
import {
  CORRIDOR,
  ENTRANCE,
  HORSE_EXTENTS,
  OUTDOOR,
  clampToYard,
  createOutdoorFollow,
  entranceBlend,
  followShot,
  outdoorShot,
  pairCentre,
  projectToView,
} from './stable-camera.js';
import {
  bodyCentre,
  dryWalkPlan,
  feedWalkPlan,
  outdoorTestPlan,
  rideLeadPlan,
  sampleWalk,
} from './walk-path.js';

const SIZES = ['horse', 'pony'];
const WHOLE = (w, h) => ({ x: 0, y: 0, width: w, height: h, viewWidth: w, viewHeight: h });
const VIEWS = [WHOLE(1024, 768), WHOLE(568, 320)];
const DT = 1 / 60;
const sizeScale = (size) => (size === 'pony' ? STABLE_LAYOUT.ponyScale : 1);

const pairOf = (sample, size) => pairCentre(bodyCentre(sample, size), sample.heading, size);

/** Hull points of horse and leader at a sample: the corners of the horse box and the leader's head and feet. */
function hullPoints(sample, size) {
  const { min, max } = HORSE_EXTENTS[size];
  const c = Math.cos(sample.heading);
  const s = Math.sin(sample.heading);
  const out = [];
  for (const lx of [min[0], max[0]]) {
    for (const ly of [min[1], max[1]]) {
      for (const lz of [min[2], max[2]]) {
        // rotation about Y by the heading: x' = x cos + z sin, z' = -x sin + z cos
        out.push({ x: sample.x + lx * c + lz * s, y: ly, z: sample.z - lx * s + lz * c });
      }
    }
  }
  const leader = leaderPlace(sample, size);
  const height = 1.75 * sizeScale(size);
  for (const y of [0, height]) out.push({ x: leader.x, y, z: leader.z });
  return out;
}

describe('pairCentre', () => {
  it('is half the leader side to the left of the body centre, as lead-figure.js has her', () => {
    expect(LEADER_SIDE_M / 2).toBeCloseTo(0.375, 6);
    expect(LEADER_SIDE_PONY_M / 2).toBeCloseTo(0.35, 6);
    for (const heading of [0, 1, -2, Math.PI / 2]) {
      const horse = pairCentre({ x: 3, z: 4 }, heading, 'horse');
      expect(Math.hypot(horse.x - 3, horse.z - 4)).toBeCloseTo(LEADER_SIDE_M / 2, 6);
      const pony = pairCentre({ x: 3, z: 4 }, heading, 'pony');
      expect(Math.hypot(pony.x - 3, pony.z - 4)).toBeCloseTo(LEADER_SIDE_PONY_M / 2, 6);
      expect(horse.heading).toBe(heading);
    }
  });
});

describe('outdoorShot', () => {
  const free = (p) =>
    p.x >= YARD_CAMERA.x[0] &&
    p.x <= YARD_CAMERA.x[1] &&
    p.z >= YARD_CAMERA.z[0] &&
    p.z <= YARD_CAMERA.z[1] &&
    YARD_CAMERA.keepOut.every((d) => Math.hypot(p.x - d.x, p.z - d.z) >= d.r);

  for (const size of SIZES) {
    it(`stands ${size === 'pony' ? 4.0 : 4.5} m from the pair on its leader side, 35 degrees ahead of the cross axis`, () => {
      const distance = size === 'pony' ? OUTDOOR.ponyDistance : OUTDOOR.distance;
      let checked = 0;
      for (const pair0 of [
        { x: -8, z: 5 },
        { x: -5, z: 4 },
        { x: -12, z: 3 },
        { x: -9, z: -5 },
        { x: -4, z: 0 },
      ]) {
        for (let heading = -3; heading <= 3.2; heading += 0.4) {
          const pair = { ...pair0, heading };
          const dx =
            Math.cos(heading) * Math.cos(OUTDOOR.ahead) +
            Math.sin(heading) * Math.sin(OUTDOOR.ahead);
          const dz =
            -Math.sin(heading) * Math.cos(OUTDOOR.ahead) +
            Math.cos(heading) * Math.sin(OUTDOOR.ahead);
          // only where the camera is not pushed by a limit of the yard
          if (!free({ x: pair.x + dx * distance, z: pair.z + dz * distance })) continue;
          const shot = outdoorShot(STABLE_LAYOUT, pair, size);
          const ex = shot.position.x - pair.x;
          const ez = shot.position.z - pair.z;
          const left = ex * Math.cos(heading) - ez * Math.sin(heading);
          const ahead = ex * Math.sin(heading) + ez * Math.cos(heading);
          expect(Math.hypot(ex, ez)).toBeCloseTo(distance, 6);
          expect(left).toBeGreaterThan(0);
          expect(Math.atan2(ahead, left)).toBeCloseTo((35 * Math.PI) / 180, 6);
          expect(shot.position.y).toBe(1.7);
          expect(shot.target).toEqual({ x: pair.x, y: 1.1, z: pair.z });
          checked += 1;
        }
      }
      expect(checked).toBeGreaterThan(20);
    });
  }

  it('stays in the box of the yard camera and out of its discs wherever the pair walks', () => {
    let poses = 0;
    for (const size of SIZES) {
      for (let x = -15; x <= -0.5; x += 0.5) {
        for (let z = -7.5; z <= 8.5; z += 0.5) {
          for (let heading = -3; heading <= 3.2; heading += 0.8) {
            const { position } = outdoorShot(STABLE_LAYOUT, { x, z, heading }, size);
            poses += 1;
            expect(position.x).toBeGreaterThanOrEqual(YARD_CAMERA.x[0] - 1e-9);
            expect(position.x).toBeLessThanOrEqual(YARD_CAMERA.x[1] + 1e-9);
            expect(position.y).toBeGreaterThanOrEqual(YARD_CAMERA.y[0]);
            expect(position.y).toBeLessThanOrEqual(YARD_CAMERA.y[1]);
            expect(position.z).toBeGreaterThanOrEqual(YARD_CAMERA.z[0] - 1e-9);
            expect(position.z).toBeLessThanOrEqual(YARD_CAMERA.z[1] + 1e-9);
            for (const disc of YARD_CAMERA.keepOut) {
              expect(Math.hypot(position.x - disc.x, position.z - disc.z)).toBeGreaterThanOrEqual(
                disc.r - 1e-6,
              );
            }
          }
        }
      }
    }
    expect(poses).toBeGreaterThan(5000);
  });

  it('clampToYard leaves a point that is free where it is', () => {
    const p = { x: -12, y: 1.7, z: 5 };
    expect(clampToYard(p)).toEqual(p);
  });
});

describe('createOutdoorFollow', () => {
  const pose = (x) => ({ position: { x, y: 1.7, z: 0 }, target: { x, y: 1.1, z: 2 } });

  it('starts on the pose it is given', () => {
    const follow = createOutdoorFollow();
    expect(follow.step(pose(0), DT)).toEqual(pose(0));
  });

  it('settles to 2 percent of a step in 0.6 s without overshoot', () => {
    const follow = createOutdoorFollow();
    follow.reset(pose(0));
    let x = 0;
    let t = 0;
    let last = -1;
    while (t < 0.6 - 1e-9) {
      x = follow.step(pose(1), DT).position.x;
      t += DT;
      expect(x).toBeGreaterThanOrEqual(last);
      expect(x).toBeLessThanOrEqual(1 + 1e-9);
      last = x;
    }
    expect(x).toBeGreaterThan(0.98 - 0.005);
    for (let i = 0; i < 300; i += 1) x = follow.step(pose(1), DT).position.x;
    expect(x).toBeCloseTo(1, 6);
  });

  it('does not depend on the frame rate', () => {
    const run = (dt) => {
      const follow = createOutdoorFollow();
      follow.reset(pose(0));
      let out = null;
      for (let t = 0; t < 0.5 - 1e-9; t += dt) out = follow.step(pose(1), dt);
      return out.position.x;
    };
    expect(run(1 / 30)).toBeCloseTo(run(1 / 120), 6);
  });
});

describe('entranceBlend', () => {
  const inside = followShot(STABLE_LAYOUT, { x: 3, z: 2 }, 'horse', -1);
  const outside = outdoorShot(STABLE_LAYOUT, { x: -5, z: 2, heading: -Math.PI / 2 }, 'horse');

  it('starts on the inside pose and ends on the outside pose', () => {
    expect(entranceBlend(inside, outside, 0)).toEqual(inside);
    const end = entranceBlend(inside, outside, 1);
    expect(end.position).toEqual(outside.position);
    expect(end.target).toEqual(outside.target);
  });

  it('passes the wall in the opening, never in the wall, and keeps going', () => {
    let last = Infinity;
    let crossed = false;
    for (let i = 0; i <= 200; i += 1) {
      const { position } = entranceBlend(inside, outside, i / 200);
      // the wall (x from -0.1 to 0): only the opening z 0.5 .. 3.5, y up to 3.0 is free
      if (position.x > -0.12 && position.x < 0.02) {
        crossed = true;
        expect(position.z).toBeGreaterThan(0.6);
        expect(position.z).toBeLessThan(3.4);
        expect(position.y).toBeLessThan(2.9);
      }
      expect(position.x).toBeLessThanOrEqual(last + 1e-9); // always on towards the outside
      last = position.x;
    }
    expect(crossed).toBe(true);
    expect(ENTRANCE.z).toBe(STABLE_LAYOUT.aisle.entrance.z);
  });

  it('crosses the wall in the opening from any inside pose of the corridor and any outside pose of the yard', () => {
    for (const x of [CORRIDOR.x[0], 3, 12]) {
      for (const z of [CORRIDOR.z[0], 2, CORRIDOR.z[1]]) {
        for (const y of [CORRIDOR.y[0], 1.7, CORRIDOR.y[1]]) {
          for (const ox of [YARD_CAMERA.x[0], -8, YARD_CAMERA.x[1]]) {
            for (const oz of [YARD_CAMERA.z[0], 2, YARD_CAMERA.z[1]]) {
              const a = { position: { x, y, z }, target: { x: 5, y: 1, z: 0 } };
              const b = { position: { x: ox, y: 1.7, z: oz }, target: { x: ox, y: 1.1, z: oz } };
              for (let i = 0; i <= 100; i += 1) {
                const p = entranceBlend(a, b, i / 100).position;
                if (p.x > -0.12 && p.x < 0.02) {
                  expect(p.z).toBeGreaterThan(0.55);
                  expect(p.z).toBeLessThan(3.45);
                }
              }
            }
          }
        }
      }
    }
  });
});

describe('the test way of the yard', () => {
  for (const size of SIZES) {
    describe(size, () => {
      const plan = outdoorTestPlan(size);

      it('leaves by the entrance, goes round the island to the right and ends at rest at the gate', () => {
        const first = sampleWalk(plan, 0);
        const last = sampleWalk(plan, plan.duration);
        expect(first.x).toBeGreaterThan(0);
        expect(last.speed).toBeLessThan(0.01);
        expect(Math.abs(last.x - YARD.gate.x)).toBeLessThan(0.2);
        expect(last.z).toBeLessThan(YARD.ring.z - 5);
        // clockwise seen from above: the heading decreases the whole round, never a left turn
        let heading = sampleWalk(plan, 0).heading;
        let turned = 0;
        for (let t = 0; t <= plan.duration; t += 0.05) {
          const h = sampleWalk(plan, t).heading;
          let d = h - heading;
          if (d > Math.PI) d -= 2 * Math.PI;
          if (d < -Math.PI) d += 2 * Math.PI;
          expect(d).toBeLessThan(1e-6);
          turned += d;
          heading = h;
        }
        // a lap and a quarter
        expect(turned).toBeCloseTo(-(2 * Math.PI + Math.PI / 2), 1);
      });

      it('keeps horse and leader in the free ground of the led pairs', () => {
        let checked = 0;
        for (let t = 0; t <= plan.duration; t += 0.1) {
          const sample = sampleWalk(plan, t);
          // the lane is the part before the round and the gate path the part after it
          const c = bodyCentre(sample, size);
          const leader = leaderPlace(sample, size);
          if (c.x > -0.2) continue; // still in the aisle: the tests of the plans cover it
          for (const p of [c, leader]) {
            const inRect = LEAD_FREE.rects.some(
              (r) => p.x >= r.x0 && p.x <= r.x1 && p.z >= r.z0 && p.z <= r.z1,
            );
            const radius = Math.hypot(p.x - YARD.ring.x, p.z - YARD.ring.z);
            const inRing = LEAD_FREE.rings.some((r) => radius >= r.r0 && radius <= r.r1);
            expect(inRect || inRing, `${t.toFixed(1)} s ${p.x.toFixed(2)} ${p.z.toFixed(2)}`).toBe(
              true,
            );
          }
          checked += 1;
        }
        expect(checked).toBeGreaterThan(100);
      });

      it('keeps the pair in every view while the camera follows it, in the box of the yard', () => {
        const follow = createOutdoorFollow();
        let frames = 0;
        let jump = 0;
        let before = null;
        for (let t = 0; t <= plan.duration; t += DT) {
          const sample = sampleWalk(plan, t);
          const goal = outdoorShot(STABLE_LAYOUT, pairOf(sample, size), size);
          const pose = follow.step(goal, DT);
          if (before) {
            jump = Math.max(
              jump,
              Math.hypot(
                pose.position.x - before.x,
                pose.position.y - before.y,
                pose.position.z - before.z,
              ),
            );
          }
          before = pose.position;
          frames += 1;
          // the follow lags behind the goal, so the goal is in the box and the pose is too
          expect(pose.position.x).toBeGreaterThanOrEqual(YARD_CAMERA.x[0] - 1e-6);
          expect(pose.position.x).toBeLessThanOrEqual(YARD_CAMERA.x[1] + 1e-6);
          if (frames % 6 !== 0) continue;
          for (const view of VIEWS) {
            for (const p of hullPoints(sample, size)) {
              const px = projectToView(pose, p, view);
              expect(px, `behind the camera at ${t.toFixed(2)} s`).not.toBeNull();
              expect(px.x).toBeGreaterThanOrEqual(0);
              expect(px.x).toBeLessThanOrEqual(view.viewWidth);
              expect(px.y).toBeGreaterThanOrEqual(0);
              expect(px.y).toBeLessThanOrEqual(view.viewHeight);
            }
          }
        }
        expect(frames).toBeGreaterThan(1000);
        expect(jump).toBeLessThanOrEqual(0.25);
      });

      it('never looks at a window of the aisle wall from outside', () => {
        const level = 'low';
        const mesh = outdoorGeometry(level);
        const boxes = [...stableParts(level), ...decorParts(level)];
        const windows = boxes.filter((b) => /^window\.\d+$/.test(b.name ?? ''));
        expect(windows.length).toBeGreaterThan(0);
        const others = boxes.filter((b) => !/^window\.\d+$/.test(b.name ?? ''));
        let rays = 0;
        const follow = createOutdoorFollow();
        for (let t = 0; t <= plan.duration; t += 0.25) {
          const sample = sampleWalk(plan, t);
          const goal = outdoorShot(STABLE_LAYOUT, pairOf(sample, size), size);
          const pose = follow.step(goal, 0.25);
          const dx = pose.target.x - pose.position.x;
          const dz = pose.target.z - pose.position.z;
          const yaw0 = Math.atan2(dx, -dz);
          for (let dy = -0.45; dy <= 0.45; dy += 0.15) {
            for (let dp = -0.3; dp <= 0.3; dp += 0.15) {
              const dir = lookDirection(yaw0 + dy, dp - 0.1);
              const o = [pose.position.x, pose.position.y, pose.position.z];
              const wall = Math.min(hitTriangles(mesh, o, dir), hitBoxes(others, o, dir));
              const window = hitBoxes(windows, o, dir);
              rays += 1;
              expect(window < wall, `${t} s yaw ${dy} pitch ${dp}`).toBe(false);
            }
          }
        }
        expect(rays).toBeGreaterThan(100);
      });
    });
  }
});

describe('the dry walk outdoors (STA-029)', () => {
  for (const size of SIZES) {
    for (const box of [1, 2, 3, 8]) {
      it(`keeps the pair of the ${size} of box ${box} in every view and the camera in the yard box, and jumps only under a veil`, () => {
        const plan = dryWalkPlan(box, size);
        let follow = null;
        let outdoorsSince = null;
        let before = null;
        let seen = 0;
        let jump = 0;
        for (let t = 0; t <= plan.duration; t += DT) {
          const sample = sampleWalk(plan, t);
          const centre = bodyCentre(sample, size);
          const under = plan.cuts.some((c) => t >= c.from && t <= c.to);
          if (centre.x >= -0.5 || under) {
            // the camera of the aisle films, or the veil is closed: the follow starts anew
            outdoorsSince = null;
            before = null;
            continue;
          }
          const goal = outdoorShot(STABLE_LAYOUT, pairOf(sample, size), size);
          if (outdoorsSince === null) {
            outdoorsSince = t;
            follow = createOutdoorFollow();
          }
          const pose = follow.step(goal, DT);
          if (before) {
            jump = Math.max(
              jump,
              Math.hypot(
                pose.position.x - before.x,
                pose.position.y - before.y,
                pose.position.z - before.z,
              ),
            );
          }
          before = pose.position;
          expect(pose.position.x).toBeGreaterThanOrEqual(YARD_CAMERA.x[0] - 1e-6);
          expect(pose.position.x).toBeLessThanOrEqual(YARD_CAMERA.x[1] + 1e-6);
          seen += 1;
          if (seen % 6 !== 0) continue;
          for (const view of VIEWS) {
            for (const p of hullPoints(sample, size)) {
              const px = projectToView(pose, p, view);
              expect(px, `behind the camera at ${t.toFixed(2)} s`).not.toBeNull();
              expect(px.x).toBeGreaterThanOrEqual(0);
              expect(px.x).toBeLessThanOrEqual(view.viewWidth);
              expect(px.y).toBeGreaterThanOrEqual(0);
              expect(px.y).toBeLessThanOrEqual(view.viewHeight);
            }
          }
        }
        expect(seen).toBeGreaterThan(200);
        expect(jump).toBeLessThanOrEqual(0.25);
      });
    }
  }
});

describe('the way to the feeding place outdoors (STA-032b)', () => {
  for (const size of SIZES) {
    for (const box of [1, 2, 8]) {
      it(`keeps the pair of the ${size} of box ${box} in every view, the camera in the yard box, and jumps only under a veil`, () => {
        const plan = feedWalkPlan(box, size);
        let follow = null;
        let before = null;
        let seen = 0;
        let jump = 0;
        let atStand = 0;
        for (let t = 0; t <= plan.duration; t += DT) {
          const sample = sampleWalk(plan, t);
          const centre = bodyCentre(sample, size);
          const under = plan.cuts.some((c) => t >= c.from && t <= c.to);
          if (centre.x >= -0.5 || under) {
            before = null;
            follow = null;
            continue;
          }
          const goal = outdoorShot(STABLE_LAYOUT, pairOf(sample, size), size);
          follow ??= createOutdoorFollow();
          const pose = follow.step(goal, DT);
          if (before) {
            jump = Math.max(
              jump,
              Math.hypot(
                pose.position.x - before.x,
                pose.position.y - before.y,
                pose.position.z - before.z,
              ),
            );
          }
          before = pose.position;
          expect(pose.position.x).toBeGreaterThanOrEqual(YARD_CAMERA.x[0] - 1e-6);
          expect(pose.position.x).toBeLessThanOrEqual(YARD_CAMERA.x[1] + 1e-6);
          seen += 1;
          if (seen % 6 !== 0) continue;
          for (const view of VIEWS) {
            for (const p of hullPoints(sample, size)) {
              const px = projectToView(pose, p, view);
              expect(px, `behind the camera at ${t.toFixed(2)} s`).not.toBeNull();
              expect(px.x).toBeGreaterThanOrEqual(0);
              expect(px.x).toBeLessThanOrEqual(view.viewWidth);
              expect(px.y).toBeGreaterThanOrEqual(0);
              expect(px.y).toBeLessThanOrEqual(view.viewHeight);
            }
          }
          if (t >= plan.stand.t0 && t <= plan.stand.t1) atStand += 1;
        }
        expect(seen).toBeGreaterThan(200);
        expect(atStand).toBeGreaterThan(30);
        expect(jump).toBeLessThanOrEqual(0.25);
      });
    }

    it(`sees the horse and the leader of the ${size} at the trough past the roof and the trough (nothing in the way)`, () => {
      const plan = feedWalkPlan(3, size);
      const sample = sampleWalk(plan, plan.stand.t0 + 1);
      const pose = outdoorShot(STABLE_LAYOUT, pairOf(sample, size), size);
      const solids = outdoorSolids('low').filter((p) => /^feed\./.test(p.name));
      expect(solids.length).toBeGreaterThan(5);
      const o = [pose.position.x, pose.position.y, pose.position.z];
      const k = sizeScale(size);
      // the head, the croup and the leader's head are in the open from the camera
      const here = bodyCentre(sample, size);
      const leader = leaderPlace(sample, size);
      const points = [
        [here.x, 1.2 * k, here.z],
        [sample.x, 1.0 * k, sample.z + 0.5],
        [leader.x, 1.6 * k, leader.z],
      ];
      for (const q of points) {
        const d = [q[0] - o[0], q[1] - o[1], q[2] - o[2]];
        const len = Math.hypot(...d);
        const dir = d.map((v) => v / len);
        expect(hitBoxes(solids, o, dir), JSON.stringify(q)).toBeGreaterThan(len);
      }
    });
  }
});

describe('the lead to the gate outdoors (STA-030)', () => {
  for (const size of SIZES) {
    for (const box of [1, 2, 3, 8]) {
      it(`keeps the pair of the ${size} of box ${box} in every view and the camera in the yard box, and jumps only under a veil`, () => {
        const plan = rideLeadPlan(box, size);
        let follow = null;
        let outdoorsSince = null;
        let before = null;
        let seen = 0;
        let jump = 0;
        for (let t = 0; t <= plan.duration; t += DT) {
          const sample = sampleWalk(plan, t);
          const centre = bodyCentre(sample, size);
          const under = plan.cuts.some((c) => t >= c.from && t <= c.to);
          if (centre.x >= -0.5 || under) {
            // the camera of the aisle films, or the veil is closed: the follow starts anew
            outdoorsSince = null;
            before = null;
            continue;
          }
          const goal = outdoorShot(STABLE_LAYOUT, pairOf(sample, size), size);
          if (outdoorsSince === null) {
            outdoorsSince = t;
            follow = createOutdoorFollow();
          }
          const pose = follow.step(goal, DT);
          if (before) {
            jump = Math.max(
              jump,
              Math.hypot(
                pose.position.x - before.x,
                pose.position.y - before.y,
                pose.position.z - before.z,
              ),
            );
          }
          before = pose.position;
          expect(pose.position.x).toBeGreaterThanOrEqual(YARD_CAMERA.x[0] - 1e-6);
          expect(pose.position.x).toBeLessThanOrEqual(YARD_CAMERA.x[1] + 1e-6);
          seen += 1;
          if (seen % 6 !== 0) continue;
          for (const view of VIEWS) {
            for (const p of hullPoints(sample, size)) {
              const px = projectToView(pose, p, view);
              expect(px, `behind the camera at ${t.toFixed(2)} s`).not.toBeNull();
              expect(px.x).toBeGreaterThanOrEqual(0);
              expect(px.x).toBeLessThanOrEqual(view.viewWidth);
              expect(px.y).toBeGreaterThanOrEqual(0);
              expect(px.y).toBeLessThanOrEqual(view.viewHeight);
            }
          }
        }
        expect(seen).toBeGreaterThan(200);
        expect(jump).toBeLessThanOrEqual(0.25);
      });
    }
  }
});
