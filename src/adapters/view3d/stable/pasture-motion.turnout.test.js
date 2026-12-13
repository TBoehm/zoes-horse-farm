// Eight horses come out of the stable one after the other (STA-033c, rule 45, QA round 1 M2): the roll in the first
// minute out and the second horse that follows a roll hold their chances in the herd, not only in the decision of
// herd.js. The sand has room for two horses (TUNING.stable.herd.rollSpotsMax); the rolls that are due and the
// horses that follow come before a roll that the herd chose.
import { beforeAll, describe, expect, it } from 'vitest';
import { TUNING } from '../../../domain/sim/tuning.js';
import { createRng } from '../textures.js';
import { boxLayout, PASTURE } from './layout.js';
import { createHerd } from './pasture-motion.js';

const H = TUNING.stable.herd;
const DT = 0.1;
const SEEDS = 200;
const SIZES = ['horse', 'pony', 'horse', 'horse', 'pony', 'horse', 'pony', 'horse'];

/** Eight horses out of their paddock doors, `gapS` apart; the rolls that got as far as lying down: { box, atS, follow, cameS }. */
function turnOut(seed, gapS, seconds) {
  const herd = createHerd({ count: 0, rng: createRng(seed) });
  const horses = [];
  const rolls = [];
  const wasLying = new Map();
  let lying = 0;
  for (let i = 0; i < seconds / DT; i += 1) {
    const nowS = i * DT;
    const next = horses.length;
    if (next < 8 && nowS >= next * gapS) {
      const door = { x: boxLayout(next + 1).center.x, z: -6, heading: Math.PI };
      const horse = herd.addAt(door, SIZES[next], { x: door.x, z: -9.5 });
      horses.push({ horse, cameS: nowS });
    }
    herd.step(DT);
    for (const [box, { horse, cameS }] of horses.entries()) {
      const isLying = Boolean(horse.lying);
      // a roll counts when the horse lies down (a way that is given up on the way is tried again later)
      if (isLying && !wasLying.get(box)) {
        rolls.push({ box, atS: horse.lastRoll.atS, follow: horse.lastRoll.follow, cameS });
      }
      wasLying.set(box, isLying);
    }
    // the horses that lie on the sand (a roll on the grass beside the sand takes no room of it)
    const onSand = herd.agents.filter(
      (a) =>
        a.lying &&
        a.act?.local !== true &&
        Math.hypot(a.x - PASTURE.roll.x, a.z - PASTURE.roll.z) <= PASTURE.roll.radius + 1,
    );
    lying = Math.max(lying, onSand.length);
  }
  return { rolls, lying };
}

describe('the turn out of eight horses', () => {
  const results = {};

  beforeAll(() => {
    for (const gapS of [2, 10]) {
      results[gapS] = { inWindow: 0, horses: 0, follows: 0, rolls: 0, lying: 0 };
      for (let seed = 1; seed <= SEEDS; seed += 1) {
        const run = turnOut(seed, gapS, 8 * gapS + 1500);
        const r = results[gapS];
        r.horses += 8;
        r.lying = Math.max(r.lying, run.lying);
        const rolledInTime = new Set();
        for (const roll of run.rolls) {
          if (roll.atS - roll.cameS <= H.rollWindowS) rolledInTime.add(roll.box);
          // the rolls from the time on at which every horse is past its first minute
          if (roll.atS >= 8 * gapS + H.rollWindowS) {
            r.rolls += 1;
            if (roll.follow) r.follows += 1;
          }
        }
        r.inWindow += rolledInTime.size;
      }
    }
  }, 600_000);

  for (const gapS of [2, 10]) {
    it(`rolls in the first minute out with the chance rollAfterTurnOut (within 0.05), horses ${gapS} s apart, over ${SEEDS} seeds`, () => {
      const r = results[gapS];
      expect(Math.abs(r.inWindow / r.horses - H.rollAfterTurnOut)).toBeLessThanOrEqual(0.05);
    });

    it(`has a second horse that follows a roll with the chance rollFollow (within 0.05), horses ${gapS} s apart, over ${SEEDS} seeds`, () => {
      const r = results[gapS];
      expect(r.rolls, 'rolls to count').toBeGreaterThan(400);
      expect(Math.abs(r.follows / r.rolls - H.rollFollow)).toBeLessThanOrEqual(0.05);
    });

    it(`never has more horses lying than the sand has room for, horses ${gapS} s apart`, () => {
      expect(results[gapS].lying).toBeLessThanOrEqual(H.rollSpotsMax);
      expect(results[gapS].lying).toBeGreaterThan(0);
    });
  }

  it('lets the horses roll on the sand of the pasture', () => {
    const run = turnOut(7, 2, 120);
    expect(run.rolls.length).toBeGreaterThan(0);
    expect(PASTURE.roll.radius).toBeGreaterThan(0);
  });
});
