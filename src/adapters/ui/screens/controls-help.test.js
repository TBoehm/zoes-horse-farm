// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest';
import { fakeStore } from '../../../../tests/support/test-ports.js';
import { registerAllStrings } from '../i18n/index.js';
import { h } from '../dom.js';
import { setLang, t } from '../i18n.js';
import { createControlsHelpScreen, helpOrigin } from './controls-help.js';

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
