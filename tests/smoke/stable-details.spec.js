// STA-025b in the browser: the details of the stable (baked light, decoration, fronts with name
// board and halter, bedding with a rim, dust and glow). The stable is shown on every graphics level,
// it leaves no GPU objects behind and looks the same (same programs and geometries) when the context
// is lost. The program budget, the quiet console and the blocked texture files are checked by
// stable-assets.spec.js (A1, A3) on all three levels.
//
// Why browser tests and not unit tests: the numbers come from the real GPU resources of the WebGL
// renderer (`renderer.info`) and from a real context loss. The logic behind them (what is freed, what
// is built again) is proven in stable-scene.test.js with a fake renderer. What it looks like is
// judged on the pictures of the scratch renderer (docs/specs/pferdestall/STA-025-messwerte.md). The
// tests wait for reported states (`__zhfTest.scene()`), never for fixed times. Chromium only.
import { expect, test } from '@playwright/test';
import { NAMED, openGameMenu, startFreeRide, watchPage } from './helpers.js';

test.use({ viewport: { width: 640, height: 400 } });

const WAIT = { polling: 100, timeout: 150_000 };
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

test.describe('stable details (STA-025b)', () => {
  test.skip(({ browserName }) => browserName !== 'chromium', 'WebGL and the service worker');

  // Why not a unit test: real GPU memory on "high" (dust and glow drawn) over a first visit and four
  // short stays.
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

  // Why not a unit test: a real WebGL context loss and restore with dust and glow present; the real
  // geometry and program counts before and after.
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
