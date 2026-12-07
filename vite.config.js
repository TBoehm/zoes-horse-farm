import { defineConfig } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';
import { currentAppVersion } from './scripts/app-version.mjs';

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
      manifest: {
        name: "Zoe's Horse Farm",
        short_name: 'Horse Farm',
        description: 'Springreiten üben – Show jumping practice',
        lang: 'de',
        start_url: './',
        scope: './',
        display: 'standalone',
        orientation: 'landscape',
        background_color: '#2f5f2b',
        theme_color: '#3f7d3a',
        icons: [
          { src: 'icon.svg', sizes: 'any', type: 'image/svg+xml', purpose: 'any' },
          { src: 'generated/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
          { src: 'generated/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
          {
            src: 'generated/icon-maskable-512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'maskable',
          },
        ],
      },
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
