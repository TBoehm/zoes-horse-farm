// Why a browser test and not a unit test: only the real WebGL picture shows that the leader, the red
// halter and the dark blue lead rope are drawn at all (colours in the canvas), that the yard seen
// through the entrance has no hole through which the clear colour of the scene shows, and that the
// leader, the rope and the halter are gone from the picture after a run. What the figure, the rope,
// the halter, the camera and the ports of the runs do is proven in lead-figure.test.js,
// lead-rope.test.js, lead-run.test.js, halter.test.js, outdoor-camera.test.js, sequences.test.js
// and stable-scene.test.js; the budget (triangles, draw calls, memory) in stable-budget.test.js, the
// shader programs of the stable in the `shot` tests of stable-harness.spec.js.
//
// STA-028 in the browser: the test page of the stable starts at a step of its tour (`step=`). In the
// move-in the picture shows the leader with the halter and the rope next to the horse outdoors, in the
// wash the leader leads the horse out of its box; on the test route (`leadyard-6`: the round around the
// grass island and the way to the gate) the yard fills the picture; after a run nothing of them is
// left. STA-029: the dry walk (`drywalk-2`) puts the halter on in the box, leads the horse out to the
// yard for the round and back; the picture of the round is whole. Chromium only.
import { expect, test } from '@playwright/test';
import {
  LEAD_LOAD,
  STABLE_LIMITS,
  horseLoad,
  stableHorses,
} from '../../src/adapters/view3d/stable/stable-budget.js';
import { watchPage, webglOrSkip } from './helpers.js';

test.use({ viewport: { width: 1024, height: 768 } });
test.skip(({ browserName }) => browserName !== 'chromium', 'WebGL');
test.setTimeout(300_000);

const root = '.stable-harness';
const WAIT = { polling: 100, timeout: 240_000 };
// the clear colour of the stable scene (STABLE_LIGHTS.background): no pixel of it may be in the picture
const CLEAR = [0xdf, 0xee, 0xf7];

const readState = (page) =>
  page.evaluate((selector) => JSON.parse(document.querySelector(selector).dataset.state), root);

/** Waits until the state of the step satisfies `test` (source of a function of the state). */
const stateWhere = (page, test) =>
  page.waitForFunction(
    ([selector, source]) => {
      const state = JSON.parse(document.querySelector(selector).dataset.state);
      return new Function('state', `return (${source})(state)`)(state);
    },
    [root, test.toString()],
    WAIT,
  );

/**
 * Counts pixels of the canvas in the next frame (the drawing buffer is only valid there), at the full
 * resolution of the canvas: the clear colour anywhere, the red of the halter only around the ring of
 * the halter and the dark blue of the rope only in the box between the ring and the hand (`lead` of
 * the state: projected points). The red doors and the blue things of the boxes elsewhere in the picture
 * are not counted.
 */
const colours = (page, lead) =>
  page.evaluate(
    ([clear, led]) =>
      new Promise((resolve) => {
        requestAnimationFrame(() => {
          const canvas = document.querySelector('canvas.scene-canvas');
          const probe = document.createElement('canvas');
          probe.width = canvas.width;
          probe.height = canvas.height;
          const context = probe.getContext('2d', { willReadFrequently: true });
          context.drawImage(canvas, 0, 0, probe.width, probe.height);
          const { data } = context.getImageData(0, 0, probe.width, probe.height);
          // projected points are in the CSS pixels of the view: scale them to the canvas
          const k = canvas.width / canvas.clientWidth;
          const ring = led && { x: led.ring.x * k, y: led.ring.y * k };
          const hand = led && { x: led.hand.x * k, y: led.hand.y * k };
          const halterR = 90 * k;
          const margin = 40 * k;
          const box = led && {
            x0: Math.min(ring.x, hand.x) - margin,
            x1: Math.max(ring.x, hand.x) + margin,
            y0: Math.min(ring.y, hand.y) - margin,
            y1: Math.max(ring.y, hand.y) + margin,
          };
          const counts = { clear: 0, red: 0, blue: 0 };
          for (let i = 0; i < data.length; i += 4) {
            const [r, g, b] = [data[i], data[i + 1], data[i + 2]];
            const px = (i / 4) % probe.width;
            const py = Math.floor(i / 4 / probe.width);
            if (
              Math.abs(r - clear[0]) <= 2 &&
              Math.abs(g - clear[1]) <= 2 &&
              Math.abs(b - clear[2]) <= 2
            )
              counts.clear += 1;
            if (!led) continue;
            if (r > 170 && g < 50 && b < 60 && Math.hypot(px - ring.x, py - ring.y) <= halterR)
              counts.red += 1;
            if (
              b > r + 50 &&
              b > g + 30 &&
              b < 200 &&
              px >= box.x0 &&
              px <= box.x1 &&
              py >= box.y0 &&
              py <= box.y1
            )
              counts.blue += 1;
          }
          resolve(counts);
        });
      }),
    [CLEAR, lead],
  );

/** The most shader programs that a led run draws, as the app counts them (see expectRunInBudget). */
const RUN_PROGRAMS = { low: 17 };

/**
 * The colours of the picture around the halter and the rope, once the page reports where they are. The
 * state and the frame are read a moment apart while the camera and the horse move, so the window can
 * miss the halter by a few pixels: the measure is repeated until the halter and the rope are found,
 * and only while the page is still in the phase (`phase`) that the sample is meant for.
 */
async function ledColours(page, phase = () => true) {
  let counts = null;
  for (let attempt = 0; attempt < 6; attempt += 1) {
    // the predicate runs in the page: it is passed as source text
    await stateWhere(page, { toString: () => `(st) => st.lead !== null && (${phase})(st)` });
    const state = await readState(page);
    counts = await colours(page, state.lead ?? null);
    if (counts.red > 0 && counts.blue > 0) break;
  }
  return counts;
}

/** The frames of a led run stay within the draw calls and shader programs of the stable (STA-028). */
function expectRunInBudget(state, level) {
  const run = state.metrics.run;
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
  expect(run.calls, 'draw calls of the run').toBeGreaterThan(0);
  expect(run.calls, 'draw calls of the run').toBeLessThanOrEqual(
    STABLE_LIMITS[level].drawCalls + planned.drawCalls + LEAD_LOAD[level].drawCalls,
  );
  // The stable has 12 programs before STA-025a (stable-harness.spec.js counts them in the picture
  // without horses) and the leader adds one. In a run with eight horses the app counts more: the horse
  // coats and their care variant, the horse shadow spot, the veil of the cuts and the water; measured
  // 17 on low in the runs that this spec plays (16 before the first run, then the veil of the cuts).
  expect(run.programs, 'shader programs of the run').toBeGreaterThan(0);
  expect(run.programs, 'shader programs of the run').toBeLessThanOrEqual(RUN_PROGRAMS[level]);
}

test('the move-in shows the leader with halter and rope at the entrance and leaves nothing behind', async ({
  page,
  browserName,
}, testInfo) => {
  const watch = watchPage(page);
  await page.goto('./?testhooks&harness=stable&level=low&stepwise&step=movein-8');
  await webglOrSkip(page, test, browserName);
  await page.locator(root).waitFor({ state: 'attached' });

  // the run starts at the entrance: the camera is outdoors, the leader and the horse come in
  await stateWhere(
    page,
    (st) =>
      st.step === 'movein-8' &&
      st.scene.camera.outdoors &&
      st.scene.leader !== null &&
      st.scene.horses[8].halter > 0.99,
  );
  const seen = {
    outdoors: await ledColours(page, (st) => st.scene.camera.outdoors),
    indoors: null,
  };
  await page.screenshot({ path: testInfo.outputPath('movein-outdoors.png') });
  // then the leader and the horse walk down the aisle with the camera inside
  await stateWhere(
    page,
    (st) => st.scene.run?.s > 5 && !st.scene.camera.outdoors && st.scene.leader !== null,
  );
  seen.indoors = await ledColours(page, (st) => !st.scene.camera.outdoors);
  await page.screenshot({ path: testInfo.outputPath('movein-indoors.png') });
  // outdoors: halter and rope are drawn, and the yard fills the opening: not one pixel of the clear colour
  expect(seen.outdoors.red, 'halter pixels').toBeGreaterThan(0);
  expect(seen.outdoors.blue, 'rope pixels').toBeGreaterThan(0);
  expect(seen.outdoors.clear, 'pixels of the clear colour').toBe(0);
  expect(seen.indoors.red, 'halter pixels indoors').toBeGreaterThan(0);

  // after the run: no leader, no rope, no halter, all horses in their boxes in the picture
  await stateWhere(page, (st) => st.scene.run === null && st.step === 'movein-8');
  await stateWhere(page, (st) => st.scene.leader === null && st.scene.horses[8].halter === 0);
  const after = await readState(page);
  expectRunInBudget(after, 'low');
  expect(after.scene.camera.outdoors).toBe(false);
  expect(Object.keys(after.scene.horses)).toHaveLength(8);
  expect(watch.errors).toEqual([]);
  expect(watch.forbidden).toEqual([]);
});

test('the wash shows the leader with the halter leading the horse out of its box', async ({
  page,
  browserName,
}, testInfo) => {
  const watch = watchPage(page);
  await page.goto('./?testhooks&harness=stable&level=low&stepwise&step=wash-6');
  await webglOrSkip(page, test, browserName);
  await page.locator(root).waitFor({ state: 'attached' });

  // the leader and the halter are in the picture while she leads the horse out of its box
  await stateWhere(
    page,
    (st) => st.step === 'wash-6' && st.scene.leader !== null && st.scene.horses[6].halter > 0.99,
  );
  const led = await ledColours(page);
  await page.screenshot({ path: testInfo.outputPath('wash-led.png') });
  expect(led.red, 'halter pixels').toBeGreaterThan(0);
  expect(led.blue, 'rope pixels').toBeGreaterThan(0);

  // after the run: no leader, no halter, the horse stands in its box again
  await stateWhere(page, (st) => st.scene.run === null && st.scene.leader === null);
  const after = await readState(page);
  expectRunInBudget(after, 'low');
  expect(after.scene.horses[6].halter).toBe(0);
  expect(watch.errors).toEqual([]);
  expect(watch.forbidden).toEqual([]);
});

test('the test route outdoors shows the yard without a hole around the leader, the halter and the rope', async ({
  page,
  browserName,
}, testInfo) => {
  const watch = watchPage(page);
  await page.goto('./?testhooks&harness=stable&level=low&stepwise&step=leadyard-6');
  await webglOrSkip(page, test, browserName);
  await page.locator(root).waitFor({ state: 'attached' });

  // on the round around the grass island the camera looks from the side of the leader over the yard
  const outdoors = (st) =>
    st.step === 'leadyard-6' && st.scene.camera.outdoors && st.scene.leader !== null;
  const pictures = [];
  for (const seconds of [4, 12, 20]) {
    await stateWhere(
      page,
      new Function('st', `return (${outdoors.toString()})(st) && st.scene.run?.s > ${seconds}`),
    );
    pictures.push(await ledColours(page));
    await page.screenshot({ path: testInfo.outputPath(`yard-${seconds}.png`) });
  }
  for (const picture of pictures) {
    expect(picture.clear, 'pixels of the clear colour in the yard').toBe(0);
    expect(picture.red, 'halter pixels').toBeGreaterThan(0);
    expect(picture.blue, 'rope pixels').toBeGreaterThan(0);
  }

  // at the end the horse is back in its box in the aisle and nothing of the yard walk is left
  await stateWhere(page, (st) => st.scene.run === null && st.scene.leader === null);
  const after = await readState(page);
  expectRunInBudget(after, 'low');
  expect(after.scene.camera.outdoors).toBe(false);
  expect(after.scene.horses[6].halter).toBe(0);
  expect(watch.errors).toEqual([]);
  expect(watch.forbidden).toEqual([]);
});

test('the dry walk puts the halter on in the box, goes round the grass island and back', async ({
  page,
  browserName,
}, testInfo) => {
  const watch = watchPage(page);
  await page.goto('./?testhooks&harness=stable&level=low&stepwise&step=drywalk-2');
  await webglOrSkip(page, test, browserName);
  await page.locator(root).waitFor({ state: 'attached' });

  // in the box: the leader is there and the halter is on before the horse moves
  await stateWhere(
    page,
    (st) => st.step === 'drywalk-2' && st.scene.leader !== null && st.scene.horses[2].halter > 0.99,
  );
  const inBox = await ledColours(page);
  expect(inBox.red, 'halter pixels in the box').toBeGreaterThan(0);

  // on the round the camera looks over the yard from the side of the leader: no hole in the picture
  await stateWhere(page, (st) => st.scene.camera.outdoors && st.scene.leader !== null);
  const round = await ledColours(page, (st) => st.scene.camera.outdoors);
  await page.screenshot({ path: testInfo.outputPath('drywalk-round.png') });
  expect(round.clear, 'pixels of the clear colour in the yard').toBe(0);
  expect(round.red, 'halter pixels on the round').toBeGreaterThan(0);
  expect(round.blue, 'rope pixels on the round').toBeGreaterThan(0);

  // at the end the horse stands in its box without halter, the leader is gone
  await stateWhere(page, (st) => st.scene.run === null && st.scene.leader === null);
  const after = await readState(page);
  expectRunInBudget(after, 'low');
  expect(after.scene.camera.outdoors).toBe(false);
  expect(after.scene.horses[2].halter).toBe(0);
  expect(watch.errors).toEqual([]);
  expect(watch.forbidden).toEqual([]);
});
