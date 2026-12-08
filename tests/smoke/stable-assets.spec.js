// STA-025a in the browser: the free texture files of the stable. They are loaded when the stable is
// built for the first time, only files of the asset register are fetched, each at most once over
// ten switches, a blocked file only makes the stable look simpler (stand-in textures, same meshes
// and programs), and a lost context brings every texture back. The tests wait for reported states
// (`__zhfTest.stable()`, `scene()`), never for fixed times. Chromium only.
//
// Why browser tests and not unit tests: the real network (the built media files are served and
// fetched, exactly the plan's files, aborted requests through the real loaders), the real decode into
// textures, the real shader program count and GPU memory of the WebGL renderer, the real console and a
// real context loss. The logic behind it is proven in stable-asset-plan.test.js,
// asset-loader.test.js and stable-scene.test.js (fake renderer).
import { expect, test } from '@playwright/test';
import { stableAssetPlan } from '../../src/adapters/view3d/stable/stable-asset-plan.js';
import {
  KNOWN_BROWSER_WARNINGS,
  NAMED,
  openGameMenu,
  startFreeRide,
  watchPage,
} from './helpers.js';

test.use({ viewport: { width: 640, height: 400 } });

// Chromium's driver note about pixel readback (a stall of the GPU) is no message of the game.
const DRIVER_READBACK_WARNING = /GL Driver Message.*GPU stall due to ReadPixels/;

// Shader programs of the stable before STA-025a, on every level, as the app counts them
// (docs/specs/pferdestall/STA-025-messwerte.md, "Ausgangswerte": 13 in the scratch renderer, which
// has one program more than the app, 12 in the app): "low" keeps them, "medium" and "high" may add
// one.
const BASELINE_PROGRAMS = 12;
const programsOfStable = (memory) => memory.programs - memory.shadowPrograms;
const expectProgramsInBudget = (memory, level) => {
  const programs = programsOfStable(memory);
  expect(programs, `${level} programs`).toBeGreaterThanOrEqual(BASELINE_PROGRAMS);
  expect(programs, `${level} programs`).toBeLessThanOrEqual(
    BASELINE_PROGRAMS + (level === 'low' ? 0 : 1),
  );
};

const WAIT = { polling: 100, timeout: 150_000 };
const manual = (level) => ({ ...NAMED, settings: { graphicsAuto: false, graphicsLevel: level } });
const idsOf = (level) => stableAssetPlan(level).map((e) => e.id);

const useScene = (page, kind) => page.evaluate((k) => window.__zhfTest.useScene(k), kind);
const sceneInfo = (page) => page.evaluate(() => window.__zhfTest.scene());
const gpuMemory = (page) => page.evaluate(() => window.__zhfTest.gpuMemory());
const stableAssets = (page) => page.evaluate(() => window.__zhfTest.stable()?.assets ?? null);

async function switchTo(page, kind) {
  const n = await useScene(page, kind);
  expect(n).not.toBe(false);
  await page.waitForFunction(
    (number) => window.__zhfTest.scene().requests[number - 1]?.state !== 'pending',
    n,
    WAIT,
  );
  expect((await sceneInfo(page)).requests[n - 1].state).toBe('done');
}

const waitFrames = (page, count = 3) =>
  page.waitForFunction(
    (c) => {
      const s = window.__zhfTest.scene();
      return s.kind !== null && s.frames >= c;
    },
    count,
    WAIT,
  );

async function startRide(page, browserName, level) {
  await openGameMenu(page, test, browserName, { lang: 'en', save: manual(level) });
  await startFreeRide(page);
}

/** Every response with a status of 400 or more, and every request of a media file (counted by url). */
function watchMedia(page) {
  const failures = [];
  const requests = new Map();
  page.on('response', (response) => {
    // every response of the page, not only the media ones: no request may fail
    if (response.status() >= 400) failures.push(`${response.status()} ${response.url()}`);
  });
  page.on('request', (request) => {
    if (!request.url().includes('/media/')) return;
    requests.set(request.url(), (requests.get(request.url()) ?? 0) + 1);
  });
  return { failures, requests };
}

test.describe('stable texture files (STA-025a)', () => {
  test.skip(({ browserName }) => browserName !== 'chromium', 'WebGL and the service worker');

  // Why not a unit test: real requests and responses of the built files, the real shader program count
  // and the real console on each level.
  for (const level of ['low', 'medium', 'high']) {
    test(`A1: ${level}, every file of the plan is loaded, nothing else is fetched`, async ({
      page,
      browserName,
    }) => {
      test.setTimeout(180_000);
      const watch = watchPage(page);
      const media = watchMedia(page);
      await startRide(page, browserName, level);
      await switchTo(page, 'stable');
      // five frames: on "high" the dust and the glow are drawn too (STA-025b)
      await waitFrames(page, 5);
      const assets = await stableAssets(page);
      expect(assets.failed).toEqual([]);
      expect(assets.pending).toBe(0);
      expect(assets.loaded).toEqual(idsOf(level));
      expect(assets.requested).toEqual(idsOf(level));
      expectProgramsInBudget(await gpuMemory(page), level);
      expect(media.failures).toEqual([]);
      expect([...media.requests.keys()].length).toBe(idsOf(level).length);
      expect(watch.errors).toEqual([]);
      expect(watch.forbidden).toEqual([]);
      // the console stays quiet: no warning besides the known ones of the browser, no log line
      const known = [...KNOWN_BROWSER_WARNINGS, DRIVER_READBACK_WARNING];
      expect(watch.warnings.filter((w) => !known.some((re) => re.test(w)))).toEqual([]);
      expect(watch.logs).toEqual([]);
    });
  }

  // Why not a unit test: real request counts over ten switches and real GPU memory not growing.
  test('A2: ten round trips load each file once and leave nothing behind', async ({
    page,
    browserName,
  }) => {
    test.setTimeout(240_000);
    const watch = watchPage(page);
    const media = watchMedia(page);
    await startRide(page, browserName, 'medium');
    // what the arena holds before the stable was ever built: a first visit must not leak beyond it
    const arena = await gpuMemory(page);
    await switchTo(page, 'stable');
    await waitFrames(page);
    await switchTo(page, 'arena');
    const first = await gpuMemory(page);
    for (const key of ['geometries', 'textures', 'programs']) {
      expect(first[key], `after the first visit: ${key}`).toBeLessThanOrEqual(arena[key]);
    }
    for (let i = 0; i < 10; i += 1) {
      await switchTo(page, 'stable');
      await switchTo(page, 'arena');
    }
    await waitFrames(page);
    const last = await gpuMemory(page);
    for (const key of ['geometries', 'textures', 'programs']) {
      expect(last[key], key).toBeLessThanOrEqual(first[key]);
    }
    expect(Math.max(...media.requests.values())).toBe(1);
    expect(media.failures).toEqual([]);
    expect(watch.errors).toEqual([]);
    expect(watch.forbidden).toEqual([]);
  });

  // No service worker: the one of the first page would answer the media requests of the blocked page
  // from its precache, and the route that blocks them would never see them.
  test.describe('blocked files', () => {
    test.use({ serviceWorkers: 'block' });

    // Why not a unit test: real aborted requests through the real three.js loaders, the same real GPU
    // geometries and programs as with the files, the real console (one own warning per id, at most one
    // browser line per blocked url) and no notice in the real DOM.

    for (const level of ['low', 'medium', 'high']) {
      test(`A3: ${level}, blocked files give the stand-ins and the same meshes and programs`, async ({
        page,
        browserName,
      }) => {
        // "high" on the software renderer of the CI machine is about five times slower than locally
        test.setTimeout(420_000);
        const watch = watchPage(page, { allowBlockedMedia: true });
        await openGameMenu(page, test, browserName, { lang: 'en', save: manual(level) });
        await startFreeRide(page);
        // the reference: the stable with its files
        await switchTo(page, 'stable');
        await waitFrames(page, 5);
        const loaded = await gpuMemory(page);
        expect((await stableAssets(page)).failed).toEqual([]);
        await switchTo(page, 'arena');
        // the reference page is closed first: two pages drawing at the same time on the software
        // renderer of the CI machine take longer than the test may run
        await page.close();

        // the same in a page whose media are blocked
        const blockedPage = await page.context().newPage();
        const blockedWatch = watchPage(blockedPage, { allowBlockedMedia: true });
        await blockedPage.route('**/media/stable/**', (route) => route.abort());
        await openGameMenu(blockedPage, test, browserName, { lang: 'en', save: manual(level) });
        await startFreeRide(blockedPage);
        await switchTo(blockedPage, 'stable');
        await waitFrames(blockedPage, 5);
        const assets = await stableAssets(blockedPage);
        expect(assets.failed).toEqual(idsOf(level));
        expect(assets.pending).toBe(0);
        expect(assets.loaded).toEqual([]);
        const blocked = await gpuMemory(blockedPage);
        expect(blocked.geometries).toBe(loaded.geometries);
        expect(programsOfStable(blocked)).toBe(programsOfStable(loaded));
        expectProgramsInBudget(blocked, level);
        expectProgramsInBudget(loaded, level);
        // one warning per missing id, at most one browser line per blocked url, nothing else
        const own = blockedWatch.warnings.filter((w) => /^Stable asset "/.test(w));
        expect(own.sort()).toEqual(
          idsOf(level)
            .map((id) => `Stable asset "${id}" failed, using the built-in shape`)
            .sort(),
        );
        // every other console line is forbidden: no other warning, no log or info line
        expect(
          blockedWatch.warnings.filter(
            (w) => !/^Stable asset "/.test(w) && !KNOWN_BROWSER_WARNINGS.some((re) => re.test(w)),
          ),
        ).toEqual([]);
        expect(blockedWatch.logs).toEqual([]);
        const urls = blockedWatch.blocked.map((b) => b.url);
        expect(new Set(urls).size).toBe(urls.length);
        expect(blockedWatch.errors).toEqual([]);
        expect(blockedWatch.forbidden).toEqual([]);
        expect(watch.errors).toEqual([]);
        // nothing for the child: no notice text (the stable entry veil belongs to STA-024)
        await expect(blockedPage.locator('.notice-hint')).toHaveCount(0);
        await expect(blockedPage.locator('.badge-toast')).toHaveCount(0);
        await blockedPage.close();
      });
    }
  });

  // Why not a unit test: a real WebGL context loss and restore with the real GPU counts.
  test('A4: a lost context in the stable brings every texture back', async ({
    page,
    browserName,
  }) => {
    test.setTimeout(180_000);
    const watch = watchPage(page);
    await startRide(page, browserName, 'medium');
    await switchTo(page, 'stable');
    await waitFrames(page);
    const before = await gpuMemory(page);
    expect(await page.evaluate(() => window.__zhfTest.loseContext())).toBe(true);
    await page.waitForFunction(() => window.__zhfTest.ride().contextLost === true, null, WAIT);
    expect(await page.evaluate(() => window.__zhfTest.restoreContext())).toBe(true);
    await page.waitForFunction(() => window.__zhfTest.ride().contextLost === false, null, WAIT);
    await waitFrames(page);
    const after = await gpuMemory(page);
    expect(after.geometries).toBe(before.geometries);
    // The DFG table of three.js (a texture of the arena's shaders, see S3 in stable-scene.spec.js) is
    // not made again for the stable. Everything else is: the plan and the sprite of the effects.
    expect(after.textures).toBeLessThanOrEqual(before.textures);
    expect(after.textures).toBeGreaterThanOrEqual(idsOf('medium').length + 1);
    expect(after.textures).toBeGreaterThanOrEqual(before.textures - 1);
    expect(programsOfStable(after)).toBe(programsOfStable(before));
    expect((await stableAssets(page)).loaded).toEqual(idsOf('medium'));
    expect(watch.errors).toEqual([]);
  });
});
