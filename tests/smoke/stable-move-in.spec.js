// STA-022a in the browser: new horses move in without an animation (docs/specs/pferdestall/
// STA-022a-einzug-ohne-animation.md). The move-ins that are pending when the stable opens happen
// before the target of the entry, instantly, one after the other in ascending box order; each is
// followed by "Look/Name" with "Next". Tests read the screen through `__zhfTest.stable()` and wait
// for `view` and `settled`, never for fixed times. Chromium only (WebGL).
// The block "release 2" holds what only holds until STA-022b (no text, no joy, no announcement,
// no sign); STA-022b replaces it.
import { expect, test } from '@playwright/test';
import { BOXES } from '../../src/domain/stable/boxes.js';
import { BADGE_IDS } from '../../src/domain/progress/badges.js';
import profileStrings from '../../src/adapters/ui/i18n/profile.js';
import stableStrings from '../../src/adapters/ui/i18n/stable.js';
import {
  jumpOverCross,
  openGame,
  rideCourseOne,
  sfxCounts,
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
const TEXTS = {
  de: { ...profileStrings.de, ...stableStrings.de },
  en: { ...profileStrings.en, ...stableStrings.en },
};
const defaultNameOf = (lang, box) => TEXTS[lang][BOXES[box - 1].defaults.nameKey];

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
const boxIs = (page, box) =>
  page.waitForFunction((b) => window.__zhfTest.stable()?.box === b, box, WAIT);
const press = (page, id) => page.locator(`[data-stable-button="${id}"]`).click();
const choice = (page, name, value) => page.locator(`[data-name="${name}"][data-value="${value}"]`);
const field = (page) => page.locator('[data-field="horseName"]');
const checkedIn = (page, name) =>
  page
    .locator(`[data-name="${name}"][aria-checked="true"]`)
    .evaluateAll((nodes) => nodes.map((n) => n.dataset.value));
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

async function walkTo(page, box) {
  for (;;) {
    const current = (await snap(page)).box;
    if (current === box) break;
    await page.keyboard.press(current < box ? 'ArrowRight' : 'ArrowLeft');
    await boxIs(page, current < box ? current + 1 : current - 1);
    await settled(page);
  }
}

/** The editor of the move-in is open for `box`: defaults chosen, only "Next" (no "Back"). */
async function expectMoveInEditor(page, box, lang) {
  await viewAndBox(page, 'editor', box);
  const b = BOXES[box - 1];
  await expect(field(page)).toHaveValue(defaultNameOf(lang, box));
  expect(await checkedIn(page, 'size')).toEqual([b.defaults.size]);
  expect(await checkedIn(page, 'coat')).toEqual([b.defaults.coat]);
  expect(await checkedIn(page, 'marking')).toEqual([b.defaults.marking]);
  const ids = (await snap(page)).buttons.map((x) => x.id);
  expect(ids).toContain('editorContinue');
  expect(ids).not.toContain('editorBack');
}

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

test.describe('move-in without an animation (STA-022a)', () => {
  test('at least: two pending move-ins happen in box order before the aisle; once; stays saved', async ({
    page,
  }) => {
    test.setTimeout(420_000);
    const watch = watchPage(page);
    await openStable(page, atLeastSave());

    // A: the first editor is box 2, the horse already stands, the save game already has it
    await expectMoveInEditor(page, 2, 'en');
    const first = await snap(page);
    expect(first.horses.map((h) => h.box)).toEqual([1, 2]);
    const early = await stored(page);
    expect(early.horses[2]).toBeTruthy();
    expect(early.horses[5]).toBeUndefined();
    expect(early.metBoxes).toEqual([2, 5]);
    await press(page, 'editorContinue');
    await expectMoveInEditor(page, 5, 'en');
    expect((await snap(page)).horses.map((h) => h.box)).toEqual([1, 2, 5]);
    await page.keyboard.press('Escape');
    await viewIs(page, 'aisle');
    await settled(page);
    const aisle = await snap(page);
    expect(aisle.box).toBe(1);
    expect((await stored(page)).selectedBox).toBe(1);
    const signs = await signKinds(page);
    expect(signs[2]).toMatchObject({ kind: 'name' });
    expect(signs[2].text).toContain(defaultNameOf('en', 2));
    expect(signs[5]).toMatchObject({ kind: 'name' });
    expect(signs[5].text).toContain(defaultNameOf('en', 5));
    expect(signs[3].kind).toBe('free');
    expect(signs[4].kind).toBe('free');

    // B: box 2 is occupied, its close view opens; no needs, clean box, no blanket, full manger
    await walkTo(page, 2);
    await page.keyboard.press('Enter');
    await viewAndBox(page, 'close', 2);
    const close = await snap(page);
    expect(horseOf(close, 2).open).toEqual([]);
    expect(horseOf(close, 2).blanketVisible).toBe(false);
    expect(await page.locator('.stable-needs [data-need]').count()).toBe(0);
    expect(boxOf(close, 2)).toMatchObject({ state: 'clean', hay: true, water: true });
    expect(boxOf(close, 5)).toMatchObject({ state: 'clean', hay: true, water: true });

    // C: the move-ins do not come again; the same after a reload
    await press(page, 'back');
    await viewIs(page, 'aisle');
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

  test('all eight boxes: seven editors with the defaults of each box, then no free box', async ({
    page,
  }) => {
    test.setTimeout(600_000);
    const watch = watchPage(page);
    const save = makeSave({
      lang: 'de',
      stable: { metBoxes: [2, 3, 4, 5, 6, 7, 8], caredCount: 15 },
      progress: { unlocked: 2, courses: { 1: DONE_COURSE }, jumps: 10 },
    });
    await openStable(page, save);
    for (let box = 2; box <= 8; box++) {
      await expectMoveInEditor(page, box, 'de');
      await press(page, 'editorContinue');
    }
    expect(defaultNameOf('de', 7)).toBe('Karamell');
    await viewIs(page, 'aisle');
    await settled(page);
    const s = await snap(page);
    expect(s.horses.map((h) => h.box)).toEqual([1, 2, 3, 4, 5, 6, 7, 8]);
    // the horses carry the defaults of their box (nothing was changed in the editors)
    for (let box = 2; box <= 8; box++) {
      expect(horseOf(s, box).name, `name ${box}`).toBe(defaultNameOf('de', box));
      expect(horseOf(s, box).size, `size ${box}`).toBe(BOXES[box - 1].defaults.size);
    }
    expect((await stored(page)).horses[7]).toMatchObject({
      size: 'pony',
      coat: 'dun',
      marking: 'star',
    });
    const signs = await signKinds(page);
    for (let box = 1; box <= 8; box++) expect(signs[box].kind, `sign ${box}`).toBe('name');
    expect(await page.locator('[data-box-sign].is-free').count()).toBe(0);
    await walkTo(page, 8);
    await page.keyboard.press('Enter');
    await viewAndBox(page, 'close', 8);
    expect(watch.errors).toEqual([]);
  });

  for (const entry of ['toStable', 'courseBack']) {
    test(`entry ${entry}: the move-in comes first, the target is the close view of the chosen horse`, async ({
      page,
    }) => {
      test.setTimeout(300_000);
      const save = makeSave({
        stable: {
          horses: { 1: { name: 'Blitz' }, 3: { name: 'Sturm' } },
          selectedBox: 3,
          metBoxes: [2, 3],
        },
        progress: { unlocked: 2, courses: { 1: DONE_COURSE }, jumps: 10 },
      });
      await openMenu(page, save);
      await page.evaluate((e) => window.__zhfTest.go('stable', { entry: e }), entry);
      await expectMoveInEditor(page, 2, 'en');
      await press(page, 'editorContinue');
      await viewAndBox(page, 'close', 3);
      expect((await stored(page)).selectedBox).toBe(3);
      expect(horseOf(await snap(page), 2)).toBeTruthy();
    });
  }

  test('reload after the start of a move-in: the horse stays with the chosen look, the next waits', async ({
    page,
  }) => {
    test.setTimeout(420_000);
    const save = atLeastSave();
    await openStable(page, save);
    await expectMoveInEditor(page, 2, 'en');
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
    await press(page, 'editorContinue');
    await viewIs(page, 'aisle');
    await settled(page);
    await walkTo(page, 2);
    expect(horseOf(await snap(page), 2)).toBeTruthy();
    expect((await stored(page)).horses[2]).toMatchObject({ coat: 'grey' });
  });

  test('reload without a change: the horse stays with the defaults of its box', async ({
    page,
  }) => {
    test.setTimeout(420_000);
    await openStable(page, atLeastSave());
    await expectMoveInEditor(page, 2, 'en');
    await reloadIntoStable(page);
    await viewIs(page, 'editor');
    await settled(page);
    expect((await snap(page)).box).toBe(5);
    expect((await stored(page)).horses[2]).toMatchObject({
      size: 'pony',
      coat: 'palomino',
      marking: 'blaze',
    });
    await press(page, 'editorContinue');
    await viewIs(page, 'aisle');
    await settled(page);
    expect((await stored(page)).horses[2].name ?? null).toBeNull();
    expect(horseOf(await snap(page), 2).name).toBe(defaultNameOf('en', 2));
  });

  test('a condition met in the free mode moves in at the next opening (box 5)', async ({
    page,
  }) => {
    test.setTimeout(420_000);
    const watch = watchPage(page);
    const save = makeSave({
      progress: { unlocked: 1, courses: {}, jumps: 0, badges: { clean: AT, busy: AT } },
    });
    await openMenu(page, save);
    await startFreeRide(page);
    await jumpOverCross(page);
    // the third badge comes at once; box 5 is noted, nothing moves in yet
    await expect.poll(async () => (await stored(page)).metBoxes).toEqual([5]);
    expect(Object.keys((await stored(page)).horses)).toEqual(['1']);
    await page.reload();
    await page.locator('[data-screen="menu"]').waitFor();
    await page.locator('[data-entry="stable"]').click();
    await expectMoveInEditor(page, 5, 'en');
    expect(defaultNameOf('en', 5)).toBe('Cookie');
    expect(watch.errors).toEqual([]);
  });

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
    await resultsToMenu(page);
    await page.locator('[data-entry="stable"]').click();
    // the next opening: box 2 moves in with the defaults of the box, not as "Wolke"
    await expectMoveInEditor(page, 2, 'en');
    await expect(field(page)).not.toHaveValue('Wolke');
    expect((await stored(page)).horses[2]).toMatchObject({ coat: 'palomino' });
    expect(watch.errors).toEqual([]);
  });
});

test.describe('release 2: the move-in has no text, no joy and no animation (replaced by STA-022b)', () => {
  test('no view moveIn is drawn, the horse stands in the first frame of the editor, no text, no sound', async ({
    page,
  }) => {
    test.setTimeout(300_000);
    await page.addInitScript(() => {
      window.__frames = [];
      const tick = () => {
        try {
          const s = window.__zhfTest?.stable();
          if (s) {
            window.__frames.push({
              view: s.view,
              boxes: s.horses.filter((h) => h.blanketVisible !== undefined).map((h) => h.box),
              bubbles: document.querySelectorAll('.stable-bubble:not([hidden])').length,
              text: (document.querySelector('[data-slot="text"]')?.textContent ?? '').trim(),
            });
          }
        } catch {
          // not ready yet
        }
        requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    });
    const save = atLeastSave();
    await openMenu(page, save);
    const soundBefore = await sfxCounts(page);
    await page.locator('[data-entry="stable"]').click();
    await expectMoveInEditor(page, 2, 'en');
    await press(page, 'editorContinue');
    await expectMoveInEditor(page, 5, 'en');
    const frames = await page.evaluate(() => window.__frames);
    expect(frames.filter((f) => f.view === 'moveIn')).toEqual([]);
    const firstEditor = frames.find((f) => f.view === 'editor');
    // `boxes` lists the horses of the 3D scene, not of the save game
    expect(firstEditor.boxes).toContain(2);
    expect(frames.filter((f) => f.bubbles > 0 || f.text !== '')).toEqual([]);
    const soundAfter = await sfxCounts(page);
    expect(soundAfter.snort ?? 0).toBe(soundBefore.snort ?? 0);
    expect(soundAfter.whinny ?? 0).toBe(soundBefore.whinny ?? 0);
  });

  test('a course ride ends without an announcement and without a sign at the stable entry', async ({
    page,
  }) => {
    test.setTimeout(420_000);
    const watch = watchPage(page);
    await observeToasts(page);
    await openMenu(page, makeSave({ settings: { aidCourse: true } }));
    await rideCourseToResults(page);
    const fields = await page
      .locator('[data-result]')
      .evaluateAll((n) => n.map((e) => e.dataset.result));
    const known = [
      'newBest',
      'unlocked',
      'badges',
      'time',
      'knockdowns',
      'refusals',
      'timeFaults',
      'total',
    ];
    for (const f of fields) expect(known).toContain(f);
    for (const id of await recordedToasts(page)) expect(BADGE_IDS).toContain(id);
    expect((await stored(page)).metBoxes).toContain(2);
    await resultsToMenu(page);
    expect(await page.locator('[data-entry="stable"]').evaluate((el) => el.childElementCount)).toBe(
      0,
    );
    expect(watch.errors).toEqual([]);
  });

  test('a condition met in the middle of a ride has no announcement and no sign', async ({
    page,
  }) => {
    test.setTimeout(420_000);
    const watch = watchPage(page);
    await observeToasts(page);
    const save = makeSave({
      progress: { unlocked: 1, courses: {}, jumps: 0, badges: { clean: AT, busy: AT } },
    });
    await openMenu(page, save);
    await startFreeRide(page);
    await jumpOverCross(page);
    await expect.poll(async () => (await stored(page)).metBoxes).toEqual([5]);
    // the third badge is the only toast; the move-in itself says nothing
    await expect.poll(() => recordedToasts(page)).toContain('firstJump');
    const toasts = await recordedToasts(page);
    for (const id of toasts) expect(BADGE_IDS).toContain(id);
    await page.reload();
    await page.locator('[data-screen="menu"]').waitFor();
    expect(await page.locator('[data-entry="stable"]').evaluate((el) => el.childElementCount)).toBe(
      0,
    );
    expect(watch.errors).toEqual([]);
  });
});
