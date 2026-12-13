// The turn out of eight horses for the tests of STA-033c (not a test itself): the horses come out of their paddock
// doors one after the other and the rolls are recorded.
import { TUNING } from '../../../domain/sim/tuning.js';
import { createRng } from '../textures.js';
import { boxLayout, PASTURE } from './layout.js';
import { createHerd } from './pasture-motion.js';

const H = TUNING.stable.herd;
export const DT = 0.1;
export const SEEDS = 200;
// a horse that follows lies down at the place of the roll before it: the same place, to the centimetre
export const FOLLOW_EXACT_M = 0.05;
// the time after the last horse came out (s): long enough for the rolls that every horse does after its first minute
export const RUN_S = 2100;
export const SIZES = ['horse', 'pony', 'horse', 'horse', 'pony', 'horse', 'pony', 'horse'];

/** Eight horses out of their paddock doors, `gapS` apart; the rolls that got as far as lying down: { box, atS, follow, cameS }. */
export function turnOut(seed, gapS, seconds) {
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
        rolls.push({
          box,
          atS: horse.lastRoll.atS,
          follow: horse.lastRoll.follow,
          cameS,
          local: horse.act?.local === true,
          x: horse.x,
          z: horse.z,
          origin: horse.lastRoll.origin,
        });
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

const median = (values) => [...values].sort((a, b) => a - b)[Math.floor(values.length / 2)] ?? 0;

/** The rolls of `SEEDS` turn outs, `gapS` apart, counted for the chances of the tuning. */
export function measureTurnOut(gapS) {
  const r = {
    inWindow: 0,
    horses: 0,
    follows: 0,
    rolls: 0,
    lying: 0,
    firstRolls: 0,
    firstOnSand: 0,
    followsAll: 0,
    followOffsets: [],
    followOrigins: 0,
    firstMinute: { rolls: 0, follows: 0 },
  };
  for (let seed = 1; seed <= SEEDS; seed += 1) {
    const run = turnOut(seed, gapS, 8 * gapS + RUN_S);
    r.horses += 8;
    r.lying = Math.max(r.lying, run.lying);
    const rolledInTime = new Set();
    for (const [n, roll] of run.rolls.entries()) {
      if (roll.atS - roll.cameS <= H.rollWindowS) {
        rolledInTime.add(roll.box);
        r.firstRolls += 1;
        if (!roll.local) r.firstOnSand += 1;
      }
      // a follower lies at the place that it was sent to, which is the place of an earlier roll (its origin)
      let origin = null;
      if (roll.follow) {
        r.followsAll += 1;
        r.followOffsets.push(Math.hypot(roll.origin.x - roll.x, roll.origin.z - roll.z));
        origin = run.rolls
          .slice(0, n)
          .reverse()
          .find((o) => Math.hypot(o.x - roll.origin.x, o.z - roll.origin.z) <= FOLLOW_EXACT_M);
        if (origin) r.followOrigins += 1;
      }
      // the rolls in the first minute of the last horse, and from then on until the last one that had the time
      // to be followed; a follower counts with the roll that it follows
      const from = 8 * gapS + H.rollWindowS;
      const until = 8 * gapS + RUN_S - H.rollFollowValidS - H.rollFollowDelayS[1] - 30;
      if (roll.atS >= from && roll.atS <= until && (!origin || origin.atS >= from)) {
        r.rolls += 1;
        if (roll.follow) r.follows += 1;
      }
      // the rolls of horses in their first minute out (reported in the mini-spec, not asserted)
      if (roll.atS - roll.cameS <= H.rollWindowS) {
        r.firstMinute.rolls += 1;
        if (roll.follow) r.firstMinute.follows += 1;
      }
    }
    r.inWindow += rolledInTime.size;
  }
  r.followMedianM = median(r.followOffsets);
  r.followMaxM = Math.max(0, ...r.followOffsets);
  return r;
}
