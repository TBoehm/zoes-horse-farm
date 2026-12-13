import { describe, expect, it } from 'vitest';
import { STRING_AREAS } from '../i18n/index.js';
import { ICON_IDS } from './stable/stable-icons.js';
import {
  defaultHelpMode,
  HELP_MODES,
  KEYBOARD_ROWS,
  rowsFor,
  STABLE_KEYBOARD_ROWS,
  STABLE_TOUCH_ROWS,
  TOUCH_ROWS,
} from './help-content.js';

const de = Object.assign({}, ...STRING_AREAS.map((a) => a.de));
const en = Object.assign({}, ...STRING_AREAS.map((a) => a.en));

const labels = (rows) => rows.flatMap((r) => r.keys.flat().map((k) => k.label ?? k.labelKey));
const textKeys = (rows) =>
  rows.flatMap((r) => [
    r.textKey,
    ...(r.keys ?? []).flat().flatMap((k) => (k.labelKey ? [k.labelKey] : [])),
    ...(r.glyphs ?? []).flatMap((g) => [g.labelKey, g.nameKey].filter(Boolean)),
  ]);

describe('controls help content', () => {
  it('keyboard: every key of rule 8 is there', () => {
    expect(labels(KEYBOARD_ROWS)).toEqual(
      expect.arrayContaining(['W', 'S', 'A', 'D', '↑', '↓', '←', '→', 'Shift', 'C', 'Esc']),
    );
    expect(labels(KEYBOARD_ROWS)).toContain('help.key.space');
  });

  it('touch: joystick, canter, jump, camera and pause', () => {
    const kinds = TOUCH_ROWS.flatMap((r) => r.glyphs.map((g) => g.kind));
    expect(kinds).toEqual(expect.arrayContaining(['stick', 'gallop', 'jump', 'small']));
    const symbols = TOUCH_ROWS.flatMap((r) => r.glyphs.map((g) => g.symbol));
    expect(symbols).toEqual(expect.arrayContaining(['🎥', '❚❚']));
  });

  it('row ids are unique within a mode', () => {
    for (const rows of [KEYBOARD_ROWS, TOUCH_ROWS]) {
      expect(new Set(rows.map((r) => r.id)).size).toBe(rows.length);
    }
  });

  it('every text has a German and an English translation', () => {
    for (const key of [...textKeys(KEYBOARD_ROWS), ...textKeys(TOUCH_ROWS)]) {
      expect(de, key).toHaveProperty([key]);
      expect(en, key).toHaveProperty([key]);
    }
  });

  it('preselects the mode of the current input and offers both modes', () => {
    expect(defaultHelpMode(true)).toBe('touch');
    expect(defaultHelpMode(false)).toBe('keyboard');
    expect(HELP_MODES).toEqual(['keyboard', 'touch']);
    expect(rowsFor('touch')).toBe(TOUCH_ROWS);
    expect(rowsFor('keyboard')).toBe(KEYBOARD_ROWS);
  });
});

describe('stable help content (STA-023)', () => {
  const ids = (rows) => rows.map((r) => r.id);
  const keyLabels = (row) => (row.keys ?? []).flat().map((k) => k.label);

  it('both input types explain the same ten topics in order', () => {
    const topics = [
      'boxes',
      'open',
      'items',
      'orbit',
      'pet',
      'ride',
      'tackUp',
      'feedStand',
      'pasture',
      'bringIn',
      'rolling',
    ];
    expect(ids(STABLE_KEYBOARD_ROWS)).toEqual(topics);
    expect(ids(STABLE_TOUCH_ROWS)).toEqual(topics);
  });

  it('every symbol is a stable icon', () => {
    for (const row of [...STABLE_KEYBOARD_ROWS, ...STABLE_TOUCH_ROWS]) {
      expect(row.icons.length, row.id).toBeGreaterThan(0);
      for (const icon of row.icons) expect(ICON_IDS, `${row.id} ${icon}`).toContain(icon);
    }
  });

  it('the symbols are the ones of the buttons they talk about', () => {
    const icons = (rows) => Object.fromEntries(rows.map((r) => [r.id, r.icons]));
    for (const rows of [STABLE_KEYBOARD_ROWS, STABLE_TOUCH_ROWS]) {
      expect(icons(rows)).toEqual({
        boxes: ['prev', 'next'],
        open: ['action-box'],
        items: ['hay', 'curry'],
        orbit: ['orbitLeft', 'orbitRight'],
        pet: ['action-pet'],
        ride: ['action-ride'],
        tackUp: ['halter', 'saddle'],
        feedStand: ['feedStand'],
        pasture: ['action-toPasture', 'pasture-open'],
        bringIn: ['bring-in'],
        rolling: ['pasture-open'],
      });
    }
  });

  it('key caps (arrows, Enter) only on the keyboard', () => {
    const byId = Object.fromEntries(STABLE_KEYBOARD_ROWS.map((r) => [r.id, r]));
    expect(keyLabels(byId.boxes)).toEqual(['←', '→']);
    expect(keyLabels(byId.open)).toEqual(['Enter']);
    expect(keyLabels(byId.orbit)).toEqual(['←', '→']);
    for (const row of STABLE_TOUCH_ROWS) expect(row.keys, row.id).toBeUndefined();
  });

  it('every text key exists in German and English and differs between the input types', () => {
    for (const row of [...STABLE_KEYBOARD_ROWS, ...STABLE_TOUCH_ROWS]) {
      expect(de, row.textKey).toHaveProperty([row.textKey]);
      expect(en, row.textKey).toHaveProperty([row.textKey]);
    }
    expect(STABLE_KEYBOARD_ROWS[0].textKey).not.toBe(STABLE_TOUCH_ROWS[0].textKey);
  });

  it('each row uses the text key derived from its id and input type', () => {
    expect(STABLE_KEYBOARD_ROWS.map((r) => r.textKey)).toEqual([
      'help.stable.kb.boxes',
      'help.stable.kb.open',
      'help.stable.kb.items',
      'help.stable.kb.orbit',
      'help.stable.kb.pet',
      'help.stable.ride',
      'help.stable.kb.tackUp',
      'help.stable.kb.feedStand',
      'help.stable.kb.pasture',
      'help.stable.kb.bringIn',
      'help.stable.kb.rolling',
    ]);
    expect(STABLE_TOUCH_ROWS.map((r) => r.textKey)).toEqual([
      'help.stable.touch.boxes',
      'help.stable.touch.open',
      'help.stable.touch.items',
      'help.stable.touch.orbit',
      'help.stable.touch.pet',
      'help.stable.ride',
      'help.stable.touch.tackUp',
      'help.stable.touch.feedStand',
      'help.stable.touch.pasture',
      'help.stable.touch.bringIn',
      'help.stable.touch.rolling',
    ]);
  });

  it('the stable tip about rolling is in German and English for both input types (STA-033c, R37)', () => {
    for (const kind of ['kb', 'touch']) {
      expect(de[`help.stable.${kind}.rolling`]).toBe(
        'Pferde wälzen sich gern, wenn sie sich wohlfühlen',
      );
      expect(en[`help.stable.${kind}.rolling`]).toBe('Horses like to roll when they feel good');
    }
  });

  it('rowsFor picks the section, riding by default', () => {
    expect(rowsFor('keyboard', 'stable')).toBe(STABLE_KEYBOARD_ROWS);
    expect(rowsFor('touch', 'stable')).toBe(STABLE_TOUCH_ROWS);
    expect(rowsFor('keyboard', 'ride')).toBe(KEYBOARD_ROWS);
    expect(rowsFor('touch')).toBe(TOUCH_ROWS);
  });
});
