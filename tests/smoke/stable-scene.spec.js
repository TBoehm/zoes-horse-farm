// STA-012 in the browser: the real stable scene replaces the test scene of the scene slot. It has
// to come and go like the arena (rule 9 of the stable concept): after each switch the scene that
// was given back is "net free", the stable has geometries and shader programs of its own, nothing
// grows over repeated switches, a lost WebGL context brings it back complete, and nothing is
// fetched (no image, font, media or model: rule 2). The switch flow itself is covered by
// graphics-scenes.spec.js and scene-slot.test.js. The tests wait for reported states, never for
// fixed times. They read the state through `window.__zhfTest`. Chromium only.
//
// Why browser tests and not unit tests: the numbers are the real GPU memory of the WebGL renderer
// between scenes, the pictures are real pixels, nothing may be requested over the real network, a
// real context loss is injected, and the ride has to go on afterwards (several scenes end to end).
// The logic of the slot and of the scene is proven in scene-slot.test.js and stable-scene.test.js
// with a fake renderer.
import { expect, test } from '@playwright/test';
import {
  createKeys,
  expectPicture,
  NAMED,
  openGameMenu,
  rideState,
  startFreeRide,
  watchPage,
} from './helpers.js';

// A small window keeps the software renderer of the CI browser fast enough
test.use({ viewport: { width: 640, height: 400 } });

const manual = (level) => ({ ...NAMED, settings: { graphicsAuto: false, graphicsLevel: level } });

const WAIT = { polling: 100, timeout: 150_000 };
const FRAMES = 3;

const useScene = (page, kind) => page.evaluate((k) => window.__zhfTest.useScene(k), kind);
const sceneInfo = (page) => page.evaluate(() => window.__zhfTest.scene());
const gpuMemory = (page) => page.evaluate(() => window.__zhfTest.gpuMemory());

/** Waits for the end of request n (done or failed) and returns its state. */
async function waitRequest(page, n) {
  await page.waitForFunction(
    (number) => window.__zhfTest.scene().requests[number - 1]?.state !== 'pending',
    n,
    WAIT,
  );
  return (await sceneInfo(page)).requests[n - 1];
}

/** Waits until the active scene has drawn `count` frames. */
const waitFrames = (page, count = FRAMES) =>
  page.waitForFunction(
    (c) => {
      const s = window.__zhfTest.scene();
      return s.kind !== null && s.frames >= c;
    },
    count,
    WAIT,
  );

/** A switch from request to the end: the request must be done. */
async function switchTo(page, kind) {
  const n = await useScene(page, kind);
  expect(n).not.toBe(false);
  expect((await waitRequest(page, n)).state).toBe('done');
}

/** "Net free": a scene was given back and nothing of it is left in GPU memory. */
function expectNetFree(memory) {
  expect(memory.geometries).toBe(0);
  expect(memory.textures).toBeLessThanOrEqual(1);
  expect(memory.programs - memory.shadowPrograms).toBe(0);
}

const expectAllNetFree = (info) => {
  expect(info.switches.length).toBeGreaterThan(0);
  info.switches.forEach((entry) => expectNetFree(entry.between));
};

const programsOfScene = (memory) => memory.programs - memory.shadowPrograms;

/** Holds W until the horse has moved, then lets go. */
async function rideForward(page) {
  const keys = createKeys(page);
  const start = await rideState(page);
  await keys.set('w', true);
  await page.waitForFunction((z) => window.__zhfTest.ride().horse.z > z + 0.5, start.horse.z, {
    polling: 100,
    timeout: 45_000,
  });
  await keys.releaseAll();
  expect((await rideState(page)).horse.z - start.horse.z).toBeGreaterThan(0.5);
}

/** Continues the ride that the loss of the context paused. */
async function resumeRide(page) {
  await page.locator('[data-action="resume"]').click();
  await page.waitForFunction(() => !window.__zhfTest.ride().paused);
}

const loseContext = (page) => page.evaluate(() => window.__zhfTest.loseContext());
const restoreContext = (page) => page.evaluate(() => window.__zhfTest.restoreContext());
const waitContextLost = (page, lost = true) =>
  page.waitForFunction((value) => window.__zhfTest.ride().contextLost === value, lost, WAIT);

async function startRide(page, browserName, level) {
  await openGameMenu(page, test, browserName, { lang: 'en', save: manual(level) });
  await startFreeRide(page);
  expect((await sceneInfo(page)).kind).toBe('arena');
}

/** There and back: the stable has its own geometries and shaders, both scenes are net free. */
async function thereAndBack(page) {
  await switchTo(page, 'stable');
  let info = await sceneInfo(page);
  expect(info.kind).toBe('stable');
  expectNetFree(info.switches.at(-1).between);
  await waitFrames(page);
  const inStable = await gpuMemory(page);
  expect(inStable.geometries).toBeGreaterThan(0);
  expect(programsOfScene(inStable)).toBeGreaterThan(0);

  await switchTo(page, 'arena');
  info = await sceneInfo(page);
  expect(info.kind).toBe('arena');
  expectNetFree(info.switches.at(-1).between);
  await waitFrames(page);
}

test.describe('stable scene (STA-012)', () => {
  // Why not a unit test: real GPU memory (net free per scene, no growth over ten trips), real pixels
  // and the real network.
  test('S1: low, there and back, ten round trips without growth, nothing fetched', async ({
    page,
    browserName,
  }) => {
    test.setTimeout(180_000);
    const watch = watchPage(page);
    await startRide(page, browserName, 'low');
    await thereAndBack(page);
    await expectPicture(page);
    const first = await gpuMemory(page);

    for (let i = 0; i < 10; i += 1) {
      await switchTo(page, 'stable');
      await switchTo(page, 'arena');
    }
    await waitFrames(page);
    expectAllNetFree(await sceneInfo(page));
    const last = await gpuMemory(page);
    for (const key of ['geometries', 'textures', 'programs', 'shadowPrograms']) {
      expect(last[key], key).toBeLessThanOrEqual(first[key]);
    }
    await rideForward(page);
    expect(watch.errors).toEqual([]);
    expect(watch.forbidden).toEqual([]);
  });

  // Why not a unit test: real GPU memory, real pixels and the ride going on afterwards.
  for (const level of ['medium', 'high']) {
    test(`S2: ${level}, there and back`, async ({ page, browserName }) => {
      test.setTimeout(180_000);
      const watch = watchPage(page);
      await startRide(page, browserName, level);
      await thereAndBack(page);
      expectAllNetFree(await sceneInfo(page));
      await expectPicture(page);
      await rideForward(page);
      expect(watch.errors).toEqual([]);
      expect(watch.forbidden).toEqual([]);
    });
  }

  // Why not a unit test: a real WebGL context loss and restore, the real counts and a real picture
  // afterwards.
  test('S3: medium, a lost context in the stable brings it back complete', async ({
    page,
    browserName,
  }) => {
    test.setTimeout(180_000);
    const watch = watchPage(page);
    await startRide(page, browserName, 'medium');
    await switchTo(page, 'stable');
    await waitFrames(page);
    const ref = await gpuMemory(page);

    expect(await loseContext(page)).toBe(true);
    await waitContextLost(page);
    expect(await restoreContext(page)).toBe(true);
    await waitContextLost(page, false);
    await waitFrames(page);
    expect((await sceneInfo(page)).kind).toBe('stable');
    const again = await gpuMemory(page);
    expect(again.geometries).toBe(ref.geometries);
    // the DFG table of three.js (a texture of the arena's shaders) is not made again for the stable
    expect(again.textures).toBeLessThanOrEqual(ref.textures);
    expect(again.textures).toBeGreaterThanOrEqual(ref.textures - 1);
    expect(programsOfScene(again)).toBe(programsOfScene(ref));

    await switchTo(page, 'arena');
    expectNetFree((await sceneInfo(page)).switches.at(-1).between);
    await resumeRide(page);
    await expectPicture(page);
    await rideForward(page);
    expect(watch.errors).toEqual([]);
    expect(watch.forbidden).toEqual([]);
  });
});
