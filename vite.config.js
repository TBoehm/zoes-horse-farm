import { defineConfig } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';
import { currentAppVersion } from './scripts/app-version.mjs';
import { manifest } from './scripts/pwa-manifest.mjs';

export default defineConfig({
  base: './',
  // Commit date + short sha of this build, or "dev" (rule 58)
  define: { __APP_VERSION__: JSON.stringify(currentAppVersion()) },
  build: {
    target: 'es2020',
    chunkSizeWarningLimit: 1500,
  },
  plugins: [
    VitePWA({
      // No skipWaiting/clientsClaim: a new worker never takes over a page by itself (lazy chunks of
      // the old page could vanish). The app registers the worker itself (virtual:pwa-register in
      // main.js, injectRegister false) and sends SKIP_WAITING at the main menu (rule 5,
      // adapters/platform/app-update.js). There is deliberately no update notice.
      registerType: 'prompt',
      injectRegister: false,
      manifest,
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg,png,webmanifest,webp}'],
        skipWaiting: false,
        clientsClaim: false,
        cleanupOutdatedCaches: true,
        navigateFallback: 'index.html',
        maximumFileSizeToCacheInBytes: 4 * 1024 * 1024,
      },
    }),
  ],
});
