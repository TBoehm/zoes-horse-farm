// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest';
import { fakeStore } from '../../../../tests/support/test-ports.js';
import { registerAllStrings } from '../i18n/index.js';
import { h } from '../dom.js';
import { setLang, t } from '../i18n.js';
import { createMainMenuScreen } from '../menu.js';
import { STABLE_KEYBOARD_ROWS, STABLE_TOUCH_ROWS, TOUCH_ROWS } from './help-content.js';
import { createControlsHelpScreen, helpOrigin, registerControlsHelp } from './controls-help.js';

registerAllStrings();
setLang('en');

const setup = (params, { touch = false, named = true } = {}) => {
  const store = fakeStore({ settings: { controlsHelpSeen: false, stableHelpSeen: false } });
  if (named) store.update('profile', (p) => ({ ...p, name: 'Zoe' }));
  const app = { go: vi.fn(), pop: vi.fn() };
  const settings = { markHelpSectionSeen: vi.fn() };
  const screen = createControlsHelpScreen(
    { t, h, app, store, settings, inputMode: { touch } },
    params,
  );
  document.body.replaceChildren(screen.el);
  return { screen, app, settings };
};
const click = (selector) =>
  document.querySelector(selector).dispatchEvent(new MouseEvent('click', { bubbles: true }));

describe('controls help screen', () => {
  it('derives the origin from the screen parameters', () => {
    expect(helpOrigin({ origin: 'menu' })).toBe('menu');
    expect(helpOrigin({ fromPause: true })).toBe('pause');
    expect(helpOrigin({})).toBe('firstStart');
    expect(helpOrigin(undefined)).toBe('firstStart');
  });

  it('main menu: switch on "Riding", "Got it" marks the riding flag and goes to the menu', () => {
    const { screen, app, settings } = setup({ origin: 'menu' });
    expect(screen.music).toBe(true);
    expect(screen.ambience).toBeUndefined();
    expect(
      document.querySelector('[data-name="helpSection"][aria-checked="true"]').dataset.value,
    ).toBe('ride');
    click('[data-action="help-done"]');
    expect(settings.markHelpSectionSeen).toHaveBeenCalledTimes(1);
    expect(settings.markHelpSectionSeen).toHaveBeenCalledWith('ride');
    expect(app.go).toHaveBeenCalledWith('menu');
  });

  it('main menu on "Stable": "Got it" marks only the stable flag', () => {
    const { settings, app } = setup({ origin: 'menu' });
    click('[data-name="helpSection"][data-value="stable"]');
    click('[data-action="help-done"]');
    expect(settings.markHelpSectionSeen).toHaveBeenCalledTimes(1);
    expect(settings.markHelpSectionSeen).toHaveBeenCalledWith('stable');
    expect(app.go).toHaveBeenCalledWith('menu');
  });

  it('first start: no section switch, goes on with the start sequence', () => {
    const { app } = setup({});
    expect(document.querySelector('[data-name="helpSection"]')).toBeNull();
    click('[data-action="help-done"]');
    expect(app.go).toHaveBeenCalledTimes(1);
    expect(app.go.mock.calls[0][0]).not.toBe('controlsHelp');
  });

  it('pause: no section switch, no menu music, "Got it" pops back to the pause', () => {
    const { screen, app, settings } = setup({ fromPause: true });
    expect(screen.music).toBe(false);
    expect(screen.ambience).toBeUndefined();
    expect(document.querySelector('[data-name="helpSection"]')).toBeNull();
    click('[data-action="help-done"]');
    expect(settings.markHelpSectionSeen).toHaveBeenCalledWith('ride');
    expect(app.pop).toHaveBeenCalled();
    expect(app.go).not.toHaveBeenCalled();
  });

  it('preselects touch with the touch input', () => {
    setup({}, { touch: true });
    expect(
      document.querySelector('[data-name="helpMode"][aria-checked="true"]').dataset.value,
    ).toBe('touch');
  });
});

describe('controls help screen: the switch in the main menu (M1)', () => {
  const checkedSection = () =>
    document.querySelector('[data-name="helpSection"][aria-checked="true"]').dataset.value;
  const rowIds = () => [...document.querySelectorAll('li.help-row')].map((li) => li.dataset.help);
  const texts = () => [...document.querySelectorAll('.help-text')].map((n) => n.textContent);

  it('starts on "Riding", shows the stable rows on "Stable" and starts on "Riding" again', () => {
    const first = setup({ origin: 'menu' });
    expect(checkedSection()).toBe('ride');
    click('[data-name="helpSection"][data-value="stable"]');
    expect(checkedSection()).toBe('stable');
    expect(
      document.querySelectorAll('[data-name="helpSection"][aria-checked="true"]'),
    ).toHaveLength(1);
    expect(rowIds()).toEqual(STABLE_KEYBOARD_ROWS.map((r) => r.id));
    expect(texts()).toEqual(STABLE_KEYBOARD_ROWS.map((r) => t(r.textKey)));
    expect(document.querySelector('kbd').textContent).toBe('←');
    // the input type stays while the section changes
    click('[data-name="helpMode"][data-value="touch"]');
    expect(texts()).toEqual(STABLE_TOUCH_ROWS.map((r) => t(r.textKey)));
    expect(document.querySelector('kbd')).toBeNull();
    click('[data-name="helpSection"][data-value="ride"]');
    expect(rowIds()).toEqual(TOUCH_ROWS.map((r) => r.id));
    click('[data-name="helpMode"][data-value="keyboard"]');
    expect(rowIds()).toContain('faster');
    // switching leaves the screen where it is and marks nothing
    expect(first.app.go).not.toHaveBeenCalled();
    expect(first.app.pop).not.toHaveBeenCalled();
    expect(first.settings.markHelpSectionSeen).not.toHaveBeenCalled();
    // a screen opened anew starts on "Riding" again
    setup({ origin: 'menu' });
    expect(checkedSection()).toBe('ride');
  });

  it('keeps the screen, and so its menu melody, when the section changes', () => {
    const { screen, app } = setup({ origin: 'menu' });
    click('[data-name="helpSection"][data-value="stable"]');
    expect(screen.music).toBe(true);
    expect(app.go).not.toHaveBeenCalled();
    expect(app.pop).not.toHaveBeenCalled();
  });
});

describe('controls help: the entry of the main menu', () => {
  it('is registered as "help" and opens the help with the origin menu', () => {
    registerControlsHelp({ register: vi.fn() });
    const app = { go: vi.fn() };
    const store = fakeStore();
    const el = createMainMenuScreen({ t, h, store, app }).el;
    const entry = el.querySelector('[data-entry="help"]');
    expect(entry.textContent).toBe('Controls');
    entry.click();
    expect(app.go).toHaveBeenCalledWith('controlsHelp', { origin: 'menu' });
  });
});
