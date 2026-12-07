// STA-013a in the browser: the test page of the stable (`?testhooks&harness=stable&level=...`) with
// the fixed example roster and the fixed tour. On every graphics level the page loads instead of the
// start screen, stands eight horses in their boxes, takes the camera through the aisle in front of the
// boxes 1 to 8, into the close view of a horse and a pony, saddles and unsaddles, and writes nothing
// to the console. The tour is driven step by step (`stepwise`); each step is waited for with the
// state that the page reports (`data-settled`), never with fixed times. The pictures of the close
// views are kept in the test output for the visual check. Chromium only.
import { expect, test } from '@playwright/test';
import { KNOWN_BROWSER_WARNINGS, watchPage, webglOrSkip } from './helpers.js';

// Chromium's driver note that the test's own screenshots (pixel readback) stall the GPU.
const DRIVER_READBACK_WARNING = /GL Driver Message.*GPU stall due to ReadPixels/;

test.use({ viewport: { width: 640, height: 400 } });
test.setTimeout(300_000);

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
const WAIT = { polling: 100, timeout: 200_000 };
const PICTURES = new Set(['aisle-1', 'close-2', 'close-3', 'saddle-3']);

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

const visible = (anchor) => Boolean(anchor?.visible);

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

    for (const [index, step] of STEPS.entries()) {
      if (index > 0)
        await page.evaluate(() => document.dispatchEvent(new Event('zhf-harness-next')));
      const state = await arrived(page, step);
      expect(state.level).toBe(level);
      // eight horses stand in their boxes
      expect(Object.keys(state.scene.horses)).toHaveLength(8);
      expect(Object.keys(state.scene.boxes)).toHaveLength(8);
      expect(state.scene.cameraMoving).toBe(false);
      const { anchors } = state;
      if (step.startsWith('aisle-')) {
        expect(visible(anchors.mouth), `${step} mouth`).toBe(true);
        expect(visible(anchors.door), `${step} door`).toBe(true);
        expect(visible(anchors.sign), `${step} sign`).toBe(true);
      }
      if (step.startsWith('close-') || step.endsWith('saddle-3')) {
        for (const key of ['mouth', 'pet', 'manger', 'trough', 'bedding']) {
          expect(visible(anchors[key]), `${step} ${key}`).toBe(true);
        }
      }
      if (step === 'aisle-2' || step === 'close-2') {
        // box 2 is hungry and thirsty: empty manger, little water, dirty bedding
        expect(state.scene.boxes[2]).toEqual({ state: 'dirty', hay: false, water: false });
      }
      if (step === 'aisle-1') {
        expect(state.scene.boxes[1]).toEqual({ state: 'clean', hay: true, water: true });
      }
      if (step === 'aisle-4') {
        // box 4 was mucked out
        expect(state.scene.boxes[4].state).toBe('mucked');
      }
      if (step === 'aisle-3') {
        // the horse of box 3 wears its blanket before it is saddled
        expect(state.scene.horses[3].blanketVisible).toBe(true);
      }
      if (step === 'saddle-3') {
        expect(state.scene.horses[3]).toMatchObject({ saddled: true, blanketVisible: false });
        expect(state.scene.runPlaying).toBe(false);
      }
      if (step === 'unsaddle-3') {
        expect(state.scene.horses[3]).toMatchObject({ saddled: false, blanketVisible: true });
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

test('the page needs the test hooks and the parameter', async ({ page, browserName }) => {
  await page.goto('./?harness=stable');
  await webglOrSkip(page, test, browserName);
  await expect(page.locator(root)).toHaveCount(0);
});
