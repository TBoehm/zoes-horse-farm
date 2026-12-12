import { describe, expect, it } from 'vitest';
import { createRng } from '../sim/rng.js';
import {
  applyRideNeeds,
  bedDown,
  canBedDown,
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
import { SPOTS, spotDirt, spotDone, TOOL_SPOTS, toolDone, TOOLS } from './grooming.js';
import {
  createMoveInHorse,
  freshGrooming,
  hasOpenNeeds,
  NEEDS,
  openNeeds,
} from './horse-record.js';

// ---- helpers -------------------------------------------------------------------------------
const deepFreeze = (value) => {
  if (value && typeof value === 'object') {
    Object.freeze(value);
    Object.values(value).forEach(deepFreeze);
  }
  return value;
};
const PAIRS = TOOLS.flatMap((tool) => TOOL_SPOTS[tool].map((spot) => [tool, spot]));
const NON_PAIRS = TOOLS.flatMap((tool) =>
  SPOTS.filter((spot) => !TOOL_SPOTS[tool].includes(spot)).map((spot) => [tool, spot]),
);
const calm = (extra = {}) => deepFreeze({ ...createMoveInHorse(1), ...extra });
const ridden = (extra = {}) => deepFreeze({ ...applyRideNeeds(createMoveInHorse(1)), ...extra });
const withNeeds = (horse, needs) => deepFreeze({ ...horse, needs: { ...horse.needs, ...needs } });
const only = (need) => {
  const needs = { hunger: false, thirst: false, sweaty: false, grooming: null };
  needs[need] = need === 'grooming' ? freshGrooming() : true;
  return withNeeds(calm(), needs);
};
// Tap every pair except `skip` pairs; returns the horse.
const tapAll = (horse, count = PAIRS.length) =>
  PAIRS.slice(0, count).reduce((h, [tool, spot]) => groomSpot(h, tool, spot).horse, horse);
const unchangedExcept = (before, after, ...keys) => {
  for (const key of Object.keys(before)) {
    if (!keys.includes(key)) expect(after[key]).toEqual(before[key]);
  }
};

describe('REACTIONS and EXTRAS', () => {
  it('lists the 20 reactions in table order, frozen and unique', () => {
    expect(REACTIONS).toEqual([
      'eats',
      'full',
      'drinks',
      'notThirsty',
      'dirtFalls',
      'spotDone',
      'toolDone',
      'alreadyClean',
      'spotClean',
      'toolClean',
      'enjoysPet',
      'mucked',
      'bedded',
      'boxTidy',
      'needsBedding',
      'needsMucking',
      'walkStart',
      'washStart',
      'blanketOn',
      'blanketOff',
    ]);
    expect(new Set(REACTIONS).size).toBe(20);
    expect(Object.isFrozen(REACTIONS)).toBe(true);
  });

  it('lists the three extras, frozen', () => {
    expect(EXTRAS).toEqual(['treat', 'carrot', 'apple']);
    expect(Object.isFrozen(EXTRAS)).toBe(true);
  });
});

describe('applyRideNeeds', () => {
  it('opens all four needs, dirties the box and resets the extras', () => {
    const horse = calm({ extrasGiven: 3, blanket: true, name: 'Bella' });
    const out = applyRideNeeds(horse);
    expect(openNeeds(out)).toEqual(NEEDS);
    expect(out.boxState).toBe('dirty');
    expect(out.extrasGiven).toBe(0);
    expect(out.name).toBe('Bella');
    expect(out.blanket).toBe(true);
    expect(out).not.toBe(horse);
  });

  it('keeps appearance and unknown fields', () => {
    const horse = deepFreeze({
      ...createMoveInHorse(2),
      future: 1,
      needs: { ...createMoveInHorse(2).needs, mood: 'x' },
    });
    const out = applyRideNeeds(horse);
    expect(out).toMatchObject({ size: 'pony', coat: 'palomino', marking: 'blaze', future: 1 });
    expect(out.needs.mood).toBe('x');
  });

  it('discards partial grooming progress', () => {
    let h = ridden();
    h = groomStroke(h, 'curry', 'croup').horse;
    h = groomSpot(h, 'sponge', 'head').horse;
    const again = applyRideNeeds(h);
    expect(again.needs.grooming).toEqual(freshGrooming());
    for (const tool of TOOLS) expect(toolDone(again.needs.grooming, tool)).toBe(false);
    for (const [tool, spot] of PAIRS)
      expect(spotDone(again.needs.grooming, tool, spot)).toBe(false);
    for (const spot of SPOTS) expect(spotDirt(again.needs.grooming, spot)).toBe(1);
  });

  it('is idempotent', () => {
    const once = applyRideNeeds(calm());
    expect(applyRideNeeds(once)).toEqual(once);
    expect(applyRideNeeds(applyRideNeeds(once))).toEqual(once);
  });

  it('opens everything again after hay and water', () => {
    let h = ridden();
    h = water(feed(h, 'hay').horse).horse;
    expect(openNeeds(h)).toEqual(['grooming', 'sweaty']);
    expect(openNeeds(applyRideNeeds(h))).toEqual(NEEDS);
  });
});

describe('feed', () => {
  it('hay with hunger satisfies it', () => {
    const h = ridden();
    const out = feed(h, 'hay');
    expect(out.reaction).toBe('eats');
    expect(out.satisfied).toBe('hunger');
    expect(out.horse.needs.hunger).toBe(false);
    unchangedExcept(h.needs, out.horse.needs, 'hunger');
  });

  it('hay without hunger is full and changes nothing', () => {
    const h = calm();
    const out = feed(h, 'hay');
    expect(out).toEqual({ horse: h, reaction: 'full', satisfied: null });
    expect(out.horse).toBe(h);
  });

  it('every extra eats without satisfying a need', () => {
    for (const extra of EXTRAS) {
      const h = ridden();
      const out = feed(h, extra);
      expect(out.reaction).toBe('eats');
      expect(out.satisfied).toBeNull();
      expect(out.horse.needs).toEqual(h.needs);
      expect(out.horse.extrasGiven).toBe(1);
    }
  });

  it('extras share one limit of three', () => {
    let h = calm();
    const counts = [];
    for (const extra of EXTRAS) {
      const out = feed(h, extra);
      expect(out.reaction).toBe('eats');
      h = out.horse;
      counts.push(h.extrasGiven);
    }
    expect(counts).toEqual([1, 2, 3]);
    for (const extra of EXTRAS) {
      const out = feed(h, extra);
      expect(out).toEqual({ horse: h, reaction: 'full', satisfied: null });
      expect(out.horse).toBe(h);
    }
  });

  it('honours extrasLimit 2', () => {
    const tuning = { extrasLimit: 2, strokesPerSpot: 3 };
    let h = calm();
    h = feed(h, 'treat', tuning).horse;
    h = feed(h, 'carrot', tuning).horse;
    const third = feed(h, 'apple', tuning);
    expect(third.reaction).toBe('full');
    expect(third.horse).toBe(h);
  });

  it('counts extras the same with and without open needs', () => {
    const run = (start) => {
      let h = start;
      const out = [];
      for (const food of ['treat', 'hay', 'carrot', 'apple', 'treat']) {
        const r = feed(h, food);
        h = r.horse;
        out.push([r.reaction, h.extrasGiven]);
      }
      return out;
    };
    const calmRun = run(calm());
    const busyRun = run(ridden());
    expect(busyRun.map(([, n]) => n)).toEqual(calmRun.map(([, n]) => n));
    expect(busyRun.map(([, r]) => r)).toEqual(calmRun.map(([, r]) => r));
    expect(busyRun[0][1]).toBe(1);
  });

  it('rejects unknown food', () => {
    const h = ridden({ blanket: true });
    for (const food of ['bread', '', undefined, null, 3, 'Hay']) {
      expect(feed(h, food)).toEqual({ horse: h, reaction: null, satisfied: null });
      expect(feed(h, food).horse).toBe(h);
    }
  });
});

describe('water', () => {
  it('satisfies an open thirst', () => {
    const h = ridden();
    const out = water(h);
    expect(out.reaction).toBe('drinks');
    expect(out.satisfied).toBe('thirst');
    expect(out.horse.needs.thirst).toBe(false);
    unchangedExcept(h.needs, out.horse.needs, 'thirst');
  });

  it('without thirst is friendly and changes nothing', () => {
    const h = calm();
    const out = water(h);
    expect(out).toEqual({ horse: h, reaction: 'notThirsty', satisfied: null });
    expect(out.horse).toBe(h);
  });
});

describe('groomStroke', () => {
  it('counts one stroke for exactly one pair', () => {
    const h = ridden();
    const out = groomStroke(h, 'curry', 'neckShoulder');
    expect(out.reaction).toBe('dirtFalls');
    expect(out.satisfied).toBeNull();
    const g = out.horse.needs.grooming;
    expect(g.curry.neckShoulder).toBe(1);
    expect(g.body.neckShoulder).toBe(0);
    const total = PAIRS.reduce((sum, [t, s]) => sum + g[t][s], 0);
    expect(total).toBe(1);
  });

  it('reports dirtFalls, dirtFalls, spotDone for three strokes', () => {
    let h = ridden();
    const reactions = [];
    for (let i = 0; i < 3; i++) {
      const out = groomStroke(h, 'curry', 'croup');
      h = out.horse;
      reactions.push(out.reaction);
    }
    expect(reactions).toEqual(['dirtFalls', 'dirtFalls', 'spotDone']);
    expect(spotDone(h.needs.grooming, 'curry', 'croup')).toBe(true);
  });

  it('reports toolDone for the last stroke of a tool', () => {
    let h = ridden();
    const reactions = [];
    for (let i = 0; i < 3; i++) {
      const out = groomStroke(h, 'sponge', 'head');
      h = out.horse;
      reactions.push(out.reaction);
    }
    expect(reactions).toEqual(['dirtFalls', 'dirtFalls', 'toolDone']);
    let c = ridden();
    for (const spot of ['neckShoulder', 'backBelly']) {
      for (let i = 0; i < 3; i++) c = groomStroke(c, 'curry', spot).horse;
    }
    expect(groomStroke(c, 'curry', 'croup').reaction).toBe('dirtFalls');
  });

  it('satisfies grooming exactly with the 51st stroke', () => {
    let h = ridden();
    let strokes = 0;
    for (const [tool, spot] of PAIRS) {
      for (let i = 0; i < 3; i++) {
        const out = groomStroke(h, tool, spot);
        strokes++;
        h = out.horse;
        if (strokes < 51) expect(out.satisfied).toBeNull();
        else {
          expect(out.satisfied).toBe('grooming');
          expect(out.reaction).toBe('toolDone');
        }
      }
    }
    expect(strokes).toBe(51);
    expect(h.needs.grooming).toBeNull();
  });

  it('reaches the same end state in any order with the same reaction counts', () => {
    const rng = createRng(11);
    const strokes = PAIRS.flatMap((p) => [p, p, p]);
    const orders = [strokes];
    for (let n = 0; n < 50; n++) {
      orders.push(
        strokes
          .map((p) => [rng(), p])
          .sort((a, b) => a[0] - b[0])
          .map(([, p]) => p),
      );
    }
    for (const order of orders) {
      let h = ridden();
      const counts = {};
      let satisfiedAt = -1;
      order.forEach(([tool, spot], index) => {
        const out = groomStroke(h, tool, spot);
        h = out.horse;
        counts[out.reaction] = (counts[out.reaction] ?? 0) + 1;
        if (out.satisfied === 'grooming') satisfiedAt = index + 1;
      });
      expect(satisfiedAt).toBe(51);
      expect(h.needs.grooming).toBeNull();
      expect(counts).toEqual({ dirtFalls: 34, spotDone: 11, toolDone: 6 });
    }
  });

  it('honours strokesPerSpot 1 and 2', () => {
    for (const strokesPerSpot of [1, 2]) {
      const tuning = { extrasLimit: 3, strokesPerSpot };
      let h = ridden();
      let satisfiedAt = 0;
      let count = 0;
      for (const [tool, spot] of PAIRS) {
        for (let i = 0; i < strokesPerSpot; i++) {
          const out = groomStroke(h, tool, spot, tuning);
          h = out.horse;
          count++;
          if (out.satisfied) satisfiedAt = count;
        }
      }
      expect(satisfiedAt).toBe(17 * strokesPerSpot);
    }
  });

  it('is spotClean on a done spot while the tool has open spots, the horse stays unchanged', () => {
    let h = ridden();
    for (let i = 0; i < 3; i++) h = groomStroke(h, 'curry', 'croup').horse;
    const done = groomStroke(h, 'curry', 'croup');
    expect(done.reaction).toBe('spotClean');
    expect(done.satisfied).toBeNull();
    expect(done.horse).toBe(h);
    const tapped = groomSpot(h, 'curry', 'croup');
    expect(tapped).toEqual({ horse: h, reaction: 'spotClean', satisfied: null });
  });

  it('is toolClean on a done spot of a finished tool while grooming is open', () => {
    let h = ridden();
    for (let i = 0; i < 3; i++) h = groomStroke(h, 'sponge', 'head').horse;
    const done = groomStroke(h, 'sponge', 'head');
    expect(done.reaction).toBe('toolClean');
    expect(done.satisfied).toBeNull();
    expect(done.horse.needs).toEqual(h.needs);
    expect(groomSpot(h, 'sponge', 'head').reaction).toBe('toolClean');
  });

  it('is alreadyClean only when grooming is not open', () => {
    for (const [tool, spot] of PAIRS) {
      const c = calm();
      const out = groomStroke(c, tool, spot);
      expect(out).toEqual({ horse: c, reaction: 'alreadyClean', satisfied: null });
    }
  });

  it('ignores pairs outside TOOL_SPOTS (67 combinations) and keeps the blanket', () => {
    expect(NON_PAIRS.length).toBe(67);
    const h = ridden({ blanket: true });
    for (const [tool, spot] of NON_PAIRS) {
      const out = groomStroke(h, tool, spot);
      expect(out).toEqual({ horse: h, reaction: null, satisfied: null });
      expect(out.horse).toBe(h);
    }
    expect(groomStroke(h, 'brush', 'head').reaction).toBeNull();
    expect(groomStroke(h, 'curry', 'wing').reaction).toBeNull();
  });
});

describe('groomSpot (tapping)', () => {
  it('completes the spot from 0, 1 and 2 counted strokes', () => {
    for (const before of [0, 1, 2]) {
      let h = ridden();
      for (let i = 0; i < before; i++) h = groomStroke(h, 'curry', 'croup').horse;
      const out = groomSpot(h, 'curry', 'croup');
      expect(out.horse.needs.grooming.curry.croup).toBe(3);
      expect(out.reaction).toBe('spotDone');
    }
  });

  it('reports toolDone on the last open spot of a tool', () => {
    let h = ridden();
    h = groomSpot(h, 'comb', 'mane').horse;
    expect(groomSpot(h, 'comb', 'tail').reaction).toBe('toolDone');
    expect(groomSpot(ridden(), 'sponge', 'head').reaction).toBe('toolDone');
  });

  it('satisfies grooming only with the 17th pair', () => {
    const almost = tapAll(ridden(), 16);
    expect(almost.needs.grooming).not.toBeNull();
    const [tool, spot] = PAIRS[16];
    const out = groomSpot(almost, tool, spot);
    expect(out.horse.needs.grooming).toBeNull();
    expect(out.satisfied).toBe('grooming');
    expect(out.reaction).toBe('toolDone');
    for (let i = 0; i < 16; i++) {
      expect(groomSpot(i === 0 ? ridden() : tapAll(ridden(), i), ...PAIRS[i]).satisfied).toBeNull();
    }
  });

  it('is toolClean on a finished tool, alreadyClean without grooming and null for non-pairs', () => {
    const h = groomSpot(ridden(), 'sponge', 'head').horse;
    expect(groomSpot(h, 'sponge', 'head').reaction).toBe('toolClean');
    const c = calm();
    expect(groomSpot(c, 'curry', 'croup')).toEqual({
      horse: c,
      reaction: 'alreadyClean',
      satisfied: null,
    });
    const r = ridden();
    for (const [tool, spot] of NON_PAIRS) {
      const out = groomSpot(r, tool, spot);
      expect(out).toEqual({ horse: r, reaction: null, satisfied: null });
      expect(out.horse).toBe(r);
    }
  });

  it('honours strokesPerSpot 1 and 2', () => {
    for (const strokesPerSpot of [1, 2]) {
      const tuning = { extrasLimit: 3, strokesPerSpot };
      const out = groomSpot(ridden(), 'curry', 'croup', tuning);
      expect(out.horse.needs.grooming.curry.croup).toBe(strokesPerSpot);
    }
  });
});

describe('blanket while grooming', () => {
  // Three situations: spot open, spot already done, grooming not open at all.
  const lanes = {
    'spot open': () => ridden({ blanket: true }),
    'spot done': (tool, spot) => ({
      ...groomSpot(ridden(), tool, spot).horse,
      blanket: true,
    }),
    'grooming not open': () => calm({ blanket: true }),
  };
  const bodyPairs = [
    ['curry', 'croup'],
    ['body', 'croup'],
  ];
  const otherPairs = [
    ['dandy', 'legFL'],
    ['sponge', 'head'],
    ['comb', 'mane'],
    ['hoofPick', 'hoofFL'],
  ];

  it('curry and body take the blanket off, in all three situations', () => {
    for (const make of Object.values(lanes)) {
      for (const [tool, spot] of bodyPairs) {
        for (const act of [groomStroke, groomSpot]) {
          expect(act(make(tool, spot), tool, spot).horse.blanket).toBe(false);
        }
      }
    }
  });

  it('dandy, sponge, comb and hoofPick leave the blanket on, in all three situations', () => {
    for (const make of Object.values(lanes)) {
      for (const [tool, spot] of otherPairs) {
        for (const act of [groomStroke, groomSpot]) {
          expect(act(make(tool, spot), tool, spot).horse.blanket).toBe(true);
        }
      }
    }
  });
});

describe('pet', () => {
  it('enjoys it and changes nothing', () => {
    for (const h of [calm(), ridden()]) {
      const out = pet(h);
      expect(out).toEqual({ horse: h, reaction: 'enjoysPet', satisfied: null });
      expect(out.horse).toBe(h);
    }
  });
});

describe('box actions', () => {
  it('muckOut: dirty -> mucked, mucked -> needsBedding, clean -> boxTidy', () => {
    const dirty = muckOut(calm({ boxState: 'dirty' }));
    expect(dirty.horse.boxState).toBe('mucked');
    expect(dirty.reaction).toBe('mucked');
    const mucked = calm({ boxState: 'mucked' });
    expect(muckOut(mucked)).toEqual({ horse: mucked, reaction: 'needsBedding', satisfied: null });
    expect(muckOut(mucked).horse).toBe(mucked);
    const clean = calm();
    expect(muckOut(clean)).toEqual({ horse: clean, reaction: 'boxTidy', satisfied: null });
    expect(muckOut(clean).horse).toBe(clean);
  });

  it('bedDown: mucked -> clean, dirty -> needsMucking, clean -> boxTidy', () => {
    const out = bedDown(calm({ boxState: 'mucked' }));
    expect(out.horse.boxState).toBe('clean');
    expect(out.reaction).toBe('bedded');
    const dirty = calm({ boxState: 'dirty' });
    expect(bedDown(dirty).horse).toBe(dirty);
    expect(bedDown(dirty).reaction).toBe('needsMucking');
    expect(bedDown(calm()).reaction).toBe('boxTidy');
  });

  it('canBedDown is false only for a dirty box', () => {
    expect(canBedDown(calm({ boxState: 'dirty' }))).toBe(false);
    expect(canBedDown(calm({ boxState: 'mucked' }))).toBe(true);
    expect(canBedDown(calm({ boxState: 'clean' }))).toBe(true);
  });

  it('never touches needs and never satisfies one', () => {
    for (const base of [calm(), ridden()]) {
      for (const boxState of ['dirty', 'mucked', 'clean']) {
        const h = { ...base, boxState };
        for (const act of [muckOut, bedDown]) {
          const out = act(h);
          expect(out.horse.needs).toEqual(h.needs);
          expect(out.satisfied).toBeNull();
        }
      }
    }
  });
});

describe('startAftercare', () => {
  it('dryWalk satisfies an open sweaty need', () => {
    const h = ridden();
    const out = startAftercare(h, 'dryWalk');
    expect(out.reaction).toBe('walkStart');
    expect(out.satisfied).toBe('sweaty');
    expect(out.horse.needs.sweaty).toBe(false);
    unchangedExcept(h.needs, out.horse.needs, 'sweaty');
  });

  it('wash does the same with washStart', () => {
    const out = startAftercare(ridden(), 'wash');
    expect(out.reaction).toBe('washStart');
    expect(out.satisfied).toBe('sweaty');
    expect(out.horse.needs.sweaty).toBe(false);
  });

  it('without sweaty changes no need and satisfies nothing', () => {
    const h = calm();
    for (const [kind, reaction] of [
      ['dryWalk', 'walkStart'],
      ['wash', 'washStart'],
    ]) {
      const out = startAftercare(h, kind);
      expect(out.reaction).toBe(reaction);
      expect(out.satisfied).toBeNull();
      expect(out.horse.needs).toEqual(h.needs);
    }
  });

  it('wash takes the blanket off, with and without sweaty; dryWalk keeps it', () => {
    for (const base of [calm({ blanket: true }), ridden({ blanket: true })]) {
      expect(startAftercare(base, 'wash').horse.blanket).toBe(false);
      expect(startAftercare(base, 'dryWalk').horse.blanket).toBe(true);
    }
  });

  it('rejects an unknown kind', () => {
    const h = ridden({ blanket: true });
    for (const kind of ['swim', '', undefined, null, 1]) {
      const out = startAftercare(h, kind);
      expect(out).toEqual({ horse: h, reaction: null, satisfied: null });
      expect(out.horse).toBe(h);
    }
  });
});

describe('setBlanket', () => {
  it('sets the blanket on and off with fitting reactions, with and without open needs', () => {
    for (const base of [calm(), ridden()]) {
      const on = setBlanket(base, true);
      expect(on.reaction).toBe('blanketOn');
      expect(on.horse.blanket).toBe(true);
      expect(on.satisfied).toBeNull();
      expect(on.horse.needs).toEqual(base.needs);
      const off = setBlanket(on.horse, false);
      expect(off.reaction).toBe('blanketOff');
      expect(off.horse.blanket).toBe(false);
    }
  });

  it('answers the same when the blanket already lies that way and returns the same horse', () => {
    const on = calm({ blanket: true });
    expect(setBlanket(on, true)).toEqual({ horse: on, reaction: 'blanketOn', satisfied: null });
    expect(setBlanket(on, true).horse).toBe(on);
    const off = calm();
    expect(setBlanket(off, false).horse).toBe(off);
    expect(setBlanket(off, false).reaction).toBe('blanketOff');
  });

  it('rejects a non-boolean', () => {
    const h = calm({ blanket: true });
    for (const value of [1, 'true', null, undefined]) {
      expect(setBlanket(h, value)).toEqual({ horse: h, reaction: null, satisfied: null });
    }
  });
});

// Every action once, as [label, function(horse) -> result].
const ACTIONS = [
  ...['hay', ...EXTRAS].map((food) => [`feed ${food}`, (h) => feed(h, food)]),
  ['water', water],
  ...PAIRS.flatMap(([tool, spot]) => [
    [`stroke ${tool}/${spot}`, (h) => groomStroke(h, tool, spot)],
    [`tap ${tool}/${spot}`, (h) => groomSpot(h, tool, spot)],
  ]),
  ['pet', pet],
  ['muckOut', muckOut],
  ['bedDown', bedDown],
  ['dryWalk', (h) => startAftercare(h, 'dryWalk')],
  ['wash', (h) => startAftercare(h, 'wash')],
  ['blanket on', (h) => setBlanket(h, true)],
  ['blanket off', (h) => setBlanket(h, false)],
];

describe('actions on a horse without open needs', () => {
  it('always answer from REACTIONS, leave needs alone and satisfy nothing (A41)', () => {
    for (const [label, act] of ACTIONS) {
      const h = calm();
      const out = act(h);
      expect(REACTIONS, label).toContain(out.reaction);
      expect(out.horse.needs, label).toEqual(h.needs);
      expect(out.satisfied, label).toBeNull();
    }
  });

  it('keep extras, box and blanket identical with and without open needs (A42)', () => {
    const sequence = ACTIONS.filter((_, i) => i % 3 === 0);
    for (const boxState of ['dirty', 'mucked', 'clean']) {
      for (const blanket of [false, true]) {
        let a = calm({ boxState, blanket });
        let b = ridden({ boxState, blanket });
        for (const [label, act] of sequence) {
          a = act(a).horse;
          b = act(b).horse;
          expect([a.extrasGiven, a.boxState, a.blanket], label).toEqual([
            b.extrasGiven,
            b.boxState,
            b.blanket,
          ]);
        }
      }
    }
  });

  it('keep the extras at the limit; a new ride frees it again (A17)', () => {
    const full = calm({ extrasGiven: 3 });
    for (const [label, act] of ACTIONS) expect(act(full).horse.extrasGiven, label).toBe(3);
    const nextRound = applyRideNeeds(full);
    expect(nextRound.extrasGiven).toBe(0);
    expect(feed(nextRound, 'treat').reaction).toBe('eats');
  });
});

describe('satisfied reports the need that was met', () => {
  it('names hunger, thirst, sweaty, grooming and otherwise null (A43)', () => {
    const h = ridden();
    expect(feed(h, 'hay').satisfied).toBe('hunger');
    expect(water(h).satisfied).toBe('thirst');
    expect(startAftercare(h, 'dryWalk').satisfied).toBe('sweaty');
    expect(startAftercare(h, 'wash').satisfied).toBe('sweaty');
    expect(groomSpot(tapAll(h, 16), ...PAIRS[16]).satisfied).toBe('grooming');
    const meeting = ['feed hay', 'water', 'dryWalk', 'wash'];
    for (const [label, act] of ACTIONS) {
      if (meeting.includes(label)) continue;
      expect(act(h).satisfied, label).toBeNull();
    }
  });
});

describe('isCared', () => {
  const finishers = {
    hunger: (h) => feed(h, 'hay'),
    thirst: (h) => water(h),
    sweaty: (h) => startAftercare(h, 'dryWalk'),
  };
  const permutations = (items) =>
    items.length <= 1
      ? [items]
      : items.flatMap((item, i) =>
          permutations([...items.slice(0, i), ...items.slice(i + 1)]).map((rest) => [
            item,
            ...rest,
          ]),
        );

  it('is true only for the action that meets the last need, in all 24 orders (A44)', () => {
    const orders = permutations(['hunger', 'thirst', 'grooming', 'sweaty']);
    expect(orders.length).toBe(24);
    for (const order of orders) {
      let h = ridden();
      order.forEach((need, index) => {
        if (need === 'grooming') {
          h = tapAll(h, 16);
          const last = groomSpot(h, ...PAIRS[16]);
          expect(isCared(last), order.join()).toBe(index === 3);
          expect(last.satisfied).toBe('grooming');
          h = last.horse;
        } else {
          const out = finishers[need](h);
          expect(isCared(out), order.join()).toBe(index === 3);
          h = out.horse;
        }
      });
      expect(hasOpenNeeds(h)).toBe(false);
    }
  });

  it('is true when sweaty is the last need, with either routine (A45)', () => {
    expect(isCared(startAftercare(only('sweaty'), 'dryWalk'))).toBe(true);
    expect(isCared(startAftercare(only('sweaty'), 'wash'))).toBe(true);
  });

  it('is never true for a horse without open needs (A46)', () => {
    for (const [label, act] of ACTIONS) expect(isCared(act(calm())), label).toBe(false);
  });

  it('does not depend on the box (A47)', () => {
    const out = feed(withNeeds(calm({ boxState: 'dirty' }), { hunger: true }), 'hay');
    expect(isCared(out)).toBe(true);
    expect(out.horse.boxState).toBe('dirty');
    for (const boxState of ['dirty', 'mucked', 'clean']) {
      expect(isCared(muckOut(calm({ boxState })))).toBe(false);
      expect(isCared(bedDown(calm({ boxState })))).toBe(false);
    }
  });

  it('is true exactly once per round of care (A48)', () => {
    let h = applyRideNeeds(ridden());
    let cared = 0;
    const record = (out) => {
      if (isCared(out)) cared++;
      h = out.horse;
    };
    record({ horse: h, satisfied: null });
    record(feed(h, 'hay'));
    record(water(h));
    h = applyRideNeeds(h);
    record(feed(h, 'hay'));
    record(water(h));
    record(startAftercare(h, 'wash'));
    for (const [tool, spot] of PAIRS) record(groomSpot(h, tool, spot));
    record(feed(h, 'hay'));
    record(water(h));
    expect(cared).toBe(1);
  });
});
