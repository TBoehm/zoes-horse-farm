// The shares of the time that the horses of the pasture really show (STA-033c, rule 45, QA round 1 M1): measured
// on the movement itself (createHerd, what a horse shows is `activity`), not on a driver of the decisions.
// The walk to a place and the waiting belong to their behaviour; `turn` counts as walk. Pooled over the seeds
// (8 horses, 30 minutes of stable time each).
import { beforeAll, describe, expect, it } from 'vitest';
import { TUNING } from '../../../domain/sim/tuning.js';
import { BEHAVIOURS } from '../../../domain/stable/herd.js';
import { createRng } from '../textures.js';
import { createHerd } from './pasture-motion.js';

const H = TUNING.stable.herd;
const SEEDS = 200;
const SECONDS = 1800;
const DT = 0.1;
const SIZES = ['horse', 'pony', 'horse', 'horse', 'pony', 'horse', 'pony', 'horse'];

describe('the shares of the time on the pasture (R45)', () => {
  const sum = {};
  const seen = new Set();
  const perSeed = [];
  let total = 0;

  beforeAll(() => {
    for (let seed = 1; seed <= SEEDS; seed += 1) {
      const herd = createHerd({ count: 8, rng: createRng(seed), sizes: SIZES });
      const own = {};
      for (let i = 0; i < SECONDS / DT; i += 1) {
        herd.step(DT);
        for (const a of herd.agents) {
          seen.add(a.activity);
          const kind = a.activity === 'turn' ? 'walk' : a.activity;
          sum[kind] = (sum[kind] ?? 0) + DT;
          own[kind] = (own[kind] ?? 0) + DT;
          total += DT;
        }
      }
      perSeed.push(own);
    }
  }, 1_800_000);

  it('shows exactly the nine activities: the eight behaviours and the turn on the spot', () => {
    expect([...seen].sort()).toEqual([...BEHAVIOURS, 'turn'].sort());
  });

  it('keeps every share within the larger of 5 % of it and 0.005; graze and walk within 0.05', () => {
    const out = {};
    for (const kind of BEHAVIOURS) {
      const share = (sum[kind] ?? 0) / total;
      out[kind] = +share.toFixed(4);
      const tolerance =
        kind === 'graze' || kind === 'walk' ? 0.05 : Math.max(0.05 * H.shares[kind], 0.005);
      expect(
        Math.abs(share - H.shares[kind]),
        `${kind} ${JSON.stringify(out)}`,
      ).toBeLessThanOrEqual(tolerance);
    }
    expect((sum.graze ?? 0) / total).toBeGreaterThanOrEqual(TUNING.stable.pasture.grazeShareMin);
  });

  it('shows every behaviour in every seed', () => {
    for (const [i, own] of perSeed.entries()) {
      for (const kind of BEHAVIOURS)
        expect(own[kind] ?? 0, `seed ${i + 1} ${kind}`).toBeGreaterThan(0);
    }
  });
});
