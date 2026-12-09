import { expect, test } from '@playwright/test';
import { hasWebGL, openMenu, watchPage, webglOrSkip } from './helpers.js';

// Why these are browser tests (a unit test cannot prove them): the real boot of the built app with
// a real WebGL context, the network and the console; the real localStorage, sessionStorage and
// history across a page reload; the build version injected by vite; real touch-device emulation
// and viewport changes; the real service worker. Rules, texts, the screens' own flows and the
// manifest fields are unit-tested (settings-screen.test.js, notices.test.js, webgl.test.js,
// main.test.js, local-store.test.js, tests/build/pwa-manifest.test.js).

// Real boot of the built app: WebGL context, console errors, network requests.
test('page loads, main menu appears, no errors, no forbidden files', async ({
  page,
  browserName,
}) => {
  const watch = watchPage(page);
  await page.goto('./');
  const required = (process.env.SMOKE_REQUIRE_WEBGL ?? 'chromium,msedge').split(',');
  if (required.includes(browserName)) expect(await hasWebGL(page)).toBe(true);
  if (await hasWebGL(page)) {
    await openMenu(page);
    await expect(page.locator('[data-screen="menu"]')).toBeVisible();
    await expect(page.locator('.game-title')).toHaveText("Zoe's Horse Farm");
    await expect(page.locator('[data-entry="settings"]')).toBeVisible();
  } else {
    // Browser without WebGL (e.g. some CI runs): the notice must appear then (rule 7)
    test.info().annotations.push({ type: 'info', description: 'no WebGL in the test browser' });
    await expect(page.locator('[data-notice="no3d"]')).toBeVisible();
  }
  await page.waitForLoadState('networkidle');
  expect(watch.errors).toEqual([]);
  expect(watch.forbidden).toEqual([]);
});

// Why not a unit test: the saved language has to survive a real reload and be applied by the boot
// of the built app (the immediate re-render is unit-tested in settings-screen.test.js).
test('the chosen language is still there after a reload', async ({ page, browserName }) => {
  await page.goto('./');
  await webglOrSkip(page, test, browserName);
  await openMenu(page);
  await page.click('[data-entry="settings"]');
  await page.click('[data-name="lang"][data-value="en"]');
  await page.reload();
  await expect(page.locator('[data-entry="settings"]')).toHaveText('Settings');
});

// Why not a unit test: the version string is injected by the real vite build, and the line has to
// scroll into the real viewport (the format is unit-tested in tests/build/app-version.test.js).
test('the settings show the build version at the bottom (rule 58)', async ({
  page,
  browserName,
}) => {
  await page.goto('./');
  await webglOrSkip(page, test, browserName);
  await openMenu(page);
  await page.click('[data-entry="settings"]');
  const line = page.locator('.panel-settings [data-field="version"]');
  await expect(line).toHaveText(/^Version (\d{4}-\d{2}-\d{2} · [0-9a-f]{7}|dev)$/);
  await line.scrollIntoViewIfNeeded();
  await expect(line).toBeInViewport();
});

// Why not a unit test: real touch-device emulation (touch points, pointer media queries) and a real
// viewport change; the notice logic is unit-tested in notices.test.js.
test.describe('touch device in portrait', { tag: '@variant' }, () => {
  test.use({ viewport: { width: 400, height: 800 }, hasTouch: true, isMobile: true });
  test('shows the rotate notice', async ({ page, browserName }) => {
    test.skip(browserName === 'firefox', 'isMobile is not supported by Firefox');
    await page.goto('./');
    await webglOrSkip(page, test, browserName);
    await expect(page.locator('[data-notice="rotate"]')).toBeVisible();
    await page.setViewportSize({ width: 800, height: 400 });
    await expect(page.locator('[data-notice="rotate"]')).toBeHidden();
  });
});

// Why not a unit test: the "once per session" marker has to survive a real page reload, in
// sessionStorage and, without any storage, in history.state. The notice itself, its dismiss button
// and the usable app are unit-tested (notices.test.js, local-store.test.js).
for (const variant of ['localStorage', 'both storages']) {
  test(`saving blocked (${variant}): notice once per session, app usable`, async ({
    page,
    browserName,
  }) => {
    await page.addInitScript((both) => {
      const original = Storage.prototype.setItem;
      Storage.prototype.setItem = function (key, value) {
        if (both || this === window.localStorage) {
          throw new DOMException('quota', 'QuotaExceededError');
        }
        return original.call(this, key, value);
      };
    }, variant !== 'localStorage');
    await page.goto('./');
    await webglOrSkip(page, test, browserName);
    await expect(page.locator('[data-notice="save"]')).toBeVisible();
    // A reload is not a new session (rule 46)
    await page.reload();
    await page.locator('[data-screen="menu"], [data-screen="namePrompt"]').first().waitFor();
    await expect(page.locator('[data-notice="save"]')).toHaveCount(0);
  });
}

// Why not a unit test: the built page has to link a manifest that is really served, and the real
// service worker has to register (the manifest fields are unit-tested in
// tests/build/pwa-manifest.test.js).
test('PWA: manifest and service worker present', async ({ page }) => {
  await page.goto('./');
  const manifestHref = await page.getAttribute('link[rel="manifest"]', 'href');
  expect(manifestHref).toBeTruthy();
  const res = await page.request.get(new URL(manifestHref, page.url()).toString());
  expect(res.ok()).toBe(true);
  const hasSw = await page.evaluate(async () => {
    const reg = await navigator.serviceWorker.ready;
    return Boolean(reg.active);
  });
  expect(hasSw).toBe(true);
});
