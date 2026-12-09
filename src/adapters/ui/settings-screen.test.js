// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fakeStore } from '../../../tests/support/test-ports.js';
import { getSections } from '../../application/save-schema.js';
import '../../application/settings-schema.js';
import { createSettingsService } from '../../application/settings-service.js';
import { registerAllStrings } from './i18n/index.js';
import { h } from './dom.js';
import { getLang, setLang, t } from './i18n.js';
import { registerProfile } from './screens/profile/register.js';
import { createSettingsScreen } from './settings-screen.js';
import './settings-sections.js';

registerAllStrings();
registerProfile({ register: vi.fn() });

function setup(params = {}, settingsOverride = {}) {
  // the real defaults of a first start (automatic graphics, the lowest level)
  const defaults = getSections().get('settings').defaults({});
  const store = fakeStore({ settings: { ...defaults, ...settingsOverride } });
  const app = { go: vi.fn(), pop: vi.fn() };
  const settings = createSettingsService(store);
  const screen = createSettingsScreen({ t, h, store, app, settings }, params);
  document.body.replaceChildren(screen.el);
  return { store, app, screen };
}
const click = (selector) =>
  document.querySelector(selector).dispatchEvent(new MouseEvent('click', { bubbles: true }));
const checked = (selector) => document.querySelector(selector).getAttribute('aria-checked');

beforeEach(() => setLang('en'));

describe('settings screen: graphics', () => {
  it('offers automatic and three levels; automatic is selected at the first start', () => {
    setup();
    const buttons = [...document.querySelectorAll('[data-name="graphics"]')];
    expect(buttons.map((b) => b.dataset.value)).toEqual(['auto', 'low', 'medium', 'high']);
    expect(checked('[data-name="graphics"][data-value="auto"]')).toBe('true');
  });

  it('a manual choice is saved, automatic is off and the selection moves', () => {
    const { store } = setup();
    click('[data-name="graphics"][data-value="medium"]');
    expect(store.data.settings).toMatchObject({ graphicsAuto: false, graphicsLevel: 'medium' });
    expect(checked('[data-name="graphics"][data-value="medium"]')).toBe('true');
    expect(checked('[data-name="graphics"][data-value="auto"]')).toBe('false');
  });

  it('a saved manual level is shown as selected', () => {
    setup({}, { graphicsAuto: false, graphicsLevel: 'high' });
    expect(checked('[data-name="graphics"][data-value="high"]')).toBe('true');
    expect(checked('[data-name="graphics"][data-value="auto"]')).toBe('false');
  });
});

describe('settings screen: jump aid', () => {
  it('offers both switches with the saved values (free on, course off by default)', () => {
    setup();
    expect(checked('[data-name="aidFree"]')).toBe('true');
    expect(checked('[data-name="aidCourse"]')).toBe('false');
  });

  it('both switches flip independently and are saved', () => {
    const { store } = setup();
    click('[data-name="aidFree"]');
    click('[data-name="aidCourse"]');
    expect(store.data.settings).toMatchObject({ aidFree: false, aidCourse: true });
    expect(checked('[data-name="aidFree"]')).toBe('false');
    expect(checked('[data-name="aidCourse"]')).toBe('true');
  });
});

describe('settings screen: camera and language', () => {
  it('has no camera choice, neither from the menu nor from the pause', () => {
    setup();
    expect(document.querySelector('[data-name="camera"]')).toBeNull();
    setup({ fromPause: true });
    expect(document.querySelector('[data-name="camera"]')).toBeNull();
  });

  it('the language choice saves and switches the language', () => {
    const { store } = setup();
    click('[data-name="lang"][data-value="de"]');
    expect(store.data.settings.lang).toBe('de');
    expect(getLang()).toBe('de');
  });
});

describe('settings screen: delete progress and back', () => {
  it('from the main menu there is a delete button and Back goes to the menu', () => {
    const { app } = setup();
    expect(document.querySelector('[data-action="reset"]')).not.toBeNull();
    click('[data-action="back"]');
    expect(app.go).toHaveBeenCalledWith('menu');
  });

  it('from the pause menu there is no delete button and Back pops to the pause menu', () => {
    const { app, screen } = setup({ fromPause: true });
    expect(document.querySelector('[data-action="reset"]')).toBeNull();
    expect(screen.music).toBe(false);
    click('[data-action="back"]');
    expect(app.pop).toHaveBeenCalled();
    expect(app.go).not.toHaveBeenCalled();
  });
});
