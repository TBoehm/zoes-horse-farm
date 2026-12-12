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
// left. Chromium only.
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
 * Looks at the frames of the page, one after the other, inside the page: in every frame the state is
 * asked for (the document event of the page, right after the frame was drawn, so that the projected
 * points and the pixels are those of one frame) and `phase` (source of a function of the state) is
 * checked on it. The frames in which it holds are counted until the halter and the rope are both
 * found, at most ten of them. Resolves with the colours of the last counted frame, or with null when
 * the phase never held. A phase that is over is not waited for.
 *
 * Why in the page and not by polling from the test: the run goes on in the page while the test talks
 * to it, and on a slow machine one round trip takes seconds, many frames of the run. A phase of
 * 0.75 s of the run (the camera outdoors at the start of the move-in) is gone before the first poll
 * arrives. A frame advances the run by 0.1 s at most, so the page sees at least seven frames in it.
 * With `start` the page sends that document event first (the move-in begins with it), so that the
 * watch is in place before the run starts.
 *
 * The counts, at the full resolution of the canvas: the clear colour anywhere, the red of the halter
 * only around the ring of the halter and the dark blue of the rope only in the box between the ring
 * and the hand (`lead` of the state: projected points). The red doors and the blue things of the
 * boxes elsewhere in the picture are not counted.
 */
const watchLed = (page, phase, start = null) =>
  page.evaluate(
    ([clear, phaseSource, selector, startEvent]) =>
      new Promise((resolve) => {
        const holds = new Function('state', `return (${phaseSource})(state)`);
        const inPhase = (state) => state.lead !== null && holds(state);
        const count = (state) => {
          const led = state.lead ?? null;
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
          return counts;
        };
        let last = null;
        let counted = 0;
        const started = performance.now();
        const frame = () => {
          document.dispatchEvent(new Event('zhf-harness-state'));
          const state = JSON.parse(document.querySelector(selector).dataset.state);
          if (!inPhase(state)) {
            // over, or not yet: a phase that did not come within 3000 frames is not coming
            if (last !== null || performance.now() - started > 60_000) resolve(last);
            else requestAnimationFrame(frame);
            return;
          }
          last = count(state);
          counted += 1;
          if ((last.red > 0 && last.blue > 0) || counted >= 10) resolve(last);
          else requestAnimationFrame(frame);
        };
        if (startEvent) document.dispatchEvent(new Event(startEvent));
        requestAnimationFrame(frame);
      }),
    [CLEAR, phase.toString(), root, start],
  );

/** The most shader programs that a led run draws, as the app counts them (see expectRunInBudget). */
const RUN_PROGRAMS = { low: 17 };

/** The colours of the picture around the halter and the rope while `phase` holds (see `watchLed`). */
async function ledColours(page, phase = () => true, start = null) {
  const counts = await watchLed(page, phase, start);
  if (counts === null) throw new Error('the phase did not hold in any frame of the page');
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
  // the page stands in the step before the move-in (the box is empty); the move-in begins when the test
  // says so, with the watch of the frames in place (see watchLed): its outdoor part is short
  await page.goto('./?testhooks&harness=stable&level=low&stepwise&step=free-8');
  await webglOrSkip(page, test, browserName);
  await page.locator(root).waitFor({ state: 'attached' });
  await page.waitForFunction(
    (selector) => {
      const el = document.querySelector(selector);
      return el?.dataset.step === 'free-8' && el.dataset.settled === 'true';
    },
    root,
    WAIT,
  );

  // the run starts at the entrance: the camera is outdoors, the leader and the horse come in
  const seen = {
    outdoors: await ledColours(
      page,
      (st) =>
        st.step === 'movein-8' &&
        st.scene.camera.outdoors &&
        st.scene.leader !== null &&
        st.scene.horses[8]?.halter > 0.99,
      'zhf-harness-next',
    ),
    indoors: null,
  };
  await page.screenshot({ path: testInfo.outputPath('movein-outdoors.png') });
  // then the leader and the horse walk down the aisle with the camera inside
  await stateWhere(
    page,
    (st) => st.scene.run?.s > 5 && !st.scene.camera.outdoors && st.scene.leader !== null,
  );
  seen.indoors = await ledColours(
    page,
    (st) => !st.scene.camera.outdoors && st.scene.run !== null && st.scene.leader !== null,
  );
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

// Why a browser test: only the real picture shows that at the gate the leader stands at the horse
// with the halter and the rope, that the yard shows no hole, that the horse is not drawn back into
// its box (the run stays parked at the end) and that the picture is inside the budget with the
// saddle on. The plan, its length and the parked end: walk-path.test.js, lead-run.test.js and
// sequences.test.js (STA-030).
test('the lead to the gate ends outdoors with the leader, the halter and the rope and no hole in the yard', async ({
  page,
  browserName,
}, testInfo) => {
  const watch = watchPage(page);
  await page.goto('./?testhooks&harness=stable&level=low&stepwise&step=leadgate-6');
  await webglOrSkip(page, test, browserName);
  await page.locator(root).waitFor({ state: 'attached' });
  await stateWhere(page, (st) => st.step === 'leadgate-6' && st.scene.run?.arrived === true);
  const end = await readState(page);
  expect(end.scene.camera.outdoors).toBe(true);
  expect(end.scene.leader).not.toBeNull();
  expect(end.scene.horses[6].halter).toBeGreaterThan(0);
  const picture = await ledColours(page);
  expect(picture.clear, 'pixels of the clear colour in the yard').toBe(0);
  expect(picture.red, 'halter pixels').toBeGreaterThan(0);
  expect(picture.blue, 'rope pixels').toBeGreaterThan(0);
  expectRunInBudget(end, 'low');
  await page.screenshot({ path: testInfo.outputPath('gate.png') });
  expect(watch.errors).toEqual([]);
  expect(watch.forbidden).toEqual([]);
});
