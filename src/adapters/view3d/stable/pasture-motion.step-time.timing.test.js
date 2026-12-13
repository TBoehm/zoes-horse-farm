// The time of a single step of the herd (STA-033c, QA round 2 M3): in a file of its own, so that no other test file
// runs beside it (`*.timing.test.js` files run on their own after the others, see vitest.config.js and `npm test`).
import { describe, expect, it } from 'vitest';
import { createRng } from '../textures.js';
import { boxLayout } from './layout.js';
import { createHerd } from './pasture-motion.js';
import { DT, SIZES } from './turnout-run.js';

// the longest a single step of the herd may take (ms, in Node)
const STEP_BUDGET_MS = 2;

describe('the time of a step of the herd', { sequential: true }, () => {
  it('keeps every single step of the herd short, also when the horses come out and walk to the sand', () => {
    // The work of a step is the same in every run of a seed, so each step is timed three times and its best time
    // counts: a pause of the machine or of the garbage collector does not make a step slow.
    let slowest = 0;
    for (let seed = 1; seed <= 6; seed += 1) {
      const best = [];
      for (let repeat = 0; repeat < 3; repeat += 1) {
        const herd = createHerd({ count: 0, rng: createRng(seed) });
        for (let i = 0; i < 900 / DT; i += 1) {
          const next = herd.agents.length;
          if (next < 8 && i * DT >= next * 2) {
            const door = { x: boxLayout(next + 1).center.x, z: -6, heading: Math.PI };
            herd.addAt(door, SIZES[next], { x: door.x, z: -9.5 });
          }
          const startMs = performance.now();
          herd.step(DT);
          best[i] = Math.min(best[i] ?? Infinity, performance.now() - startMs);
        }
      }
      slowest = Math.max(slowest, ...best);
    }
    expect(slowest).toBeLessThanOrEqual(STEP_BUDGET_MS);
  }, 120_000);
});
