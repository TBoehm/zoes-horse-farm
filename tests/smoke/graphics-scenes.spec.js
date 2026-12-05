// STA-004 in the browser, as smoke tests: the engine holds at most one scene in GPU memory (rule 9
// of the stable concept) and survives a lost WebGL context, also in the middle of a switch (rule
// 10). The second scene is a small test scene that stands for the stable; the tests do not depend
// on what is in it: they only ask whether it is "net free" after a scene was given back ("no
// geometries, at most one texture (the DFG table of three.js), no programs except those of the
// shadow pass"), whether the other scene has something on the GPU, and whether nothing grew.
// They wait for reported states (`scene().requests[n - 1].state`, `scene().frames`), never for
// fixed times. Chromium only. The flow of a switch with all its edge cases is unit-tested in
// src/adapters/view3d/scene-slot.test.js; these five flows only prove that the pieces work
// together in a real browser. They read the state through `window.__zhfTest`.
import { expect, test } from '@playwright/test';
import {
  createKeys,
  expectPicture,
  NAMED,
  openGameMenu,
  rideState,
  startFreeRide,
  storeSection,
  watchPage,
} from './helpers.js';

// A small window keeps the software renderer of the CI browser fast enough
test.use({ viewport: { width: 640, height: 400 } });

const MANUAL_LOW = { ...NAMED, settings: { graphicsAuto: false, graphicsLevel: 'low' } };
const MANUAL_MEDIUM = { ...NAMED, settings: { graphicsAuto: false, graphicsLevel: 'medium' } };
const AUTO_LOW = { ...NAMED, settings: { graphicsAuto: true, graphicsLevel: 'low' } };
const AUTO_MEDIUM = { ...NAMED, settings: { graphicsAuto: true, graphicsLevel: 'medium' } };

// MB: the same budget as in graphics-upgrade.spec.js, with which "medium" fits at this window size
const BUDGET_MEDIUM_FITS = 50;
// 0.5 s of riding time per real frame (see graphics-upgrade.spec.js)
const FAST = { dt: 1 / 60, repeat: 30 };
const SLOW = { dt: 1 / 20, repeat: 30 };

const WAIT = { polling: 100, timeout: 150_000 };
const FRAMES = 3;

const useScene = (page, kind, options) =>
  page.evaluate(([k, o]) => window.__zhfTest.useScene(k, o), [kind, options]);
const sceneInfo = (page) => page.evaluate(() => window.__zhfTest.scene());
const gpuMemory = (page) => page.evaluate(() => window.__zhfTest.gpuMemory());
const setFeed = (page, feed) => page.evaluate((f) => window.__zhfTest.setFrameFeed(f), feed);
const feedInfo = (page) => page.evaluate(() => window.__zhfTest.frameFeed());
const feedback = (page) => page.locator('.ride-feedback');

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
async function switchTo(page, kind, options) {
  const n = await useScene(page, kind, options);
  expect(n).not.toBe(false);
  expect((await waitRequest(page, n)).state).toBe('done');
  return n;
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

async function startRide(page, browserName, options) {
  await openGameMenu(page, test, browserName, { lang: 'en', ...options });
  await startFreeRide(page);
  expect((await sceneInfo(page)).kind).toBe('arena');
}

test.describe('scene switch (rule 9)', () => {
  test('S1: ten round trips leave no growth and each scene is given back before the next is built', async ({
    page,
    browserName,
  }) => {
    test.setTimeout(180_000);
    const watch = watchPage(page);
    await startRide(page, browserName, { save: MANUAL_LOW });
    const before = await rideState(page);

    // there: the arena is given back first, then the other scene has its own shaders
    await switchTo(page, 'stable');
    let info = await sceneInfo(page);
    expect(info.kind).toBe('stable');
    expectNetFree(info.switches[0].between);
    await waitFrames(page);
    expect(programsOfScene(await gpuMemory(page))).toBeGreaterThan(0);

    // and back: the same arena as before
    await switchTo(page, 'arena');
    info = await sceneInfo(page);
    expect(info.kind).toBe('arena');
    expectNetFree(info.switches[1].between);
    const after = await rideState(page);
    expect(after.graphicsLevel).toBe(before.graphicsLevel);
    expect(after.obstacles).toEqual(before.obstacles);
    await expectPicture(page);
    await waitFrames(page);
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
  });

  test('S2: the automatic neither measures nor changes the level in the second scene', async ({
    page,
    browserName,
  }) => {
    test.setTimeout(180_000);
    const watch = watchPage(page);
    await startRide(page, browserName, {
      save: AUTO_LOW,
      query: `&gpubudget=${BUDGET_MEDIUM_FITS}`,
    });
    await switchTo(page, 'stable');
    // fast frames would make the automatic climb in the arena within a few real frames
    await setFeed(page, FAST);
    await page.waitForFunction(() => window.__zhfTest.scene().frames >= 150, null, WAIT);
    expect((await rideState(page)).graphicsLevel).toBe('low');
    expect(await storeSection(page, 'settings')).toMatchObject({
      graphicsAuto: true,
      graphicsLevel: 'low',
    });
    expect((await feedInfo(page)).fedSeconds).toBe(0);

    // back in the arena it measures again
    await switchTo(page, 'arena');
    await page.waitForFunction(() => window.__zhfTest.frameFeed().fedSeconds > 0, null, {
      polling: 'raf',
      timeout: 150_000,
    });
    await setFeed(page, null);
    expectAllNetFree(await sceneInfo(page));
    expect(watch.errors).toEqual([]);
  });

  test('S3: a loss in the second scene, then the way back, with the consequences for the level', async ({
    page,
    browserName,
  }) => {
    test.setTimeout(180_000);
    const watch = watchPage(page);
    await startRide(page, browserName, {
      save: AUTO_MEDIUM,
      query: `&gpubudget=${BUDGET_MEDIUM_FITS}`,
    });
    expect((await rideState(page)).graphicsLevel).toBe('medium');
    await switchTo(page, 'stable');
    expect((await sceneInfo(page)).kind).toBe('stable');

    // slow frames in the second scene: no step down, nothing measured
    await setFeed(page, SLOW);
    await page.waitForFunction(() => window.__zhfTest.scene().frames >= 30, null, WAIT);
    expect((await rideState(page)).graphicsLevel).toBe('medium');
    expect((await feedInfo(page)).fedSeconds).toBe(0);
    await setFeed(page, null);

    // the loss: automatic goes to low (saved), medium is blocked
    expect(await loseContext(page)).toBe(true);
    await waitContextLost(page);
    expect(await storeSection(page, 'settings')).toMatchObject({
      graphicsAuto: true,
      graphicsLevel: 'low',
    });
    expect((await storeSection(page, 'crashGuard')).blockedLevels).toContain('medium');
    expect((await sceneInfo(page)).kind).toBe('stable');

    // the second scene is back, complete
    expect(await restoreContext(page)).toBe(true);
    await waitContextLost(page, false);
    await waitFrames(page);
    expect((await sceneInfo(page)).kind).toBe('stable');
    expect(programsOfScene(await gpuMemory(page))).toBeGreaterThan(0);

    // and the way back works, at the new level
    await switchTo(page, 'arena');
    const info = await sceneInfo(page);
    expectNetFree(info.switches.at(-1).between);
    expect((await rideState(page)).graphicsLevel).toBe('low');
    await resumeRide(page);
    await expect(feedback(page)).not.toContainText('Pick a lower level in the settings');
    await expectPicture(page);
    await rideForward(page);
    expect(watch.errors).toEqual([]);
  });

  test('S4: a loss in the middle of a switch is finished after the restore, both ways', async ({
    page,
    browserName,
  }) => {
    test.setTimeout(180_000);
    const watch = watchPage(page);
    await startRide(page, browserName, { save: MANUAL_MEDIUM });

    // a loss while riding: what survived it is uploaded again
    expect(await loseContext(page)).toBe(true);
    await waitContextLost(page);
    expect(await restoreContext(page)).toBe(true);
    await waitContextLost(page, false);
    await waitFrames(page);

    // the reference values of a switch without a loss, at this level
    await switchTo(page, 'stable');
    await waitFrames(page);
    const refStable = await gpuMemory(page);
    await switchTo(page, 'arena');
    await waitFrames(page);
    const refArena = await gpuMemory(page);
    expectAllNetFree(await sceneInfo(page));

    for (const [target, reference] of [
      ['stable', refStable],
      ['arena', refArena],
    ]) {
      // the context goes away as soon as the old scene is given back
      const n = await useScene(page, target, { loseContextAt: 'evicted' });
      await waitContextLost(page);
      let info = await sceneInfo(page);
      expect(info.requests[n - 1].state).toBe('pending');
      expect(info.kind).toBeNull();

      // the switch ends after the restore, with the target complete
      expect(await restoreContext(page)).toBe(true);
      expect((await waitRequest(page, n)).state).toBe('done');
      info = await sceneInfo(page);
      expect(info.kind).toBe(target);
      await waitFrames(page);
      const memory = await gpuMemory(page);
      expect(memory.geometries).toBeLessThanOrEqual(reference.geometries);
      expect(memory.textures).toBeLessThanOrEqual(reference.textures);
      expect(programsOfScene(memory)).toBeLessThanOrEqual(programsOfScene(reference));
      if (target === 'stable') expect(programsOfScene(memory)).toBeGreaterThan(0);
      expectAllNetFree(info);
    }

    // manual level above low: it stays, and the hint comes when the ride goes on
    expect(await storeSection(page, 'settings')).toMatchObject({
      graphicsAuto: false,
      graphicsLevel: 'medium',
    });
    expect((await rideState(page)).graphicsLevel).toBe('medium');
    await resumeRide(page);
    await expect(feedback(page)).toContainText('Pick a lower level in the settings');
    await expectPicture(page);
    await rideForward(page);
    expect(watch.errors).toEqual([]);
  });

  test('S5: requests made during a switch run in order, also across a loss', async ({
    page,
    browserName,
  }) => {
    test.setTimeout(180_000);
    const watch = watchPage(page);
    await startRide(page, browserName, { save: MANUAL_LOW });

    // four requests without waiting
    const numbers = await page.evaluate(() =>
      ['stable', 'arena', 'stable', 'arena'].map((kind) => window.__zhfTest.useScene(kind)),
    );
    for (const n of numbers) expect((await waitRequest(page, n)).state).toBe('done');
    let info = await sceneInfo(page);
    expect(info.kind).toBe('arena');
    expect(info.switches.map((s) => `${s.from}>${s.to}`)).toEqual([
      'arena>stable',
      'stable>arena',
      'arena>stable',
      'stable>arena',
    ]);
    expectAllNetFree(info);

    // a loss in the middle, with a request for the way back made at once
    const [toStable, toArena] = await page.evaluate(() => [
      window.__zhfTest.useScene('stable', { loseContextAt: 'evicted' }),
      window.__zhfTest.useScene('arena'),
    ]);
    await waitContextLost(page);
    info = await sceneInfo(page);
    expect(info.requests[toStable - 1].state).toBe('pending');
    expect(info.requests[toArena - 1].state).toBe('pending');
    expect(await restoreContext(page)).toBe(true);
    expect((await waitRequest(page, toStable)).state).toBe('done');
    expect((await waitRequest(page, toArena)).state).toBe('done');
    info = await sceneInfo(page);
    expect(info.kind).toBe('arena');
    expect(info.requests.some((r) => r.state === 'pending')).toBe(false);
    expectAllNetFree(info);

    await resumeRide(page);
    await expectPicture(page);
    await rideForward(page);
    expect(watch.errors).toEqual([]);
  });
});
