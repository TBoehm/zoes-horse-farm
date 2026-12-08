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
// move-in into box 8 and the whole roster again. The states that the page writes while a run plays are
// collected with an observer, so that the checks read every one of them.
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

const visible = (anchor) => Boolean(anchor?.visible);

/** Starts to collect every state that the page writes (one per 0.15 s of scene time). */
const recordStates = (page) =>
  page.evaluate((selector) => {
    const el = document.querySelector(selector);
    window.__zhfSamples = [];
    window.__zhfObserver?.disconnect();
    window.__zhfObserver = new MutationObserver(() =>
      window.__zhfSamples.push(JSON.parse(el.dataset.state)),
    );
    window.__zhfObserver.observe(el, { attributes: true, attributeFilter: ['data-state'] });
  }, root);
const takeStates = (page) =>
  page.evaluate(() => {
    window.__zhfObserver.disconnect();
    return window.__zhfSamples;
  });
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
      const running = RUN_STEPS.includes(step);
      if (running) await recordStates(page);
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
      const state = await arrived(page, step);
      const samples = running ? await takeStates(page) : [];
      expect(state.level).toBe(level);
      // eight horses stand in their boxes (seven while box 8 waits for its move-in)
      expect(Object.keys(state.scene.horses)).toHaveLength(step === 'free-8' ? 7 : 8);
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
      if (step === 'drywalk-2') {
        // the camera blends in and out in the first and the last second; the follow shot holds between
        const walking = samples.filter(
          (st) =>
            st.step === step &&
            st.scene.run?.kind === 'dryWalk' &&
            st.scene.run.s >= 1 &&
            st.scene.run.s <= st.scene.run.seconds - 1,
        );
        expect(walking.length).toBeGreaterThan(20);
        // the mouth is in the picture in every state that was read, and no veil is drawn
        for (const st of walking) {
          expect(visible(st.anchors.mouth), `mouth at ${st.scene.run.s}`).toBe(true);
          expect(st.scene.run.veil).toBe(0);
        }
        expect(state.scene.run).toBeNull();
      }
      if (step === 'wash-6') {
        const washing = samples.filter((st) => st.step === step && st.scene.run?.kind === 'wash');
        expect(washing.some((st) => st.scene.run.jet)).toBe(true);
        expect(washing.some((st) => st.scene.run.veil > 0)).toBe(true);
        expect(state.scene.horses[6].wet).toBeGreaterThan(0.9);
      }
      if (step === 'free-8') {
        expect(state.scene.horses[8]).toBeUndefined();
        expect(visible(anchors.mouth)).toBe(false);
      }
      if (step === 'movein-8') {
        const moving = samples.filter((st) => st.step === step && st.scene.run?.kind === 'moveIn');
        expect(moving.length).toBeGreaterThan(20);
        // the mouth is in the picture in most of the states that were read (the end of the aisle
        // holds the camera back for a moment: see the spec, deviations)
        const following = moving.filter(
          (st) => st.scene.run.s >= 1 && st.scene.run.s <= st.scene.run.seconds - 1,
        );
        const shown = following.filter(
          (st) => st.scene.run.veil > 0.5 || visible(st.anchors.mouth),
        );
        expect(shown.length / following.length).toBeGreaterThan(0.7);
        expect(state.scene.horses[8]).toBeDefined();
      }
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

test('the page needs the test hooks and the parameter', async ({ page, browserName }) => {
  await page.goto('./?harness=stable');
  await webglOrSkip(page, test, browserName);
  await expect(page.locator(root)).toHaveCount(0);
});
