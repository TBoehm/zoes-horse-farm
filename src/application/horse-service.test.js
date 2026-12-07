import { describe, expect, it } from 'vitest';
import {
  answerName,
  appearanceOptions,
  displayName,
  isValidName,
  needsNamePrompt,
  rename,
  setAppearance,
  skipName,
} from './horse-service.js';
import { fakeStore } from '../../tests/support/test-ports.js';
import { createMoveInHorse, createStartHorse } from '../domain/stable/horse-record.js';

/** A store with the start horse given by `horse` and the name answer by `answered`. */
const storeOf = ({ horse = {}, answered = false, selectedBox = 1, horses = {} } = {}) =>
  fakeStore({
    stable: {
      horses: { 1: { ...createStartHorse(), ...horse }, ...horses },
      selectedBox,
      nameAnswered: answered,
    },
  });
const start = (store) => store.data.stable.horses[1];
const answered = (store) => store.data.stable.nameAnswered;

describe('answerName', () => {
  it('saves the trimmed name and marks the question as answered', () => {
    const store = storeOf();
    expect(answerName(store, '  Blitz  ')).toBe(true);
    expect(start(store).name).toBe('Blitz');
    expect(answered(store)).toBe(true);
  });

  it('accepts 1 to 16 characters only', () => {
    const store = storeOf();
    expect(answerName(store, 'A')).toBe(true);
    expect(answerName(store, 'x'.repeat(16))).toBe(true);
    expect(answerName(store, 'x'.repeat(17))).toBe(false);
    expect(start(store).name).toBe('x'.repeat(16));
  });

  it('rejects empty, blank and non-string input without saving', () => {
    const store = storeOf();
    expect(answerName(store, '')).toBe(false);
    expect(answerName(store, '   ')).toBe(false);
    expect(answerName(store, null)).toBe(false);
    expect(start(store).name).toBeNull();
    expect(answered(store)).toBe(false);
  });
});

describe('skipName', () => {
  it('keeps the default name but counts the question as answered', () => {
    const store = storeOf();
    skipName(store);
    expect(start(store).name).toBeNull();
    expect(answered(store)).toBe(true);
  });
});

describe('needsNamePrompt', () => {
  it('asks until the question was answered or skipped (rule 43)', () => {
    const store = storeOf();
    expect(needsNamePrompt(store)).toBe(true);
    skipName(store);
    expect(needsNamePrompt(store)).toBe(false);
  });

  it('does not ask again after an answer', () => {
    const store = storeOf();
    answerName(store, 'Blitz');
    expect(needsNamePrompt(store)).toBe(false);
  });

  it('counts an old save with a valid name but no answered flag as answered', () => {
    const store = storeOf({ horse: { name: 'Blitz' } });
    expect(needsNamePrompt(store)).toBe(false);
  });

  it('still asks when the saved name is not valid and the flag is missing', () => {
    expect(needsNamePrompt(storeOf({ horse: { name: '' } }))).toBe(true);
    expect(needsNamePrompt(storeOf())).toBe(true);
  });
});

describe('isValidName', () => {
  it('mirrors the name rule', () => {
    expect(isValidName('Blitz')).toBe(true);
    expect(isValidName('  ')).toBe(false);
    expect(isValidName('x'.repeat(17))).toBe(false);
  });
});

describe('rename', () => {
  it('saves a valid name', () => {
    const store = storeOf({ horse: { name: 'Blitz' }, answered: true });
    expect(rename(store, ' Sturm ')).toBe(true);
    expect(start(store).name).toBe('Sturm');
  });

  it('does not save an invalid name and keeps the last valid one', () => {
    const store = storeOf({ horse: { name: 'Blitz' }, answered: true });
    expect(rename(store, '')).toBe(false);
    expect(rename(store, 'x'.repeat(40))).toBe(false);
    expect(start(store).name).toBe('Blitz');
  });

  it('does not turn the language default name into a custom name', () => {
    const store = storeOf();
    expect(rename(store, 'Stern', { defaultName: 'Stern' })).toBe(true);
    expect(start(store).name).toBeNull();
    expect(answered(store)).toBe(true);
  });

  it('writes nothing when the name did not change', () => {
    const store = storeOf({ horse: { name: 'Blitz' }, answered: true });
    let changes = 0;
    store.onChange('stable', () => (changes += 1));
    rename(store, 'Blitz');
    expect(changes).toBe(0);
  });
});

describe('typing the language default name (one rule for the name prompt and renaming)', () => {
  const options = { defaultName: 'Stern' };
  const flows = {
    'name prompt': (store, input) => answerName(store, input, options),
    rename: (store, input) => rename(store, input, options),
  };

  for (const [flow, save] of Object.entries(flows)) {
    it(`${flow}: the default name stays "no custom name" but counts as answered`, () => {
      const store = storeOf();
      expect(save(store, ' Stern ')).toBe(true);
      expect(start(store).name).toBeNull();
      expect(answered(store)).toBe(true);
    });

    it(`${flow}: typing the default name over a custom name removes the custom name`, () => {
      const store = storeOf({ horse: { name: 'Blitz' }, answered: true });
      expect(save(store, 'Stern')).toBe(true);
      expect(start(store).name).toBeNull();
      expect(answered(store)).toBe(true);
    });

    it(`${flow}: any other name is a custom name`, () => {
      const store = storeOf();
      expect(save(store, 'Blitz')).toBe(true);
      expect(start(store).name).toBe('Blitz');
      expect(answered(store)).toBe(true);
    });
  }

  it('without a known default name every valid name is a custom name', () => {
    const store = storeOf();
    answerName(store, 'Stern');
    expect(start(store).name).toBe('Stern');
  });
});

describe('setAppearance', () => {
  it('saves coat and marking and returns the saved appearance', () => {
    const store = storeOf();
    expect(setAppearance(store, { coat: 'black', marking: 'blaze' })).toEqual({
      coat: 'black',
      marking: 'blaze',
    });
    expect(start(store)).toMatchObject({ coat: 'black', marking: 'blaze' });
  });

  it('changes only the given fields', () => {
    const store = storeOf({ horse: { coat: 'grey', marking: 'snip' } });
    expect(setAppearance(store, { coat: 'pinto' })).toEqual({ coat: 'pinto', marking: 'snip' });
  });

  it('saves the dun and palomino coats', () => {
    const store = storeOf();
    expect(setAppearance(store, { coat: 'dun' }).coat).toBe('dun');
    expect(start(store).coat).toBe('dun');
    expect(setAppearance(store, { coat: 'palomino' }).coat).toBe('palomino');
    expect(start(store).coat).toBe('palomino');
  });

  it('ignores values that are not part of the offered choices', () => {
    const store = storeOf({ horse: { coat: 'grey', marking: 'snip' } });
    expect(setAppearance(store, { coat: 'purple', marking: 'none' })).toEqual({
      coat: 'grey',
      marking: 'none',
    });
  });
});

describe('appearanceOptions', () => {
  it('offers the seven coats in order', () => {
    expect(appearanceOptions().coats).toEqual([
      'chestnut',
      'bay',
      'black',
      'grey',
      'pinto',
      'dun',
      'palomino',
    ]);
  });

  it('offers the two sizes horse and pony in order', () => {
    expect(appearanceOptions().sizes).toEqual(['horse', 'pony']);
  });

  it('returns a new sizes list on every call', () => {
    const first = appearanceOptions().sizes;
    first.push('giant');
    expect(appearanceOptions().sizes).toEqual(['horse', 'pony']);
  });

  it('offers the coats and markings of the horse domain', () => {
    const { coats, markings } = appearanceOptions();
    expect(coats).toContain('bay');
    expect(markings).toContain('star');
  });
});

describe('displayName', () => {
  it('shows the own name, else the language default name', () => {
    expect(displayName({ name: 'Blitz' }, 'Stern')).toBe('Blitz');
    expect(displayName({ name: null }, 'Stern')).toBe('Stern');
    expect(displayName(undefined, 'Stern')).toBe('Stern');
  });
});

describe('the horse service always works on box 1 (A31)', () => {
  const withBox3Selected = () => storeOf({ horses: { 3: createMoveInHorse(3) }, selectedBox: 3 });

  it('needsNamePrompt looks at box 1, not at the selected horse', () => {
    expect(needsNamePrompt(withBox3Selected())).toBe(true);
    const named = storeOf({
      horse: { name: 'Blitz' },
      horses: { 3: createMoveInHorse(3) },
      selectedBox: 3,
    });
    expect(needsNamePrompt(named)).toBe(false);
  });

  it('rename, answerName, skipName and setAppearance change box 1 only', () => {
    const store = withBox3Selected();
    const box3 = structuredClone(store.data.stable.horses[3]);
    answerName(store, 'Blitz');
    rename(store, 'Sturm');
    setAppearance(store, { coat: 'grey', marking: 'none' });
    skipName(store);
    expect(start(store)).toMatchObject({ name: 'Sturm', coat: 'grey', marking: 'none' });
    expect(store.data.stable.horses[3]).toEqual(box3);
    expect(store.data.stable.selectedBox).toBe(3);
  });

  it('a migrated save with its name answered does not ask again (A6, A7)', () => {
    expect(needsNamePrompt(storeOf({ answered: true }))).toBe(false);
  });
});
