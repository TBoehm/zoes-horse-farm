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
//
// STA-024: the tour has a grooming step (`groom-2`) and every step reports its measured values
// (`metrics`); the page lists them after each round (`data-summary`). A second block takes the
// fixed cameras of STA-025a (`shot=...`) on every level, with the texture files and with them
// blocked, and checks the measured pictures against the limits of the stable (STABLE_LIMITS).
import { expect, test } from '@playwright/test';
import {
  STABLE_LIMITS,
  horseLoad,
  stableHorses,
} from '../../src/adapters/view3d/stable/stable-budget.js';
import { SHOT_NAMES } from '../../src/adapters/platform/render-harness.js';
import { KNOWN_BROWSER_WARNINGS, watchPage, webglOrSkip } from './helpers.js';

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
  'close-4',
  'groom-2',
  'groom-orbit',
  'groom-orbit-tail',
];
const RUN_STEPS = ['drywalk-2', 'wash-6', 'dry-6', 'free-8', 'movein-8', 'roster-8'];
// "low" keeps the tour of STA-013a (the runs are long); the other levels go through the runs as well
const ALL_STEPS = [...STEPS, ...RUN_STEPS];
const stepsOf = (level) => (level === 'low' ? STEPS : [...STEPS, ...RUN_STEPS]);
const WAIT = { polling: 100, timeout: 200_000 };
// the steps with a sequence of their own (the others are held in the stable): their frames are measured twice
const RUN_FRAME_STEPS = ['groom-2', 'drywalk-2', 'wash-6', 'movein-8'];
const PICTURES = new Set([
  'aisle-1',
  'close-2',
  'close-3',
  'close-4',
  'saddle-3',
  'drywalk-2',
  'movein-8',
]);

const root = '.stable-harness';
const readState = (page) =>
  page.evaluate((selector) => JSON.parse(document.querySelector(selector).dataset.state), root);

/**
 * The measured triangles and draw calls (of a step or of the frames of its run) against the budget
 * of the level: the stable's own limit plus the planned calls of the horses that stand in it.
 */
function expectWithinBudget(label, values, state, level) {
  expect(values.triangles, `${label} triangles`).toBeLessThanOrEqual(
    STABLE_LIMITS[level].triangles,
  );
  const planned = horseLoad(
    stableHorses({
      level,
      boxes: Object.entries(state.scene.horses).map(([box, h]) => ({
        box: Number(box),
        size: h.size,
      })),
      focusBox: state.box,
    }),
  );
  expect(values.calls, `${label} draw calls`).toBeLessThanOrEqual(
    STABLE_LIMITS[level].drawCalls + planned.drawCalls,
  );
}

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
  // Why a browser test (STA-024 additions: `groom-2`, the measured values, the round list): the
  // frame rate, frame time, draw calls, triangles and memory estimate of every step are what the
  // real GPU draws; the step plan, the grooming plan and the states of the page are unit-tested
  // (render-harness.test.js `the grooming step (STA-024)`, `the measured values of a step
  // (STA-024)`, render-harness-screen.test.js `grooms the horse in box 2 with the six tools, one
  // after the other`), the limits and the memory estimate in stable-budget.test.js.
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

    let orbitPrograms = null;
    let groomPrograms = null;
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
      // the measured values of a step are those of its hold time: wait for the first frames of it
      await stateWhere(page, step, (st) => st.metrics.fps > 0);
      const state = await readState(page);
      // STA-024: every step shows its measured values, and they stay within the budget
      const m = state.metrics;
      for (const key of ['fps', 'frameMs', 'calls', 'triangles', 'estimateMB', 'arenaMB']) {
        expect(m[key], `${step} ${key}`).toBeGreaterThan(0);
      }
      expectWithinBudget(step, m, state, level);
      expect(m.estimateMB, `${step} memory`).toBeLessThanOrEqual(m.arenaMB);
      // the grooming and the runs report the frames while they played, too (the heaviest ones)
      if (RUN_FRAME_STEPS.includes(step)) {
        expect(m.run.fps, `${step} run fps`).toBeGreaterThan(0);
        expect(m.run.calls, `${step} run draw calls`).toBeGreaterThan(0);
        expect(m.run.triangles, `${step} run triangles`).toBeGreaterThan(0);
        expectWithinBudget(`${step} run`, m.run, state, level);
      }
      // STA-031: walking round the horse builds no shader program: the wall side (cut on) and the tail
      // have as many programs as the grooming on the aisle side before them (`groom-2`, no cut)
      if (step === 'groom-2') groomPrograms = m.run.programs;
      if (step.startsWith('groom-orbit')) {
        expect(m.run.programs, `${step} shader programs`).toBeGreaterThan(0);
        orbitPrograms ??= m.run.programs;
        expect(m.run.programs, `${step} shader programs`).toBe(orbitPrograms);
        if (groomPrograms !== null) {
          expect(m.run.programs, `${step} shader programs like groom-2`).toBe(groomPrograms);
        }
      }
      await expect(page.locator('[data-hud="harness-metrics"]')).toContainText(step);
      if (step === 'close-2') {
        // the horse with all needs open has blended its head to the feed (T3) before the picture
        await stateWhere(page, step, (st) => st.settledS >= 1.5);
      }
      if (PICTURES.has(step)) {
        await page.screenshot({ path: testInfo.outputPath(`${level}-${step}.png`) });
      }
    }

    // "low" checks only part of the tour step by step (the runs are long); the page still goes
    // through every step, and the list of the round has all of them
    for (const step of ALL_STEPS.filter((name) => !stepsOf(level).includes(name))) {
      await page.evaluate(() => document.dispatchEvent(new Event('zhf-harness-next')));
      await arrived(page, step);
      await stateWhere(page, step, (st) => st.metrics.fps > 0);
      // every step of the tour stays within the budget, also the ones that are not looked at one by one
      const state = await readState(page);
      expectWithinBudget(step, state.metrics, state, level);
      if (RUN_FRAME_STEPS.includes(step)) {
        expectWithinBudget(`${step} run`, state.metrics.run, state, level);
      }
    }
    // after the last step the tour starts again: the page lists the values of the round
    await page.evaluate(() => document.dispatchEvent(new Event('zhf-harness-next')));
    const count = ALL_STEPS.length;
    await page.waitForFunction(
      ([selector, n]) => JSON.parse(document.querySelector(selector).dataset.summary).length === n,
      [root, count],
      WAIT,
    );
    const summary = JSON.parse(await page.locator(root).getAttribute('data-summary'));
    expect(summary.map((entry) => entry.step)).toEqual(ALL_STEPS);
    // the values of the round go to the report (STA-024-messwerte.md quotes them)
    await testInfo.attach(`summary-${level}`, {
      body: JSON.stringify(summary, null, 2),
      contentType: 'application/json',
    });
    for (const entry of summary) {
      expect(entry.fps, entry.step).toBeGreaterThan(0);
      expect(entry.estimateMB, entry.step).toBeLessThanOrEqual(entry.arenaMB);
    }
    await expect(page.locator('[data-hud="harness-summary"]')).toContainText('groom-2');
    // the texts of the page: the frame-rate display and the measured values (STA-024)
    await expect(page.locator('[data-hud="fps"]')).toContainText('fps');
    expect(watch.errors).toEqual([]);
    expect(watch.forbidden).toEqual([]);
    const known = KNOWN_BROWSER_WARNINGS;
    expect(watch.warnings.filter((w) => !known.some((re) => re.test(w)))).toEqual([]);
  });
}

// --- the fixed cameras (STA-025a "fixed cameras", measured here by STA-024) ----------------------

// the skinned figure of the leader (STA-028) is the one program on top of STA-025a
const SHOT_PROGRAMS = (level) => (level === 'low' ? 13 : 14);
const readShot = async (page, level, camera) => {
  await page.goto(`./?testhooks&harness=stable&level=${level}&shot=${camera}`);
  await page.locator(root).waitFor({ state: 'attached' });
  await page.waitForFunction(
    (selector) => {
      const el = document.querySelector(selector);
      return el?.dataset.settled === 'true' && el.dataset.shot !== '';
    },
    root,
    { polling: 250, timeout: 400_000 },
  );
  return JSON.parse(await page.locator(root).getAttribute('data-shot'));
};

test.describe('shot (STA-024)', () => {
  test.skip(({ browserName }) => browserName !== 'chromium', 'WebGL');
  // no service worker: the one of a first page would answer the media requests of the blocked page
  test.use({ viewport: { width: 1280, height: 800 }, serviceWorkers: 'block' });

  for (const level of LEVELS) {
    for (const camera of SHOT_NAMES) {
      // Why a browser test: the triangles, draw calls and shader programs of the fixed camera are
      // what the real GPU draws, with the texture files and with them blocked (a real network
      // request that fails); the camera table and the URL rules are unit-tested
      // (render-harness.test.js), the limits in stable-budget.test.js.
      test(`shot ${camera} on ${level} (files | blocked)`, async ({
        page,
        browserName,
      }, testInfo) => {
        test.setTimeout(900_000);
        const limit = STABLE_LIMITS[level];
        const watch = watchPage(page, { allowBlockedMedia: true });
        await page.goto('./?testhooks');
        await webglOrSkip(page, test, browserName);
        const loaded = await readShot(page, level, camera);
        // the values of the shot go to the report (STA-024-messwerte.md quotes them)
        await testInfo.attach(`shot-${camera}-${level}`, {
          body: JSON.stringify(loaded),
          contentType: 'application/json',
        });
        expect(loaded.assets.failed, 'files failed').toEqual([]);
        expect(loaded.a, 'picture A (static triangles)').toBeGreaterThan(0);
        expect(loaded.a).toBeLessThanOrEqual(limit.staticTriangles);
        expect(loaded.b, 'picture B (draw calls)').toBeGreaterThan(0);
        expect(loaded.b).toBeLessThanOrEqual(limit.drawCalls);
        expect(loaded.roster.triangles, 'picture with the shot roster').toBeGreaterThanOrEqual(
          loaded.a,
        );
        expect(loaded.roster.triangles).toBeLessThanOrEqual(limit.triangles);
        expect(loaded.programs, 'shader programs').toBeLessThanOrEqual(SHOT_PROGRAMS(level));

        await page.close();
        const blockedPage = await page.context().newPage();
        const blockedWatch = watchPage(blockedPage, { allowBlockedMedia: true });
        await blockedPage.route('**/media/stable/**', (route) => route.abort());
        await blockedPage.goto('./?testhooks');
        const blocked = await readShot(blockedPage, level, camera);
        // the same meshes and programs with and without the texture files
        expect(blocked.a).toBe(loaded.a);
        expect(blocked.b).toBe(loaded.b);
        expect(blocked.programs).toBe(loaded.programs);
        expect(blocked.roster.triangles).toBe(loaded.roster.triangles);
        expect(blocked.assets.failed.length).toBeGreaterThan(0);
        expect(blockedWatch.errors).toEqual([]);
        expect(blockedWatch.forbidden).toEqual([]);
        expect(watch.errors).toEqual([]);
        await blockedPage.close();
      });
    }
  }
});
