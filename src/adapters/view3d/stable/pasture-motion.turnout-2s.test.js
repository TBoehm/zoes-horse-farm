// Eight horses come out of the stable 2 s apart (STA-033c, rule 45, QA round 1 M2): the roll in the first minute
// out and the second horse that follows a roll hold their chances in the herd, not only in the decision of herd.js.
// The sand has room for `rollSpotsMax` horses; the rolls that are due and the horses that follow come before a roll
// that the herd chose. (One file per gap, so that the two runs go on in parallel.)
import { beforeAll, describe, expect, it } from 'vitest';
import { TUNING } from '../../../domain/sim/tuning.js';
import { PASTURE } from './layout.js';
import { FOLLOW_EXACT_M, SEEDS, measureTurnOut, turnOut } from './turnout-run.js';

const H = TUNING.stable.herd;
const GAP_S = 2;

describe('the turn out of eight horses, 2 s apart', () => {
  let r;
  beforeAll(() => {
    r = measureTurnOut(GAP_S);
  }, 600_000);

  it(`rolls in the first minute out with the chance rollAfterTurnOut (within 0.05), over ${SEEDS} seeds`, () => {
    expect(Math.abs(r.inWindow / r.horses - H.rollAfterTurnOut)).toBeLessThanOrEqual(0.05);
  });

  it(`rolls mostly on the sand in the first minute out, over ${SEEDS} seeds`, () => {
    expect(r.firstOnSand / r.firstRolls).toBeGreaterThan(0.5);
  });

  it('lets every horse that follows lie at the exact place of the roll that it follows', () => {
    expect(r.followsAll).toBeGreaterThan(400);
    // the place that it was sent to is the place of an earlier roll
    expect(r.followOrigins).toBe(r.followsAll);
    // and it lies there (not near it)
    expect(r.followMaxM).toBeLessThanOrEqual(FOLLOW_EXACT_M);
  });

  it(`has a second horse that follows a roll with the chance rollFollow (within 0.05), over ${SEEDS} seeds`, () => {
    expect(r.rolls, 'rolls to count').toBeGreaterThan(400);
    expect(Math.abs(r.follows / r.rolls - H.rollFollow)).toBeLessThanOrEqual(0.05);
  });

  it('never has more horses lying than the sand has room for', () => {
    expect(r.lying).toBeLessThanOrEqual(H.rollSpotsMax);
    expect(r.lying).toBeGreaterThan(0);
  });

  it('lets the horses roll on the sand of the pasture', () => {
    const run = turnOut(7, 2, 120);
    expect(run.rolls.length).toBeGreaterThan(0);
    expect(PASTURE.roll.radius).toBeGreaterThan(0);
  });
});
