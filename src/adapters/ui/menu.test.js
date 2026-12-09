// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { createStartHorse } from '../../domain/stable/horse-record.js';
import { fakeStore } from '../../../tests/support/test-ports.js';
import { roleOf } from '../../../tests/support/button-roles.js';
import { createMainMenuScreen, registerMenuEntry } from './menu.js';
import { registerStable } from './screens/stable/register.js';

// the real registration of the stable: its entry carries the mark for pending move-ins
registerStable({ register() {} });
registerMenuEntry({ id: 'courses', order: 20, labelKey: 'menu.courses', onSelect() {} });

const TEXTS = {
  'app.title': 'Zoe',
  'app.subtitle': 'Sub',
  'menu.stable': 'Stall',
  'menu.courses': 'Parcours',
  'menu.stableNew': 'Ein neues Pferd kommt',
};
const t = (key) => TEXTS[key] ?? key;

const storeWith = (stable) =>
  fakeStore({ stable: { horses: { 1: createStartHorse() }, ...stable } });
const menuFor = (store) => createMainMenuScreen({ t, store, app: {} }).el;
const entry = (el, id) => el.querySelector(`[data-entry="${id}"]`);

describe('menu: an entry carries a mark of its own description', () => {
  it('shows the symbol and the text of `mark(ctx)` and nothing for null', () => {
    registerMenuEntry({
      id: 'probe',
      order: 99,
      labelKey: 'menu.courses',
      onSelect() {},
      mark: (ctx) =>
        ctx.flag ? { id: 'probe', textKey: 'menu.stableNew', icon: (make) => make('i') } : null,
    });
    const make = (flag) => createMainMenuScreen({ t, store: storeWith({}), app: {}, flag }).el;
    expect(make(false).querySelector('[data-entry="probe"]').classList.contains('has-mark')).toBe(
      false,
    );
    const marked = make(true).querySelector('[data-entry="probe"]');
    expect(marked.classList.contains('has-mark')).toBe(true);
    expect(marked.querySelector('.menu-mark[data-mark="probe"]').textContent).toContain(
      'Ein neues Pferd kommt',
    );
  });
});

describe('menu: mark for pending move-ins (rule 53)', () => {
  it('the entry "stable" has no mark without a pending move-in', () => {
    const el = menuFor(storeWith({ metBoxes: [] }));
    expect(entry(el, 'stable').classList.contains('has-mark')).toBe(false);
    expect(el.querySelector('.menu-mark')).toBeNull();
  });

  it('the entry "stable" carries the mark while a move-in is pending', () => {
    const el = menuFor(storeWith({ metBoxes: [2] }));
    const stable = entry(el, 'stable');
    expect(stable.classList.contains('has-mark')).toBe(true);
    const mark = stable.querySelector('.menu-mark[data-mark="newHorse"]');
    expect(mark).not.toBeNull();
    expect(mark.textContent).toContain('Ein neues Pferd kommt');
    expect(mark.querySelector('svg')).not.toBeNull();
  });

  it('the mark does not name a horse or a box', () => {
    const el = menuFor(storeWith({ metBoxes: [2, 5] }));
    expect(entry(el, 'stable').textContent).not.toMatch(/\d/);
  });

  it('no mark once the horse has moved in', () => {
    const el = menuFor(storeWith({ metBoxes: [2], horses: { 2: { box: 2 } } }));
    expect(entry(el, 'stable').classList.contains('has-mark')).toBe(false);
  });

  it('only the entry "stable" gets a mark', () => {
    const el = menuFor(storeWith({ metBoxes: [2] }));
    expect(entry(el, 'courses').classList.contains('has-mark')).toBe(false);
    expect(el.querySelectorAll('.menu-mark')).toHaveLength(1);
  });
});

describe('menu: music, ambience and button colors (rules 51, 57)', () => {
  it('wants the menu melody and no stable ambience', () => {
    const screen = createMainMenuScreen({ t, store: storeWith({ metBoxes: [] }), app: {} });
    expect(screen.music).toBe(true);
    expect(screen.ambience).toBeUndefined();
  });

  it('every entry is drawn as a positive button, none is outlined, red or an option', () => {
    const el = menuFor(storeWith({ metBoxes: [2] }));
    const entries = el.querySelectorAll('[data-entry]');
    expect(entries.length).toBeGreaterThanOrEqual(2);
    for (const b of entries) {
      expect(roleOf(el, `[data-entry="${b.dataset.entry}"]`)).toBe('positive');
      expect(b.classList.contains('btn')).toBe(true);
    }
  });
});
