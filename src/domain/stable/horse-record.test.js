import { describe, expect, it } from 'vitest';
import { TUNING } from '../sim/tuning.js';
import { BOXES } from './boxes.js';
import { SPOTS, TOOL_SPOTS, TOOLS } from './grooming.js';
import {
  createMoveInHorse,
  createStartHorse,
  freshGrooming,
  groomingAfterTools,
  hasOpenNeeds,
  NEEDS,
  openNeeds,
  PLACES,
  sanitizeHorse,
} from './horse-record.js';

const calmNeeds = { hunger: false, thirst: false, sweaty: false, grooming: null };

describe('NEEDS', () => {
  it('lists the four needs in order and is frozen', () => {
    expect(NEEDS).toEqual(['hunger', 'thirst', 'grooming', 'sweaty']);
    expect(Object.isFrozen(NEEDS)).toBe(true);
  });
});

describe('freshGrooming', () => {
  it('has every tool with every one of its spots at 0 strokes (17 pairs)', () => {
    const g = freshGrooming();
    expect(Object.keys(g)).toEqual([...TOOLS]);
    let pairs = 0;
    for (const tool of TOOLS) {
      expect(Object.keys(g[tool])).toEqual([...TOOL_SPOTS[tool]]);
      for (const spot of TOOL_SPOTS[tool]) {
        expect(g[tool][spot]).toBe(0);
        pairs++;
      }
    }
    expect(pairs).toBe(17);
    expect(SPOTS.length).toBe(14);
  });

  it('returns a new, mutable object each time', () => {
    const a = freshGrooming();
    expect(Object.isFrozen(a)).toBe(false);
    a.curry.croup = 2;
    expect(freshGrooming().curry.croup).toBe(0);
    expect(freshGrooming()).not.toBe(freshGrooming());
  });
});

describe('groomingAfterTools', () => {
  it('has all strokes in the spots of the first n tools and none in the others', () => {
    const g = groomingAfterTools(2, 3);
    for (const [index, tool] of TOOLS.entries()) {
      for (const spot of TOOL_SPOTS[tool])
        expect(g[tool][spot], `${tool} ${spot}`).toBe(index < 2 ? 3 : 0);
    }
  });

  it('is fresh for 0 (or fewer) tools and complete for all (or more) tools', () => {
    expect(groomingAfterTools(0, 3)).toEqual(freshGrooming());
    expect(groomingAfterTools(-4, 3)).toEqual(freshGrooming());
    const all = groomingAfterTools(TOOLS.length + 5, 3);
    for (const tool of TOOLS) for (const spot of TOOL_SPOTS[tool]) expect(all[tool][spot]).toBe(3);
  });

  it('returns a new object each time', () => {
    expect(groomingAfterTools(1, 3)).not.toBe(groomingAfterTools(1, 3));
  });
});

describe('createStartHorse', () => {
  const defaults = {
    name: null,
    size: 'horse',
    coat: 'bay',
    marking: 'star',
    needs: calmNeeds,
    extrasGiven: 0,
    boxState: 'clean',
    blanket: false,
    boost: false,
    place: 'box',
  };

  it('creates the default start horse without a source', () => {
    expect(createStartHorse()).toEqual(defaults);
    expect(createStartHorse(null)).toEqual(defaults);
    expect(createStartHorse('x')).toEqual(defaults);
    expect(openNeeds(createStartHorse())).toEqual([]);
  });

  it('takes name, coat and marking from a valid source', () => {
    expect(createStartHorse({ name: 'Bella', coat: 'grey', marking: 'snip' })).toEqual({
      ...defaults,
      name: 'Bella',
      coat: 'grey',
      marking: 'snip',
    });
  });

  it('falls back per field when a value is invalid', () => {
    expect(createStartHorse({ name: '  Bella ', coat: 'blue', marking: 'x' })).toEqual(defaults);
    expect(createStartHorse({ name: '', coat: 'grey' })).toEqual({ ...defaults, coat: 'grey' });
    expect(createStartHorse({ name: 'a'.repeat(17) }).name).toBeNull();
    expect(createStartHorse({ name: 5 }).name).toBeNull();
    expect(createStartHorse({ marking: 'blaze', coat: 7 })).toEqual({
      ...defaults,
      marking: 'blaze',
    });
  });

  it('always has size horse and ignores other source fields', () => {
    const horse = createStartHorse({ size: 'pony', nameAnswered: true, name: 'Bella' });
    expect(horse.size).toBe('horse');
    expect(horse).not.toHaveProperty('nameAnswered');
  });
});

describe('createMoveInHorse', () => {
  it('uses the defaults of each box without a name key', () => {
    for (const { box, defaults } of BOXES.slice(1)) {
      const horse = createMoveInHorse(box);
      expect(horse).toEqual({
        name: null,
        size: defaults.size,
        coat: defaults.coat,
        marking: defaults.marking,
        needs: calmNeeds,
        extrasGiven: 0,
        boxState: 'clean',
        blanket: false,
        boost: false,
        place: 'box',
      });
      expect(horse).not.toHaveProperty('nameKey');
    }
  });

  it('equals the start horse for box 1', () => {
    expect(createMoveInHorse(1)).toEqual(createStartHorse());
  });

  it('returns null outside 1..8 and for non-integers', () => {
    for (const box of [0, 9, 2.5, '2', null, undefined, NaN, -1]) {
      expect(createMoveInHorse(box)).toBeNull();
    }
  });
});

describe('openNeeds / hasOpenNeeds', () => {
  const horse = (needs, extra = {}) => ({ ...createStartHorse(), needs, ...extra });

  it('lists nothing for a calm horse', () => {
    expect(openNeeds(horse(calmNeeds))).toEqual([]);
    expect(hasOpenNeeds(horse(calmNeeds))).toBe(false);
  });

  it('lists all four in NEEDS order', () => {
    const all = horse({ hunger: true, thirst: true, sweaty: true, grooming: freshGrooming() });
    expect(openNeeds(all)).toEqual(['hunger', 'thirst', 'grooming', 'sweaty']);
    expect(hasOpenNeeds(all)).toBe(true);
  });

  it('lists single needs', () => {
    expect(openNeeds(horse({ ...calmNeeds, thirst: true }))).toEqual(['thirst']);
    expect(openNeeds(horse({ ...calmNeeds, sweaty: true }))).toEqual(['sweaty']);
    expect(openNeeds(horse({ ...calmNeeds, grooming: freshGrooming() }))).toEqual(['grooming']);
  });

  it('never counts box state, extras, blanket or concentrate feed', () => {
    for (const boxState of ['dirty', 'mucked', 'clean']) {
      const h = horse(calmNeeds, { boxState, extrasGiven: 3, blanket: true, boost: true });
      expect(openNeeds(h)).toEqual([]);
      expect(hasOpenNeeds(h)).toBe(false);
    }
  });
});

describe('sanitizeHorse', () => {
  const box2 = BOXES[1].defaults;
  const valid = {
    name: 'Bella',
    size: 'pony',
    coat: 'grey',
    marking: 'blaze',
    needs: { hunger: true, thirst: false, sweaty: true, grooming: null },
    extrasGiven: 2,
    boxState: 'mucked',
    blanket: true,
    boost: true,
    place: 'pasture',
  };

  it('returns a valid horse unchanged in content, as a new object', () => {
    const out = sanitizeHorse(valid, 2);
    expect(out).toEqual(valid);
    expect(out).not.toBe(valid);
    expect(out.needs).not.toBe(valid.needs);
  });

  it('does not change its input', () => {
    const raw = structuredClone({
      ...valid,
      needs: { ...valid.needs, grooming: { curry: { croup: 9 } } },
    });
    const copy = structuredClone(raw);
    sanitizeHorse(raw, 2);
    expect(raw).toEqual(copy);
  });

  it('returns the move-in horse when raw is not an object', () => {
    for (const raw of [undefined, null, 5, 'x', [], true]) {
      expect(sanitizeHorse(raw, 3)).toEqual(createMoveInHorse(3));
    }
  });

  it('uses box 1 for an invalid box', () => {
    expect(sanitizeHorse(null, 0)).toEqual(createMoveInHorse(1));
    expect(sanitizeHorse({}, 99)).toEqual(createMoveInHorse(1));
    expect(sanitizeHorse({}, '2')).toEqual(createMoveInHorse(1));
  });

  it('falls back per field to the defaults of the box', () => {
    const out = sanitizeHorse(
      {
        name: '',
        size: 'cow',
        coat: 'blue',
        marking: 'x',
        boxState: 'wet',
        blanket: 'yes',
        boost: 'yes',
      },
      2,
    );
    expect(out).toEqual({ ...createMoveInHorse(2), name: null });
    expect(out.size).toBe(box2.size);
    expect(out.coat).toBe(box2.coat);
    expect(out.marking).toBe(box2.marking);
  });

  it('keeps the concentrate feed only as the boolean true; everything else is none (R47)', () => {
    expect(sanitizeHorse({ boost: true }, 1).boost).toBe(true);
    expect(sanitizeHorse({ boost: false }, 1).boost).toBe(false);
    for (const boost of [undefined, null, 1, 'true', {}, []]) {
      expect(sanitizeHorse({ boost }, 1).boost).toBe(false);
    }
    expect(sanitizeHorse({}, 3).boost).toBe(false);
  });

  it('a start horse with a source, a new horse and a move-in horse have no concentrate feed (R3, R27)', () => {
    expect(createStartHorse({ name: 'Bella', boost: true }).boost).toBe(false);
    for (const { box } of BOXES) expect(createMoveInHorse(box).boost).toBe(false);
  });

  it('keeps the place box or pasture; every other value reads as box (R43)', () => {
    expect(PLACES).toEqual(['box', 'pasture']);
    expect(sanitizeHorse({ place: 'pasture' }, 1).place).toBe('pasture');
    expect(sanitizeHorse({ place: 'box' }, 1).place).toBe('box');
    for (const place of [undefined, null, 1, 'Pasture', 'outside', {}, [], true]) {
      expect(sanitizeHorse({ place }, 1).place).toBe('box');
    }
    // a save from before the pasture has no place at all
    expect(sanitizeHorse({ name: 'Bella' }, 1).place).toBe('box');
    expect(sanitizeHorse('x', 4).place).toBe('box');
  });

  it('the start horse and every new or move-in horse stand in their box (R3, R27, R43)', () => {
    expect(createStartHorse({ name: 'Bella', place: 'pasture' }).place).toBe('box');
    for (const { box } of BOXES) expect(createMoveInHorse(box).place).toBe('box');
  });

  it('keeps a readable name only when it is already clean', () => {
    expect(sanitizeHorse({ name: 'Bella' }, 1).name).toBe('Bella');
    expect(sanitizeHorse({ name: ' Bella' }, 1).name).toBeNull();
    expect(sanitizeHorse({ name: 'a'.repeat(17) }, 1).name).toBeNull();
    expect(sanitizeHorse({ name: 3 }, 1).name).toBeNull();
  });

  it('treats a missing or non-object needs as nothing open', () => {
    for (const needs of [undefined, null, 4, 'x', []]) {
      expect(sanitizeHorse({ needs }, 1).needs).toEqual(calmNeeds);
    }
  });

  it('keeps only boolean needs; everything else is false', () => {
    const out = sanitizeHorse({ needs: { hunger: 'yes', thirst: 1, sweaty: true } }, 1);
    expect(out.needs).toEqual({ hunger: false, thirst: false, sweaty: true, grooming: null });
  });

  it('limits extrasGiven to 0..extrasLimit (floored; invalid = 0)', () => {
    const extras = (value, tuning) => sanitizeHorse({ extrasGiven: value }, 1, tuning).extrasGiven;
    expect(extras(7)).toBe(3);
    expect(extras(-2)).toBe(0);
    expect(extras(1.7)).toBe(1);
    expect(extras('2')).toBe(0);
    expect(extras(NaN)).toBe(0);
    expect(extras(Infinity)).toBe(0);
    expect(extras(undefined)).toBe(0);
    expect(extras(7, { extrasLimit: 2, strokesPerSpot: 2 })).toBe(2);
  });

  it('keeps unknown fields of the horse and of needs', () => {
    const out = sanitizeHorse({ future: { a: 1 }, needs: { mood: 'happy', hunger: true } }, 1);
    expect(out.future).toEqual({ a: 1 });
    expect(out.needs.mood).toBe('happy');
    expect(out.needs.hunger).toBe(true);
  });

  describe('grooming', () => {
    const groomingOf = (grooming, tuning) =>
      sanitizeHorse({ needs: { grooming } }, 1, tuning).needs.grooming;

    it('keeps null', () => {
      expect(groomingOf(null)).toBeNull();
    });

    it('turns every other type into null', () => {
      for (const g of [undefined, 3, 'x', [], true, false]) expect(groomingOf(g)).toBeNull();
    });

    it('builds the full form, keeps only known pairs and clamps the values', () => {
      const out = groomingOf({
        curry: { neckShoulder: 9, backBelly: -1, croup: 1.9, head: 3, mane: 'x' },
        wing: { head: 3 },
        dandy: 5,
      });
      expect(out).not.toBeNull();
      expect(Object.keys(out)).toEqual([...TOOLS]);
      expect(out.curry).toEqual({ neckShoulder: 3, backBelly: 0, croup: 1 });
      expect(out.dandy).toEqual({ legFL: 0, legFR: 0, legHL: 0, legHR: 0 });
      expect(out).not.toHaveProperty('wing');
    });

    it('turns complete progress into null', () => {
      const all = freshGrooming();
      for (const tool of TOOLS) for (const s of TOOL_SPOTS[tool]) all[tool][s] = 99;
      expect(groomingOf(all)).toBeNull();
    });

    it('keeps incomplete progress open', () => {
      const almost = freshGrooming();
      for (const tool of TOOLS) for (const s of TOOL_SPOTS[tool]) almost[tool][s] = 3;
      almost.hoofPick.hoofHR = 2;
      expect(groomingOf(almost).hoofPick.hoofHR).toBe(2);
    });

    it('honours strokesPerSpot 2', () => {
      const tuning = { extrasLimit: 3, strokesPerSpot: 2 };
      expect(groomingOf({ curry: { croup: 5 } }, tuning).curry.croup).toBe(2);
      const all = freshGrooming();
      for (const tool of TOOLS) for (const s of TOOL_SPOTS[tool]) all[tool][s] = 2;
      expect(groomingOf(all, tuning)).toBeNull();
    });

    it('defaults to TUNING.stable', () => {
      expect(TUNING.stable.strokesPerSpot).toBe(3);
    });
  });
});
