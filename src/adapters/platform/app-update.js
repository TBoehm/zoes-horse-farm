// Always the newest version (rule 5): the app looks for a new version at start, whenever the page
// becomes visible again and every 30 minutes, and switches to a waiting version only at the main
// menu (never during a ride or a stable sequence). No notice, no button.
//
// The service worker never takes over a page by itself (workbox skipWaiting/clientsClaim stay off,
// lazy chunks of the old page could vanish): this module sends the SKIP_WAITING message itself,
// through the `updateSW` function of vite-plugin-pwa (`virtual:pwa-register`), which also reloads
// the page once the new worker controls it. The save game is written synchronously to
// localStorage on every change (rule 45), so nothing is pending at the reload.

/** How often an open app asks for a new version (not a game value). */
export const UPDATE_CHECK_INTERVAL_MS = 30 * 60 * 1000;

/** The only screen at which a waiting version is applied. */
export const SAFE_SCREEN = 'menu';

/**
 * @param {{
 *   register: (options: object) => ((reloadPage?: boolean) => Promise<void>),
 *   doc?: EventTarget & { visibilityState?: string },
 *   reload?: () => void,
 *   setIntervalFn?: typeof setInterval,
 *   clearIntervalFn?: typeof clearInterval,
 * }} deps `register` is `registerSW` of `virtual:pwa-register`
 * @returns {{ onScreen(name: string | null): void, destroy(): void }}
 */
export function installAppUpdate({
  register,
  doc = document,
  reload = () => window.location.reload(),
  setIntervalFn = (fn, ms) => setInterval(fn, ms),
  clearIntervalFn = (id) => clearInterval(id),
}) {
  let registration = null;
  let screen = null;
  let waiting = false;
  let applied = false; // one switch per page load: a failing or repeating signal never loops
  let reloaded = false;
  let updateSW = null;
  let intervalId = null;

  function check() {
    try {
      // `update()` rejects when offline: that is fine, the next check tries again
      registration?.update()?.catch(() => {});
    } catch {
      // a broken registration must never break the game
    }
  }

  function apply() {
    if (!waiting || applied || screen !== SAFE_SCREEN || !updateSW) return;
    applied = true;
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
      immediate: true,
      onRegisteredSW: (_url, reg) => {
        registration = reg ?? null;
        check();
      },
      onNeedRefresh: () => {
        waiting = true;
        apply();
      },
      onNeedReload: () => {
        if (reloaded) return;
        reloaded = true;
        reload();
      },
      onRegisterError: () => {},
    });
    doc.addEventListener('visibilitychange', onVisibility);
    intervalId = setIntervalFn(check, UPDATE_CHECK_INTERVAL_MS);
  } catch {
    // no service worker support: the app runs as before
  }

  return {
    onScreen(name) {
      screen = name;
      apply();
    },
    destroy() {
      doc.removeEventListener('visibilitychange', onVisibility);
      if (intervalId !== null) clearIntervalFn(intervalId);
      intervalId = null;
    },
  };
}
