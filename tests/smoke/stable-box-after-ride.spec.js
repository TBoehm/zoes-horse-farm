// STA-020 in the browser: the selections "Box" (fork, straw) and "After the ride" (walk dry, hose
// down, blanket) of the close view (docs/specs/pferdestall/STA-020-box-nach-dem-ritt.md; the codes
// B*, L*, D*, T* are the criteria of the ticket, in its order). Browser tests exist only for what no
// unit test can prove: real layout in px, real touch input, the real WebGL run, save and reload in
// the browser and the interplay of screens; each test says why. The rules, texts and flows are
// unit-tested next to their files. The tests read the screen through `__zhfTest.stable()` and wait
// for `settled`, never for fixed times. Chromium only (WebGL). The tablet (1024 x 768) is the
// target device; 568 x 320 is the phone that must keep working.
import { expect, test } from '@playwright/test';
import { createFinger, getReady, openGame, sfxCounts, storeSection, watchPage } from './helpers.js';

test.skip(({ browserName }) => browserName !== 'chromium', 'WebGL');

const WAIT = { polling: 100, timeout: 150_000 };

/** Builds a save: box 1 (the horse of the tests) and box 3 (a pony without needs). */
function saveOf(horse, { pony = {}, settings = {} } = {}) {
  return {
    version: 2,
    stable: {
      horses: {
        1: { name: 'Blitz', coat: 'bay', marking: 'star', ...horse },
        3: { name: 'Sturm', size: 'pony', ...pony },
      },
      selectedBox: 1,
      caredCount: 0,
      metBoxes: [3],
      nameAnswered: true,
    },
    settings: { lang: 'en', stableHelpSeen: true, ...settings },
  };
}

const NEEDY_HORSE = {
  needs: { hunger: true, thirst: true, sweaty: true, grooming: null },
  boxState: 'dirty',
};
const NEEDY = saveOf(NEEDY_HORSE);
const SWEATY_ONLY = saveOf({ needs: { sweaty: true }, boxState: 'clean' });

const snap = (page) => page.evaluate(() => window.__zhfTest.stable());
const settled = (page) =>
  page.waitForFunction(() => window.__zhfTest.stable()?.settled === true, null, WAIT);
const viewIs = (page, view) =>
  page.waitForFunction((v) => window.__zhfTest.stable()?.view === v, view, WAIT);
const selectionIs = (page, name) =>
  page.waitForFunction((n) => window.__zhfTest.stable()?.selection === n, name, WAIT);
const heldIs = (page, item) =>
  page.waitForFunction((i) => window.__zhfTest.stable()?.held === i, item, WAIT);
const runIs = (page, run, timeout = 150_000) =>
  page.waitForFunction((r) => window.__zhfTest.stable()?.run === r, run, {
    polling: 100,
    timeout,
  });
const press = (page, id) => page.locator(`[data-stable-button="${id}"]`).click();
const sfx = async (page, name) => (await sfxCounts(page))[name] ?? 0;
const stored = async (page, box = 1) => (await storeSection(page, 'stable')).horses[box];
const button = (s, id) => s.buttons.find((b) => b.id === id);
const horseOf = (s, box = 1) => s.horses.find((h) => h.box === box);
const boxOf = (s, box = 1) => s.boxes.find((b) => b.box === box);
const inWindow = (p, size) =>
  p && p.x >= 0 && p.y >= 0 && p.x <= size.width && p.y <= size.height && p.visible !== false;
const overlaps = (a, b) =>
  a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;

async function openStable(page, save) {
  await openGame(page, { save, lang: save.settings.lang });
  await page.locator('[data-screen="menu"]').waitFor();
  await page.locator('[data-entry="stable"]').click();
  await settled(page);
}

async function openClose(page, save) {
  await openStable(page, save);
  await page.keyboard.press('Enter');
  await viewIs(page, 'close');
  await settled(page);
}

async function openSelection(page, name) {
  await press(page, name);
  await selectionIs(page, name);
  await settled(page);
}

async function reloadIntoClose(page) {
  await page.reload();
  await page.locator('[data-screen="menu"]').waitFor();
  await page.locator('[data-entry="stable"]').click();
  await settled(page);
  await page.keyboard.press('Enter');
  await viewIs(page, 'close');
  await settled(page);
}

/** A tap (finger) on the bedding of the box. */
async function tapBedding(page) {
  const { bedding } = (await snap(page)).anchors;
  await page.touchscreen.tap(bedding.x, bedding.y);
  await settled(page);
}

/** The mark (`aria-pressed`) of a box button; waits for it, so a late sync would fail. */
const marked = (page, id, on) =>
  expect(page.locator(`[data-stable-button="${id}"]`)).toHaveAttribute('aria-pressed', String(on));

/** Size (>= 64 for the choices, >= 44 for back), pairwise gap >= 4 px and the look of `back`. */
async function expectButtonLayout(page, choiceIds) {
  const s = await snap(page);
  for (const id of choiceIds) {
    const { rect } = button(s, id);
    expect(rect.width, id).toBeGreaterThanOrEqual(64);
    expect(rect.height, id).toBeGreaterThanOrEqual(64);
  }
  const back = button(s, 'back').rect;
  expect(back.width).toBeGreaterThanOrEqual(44);
  expect(back.height).toBeGreaterThanOrEqual(44);
  await expect(page.locator('[data-stable-button="back"]')).toHaveClass(/stable-btn-back/);
  const rects = ['back', ...choiceIds].map((id) => button(s, id).rect);
  for (const [i, a] of rects.entries()) {
    for (const b of rects.slice(i + 1)) {
      const gapX = Math.max(b.x - (a.x + a.width), a.x - (b.x + b.width));
      const gapY = Math.max(b.y - (a.y + a.height), a.y - (b.y + b.height));
      expect(Math.max(gapX, gapY), 'buttons are apart').toBeGreaterThanOrEqual(4);
    }
  }
}

// --- the box on the tablet ---------------------------------------------------------------------

test.describe('the box and the after-ride selection on the tablet', () => {
  test.use({ viewport: { width: 1024, height: 768 }, hasTouch: true });

  // Why a browser test: the rendered size and gaps of the buttons and the computed border of the
  // pressed one come from the real stylesheet cascade at 1024 x 768. The rules (which buttons, which
  // greyed out, what a tap or Escape does, the texts) are unit-tested next to their files.
  test('T2, L1: the buttons of both selections are big, apart and the chosen one has a frame', async ({
    page,
  }) => {
    test.setTimeout(180_000);
    await openClose(page, NEEDY);
    await openSelection(page, 'box');
    await expectButtonLayout(page, ['fork', 'straw']);
    await press(page, 'fork');
    await heldIs(page, 'fork');
    const fork = page.locator('[data-stable-button="fork"]');
    await expect(fork).toHaveAttribute('aria-pressed', 'true');
    expect(
      await fork.evaluate((el) => parseFloat(getComputedStyle(el).borderTopWidth)),
    ).toBeGreaterThanOrEqual(4);
    await press(page, 'back');
    await selectionIs(page, null);
    await settled(page);
    await openSelection(page, 'afterRide');
    await expectButtonLayout(page, ['dryWalk', 'wash', 'blanket']);
  });

  // Why a browser test: a real finger tap (touch events) is delivered to the canvas and resolved
  // through the real canvas size, and the box state must survive a real page reload. The rules of
  // mucking out and bedding down are unit-tested (care.test.js, box.test.js).
  test('B5, B18: a finger tap with the fork mucks out the box, saved and still there after a reload', async ({
    page,
  }) => {
    test.setTimeout(240_000);
    const watch = watchPage(page);
    await openClose(page, NEEDY);
    await openSelection(page, 'box');
    await press(page, 'fork');
    await heldIs(page, 'fork');
    await tapBedding(page);
    expect(boxOf(await snap(page)).state).toBe('mucked');
    expect((await stored(page)).boxState).toBe('mucked');
    await reloadIntoClose(page);
    expect(boxOf(await snap(page)).state).toBe('mucked');
    expect((await stored(page)).boxState).toBe('mucked');
    expect(watch.errors).toEqual([]);
  });

  // Why a browser test: a real finger drag (touch events with pointer capture at the button) must
  // reach the canvas, and the browser must neither scroll nor zoom the page meanwhile. The drag
  // logic is unit-tested (stroke-gesture.test.js, pointer-surface.test.js, box.test.js).
  test('B10, B12: a finger drag from the fork button mucks out and the page stays still', async ({
    page,
  }) => {
    test.setTimeout(240_000);
    const watch = watchPage(page);
    await openClose(page, NEEDY);
    await openSelection(page, 'box');
    const finger = await createFinger(page);
    const { rect } = button(await snap(page), 'fork');
    const { bedding } = (await snap(page)).anchors;
    await finger.down(rect.x + rect.width / 2, rect.y + rect.height / 2);
    await marked(page, 'fork', true);
    await finger.move(bedding.x - 80, bedding.y);
    for (let i = 0; i < 4; i++) {
      await finger.move(bedding.x + 80, bedding.y + (i % 2) * 8);
      await finger.move(bedding.x - 80, bedding.y - (i % 2) * 8);
    }
    expect(await page.evaluate(() => [window.scrollX, window.scrollY])).toEqual([0, 0]);
    expect(await page.evaluate(() => window.visualViewport.scale)).toBe(1);
    await finger.up();
    await settled(page);
    const s = await snap(page);
    expect(s.held).toBe('fork');
    expect(boxOf(s).state).toBe('mucked');
    expect((await stored(page)).boxState).toBe('mucked');
    expect(watch.errors).toEqual([]);
  });

  // Why a browser test: the real WebGL run of the wash (jet, veil, wet coat) must play to its end in
  // the engine without an error. Its rules (care, counters, sounds, duration, camera) are
  // unit-tested (after-ride.test.js, sequences.test.js, care-runner.test.js).
  test('L4, L20: the wash runs to its end by itself in the engine, the whinny follows after it', async ({
    page,
  }) => {
    test.setTimeout(300_000);
    const watch = watchPage(page);
    await openClose(page, SWEATY_ONLY);
    await openSelection(page, 'afterRide');
    const whinny = await sfx(page, 'whinny');
    await press(page, 'wash');
    await runIs(page, 'wash');
    await runIs(page, null);
    await expect.poll(() => sfx(page, 'whinny'), WAIT).toBe(whinny + 1);
    await settled(page);
    expect(await snap(page)).toMatchObject({ view: 'close', selection: null, run: null });
    expect(watch.errors).toEqual([]);
  });

  // Why a browser test: the page is unloaded in the middle of a running WebGL sequence, then the
  // stored save is read again. The save of the need is unit-tested (after-ride.test.js,
  // stable-service.test.js); the duration of the dry walk by box is unit-tested too (walk-path.test.js),
  // here it is read once from the real run.
  test('L15: a reload during a run opens the close view again, the need stays cared for', async ({
    page,
  }) => {
    test.setTimeout(300_000);
    await openClose(page, SWEATY_ONLY);
    await openSelection(page, 'afterRide');
    await press(page, 'dryWalk');
    await runIs(page, 'dryWalk');
    // the run is the walk on the lead path (STA-029): 15 to 30 s of the game clock
    await page.waitForFunction(() => window.__zhfTest.stable()?.runTime !== null, null, WAIT);
    const { of: seconds } = (await snap(page)).runTime;
    expect(seconds).toBeGreaterThanOrEqual(15);
    expect(seconds).toBeLessThanOrEqual(30);
    await reloadIntoClose(page);
    const s = await snap(page);
    expect(s.run).toBeNull();
    expect((await stored(page)).needs.sweaty).toBe(false);
    expect(horseOf(s).open).toEqual([]);
  });

  // Why a browser test: a real WebGL context loss and restore (a GPU event of the browser). The
  // order loss, back, runEnd after the restore is unit-tested (after-ride.test.js, stable-scene.test.js).
  test('L16, L21: losing the picture during a run ends it, the whinny comes after the restore', async ({
    page,
  }) => {
    test.setTimeout(300_000);
    const watch = watchPage(page);
    await openClose(page, SWEATY_ONLY);
    await openSelection(page, 'afterRide');
    const whinny = await sfx(page, 'whinny');
    await press(page, 'wash');
    await runIs(page, 'wash');
    expect(await page.evaluate(() => window.__zhfTest.loseContext())).toBe(true);
    await page.waitForFunction(() => window.__zhfTest.stable()?.lost === true, null, WAIT);
    await page.waitForFunction(() => window.__zhfTest.stable()?.selection === null, null, WAIT);
    expect(await snap(page)).toMatchObject({ run: null, selection: null });
    expect(await sfx(page, 'whinny')).toBe(whinny);
    expect(await page.evaluate(() => window.__zhfTest.restoreContext())).toBe(true);
    await page.waitForFunction(() => window.__zhfTest.stable()?.lost === false, null, WAIT);
    await settled(page);
    expect(await snap(page)).toMatchObject({ view: 'close', box: 1 });
    await expect.poll(() => sfx(page, 'whinny'), WAIT).toBe(whinny + 1);
    expect(watch.errors.filter((e) => !/context/i.test(e))).toEqual([]);
  });

  // Why a browser test: the interplay of several screens end to end (stable, ride choice, riding
  // screen, back to the stable). The rule itself is unit-tested (riding-unit.test.js 'the blanket
  // (R22)').
  test('D3: the blanket comes off when the riding starts and stays off in the stable', async ({
    page,
  }) => {
    test.setTimeout(240_000);
    await openClose(page, saveOf({ blanket: true }));
    expect(horseOf(await snap(page)).blanketVisible).toBe(true);
    await press(page, 'ride');
    await viewIs(page, 'rideChoice');
    await settled(page);
    await press(page, 'rideFree');
    await getReady(page);
    await page.waitForFunction(() => window.__zhfTest.screen() === 'ride', null, WAIT);
    expect((await stored(page)).blanket).toBe(false);
    await page.evaluate(() => window.__zhfTest.go('stable', { entry: 'toStable' }));
    await settled(page);
    expect(horseOf(await snap(page)).blanketVisible).toBe(false);
  });
});

// --- the phone ---------------------------------------------------------------------------------

test.describe('the phone window', () => {
  test.use({ viewport: { width: 568, height: 320 }, hasTouch: true });

  // Why a browser test: the rendered rects of the buttons, name and need symbols at 568 x 320 must
  // lie inside the window, not overlap and not cover the projected bedding (real layout and
  // projection). The computed layout is unit-tested (stable-layout.test.js).
  test('T3: both selections fit into the window and keep the bedding free', async ({ page }) => {
    test.setTimeout(240_000);
    await openClose(page, NEEDY);
    const size = page.viewportSize();
    // the same checks for the horse with needs (box 1) and the one without (box 3)
    const expectFits = async (label) => {
      const s = await snap(page);
      const rects = s.buttons.map((b) => b.rect);
      for (const rect of rects) {
        expect(rect.x, label).toBeGreaterThanOrEqual(-0.5);
        expect(rect.y, label).toBeGreaterThanOrEqual(-0.5);
        expect(rect.x + rect.width, label).toBeLessThanOrEqual(size.width + 0.5);
        expect(rect.y + rect.height, label).toBeLessThanOrEqual(size.height + 0.5);
      }
      for (const [i, a] of rects.entries()) {
        for (const b of rects.slice(i + 1)) {
          expect(overlaps(a, b), `${label}: buttons overlap`).toBe(false);
        }
      }
      expect(await page.evaluate(() => [window.scrollX, window.scrollY])).toEqual([0, 0]);
      const bedding = s.anchors.bedding;
      for (const selector of ['.stable-name', '.stable-needs']) {
        const el = await page.locator(selector).boundingBox();
        if (el) {
          expect(
            inWindow(bedding, size) && overlaps({ ...bedding, width: 1, height: 1 }, el),
            `${label}: ${selector} covers the bedding`,
          ).toBe(false);
        }
      }
      for (const rect of rects) {
        expect(
          overlaps({ x: bedding.x, y: bedding.y, width: 1, height: 1 }, rect),
          `${label}: a button covers the bedding`,
        ).toBe(false);
      }
    };
    const checkSelections = async (box) => {
      for (const name of ['box', 'afterRide']) {
        await openSelection(page, name);
        await expectFits(`box ${box} ${name}`);
        await press(page, 'back');
        await selectionIs(page, null);
        await settled(page);
      }
    };
    await checkSelections(1);
    await press(page, 'next');
    await page.waitForFunction(() => window.__zhfTest.stable()?.box === 3, null, WAIT);
    await settled(page);
    await checkSelections(3);
  });
});
