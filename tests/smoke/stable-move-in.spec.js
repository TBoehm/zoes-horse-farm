// Only what no unit test can prove stays here (the real WebGL picture, laid-out px, real input
// devices, reload, the screens end to end); each test says why. The rules and texts are unit-tested
// (stable-flow.test.js, stable-service.test.js, stable-save.test.js, move-in.test.js, menu.test.js,
// announce-toast.test.js, courses/screens.test.js and more).
// STA-022a and STA-022b in the browser (docs/specs/pferdestall/STA-022a-einzug-ohne-animation.md,
// STA-022b-neue-pferde-ankuendigung.md). The move-ins that are pending when the stable opens happen
// before the target of the entry, one after the other in ascending box order, each as a sequence
// (walk, text, satisfied reaction) and followed by "Look/Name" with "Next". New horses are
// announced like badges (a line in the results, a toast while riding or in the stable) and the
// menu entry "Stable" carries a mark while a move-in is pending. Tests read the screen through
// `__zhfTest.stable()` and wait for `view` and `settled`, never for fixed times. Chromium only
// (WebGL). A move-in takes about 11 s plus the reaction, so the timeouts are generous.
import { expect, test } from '@playwright/test';
import {
  getReady,
  jumpOverCross,
  openGame,
  rideCourseOne,
  rideState,
  startFreeRide,
  storeSection,
  waitForRide,
  watchPage,
} from './helpers.js';

test.use({ viewport: { width: 640, height: 400 } });
test.skip(({ browserName }) => browserName !== 'chromium', 'WebGL');

const WAIT = { polling: 100, timeout: 120_000 };
const AT = '2026-10-01T10:00:00.000Z';
const DONE_COURSE = { faults: 0, timeCs: 3000, stars: 3 };

// --- saves -------------------------------------------------------------------------------------

/** A version 2 save with the start horse only; `metBoxes` and `progress` decide what is pending. */
const makeSave = ({ lang = 'en', stable = {}, progress = null, settings = {} } = {}) => ({
  version: 2,
  stable: {
    horses: { 1: { name: 'Blitz' } },
    selectedBox: 1,
    caredCount: 0,
    metBoxes: [],
    nameAnswered: true,
    ...stable,
  },
  ...(progress ? { progress } : {}),
  settings: { lang, stableHelpSeen: true, ...settings },
});

/** Course 1 finished and three badges: the app start notes the boxes 2 and 5. */
const atLeastSave = (lang = 'en') =>
  makeSave({
    lang,
    progress: {
      unlocked: 2,
      courses: { 1: DONE_COURSE },
      jumps: 10,
      badges: { clean: AT, busy: AT, allOpen: AT },
    },
  });

// --- helpers -----------------------------------------------------------------------------------

const snap = (page) => page.evaluate(() => window.__zhfTest.stable());
const settled = (page) =>
  page.waitForFunction(() => window.__zhfTest.stable()?.settled === true, null, WAIT);
const viewIs = (page, view) =>
  page.waitForFunction((v) => window.__zhfTest.stable()?.view === v, view, WAIT);
const viewAndBox = (page, view, box) =>
  page.waitForFunction(
    ([v, b]) => {
      const s = window.__zhfTest.stable();
      return s?.view === v && s.box === b && s.settled === true;
    },
    [view, box],
    WAIT,
  );
const press = (page, id) => page.locator(`[data-stable-button="${id}"]`).click();
const choice = (page, name, value) => page.locator(`[data-name="${name}"][data-value="${value}"]`);
const field = (page) => page.locator('[data-field="horseName"]');
const stored = (page) => storeSection(page, 'stable');
const horseOf = (s, box) => s.horses.find((h) => h.box === box);
const boxOf = (s, box) => s.boxes.find((b) => b.box === box);

async function openMenu(page, save) {
  await openGame(page, { save, lang: save.settings.lang });
  await page.locator('[data-screen="menu"]').waitFor();
}

/** Opens the stable from the main menu entry. */
async function openStable(page, save) {
  await openMenu(page, save);
  await page.locator('[data-entry="stable"]').click();
}

/** Reloads the page (the save stays in the local storage) and opens the stable again. */
async function reloadIntoStable(page) {
  await page.reload();
  await page.locator('[data-screen="menu"]').waitFor();
  await page.locator('[data-entry="stable"]').click();
}

/** The editor of the move-in is open for `box` (its defaults are unit-tested in the editor tests). */
const expectMoveInEditor = (page, box) => viewAndBox(page, 'editor', box);

const signKinds = (page) =>
  page.evaluate(() =>
    Object.fromEntries(
      [...document.querySelectorAll('[data-box-sign]')].map((el) => [
        el.dataset.boxSign,
        { kind: el.dataset.kind, text: el.textContent.trim() },
      ]),
    ),
  );

/** Records the id of every `[data-toast]` element that appears in the page (as `window.__toasts`). */
const observeToasts = (page) =>
  page.addInitScript(() => {
    window.__toasts = [];
    new MutationObserver((records) => {
      for (const record of records) {
        for (const node of record.addedNodes) {
          if (node.nodeType !== 1) continue;
          for (const el of [node, ...node.querySelectorAll('[data-toast]')]) {
            if (el.dataset?.toast) window.__toasts.push(el.dataset.toast);
          }
        }
      }
    }).observe(document, { childList: true, subtree: true });
  });

const recordedToasts = (page) => page.evaluate(() => window.__toasts);

/** Deletes the progress in the settings; only the start horse stays. */
async function deleteProgress(page) {
  await page.locator('[data-entry="settings"]').click();
  await page.locator('[data-action="reset"]').click();
  await page.locator('[data-action="reset-confirm"]').click();
  expect(Object.keys((await stored(page)).horses)).toEqual(['1']);
  await page.locator('[data-action="back"]').click();
  await page.locator('[data-screen="menu"]').waitFor();
}

/** Rides course 1 from the main menu to the results screen. */
async function rideCourseToResults(page) {
  await page.locator('[data-entry="courses"]').click();
  await page.locator('[data-course="1"]').click();
  await page.locator('[data-action="go"]').click();
  await waitForRide(page, 'course');
  await rideCourseOne(page);
  await expect(page.locator('.panel-results')).toBeVisible();
}

/** Results screen to the main menu without a reload. */
async function resultsToMenu(page) {
  await page.locator('[data-action="toSelect"]').click();
  await page.locator('[data-action="back"]').click();
  await page.locator('[data-screen="menu"]').waitFor();
}

// --- tests -------------------------------------------------------------------------------------

test.describe('move-in order, save and defaults (STA-022a, with the sequence of STA-022b)', () => {
  // Why a browser test: the real start-up wiring (main.js notes boxes 2 and 5 at the app start),
  // the stable plays the move-ins through the menu, the real Escape key, and a real reload. The
  // rules (order, defaults, saved, not again) are unit-tested in stable-flow.test.js,
  // stable-service.test.js, stable-save.test.js, roster.test.js and appearance-editor.test.js.
  test('at least: two pending move-ins happen in box order before the aisle; once; stays saved', async ({
    page,
  }) => {
    test.setTimeout(420_000);
    const watch = watchPage(page);
    await openStable(page, atLeastSave());

    // A: the first editor is box 2, the horse already stands, the save game already has it
    await expectMoveInEditor(page, 2);
    const first = await snap(page);
    expect(first.horses.map((h) => h.box)).toEqual([1, 2]);
    const early = await stored(page);
    expect(early.horses[2]).toBeTruthy();
    expect(early.horses[5]).toBeUndefined();
    expect(early.metBoxes).toEqual([2, 5]);
    await press(page, 'editorContinue');
    await expectMoveInEditor(page, 5);
    expect((await snap(page)).horses.map((h) => h.box)).toEqual([1, 2, 5]);
    await page.keyboard.press('Escape');
    await viewIs(page, 'aisle');
    await settled(page);
    const aisle = await snap(page);
    expect(aisle.box).toBe(1);
    expect((await stored(page)).selectedBox).toBe(1);

    // the move-ins do not come again; the same after a reload
    await press(page, 'back');
    await page.locator('[data-screen="menu"]').waitFor();
    await page.locator('[data-entry="stable"]').click();
    await viewIs(page, 'aisle');
    await settled(page);
    expect((await snap(page)).view).toBe('aisle');
    const before = await stored(page);
    await reloadIntoStable(page);
    await viewIs(page, 'aisle');
    await settled(page);
    expect(await stored(page)).toEqual(before);
    expect(Object.keys(before.horses)).toEqual(['1', '2', '5']);
    expect(watch.errors).toEqual([]);
  });

  // Why a browser test: a real reload in the open move-in editor after a real click on a coat.
  test('reload after the start of a move-in: the horse stays with the chosen look, the next waits', async ({
    page,
  }) => {
    test.setTimeout(420_000);
    const save = atLeastSave();
    await openStable(page, save);
    await expectMoveInEditor(page, 2);
    // the beginning is saved: the horse of box 2 is there while the editor is open
    expect((await stored(page)).horses[2]).toBeTruthy();
    expect((await stored(page)).metBoxes).toEqual([2, 5]);
    await choice(page, 'coat', 'grey').click();
    await expect.poll(async () => (await stored(page)).horses[2]?.coat).toBe('grey');
    await reloadIntoStable(page);
    // box 2 does not come again; the move-in that had not begun (box 5) is still there
    await viewIs(page, 'editor');
    await settled(page);
    expect((await snap(page)).box).toBe(5);
    expect((await stored(page)).horses[2]).toMatchObject({ coat: 'grey' });
  });

  // Why a browser test: several screens end to end without a reload (settings -> menu -> stable
  // -> course ride -> results -> menu -> stable) over the shared store; each rule is
  // unit-tested (roster.test.js, stable-service.test.js, stable-save.test.js, menu.test.js).
  test('delete progress, then earn box 2 again with course 1: it moves in with the box defaults', async ({
    page,
  }) => {
    test.setTimeout(600_000);
    const watch = watchPage(page);
    const save = makeSave({
      stable: {
        horses: { 1: { name: 'Blitz' }, 2: { name: 'Wolke', coat: 'grey' } },
        metBoxes: [2],
      },
      progress: { unlocked: 2, courses: { 1: DONE_COURSE }, jumps: 10 },
      settings: { aidCourse: true },
    });
    await openMenu(page, save);
    // delete progress: only the start horse stays, the boxes 2 to 8 show their condition again
    await deleteProgress(page);
    // S7: no mark at the menu entry after deleting
    await expect(page.locator('[data-entry="stable"] .menu-mark')).toHaveCount(0);
    await page.locator('[data-entry="stable"]').click();
    await viewIs(page, 'aisle');
    await settled(page);
    const signs = await signKinds(page);
    for (let box = 2; box <= 8; box++) expect(signs[box].kind, `sign ${box}`).toBe('free');
    await press(page, 'back');
    await page.locator('[data-screen="menu"]').waitFor();

    // earn box 2 again with course 1; the stable was opened before, no reload
    await rideCourseToResults(page);
    const afterRide = await stored(page);
    expect(afterRide.metBoxes).toContain(2);
    expect(Object.keys(afterRide.horses)).toEqual(['1']);
    // S7: announced again, once
    await expect(page.locator('[data-result="newHorses"] .new-horse')).toHaveCount(1);
    await resultsToMenu(page);
    await expect(page.locator('[data-entry="stable"] [data-mark="newHorse"]')).toHaveCount(1);
    await page.locator('[data-entry="stable"]').click();
    // the next opening: box 2 moves in with the defaults of the box, not as "Wolke"
    await expectMoveInEditor(page, 2);
    await expect(field(page)).not.toHaveValue('Wolke');
    expect((await stored(page)).horses[2]).toMatchObject({ coat: 'palomino' });
    expect(watch.errors).toEqual([]);
  });
});

// --- STA-022b: announcement, mark, sequence ---------------------------------------------------

const RESULT = {
  courseId: 1,
  result: {
    courseId: 1,
    timeCs: 4827,
    faults: { knockdowns: 2, refusals: 1, timeFaults: 3, total: 15 },
    stars: 1,
  },
  isNewBest: true,
  unlockedCourse: 2,
  awarded: ['clean'],
};
const SIX_BADGES = ['clean', 'oxerPro', 'comboPro', 'allOpen', 'starRider', 'busy'];
const apart = (a, b) =>
  a.x + a.width <= b.x || b.x + b.width <= a.x || a.y + a.height <= b.y || b.y + b.height <= a.y;
const mark = (page) => page.locator('[data-entry="stable"] [data-mark="newHorse"]');
const newHorseToast = (page) => page.locator('.badge-toast[data-toast="newHorse"]');
const rideTimeCs = async (page) => (await rideState(page)).hud.timeCs;
const toastsOf = async (page, id) => (await recordedToasts(page)).filter((x) => x === id);

/** Two badges and no jump yet: the first jump is the third badge and notes box 5 in the ride. */
const nearBadgeSave = (lang, settings = {}) =>
  makeSave({
    lang,
    progress: { unlocked: 1, courses: {}, jumps: 0, badges: { clean: AT, busy: AT } },
    settings,
  });

/** Every frame of the stable state, for the checks of a sequence (as `window.__frames`). */
const recordFrames = (page) =>
  page.addInitScript(() => {
    window.__frames = [];
    const tick = () => {
      try {
        const s = window.__zhfTest?.stable();
        if (s) {
          const mouth = s.anchors?.mouth ?? null;
          window.__frames.push({
            view: s.view,
            box: s.box,
            settled: s.settled,
            buttons: s.buttons.length,
            text: (document.querySelector('[data-slot="text"]')?.textContent ?? '').trim(),
            bubbles: document.querySelectorAll('.stable-bubble:not([hidden])').length,
            mouth: mouth ? { x: mouth.x, y: mouth.y, visible: mouth.visible !== false } : null,
          });
        }
      } catch {
        // not ready yet
      }
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  });
const framesOf = (page) => page.evaluate(() => window.__frames);

test.describe('new horses: announcement and mark (STA-022b)', () => {
  // Why a browser test: a real course ride: the toast comes after the badge toast, its laid-out
  // box is apart from the ride HUD, the ride time keeps running, then results and menu end to end.
  // The texts are unit-tested (announce-toast.test.js, courses/screens.test.js).
  test('S1 a course ride: the toast comes after the badge, the ride goes on, the result has one line and the menu a mark', async ({
    page,
  }) => {
    test.setTimeout(420_000);
    const watch = watchPage(page);
    await observeToasts(page);
    await openMenu(page, nearBadgeSave('en', { aidCourse: true }));
    await page.locator('[data-entry="courses"]').click();
    await page.locator('[data-course="1"]').click();
    await page.locator('[data-action="go"]').click();
    await waitForRide(page, 'course');
    const ride = rideCourseOne(page);
    ride.catch(() => {});
    const toast = newHorseToast(page);
    await toast.waitFor({ timeout: 240_000 });
    const box = await toast.boundingBox();
    const hudBoxes = await page
      .locator('.ride-hud, .ride-hud *')
      .evaluateAll((els) =>
        els
          .map((el) => el.getBoundingClientRect().toJSON())
          .filter((r) => r.width > 0 && r.height > 0),
      );
    for (const r of hudBoxes) expect(apart(box, r), 'toast and HUD are apart').toBe(true);
    const before = await rideTimeCs(page);
    await expect(toast).toHaveCount(0, { timeout: 6000 });
    expect(await rideTimeCs(page)).toBeGreaterThan(before);
    await ride;
    await expect(page.locator('.panel-results')).toBeVisible();
    // the order: the badge first, then the new horse; no second toast at the end of the ride
    const toasts = await recordedToasts(page);
    expect(toasts.indexOf('firstJump')).toBeGreaterThanOrEqual(0);
    expect(toasts.indexOf('newHorse')).toBeGreaterThan(toasts.indexOf('firstJump'));
    expect(toasts.filter((id) => id === 'newHorse')).toHaveLength(1);
    // box 5 was announced in the ride, box 2 comes with the end: one line
    const lines = page.locator('[data-result="newHorses"] .new-horse');
    await expect(lines).toHaveCount(1);
    await resultsToMenu(page);
    await expect(mark(page)).toHaveCount(1);
    expect(watch.errors).toEqual([]);
  });

  // Why a browser test: the real 'w' key moves the horse while the toast shows, and a real reload
  // keeps the mark. The German texts are unit-tested (announce-toast.test.js, menu.test.js).
  test('S2 free riding in German: the toast, the horse runs on, the mark survives a reload', async ({
    page,
  }) => {
    test.setTimeout(300_000);
    const watch = watchPage(page);
    await observeToasts(page);
    await openMenu(page, nearBadgeSave('de'));
    await startFreeRide(page);
    await jumpOverCross(page);
    const toast = newHorseToast(page);
    await toast.waitFor();
    const toasts = await recordedToasts(page);
    expect(toasts.indexOf('newHorse')).toBeGreaterThan(toasts.indexOf('firstJump'));
    // the ride is not interrupted: the horse still moves
    const start = (await rideState(page)).horse;
    await page.keyboard.down('w');
    await page.waitForFunction(
      (p) => {
        const h = window.__zhfTest.ride().horse;
        return Math.hypot(h.x - p.x, h.z - p.z) > 0.5;
      },
      start,
      { polling: 100 },
    );
    await page.keyboard.up('w');
    await page.reload();
    await page.locator('[data-screen="menu"]').waitFor();
    await expect(mark(page)).toHaveCount(1);
    expect(watch.errors).toEqual([]);
  });

  for (const size of [
    { width: 640, height: 400 },
    { width: 1280, height: 800 },
  ]) {
    // Why a browser test: the laid-out buttons of the results screen at two real viewports. The
    // line texts are unit-tested in courses/screens.test.js.
    test(`S3 the results screen keeps its buttons inside the window (${size.width} x ${size.height})`, async ({
      page,
    }) => {
      await page.setViewportSize(size);
      await openMenu(page, makeSave({ progress: { unlocked: 2 } }));
      await page.evaluate((params) => window.__zhfTest.go('results', params), {
        ...RESULT,
        awarded: ['clean', 'oxerPro', 'comboPro'],
        newHorses: [2, 5],
      });
      const lines = page.locator('[data-result="newHorses"] .new-horse');
      await expect(lines).toHaveCount(2);
      const buttons = await page
        .locator('.panel-actions .btn')
        .evaluateAll((els) => els.map((el) => el.getBoundingClientRect().toJSON()));
      for (const b of buttons) expect(b.bottom).toBeLessThanOrEqual(size.height);
    });
  }

  // Why a browser test: the laid-out results on the phone viewport (scroll, bounds, elementFromPoint).
  test(
    'S3 a phone (568 x 320): the results do not scroll and the buttons stay free, also with six badges and three horses',
    { tag: '@variant' },
    async ({ page }) => {
      await page.setViewportSize({ width: 568, height: 320 });
      await openMenu(page, makeSave({ progress: { unlocked: 2 } }));
      for (const [awarded, newHorses] of [
        [
          ['clean', 'oxerPro', 'comboPro'],
          [2, 5],
        ],
        [SIX_BADGES, [2, 5, 7]],
      ]) {
        await page.evaluate((params) => window.__zhfTest.go('results', params), {
          ...RESULT,
          awarded,
          newHorses,
        });
        await expect(page.locator('[data-result="newHorses"] .new-horse')).toHaveCount(
          newHorses.length,
        );
        const fit = await page.evaluate(() => {
          const body = document.querySelector('.results-body');
          return {
            body: body.scrollHeight - body.clientHeight,
            page: document.scrollingElement.scrollHeight - document.scrollingElement.clientHeight,
          };
        });
        expect(fit.body).toBeLessThanOrEqual(1);
        expect(fit.page).toBeLessThanOrEqual(1);
        for (const el of await page.locator('.panel-actions .btn').all()) {
          const r = await el.boundingBox();
          expect(r.y + r.height).toBeLessThanOrEqual(320);
          const free = await el.evaluate((node) => {
            const b = node.getBoundingClientRect();
            const hit = document.elementFromPoint(b.x + b.width / 2, b.y + b.height / 2);
            return hit === node || node.contains(hit);
          });
          expect(free, 'the button is not covered').toBe(true);
        }
      }
    },
  );

  // Why a browser test: the laid-out results at 1024 x 768 (overflow of the body).
  test('S3 a tablet (1024 x 768): the results do not scroll with six badges and three horses', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1024, height: 768 });
    await openMenu(page, makeSave({ progress: { unlocked: 2 } }));
    await page.evaluate((params) => window.__zhfTest.go('results', params), {
      ...RESULT,
      awarded: SIX_BADGES,
      newHorses: [2, 5, 7],
    });
    // three or more new horses are one line with the count on a tablet (new-horses-layout.js)
    const line = page.locator('[data-result="newHorses"] .new-horse');
    await expect(line).toHaveCount(1);
    await expect(line).toContainText('3');
    const overflow = await page.evaluate(() => {
      const body = document.querySelector('.results-body');
      return body.scrollHeight - body.clientHeight;
    });
    expect(overflow).toBeLessThanOrEqual(1);
  });
});

test.describe('new horses in the stable and the sequence (STA-022b)', () => {
  /** Box 1 with only thirst, a pony in box 3, four horses cared: the next water is the fifth. */
  const stableSave = (needs, lang = 'de') =>
    makeSave({
      lang,
      stable: {
        horses: { 1: { name: 'Blitz', needs }, 3: { name: 'Sturm', size: 'pony' } },
        metBoxes: [3],
        caredCount: 4,
      },
    });

  async function openClose(page) {
    await page.keyboard.press('Enter');
    await viewAndBox(page, 'close', 1);
  }

  // Why a browser test: a real water care at the trough (real mouse on the projected anchor),
  // the laid-out toast apart from every stable button, and the composed stable screen that
  // re-reads the pending move-in when the close view is left. The navigation rules (no move-in
  // on the way) are unit-tested in stable-flow.test.js.
  test('S8 the care in the stable announces the horse; the move-in starts only when the close view is left', async ({
    page,
  }) => {
    test.setTimeout(420_000);
    const watch = watchPage(page);
    await observeToasts(page);
    await recordFrames(page);
    await openStable(page, stableSave({ thirst: true }));
    await viewIs(page, 'aisle');
    await settled(page);
    await openClose(page);
    await press(page, 'feed');
    await page.waitForFunction(() => window.__zhfTest.stable()?.selection === 'feed', null, WAIT);
    await settled(page);
    await press(page, 'water');
    const trough = (await snap(page)).anchors.trough;
    await page.mouse.move(trough.x, trough.y);
    await page.mouse.down();
    await page.mouse.up();
    const toast = newHorseToast(page);
    await toast.waitFor();
    const box = await toast.boundingBox();
    const s = await snap(page);
    for (const b of s.buttons) expect(apart(box, b.rect), `toast and ${b.id}`).toBe(true);
    // the care goes on while the toast shows: the hay button works
    await press(page, 'hay');
    await page.waitForFunction(() => window.__zhfTest.stable()?.held === 'hay', null, WAIT);
    // leaving the close view (selection, then the view): now the horse of box 7 moves in
    await press(page, 'back');
    await page.waitForFunction(() => window.__zhfTest.stable()?.selection === null, null, WAIT);
    await press(page, 'back');
    await viewAndBox(page, 'editor', 7);
    await press(page, 'editorContinue');
    await viewAndBox(page, 'aisle', 7);
    expect((await framesOf(page)).some((f) => f.view === 'moveIn' && f.box === 7)).toBe(true);
    expect(await toastsOf(page, 'newHorse')).toHaveLength(1);
    expect(watch.errors).toEqual([]);
  });

  // Why a browser test: the laid-out boxes of the toast and of the welcome text when the move-in
  // starts during the life of the toast (the placement math is unit-tested in move-in.test.js).
  test('S8b a toast that is still shown at the start of the move-in stays clear of the welcome text', async ({
    page,
  }) => {
    test.setTimeout(420_000);
    const watch = watchPage(page);
    await openStable(page, stableSave({ thirst: true }));
    await viewIs(page, 'aisle');
    await settled(page);
    await openClose(page);
    await press(page, 'feed');
    await page.waitForFunction(() => window.__zhfTest.stable()?.selection === 'feed', null, WAIT);
    await settled(page);
    await press(page, 'water');
    const trough = (await snap(page)).anchors.trough;
    await page.mouse.move(trough.x, trough.y);
    await page.mouse.down();
    await page.mouse.up();
    const toast = newHorseToast(page);
    await toast.waitFor();
    // Every frame of the move-in records the rects of the toast and of the welcome text, so that the
    // check below does not depend on the moment it is made. The toast glides to its new place (CSS
    // transition of `bottom`): only frames in which its animations ended count (its resting place).
    await page.evaluate(() => {
      const record = { frames: [], shown: 0, stop: false };
      window.__s8bFrames = record;
      const box = (r) => ({ x: r.x, y: r.y, width: r.width, height: r.height });
      const loop = () => {
        const el = document.querySelector('.badge-toast[data-toast="newHorse"]:not(.is-leaving)');
        const textEl = document.querySelector('.stable-move-in-text');
        if (el && textEl && !el.hidden) {
          record.shown += 1;
          if (el.getAnimations().length === 0) {
            record.frames.push({
              toast: box(el.getBoundingClientRect()),
              text: box(textEl.getBoundingClientRect()),
            });
          }
        }
        if (!record.stop) requestAnimationFrame(loop);
      };
      requestAnimationFrame(loop);
    });
    // Back twice within the life of the toast: the move-in starts while it is still shown
    await press(page, 'back');
    await page.waitForFunction(() => window.__zhfTest.stable()?.selection === null, null, WAIT);
    await press(page, 'back');
    await viewIs(page, 'moveIn');
    await page.locator('.stable-move-in-text').waitFor();
    // wait for a frame of the resting toast next to the welcome text (or the end of the toast)
    await page.waitForFunction(
      () =>
        window.__s8bFrames.frames.length > 0 || !document.querySelector('[data-toast="newHorse"]'),
      null,
      WAIT,
    );
    const record = await page.evaluate(() => {
      window.__s8bFrames.stop = true;
      return window.__s8bFrames;
    });
    // the toast was shown together with the welcome text (without this the check would test nothing)
    expect(record.shown, 'frames with the toast and the welcome text').toBeGreaterThan(0);
    expect(record.frames.length, 'frames with the resting toast').toBeGreaterThan(0);
    for (const frame of record.frames) {
      expect(apart(frame.toast, frame.text), 'toast and welcome text').toBe(true);
    }
    expect(watch.errors).toEqual([]);
  });

  // Why a browser test: a real dry walk run in the 3D stable, then stable -> ride -> menu -> stable
  // end to end (the mark survives). The flow rules are unit-tested in stable-flow.test.js.
  test('S9 the dry walk announces the horse at its start; Back cancels without a move-in; the mark survives "Ride" and the menu', async ({
    page,
  }) => {
    test.setTimeout(420_000);
    const watch = watchPage(page);
    await observeToasts(page);
    await openStable(page, stableSave({ sweaty: true }, 'en'));
    await viewIs(page, 'aisle');
    await settled(page);
    await openClose(page);
    await press(page, 'afterRide');
    await page.waitForFunction(
      () => window.__zhfTest.stable()?.selection === 'afterRide',
      null,
      WAIT,
    );
    await settled(page);
    await press(page, 'dryWalk');
    await page.waitForFunction(() => window.__zhfTest.stable()?.run === 'dryWalk', null, WAIT);
    await newHorseToast(page).waitFor();
    expect((await snap(page)).run).toBe('dryWalk');
    // Back cancels the run; the move-in waits for leaving the close view
    await press(page, 'back');
    await page.waitForFunction(() => window.__zhfTest.stable()?.run === null, null, WAIT);
    // leaving by "Ride" and "Free": the move-in does not happen, the mark shows it
    await settled(page);
    await press(page, 'ride');
    await viewIs(page, 'rideChoice');
    await press(page, 'rideFree');
    await getReady(page);
    await waitForRide(page, 'free');
    await page.evaluate(() => window.__zhfTest.go('menu'));
    await page.locator('[data-screen="menu"]').waitFor();
    await expect(mark(page)).toHaveCount(1);
    await page.locator('[data-entry="stable"]').click();
    await viewAndBox(page, 'editor', 7);
    expect(watch.errors).toEqual([]);
  });

  // Why a browser test: the real 3D walk (the projected mouth anchor over the frames of the
  // sequence), real keys and a real mouse click that must not change the view, and the speech
  // bubble before the editor. Buttons, text, snort and whinny are unit-tested (stable-layout.test.js,
  // move-in.test.js, reactions.test.js, stable-flow.test.js).
  test('S10 the move-in is a sequence: the walk is seen, no key or tap acts, a bubble, then the editor', async ({
    page,
  }) => {
    test.setTimeout(420_000);
    const watch = watchPage(page);
    await recordFrames(page);
    await openMenu(page, atLeastSave());
    await page.locator('[data-entry="stable"]').click();
    await viewIs(page, 'moveIn');
    // no input changes the view while the sequence runs
    await page.keyboard.press('Escape');
    await page.keyboard.press('ArrowLeft');
    await page.keyboard.press('ArrowRight');
    await page.keyboard.press('Enter');
    await page.mouse.click(320, 200);
    expect((await snap(page)).view).toBe('moveIn');
    await expectMoveInEditor(page, 2);
    const frames = await framesOf(page);
    const inMoveIn = frames.filter((f) => f.view === 'moveIn' && f.box === 2);
    expect(inMoveIn.length).toBeGreaterThan(0);
    const seen = inMoveIn.filter((f) => f.mouth?.visible);
    expect(seen.length / inMoveIn.length).toBeGreaterThanOrEqual(0.7);
    const xs = seen.map((f) => f.mouth.x);
    expect(Math.max(...xs) - Math.min(...xs)).toBeGreaterThan(0.25 * 640);
    const firstEditor = frames.findIndex((f) => f.view === 'editor');
    expect(frames.slice(0, firstEditor).some((f) => f.view === 'moveIn' && f.bubbles > 0)).toBe(
      true,
    );
    expect(watch.errors).toEqual([]);
  });

  // Why a browser test: a real reload while the move-in view runs.
  test('S11 a reload during the sequence: the horse stays, the next move-in comes', async ({
    page,
  }) => {
    test.setTimeout(420_000);
    await openMenu(page, atLeastSave());
    await page.locator('[data-entry="stable"]').click();
    await viewIs(page, 'moveIn');
    await reloadIntoStable(page);
    await expectMoveInEditor(page, 5);
    expect((await stored(page)).horses[2]).toMatchObject({
      size: 'pony',
      coat: 'palomino',
      marking: 'blaze',
    });
  });

  // Why a browser test: a real WebGL context loss and restore (GPU context) during the sequence.
  test('S12 losing the 3D picture in the sequence ends it at once; after the restore the box is filled', async ({
    page,
  }) => {
    test.setTimeout(420_000);
    const watch = watchPage(page);
    await openMenu(page, atLeastSave());
    await page.locator('[data-entry="stable"]').click();
    await viewIs(page, 'moveIn');
    expect(await page.evaluate(() => window.__zhfTest.loseContext())).toBe(true);
    await viewIs(page, 'editor');
    expect((await snap(page)).box).toBe(2);
    expect(await page.evaluate(() => window.__zhfTest.restoreContext())).toBe(true);
    await page.waitForFunction(() => window.__zhfTest.stable()?.lost === false, null, WAIT);
    await settled(page);
    const s = await snap(page);
    expect(s.view).toBe('editor');
    expect(boxOf(s, 2)).toMatchObject({ hay: true, water: true });
    expect(horseOf(s, 2)).toBeTruthy();
    expect(watch.errors).toEqual([]);
  });
});
