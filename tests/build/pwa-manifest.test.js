import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { manifest } from '../../scripts/pwa-manifest.mjs';

describe('PWA manifest', () => {
  it('opens as a stand-alone app in landscape, starting at its own root', () => {
    expect(manifest.display).toBe('standalone');
    expect(manifest.orientation).toBe('landscape');
    expect(manifest.start_url).toBe('./');
    expect(manifest.scope).toBe('./');
  });

  it('has a 512 px icon for "any" and one for "maskable", and a vector icon', () => {
    const purposes = manifest.icons.filter((i) => i.sizes === '512x512').map((i) => i.purpose);
    expect(purposes).toEqual(expect.arrayContaining(['any', 'maskable']));
    expect(manifest.icons.some((i) => i.sizes === '192x192')).toBe(true);
    expect(manifest.icons.some((i) => i.type === 'image/svg+xml')).toBe(true);
  });

  it('names the app with Zoe everywhere, also under the icon of the installed app', () => {
    expect(manifest.name).toBe("Zoe's Horse Farm");
    expect(manifest.short_name).toBe("Zoe's Horse Farm");
  });

  it('gives the app on the home screen of an iPad or iPhone the same name', () => {
    const html = readFileSync(new URL('../../index.html', import.meta.url), 'utf8');
    expect(html).toContain(
      '<meta name="apple-mobile-web-app-title" content="Zoe\'s Horse Farm" />',
    );
  });
});
