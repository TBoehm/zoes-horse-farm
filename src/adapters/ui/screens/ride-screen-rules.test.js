// @vitest-environment jsdom
// The ride screen with a fake engine (no WebGL in jsdom): pause menu, lost graphics context, fps
// display, crash hint, crash mark, sound commands. The real picture is proven by the smoke tests.
import { afterEach, describe, expect, it, vi } from 'vitest';
import { fakeStore, seededRng } from '../../../../tests/support/test-ports.js';
import { describeButton, drawnRole, MEANING } from '../../../../tests/support/button-roles.js';
import { createEmitter } from '../../../shared/events.js';
import { createSettingsService } from '../../../application/settings-service.js';
import { APP_VERSION } from '../../platform/app-version.js';
import { createApp } from '../app.js';
import { registerAllStrings } from '../i18n/index.js';
import { setLang } from '../i18n.js';
import { createRideScreen } from './ride-screen.js';

registerAllStrings();

/** An object whose every method is a spy (the parts of the engine the screen only drives). */
const spies = (extra = {}) =>
  new Proxy(extra, {
    get(target, prop) {
      if (!(prop in target)) target[prop] = vi.fn();
      return target[prop];
    },
  });

function fakeEngine({ level = 'low', contextLost = false, hint = false } = {}) {
  const emitter = createEmitter();
  const engine = {
    ...emitter,
    level,
    contextLost,
    camera: {},
    diagnostics: () => ({}),
    takeGraphicsHint: vi.fn(() => hint),
    run: vi.fn((fn) => {
      engine.frame = fn;
    }),
    emitHoofDust: vi.fn(),
    world: spies(),
    horse: spies({
      object: {
        position: { set: vi.fn() },
        rotation: {
          y: 0,
          set(x, y, z) {
            Object.assign(this, { x, y, z });
          },
        },
      },
      earAnchor: {},
      onFootfall: null,
    }),
    cameraRig: spies({ toggle: vi.fn(() => 'rider') }),
    governor: spies(),
  };
  return engine;
}

const SETTINGS = {
  lang: 'en',
  graphicsAuto: false,
  graphicsLevel: 'low',
  camera: 'follow',
  aidFree: true,
  aidCourse: false,
  showFps: false,
};

let root;
let engine;
let store;
let settings;
let app;
let services;
let screen;

function open({
  settingsOverride = {},
  engineOptions = {},
  crashGuard,
  debug,
  params = { mode: 'free' },
} = {}) {
  setLang('en');
  document.body.replaceChildren();
  root = document.createElement('div');
  document.body.append(root);
  store = fakeStore({ settings: { ...SETTINGS, ...settingsOverride } });
  settings = createSettingsService(store);
  engine = fakeEngine(engineOptions);
  app = createApp({
    root,
    store,
    settings,
    inputMode: { touch: false, onChange: () => () => {} },
    clock: { nowIso: () => '2026-01-02T03:04:05.000Z' },
  });
  services = app.services;
  services.engine = engine;
  services.audio = {
    setPaused: vi.fn(),
    sfx: new Proxy({}, { get: (target, name) => (target[name] ??= vi.fn()) }),
  };
  if (crashGuard) services.crashGuard = crashGuard;
  if (debug) services.debug = { errorLog: { entries: [] } };
  app.register('ride', (ctx, p) => (screen = createRideScreen(ctx, p, { rng: seededRng(1) })));
  app.register('menu', () => ({ el: document.createElement('div') }));
  app.register('settings', () => ({ el: document.createElement('div') }));
  app.register('controlsHelp', () => ({ el: document.createElement('div') }));
  app.register('courseSelect', () => ({ el: document.createElement('div') }));
  app.register('stable', () => ({ el: document.createElement('div') }));
  app.go('ride', params);
  return screen;
}

const $ = (selector) => root.querySelector(selector);
const click = (selector) => $(selector).dispatchEvent(new MouseEvent('click', { bubbles: true }));
const key = (code) => window.dispatchEvent(new KeyboardEvent('keydown', { code }));
const frame = (dt = 1 / 60, count = 1) => {
  for (let i = 0; i < count; i += 1) engine.frame(dt, dt);
};

afterEach(() => app?.go('menu')); // destroys the ride and its window listeners

describe('ride screen: wants no music and no ambience', () => {
  it('a free ride is silent, pausing tells the audio service', () => {
    open();
    expect(screen.music).toBe(false);
    expect(screen.ambience).toBeUndefined();
    expect(services.audio.setPaused).not.toHaveBeenCalledWith(true);
    window.dispatchEvent(new Event('blur'));
    expect(screen.paused).toBe(true);
    expect(services.audio.setPaused).toHaveBeenCalledWith(true);
  });

  it('a course ride is silent as well', () => {
    open({ settingsOverride: {}, params: { mode: 'course', courseId: 1 } });
    expect(screen.music).toBe(false);
    expect(screen.ambience).toBeUndefined();
  });
});

describe('ride screen: pause menu', () => {
  it('has "Resume" as the positive entry and the others outlined (rule 57)', () => {
    open();
    const roles = {};
    for (const b of root.querySelectorAll('.pause-overlay [data-action]')) {
      roles[b.dataset.action] = drawnRole(describeButton(b));
    }
    expect(roles).toMatchObject({
      resume: 'positive',
      restart: 'neutral',
      quit: 'neutral',
      toStable: 'neutral',
      settings: 'neutral',
      help: 'neutral',
    });
    for (const [action, role] of Object.entries(roles)) {
      if (MEANING[action]) expect(role, action).toBe(MEANING[action]);
    }
  });

  it('"Start again" plays no start signal and the horse sounds stop while paused', () => {
    open({ params: { mode: 'course', courseId: 1 } });
    window.dispatchEvent(new Event('blur'));
    click('[data-action="restart"]');
    expect(services.audio.sfx.startSignal).not.toHaveBeenCalled();
    // hoofbeats: played while running, never while paused
    engine.horse.onFootfall('walk');
    expect(services.audio.sfx.hoof).toHaveBeenCalledTimes(1);
    window.dispatchEvent(new Event('blur'));
    engine.horse.onFootfall('walk');
    expect(services.audio.sfx.hoof).toHaveBeenCalledTimes(1);
  });

  it('opens settings and help on top of the paused ride', () => {
    open();
    window.dispatchEvent(new Event('blur'));
    click('[data-action="settings"]');
    expect(app.stack).toEqual(['ride', 'settings']);
    expect(services.audio.sfx.hoof).not.toHaveBeenCalled();
  });
});

describe('ride screen: lost graphics context (rule 4)', () => {
  it('pauses, shows the note, turns "Resume" off and Escape does not continue', () => {
    open();
    expect(screen.paused).toBe(false);
    engine.emit('contextLost');
    expect(screen.paused).toBe(true);
    expect($('[data-overlay="pause"]').hidden).toBe(false);
    expect($('[data-note="graphics-lost"]').hidden).toBe(false);
    expect($('[data-action="resume"]').disabled).toBe(true);
    key('Escape');
    expect(screen.paused).toBe(true);
  });

  it('after the restore the note goes, "Resume" works again and continues the ride', () => {
    open();
    engine.emit('contextLost');
    engine.emit('contextRestored');
    expect($('[data-note="graphics-lost"]').hidden).toBe(true);
    expect($('[data-action="resume"]').disabled).toBe(false);
    click('[data-action="resume"]');
    expect(screen.paused).toBe(false);
  });

  it('a context that was already lost when the ride opens starts paused', () => {
    open({ engineOptions: { contextLost: true } });
    expect(screen.paused).toBe(true);
    expect($('[data-action="resume"]').disabled).toBe(true);
  });

  it('shows the hint of a manual level once the ride goes on after a loss', () => {
    open({ engineOptions: { level: 'high', hint: false } });
    engine.takeGraphicsHint.mockReturnValueOnce(true);
    window.dispatchEvent(new Event('blur'));
    click('[data-action="resume"]');
    expect($('.ride-feedback').textContent).toMatch(/lower level/i);
  });
});

describe('ride screen: crash guard (rule 4)', () => {
  const guard = (hint) => ({
    takeHint: vi.fn(() => hint),
    markRendering: vi.fn(() => ({ frame: vi.fn(), release: vi.fn() })),
    lastCrash: () => null,
  });

  it('shows the hint once after a crash at a manual level above low', () => {
    const crashGuard = guard(true);
    open({ engineOptions: { level: 'high' }, crashGuard });
    expect(crashGuard.takeHint).toHaveBeenCalledTimes(1);
    expect($('.ride-feedback').textContent).toMatch(/lower level/i);
  });

  it('shows no hint with the automatic (it lowered the level by itself)', () => {
    open({
      settingsOverride: { graphicsAuto: true },
      engineOptions: { level: 'low' },
      crashGuard: guard(true),
    });
    expect($('.ride-feedback').textContent).toBe('');
  });

  it('marks rendering with level and automatic flag, releases the mark when the ride ends', () => {
    const lease = { frame: vi.fn(), release: vi.fn() };
    const crashGuard = { ...guard(false), markRendering: vi.fn(() => lease) };
    open({
      settingsOverride: { graphicsAuto: true },
      engineOptions: { level: 'medium' },
      crashGuard,
    });
    expect(crashGuard.markRendering).toHaveBeenCalledWith({ level: 'medium', auto: true });
    frame();
    expect(lease.frame).toHaveBeenCalledWith({ level: 'medium', auto: true });
    app.go('menu');
    expect(lease.release).toHaveBeenCalledTimes(1);
  });
});

describe('ride screen: fps display (rules 4, 44)', () => {
  const fps = () => $('[data-hud="fps"]');

  it('is hidden while the setting is off', () => {
    open();
    frame(1 / 60, 90);
    expect(fps().hidden).toBe(true);
  });

  it('shows the frame rate and the level, "(auto)" for an automatic level', () => {
    open({ settingsOverride: { showFps: true, graphicsAuto: true } });
    expect(fps().hidden).toBe(false);
    frame(1 / 60, 40);
    expect(fps().textContent).toMatch(/^\d+ fps · Low \(auto\)$/);
  });

  it('follows the settings live: a manual level loses "(auto)", the switch hides it at once', () => {
    open({ settingsOverride: { showFps: true, graphicsAuto: true } });
    frame(1 / 60, 40);
    engine.level = 'medium';
    settings.setGraphicsLevel('medium');
    expect(fps().textContent).toMatch(/ · Medium$/);
    expect(fps().textContent).not.toContain('auto');
    settings.setShowFps(false);
    expect(fps().hidden).toBe(true);
  });

  it('switching it on shows no value of the last time until a new one is measured', () => {
    open();
    settings.setShowFps(true);
    expect(fps().hidden).toBe(false);
    expect(fps().textContent).not.toMatch(/\d+ fps/);
    frame(1 / 60, 40);
    expect(fps().textContent).toMatch(/^\d+ fps/);
  });
});

describe('ride screen: debug box (?debug)', () => {
  it('starts with the build version line', () => {
    open({ debug: true });
    expect($('[data-hud="debug"]').textContent.split('\n')[0]).toContain(APP_VERSION);
  });
});
