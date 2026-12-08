// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fakeStore } from '../../../tests/support/test-ports.js';
import { describeButton, drawnRole, MEANING, roleOf } from '../../../tests/support/button-roles.js';
import { createSettingsService } from '../../application/settings-service.js';
import { APP_VERSION } from '../platform/app-version.js';
import { renderResetSection } from './screens/profile/reset-section.js';
import { createApp } from './app.js';
import { h } from './dom.js';
import { registerAllStrings } from './i18n/index.js';
import { getLang, setLang } from './i18n.js';
import { createSettingsScreen, registerSettingsSection } from './settings-screen.js';
import './settings-sections.js';

registerAllStrings();
// jsdom has no layout: the reset question scrolls itself into view
Element.prototype.scrollIntoView = vi.fn();
registerSettingsSection({ id: 'reset', order: 90, render: renderResetSection });

const DEFAULTS = {
  lang: 'de',
  graphicsAuto: true,
  graphicsLevel: 'low',
  camera: 'follow',
  aidFree: true,
  aidCourse: false,
  showFps: false,
};

let root;
let store;
let settings;
let app;

beforeEach(() => {
  setLang('de');
  document.body.replaceChildren();
  root = document.createElement('div');
  document.body.append(root);
  store = fakeStore({ settings: DEFAULTS });
  settings = createSettingsService(store);
  app = createApp({ root, store, settings, inputMode: {}, clock: {} });
  app.register('settings', createSettingsScreen);
  app.register('menu', () => ({ el: h('div', { 'data-menu': '' }), music: true }));
});

const $ = (selector) => root.querySelector(selector);
const click = (selector) => $(selector).dispatchEvent(new MouseEvent('click', { bubbles: true }));

describe('settings screen: music and the pause menu (rule 51)', () => {
  it('opened from the main menu it wants music and no stable ambience', () => {
    app.go('settings');
    const screen = createSettingsScreen(app.ctx, {});
    expect(screen.music).toBe(true);
    expect(screen.ambience).toBeUndefined();
  });

  it('opened from the pause menu it wants no music, no ambience and hides "Delete progress"', () => {
    const screen = createSettingsScreen(app.ctx, { fromPause: true });
    expect(screen.music).toBe(false);
    expect(screen.ambience).toBeUndefined();
    expect(screen.el.querySelector('[data-action="reset"]')).toBeNull();
  });

  it('"Back" goes to the menu, from the pause menu it pops back to the pause', () => {
    app.go('menu');
    app.push('settings', { fromPause: true });
    expect(app.stack).toEqual(['menu', 'settings']);
    click('[data-action="back"]');
    expect(app.stack).toEqual(['menu']);
    app.go('settings');
    click('[data-action="back"]');
    expect(app.current).toBe('menu');
  });
});

describe('settings screen: language', () => {
  it('a switch re-renders the open screen at once and saves the language', () => {
    app.go('settings');
    expect($('.panel-settings h2').textContent).toBe('Einstellungen');
    click('[data-name="lang"][data-value="en"]');
    expect(store.data.settings.lang).toBe('en');
    expect(getLang()).toBe('en');
    expect($('.panel-settings h2').textContent).toBe('Settings');
    click('[data-name="lang"][data-value="de"]');
    expect(store.data.settings.lang).toBe('de');
    expect($('.panel-settings h2').textContent).toBe('Einstellungen');
  });
});

describe('settings screen: fps switch and the build version', () => {
  it('the fps switch is off by default and a click saves it on and off', () => {
    app.go('settings');
    expect($('[data-name="showFps"]').getAttribute('aria-checked')).toBe('false');
    click('[data-name="showFps"]');
    expect($('[data-name="showFps"]').getAttribute('aria-checked')).toBe('true');
    expect(store.data.settings.showFps).toBe(true);
    click('[data-name="showFps"]');
    expect(store.data.settings.showFps).toBe(false);
  });

  it('shows the build version line, also when opened from the pause menu', () => {
    for (const params of [{}, { fromPause: true }]) {
      const el = createSettingsScreen(app.ctx, params).el;
      expect(el.querySelector('[data-field="version"]').textContent).toBe(`Version ${APP_VERSION}`);
    }
  });
});

describe('settings screen: which buttons it has and how they are drawn (rule 57)', () => {
  it('"Back" is outlined, the groups are options (one chosen), the switches are switches', () => {
    app.go('settings');
    expect(roleOf(root, '[data-action="back"]')).toBe('neutral');
    for (const name of ['lang', 'graphics']) {
      const buttons = [...root.querySelectorAll(`[data-name="${name}"]`)];
      expect(buttons.length).toBeGreaterThan(1);
      for (const b of buttons) expect(b.classList.contains('btn-choice')).toBe(true);
      expect(buttons.filter((b) => b.getAttribute('aria-checked') === 'true')).toHaveLength(1);
    }
    for (const name of ['showFps', 'aidFree', 'aidCourse']) {
      expect($(`[data-name="${name}"]`).classList.contains('btn-toggle')).toBe(true);
    }
  });

  it('only the delete buttons are red, and every button with a known meaning is drawn as it', () => {
    app.go('settings');
    click('[data-action="reset"]');
    const buttons = [...root.querySelectorAll('.btn')].filter((b) => !b.hidden);
    const red = buttons.filter((b) => drawnRole(describeButton(b)) === 'danger');
    expect(red.map((b) => b.dataset.action).sort()).toEqual(['reset-confirm']);
    for (const b of root.querySelectorAll('[data-action]')) {
      const meant = MEANING[b.dataset.action];
      if (meant) expect(drawnRole(describeButton(b)), b.dataset.action).toBe(meant);
    }
  });
});

describe('settings screen: delete progress (rule 48)', () => {
  it('asks first, "Cancel" keeps everything, the confirmation resets progress and keeps settings', () => {
    store.update('progress', (p) => ({ ...p, unlocked: 3, jumps: 12 }));
    store.update('settings', (s) => ({ ...s, musicVolume: 0.2, sfxMuted: true }));
    app.go('settings');
    expect($('[data-dialog="reset"]').hidden).toBe(true);
    click('[data-action="reset"]');
    expect($('[data-dialog="reset"]').hidden).toBe(false);
    expect(roleOf(root, '[data-action="reset-cancel"]')).toBe('neutral');
    expect(roleOf(root, '[data-action="reset-confirm"]')).toBe('danger');
    click('[data-action="reset-cancel"]');
    expect(store.data.progress).toMatchObject({ unlocked: 3, jumps: 12 });
    click('[data-action="reset"]');
    click('[data-action="reset-confirm"]');
    expect(store.data.progress).toMatchObject({ unlocked: 1, jumps: 0 });
    expect(store.data.settings).toMatchObject({ musicVolume: 0.2, sfxMuted: true });
  });
});

describe('settings screen: a settings object it only calls', () => {
  it('toggles call the setters', () => {
    const fake = { ...settings, setShowFps: vi.fn(), get: () => DEFAULTS };
    const screen = createSettingsScreen({ ...app.ctx, settings: fake }, {});
    screen.el
      .querySelector('[data-name="showFps"]')
      .dispatchEvent(new MouseEvent('click', { bubbles: true }));
    expect(fake.setShowFps).toHaveBeenCalledWith(true);
  });
});
