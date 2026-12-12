// Why a browser test and not a unit test: only the real WebGL picture on a real GPU path shows that the
// pasture behind the stable is drawn at all (grass, fence and the eight horses are in the canvas, not
// the clear colour), that the frames with eight horses stay within the draw calls and triangles of the
// stable, and that the horses on the pasture are in the picture when the camera is outdoors (the same
// view with and without them differs where the page puts them). What the
// pasture, its horses, the tiers, the camera and the budget do is proven in layout.test.js,
// pasture-plan.test.js, pasture-motion.test.js, pasture-horses.test.js, stable-lod.test.js,
// stable-camera.test.js, stable-scene.test.js and stable-budget.test.js; the step plan and the page
// state in render-harness.test.js and render-harness-screen.test.js (fake renderer).
//
// STA-033a in the browser: the test page of the stable starts at the step `pasture-8` (all eight
// horses out, the camera at the viewpoint) and shows its measured values; from the yard (the led horse
// parked at the gate, `leadgate-6`) the horses of the pasture are put out with the test hook `stablePasture`.
// Chromium only.
import { expect, test } from '@playwright/test';
import {
  LEAD_LOAD,
  STABLE_LIMITS,
  horseLoad,
  pastureHorses,
  stableHorses,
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

/** Keeps the next frame of the canvas under `name` (the drawing buffer is only valid in the frame). */
const grab = (page, name) =>
  page.evaluate(
    (key) =>
      new Promise((resolve) => {
        requestAnimationFrame(() => {
          const canvas = document.querySelector('canvas.scene-canvas');
          const probe = document.createElement('canvas');
          probe.width = canvas.width;
          probe.height = canvas.height;
          const context = probe.getContext('2d', { willReadFrequently: true });
          context.drawImage(canvas, 0, 0);
          window.__grabs ??= {};
          window.__grabs[key] = {
            data: context.getImageData(0, 0, probe.width, probe.height).data,
            width: probe.width,
            scale: canvas.width / canvas.clientWidth,
          };
          resolve(true);
        });
      }),
    name,
  );

/**
 * The mean difference of the grabs `a` and `b` (0 to 255) inside each rectangle (CSS pixels, centre and
 * half size) and over everything outside all of them.
 */
const difference = (page, a, b, centres, half) =>
  page.evaluate(
    ([nameA, nameB, points, size]) => {
      const A = window.__grabs[nameA];
      const B = window.__grabs[nameB];
      const k = A.scale;
      const inside = (x, y) =>
        points.map((p) => Math.abs(x / k - p.x) <= size && Math.abs(y / k - p.y) <= size);
      const sums = points.map(() => ({ sum: 0, n: 0 }));
      const rest = { sum: 0, n: 0 };
      for (let i = 0; i < A.data.length; i += 4) {
        const x = (i / 4) % A.width;
        const y = Math.floor(i / 4 / A.width);
        const d =
          (Math.abs(A.data[i] - B.data[i]) +
            Math.abs(A.data[i + 1] - B.data[i + 1]) +
            Math.abs(A.data[i + 2] - B.data[i + 2])) /
          3;
        const hit = inside(x, y);
        const at = hit.indexOf(true);
        if (at >= 0) {
          sums[at].sum += d;
          sums[at].n += 1;
        } else {
          rest.sum += d;
          rest.n += 1;
        }
      }
      return {
        rects: sums.map((s) => (s.n ? s.sum / s.n : 0)),
        rest: rest.n ? rest.sum / rest.n : 0,
      };
    },
    [a, b, centres, half],
  );

// The led horse stands parked at the gate of the arena (the camera stays where it is). The same view
// is grabbed with the horses of the pasture and without them: the picture differs where the page says a
// horse of the pasture is on the screen, and (almost) nowhere else.
test('the horses on the pasture are in the picture from the yard where the page puts them', async ({
  page,
  browserName,
}, testInfo) => {
  const watch = watchPage(page);
  await page.goto('./?testhooks&harness=stable&level=low&stepwise&step=leadgate-6');
  await webglOrSkip(page, test, browserName);
  await page.locator(root).waitFor({ state: 'attached' });
  await stateWhere(page, (st) => st.step === 'leadgate-6' && st.scene.run?.arrived === true);
  // the horse of box 6 is led: the other seven are out on the pasture
  const looks = [
    [1, 'horse', 'bay', 'star'],
    [2, 'horse', 'palomino', 'blaze'],
    [3, 'pony', 'grey', 'snip'],
    [4, 'horse', 'black', 'none'],
    [5, 'horse', 'pinto', 'star'],
    [7, 'horse', 'chestnut', 'snip'],
    [8, 'pony', 'bay', 'none'],
  ];
  const entries = looks.map(([box, size, coat, marking]) => ({
    box,
    appearance: { size, coat, marking },
    blanket: false,
  }));
  await page.waitForFunction(
    (list) => window.__zhfTest.stablePasture(list, false) === true,
    entries,
    WAIT,
  );
  await stateWhere(
    page,
    (st) =>
      st.scene.pasture.shown &&
      st.scene.pasture.horses.some((h) => h.drawn && h.screen?.visible) &&
      st.metrics.run.fps > 0 &&
      st.metrics.run.calls > 0,
  );
  const state = await readState(page);
  expect(state.scene.pasture).toMatchObject({ view: false, shown: true });
  expect(state.scene.pasture.horses).toHaveLength(7);
  // the boxes of the horses that are out show no horse (the led horse of box 6 is the only one)
  expect(Object.keys(state.scene.horses)).toEqual(['6']);
  const seen = state.scene.pasture.horses.filter((h) => h.drawn && h.screen?.visible);
  await grab(page, 'with');
  await page.screenshot({ path: testInfo.outputPath('yard-with-pasture-horses.png') });
  const withHorses = await readState(page);
  // the horses move between the state and the frame: only horses that are in the picture in both count
  const stays = withHorses.scene.pasture.horses.filter(
    (h) => h.drawn && h.screen?.visible && seen.some((s) => s.box === h.box),
  );
  await page.evaluate(() => window.__zhfTest.stablePasture([], false));
  await stateWhere(page, (st) => st.scene.pasture.horses.length === 0);
  await grab(page, 'without');
  const result = await difference(
    page,
    'with',
    'without',
    stays.map((h) => ({ x: h.screen.x, y: h.screen.y })),
    40,
  );
  expect(stays.length, 'horses in the picture').toBeGreaterThan(0);
  expect(Math.max(...result.rects), 'difference inside the rectangle of a horse').toBeGreaterThan(
    8,
  );
  expect(result.rest, 'difference elsewhere').toBeLessThan(3);
  // the run stays within the budget of the pasture with the horses in the picture
  expect(state.metrics.run.calls, 'draw calls of the run').toBeGreaterThan(0);
  expect(state.metrics.run.calls, 'draw calls').toBeLessThanOrEqual(
    STABLE_LIMITS.low.drawCalls +
      horseLoad(pastureHorses({ level: 'low', boxes: looks.map(([box, size]) => ({ box, size })) }))
        .drawCalls +
      horseLoad(stableHorses({ level: 'low', boxes: [{ box: 6, size: 'pony' }], focusBox: 6 }))
        .drawCalls +
      LEAD_LOAD.low.drawCalls,
  );
  expect(state.metrics.run.triangles, 'triangles of the run').toBeLessThanOrEqual(
    STABLE_LIMITS.low.pastureTriangles,
  );
  expect(watch.errors).toEqual([]);
  expect(watch.forbidden).toEqual([]);
});
