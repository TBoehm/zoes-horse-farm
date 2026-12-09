// Why a browser test and not a unit test: only real WebGL on every graphics level shows that the page
// replaces the start screen, that every step of the tour settles in real frames of the game clock,
// that the pictures for the visual check can be taken and that the console stays quiet. What each
// step reports (horses, boxes, anchors, runs, wet fur) is proven in
// src/adapters/platform/render-harness-screen.test.js (real page, real stable scene, fake renderer);
// the URL rules in render-harness.test.js and test-hooks.test.js.
//
// STA-013a in the browser: the test page of the stable (`?testhooks&harness=stable&level=...`) with
// the fixed example roster and the fixed tour. On every graphics level the page loads instead of the
// start screen, stands eight horses in their boxes, takes the camera through the aisle in front of the
// boxes 1 to 8, into the close view of a horse and a pony, saddles and unsaddles, and writes nothing
// to the console. The tour is driven step by step (`stepwise`); each step is waited for with the
// state that the page reports (`data-settled`), never with fixed times. The pictures of the close
// views are kept in the test output for the visual check. Chromium only.
//
// STA-013b: on "medium" and "high" the tour goes on with the runs: the dry walk of box 2, the wash of
// box 6 (the jet and the wet horse are photographed), the drying horse, the box without its horse, the
// move-in into box 8 and the whole roster again (the states of the runs are read in the jsdom test
// named above).
import { expect, test } from '@playwright/test';
import { KNOWN_BROWSER_WARNINGS, watchPage, webglOrSkip } from './helpers.js';

// Chromium's driver note that the test's own screenshots (pixel readback) stall the GPU.
const DRIVER_READBACK_WARNING = /GL Driver Message.*GPU stall due to ReadPixels/;

test.use({ viewport: { width: 640, height: 400 } });
// The tour on "high" runs the stable's long runs (move-in, walking dry, washing) on the game clock;
// below 10 fps that clock is slower than the wall clock, so on the CI's software renderer the tour
// took 3.5 to over 5 minutes (the tour on "low" took 21 s on one runner, 36 s on a slower one).
test.setTimeout(600_000);

const LEVELS = ['low', 'medium', 'high'];
const STEPS = [
  'aisle-1',
  'aisle-2',
  'aisle-3',
  'aisle-4',
  'aisle-5',
  'aisle-6',
  'aisle-7',
  'aisle-8',
  'close-2',
  'close-3',
  'saddle-3',
  'unsaddle-3',
];
const RUN_STEPS = ['drywalk-2', 'wash-6', 'dry-6', 'free-8', 'movein-8', 'roster-8'];
// "low" keeps the tour of STA-013a (the runs are long); the other levels go through the runs as well
const stepsOf = (level) => (level === 'low' ? STEPS : [...STEPS, ...RUN_STEPS]);
const WAIT = { polling: 100, timeout: 200_000 };
const PICTURES = new Set(['aisle-1', 'close-2', 'close-3', 'saddle-3', 'drywalk-2', 'movein-8']);

const root = '.stable-harness';
const readState = (page) =>
  page.evaluate((selector) => JSON.parse(document.querySelector(selector).dataset.state), root);

/** Waits until the page shows the step and reports it as settled; returns its state. */
async function arrived(page, step) {
  await page.waitForFunction(
    ([selector, name]) => {
      const el = document.querySelector(selector);
      return el?.dataset.step === name && el.dataset.settled === 'true';
    },
    [root, step],
    WAIT,
  );
  // the state is written in the frame that reported the settling
  await page.waitForFunction(
    ([selector, name]) => JSON.parse(document.querySelector(selector).dataset.state).step === name,
    [root, step],
    WAIT,
  );
  return readState(page);
}

/** Waits until a state of the step satisfies `test` (source of a function of the state). */
const stateWhere = (page, step, test) =>
  page.waitForFunction(
    ([selector, name, source]) => {
      const state = JSON.parse(document.querySelector(selector).dataset.state);
      return state.step === name && new Function('state', `return (${source})(state)`)(state);
    },
    [root, step, test.toString()],
    WAIT,
  );

for (const level of LEVELS) {
  test(`the stable page runs its tour on ${level}`, async ({ page, browserName }, testInfo) => {
    const watch = watchPage(page);
    await page.goto(`./?testhooks&harness=stable&level=${level}&stepwise`);
    await webglOrSkip(page, test, browserName);
    // the root is a data carrier over the canvas and has no box of its own, so it is attached, not visible
    await page.locator(root).waitFor({ state: 'attached' });
    // the page replaced the start screen: no menu, no name question
    await expect(page.locator('[data-screen="stableHarness"]')).toBeAttached();
    await expect(page.locator('[data-screen="menu"]')).toHaveCount(0);
    expect(await page.evaluate(() => window.__zhfTest.screen())).toBe('stableHarness');
    await expect(page.locator(root)).toHaveAttribute('data-level', level);

    for (const [index, step] of stepsOf(level).entries()) {
      if (index > 0)
        await page.evaluate(() => document.dispatchEvent(new Event('zhf-harness-next')));
      if (step === 'wash-6') {
        // the jet at the horse: a picture with the water and the fur getting wet
        await stateWhere(page, step, (st) => st.scene.run?.jet && st.scene.horses[6].wet > 0.3);
        await page.screenshot({ path: testInfo.outputPath(`${level}-wash-6.png`) });
      }
      if (step === 'dry-6') {
        await stateWhere(page, step, (st) => st.scene.horses[6].wet <= 0.6);
        await page.screenshot({ path: testInfo.outputPath(`${level}-dry-6.png`) });
      }
      await arrived(page, step);
      if (step === 'close-2') {
        // the horse with all needs open has blended its head to the feed (T3) before the picture
        await stateWhere(page, step, (st) => st.settledS >= 1.5);
      }
      if (PICTURES.has(step)) {
        await page.screenshot({ path: testInfo.outputPath(`${level}-${step}.png`) });
      }
    }

    // the frame-rate display of the ride is the only text of the page
    await expect(page.locator('[data-hud="fps"]')).toContainText('fps');
    expect(watch.errors).toEqual([]);
    expect(watch.forbidden).toEqual([]);
    const known = [...KNOWN_BROWSER_WARNINGS, DRIVER_READBACK_WARNING];
    expect(watch.warnings.filter((w) => !known.some((re) => re.test(w)))).toEqual([]);
  });
}
