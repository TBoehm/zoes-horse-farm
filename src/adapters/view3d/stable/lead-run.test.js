// The leader on the whole run (STA-028): the way in through the door, the plan, the way out.
import { describe, expect, it } from 'vitest';
import { BOX_COUNT } from '../../../domain/stable/boxes.js';
import { LEADER_RADIUS, doorPoint, leaderTrack } from './lead-figure.js';
import { STABLE_LAYOUT, boxLayout } from './layout.js';
import { COME_GO_SPEED, leadRun } from './lead-run.js';
import { HORSE_EXTENTS } from './stable-camera.js';
import { moveInPlan, sampleWalk, washPlan } from './walk-path.js';

const SIZES = ['horse', 'pony'];
const BOXES = Array.from({ length: BOX_COUNT }, (_, i) => i + 1);
const DT = 0.05;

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

describe('leadRun', () => {
  it('has an entry for the wash (she comes to the horse) and none for the move-in (she comes with it)', () => {
    for (const box of BOXES) {
      const wash = leadRun(washPlan(box, 'horse'), box, { entry: true });
      expect(wash.entryS).toBeGreaterThanOrEqual(1.2);
      expect(wash.entryS).toBeLessThanOrEqual(4);
      const move = leadRun(moveInPlan(box, 'horse'), box, { entry: false });
      expect(move.entryS).toBe(0);
      for (const run of [wash, move]) {
        expect(run.exitS).toBeGreaterThanOrEqual(1.2);
        expect(run.exitS).toBeLessThanOrEqual(4);
        expect(run.doorOutS).toBeGreaterThan(0);
        expect(run.doorOutS).toBeLessThan(run.exitS);
      }
    }
  });

  it('puts her in the plan where leaderTrack puts her, and joins the ways in and out to it', () => {
    const plan = washPlan(3, 'horse');
    const run = leadRun(plan, 3, { entry: true });
    const track = leaderTrack((t) => sampleWalk(plan, t), plan.duration, 'horse', doorPoint(3));
    for (const t of [0, 2.5, 7, plan.duration]) expect(run.at(t)).toEqual(track.at(t));
    // the way in ends where the plan starts, the way out starts where it ends
    const near = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
    expect(near(run.at(-1e-6), track.at(0))).toBeLessThan(0.01);
    expect(near(run.at(plan.duration + 1e-6), track.at(plan.duration))).toBeLessThan(0.01);
  });

  it('walks in through the door of her box, never through the wall of the front', () => {
    for (const size of SIZES) {
      for (const box of BOXES) {
        const cx = boxLayout(box).center.x;
        for (const [plan, entry] of [
          [washPlan(box, size), true],
          [moveInPlan(box, size), false],
        ]) {
          const run = leadRun(plan, box, { entry });
          for (let s = -run.entryS; s <= plan.duration + run.exitS; s += DT) {
            const p = run.at(s);
            if (s > 0 && s < plan.duration) continue; // inside the plan: lead-figure.test.js
            if (p.z > -0.12 && p.z < 0.16) {
              expect(Math.abs(p.x - cx), `${size} box ${box} s ${s.toFixed(2)}`).toBeLessThan(0.55);
            }
          }
        }
      }
    }
  });

  it('keeps out of the horse while she comes and goes, and walks at a steady pace', () => {
    for (const size of SIZES) {
      for (const box of BOXES) {
        const plan = washPlan(box, size);
        const run = leadRun(plan, box, { entry: true });
        let before = null;
        for (let s = -run.entryS; s <= plan.duration + run.exitS; s += DT) {
          const p = run.at(s);
          const horse = sampleWalk(plan, Math.min(Math.max(s, 0), plan.duration));
          if (s <= 0.3 || s >= plan.duration) {
            expect(insideHull(horse, p, size), `${size} box ${box} s ${s.toFixed(2)}`).toBe(false);
          }
          if (before && (s < 0 || s > plan.duration + 0.1)) {
            const step = Math.hypot(p.x - before.x, p.z - before.z);
            expect(step, `${size} box ${box} s ${s.toFixed(2)}`).toBeLessThan(
              COME_GO_SPEED * DT * 1.5 + 1e-9,
            );
          }
          before = p;
        }
      }
    }
  });

  it('starts and ends in the aisle, out of the box and away from the door', () => {
    for (const box of BOXES) {
      const plan = washPlan(box, 'horse');
      const run = leadRun(plan, box, { entry: true });
      const a = run.at(-run.entryS);
      const b = run.at(plan.duration + run.exitS);
      for (const p of [a, b]) {
        expect(p.z).toBeGreaterThan(STABLE_LAYOUT.aisle.z0 + 1);
        expect(Math.abs(p.x - boxLayout(box).center.x)).toBeGreaterThan(0.9);
      }
    }
  });

  it('looks the way of the horse when she has arrived', () => {
    const plan = washPlan(2, 'horse');
    const run = leadRun(plan, 2, { entry: true });
    expect(run.at(-1e-6).heading).toBeCloseTo(run.at(0).heading, 2);
  });
});
