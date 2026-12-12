// The web app manifest (PWA), shared by vite.config.js and the manifest test.
export const manifest = {
  name: "Zoe's Horse Farm",
  short_name: "Zoe's Horse Farm",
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
};
