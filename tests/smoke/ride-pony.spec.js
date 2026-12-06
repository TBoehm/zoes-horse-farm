// STA-015 in the browser: riding with a pony (stable concept R12, R13, R30). A prepared save game
// makes the pony of box 2 the selected horse (a pony can only be chosen with STA-017); the file
// `ride.spec.js` keeps testing the riding horse unchanged.
import { expect, test } from '@playwright/test';
import { ARENA, TUNING } from '../../src/domain/sim/tuning.js';
import {
  createKeys,
  jumpOverCross,
  openGameMenu,
  rideCourseOne,
  rideState,
  screenName,
  startFreeRide,
  SAVE_KEY,
  storeSection,
  waitForRide,
  watchPage,
} from './helpers.js';

// A small window keeps the software renderer of the CI browser fast enough
test.use({ viewport: { width: 640, height: 400 } });

// radius of the pony and the half length of the arena
const PONY_RADIUS = TUNING.sizes.pony.radius;
const ARENA_HALF_LENGTH = ARENA.length / 2;

/** Version 2 save: box 1 the riding horse, box 2 a pony of the given coat; `selectedBox` rides. */
const ponySave = ({ selectedBox = 2, coat = 'grey', settings } = {}) => ({
  version: 2,
  ...(settings ? { settings } : {}),
  stable: {
    horses: { 1: { name: 'Blitz' }, 2: { size: 'pony', coat, marking: 'star' } },
    selectedBox,
    metBoxes: [2],
    nameAnswered: true,
  },
});

/**
 * Mean brightness (0..1) of a window of 5 % x 8 % of the picture at 50 % / 66 %, on the
 * hindquarters of the pony seen from behind at 640 x 400 (free riding and course 1; the pony is
 * lower in the picture than the horse of ride.spec.js). Measured on the software renderer: grey
 * 0.62 to 0.65, black 0.07, so the limits sit far from both.
 */
const ponyBrightness = (page) =>
  page.evaluate(
    () =>
      new Promise((resolve) => {
        requestAnimationFrame(() => {
          const canvas = document.querySelector('canvas.scene-canvas');
          const w = Math.round(canvas.width * 0.05);
          const h = Math.round(canvas.height * 0.08);
          const x = Math.round(canvas.width * 0.5 - w / 2);
          const y = Math.round(canvas.height * 0.66 - h / 2);
          const probe = document.createElement('canvas');
          probe.width = 16;
          probe.height = 12;
          const context = probe.getContext('2d', { willReadFrequently: true });
          context.drawImage(canvas, x, y, w, h, 0, 0, probe.width, probe.height);
          const { data } = context.getImageData(0, 0, probe.width, probe.height);
          let sum = 0;
          for (let i = 0; i < data.length; i += 4) {
            sum += 0.2126 * data[i] + 0.7152 * data[i + 1] + 0.0722 * data[i + 2];
          }
          resolve(sum / (data.length / 4) / 255);
        });
      }),
  );

async function startCourseRide(page) {
  await page.locator('[data-entry="courses"]').click();
  await page.locator('[data-course="1"]').click();
  await page.locator('[data-action="go"]').click();
  return waitForRide(page, 'course');
}

async function startRide(page, mode) {
  return mode === 'free' ? startFreeRide(page) : startCourseRide(page);
}

test.describe('the pony in the ride (STA-015)', () => {
  for (const mode of ['free', 'course']) {
    test(`${mode}: the selected pony is ridden and shown as a pony; box 1 is a horse`, async ({
      page,
      browser,
      browserName,
    }) => {
      const watch = watchPage(page);
      await openGameMenu(page, test, browserName, { save: ponySave() });
      const ride = await startRide(page, mode);
      expect(ride.horseSize).toBe('pony');
      expect(await page.evaluate(() => window.__zhfTest.horseSize())).toBe('pony');
      if (mode === 'course') expect(ride.hud.phase).toBe('prestart');
      // still a pony once the ride is under way: in the course past the start line, i.e. out of
      // the prestart phase
      if (mode === 'course') {
        await rideCourseOne(page, { stopWhen: (state) => state.hud.phase !== 'prestart' });
        expect((await rideState(page)).hud.phase).not.toBe('prestart');
      } else {
        const keys = createKeys(page);
        await keys.set('w', true);
        await page.waitForFunction(() => window.__zhfTest.ride().horse.speed > 0.5);
        await keys.releaseAll();
      }
      expect((await rideState(page)).horseSize).toBe('pony');
      expect(await page.evaluate(() => window.__zhfTest.horseSize())).toBe('pony');
      expect(watch.errors).toEqual([]);

      // its own context: the save game of the first page must not be seen
      const other = await browser.newContext({ viewport: { width: 640, height: 400 } });
      const otherPage = await other.newPage();
      await openGameMenu(otherPage, test, browserName, { save: ponySave({ selectedBox: 1 }) });
      const horse = await startRide(otherPage, mode);
      expect(horse.horseSize).toBe('horse');
      expect(await otherPage.evaluate(() => window.__zhfTest.horseSize())).toBe('horse');
      await other.close();
    });

    test(`${mode}: the pony has the coat of its box (grey is much brighter than black)`, async ({
      page,
      browser,
      browserName,
    }) => {
      const brightness = async (p, coat) => {
        await openGameMenu(p, test, browserName, { save: ponySave({ coat }) });
        await startRide(p, mode);
        let sum = 0;
        for (let i = 0; i < 4; i++) sum += await ponyBrightness(p);
        return sum / 4;
      };
      const grey = await brightness(page, 'grey');
      const other = await browser.newContext({ viewport: { width: 640, height: 400 } });
      const black = await brightness(await other.newPage(), 'black');
      await other.close();
      expect(grey).toBeGreaterThan(0.45);
      expect(black).toBeLessThan(0.35);
    });
  }

  test('the fence stops the pony head-on at its own distance: halt, gallop off', async ({
    page,
    browserName,
  }) => {
    await openGameMenu(page, test, browserName, { save: ponySave() });
    await startFreeRide(page);
    const keys = createKeys(page);
    await keys.set('w', true);
    await keys.set('Shift', true);
    await page.waitForFunction(() => window.__zhfTest.ride().horse.z > 30, null, { polling: 100 });
    await page.waitForFunction(() => window.__zhfTest.ride().horse.gait === 'halt', null, {
      polling: 100,
    });
    const { horse } = await rideState(page);
    expect(horse.gallop).toBe(false);
    expect(horse.z).toBeGreaterThan(ARENA_HALF_LENGTH - PONY_RADIUS - 0.01);
    expect(horse.z).toBeLessThan(ARENA_HALF_LENGTH - PONY_RADIUS + 0.01);
    await keys.releaseAll();
  });

  test('the pony jumps the cross in free riding: one jump counted, no page errors', async ({
    page,
    browserName,
  }) => {
    test.setTimeout(150_000);
    const watch = watchPage(page);
    await openGameMenu(page, test, browserName, { save: ponySave() });
    const ride = await startFreeRide(page);
    expect(ride.horseSize).toBe('pony');
    await jumpOverCross(page);
    await expect.poll(async () => (await storeSection(page, 'progress')).jumps).toBe(1);
    expect((await rideState(page)).horse.refusal).toBeNull();
    expect(watch.errors).toEqual([]);
  });

  test('the follow camera sits lower for the pony', async ({ page, browser, browserName }) => {
    await openGameMenu(page, test, browserName, { save: ponySave() });
    const pony = await startFreeRide(page);
    const other = await browser.newContext({ viewport: { width: 640, height: 400 } });
    const otherPage = await other.newPage();
    await openGameMenu(otherPage, test, browserName, { save: ponySave({ selectedBox: 1 }) });
    const horse = await startFreeRide(otherPage);
    // the camera is placed by the first frames after the start: wait for both to be in place
    const cameraHeight = async (target) => {
      let y = 0;
      await expect
        .poll(async () => (y = (await rideState(target)).camera[1]), { timeout: 10_000 })
        .toBeGreaterThan(0);
      return y;
    };
    const horseY = await cameraHeight(otherPage);
    const ponyY = await cameraHeight(page);
    await other.close();
    expect(pony.cameraMode).toBe('follow');
    expect(horse.cameraMode).toBe('follow');
    expect(ponyY).toBeLessThan(horseY - 0.2);
  });

  test('the camera choice holds for both sizes (C in the pony ride)', async ({
    page,
    browserName,
  }) => {
    await openGameMenu(page, test, browserName, { save: ponySave() });
    expect((await startFreeRide(page)).cameraMode).toBe('follow');
    await page.keyboard.press('c');
    await page.waitForFunction(() => window.__zhfTest.ride().cameraMode === 'rider');
    expect((await storeSection(page, 'settings')).camera).toBe('rider');
    // the next ride with the riding horse (box 1) starts in the rider view
    await page.evaluate((key) => {
      const save = JSON.parse(localStorage.getItem(key));
      save.stable.selectedBox = 1;
      localStorage.setItem(key, JSON.stringify(save));
    }, SAVE_KEY);
    await page.reload();
    await page.locator('[data-screen="menu"]').waitFor();
    const horse = await startFreeRide(page);
    expect(horse.horseSize).toBe('horse');
    expect(horse.cameraMode).toBe('rider');
  });

  test('after a pony ride "My horse" shows the riding horse of box 1', async ({
    page,
    browserName,
  }) => {
    await openGameMenu(page, test, browserName, { save: ponySave() });
    await startFreeRide(page);
    await page.keyboard.press('Escape');
    await page.locator('[data-action="quit"]').click();
    await page.locator('[data-screen="menu"]').waitFor();
    await page.locator('[data-entry="horse"]').click();
    await expect.poll(() => screenName(page)).toBe('myHorse');
    expect(await page.evaluate(() => window.__zhfTest.horseSize())).toBe('horse');
  });
});
