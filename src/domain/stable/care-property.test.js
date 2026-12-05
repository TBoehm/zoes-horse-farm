// Guard test (stable concept R16, A9, A17, A43, A48): random sequences of care actions with fixed
// seeds. No sequence may reopen a satisfied need, make the box dirtier, raise the dirt of a spot,
// lower the extras or exceed their limit. Every failure names seed and step.
import { describe, expect, it } from 'vitest';
import { createRng } from '../sim/rng.js';
import { TUNING } from '../sim/tuning.js';
import {
  applyRideNeeds,
  bedDown,
  EXTRAS,
  feed,
  groomSpot,
  groomStroke,
  isCared,
  muckOut,
  pet,
  REACTIONS,
  setBlanket,
  startAftercare,
  water,
} from './care.js';
import { SPOTS, spotDirt, TOOL_SPOTS, TOOLS } from './grooming.js';
import { createMoveInHorse, NEEDS, openNeeds } from './horse-record.js';

const SEEDS = 200;
const STEPS = 300;
const BOX_RANK = { dirty: 0, mucked: 1, clean: 2 };
const PAIRS = TOOLS.flatMap((tool) => TOOL_SPOTS[tool].map((spot) => [tool, spot]));

const deepFreeze = (value) => {
  if (value && typeof value === 'object' && !Object.isFrozen(value)) {
    Object.freeze(value);
    Object.values(value).forEach(deepFreeze);
  }
  return value;
};

describe('care actions (random sequences)', () => {
  it('never reopen a need, soil the box, raise dirt or break the extras limit', () => {
    const seen = new Set();
    let caredRounds = 0;
    for (let seed = 1; seed <= SEEDS; seed++) {
      const rng = createRng(seed);
      const pick = (list) => list[Math.floor(rng() * list.length)];
      const int = (n) => Math.floor(rng() * n);
      let horse = createMoveInHorse(1 + int(8));
      if (rng() < 0.7) horse = applyRideNeeds(horse);
      horse = {
        ...horse,
        blanket: rng() < 0.5,
        boxState: pick(['dirty', 'mucked', 'clean']),
        extrasGiven: int(4),
      };
      deepFreeze(horse);
      let caredCount = 0;
      const startedOpen = openNeeds(horse).length > 0;

      for (let step = 1; step <= STEPS; step++) {
        const where = `seed ${seed}, step ${step}`;
        const kind = int(12);
        let out;
        if (kind === 0) out = feed(horse, pick(['hay', ...EXTRAS, 'bread']));
        else if (kind === 1) out = water(horse);
        else if (kind === 2 || kind === 3) {
          const act = kind === 2 ? groomStroke : groomSpot;
          out = act(horse, pick(TOOLS), pick(SPOTS));
        } else if (kind === 4) out = pet(horse);
        else if (kind === 5) out = muckOut(horse);
        else if (kind === 6) out = bedDown(horse);
        else if (kind === 7) out = startAftercare(horse, pick(['dryWalk', 'wash']));
        else if (kind === 8) out = setBlanket(horse, rng() < 0.5);
        else if (kind === 9) out = groomStroke(horse, ...pick(PAIRS));
        else out = groomSpot(horse, ...pick(PAIRS)); // twice as likely: taps finish rounds

        deepFreeze(out.horse);
        const before = horse;
        const after = out.horse;
        if (out.reaction !== null) {
          expect(REACTIONS, where).toContain(out.reaction);
          seen.add(out.reaction);
        }

        const openBefore = openNeeds(before);
        const openAfter = openNeeds(after);
        for (const need of NEEDS) {
          if (!openBefore.includes(need))
            expect(openAfter, `${where} reopened ${need}`).not.toContain(need);
        }
        {
          const met = openBefore.filter((need) => !openAfter.includes(need));
          expect(met, `${where} satisfied`).toEqual(out.satisfied === null ? [] : [out.satisfied]);
        }
        expect(BOX_RANK[after.boxState], `${where} box`).toBeGreaterThanOrEqual(
          BOX_RANK[before.boxState],
        );
        const dirtier = SPOTS.find(
          (spot) => spotDirt(after.needs.grooming, spot) > spotDirt(before.needs.grooming, spot),
        );
        expect(dirtier, `${where} dirt rose`).toBeUndefined();
        expect(after.extrasGiven, `${where} extras fell`).toBeGreaterThanOrEqual(
          before.extrasGiven,
        );
        expect(after.extrasGiven, `${where} extras limit`).toBeLessThanOrEqual(
          TUNING.stable.extrasLimit,
        );
        if (isCared(out)) caredCount++;
        horse = after;
      }
      expect(caredCount, `seed ${seed} cared`).toBeLessThanOrEqual(1);
      if (startedOpen && openNeeds(horse).length === 0) {
        expect(caredCount, `seed ${seed} cared exactly once`).toBe(1);
      }
      if (caredCount > 0) caredRounds++;
    }
    expect([...seen].sort()).toEqual([...REACTIONS].sort());
    expect(caredRounds).toBeGreaterThan(0);
  }, 30_000);
});
