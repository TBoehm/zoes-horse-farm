// Always the newest version (rule 5): the app looks for a new version at start, whenever the page
// becomes visible again and every 30 minutes, and switches to a waiting version only at the main
// menu (never during a ride or a stable sequence). No notice, no button.
//
// The service worker never takes over a page by itself (workbox skipWaiting/clientsClaim stay off,
// lazy chunks of the old page could vanish): this module sends the SKIP_WAITING message itself,
// through the `updateSW` function of vite-plugin-pwa (`virtual:pwa-register`), which also reloads
// the page once the new worker controls it. The save game is written synchronously to
// localStorage on every change (rule 45), so nothing is pending at the reload.
//
// Several tabs: the new worker takes control of every open tab, and the plugin then asks each of
// them to reload. A tab that is not at the main menu keeps its old code running (the app loads no
// lazy chunks after start) and reloads at its next main menu. A tab that no worker controls yet
// (first visit, no clientsClaim) gets no such signal; it waits for the new worker to be active and
// reloads itself. Loop guard: one switch per page load and none within MIN_RELOAD_GAP_MS of the
// last update reload of this tab (sessionStorage survives the reload).

/** How often an open app asks for a new version (not a game value). */
export const UPDATE_CHECK_INTERVAL_MS = 30 * 60 * 1000;

/** No second update reload of a tab within this time (loop guard across page loads). */
export const MIN_RELOAD_GAP_MS = 2 * 60 * 1000;

/** Key of the last update reload (milliseconds since the epoch) in the session storage. */
export const LAST_RELOAD_KEY = 'zoes-horse-farm.update-reload-at';

/** The only screen at which a waiting version is applied. */
export const SAFE_SCREEN = 'menu';

/**
 * @param {{
 *   register: (options: object) => ((reloadPage?: boolean) => Promise<void>),
 *   doc?: EventTarget & { visibilityState?: string },
 *   reload?: () => void,
 *   storage?: { getItem(key: string): string | null, setItem(key: string, value: string): void } | null,
 *   now?: () => number,
 *   hasController?: () => boolean,
 *   onControllerChange?: (callback: () => void) => (() => void),
 *   setIntervalFn?: typeof setInterval,
 *   clearIntervalFn?: typeof clearInterval,
 * }} deps `register` is `registerSW` of `virtual:pwa-register`
 * @returns {{
 *   onScreen(name: string | null): void,
 *   state(): { waiting: boolean, applied: boolean },
 *   destroy(): void,
 * }}
 */
export function installAppUpdate({
  register,
  doc = document,
  reload = () => window.location.reload(),
  setIntervalFn = (fn, ms) => setInterval(fn, ms),
  clearIntervalFn = (id) => clearInterval(id),
  storage = defaultStorage(),
  now = () => Date.now(),
  hasController = () => Boolean(globalThis.navigator?.serviceWorker?.controller),
  onControllerChange = defaultOnControllerChange,
}) {
  let registration = null;
  let screen = null;
  let waiting = false;
  let applied = false; // one switch per page load: a failing or repeating signal never loops
  let reloaded = false;
  let pendingReload = false; // the new worker took over while this tab was busy
  let updateSW = null;
  let intervalId = null;
  let unsubscribeController = () => {};
  let watchedWorker = null;
  const wasControlled = hasController(); // a page without a controller never sees a takeover

  function check() {
    try {
      // `update()` rejects when offline: that is fine, the next check tries again
      registration?.update()?.catch(() => {});
    } catch {
      // a broken registration must never break the game
    }
  }

  function recentlyReloaded() {
    try {
      const last = Number(storage?.getItem(LAST_RELOAD_KEY));
      return Number.isFinite(last) && last > 0 && now() - last < MIN_RELOAD_GAP_MS;
    } catch {
      return false;
    }
  }

  function markReload() {
    try {
      storage?.setItem(LAST_RELOAD_KEY, String(now()));
    } catch {
      // a blocked storage only weakens the loop guard
    }
  }

  // Reloads once, and only at the main menu; elsewhere it is remembered for the next menu.
  function reloadWhenSafe() {
    if (reloaded) return;
    if (screen !== SAFE_SCREEN) {
      pendingReload = true;
      return;
    }
    pendingReload = false;
    reloaded = true;
    markReload();
    reload();
  }

  // An uncontrolled page (first visit) never sees the new worker take control, and the browser
  // activates that worker by itself right after its install (no client to wait for): reload once
  // it is active, deferred to the menu by reloadWhenSafe.
  function reloadWhenActivated() {
    const worker = registration?.installing ?? registration?.waiting;
    if (!worker || worker === watchedWorker) return;
    watchedWorker = worker;
    const onChange = () => {
      if (worker.state !== 'activated') return;
      worker.removeEventListener?.('statechange', onChange);
      reloadWhenSafe();
    };
    worker.addEventListener?.('statechange', onChange);
    onChange();
  }

  function apply() {
    if (!waiting || applied || screen !== SAFE_SCREEN || !updateSW) return;
    if (recentlyReloaded()) return;
    applied = true;
    markReload();
    if (!wasControlled && !hasController()) {
      // the worker may have activated while the page was busy: nothing waits any more
      if (!registration?.waiting && !registration?.installing && registration?.active) {
        reloadWhenSafe();
        return;
      }
      reloadWhenActivated();
    }
    try {
      Promise.resolve(updateSW(true)).catch(() => {});
    } catch {
      // see check()
    }
  }

  const onVisibility = () => {
    if (doc.visibilityState === 'visible') check();
  };

  try {
    updateSW = register({
      immediate: false, // registers after the load event, so it does not compete with the 3D start
      onRegisteredSW: (_url, reg) => {
        registration = reg ?? null;
        check();
        // the refresh signal may have come first, when there was no registration to watch yet
        if (waiting && !hasController()) reloadWhenActivated();
      },
      onNeedRefresh: () => {
        waiting = true;
        if (!hasController()) reloadWhenActivated(); // do not wait for the menu to watch it
        apply();
      },
      onNeedReload: reloadWhenSafe,
      onRegisterError: () => {},
    });
    doc.addEventListener('visibilitychange', onVisibility);
    // independent of the plugin's onNeedReload (a 200 ms timer race in workbox-window)
    unsubscribeController = onControllerChange(() => {
      // no controller any more (site data cleared): nothing new to switch to
      if (wasControlled && hasController()) reloadWhenSafe();
    });
    intervalId = setIntervalFn(check, UPDATE_CHECK_INTERVAL_MS);
  } catch {
    // no service worker support: the app runs as before
  }

  return {
    onScreen(name) {
      screen = name;
      if (pendingReload) reloadWhenSafe();
      else apply();
    },
    state: () => ({ waiting, applied }),
    destroy() {
      doc.removeEventListener('visibilitychange', onVisibility);
      if (intervalId !== null) clearIntervalFn(intervalId);
      intervalId = null;
      unsubscribeController();
      unsubscribeController = () => {};
    },
  };
}

function defaultStorage() {
  try {
    return globalThis.sessionStorage ?? null;
  } catch {
    return null;
  }
}

function defaultOnControllerChange(callback) {
  const container = globalThis.navigator?.serviceWorker;
  if (!container?.addEventListener) return () => {};
  container.addEventListener('controllerchange', callback);
  return () => container.removeEventListener('controllerchange', callback);
}
