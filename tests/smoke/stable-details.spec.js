// STA-025b in the browser: the details of the stable (baked light, decoration, fronts with name
// board and halter, bedding with a rim, dust and glow). The stable is shown on every graphics level,
// it runs frames, needs no shader program beyond the budget (12 on "low", at most 13 above: the
// glow is the only new one), writes nothing to the console, and looks the same (same programs and
// geometries) when its texture files are blocked or the context is lost. What it looks like is
// judged on the pictures of the scratch renderer (docs/specs/pferdestall/STA-025-messwerte.md). The
// tests wait for reported states (`__zhfTest.scene()`), never for fixed times. Chromium only.
import { expect, test } from '@playwright/test';
import {
  KNOWN_BROWSER_WARNINGS,
  NAMED,
  openGameMenu,
  startFreeRide,
  watchPage,
} from './helpers.js';

test.use({ viewport: { width: 640, height: 400 } });

const WAIT = { polling: 100, timeout: 150_000 };
const LEVELS = ['low', 'medium', 'high'];
// shader programs of the stable as the app counts them (STA-025-messwerte.md: 12 in the app)
const BASELINE_PROGRAMS = 12;

const manual = (level) => ({ ...NAMED, settings: { graphicsAuto: false, graphicsLevel: level } });
const useScene = (page, kind) => page.evaluate((k) => window.__zhfTest.useScene(k), kind);
const sceneInfo = (page) => page.evaluate(() => window.__zhfTest.scene());
const gpuMemory = (page) => page.evaluate(() => window.__zhfTest.gpuMemory());
const programsOfStable = (memory) => memory.programs - memory.shadowPrograms;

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

/**
 * What the active scene holds on the GPU once it has been drawn: three.js uploads geometries and
 * textures when it draws them, not when it compiles the shaders, so right after a switch (no frame
 * of the new scene yet, the usual case on the slow software renderer of the CI machine) the count
 * is 0 and says nothing.
 */
async function drawnMemory(page) {
  await waitFrames(page);
  return gpuMemory(page);
}

async function startRide(page, browserName, level) {
  await openGameMenu(page, test, browserName, { lang: 'en', save: manual(level) });
  await startFreeRide(page);
}

const expectProgramsInBudget = (memory, level) => {
  const programs = programsOfStable(memory);
  expect(programs, `${level} programs`).toBeGreaterThanOrEqual(BASELINE_PROGRAMS);
  expect(programs, `${level} programs`).toBeLessThanOrEqual(
    BASELINE_PROGRAMS + (level === 'low' ? 0 : 1),
  );
};

test.describe('stable details (STA-025b)', () => {
  test.skip(({ browserName }) => browserName !== 'chromium', 'WebGL and the service worker');

  for (const level of LEVELS) {
    test(`D1: ${level}, the stable runs within the budget of programs and the console stays quiet`, async ({
      page,
      browserName,
    }) => {
      test.setTimeout(180_000);
      const watch = watchPage(page);
      await startRide(page, browserName, level);
      await switchTo(page, 'stable');
      await waitFrames(page, 5);
      expectProgramsInBudget(await gpuMemory(page), level);
      expect(watch.errors).toEqual([]);
      expect(watch.forbidden).toEqual([]);
      expect(
        watch.warnings.filter((w) => !KNOWN_BROWSER_WARNINGS.some((re) => re.test(w))),
      ).toEqual([]);
      expect(watch.logs).toEqual([]);
    });
  }

  test('D2: a short stay on "high" leaves no GPU objects behind', async ({ page, browserName }) => {
    test.setTimeout(240_000);
    const watch = watchPage(page);
    await startRide(page, browserName, 'high');
    const arena = await drawnMemory(page);
    await switchTo(page, 'stable');
    await waitFrames(page, 30);
    await switchTo(page, 'arena');
    const first = await drawnMemory(page);
    for (const key of ['geometries', 'textures', 'programs']) {
      expect(first[key], `after the first visit: ${key}`).toBeLessThanOrEqual(arena[key]);
    }
    // each short stay draws the stable once, so that its objects are on the GPU and must be given
    // back when the arena returns
    for (let i = 0; i < 4; i += 1) {
      await switchTo(page, 'stable');
      await waitFrames(page, 1);
      await switchTo(page, 'arena');
    }
    const last = await drawnMemory(page);
    for (const key of ['geometries', 'textures', 'programs']) {
      expect(last[key], key).toBeLessThanOrEqual(first[key]);
    }
    expect(watch.errors).toEqual([]);
    expect(watch.forbidden).toEqual([]);
  });

  // No service worker: the one of the first page would answer the media requests of the blocked page
  // from its precache, and the route that blocks them would never see them.
  test.describe('blocked files', () => {
    test.use({ serviceWorkers: 'block' });

    for (const level of LEVELS) {
      test(`D3: ${level}, blocked texture files give the same geometries and programs`, async ({
        page,
        browserName,
      }) => {
        // "high" on the software renderer of the CI machine is about five times slower than locally
        test.setTimeout(420_000);
        const watch = watchPage(page, { allowBlockedMedia: true });
        await openGameMenu(page, test, browserName, { lang: 'en', save: manual(level) });
        await startFreeRide(page);
        await switchTo(page, 'stable');
        await waitFrames(page, 5);
        const loaded = await gpuMemory(page);
        await switchTo(page, 'arena');
        // the reference page is closed first: two pages drawing at the same time on the software
        // renderer of the CI machine take longer than the test may run
        await page.close();

        const blockedPage = await page.context().newPage();
        const blockedWatch = watchPage(blockedPage, { allowBlockedMedia: true });
        await blockedPage.route('**/media/stable/**', (route) => route.abort());
        await openGameMenu(blockedPage, test, browserName, { lang: 'en', save: manual(level) });
        await startFreeRide(blockedPage);
        await switchTo(blockedPage, 'stable');
        await waitFrames(blockedPage, 5);
        const blocked = await gpuMemory(blockedPage);
        expect(blocked.geometries).toBe(loaded.geometries);
        expect(programsOfStable(blocked)).toBe(programsOfStable(loaded));
        expectProgramsInBudget(blocked, level);
        // every console line is a known one: the warnings of the missing files and the browser's own
        expect(
          blockedWatch.warnings.filter(
            (w) => !/^Stable asset "/.test(w) && !KNOWN_BROWSER_WARNINGS.some((re) => re.test(w)),
          ),
        ).toEqual([]);
        expect(blockedWatch.logs).toEqual([]);
        expect(blockedWatch.errors).toEqual([]);
        expect(blockedWatch.forbidden).toEqual([]);
        expect(watch.errors).toEqual([]);
        await blockedPage.close();
      });
    }
  });

  test('D4: a lost context in the stable brings the details back', async ({
    page,
    browserName,
  }) => {
    test.setTimeout(180_000);
    const watch = watchPage(page);
    await startRide(page, browserName, 'high');
    await switchTo(page, 'stable');
    await waitFrames(page, 5);
    const before = await gpuMemory(page);
    expect(await page.evaluate(() => window.__zhfTest.loseContext())).toBe(true);
    await page.waitForFunction(() => window.__zhfTest.ride().contextLost === true, null, WAIT);
    expect(await page.evaluate(() => window.__zhfTest.restoreContext())).toBe(true);
    await page.waitForFunction(() => window.__zhfTest.ride().contextLost === false, null, WAIT);
    await waitFrames(page, 5);
    const after = await gpuMemory(page);
    expect(after.geometries).toBe(before.geometries);
    expect(programsOfStable(after)).toBe(programsOfStable(before));
    expect(watch.errors).toEqual([]);
  });
});
