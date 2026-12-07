import { describe, expect, it } from 'vitest';
import { COATS, MARKINGS, SIZES } from '../../../domain/horse/appearance.js';
import { BOXES } from '../../../domain/stable/boxes.js';
import { cleanName } from '../../../domain/horse/horse-name.js';
import { STRING_AREAS } from './index.js';
import strings from './stable.js';

const all = (lang) => Object.assign({}, ...STRING_AREAS.map((a) => a[lang]));

describe('stable texts (STA-001)', () => {
  it('de and en have the same keys', () => {
    expect(Object.keys(strings.en).sort()).toEqual(Object.keys(strings.de).sort());
  });

  it('has the 11 texts of this step', () => {
    expect(Object.keys(strings.de)).toEqual(
      expect.arrayContaining([
        'coat.dun',
        'coat.palomino',
        'size.horse',
        'size.pony',
        'horse.default.box2',
        'horse.default.box3',
        'horse.default.box4',
        'horse.default.box5',
        'horse.default.box6',
        'horse.default.box7',
        'horse.default.box8',
      ]),
    );
  });

  it('coat and size names', () => {
    expect([strings.de['coat.dun'], strings.de['coat.palomino']]).toEqual(['Falbe', 'Palomino']);
    expect([strings.en['coat.dun'], strings.en['coat.palomino']]).toEqual(['Dun', 'Palomino']);
    expect([strings.de['size.horse'], strings.de['size.pony']]).toEqual(['Pferd', 'Pony']);
    expect([strings.en['size.horse'], strings.en['size.pony']]).toEqual(['Horse', 'Pony']);
  });

  it('default names of boxes 2 to 8', () => {
    const keys = [2, 3, 4, 5, 6, 7, 8].map((n) => `horse.default.box${n}`);
    expect(keys.map((k) => strings.de[k])).toEqual([
      'Sonne',
      'Komet',
      'Wolke',
      'Keks',
      'Flamme',
      'Karamell',
      'Luna',
    ]);
    expect(keys.map((k) => strings.en[k])).toEqual([
      'Sunny',
      'Comet',
      'Cloud',
      'Cookie',
      'Flame',
      'Caramel',
      'Luna',
    ]);
  });

  it('every coat, marking and size has a text in both languages', () => {
    for (const lang of ['de', 'en']) {
      const texts = all(lang);
      for (const coat of COATS) expect(texts[`coat.${coat}`], `${lang} coat.${coat}`).toBeTruthy();
      for (const m of MARKINGS) expect(texts[`marking.${m}`], `${lang} marking.${m}`).toBeTruthy();
      for (const s of SIZES) expect(texts[`size.${s}`], `${lang} size.${s}`).toBeTruthy();
    }
  });

  it('every default name is a valid horse name', () => {
    for (const lang of ['de', 'en']) {
      for (const [key, text] of Object.entries(strings[lang])) {
        if (key.startsWith('horse.default.')) expect(cleanName(text), `${lang} ${key}`).toBe(text);
      }
    }
  });

  it('every box has a default name text in both languages', () => {
    for (const lang of ['de', 'en']) {
      const texts = all(lang);
      for (const { box, defaults } of BOXES) {
        expect(texts[defaults.nameKey], `${lang} box ${box}`).toBeTruthy();
      }
    }
  });

  it('the default names of the eight boxes (rule 27)', () => {
    const names = (lang) => BOXES.map((b) => all(lang)[b.defaults.nameKey]);
    expect(names('de')).toEqual([
      'Blitz',
      'Sonne',
      'Komet',
      'Wolke',
      'Keks',
      'Flamme',
      'Karamell',
      'Luna',
    ]);
    expect(names('en')).toEqual([
      'Flash',
      'Sunny',
      'Comet',
      'Cloud',
      'Cookie',
      'Flame',
      'Caramel',
      'Luna',
    ]);
  });
});

describe('stable screen texts (STA-016a)', () => {
  const keys = (lang) => Object.keys(strings[lang]);
  const ACTIONS = ['feed', 'groom', 'pet', 'box', 'afterRide', 'looks', 'ride'];
  const NEEDS = ['hunger', 'thirst', 'grooming', 'sweaty'];

  it('has the menu entry, the loading text and the arrow labels', () => {
    for (const key of [
      'menu.stable',
      'stable.loading',
      'stable.prevBox',
      'stable.nextBox',
      'stable.prevHorse',
      'stable.nextHorse',
    ]) {
      expect(strings.de[key], key).toBeTruthy();
      expect(strings.en[key], key).toBeTruthy();
    }
    expect([strings.de['menu.stable'], strings.en['menu.stable']]).toEqual(['Stall', 'Stable']);
  });

  it('has a text for each of the seven actions, four needs and three conditions', () => {
    for (const lang of ['de', 'en']) {
      for (const a of ACTIONS) expect(strings[lang][`stable.action.${a}`], a).toBeTruthy();
      for (const n of NEEDS) expect(strings[lang][`stable.need.${n}`], n).toBeTruthy();
      for (const c of ['course', 'badges', 'cared']) {
        expect(strings[lang][`stable.free.${c}`], c).toContain('{n}');
      }
    }
  });

  it('no stable text is urgent, sad or reproachful (rule 15): no "!" except the friendly bubble', () => {
    for (const lang of ['de', 'en']) {
      for (const key of keys(lang)) {
        if (!key.startsWith('stable.') || key === 'stable.bubble.enjoysPet') continue;
        expect(strings[lang][key], `${lang} ${key}`).not.toContain('!');
      }
    }
  });

  it('the editor texts replace the ones of "My horse"', () => {
    expect(strings.de['stable.editor.marking']).toBe('Kopfabzeichen');
    expect(strings.en['stable.editor.coat']).toBe('Coat');
  });
});
