// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest';
import { UPDATE_CHECK_INTERVAL_MS, installAppUpdate } from './app-update.js';

// Fake of the registration side (what `registerSW` of vite-plugin-pwa gives and takes).
function setup({ registration = true } = {}) {
  const reg = { update: vi.fn(() => Promise.resolve()) };
  const updateSW = vi.fn(() => Promise.resolve());
  let options = null;
  const register = vi.fn((opts) => {
    options = opts;
    return updateSW;
  });
  const doc = document.implementation.createHTMLDocument('x');
  let visibility = 'visible';
  Object.defineProperty(doc, 'visibilityState', { get: () => visibility });
  const timers = { fn: null, ms: null, cleared: false };
  const reload = vi.fn();
  const update = installAppUpdate({
    register,
    doc,
    reload,
    setIntervalFn: (fn, ms) => {
      timers.fn = fn;
      timers.ms = ms;
      return 7;
    },
    clearIntervalFn: (id) => {
      timers.cleared = id === 7;
    },
  });
  if (registration) options.onRegisteredSW('sw.js', reg);
  return {
    reg,
    updateSW,
    register,
    doc,
    timers,
    reload,
    update,
    options: () => options,
    show: (state) => {
      visibility = state;
      doc.dispatchEvent(new Event('visibilitychange'));
    },
  };
}

describe('app update: checking', () => {
  it('registers with immediate start and checks once right after start', () => {
    const s = setup();
    expect(s.register).toHaveBeenCalledTimes(1);
    expect(s.options().immediate).toBe(true);
    expect(s.reg.update).toHaveBeenCalledTimes(1);
  });

  it('checks every time the page becomes visible again, not when it gets hidden', () => {
    const s = setup();
    s.show('hidden');
    expect(s.reg.update).toHaveBeenCalledTimes(1);
    s.show('visible');
    expect(s.reg.update).toHaveBeenCalledTimes(2);
  });

  it('checks every 30 minutes while open and stops on destroy', () => {
    const s = setup();
    expect(s.timers.ms).toBe(UPDATE_CHECK_INTERVAL_MS);
    expect(UPDATE_CHECK_INTERVAL_MS).toBe(30 * 60 * 1000);
    s.timers.fn();
    expect(s.reg.update).toHaveBeenCalledTimes(2);
    s.update.destroy();
    expect(s.timers.cleared).toBe(true);
    s.show('hidden');
    s.show('visible');
    expect(s.reg.update).toHaveBeenCalledTimes(2);
  });

  it('does nothing and throws nothing before a registration exists or when the check fails', async () => {
    const none = setup({ registration: false });
    expect(() => none.show('visible')).not.toThrow();
    expect(() => none.timers.fn()).not.toThrow();
    const s = setup();
    s.reg.update.mockReturnValue(Promise.reject(new Error('offline')));
    expect(() => s.show('visible')).not.toThrow();
    await Promise.resolve();
  });

  it('survives an update() that throws synchronously', () => {
    const s = setup();
    s.reg.update.mockImplementation(() => {
      throw new Error('boom');
    });
    expect(() => s.show('visible')).not.toThrow();
  });
});

describe('app update: switching at a safe moment', () => {
  it('applies immediately when a new version waits and the main menu is shown', () => {
    const s = setup();
    s.update.onScreen('menu');
    expect(s.updateSW).not.toHaveBeenCalled();
    s.options().onNeedRefresh();
    expect(s.updateSW).toHaveBeenCalledTimes(1);
    expect(s.updateSW).toHaveBeenCalledWith(true);
  });

  it.each(['ride', 'prestart', 'stable', 'results', 'namePrompt', 'settings', 'help', 'courses'])(
    'does not apply while the screen is %s and applies at the next menu',
    (name) => {
      const s = setup();
      s.update.onScreen(name);
      s.options().onNeedRefresh();
      expect(s.updateSW).not.toHaveBeenCalled();
      s.update.onScreen(name);
      expect(s.updateSW).not.toHaveBeenCalled();
      s.update.onScreen('menu');
      expect(s.updateSW).toHaveBeenCalledTimes(1);
    },
  );

  it('never applies before the first screen is known', () => {
    const s = setup();
    s.options().onNeedRefresh();
    expect(s.updateSW).not.toHaveBeenCalled();
  });

  it('does nothing at the menu when no new version waits', () => {
    const s = setup();
    s.update.onScreen('menu');
    expect(s.updateSW).not.toHaveBeenCalled();
  });

  it('sends the switch only once per page load, however often the menu or the signal comes', () => {
    const s = setup();
    s.update.onScreen('menu');
    s.options().onNeedRefresh();
    s.options().onNeedRefresh();
    s.update.onScreen('ride');
    s.update.onScreen('menu');
    expect(s.updateSW).toHaveBeenCalledTimes(1);
  });

  it('reloads once when the new worker controls the page, even if the signal repeats', () => {
    const s = setup();
    s.options().onNeedReload();
    s.options().onNeedReload();
    expect(s.reload).toHaveBeenCalledTimes(1);
  });

  it('swallows a failing switch', async () => {
    const s = setup();
    s.updateSW.mockReturnValue(Promise.reject(new Error('x')));
    s.update.onScreen('menu');
    expect(() => s.options().onNeedRefresh()).not.toThrow();
    await Promise.resolve();
  });
});

describe('app update: environments without service worker', () => {
  it('does nothing when registering throws', () => {
    const update = installAppUpdate({
      register: () => {
        throw new Error('no sw');
      },
      doc: document,
      reload: vi.fn(),
    });
    expect(() => update.onScreen('menu')).not.toThrow();
    expect(() => update.destroy()).not.toThrow();
  });

  it('does nothing when the registration never reports (no service worker support)', () => {
    const updateSW = vi.fn();
    const update = installAppUpdate({
      register: () => updateSW,
      doc: document,
      reload: vi.fn(),
    });
    update.onScreen('menu');
    expect(updateSW).not.toHaveBeenCalled();
    update.destroy();
  });
});
