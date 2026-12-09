// Offline start and update behaviour on the built output (rule 5: a new version is applied at the
// main menu without closing the tab, never during a ride).
// Why not a unit test: all of it needs the built dist/ and a real browser with a real service worker
// (install, offline cache, update lifecycle) or the real WebP decoding. The precache size test opens
// no page, but it reads dist/sw.js and the size of the built bundle, which exist only after
// `npm run build`; the gates run the unit tests before the build, so a Vitest test could not see them.
import { expect, test } from '@playwright/test';
import { createServer } from 'node:http';
import { cpSync, existsSync, mkdtempSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { extname, join, normalize } from 'node:path';
import { tmpdir } from 'node:os';
import { stableAssetPlan } from '../../src/adapters/view3d/stable/stable-asset-plan.js';
import { REGISTER_FILES, SAVE_KEY } from './helpers.js';

const TYPES = {
  '.html': 'text/html',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.webmanifest': 'application/manifest+json',
};

function startServer(getRoot) {
  const server = createServer((req, res) => {
    const path = normalize(decodeURIComponent(new URL(req.url, 'http://x').pathname));
    let file = join(getRoot(), path === '/' ? 'index.html' : path);
    if (!existsSync(file)) file = join(getRoot(), 'index.html');
    res.setHeader('Content-Type', TYPES[extname(file)] ?? 'application/octet-stream');
    res.setHeader('Cache-Control', 'no-cache');
    res.end(readFileSync(file));
  });
  return new Promise((resolve) => server.listen(0, () => resolve(server)));
}

function makeVersionB(distDir) {
  const dir = mkdtempSync(join(tmpdir(), 'zhf-v2-'));
  cpSync(distDir, dir, { recursive: true });
  const indexPath = join(dir, 'index.html');
  writeFileSync(
    indexPath,
    readFileSync(indexPath, 'utf8').replace(
      '<head>',
      '<head><meta name="app-version" content="B">',
    ),
  );
  const swPath = join(dir, 'sw.js');
  const sw = readFileSync(swPath, 'utf8').replace(
    /(url:\s*"index\.html",\s*revision:\s*")[^"]+/,
    '$1version-b',
  );
  writeFileSync(swPath, sw);
  return dir;
}

// 'reloading' while the page switches to the new version (the evaluate meets the navigation)
const versionOf = (page) =>
  page
    .evaluate(() => document.querySelector('meta[name="app-version"]')?.content ?? 'A')
    .catch(() => 'reloading');

test.describe('PWA', () => {
  test.skip(({ browserName }) => browserName !== 'chromium', 'service worker control in Chromium');

  test('starts offline after the first load', async ({ browser }) => {
    const server = await startServer(() => 'dist');
    const url = `http://localhost:${server.address().port}/`;
    const context = await browser.newContext();
    const page = await context.newPage();
    await page.goto(url);
    await page.evaluate(() => navigator.serviceWorker.ready);
    await context.setOffline(true);
    await page.reload();
    const menu = page.locator('[data-screen="menu"]');
    const namePrompt = page.locator('[data-screen="namePrompt"]');
    const no3d = page.locator('[data-notice="no3d"]');
    await expect(menu.or(namePrompt).or(no3d).first()).toBeVisible();
    if (await namePrompt.isVisible()) {
      await page.locator('[data-action="skip"]').click();
      await page.locator('[data-action="help-done"]').click();
      await expect(menu).toBeVisible();
    }
    // without WebGL the game shows its notice instead; with WebGL a free ride must start offline
    if (await menu.isVisible()) {
      await page.locator('[data-entry="free"]').click();
      await expect(page.locator('[data-screen="ride"]')).toBeVisible();
      await page.waitForFunction(
        () => document.querySelector('canvas.scene-canvas')?.clientWidth > 0,
      );
    }
    await context.close();
    server.close();
  });

  test('the precache names every file of the asset register and stays under 2 MiB', async () => {
    const sw = readFileSync(join('dist', 'sw.js'), 'utf8');
    const entries = [...sw.matchAll(/url:"([^"]+)"/g)].map((m) => m[1]);
    for (const path of REGISTER_FILES) expect(entries, path).toContain(path);
    const bytes = entries.reduce((sum, url) => sum + statSync(join('dist', url)).size, 0);
    expect(bytes).toBeLessThanOrEqual(2 * 1024 * 1024);
  });

  for (const level of ['low', 'medium', 'high']) {
    test(`opens the stable with all of its texture files offline on ${level}`, async ({
      browser,
      browserName,
    }) => {
      test.setTimeout(180_000);
      const server = await startServer(() => 'dist');
      const url = `http://localhost:${server.address().port}/`;
      const context = await browser.newContext();
      const page = await context.newPage();
      await page.addInitScript(
        ({ key, graphicsLevel }) => {
          if (localStorage.getItem(key)) return;
          localStorage.setItem(
            key,
            JSON.stringify({
              version: 1,
              horse: { nameAnswered: true, name: 'Blitz' },
              settings: { lang: 'en', controlsHelpSeen: true, graphicsAuto: false, graphicsLevel },
            }),
          );
        },
        { key: SAVE_KEY, graphicsLevel: level },
      );
      await page.goto(`${url}?testhooks`);
      await page.evaluate(() => navigator.serviceWorker.ready);
      await context.setOffline(true);
      await page.reload();
      const menu = page.locator('[data-screen="menu"]');
      const no3d = page.locator('[data-notice="no3d"]');
      await expect(menu.or(no3d).first()).toBeVisible();
      // these browsers have WebGL here: the proof must not pass by the notice that there is none
      const needsWebgl = ['chromium', 'msedge'].includes(browserName);
      if (needsWebgl) await expect(menu).toBeVisible();
      if (await menu.isVisible()) {
        await page.locator('[data-entry="free"]').click();
        await expect(page.locator('[data-screen="ride"]')).toBeVisible();
        const n = await page.evaluate(() => window.__zhfTest.useScene('stable'));
        await page.waitForFunction(
          (number) => window.__zhfTest.scene().requests[number - 1]?.state === 'done',
          n,
          { polling: 100, timeout: 120_000 },
        );
        const assets = await page.evaluate(() => window.__zhfTest.stable().assets);
        expect(assets.failed).toEqual([]);
        expect(assets.pending).toBe(0);
        expect(assets.loaded).toEqual(stableAssetPlan(level).map((entry) => entry.id));
      }
      await context.close();
      server.close();
    });
  }

  // A player with a named horse and the help already seen lands on the main menu at once.
  const seedSave = (page, extra = {}) =>
    page.addInitScript(
      ({ key, data }) => {
        if (localStorage.getItem(key)) return;
        localStorage.setItem(
          key,
          JSON.stringify({
            version: 1,
            horse: { nameAnswered: true, name: 'Blitz' },
            settings: { lang: 'en', controlsHelpSeen: true },
            ...data,
          }),
        );
      },
      { key: SAVE_KEY, data: extra },
    );

  // Opens version A, lets its worker control the page, then makes version B available on the server
  // and asks the browser for it (the app itself asks at start, on return and every 30 minutes).
  async function openWithVersionB(browser) {
    let root = 'dist';
    const server = await startServer(() => root);
    const url = `http://localhost:${server.address().port}/?testhooks`;
    const context = await browser.newContext();
    const page = await context.newPage();
    await seedSave(page, { futureArea: { kept: true } });
    await page.goto(url);
    await page.evaluate(() => navigator.serviceWorker.ready);
    await page.reload(); // from now on the worker controls the page
    await page.locator('[data-screen="menu"]').waitFor();
    expect(await versionOf(page)).toBe('A');
    root = makeVersionB('dist');
    return { server, context, page, url };
  }

  const checkForUpdate = (page) =>
    page.evaluate(async () => (await navigator.serviceWorker.getRegistration()).update());

  const waitForWaiting = (page) =>
    page.evaluate(
      () =>
        new Promise((resolve) => {
          const check = async () => {
            const reg = await navigator.serviceWorker.getRegistration();
            return reg?.waiting ? resolve() : setTimeout(check, 100);
          };
          check();
        }),
    );

  test('a new version is applied at the main menu without closing the tab, save data is kept', async ({
    browser,
  }) => {
    const { server, context, page } = await openWithVersionB(browser);
    await checkForUpdate(page);
    // The tab stays open: the app switches by itself (the page reloads onto version B)
    await expect.poll(() => versionOf(page), { timeout: 15_000 }).toBe('B');
    await expect(page.locator('[data-screen="menu"]')).toBeVisible();
    const save = await page.evaluate(() =>
      JSON.parse(localStorage.getItem('zoes-horse-farm.save')),
    );
    expect(save.settings.lang).toBe('en');
    expect(save.futureArea).toEqual({ kept: true });
    await context.close();
    server.close();
  });

  test('a new version waits during a ride and is applied at the next main menu', async ({
    browser,
  }) => {
    const { server, context, page } = await openWithVersionB(browser);
    await page.locator('[data-entry="free"]').click();
    await expect(page.locator('[data-screen="ride"]')).toBeVisible();
    await checkForUpdate(page);
    await waitForWaiting(page);
    // The ride is not interrupted: still version A, still riding, the new version still waits
    await page.waitForTimeout(1500);
    expect(await versionOf(page)).toBe('A');
    await expect(page.locator('[data-screen="ride"]')).toBeVisible();
    expect(
      await page.evaluate(async () =>
        Boolean((await navigator.serviceWorker.getRegistration()).waiting),
      ),
    ).toBe(true);
    // Back at the main menu → the switch happens
    await page.evaluate(() => window.__zhfTest.go('menu'));
    await expect.poll(() => versionOf(page), { timeout: 15_000 }).toBe('B');
    await expect(page.locator('[data-screen="menu"]')).toBeVisible();
    await context.close();
    server.close();
  });
});
