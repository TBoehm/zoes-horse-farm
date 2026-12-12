// Why a browser test and not a unit test: only the real WebGL picture on a real GPU path shows that the
// pasture behind the stable is drawn at all (grass, fence and the eight horses are in the canvas, not
// the clear colour), that the frames with eight horses stay within the draw calls and triangles of the
// stable, and that the horses on the pasture are in the picture when the camera is outdoors. What the
// pasture, its horses, the tiers, the camera and the budget do is proven in layout.test.js,
// pasture-plan.test.js, pasture-motion.test.js, pasture-horses.test.js, stable-lod.test.js,
// stable-camera.test.js, stable-scene.test.js and stable-budget.test.js; the step plan and the page
// state in render-harness.test.js and render-harness-screen.test.js (fake renderer).
//
// STA-033a in the browser: the test page of the stable starts at the step `pasture-8` (all eight
// horses out, the camera at the viewpoint) and shows its measured values; from the yard (the lead
// route `leadyard-6`) the horses of the pasture are put out with the test hook `stablePasture`.
// Chromium only.
import { expect, test } from '@playwright/test';
import {
  STABLE_LIMITS,
  horseLoad,
  pastureHorses,
} from '../../src/adapters/view3d/stable/stable-budget.js';
import { watchPage, webglOrSkip } from './helpers.js';

test.use({ viewport: { width: 1024, height: 768 } });
test.skip(({ browserName }) => browserName !== 'chromium', 'WebGL');
test.setTimeout(300_000);

const root = '.stable-harness';
const WAIT = { polling: 100, timeout: 240_000 };
// the clear colour of the stable scene (STABLE_LIGHTS.background)
const CLEAR = [0xdf, 0xee, 0xf7];

const readState = (page) =>
  page.evaluate((selector) => JSON.parse(document.querySelector(selector).dataset.state), root);

/** Waits until the state satisfies `test` (source of a function of the state). */
const stateWhere = (page, test) =>
  page.waitForFunction(
    ([selector, source]) => {
      const state = JSON.parse(document.querySelector(selector).dataset.state);
      return new Function('state', `return (${source})(state)`)(state);
    },
    [root, test.toString()],
    WAIT,
  );

/** Counts the pixels of the next frame: the clear colour, and how many different colours there are. */
const picture = (page) =>
  page.evaluate(
    (clear) =>
      new Promise((resolve) => {
        requestAnimationFrame(() => {
          const canvas = document.querySelector('canvas.scene-canvas');
          const probe = document.createElement('canvas');
          probe.width = canvas.width;
          probe.height = canvas.height;
          const context = probe.getContext('2d', { willReadFrequently: true });
          context.drawImage(canvas, 0, 0, probe.width, probe.height);
          const { data } = context.getImageData(0, 0, probe.width, probe.height);
          const seen = new Set();
          let clearPixels = 0;
          let green = 0;
          for (let i = 0; i < data.length; i += 4) {
            const [r, g, b] = [data[i], data[i + 1], data[i + 2]];
            if (
              Math.abs(r - clear[0]) < 4 &&
              Math.abs(g - clear[1]) < 4 &&
              Math.abs(b - clear[2]) < 4
            ) {
              clearPixels += 1;
            }
            if (g > r + 15 && g > b + 15) green += 1;
            seen.add(((r >> 4) << 8) | ((g >> 4) << 4) | (b >> 4));
          }
          resolve({ clear: clearPixels, green, colours: seen.size, pixels: data.length / 4 });
        });
      }),
    CLEAR,
  );

/** The planned load of the horses on the pasture of the state (draw calls on top of the stable's own). */
function planned(state, level) {
  return horseLoad(
    pastureHorses({
      level,
      boxes: state.scene.pasture.horses.map((h) => ({ box: h.box, size: h.size })),
    }),
  );
}

for (const level of ['low', 'medium']) {
  test(`the pasture view with eight horses is drawn within the budget on ${level}`, async ({
    page,
    browserName,
  }, testInfo) => {
    const watch = watchPage(page);
    await page.goto(`./?testhooks&harness=stable&level=${level}&stepwise&step=pasture-8`);
    await webglOrSkip(page, test, browserName);
    await page.locator(root).waitFor({ state: 'attached' });
    await page.waitForFunction(
      (selector) => {
        const el = document.querySelector(selector);
        return el?.dataset.step === 'pasture-8' && el.dataset.settled === 'true';
      },
      root,
      WAIT,
    );
    await stateWhere(page, (st) => st.metrics.fps > 0 && st.metrics.calls > 0);
    const state = await readState(page);
    const m = state.metrics;
    expect(state.scene.pasture).toMatchObject({ view: true, shown: true });
    expect(state.scene.pasture.horses).toHaveLength(8);
    expect(m.fps, 'frame rate').toBeGreaterThan(0);
    expect(m.triangles, 'triangles').toBeLessThanOrEqual(STABLE_LIMITS[level].pastureTriangles);
    expect(m.calls, 'draw calls').toBeLessThanOrEqual(
      STABLE_LIMITS[level].drawCalls + planned(state, level).drawCalls,
    );
    expect(m.estimateMB, 'memory').toBeLessThanOrEqual(m.arenaMB);
    await expect(page.locator('[data-hud="harness-metrics"]')).toContainText('pasture-8');

    // the picture shows the pasture: much grass and more than a flat fill (the sky above the horizon
    // is close to the clear colour, so that is not counted here)
    const pixels = await picture(page);
    expect(pixels.green, 'grass pixels').toBeGreaterThan(pixels.pixels * 0.05);
    expect(pixels.colours, 'distinct colours').toBeGreaterThan(40);
    await page.screenshot({ path: testInfo.outputPath(`${level}-pasture-8.png`) });
    expect(watch.errors).toEqual([]);
    expect(watch.forbidden).toEqual([]);
  });
}

test('the horses on the pasture are drawn when the camera is outdoors on the lead route', async ({
  page,
  browserName,
}, testInfo) => {
  const watch = watchPage(page);
  await page.goto('./?testhooks&harness=stable&level=low&stepwise&step=leadyard-6');
  await webglOrSkip(page, test, browserName);
  await page.locator(root).waitFor({ state: 'attached' });
  // the horse of box 6 is on its lead: the other seven are put out on the pasture
  const looks = [
    [1, 'horse', 'bay', 'star'],
    [2, 'horse', 'palomino', 'blaze'],
    [3, 'pony', 'grey', 'snip'],
    [4, 'horse', 'black', 'none'],
    [5, 'horse', 'pinto', 'star'],
    [7, 'horse', 'chestnut', 'snip'],
    [8, 'pony', 'bay', 'none'],
  ];
  // the hook answers false until the stable is built; setting the same horses again changes nothing
  await page.waitForFunction(
    (entries) => window.__zhfTest.stablePasture(entries, false) === true,
    looks.map(([box, size, coat, marking]) => ({
      box,
      appearance: { size, coat, marking },
      blanket: false,
    })),
    WAIT,
  );
  // the horses are drawn from the first frame outdoors on; the values of the run need a few frames
  await stateWhere(
    page,
    (st) =>
      st.step === 'leadyard-6' &&
      st.scene.camera.outdoors &&
      st.scene.pasture.shown &&
      st.scene.run?.s > 6 &&
      st.metrics.run.fps > 0 &&
      st.metrics.run.calls > 0,
  );
  const state = await readState(page);
  expect(state.scene.pasture).toMatchObject({ view: false });
  expect(state.scene.pasture.horses).toHaveLength(7);
  const pixels = await picture(page);
  expect(pixels.clear, 'pixels of the clear colour in the yard').toBe(0);
  expect(pixels.green, 'grass pixels').toBeGreaterThan(0);
  await page.screenshot({ path: testInfo.outputPath('yard-with-pasture-horses.png') });
  expect(state.metrics.run.calls, 'draw calls of the run').toBeGreaterThan(0);
  expect(watch.errors).toEqual([]);
  expect(watch.forbidden).toEqual([]);
});
