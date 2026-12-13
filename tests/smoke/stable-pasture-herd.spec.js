// Why a browser test and not a unit test: only the real WebGL picture shows that the horse that rolls on the
// pasture is drawn in the canvas (the picture differs where it lay, from the same view without the horses of
// the pasture), that the frames with a lying horse stay within the draw calls, triangles and memory of the
// pasture view, and that a frame rate is measured. This spec does NOT prove that the horse lies on the ground
// or does not float: the feet and the body against the ground (real geometry) are proven in lying-pose.test.js.
// What the herd decides, where the horses walk and that the pose follows the keyframes is proven in
// herd.test.js, pasture-motion.test.js, pasture-horses.test.js, lying-pose.test.js, care-doze.test.js and
// stable-budget.test.js; the step plan and the page state in render-harness.test.js and
// render-harness-screen.test.js (fake renderer).
//
// STA-033c in the browser: the test page of the stable starts at the step `pasture-roll` (the pasture
// view, the horse of box 3 rolls two seconds after the start) and shows its measured values. Chromium
// only; the phone view is part of the CI variants (@variant) and shows the same picture in a smaller canvas.
import { expect, test } from '@playwright/test';
import {
  STABLE_LIMITS,
  horseLoad,
  pastureHorses,
} from '../../src/adapters/view3d/stable/stable-budget.js';
import { watchPage, webglOrSkip } from './helpers.js';

test.skip(({ browserName }) => browserName !== 'chromium', 'WebGL');
test.setTimeout(420_000);

const root = '.stable-harness';
const WAIT = { polling: 100, timeout: 360_000 };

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
 * half size).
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
        }
      }
      return { rects: sums.map((s) => (s.n ? s.sum / s.n : 0)) };
    },
    [a, b, centres, half],
  );

async function rollingPicture(page, browserName, testInfo, level) {
  const watch = watchPage(page);
  await page.goto(`./?testhooks&harness=stable&level=${level}&stepwise&step=pasture-roll`);
  await webglOrSkip(page, test, browserName);
  await page.locator(root).waitFor({ state: 'attached' });
  await page.waitForFunction(
    (selector) => {
      const el = document.querySelector(selector);
      return el?.dataset.step === 'pasture-roll' && el.dataset.settled === 'true';
    },
    root,
    WAIT,
  );
  // the horse of box 3 lies down on the sand
  await stateWhere(page, (st) => st.scene.pasture.horses.some((h) => h.box === 3 && h.lying));
  await stateWhere(page, (st) => st.metrics.fps > 0 && st.metrics.calls > 0);
  const lying = await readState(page);
  const roller = lying.scene.pasture.horses.find((h) => h.box === 3);
  expect(roller.screen?.visible, 'the rolling horse is on the screen').toBe(true);
  await grab(page, 'lying');
  await page.screenshot({ path: testInfo.outputPath(`${level}-pasture-roll-lying.png`) });
  const m = lying.metrics;
  expect(m.fps, 'frame rate').toBeGreaterThan(0);
  expect(m.triangles, 'triangles').toBeLessThanOrEqual(STABLE_LIMITS[level].pastureTriangles);
  const planned = horseLoad(
    pastureHorses({
      level,
      boxes: lying.scene.pasture.horses.map((h) => ({ box: h.box, size: h.size })),
    }),
  );
  expect(m.calls, 'draw calls').toBeLessThanOrEqual(
    STABLE_LIMITS[level].drawCalls + planned.drawCalls,
  );
  expect(m.estimateMB, 'memory').toBeLessThanOrEqual(m.arenaMB);
  await expect(page.locator('[data-hud="harness-metrics"]')).toContainText('pasture-roll');

  // the same view without the horses of the pasture: the picture differs where the horse lay (it was drawn there)
  await page.evaluate(() => window.__zhfTest.stablePasture([], true));
  await stateWhere(page, (st) => st.scene.pasture.horses.length === 0);
  await grab(page, 'gone');
  // The box is sized relative to the view: 45 CSS px on the 768 px high desktop view, the same share of the view
  // on the phone. A fixed 45 px box on a 320 px high view is about nine times the area of the horse (it is only
  // ~20 px tall there), so the mean difference over the box is diluted below the threshold although the horse is
  // drawn. The threshold stays the same.
  const half = Math.round((45 * page.viewportSize().height) / 768);
  const result = await difference(
    page,
    'lying',
    'gone',
    [{ x: roller.screen.x, y: roller.screen.y }],
    half,
  );
  expect(result.rects[0], 'difference where the horse lay').toBeGreaterThan(8);
  expect(watch.errors).toEqual([]);
  expect(watch.forbidden).toEqual([]);
}

for (const level of ['low', 'medium']) {
  test.describe(`a horse rolls on the pasture on ${level}`, () => {
    test.use({ viewport: { width: 1024, height: 768 } });
    test(`the lying horse is in the picture within the budget on ${level}`, async ({
      page,
      browserName,
    }, testInfo) => {
      await rollingPicture(page, browserName, testInfo, level);
    });
  });
}

test.describe('a horse rolls on the pasture on the phone @variant', () => {
  test.use({ viewport: { width: 568, height: 320 } });
  test('the lying horse is in the picture within the budget at 568 x 320 @variant', async ({
    page,
    browserName,
  }, testInfo) => {
    await rollingPicture(page, browserName, testInfo, 'low');
  });
});
