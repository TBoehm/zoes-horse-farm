// The leader on the whole run (STA-028): the way in through the door, the plan, the way out.
import { describe, expect, it } from 'vitest';
import { BOX_COUNT } from '../../../domain/stable/boxes.js';
import { LEADER_RADIUS, TRACK_MAX_SPEED } from './lead-figure.js';
import { boxLayout } from './layout.js';
import { COME_S, GO_S, leadRun } from './lead-run.js';
import { HORSE_EXTENTS } from './stable-camera.js';
import { moveInPlan, sampleWalk, washPlan } from './walk-path.js';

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
];

describe('leadRun', () => {
  it('takes no time of its own: the run is the plan, the entry (wash) and the exit are part of it', () => {
    for (const size of SIZES) {
      for (const box of BOXES) {
        for (const [plan, entry] of runsOf(box, size)) {
          const run = leadRun(plan, box, { entry });
          expect(run.entryS).toBe(0);
          expect(run.exitS).toBe(0);
          expect(run.comeS).toBe(entry ? COME_S : 0);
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
          for (let s = 0; s <= plan.duration; s += 1 / 60) {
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
          for (let s = 0; s <= plan.duration; s += 1 / 60) {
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

  it('is out of the door, in the aisle in front of it, at the end of the run', () => {
    for (const size of SIZES) {
      for (const box of BOXES) {
        for (const [plan, entry] of runsOf(box, size)) {
          const end = leadRun(plan, box, { entry }).at(plan.duration);
          expect(end.z).toBeGreaterThan(0.6);
          expect(Math.abs(end.x - boxLayout(box).center.x)).toBeLessThan(0.55);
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
});
