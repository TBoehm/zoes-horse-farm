// STA-015 in the browser: riding with a pony (stable concept R12, R13, R30), only what no unit test
// can prove: the pony in the real WebGL picture (coat in pixels, a whole jump without page errors).
// Size, camera, coat handed to the 3D horse and the fence distance are unit tests
// (ride-screen.test.js, ride-session.test.js, pony-ride.test.js, camera.test.js). A prepared save
// game makes the pony of box 2 the selected horse (a pony can only be chosen with STA-017); the
// file `ride.spec.js` keeps testing the riding horse unchanged.
import { expect, test } from '@playwright/test';
import {
  jumpOverCross,
  openGameMenu,
  rideState,
  startFreeRide,
  storeSection,
  watchPage,
} from './helpers.js';

// A small window keeps the software renderer of the CI browser fast enough
test.use({ viewport: { width: 640, height: 400 } });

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

test.describe('the pony in the ride (STA-015)', () => {
  // Why not a unit test: the coat of the pony in the real WebGL picture (pixels). That the course
  // ride gives the 3D horse the same coat and size is in ride-screen.test.js.
  test('free: the pony has the coat of its box (grey is much brighter than black)', async ({
    page,
    browser,
    browserName,
  }) => {
    const brightness = async (p, coat) => {
      await openGameMenu(p, test, browserName, { save: ponySave({ coat }) });
      await startFreeRide(p);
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

  // Why not a unit test: the pony through a whole jump in the real WebGL renderer (geometry, poses,
  // shaders) without page errors; the counting is the precondition that the jump happened.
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
});
