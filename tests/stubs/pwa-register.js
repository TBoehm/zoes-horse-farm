// Stand-in for `virtual:pwa-register` (exists only in the Vite build) in Vitest: no service worker.
export function registerSW() {
  return async () => {};
}
