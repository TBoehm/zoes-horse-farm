import { describe, expect, it } from 'vitest';
import { getSections, migrateSave, SAVE_VERSION } from './save-schema.js';
import { sanitizeStable, stableDefaults } from './stable-schema.js';
import { createMoveInHorse, createStartHorse } from '../domain/stable/horse-record.js';

const base = () => stableDefaults();

describe('stableDefaults', () => {
  it('is exactly the start horse in box 1 and a fresh counter', () => {
    expect(stableDefaults()).toEqual({
      horses: { 1: createStartHorse() },
      selectedBox: 1,
      caredCount: 0,
      metBoxes: [],
      nameAnswered: false,
    });
    expect(stableDefaults().horses[1]).toMatchObject({
      name: null,
      size: 'horse',
      coat: 'bay',
      marking: 'star',
    });
  });

  it('returns a new object every time', () => {
    expect(stableDefaults()).not.toBe(stableDefaults());
    expect(stableDefaults().horses).not.toBe(stableDefaults().horses);
  });
});

describe('sanitizeStable', () => {
  it('turns anything that is not an object into the defaults', () => {
    for (const raw of [undefined, null, 5, 'x', [1, 2]]) {
      expect(sanitizeStable(raw)).toEqual(stableDefaults());
    }
  });

  it('keeps a valid area as it is', () => {
    const valid = {
      ...base(),
      horses: { 1: createStartHorse({ name: 'Blitz' }), 3: createMoveInHorse(3) },
      selectedBox: 3,
      caredCount: 7,
      metBoxes: [3],
      nameAnswered: true,
    };
    expect(sanitizeStable(valid)).toEqual(valid);
    expect(sanitizeStable(valid)).not.toBe(valid);
  });

  it('keeps unknown fields in the area, in a horse and in its needs', () => {
    const raw = base();
    raw.future = { a: 1 };
    raw.horses[1].mood = 'happy';
    raw.horses[1].needs.future = 3;
    const out = sanitizeStable(raw);
    expect(out.future).toEqual({ a: 1 });
    expect(out.horses[1].mood).toBe('happy');
    expect(out.horses[1].needs.future).toBe(3);
  });

  describe('horses', () => {
    it.each([
      ['missing', undefined],
      ['null', null],
      ['a list', [1, 2]],
      ['a text', 'x'],
    ])('%s: box 1 comes back from the defaults', (_label, horses) => {
      const out = sanitizeStable({ ...base(), horses });
      expect(out.horses).toEqual({ 1: createStartHorse() });
    });

    it('box 1 missing or unreadable: start horse, but readable fields stay', () => {
      expect(sanitizeStable({ ...base(), horses: { 1: 'x' } }).horses[1]).toEqual(
        createStartHorse(),
      );
      const out = sanitizeStable({ ...base(), horses: { 1: { name: 'Blitz', coat: 'purple' } } });
      expect(out.horses[1]).toMatchObject({ name: 'Blitz', coat: 'bay', size: 'horse' });
    });

    it('the concentrate feed is kept as true, and every other value reads as none (R47)', () => {
      const horses = (boost) => ({ ...base(), horses: { 1: { ...createStartHorse(), boost } } });
      expect(sanitizeStable(horses(true)).horses[1].boost).toBe(true);
      for (const boost of [false, undefined, 'true', 1, null]) {
        expect(sanitizeStable(horses(boost)).horses[1].boost).toBe(false);
      }
      const out = sanitizeStable({ ...base(), horses: { 1: createStartHorse(), 2: {} } });
      expect(out.horses[2].boost).toBe(false);
    });

    it('the place is kept as pasture, and every other value reads as box (R43)', () => {
      const horses = (place) => ({ ...base(), horses: { 1: { ...createStartHorse(), place } } });
      expect(sanitizeStable(horses('pasture')).horses[1].place).toBe('pasture');
      for (const place of ['box', undefined, 'garden', 1, null, true]) {
        expect(sanitizeStable(horses(place)).horses[1].place).toBe('box');
      }
      // a stable saved before the pasture existed has horses without a place
      const old = { ...createStartHorse() };
      delete old.place;
      expect(
        sanitizeStable({ ...base(), horses: { 1: old, 2: { coat: 'grey' } } }).horses,
      ).toMatchObject({
        1: { place: 'box' },
        2: { place: 'box' },
      });
    });

    it('boxes 2-8 are cleaned when they are objects and dropped otherwise', () => {
      const out = sanitizeStable({
        ...base(),
        horses: { 1: createStartHorse(), 2: { coat: 'x' }, 3: 'x', 4: null, 5: [1] },
      });
      expect(Object.keys(out.horses).sort()).toEqual(['1', '2']);
      expect(out.horses[2]).toMatchObject({ size: 'pony', coat: 'palomino' });
    });

    it('keys outside 1-8 stay untouched but never count as a horse', () => {
      const out = sanitizeStable({
        ...base(),
        horses: { 1: createStartHorse(), 9: { keep: true }, x: 5 },
        selectedBox: 9,
        metBoxes: [9],
      });
      expect(out.horses[9]).toEqual({ keep: true });
      expect(out.horses.x).toBe(5);
      expect(out.selectedBox).toBe(1);
      expect(out.metBoxes).toEqual([]);
    });
  });

  describe('selectedBox', () => {
    it.each([
      ['a free box', 5],
      ['0', 0],
      ['9', 9],
      ['a text', '3'],
      ['a fraction', 1.5],
      ['null', null],
      ['missing', undefined],
    ])('%s becomes box 1', (_label, selectedBox) => {
      const raw = { ...base(), horses: { 1: createStartHorse(), 3: createMoveInHorse(3) } };
      expect(sanitizeStable({ ...raw, selectedBox }).selectedBox).toBe(1);
    });

    it('keeps an occupied box', () => {
      const raw = { ...base(), horses: { 1: createStartHorse(), 3: createMoveInHorse(3) } };
      expect(sanitizeStable({ ...raw, selectedBox: 3 }).selectedBox).toBe(3);
    });
  });

  describe('caredCount', () => {
    it.each([
      [4, 4],
      [4.9, 4],
      [0, 0],
      [-1, 0],
      [NaN, 0],
      [Infinity, 0],
      ['4', 0],
      [null, 0],
      [undefined, 0],
    ])('%s becomes %s', (input, expected) => {
      expect(sanitizeStable({ ...base(), caredCount: input }).caredCount).toBe(expected);
    });
  });

  describe('metBoxes', () => {
    const withHorses = (...boxes) => ({
      ...base(),
      horses: {
        1: createStartHorse(),
        ...Object.fromEntries(boxes.map((b) => [b, createMoveInHorse(b)])),
      },
    });

    it('keeps only integers 2-8, sorted and unique', () => {
      const out = sanitizeStable({ ...base(), metBoxes: [8, 3, 3, 1, 9, 2.5, '4', null, 0] });
      expect(out.metBoxes).toEqual([3, 8]);
    });

    it('adds every occupied box from 2 up (A23)', () => {
      const out = sanitizeStable({ ...withHorses(4, 6), metBoxes: [3] });
      expect(out.metBoxes).toEqual([3, 4, 6]);
    });

    it('a list that is no array counts as empty, occupied boxes still count', () => {
      expect(sanitizeStable({ ...withHorses(4), metBoxes: 'x' }).metBoxes).toEqual([4]);
      expect(sanitizeStable({ ...base(), metBoxes: { 3: true } }).metBoxes).toEqual([]);
    });
  });

  describe('nameAnswered', () => {
    it.each([
      [true, true],
      [false, false],
      ['true', false],
      [1, false],
      [null, false],
      [undefined, false],
    ])('%s becomes %s', (input, expected) => {
      expect(sanitizeStable({ ...base(), nameAnswered: input }).nameAnswered).toBe(expected);
    });
  });

  it('does not change its input', () => {
    const raw = { ...base(), metBoxes: [3], horses: { 1: {}, 4: { coat: 'x' } } };
    const copy = structuredClone(raw);
    sanitizeStable(raw);
    expect(raw).toEqual(copy);
  });
});

describe('registration', () => {
  it('registers the stable area with the defaults and the sanitizer', () => {
    const section = getSections().get('stable');
    expect(section.defaults({})).toEqual(stableDefaults());
    expect(section.sanitize({ caredCount: -4 }, {})).toMatchObject({ caredCount: 0 });
  });

  it('adds the stableHelpSeen settings field (false by default, only booleans kept)', () => {
    const settings = getSections().get('settings');
    expect(settings.defaults({ defaultLang: 'en' }).stableHelpSeen).toBe(false);
    expect(settings.sanitize({ stableHelpSeen: true }, {}).stableHelpSeen).toBe(true);
    expect(settings.sanitize({ stableHelpSeen: 'yes' }, {}).stableHelpSeen).toBe(false);
  });
});

describe('migration to version 2', () => {
  const v1 = (horse, extra = {}) => ({ version: 1, horse, progress: { unlocked: 3 }, ...extra });

  it('makes the horse of a version 1 save the start horse in box 1 (A1-A3)', () => {
    const out = migrateSave(
      v1({ name: 'Blitz', coat: 'black', marking: 'snip', nameAnswered: true }),
    );
    expect(out.version).toBe(SAVE_VERSION);
    expect(out.stable).toEqual({
      horses: {
        1: {
          name: 'Blitz',
          size: 'horse',
          coat: 'black',
          marking: 'snip',
          needs: { hunger: false, thirst: false, sweaty: false, grooming: null },
          extrasGiven: 0,
          boxState: 'clean',
          blanket: false,
          boost: false,
          place: 'box',
        },
      },
      selectedBox: 1,
      caredCount: 0,
      metBoxes: [],
      nameAnswered: true,
    });
  });

  it.each(['dun', 'palomino'])('takes over the %s coat', (coat) => {
    expect(migrateSave(v1({ coat })).stable.horses[1].coat).toBe(coat);
  });

  it('a name that is not readable becomes "no own name"; a missing flag becomes false', () => {
    const out = migrateSave(v1({ name: '   ', coat: 'bay', marking: 'star' }));
    expect(out.stable.horses[1].name).toBeNull();
    expect(out.stable.nameAnswered).toBe(false);
  });

  it('nameAnswered is only taken over when it is exactly true', () => {
    expect(migrateSave(v1({ nameAnswered: 'yes' })).stable.nameAnswered).toBe(false);
    expect(migrateSave(v1({ name: 'Blitz' })).stable.nameAnswered).toBe(false);
  });

  it('keeps raw.horse, the progress and unknown sections as they were', () => {
    const horse = { name: 'Blitz', coat: 'grey', marking: 'none', nameAnswered: true, extra: 1 };
    const raw = v1(horse, { other: { a: 1 } });
    const copy = structuredClone(raw);
    const out = migrateSave(raw);
    expect(out.horse).toEqual(horse);
    expect(out.progress).toEqual(raw.progress);
    expect(out.other).toEqual({ a: 1 });
    expect(raw).toEqual(copy);
  });

  it('does nothing without a horse object', () => {
    for (const horse of [undefined, null, 'x', [1]]) {
      const out = migrateSave({ version: 1, horse });
      expect(out.stable).toBeUndefined();
      expect(out.version).toBe(SAVE_VERSION);
    }
  });

  it('keeps an existing stable area', () => {
    const stable = { caredCount: 9 };
    const out = migrateSave({ version: 1, horse: { name: 'Blitz' }, stable });
    expect(out.stable).toEqual(stable);
  });

  it('applied twice it changes nothing', () => {
    const once = migrateSave(v1({ name: 'Blitz', nameAnswered: true }));
    expect(migrateSave({ ...once, version: 1 })).toEqual(once);
    expect(migrateSave(once)).toEqual(once);
  });

  it('the migrated start horse has no concentrate feed, whatever the old save holds (R3)', () => {
    const out = migrateSave(v1({ name: 'Blitz', boost: true }));
    expect(out.stable.horses[1].boost).toBe(false);
  });

  it('the migrated start horse stands in its box, whatever the old save holds (R3, R43)', () => {
    const out = migrateSave(v1({ name: 'Blitz', place: 'pasture' }));
    expect(out.stable.horses[1].place).toBe('box');
  });

  it('does not migrate a save that is already version 2', () => {
    const out = migrateSave({ version: 2, horse: { name: 'Blitz' } });
    expect(out.stable).toBeUndefined();
  });
});
