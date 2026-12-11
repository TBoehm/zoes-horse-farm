// The leader on the whole run (STA-028): the way in through the door, the plan, the way out.
import { describe, expect, it } from 'vitest';
import { BOX_COUNT } from '../../../domain/stable/boxes.js';
import { LEADER_RADIUS, TRACK_MAX_SPEED, leaderPlace } from './lead-figure.js';
import { STABLE_LAYOUT, boxLayout } from './layout.js';
import { TEST_RECTS, aisleShot, closeShot, projectToView } from './stable-camera.js';
import { COME_S, GO_S, leadRun } from './lead-run.js';
import { HALTER_FADE_S } from './sequences.js';
import { HORSE_EXTENTS } from './stable-camera.js';
import { dryWalkPlan, moveInPlan, rideLeadPlan, sampleWalk, washPlan } from './walk-path.js';

const SIZES = ['horse', 'pony'];
const BOXES = Array.from({ length: BOX_COUNT }, (_, i) => i + 1);

function insideHull(sample, p, size) {
  const hull = HORSE_EXTENTS[size];
  const dx = p.x - sample.x;
  const dz = p.z - sample.z;
  const x = dx * Math.cos(sample.heading) - dz * Math.sin(sample.heading);
  const z = dx * Math.sin(sample.heading) + dz * Math.cos(sample.heading);
  return (
    x < hull.max[0] + LEADER_RADIUS - 0.02 &&
    x > hull.min[0] - LEADER_RADIUS + 0.02 &&
    z < hull.max[2] + LEADER_RADIUS - 0.02 &&
    z > hull.min[2] - LEADER_RADIUS + 0.02
  );
}

const runsOf = (box, size) => [
  [washPlan(box, size), true],
  [moveInPlan(box, size), false],
  [dryWalkPlan(box, size), true],
];

describe('leadRun', () => {
  it('takes no time of its own: the run is the plan, the entry (wash) and the exit are part of it', () => {
    for (const size of SIZES) {
      for (const box of BOXES) {
        for (const [plan, entry] of runsOf(box, size)) {
          const run = leadRun(plan, box, { entry });
          expect(run.entryS).toBe(0);
          expect(run.exitS).toBe(0);
          expect(run.comeS).toBe(entry ? (plan.startHoldS ?? COME_S) : 0);
          expect(run.goAt).toBeCloseTo(plan.duration - GO_S, 9);
          expect(run.ropeOffAt).toBeGreaterThanOrEqual(run.goAt);
          expect(run.doorOutAt).toBeGreaterThan(run.ropeOffAt);
          expect(run.doorOutAt).toBeLessThanOrEqual(plan.duration);
        }
      }
    }
  });

  it('has her with the horse between the entry and the exit: at its left shoulder, in front of the head at a door', () => {
    const plan = washPlan(3, 'horse');
    const run = leadRun(plan, 3, { entry: true });
    for (let s = COME_S + 0.5; s <= run.ropeOffAt; s += 0.25) {
      const horse = sampleWalk(plan, s);
      const p = run.at(s);
      if (plan.cuts.some((c) => s >= c.from - 0.3 && s <= c.to + 0.3)) continue;
      expect(Math.hypot(p.x - horse.x, p.z - horse.z), `s ${s}`).toBeLessThan(2.6);
    }
  });

  it('walks in through the door of her box, never through the wall of the front', () => {
    for (const size of SIZES) {
      for (const box of BOXES) {
        const cx = boxLayout(box).center.x;
        for (const [plan, entry] of runsOf(box, size)) {
          const run = leadRun(plan, box, { entry });
          for (let s = 0; s <= plan.duration + run.tailS; s += 1 / 60) {
            if (s > run.comeS && s < run.ropeOffAt) continue; // inside the plan: lead-figure.test.js
            const p = run.at(s);
            if (p.z > -0.12 && p.z < 0.16) {
              expect(Math.abs(p.x - cx), `${size} box ${box} s ${s.toFixed(2)}`).toBeLessThan(0.55);
            }
          }
        }
      }
    }
  });

  it('keeps out of the horse and walks at a walking pace (at most 2.5 m/s at 60 fps, outside the veils) the whole run', () => {
    expect(TRACK_MAX_SPEED).toBeLessThanOrEqual(2.5);
    for (const size of SIZES) {
      for (const box of BOXES) {
        for (const [plan, entry] of runsOf(box, size)) {
          const run = leadRun(plan, box, { entry });
          let before = null;
          for (let s = 0; s <= plan.duration + run.tailS; s += 1 / 60) {
            const p = run.at(s);
            const horse = sampleWalk(plan, s);
            const tag = `${size} ${plan.kind} box ${box} s ${s.toFixed(3)}`;
            expect(insideHull(horse, p, size), tag).toBe(false);
            const veiled = plan.cuts.some((c) => s >= c.from - 0.02 && s <= c.to + 0.02);
            if (before && !veiled) {
              expect(Math.hypot(p.x - before.x, p.z - before.z) * 60, tag).toBeLessThanOrEqual(2.5);
            }
            before = p;
          }
        }
      }
    }
  });

  it('is through the door at the end of the run (and then walks out of the picture)', () => {
    for (const size of SIZES) {
      for (const box of BOXES) {
        for (const [plan, entry] of runsOf(box, size)) {
          const end = leadRun(plan, box, { entry }).at(plan.duration);
          expect(end.z).toBeGreaterThan(0.4);
        }
      }
    }
  });

  // She may vanish at the end of the run (the figure is hidden then) only where nobody sees it: outside
  // the picture of the camera that the run ends in, as projectToView puts it (STA-028 mini-spec).
  it('is outside the picture of the camera that the run ends in, for every box, horse and pony', () => {
    const inPicture = (pose, view, at) =>
      [0, 0.5, 1.0, 1.75].some((y) =>
        [
          [0, 0],
          [0.2, 0],
          [-0.2, 0],
          [0, 0.2],
          [0, -0.2],
        ].some(([dx, dz]) => {
          const p = projectToView(pose, { x: at.x + dx, y, z: at.z + dz }, view);
          return (
            p !== null && p.x >= 0 && p.x <= view.viewWidth && p.y >= 0 && p.y <= view.viewHeight
          );
        }),
      );
    for (const size of SIZES) {
      for (const box of BOXES) {
        for (const [plan, entry, pose, views] of [
          [moveInPlan(box, size), false, aisleShot(STABLE_LAYOUT, box), TEST_RECTS],
          [
            washPlan(box, size),
            true,
            closeShot(STABLE_LAYOUT, box, size, TEST_RECTS[1]),
            [TEST_RECTS[1]],
          ],
          [
            washPlan(box, size),
            true,
            closeShot(STABLE_LAYOUT, box, size, TEST_RECTS[4]),
            [TEST_RECTS[4]],
          ],
          [
            dryWalkPlan(box, size),
            true,
            closeShot(STABLE_LAYOUT, box, size, TEST_RECTS[1]),
            [TEST_RECTS[1]],
          ],
          [
            dryWalkPlan(box, size),
            true,
            closeShot(STABLE_LAYOUT, box, size, TEST_RECTS[4]),
            [TEST_RECTS[4]],
          ],
        ]) {
          const run = leadRun(plan, box, { entry });
          const end = run.at(plan.duration + run.tailS);
          for (const rect of views) {
            expect(
              inPicture(pose, rect, end),
              `${size} ${plan.kind} box ${box} view ${rect.viewWidth}x${rect.viewHeight}`,
            ).toBe(false);
          }
        }
      }
    }
  });

  it('comes in at the door at the start of the wash', () => {
    for (const box of BOXES) {
      const start = leadRun(washPlan(box, 'horse'), box, { entry: true }).at(0);
      expect(start.z).toBeGreaterThan(0.1);
      expect(Math.abs(start.x - boxLayout(box).center.x)).toBeLessThan(0.05);
    }
  });

  it('has her at the shoulder of the horse with the halter on before the horse of a dry walk goes (STA-029)', () => {
    for (const size of SIZES) {
      for (const box of BOXES) {
        const plan = dryWalkPlan(box, size);
        const run = leadRun(plan, box, { entry: true });
        expect(run.comeS).toBe(plan.startHoldS);
        // the horse stands until she is by it ...
        expect(sampleWalk(plan, run.comeS - 0.01).speed).toBe(0);
        expect(sampleWalk(plan, run.comeS - 0.01).turnRate).toBe(0);
        // ... and she is at its side then, not in its way
        const horse = sampleWalk(plan, run.comeS);
        const p = run.at(run.comeS);
        const dx = p.x - horse.x;
        const dz = p.z - horse.z;
        const side = dx * Math.cos(horse.heading) - dz * Math.sin(horse.heading);
        expect(side, `${size} box ${box}`).toBeGreaterThan(0.6);
        expect(insideHull(horse, p, size), `${size} box ${box}`).toBe(false);
      }
    }
  });

  it('stands within 0.2 m of her place at the shoulder during the whole fade of the halter of a dry walk (STA-029)', () => {
    for (const size of SIZES) {
      for (const box of BOXES) {
        const plan = dryWalkPlan(box, size);
        const run = leadRun(plan, box, { entry: true });
        const horse = sampleWalk(plan, run.comeS);
        const place = leaderPlace(horse, size);
        // the fade takes HALTER_FADE_S and ends when she steps off, a moment before the horse turns
        expect(run.halterOnAt).toBeLessThan(run.comeS);
        for (let s = run.halterOnAt - HALTER_FADE_S; s <= run.halterOnAt + 1e-9; s += 1 / 60) {
          const p = run.at(s);
          expect(
            Math.hypot(p.x - place.x, p.z - place.z),
            `${size} box ${box} s ${s.toFixed(2)}`,
          ).toBeLessThanOrEqual(0.2);
        }
      }
    }
  });
});

describe('leadRun to the gate (STA-030, stay)', () => {
  const ALL = [1, 2, 3, 4, 5, 6, 7, 8];

  it('keeps the halter on the whole way, does not leave and takes no time of its own', () => {
    for (const size of SIZES) {
      for (const box of ALL) {
        const plan = rideLeadPlan(box, size);
        const run = leadRun(plan, box, { entry: true, stay: true });
        expect(run.haltered).toBe(true);
        expect(run.goAt).toBe(Infinity);
        expect(run.ropeOffAt).toBe(Infinity);
        expect(run.tailS).toBe(0);
        expect(run.entryS + run.exitS).toBe(0);
        expect(run.comeS).toBe(plan.startHoldS);
      }
    }
  });

  it('keeps out of the horse and walks at a walking pace (at most 2.5 m/s at 60 fps, outside the veils)', () => {
    for (const size of SIZES) {
      for (const box of ALL) {
        const plan = rideLeadPlan(box, size);
        const run = leadRun(plan, box, { entry: true, stay: true });
        let before = null;
        const bad = []; // asserted once: a failure per sample would time out
        for (let s = 0; s <= plan.duration; s += 1 / 60) {
          const p = run.at(s);
          const tag = `${size} box ${box} s ${s.toFixed(3)}`;
          if (insideHull(sampleWalk(plan, s), p, size)) bad.push(`in horse ${tag}`);
          const veiled = plan.cuts.some((c) => s >= c.from - 0.02 && s <= c.to + 0.02);
          if (before && !veiled && Math.hypot(p.x - before.x, p.z - before.z) * 60 > 2.5) {
            bad.push(`too fast ${tag}`);
          }
          before = p;
        }
        expect(bad).toEqual([]);
      }
    }
  });

  it('is at the left shoulder when the horse goes and when it stands at the gate (within 0.1 m after the first 2.5 s outdoors)', () => {
    for (const size of SIZES) {
      for (const box of ALL) {
        const plan = rideLeadPlan(box, size);
        const run = leadRun(plan, box, { entry: true, stay: true });
        const horse = sampleWalk(plan, run.comeS);
        const side = (p, h) =>
          (p.x - h.x) * Math.cos(h.heading) - (p.z - h.z) * Math.sin(h.heading);
        expect(side(run.at(run.comeS), horse), `${size} box ${box}`).toBeGreaterThan(0.6);
        const end = sampleWalk(plan, plan.duration);
        const place = leaderPlace(end, size);
        const p = run.at(plan.duration);
        // in the frame of the horse: level with the shoulder (z) and at its side; the pony gets the room
        // that leaderTrack gives her round the hull (hull, her radius and 0.25 m)
        const local = (q) => ({
          x: (q.x - end.x) * Math.cos(end.heading) - (q.z - end.z) * Math.sin(end.heading),
          z: (q.x - end.x) * Math.sin(end.heading) + (q.z - end.z) * Math.cos(end.heading),
        });
        const mine = local(p);
        const want = local(place);
        const room = HORSE_EXTENTS[size].max[0] + LEADER_RADIUS + 0.25;
        expect(Math.abs(mine.z - want.z), `${size} box ${box}`).toBeLessThanOrEqual(0.1);
        expect(mine.x, `${size} box ${box}`).toBeGreaterThan(want.x - 0.1);
        expect(mine.x, `${size} box ${box}`).toBeLessThan(Math.max(want.x, room) + 0.1);
      }
    }
  });
});
