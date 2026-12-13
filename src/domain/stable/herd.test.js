import { describe, expect, it } from 'vitest';
import { createRng } from '../sim/rng.js';
import { TUNING } from '../sim/tuning.js';
import {
  BEHAVIOURS,
  followAfterRoll,
  meanDurationS,
  nextActivity,
  planTurnOut,
  realisedShares,
  rollDue,
} from './herd.js';

const H = TUNING.stable.herd;
const FREE = new Set(['graze', 'look', 'walk']);

/**
 * A driver of the decisions of a herd in virtual time: every horse decides when its behaviour ends; a partner
 * is taken out of what it does (it is free), the follower of a roll starts after its delay. Records what
 * each horse did, the starts of the plays and the rolls.
 */
function simulate({ seed, horses = 8, seconds = 1800, turnedOutAt = null }) {
  const rng = createRng(seed);
  const state = Array.from({ length: horses }, (_, id) => ({
    id,
    kind: 'graze',
    startS: 0,
    endS: rng() * 10,
    plan: turnedOutAt === null ? { rollAtS: null } : planTurnOut(rng),
    rolled: false,
    cameS: turnedOutAt ?? -1e9,
    order: null,
  }));
  const time = Object.fromEntries(BEHAVIOURS.map((k) => [k, 0]));
  const log = { plays: [], rolls: [], grooms: [], follows: 0, followChances: 0 };
  let lastPlayEndS = -Infinity;
  let nowS = 0;

  const account = (h, untilS) => {
    time[h.kind] += Math.max(0, Math.min(untilS, seconds) - Math.min(h.startS, seconds));
  };
  const set = (h, kind, durationS) => {
    account(h, nowS);
    h.kind = kind;
    h.startS = nowS;
    h.endS = nowS + durationS;
  };
  const view = (self) =>
    state
      .filter((o) => o !== self)
      .map((o) => ({ id: o.id, kind: o.kind, free: FREE.has(o.kind) }));

  while (true) {
    // the next event: the end of a behaviour or the order of a follower
    let next = null;
    for (const h of state) {
      // a roll that is due after the turn out interrupts what the horse does
      const due = h.plan.rollAtS !== null && !h.rolled ? h.cameS + h.plan.rollAtS : Infinity;
      const at = Math.min(h.order ? h.order.atS : Infinity, h.endS, due);
      if (!next || at < next.at) next = { h, at };
    }
    if (next.at >= seconds) break;
    nowS = next.at;
    const h = next.h;
    if (h.order && h.order.atS <= h.endS && h.order.atS <= nowS) {
      // the follower rolls at the same place (when it is still free)
      const o = h.order;
      if (FREE.has(h.kind)) {
        set(h, 'roll', o.durationS);
        log.rolls.push({ id: h.id, atS: nowS, follow: true });
        h.rolled = true;
      }
      h.order = null;
      continue;
    }
    // the time that each behaviour has been shown so far (what is running counts up to now)
    const shown = { ...time };
    for (const o of state) shown[o.kind] += Math.max(0, nowS - o.startS);
    // the roll that is due after the turn out
    const decision = nextActivity(
      {
        horse: {
          id: h.id,
          sinceTurnOutS: nowS - h.cameS,
          rollAtS: h.plan.rollAtS,
          rolled: h.rolled,
        },
        others: view(h),
        recent: { nowS, lastPlayEndS, seconds: shown },
      },
      rng,
    );
    set(h, decision.kind, decision.durationS);
    if (decision.kind === 'roll') {
      h.rolled = true;
      log.rolls.push({ id: h.id, atS: nowS, follow: false });
      const follow = followAfterRoll({ others: view(h) }, rng);
      log.followChances += 1;
      if (follow) {
        const f = state[follow.id];
        f.order = {
          atS: nowS + decision.durationS + follow.delayS,
          durationS: meanDurationS('roll'),
        };
        log.follows += 1;
      }
    }
    if (decision.kind === 'groom' || decision.kind === 'play') {
      for (const id of decision.partners) set(state[id], decision.kind, decision.durationS);
      if (decision.kind === 'groom') log.grooms.push({ atS: nowS, partners: decision.partners });
      else {
        lastPlayEndS = nowS + decision.durationS;
        log.plays.push({ startS: nowS, endS: lastPlayEndS, group: 1 + decision.partners.length });
      }
    }
  }
  nowS = seconds;
  for (const h of state) account(h, seconds);
  return { time, log, total: horses * seconds };
}

describe('the herd (R45, STA-033c)', () => {
  describe('the shares of the time', () => {
    it('each behaviour takes its share within 0.05, over 200 seeds of 30 minutes with 8 horses', () => {
      const sum = Object.fromEntries(BEHAVIOURS.map((k) => [k, 0]));
      let total = 0;
      for (let seed = 1; seed <= 200; seed += 1) {
        const run = simulate({ seed });
        for (const k of BEHAVIOURS) sum[k] += run.time[k];
        total += run.total;
      }
      for (const kind of BEHAVIOURS) {
        const share = sum[kind] / total;
        expect(Math.abs(share - H.shares[kind]), `${kind}: ${share}`).toBeLessThanOrEqual(0.05);
      }
      expect(sum.graze / total).toBeGreaterThanOrEqual(0.5);
    });

    it('keeps every share within the larger of 5 % of it and 0.005 (graze and walk: 0.05), over 200 seeds of 30 minutes', () => {
      const sum = Object.fromEntries(BEHAVIOURS.map((k) => [k, 0]));
      let total = 0;
      for (let seed = 1; seed <= 200; seed += 1) {
        const run = simulate({ seed });
        for (const k of BEHAVIOURS) sum[k] += run.time[k];
        total += run.total;
      }
      for (const kind of BEHAVIOURS) {
        const loose = kind === 'graze' || kind === 'walk';
        const tolerance = loose ? 0.05 : Math.max(0.05 * H.shares[kind], 0.005);
        const share = sum[kind] / total;
        expect(Math.abs(share - H.shares[kind]), `${kind}: ${share}`).toBeLessThanOrEqual(
          tolerance,
        );
      }
    });

    it('draws a behaviour that is behind its share more often than one that is ahead', () => {
      const count = (seconds) => {
        let grooms = 0;
        const rng = createRng(5);
        const others = [{ id: 1, kind: 'graze', free: true }];
        for (let i = 0; i < 4000; i += 1) {
          const next = nextActivity(
            { horse: { id: 0 }, others, recent: { nowS: 1000, lastPlayEndS: -1e9, seconds } },
            rng,
          );
          if (next.kind === 'groom') grooms += 1;
        }
        return grooms;
      };
      const base = Object.fromEntries(BEHAVIOURS.map((k) => [k, 10000 * H.shares[k]]));
      const behind = count({ ...base, groom: 0 });
      const onShare = count(base);
      const ahead = count({ ...base, groom: 10000 * H.shares.groom * 3 });
      expect(behind).toBeGreaterThan(onShare * 1.5);
      expect(ahead).toBeLessThan(onShare);
      // the chance stays: a behaviour that is far ahead is still drawn now and then
      expect(ahead).toBeGreaterThan(0);
    });

    it('knows the shares so far: the tuning at the start, the time that was shown later', () => {
      const start = realisedShares({});
      for (const kind of BEHAVIOURS) expect(start[kind]).toBeCloseTo(H.shares[kind], 9);
      const later = realisedShares({ graze: 1e6 });
      expect(later.graze).toBeGreaterThan(0.99);
      expect(Object.values(later).reduce((a, b) => a + b, 0)).toBeCloseTo(1, 9);
    });

    it('every one of the eight behaviours shows up in every seed', () => {
      expect(BEHAVIOURS).toHaveLength(8);
      for (let seed = 1; seed <= 20; seed += 1) {
        const run = simulate({ seed });
        for (const kind of BEHAVIOURS) {
          expect(run.time[kind], `seed ${seed} ${kind}`).toBeGreaterThan(0);
        }
      }
    });
  });

  describe('the roll', () => {
    it('a horse that comes out rolls within the first minute with the chance rollAfterTurnOut, over 2000 seeds', () => {
      const seeds = 2000;
      let planned = 0;
      let rolledInWindow = 0;
      for (let seed = 1; seed <= seeds; seed += 1) {
        const plan = planTurnOut(createRng(seed));
        if (plan.rollAtS !== null) {
          planned += 1;
          expect(plan.rollAtS).toBeGreaterThanOrEqual(H.rollAfterTurnOutS[0]);
          expect(plan.rollAtS).toBeLessThanOrEqual(H.rollAfterTurnOutS[1]);
          expect(plan.rollAtS).toBeLessThan(H.rollWindowS);
        }
        // one horse alone, driven for a minute after it came out: the roll starts inside the window
        const run = simulate({ seed, horses: 1, seconds: H.rollWindowS, turnedOutAt: 0 });
        if (run.log.rolls.length > 0) rolledInWindow += 1;
      }
      expect(Math.abs(planned / seeds - H.rollAfterTurnOut)).toBeLessThanOrEqual(0.05);
      expect(Math.abs(rolledInWindow / seeds - H.rollAfterTurnOut)).toBeLessThanOrEqual(0.05);
    });

    it('a planned roll is due from its time on, once', () => {
      const horse = { id: 0, sinceTurnOutS: 3, rollAtS: 10, rolled: false };
      expect(rollDue(horse)).toBe(false);
      expect(rollDue({ ...horse, sinceTurnOutS: 10 })).toBe(true);
      expect(rollDue({ ...horse, sinceTurnOutS: 10, rolled: true })).toBe(false);
      expect(rollDue({ ...horse, sinceTurnOutS: 99, rollAtS: null })).toBe(false);
      const decision = nextActivity(
        {
          horse: { ...horse, sinceTurnOutS: 12 },
          others: [],
          recent: { nowS: 12, lastPlayEndS: -Infinity },
        },
        createRng(1),
      );
      expect(decision.kind).toBe('roll');
    });

    it('chooses no free roll in the first minute out, only the planned one; later the roll is among the choices', () => {
      for (let seed = 1; seed <= 300; seed += 1) {
        const rng = createRng(seed);
        const next = nextActivity(
          {
            horse: { id: 0, sinceTurnOutS: H.rollWindowS - 1, rollAtS: null, rolled: false },
            others: [{ id: 1, kind: 'graze', free: true }],
            recent: { nowS: 100, lastPlayEndS: -Infinity },
          },
          rng,
        );
        expect(next.kind).not.toBe('roll');
      }
      let later = 0;
      for (let seed = 1; seed <= 3000; seed += 1) {
        const next = nextActivity(
          {
            horse: { id: 0, sinceTurnOutS: H.rollWindowS + 1, rollAtS: null, rolled: false },
            others: [{ id: 1, kind: 'graze', free: true }],
            recent: { nowS: 100, lastPlayEndS: -Infinity },
          },
          createRng(seed),
        );
        if (next.kind === 'roll') later += 1;
      }
      expect(later).toBeGreaterThan(0);
    });

    it('a second horse follows at the same place with the chance rollFollow, over 2000 seeds', () => {
      const others = [
        { id: 1, kind: 'graze', free: true },
        { id: 2, kind: 'look', free: true },
        { id: 3, kind: 'doze', free: false },
      ];
      let followed = 0;
      const seeds = 2000;
      for (let seed = 1; seed <= seeds; seed += 1) {
        const f = followAfterRoll({ others }, createRng(seed));
        if (f) {
          followed += 1;
          expect([1, 2]).toContain(f.id);
          expect(f.delayS).toBeGreaterThanOrEqual(H.rollFollowDelayS[0]);
          expect(f.delayS).toBeLessThanOrEqual(H.rollFollowDelayS[1]);
        }
      }
      expect(Math.abs(followed / seeds - H.rollFollow)).toBeLessThanOrEqual(0.05);
    });

    it('the horse that follows is the nearest one that can get to the place', () => {
      const others = [
        { id: 1, kind: 'graze', free: true, distanceM: 9, reachable: true },
        { id: 2, kind: 'graze', free: true, distanceM: 3, reachable: false },
        { id: 3, kind: 'look', free: true, distanceM: 5, reachable: true },
        { id: 4, kind: 'graze', free: true, distanceM: 1, reachable: true },
        { id: 5, kind: 'roll', free: false, distanceM: 0.5, reachable: true },
      ];
      for (let seed = 1; seed <= 200; seed += 1) {
        const f = followAfterRoll({ others }, createRng(seed));
        if (f) expect(f.id).toBe(4);
      }
      // none that can get there: the nearest free one is still asked (it may get there later)
      const none = others.map((o) => ({ ...o, reachable: false }));
      for (let seed = 1; seed <= 200; seed += 1) {
        const f = followAfterRoll({ others: none }, createRng(seed));
        if (f) expect(f.id).toBe(4);
      }
    });

    it('nobody follows when nobody is free, and a lone horse has nobody to follow', () => {
      expect(followAfterRoll({ others: [] }, () => 0)).toBeNull();
      expect(
        followAfterRoll({ others: [{ id: 1, kind: 'roll', free: false }] }, () => 0),
      ).toBeNull();
    });
  });

  describe('the groom', () => {
    it('is only with two horses at least and a free partner', () => {
      for (let seed = 1; seed <= 100; seed += 1) {
        const run = simulate({ seed, horses: 1 });
        expect(run.time.groom).toBe(0);
        const two = simulate({ seed, horses: 2 });
        for (const g of two.log.grooms) expect(g.partners).toHaveLength(1);
      }
      // nobody free: never a groom
      const rng = createRng(5);
      for (let i = 0; i < 2000; i += 1) {
        const d = nextActivity(
          {
            horse: { id: 0, sinceTurnOutS: 1e9, rollAtS: null, rolled: false },
            others: [{ id: 1, kind: 'doze', free: false }],
            recent: { nowS: 1000, lastPlayEndS: -Infinity },
          },
          rng,
        );
        expect(d.kind).not.toBe('groom');
        if (d.kind === 'play') expect(d.partners).toEqual([]);
      }
    });

    it('lasts between the values of the tuning, with a partner that is free', () => {
      const rng = createRng(9);
      let seen = 0;
      for (let i = 0; i < 5000; i += 1) {
        const d = nextActivity(
          {
            horse: { id: 0, sinceTurnOutS: 1e9, rollAtS: null, rolled: false },
            others: [
              { id: 1, kind: 'graze', free: true },
              { id: 2, kind: 'walk', free: true },
            ],
            recent: { nowS: 1000, lastPlayEndS: -Infinity },
          },
          rng,
        );
        if (d.kind !== 'groom') continue;
        seen += 1;
        expect(d.partners).toHaveLength(1);
        expect([1, 2]).toContain(d.partners[0]);
        expect(d.durationS).toBeGreaterThanOrEqual(H.durationS.groom[0]);
        expect(d.durationS).toBeLessThanOrEqual(H.durationS.groom[1]);
      }
      expect(seen).toBeGreaterThan(10);
    });
  });

  describe('the play', () => {
    it('lasts at most playMaxS and starts at least playGapS after the last one on the whole pasture, in 200 seeds', () => {
      let plays = 0;
      for (let seed = 1; seed <= 200; seed += 1) {
        const run = simulate({ seed });
        const list = run.log.plays;
        plays += list.length;
        for (const [i, p] of list.entries()) {
          expect(p.endS - p.startS, `seed ${seed}`).toBeLessThanOrEqual(H.playMaxS);
          expect(p.endS - p.startS).toBeGreaterThan(0);
          if (i > 0)
            expect(p.startS - list[i - 1].endS, `seed ${seed}`).toBeGreaterThanOrEqual(H.playGapS);
        }
      }
      expect(plays).toBeGreaterThan(100);
    });

    it('goes with up to playPartnersMax others, free ones, or alone', () => {
      const rng = createRng(3);
      const sizes = new Set();
      for (let i = 0; i < 20000; i += 1) {
        const d = nextActivity(
          {
            horse: { id: 0, sinceTurnOutS: 1e9, rollAtS: null, rolled: false },
            others: [
              { id: 1, kind: 'graze', free: true },
              { id: 2, kind: 'look', free: true },
              { id: 3, kind: 'walk', free: true },
              { id: 4, kind: 'doze', free: false },
            ],
            recent: { nowS: 1000, lastPlayEndS: -Infinity },
          },
          rng,
        );
        if (d.kind !== 'play') continue;
        sizes.add(d.partners.length);
        expect(d.partners.length).toBeLessThanOrEqual(H.playPartnersMax);
        expect(d.partners).not.toContain(4);
        expect(new Set(d.partners).size).toBe(d.partners.length);
      }
      expect([...sizes].sort()).toEqual([0, 1, 2]);
    });

    it('waits while another play runs or the gap has not passed', () => {
      const rng = createRng(4);
      for (let i = 0; i < 5000; i += 1) {
        const d = nextActivity(
          {
            horse: { id: 0, sinceTurnOutS: 1e9, rollAtS: null, rolled: false },
            others: [
              { id: 1, kind: 'graze', free: true },
              { id: 2, kind: 'play', free: false },
            ],
            recent: { nowS: 1000, lastPlayEndS: 1005 },
          },
          rng,
        );
        expect(d.kind).not.toBe('play');
        const e = nextActivity(
          {
            horse: { id: 0, sinceTurnOutS: 1e9, rollAtS: null, rolled: false },
            others: [{ id: 1, kind: 'graze', free: true }],
            recent: { nowS: 1000, lastPlayEndS: 1000 - H.playGapS + 1 },
          },
          rng,
        );
        expect(e.kind).not.toBe('play');
      }
    });
  });

  describe('a horse alone', () => {
    it('does everything but the groom, and has all the shares of the others without it', () => {
      const seen = new Set();
      for (let seed = 1; seed <= 100; seed += 1) {
        const run = simulate({ seed, horses: 1 });
        for (const [k, v] of Object.entries(run.time)) if (v > 0) seen.add(k);
        // a horse alone plays alone (a group of one)
        for (const p of run.log.plays) expect(p.group).toBe(1);
      }
      expect([...seen].sort()).toEqual(
        ['doze', 'drink', 'graze', 'look', 'play', 'roll', 'walk'].sort(),
      );
    });
  });

  describe('no fight', () => {
    it('knows no threat, bite, kick or chase, and never changes the inputs', () => {
      expect(BEHAVIOURS).toEqual(
        expect.not.arrayContaining(['threaten', 'bite', 'kick', 'chase', 'fight']),
      );
      const input = {
        horse: { id: 0, sinceTurnOutS: 5, rollAtS: null, rolled: false },
        others: [{ id: 1, kind: 'graze', free: true }],
        recent: { nowS: 500, lastPlayEndS: -Infinity },
      };
      const copy = structuredClone(input);
      nextActivity(input, createRng(1));
      expect(input).toEqual(copy);
    });

    it('is the same for a horse and a pony: the decision does not know the size', () => {
      const horse = { id: 0, sinceTurnOutS: 1e9, rollAtS: null, rolled: false };
      const a = nextActivity(
        {
          horse: { ...horse, size: 'pony' },
          others: [{ id: 1, kind: 'graze', free: true }],
          recent: { nowS: 5, lastPlayEndS: -Infinity },
        },
        createRng(7),
      );
      const b = nextActivity(
        {
          horse: { ...horse, size: 'horse' },
          others: [{ id: 1, kind: 'graze', free: true }],
          recent: { nowS: 5, lastPlayEndS: -Infinity },
        },
        createRng(7),
      );
      expect(a).toEqual(b);
    });

    it('does not change the state of the game: the module imports nothing but the tuning', async () => {
      const source = await import('node:fs').then((fs) =>
        fs.readFileSync(new URL('./herd.js', import.meta.url), 'utf8'),
      );
      const imports = [...source.matchAll(/^import .* from '(.*)';$/gm)].map((m) => m[1]);
      expect(imports).toEqual(['../sim/tuning.js']);
      expect(source).not.toMatch(/Math\.random|Date\.now/);
    });
  });
});
