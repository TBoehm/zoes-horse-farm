// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest';
import {
  LAST_RELOAD_KEY,
  MIN_RELOAD_GAP_MS,
  UPDATE_CHECK_INTERVAL_MS,
  installAppUpdate,
} from './app-update.js';

// Fake of the registration side (what `registerSW` of vite-plugin-pwa gives and takes).
function setup({
  registration = true,
  controlled = true,
  stored = null,
  brokenStorage = false,
} = {}) {
  const reg = {
    update: vi.fn(() => Promise.resolve()),
    waiting: null,
    installing: null,
    active: null,
  };
  const data = new Map(stored === null ? [] : [[LAST_RELOAD_KEY, String(stored)]]);
  const storage = brokenStorage
    ? {
        getItem: () => {
          throw new Error('blocked');
        },
        setItem: () => {
          throw new Error('blocked');
        },
      }
    : { getItem: (k) => data.get(k) ?? null, setItem: (k, v) => data.set(k, v) };
  const controllerListeners = [];
  let time = 10_000_000;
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
    storage,
    now: () => time,
    hasController: () => controlled,
    onControllerChange: (cb) => {
      controllerListeners.push(cb);
      return () => controllerListeners.splice(controllerListeners.indexOf(cb), 1);
    },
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
    data,
    advance: (ms) => {
      time += ms;
    },
    setControlled: (value) => {
      controlled = value;
    },
    options: () => options,
    controllerChange: () => [...controllerListeners].forEach((cb) => cb()),
    controllerListeners,
    show: (state) => {
      visibility = state;
      doc.dispatchEvent(new Event('visibilitychange'));
    },
  };
}

describe('app update: checking', () => {
  it('registers after the load event (not immediately) and checks once when the registration arrives', () => {
    const s = setup();
    expect(s.register).toHaveBeenCalledTimes(1);
    expect(s.options().immediate).toBe(false);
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

  it.each([
    'ride',
    'prestart',
    'stable',
    'results',
    'namePrompt',
    'settings',
    'controlsHelp',
    'courseSelect',
    'badges',
  ])('does not apply while the screen is %s and applies at the next menu', (name) => {
    const s = setup();
    s.update.onScreen(name);
    s.options().onNeedRefresh();
    expect(s.updateSW).not.toHaveBeenCalled();
    s.update.onScreen(name);
    expect(s.updateSW).not.toHaveBeenCalled();
    s.update.onScreen('menu');
    expect(s.updateSW).toHaveBeenCalledTimes(1);
  });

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

  it('reloads once when the new worker controls the page at the menu, even if the signal repeats', () => {
    const s = setup();
    s.update.onScreen('menu');
    s.options().onNeedReload();
    s.options().onNeedReload();
    expect(s.reload).toHaveBeenCalledTimes(1);
  });

  it('does not reload on the new worker while not at the menu; reloads at the next menu (once)', () => {
    const s = setup();
    s.update.onScreen('ride');
    s.options().onNeedReload();
    s.options().onNeedReload();
    expect(s.reload).not.toHaveBeenCalled();
    s.update.onScreen('stable');
    expect(s.reload).not.toHaveBeenCalled();
    s.update.onScreen('menu');
    expect(s.reload).toHaveBeenCalledTimes(1);
    s.update.onScreen('ride');
    s.update.onScreen('menu');
    expect(s.reload).toHaveBeenCalledTimes(1);
  });

  it('reports whether a version waits and whether the switch was sent', () => {
    const s = setup();
    expect(s.update.state()).toEqual({ waiting: false, applied: false });
    s.options().onNeedRefresh();
    expect(s.update.state()).toEqual({ waiting: true, applied: false });
    s.update.onScreen('menu');
    expect(s.update.state()).toEqual({ waiting: true, applied: true });
  });

  it('swallows a failing switch', async () => {
    const s = setup();
    s.updateSW.mockReturnValue(Promise.reject(new Error('x')));
    s.update.onScreen('menu');
    expect(() => s.options().onNeedRefresh()).not.toThrow();
    await Promise.resolve();
  });
});

describe('app update: loop guard across page loads', () => {
  it('does not apply again within the gap after an update reload, but does after it', () => {
    const s = setup({ stored: 10_000_000 - (MIN_RELOAD_GAP_MS - 1) });
    s.update.onScreen('menu');
    s.options().onNeedRefresh();
    expect(s.updateSW).not.toHaveBeenCalled();
    expect(s.update.state().applied).toBe(false);

    const later = setup({ stored: 10_000_000 - MIN_RELOAD_GAP_MS });
    later.update.onScreen('menu');
    later.options().onNeedRefresh();
    expect(later.updateSW).toHaveBeenCalledTimes(1);
  });

  it('stores the time of the switch and of the reload', () => {
    const s = setup();
    s.update.onScreen('menu');
    s.options().onNeedRefresh();
    expect(s.data.get(LAST_RELOAD_KEY)).toBe('10000000');
    s.advance(500);
    s.options().onNeedReload();
    expect(s.data.get(LAST_RELOAD_KEY)).toBe('10000500');
  });

  it('works without a usable storage', () => {
    const updateSW = vi.fn(() => Promise.resolve());
    const broken = {
      getItem: () => {
        throw new Error('blocked');
      },
      setItem: () => {
        throw new Error('blocked');
      },
    };
    let options = null;
    const update = installAppUpdate({
      register: (o) => {
        options = o;
        return updateSW;
      },
      doc: document,
      reload: vi.fn(),
      storage: broken,
    });
    update.onScreen('menu');
    options.onNeedRefresh();
    expect(updateSW).toHaveBeenCalledTimes(1);
    update.destroy();
  });
});

describe('app update: page without a controlling worker (first visit)', () => {
  function fakeWorker(state = 'installed') {
    const listeners = [];
    return {
      state,
      listeners,
      addEventListener: (_t, fn) => listeners.push(fn),
      removeEventListener: (_t, fn) => listeners.splice(listeners.indexOf(fn), 1),
      become(next) {
        this.state = next;
        for (const fn of [...listeners]) fn();
      },
    };
  }

  it('reloads once the waiting worker is activated, not before', () => {
    const s = setup({ controlled: false });
    const worker = fakeWorker();
    s.reg.active = fakeWorker('activated'); // the old version's worker, as in the browser
    s.reg.waiting = worker;
    s.update.onScreen('menu');
    s.options().onNeedRefresh();
    expect(s.updateSW).toHaveBeenCalledWith(true);
    expect(s.reload).not.toHaveBeenCalled();
    worker.become('activating');
    expect(s.reload).not.toHaveBeenCalled();
    worker.become('activated');
    worker.become('activated');
    expect(s.reload).toHaveBeenCalledTimes(1);
  });

  it('with a controlled page it waits for the control signal instead', () => {
    const s = setup({ controlled: true });
    const worker = fakeWorker();
    s.reg.waiting = worker;
    s.update.onScreen('menu');
    s.options().onNeedRefresh();
    worker.become('activated');
    expect(s.reload).not.toHaveBeenCalled();
  });

  it('does not fail without a worker object, and without an active worker it has nothing to reload', () => {
    const s = setup({ controlled: false });
    s.update.onScreen('menu');
    expect(() => s.options().onNeedRefresh()).not.toThrow();
    expect(s.reload).not.toHaveBeenCalled();
  });

  it('found during a ride, activated during the ride, reloads only at the next menu', () => {
    const s = setup({ controlled: false });
    const worker = fakeWorker('installing');
    s.reg.installing = worker;
    s.update.onScreen('ride');
    s.options().onNeedRefresh();
    expect(s.updateSW).not.toHaveBeenCalled();
    worker.become('activated'); // the browser activates it by itself: no client to wait for
    s.reg.installing = null; // like the real registration: the worker is now the active one
    s.reg.active = worker;
    expect(s.reload).not.toHaveBeenCalled();
    s.update.onScreen('stable');
    expect(s.reload).not.toHaveBeenCalled();
    s.update.onScreen('menu');
    expect(s.reload).toHaveBeenCalledTimes(1);
    s.update.onScreen('menu');
    expect(s.reload).toHaveBeenCalledTimes(1);
  });

  it('first-visit activated during a ride does not reload until the menu', () => {
    const s = setup({ controlled: false });
    const worker = fakeWorker('installed');
    s.reg.waiting = worker;
    s.update.onScreen('ride');
    s.options().onNeedRefresh();
    worker.become('activating');
    worker.become('activated');
    s.reg.waiting = null;
    s.reg.active = worker;
    expect(s.reload).not.toHaveBeenCalled();
    expect(s.update.state().applied).toBe(false);
    s.update.onScreen('menu');
    expect(s.reload).toHaveBeenCalledTimes(1);
  });

  it('watches the worker found when the registration arrives after the refresh signal', () => {
    // onNeedRefresh came before onRegisteredSW (no registration yet): nobody watched the worker
    const s = setup({ controlled: false, registration: false });
    const worker = fakeWorker('installed');
    s.reg.waiting = worker;
    s.update.onScreen('menu');
    s.options().onNeedRefresh();
    expect(worker.listeners).toHaveLength(0);
    s.options().onRegisteredSW('sw.js', s.reg);
    expect(worker.listeners).toHaveLength(1);
    worker.become('activated');
    expect(s.reload).toHaveBeenCalledTimes(1);
  });

  it('watches the worker found at registration only for a page without a controller', () => {
    const s = setup({ controlled: true, registration: false });
    const worker = fakeWorker('installed');
    s.reg.waiting = worker;
    s.options().onNeedRefresh();
    s.options().onRegisteredSW('sw.js', s.reg);
    expect(worker.listeners).toHaveLength(0);
  });

  it('watches the same worker only once, however often it is reported', () => {
    const s = setup({ controlled: false, registration: false });
    const worker = fakeWorker('installed');
    s.reg.waiting = worker;
    s.update.onScreen('ride');
    s.options().onNeedRefresh();
    s.options().onRegisteredSW('sw.js', s.reg);
    s.options().onRegisteredSW('sw.js', s.reg);
    s.options().onNeedRefresh();
    expect(worker.listeners).toHaveLength(1);
    worker.become('activated');
    s.update.onScreen('menu');
    expect(s.reload).toHaveBeenCalledTimes(1);
  });

  it('removes its listener from the worker once the worker is activated', () => {
    const s = setup({ controlled: false });
    const worker = fakeWorker('installing');
    s.reg.installing = worker;
    s.update.onScreen('menu');
    s.options().onNeedRefresh();
    expect(worker.listeners).toHaveLength(1);
    worker.become('activating');
    expect(worker.listeners).toHaveLength(1);
    worker.become('activated');
    expect(worker.listeners).toHaveLength(0);
  });

  it('worker already active when the menu is reached → reloads once', () => {
    const s = setup({ controlled: false });
    s.update.onScreen('ride');
    s.options().onNeedRefresh(); // already activated meanwhile: no waiting or installing worker left
    s.reg.active = fakeWorker('activated');
    s.update.onScreen('menu');
    expect(s.reload).toHaveBeenCalledTimes(1);
    s.update.onScreen('ride');
    s.update.onScreen('menu');
    expect(s.reload).toHaveBeenCalledTimes(1);
  });
});

describe('app update: controller change of a controlled page', () => {
  it('reloads at the menu when another tab let the new worker take over, without the plugin signal', () => {
    const s = setup({ controlled: true });
    s.update.onScreen('menu');
    s.controllerChange();
    s.controllerChange();
    expect(s.reload).toHaveBeenCalledTimes(1);
  });

  it('defers to the next menu while busy, and does not double-reload with the plugin signal', () => {
    const s = setup({ controlled: true });
    s.update.onScreen('ride');
    s.controllerChange();
    expect(s.reload).not.toHaveBeenCalled();
    s.update.onScreen('menu');
    expect(s.reload).toHaveBeenCalledTimes(1);
    s.options().onNeedReload();
    expect(s.reload).toHaveBeenCalledTimes(1);
  });

  it('ignores the controller change of a page that had no controller at start (first visit)', () => {
    const s = setup({ controlled: false });
    s.update.onScreen('menu');
    s.controllerChange();
    expect(s.reload).not.toHaveBeenCalled();
  });

  it('does not reload when the controller goes away (site data cleared), not even at the menu', () => {
    const s = setup({ controlled: true });
    s.update.onScreen('menu');
    s.setControlled(false);
    s.controllerChange();
    expect(s.reload).not.toHaveBeenCalled();
  });

  it('stops listening on destroy', () => {
    const s = setup({ controlled: true });
    expect(s.controllerListeners).toHaveLength(1);
    s.update.destroy();
    expect(s.controllerListeners).toHaveLength(0);
  });
});

describe('app update: per-page applied guard on its own', () => {
  it('sends the switch once even when no storage works (no loop guard across loads)', () => {
    const s = setup({ brokenStorage: true });
    s.update.onScreen('menu');
    s.options().onNeedRefresh();
    s.update.onScreen('ride');
    s.update.onScreen('menu');
    s.options().onNeedRefresh();
    expect(s.updateSW).toHaveBeenCalledTimes(1);
  });

  it('sends the switch once even when the gap since the last reload has passed', () => {
    const s = setup();
    s.update.onScreen('menu');
    s.options().onNeedRefresh();
    s.advance(MIN_RELOAD_GAP_MS + 1);
    s.update.onScreen('ride');
    s.update.onScreen('menu');
    s.options().onNeedRefresh();
    expect(s.updateSW).toHaveBeenCalledTimes(1);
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
