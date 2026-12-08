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
      // No skipWaiting/clientsClaim: a new version waits until all tabs are closed
      // (rule 5). There is deliberately no update notice. The listener the plugin generates for the
      // SKIP_WAITING message stays unused: the app must never send that message.
      registerType: 'prompt',
      injectRegister: 'script',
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
