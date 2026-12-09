// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createAudio } from '../audio/index.js';
import { createApp } from './app.js';
import { registerAudio } from './audio-wiring.js';
import { h } from './dom.js';
import { fakeStore } from '../../../tests/support/test-ports.js';
import { createSettingsService } from '../../application/settings-service.js';
import { registerAllStrings } from './i18n/index.js';
import { setLang } from './i18n.js';
import { createSettingsScreen } from './settings-screen.js';

// Only the construction is observed: the real service stays in place, `createAudio` is a spy.
vi.mock('../audio/index.js', async (importOriginal) => {
  const actual = await importOriginal();
  return { ...actual, createAudio: vi.fn(actual.createAudio) };
});

// The chain screen descriptor -> `screen` event -> music gate -> audio service, with the real
// app shell and the real audio wiring. jsdom has no AudioContext, so the audio service only
// remembers what the screens ask for (`musicWanted`, `ambience`).

let app;
let audio;
let events;
let root;

const settingsFake = (extra = {}) => ({
  get: () => ({
    musicVolume: 0.5,
    musicMuted: false,
    sfxVolume: 0.5,
    sfxMuted: false,
    lang: 'en',
    ...extra,
  }),
  onChange: () => {},
});

beforeEach(() => {
  root = document.createElement('div');
  document.body.append(root);
  app = createApp({
    root,
    store: {},
    settings: settingsFake(),
    inputMode: {},
    clock: {},
  });
  events = [];
  app.on('screen', (e) => events.push(e));
  app.register('menu', () => ({ el: h('div'), music: true }));
  app.register('stable', () => ({ el: h('div'), ambience: 'stable' }));
  app.register('stable-with-music', () => ({ el: h('div'), music: true, ambience: 'stable' }));
  app.register('plain', () => ({ el: h('div') }));
  audio = registerAudio(app);
});

afterEach(() => {
  audio.dispose();
  root.remove();
});

describe('ambience per screen, through the app shell and the audio wiring', () => {
  it('the screen event carries the ambience next to the unchanged fields', () => {
    app.go('stable');
    app.go('menu');
    expect(events[0]).toEqual({
      name: 'stable',
      music: false,
      musicDelayMs: 0,
      ambience: 'stable',
      stack: ['stable'],
    });
    expect(events[1]).toEqual({
      name: 'menu',
      music: true,
      musicDelayMs: 0,
      ambience: null,
      stack: ['menu'],
    });
  });

  it('a screen with an ambience wants it and no melody, even before the audio is unlocked', () => {
    app.go('stable');
    expect(audio.getState()).toMatchObject({
      unlocked: false,
      ambience: 'stable',
      musicWanted: false,
    });
  });

  it('a later screen with music replaces the ambience by the melody', () => {
    app.go('stable');
    app.go('menu');
    expect(audio.getState()).toMatchObject({ ambience: null, musicWanted: true });
  });

  it('a screen that asks for both gets the ambience only', () => {
    app.go('stable-with-music');
    expect(audio.getState()).toMatchObject({ ambience: 'stable', musicWanted: false });
  });

  it('a screen with neither switches both off', () => {
    app.go('menu');
    app.go('plain');
    expect(audio.getState()).toMatchObject({ ambience: null, musicWanted: false });
    app.go('stable');
    app.go('plain');
    expect(audio.getState()).toMatchObject({ ambience: null, musicWanted: false });
  });

  it('a screen on top of the stable screen decides (e.g. settings from the pause menu)', () => {
    app.go('stable');
    app.push('plain');
    expect(audio.getState().ambience).toBe(null);
    app.pop();
    expect(audio.getState().ambience).toBe('stable');
  });
});

describe('the saved settings reach the audio service', () => {
  it.each([
    ['effects muted', { sfxMuted: true }],
    ['effects volume 0.3', { sfxMuted: false, sfxVolume: 0.3 }],
  ])('creates the audio with the saved values: %s', (_name, extra) => {
    const own = document.createElement('div');
    const other = createApp({
      root: own,
      store: {},
      settings: settingsFake(extra),
      inputMode: {},
      clock: {},
    });
    const service = registerAudio(other);
    const passed = vi.mocked(createAudio).mock.calls.at(-1)[0];
    expect(passed).toMatchObject(extra);
    service.dispose();
  });
});

describe('audio wiring: the background (rule 52)', () => {
  it('follows the page visibility: hidden stops the sound, visible again brings it back', () => {
    const hidden = vi.spyOn(document, 'hidden', 'get');
    hidden.mockReturnValue(true);
    document.dispatchEvent(new Event('visibilitychange'));
    expect(audio.getState().hidden).toBe(true);
    hidden.mockReturnValue(false);
    document.dispatchEvent(new Event('visibilitychange'));
    expect(audio.getState().hidden).toBe(false);
    hidden.mockRestore();
  });
});

describe('audio wiring: volume and mute rows in the settings screen (rule 52)', () => {
  let store;
  let service;
  let screenRoot;

  beforeEach(() => {
    registerAllStrings();
    setLang('en');
    store = fakeStore({
      settings: {
        lang: 'en',
        musicVolume: 0.5,
        musicMuted: false,
        sfxVolume: 0.5,
        sfxMuted: false,
        graphicsAuto: true,
        graphicsLevel: 'low',
        showFps: false,
      },
    });
    service = createSettingsService(store);
    const app2 = createApp({
      root: document.createElement('div'),
      store,
      settings: service,
      inputMode: {},
      clock: {},
    });
    registerAudio(app2).dispose();
    screenRoot = createSettingsScreen(app2.ctx, {}).el;
  });

  it('renders the saved values: the slider value, a muted channel as an off switch', () => {
    store.update('settings', (s) => ({ ...s, musicVolume: 0.2, sfxMuted: true }));
    const app2 = createApp({
      root: document.createElement('div'),
      store,
      settings: service,
      inputMode: {},
      clock: {},
    });
    registerAudio(app2).dispose();
    const el = createSettingsScreen(app2.ctx, {}).el;
    expect(el.querySelector('[data-name="musicVolume"]').value).toBe('20');
    expect(el.querySelector('[data-name="musicMuted"]').getAttribute('aria-checked')).toBe('true');
    expect(el.querySelector('[data-name="sfxMuted"]').getAttribute('aria-checked')).toBe('false');
  });

  it('a slider and a switch change only their own channel, un-muting keeps the volume', () => {
    const slider = (name, value) => {
      const input = screenRoot.querySelector(`[data-name="${name}"]`);
      input.value = value;
      input.dispatchEvent(new Event('input', { bubbles: true }));
    };
    const click = (name) =>
      screenRoot
        .querySelector(`[data-name="${name}"]`)
        .dispatchEvent(new MouseEvent('click', { bubbles: true }));
    slider('musicVolume', '20');
    slider('sfxVolume', '90');
    click('musicMuted');
    expect(store.data.settings).toMatchObject({
      musicVolume: 0.2,
      musicMuted: true,
      sfxVolume: 0.9,
      sfxMuted: false,
    });
    click('musicMuted');
    expect(store.data.settings).toMatchObject({ musicVolume: 0.2, musicMuted: false });
  });
});
