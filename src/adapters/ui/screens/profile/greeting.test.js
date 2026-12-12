// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fakeStore } from '../../../../../tests/support/test-ports.js';
import { sanitizeStable } from '../../../../application/stable-schema.js';
import { consumeConcentrate } from '../../../../application/stable-service.js';
import { registerAllStrings } from '../../i18n/index.js';
import { h } from '../../dom.js';
import { setLang, t } from '../../i18n.js';
import { createMainMenuScreen } from '../../menu.js';
import { registerProfile } from './register.js';

registerAllStrings();
registerProfile({ register: vi.fn() });

const stableWith = (horses, selectedBox = 1) =>
  sanitizeStable({ horses, selectedBox, metBoxes: [], nameAnswered: true });

const greeting = (store) =>
  createMainMenuScreen({ t, h, store, app: {} }).el.querySelector('[data-field="greeting"]')
    .textContent;

beforeEach(() => setLang('en'));

describe('menu greeting of the profile', () => {
  it('names the start horse', () => {
    expect(greeting(fakeStore({ stable: stableWith({ 1: { name: 'Blitz' } }) }))).toContain(
      'Blitz',
    );
  });

  it('a start horse without an own name uses the default name of the language', () => {
    const store = fakeStore();
    expect(greeting(store)).toContain('Flash');
    setLang('de');
    expect(greeting(store)).toContain('Blitz');
  });

  it('shows the selected horse; its default name follows the language', () => {
    const store = fakeStore({
      stable: stableWith({ 1: { name: 'Blitz' }, 3: { name: null }, 4: { name: null } }, 3),
    });
    expect(greeting(store)).toContain('Comet');
    setLang('de');
    expect(greeting(store)).toContain('Komet');
  });

  it('an own name of the selected horse stays in both languages', () => {
    const store = fakeStore({
      stable: stableWith({ 1: { name: 'Blitz' }, 3: { name: 'Sternschnuppe' } }, 3),
    });
    expect(greeting(store)).toContain('Sternschnuppe');
    setLang('de');
    expect(greeting(store)).toContain('Sternschnuppe');
  });
});

describe('menu greeting with concentrate feed (R46, R30)', () => {
  const menu = (store) => createMainMenuScreen({ t, h, store, app: {} }).el;
  const symbol = (store) =>
    menu(store).querySelector('[data-field="greeting"] [data-field="boost"]');

  it('shows the symbol next to the name while the selected horse has an unused portion', () => {
    const store = fakeStore({
      stable: stableWith({ 1: { name: 'Blitz' }, 3: { name: 'Sterni', boost: true } }, 3),
    });
    const icon = symbol(store);
    expect(icon).not.toBeNull();
    expect(icon.getAttribute('role')).toBe('img');
    expect(icon.getAttribute('aria-label')).toBe('Concentrate feed');
    setLang('de');
    expect(symbol(store).getAttribute('aria-label')).toBe('Kraftfutter');
  });

  it('shows no symbol without a portion, and not for a portion of a horse that is not selected', () => {
    expect(symbol(fakeStore({ stable: stableWith({ 1: { name: 'Blitz' } }) }))).toBeNull();
    const other = fakeStore({
      stable: stableWith({ 1: { name: 'Blitz' }, 3: { name: 'Sterni', boost: true } }, 1),
    });
    expect(symbol(other)).toBeNull();
  });

  it('the symbol is gone once the portion is used up (the riding unit began)', () => {
    const store = fakeStore({ stable: stableWith({ 1: { name: 'Blitz', boost: true } }) });
    expect(symbol(store)).not.toBeNull();
    consumeConcentrate(store, 1);
    expect(symbol(store)).toBeNull();
  });

  it('keeps the greeting text as it is', () => {
    const store = fakeStore({ stable: stableWith({ 1: { name: 'Blitz', boost: true } }) });
    expect(greeting(store)).toBe('Blitz is waiting for you!');
  });
});
