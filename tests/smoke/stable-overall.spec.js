// STA-024 in the browser: the overall check of the stable (docs/specs/pferdestall/STA-024-
// abschluss.md). Part 1 rides the circle (results, stable, care, riding again), part 2 checks the
// non-goals (no days, no reminders, nothing outside the stable), part 3 the edge cases E1 to E13, part
// 4 the scene paths and the graphics level, part 5 the crash protection, part 6 the sizes and part 7
// the pictures of the tour. The single pieces (care, selections, runs, scenes) have their own smoke
// files; this file only follows paths through all of them. It waits for reported states
// (`__zhfTest.stable()`, `scene()`), never for fixed times. Chromium only (WebGL).
import { expect, test } from '@playwright/test';
import { HARNESS_STEPS } from '../../src/adapters/platform/render-harness.js';
import { TOOLS, TOOL_SPOTS } from '../../src/domain/stable/grooming.js';
import { freshGrooming } from '../../src/domain/stable/horse-record.js';
import { TUNING } from '../../src/domain/sim/tuning.js';
import {
  NAMED,
  createFinger,
  openGame,
  openGameMenu,
  rideCourseOne,
  startFreeRide,
  storeSection,
  waitForRide,
  watchPage,
  webglOrSkip,
} from './helpers.js';

test.use({ viewport: { width: 1024, height: 768 } });
test.skip(({ browserName }) => browserName !== 'chromium', 'WebGL');
test.describe.configure({ mode: 'parallel' });

const WAIT = { polling: 100, timeout: 150_000 };
/** The tolerance of the world boxes of the horses against the inner box (a tail, a hoof; metres). */
const BOUNDS_SLACK = 0.02;

// --- saves -------------------------------------------------------------------------------------

const SETTINGS = { lang: 'en', stableHelpSeen: true };

/** A save with the given horses (box to horse data), box 1 selected. */
const saveOf = ({ horses, selectedBox = 1, settings = {}, extra = {} }) => ({
  version: 2,
  stable: {
    horses,
    selectedBox,
    caredCount: 0,
    metBoxes: Object.keys(horses)
      .map(Number)
      .filter((box) => box !== 1),
    nameAnswered: true,
  },
  settings: { ...SETTINGS, ...settings },
  ...extra,
});

/** All four needs open: hunger, thirst, sweaty and the whole grooming. */
const NEEDS = { hunger: true, thirst: true, sweaty: true, grooming: freshGrooming() };
/** What the stable lists for them (sorted). */
const ALL_FOUR = ['grooming', 'hunger', 'sweaty', 'thirst'];
/** A horse that is clean and fed: the ride makes the needs. */
const CLEAN_NEEDS = { hunger: false, thirst: false, sweaty: false, grooming: null };
/** Box 1 "Blitz" with all open needs and a dirty box, box 3 the pony "Sturm". */
const needy = (extra = {}) =>
  saveOf({
    horses: {
      1: { name: 'Blitz', coat: 'bay', marking: 'star', needs: NEEDS, boxState: 'dirty' },
      3: { name: 'Sturm', size: 'pony', needs: NEEDS, boxState: 'dirty' },
    },
    ...extra,
  });
/** The same, but only hunger and thirst are open (the short circle). */
const hungry = (extra = {}) =>
  saveOf({
    horses: {
      1: { name: 'Blitz', coat: 'bay', marking: 'star', needs: { hunger: true, thirst: true } },
      3: { name: 'Sturm', size: 'pony', needs: { hunger: true, thirst: true } },
    },
    ...extra,
  });

/** A result as the results screen gets it (the ride of `horseBox`, three stars). */
const resultOf = (horseBox) => ({
  courseId: 1,
  horseBox,
  result: {
    courseId: 1,
    timeCs: 4827,
    faults: { knockdowns: 0, refusals: 0, timeFaults: 0, total: 0 },
    stars: 3,
  },
  isNewBest: true,
  unlockedCourse: 2,
  awarded: [],
});

// --- helpers -----------------------------------------------------------------------------------

const snap = (page) => page.evaluate(() => window.__zhfTest.stable());
const settled = (page) =>
  page.waitForFunction(() => window.__zhfTest.stable()?.settled === true, null, WAIT);
const viewIs = (page, view) =>
  page.waitForFunction((v) => window.__zhfTest.stable()?.view === v, view, WAIT);
const screenIs = (page, name) =>
  page.waitForFunction((n) => window.__zhfTest.screen() === n, name, WAIT);
const selectionIs = (page, name) =>
  page.waitForFunction((n) => window.__zhfTest.stable()?.selection === n, name, WAIT);
const heldIs = (page, item) =>
  page.waitForFunction((n) => window.__zhfTest.stable()?.held === n, item, WAIT);
const runIs = (page, run) =>
  page.waitForFunction((r) => window.__zhfTest.stable()?.run === r, run, WAIT);
/** A press of a stable button: a mouse click, or a tap of the finger on the touch tablet. */
const pressBy = (page, id, how = 'mouse') => {
  const button = page.locator(`[data-stable-button="${id}"]`);
  return how === 'finger' ? button.tap() : button.click();
};
const press = (page, id) => pressBy(page, id);
/** Closes an open selection: the finger taps "Back", the PC takes the Escape key. */
async function closeSelection(page, how = 'mouse') {
  if (!(await snap(page)).selection) return;
  if (how === 'finger') await pressBy(page, 'back', 'finger');
  else await page.keyboard.press('Escape');
  await selectionIs(page, null);
}
const horseOf = (s, box = s.box) => s.horses.find((h) => h.box === box);
const boxOf = (s, box = s.box) => s.boxes.find((b) => b.box === box);
const stored = async (page, box = 1) => (await storeSection(page, 'stable')).horses[box];
const sceneInfo = (page) => page.evaluate(() => window.__zhfTest.scene());
const cssText = (page) => page.evaluate(() => document.body.innerText);

/** Opens the app on the main menu with the save and walks into the close view of the selected box. */
async function openClose(page, browserName, save, options = {}) {
  await openGameMenu(page, test, browserName, { save, ...options });
  await page.locator('[data-entry="stable"]').click();
  await viewIs(page, 'aisle');
  await settled(page);
  await intoClose(page);
}

/** From the aisle into the close view of the selected box (a tap on its name board). */
async function intoClose(page) {
  const s = await snap(page);
  const mid = s.anchors.board;
  const x = mid.reduce((sum, p) => sum + p.x, 0) / mid.length;
  const y = mid.reduce((sum, p) => sum + p.y, 0) / mid.length;
  await page.mouse.click(x, y + 40);
  await viewIs(page, 'close');
  await settled(page);
}

/** Feeds hay and water by tapping the item and the place (the first two needs). */
async function feedHayAndWater(page) {
  let s = await snap(page);
  await press(page, 'feed');
  await selectionIs(page, 'feed');
  await settled(page);
  await press(page, 'hay');
  await heldIs(page, 'hay');
  await page.mouse.click(s.spots.croup.x, s.spots.croup.y);
  await expect
    .poll(async () => horseOf(await snap(page)).open.includes('hunger'), WAIT)
    .toBe(false);
  await settled(page);
  s = await snap(page);
  await press(page, 'water');
  await heldIs(page, 'water');
  await page.mouse.click(s.anchors.trough.x, s.anchors.trough.y);
  await expect
    .poll(async () => horseOf(await snap(page)).open.includes('thirst'), WAIT)
    .toBe(false);
  await settled(page);
}

/** After the hay and the water: the dry walk of the sweaty horse, to its end. */
async function dryWalk(page, how = 'mouse') {
  await closeSelection(page, how);
  await pressBy(page, 'afterRide', how);
  await selectionIs(page, 'afterRide');
  await settled(page);
  await pressBy(page, 'dryWalk', how);
  await runIs(page, 'dryWalk');
  await runIs(page, null);
  await settled(page);
}

// --- grooming and the way to the results ----------------------------------------------------------

const STROKES = TUNING.stable.strokesPerSpot;
/** The strokes saved for a pair of a tool and a spot (a clean horse counts as all done). */
const strokesOf = async (page, tool, spot, box = 1) => {
  const grooming = (await stored(page, box)).needs.grooming;
  return grooming === null ? STROKES : (grooming[tool]?.[spot] ?? 0);
};
const spotAt = async (page, spot) => {
  const p = (await snap(page)).spots[spot];
  expect(p, `${spot} is in view`).not.toBeNull();
  return p;
};

/** One gesture on a spot: a finger tap on the tablet, a wipe with the pressed mouse on the PC. */
async function gestureOn(page, how, p) {
  if (how === 'finger') {
    await page.touchscreen.tap(p.x, p.y);
    return;
  }
  if (how === 'click') {
    await page.mouse.click(p.x, p.y);
    return;
  }
  await page.mouse.move(p.x, p.y);
  await page.mouse.down();
  for (let i = 0; i < 12; i++) await page.mouse.move(p.x + (i % 2 === 0 ? 8 : -8), p.y);
  await page.mouse.up();
}

/**
 * Grooms the horse of the close view with the given tools (all six by default): the tool is chosen, then every spot
 * of it is tapped (`how` 'finger') or wiped over (`how` 'mouse') until the save has all its strokes.
 */
async function groomTools(page, how, box = 1, tools = TOOLS) {
  await closeSelection(page, how);
  await pressBy(page, 'groom', how);
  await selectionIs(page, 'groom');
  await settled(page);
  for (const tool of tools) {
    await pressBy(page, tool, how);
    await heldIs(page, tool);
    for (const spot of TOOL_SPOTS[tool]) {
      for (let attempt = 0; attempt < 6; attempt++) {
        if ((await strokesOf(page, tool, spot, box)) >= STROKES) break;
        // a thin or half hidden spot may not take a wipe: a tap does the whole spot
        await gestureOn(
          page,
          attempt < 2 ? how : how === 'finger' ? 'finger' : 'click',
          await spotAt(page, spot),
        );
        await settled(page);
      }
      expect(await strokesOf(page, tool, spot, box), `${tool} on ${spot}`).toBeGreaterThanOrEqual(
        STROKES,
      );
    }
  }
}

const groomAll = (page, how, box = 1) => groomTools(page, how, box, TOOLS);

/** A tap or a click at a point of the picture. */
const pointAt = (page, how, p) =>
  how === 'finger' ? page.touchscreen.tap(p.x, p.y) : page.mouse.click(p.x, p.y);

/** Feeds hay and water at the croup and the trough with `how` (a finger or the mouse). */
async function feedBy(page, how) {
  let s = await snap(page);
  await pressBy(page, 'feed', how);
  await selectionIs(page, 'feed');
  await settled(page);
  await pressBy(page, 'hay', how);
  await heldIs(page, 'hay');
  await pointAt(page, how, s.spots.croup);
  await expect
    .poll(async () => horseOf(await snap(page)).open.includes('hunger'), WAIT)
    .toBe(false);
  await settled(page);
  s = await snap(page);
  await pressBy(page, 'water', how);
  await heldIs(page, 'water');
  await pointAt(page, how, s.anchors.trough);
  await expect
    .poll(async () => horseOf(await snap(page)).open.includes('thirst'), WAIT)
    .toBe(false);
  await settled(page);
}

// --- part 1: the circle ------------------------------------------------------------------------

/** The circle's second ride: from the close view through the ride choice into a free ride. */
async function rideAgain(page, box, how = 'mouse') {
  await closeSelection(page, how);
  await pressBy(page, 'ride', how);
  await viewIs(page, 'rideChoice');
  await settled(page);
  await pressBy(page, 'rideFree', how);
  await waitForRide(page, 'free');
  expect(await page.evaluate(() => window.__zhfTest.ridingUnit())).toMatchObject({
    active: true,
    box,
  });
}

test.describe('circle', () => {
  // Browser only: the finger alone through results, stable, care and riding on the real WebGL
  // stable (touch events, game clock, reload of the save); the single steps have their unit tests
  // (care-runner.test.js, stable-pointer.test.js).
  test('circle on the tablet (finger, horse)', async ({ browser, browserName }, testInfo) => {
    test.setTimeout(1_500_000);
    const context = await browser.newContext({
      baseURL: testInfo.project.use.baseURL,
      viewport: { width: 1024, height: 768 },
      hasTouch: true,
      isMobile: true,
    });
    const page = await context.newPage();
    const watch = watchPage(page);
    // a clean horse: riding makes the needs. The bot of the course ride steers with keys and cannot
    // follow the course in the touch mode (the PC circle rides the course), so the finger rides free
    const save = saveOf({
      horses: { 1: { name: 'Blitz', coat: 'bay', marking: 'star', needs: CLEAN_NEEDS } },
      settings: { graphicsAuto: false, graphicsLevel: 'low' },
    });
    await openGameMenu(page, test, browserName, { save });
    await page.locator('[data-entry="free"]').tap();
    await waitForRide(page, 'free');
    const joystick = await page.locator('[data-control="joystick"]').boundingBox();
    const cx = joystick.x + joystick.width / 2;
    const cy = joystick.y + joystick.height / 2;
    const finger = await createFinger(page);
    await finger.down(cx, cy);
    await finger.move(cx, cy - 60);
    // riding long enough (pure riding time) makes the needs
    await page.waitForFunction(
      (minimum) => window.__zhfTest.ridingUnit().ridingTimeS >= minimum,
      TUNING.stable.minRidingTimeS + 1,
      { polling: 250, timeout: 600_000 },
    );
    await finger.up();
    await page.locator('.touch-pause').tap();
    await page.waitForFunction(() => window.__zhfTest.ride().paused);
    await page.locator('[data-action="toStable"]').tap();
    await screenIs(page, 'stable');
    await viewIs(page, 'close');
    await settled(page);
    let s = await snap(page);
    // G2, G3: all four needs are open, the box is dirty, every selection is available
    expect(horseOf(s).open.slice().sort()).toEqual(ALL_FOUR);
    expect(horseOf(s).shown.slice().sort()).toEqual(ALL_FOUR);
    expect(boxOf(s).state).toBe('dirty');
    for (const id of ['feed', 'groom', 'pet', 'box', 'afterRide', 'ride']) {
      expect(s.buttons.find((b) => b.id === id)?.disabled, id).not.toBe(true);
    }
    // G5: the care with the finger (taps), the whole grooming with its six tools
    await feedBy(page, 'finger');
    await groomAll(page, 'finger');
    await closeSelection(page, 'finger');
    expect(horseOf(await snap(page)).open).toEqual(['sweaty']);
    await dryWalk(page, 'finger');
    s = await snap(page);
    // G4: content only when the run is over and the horse stands in its box
    expect(s.run).toBeNull();
    expect(horseOf(s).open).toEqual([]);
    expect((await storeSection(page, 'stable')).caredCount).toBe(1);
    await expect(page.locator('[data-need]')).toHaveCount(0);
    // "Ride" from the close view: the riding unit runs for box 1
    await rideAgain(page, 1, 'finger');
    expect(watch.errors).toEqual([]);
    await context.close();
  });

  // Browser only: mouse and keys through a course ride, the stable and a second ride on the real
  // WebGL stable; the rules are unit-tested (riding-unit.test.js, care-runner.test.js).
  test('circle on the PC (mouse and keys, pony)', async ({ page, browserName }) => {
    test.setTimeout(1_500_000);
    const watch = watchPage(page);
    const save = saveOf({
      horses: {
        1: { name: 'Blitz', needs: CLEAN_NEEDS },
        2: { name: 'Sturm', size: 'pony', needs: CLEAN_NEEDS },
      },
      selectedBox: 2,
      settings: { aidCourse: true, graphicsAuto: false, graphicsLevel: 'low' },
      // course 1 is open, the canter is unlocked
      extra: { progress: { unlocked: 1, courses: {}, jumps: 0 } },
    });
    await openGameMenu(page, test, browserName, { save });
    // box 2 holds the pony already, so finishing course 1 brings no move-in in the way of the care
    // the pony is chosen in the stable and rides a course from there
    await page.locator('[data-entry="stable"]').click();
    await viewIs(page, 'aisle');
    await settled(page);
    await intoClose(page);
    expect((await snap(page)).box).toBe(2);
    await press(page, 'ride');
    await viewIs(page, 'rideChoice');
    await settled(page);
    await press(page, 'rideCourse');
    await screenIs(page, 'courseSelect');
    await page.locator('[data-course="1"]').click();
    await page.locator('[data-action="go"]').click();
    await waitForRide(page, 'course');
    expect(await page.evaluate(() => window.__zhfTest.horseSize())).toBe('pony');
    await rideCourseOne(page, { timeoutMs: 700_000 });
    await expect(page.locator('.panel-results')).toBeVisible();
    await page.locator('[data-action="toStable"]').click();
    await screenIs(page, 'stable');
    await viewIs(page, 'close');
    await settled(page);
    let s = await snap(page);
    expect(s.box).toBe(2);
    expect(horseOf(s).open.slice().sort()).toEqual(ALL_FOUR);
    await feedBy(page, 'mouse');
    await groomAll(page, 'mouse', 2);
    await closeSelection(page);
    await dryWalk(page);
    s = await snap(page);
    expect(horseOf(s).open).toEqual([]);
    expect((await stored(page, 2)).needs).toMatchObject({
      hunger: false,
      thirst: false,
      sweaty: false,
      grooming: null,
    });
    await rideAgain(page, 2);
    expect(await page.evaluate(() => window.__zhfTest.horseSize())).toBe('pony');
    expect(watch.errors).toEqual([]);
  });

  // Browser only: the wash run plays to its end on the game clock of the real scene; the order of
  // the events is proven in care-runner.test.js (W8, W14).
  test('last need sweaty: the wash plays to its end, then the horse stands in its box with no need open', async ({
    page,
    browserName,
  }) => {
    test.setTimeout(300_000);
    await openClose(
      page,
      browserName,
      saveOf({
        horses: {
          1: {
            name: 'Blitz',
            needs: { hunger: false, thirst: false, sweaty: true, grooming: null },
            boxState: 'clean',
          },
        },
      }),
    );
    expect((await stored(page)).needs.sweaty).toBe(true);
    await press(page, 'afterRide');
    await selectionIs(page, 'afterRide');
    await settled(page);
    await press(page, 'wash');
    await runIs(page, 'wash');
    expect((await snap(page)).run).toBe('wash');
    await runIs(page, null);
    await settled(page);
    const after = await snap(page);
    expect(after).toMatchObject({ view: 'close', run: null });
    expect(horseOf(after).open).toEqual([]);
    // the care is counted once and the horse is in its box again
    expect((await storeSection(page, 'stable')).caredCount).toBe(1);
    expect((await stored(page)).needs.sweaty).toBe(false);
    expect(horseOf(after, 1)).toBeTruthy();
  });
});

// --- part 2: non-goals ------------------------------------------------------------------------

test.describe('non-goals', () => {
  // Browser only: the date of the device is set forward and the saved game is read by the booted
  // app; the rule is proven in riding-unit.test.js and check:stable-docs.
  test('time passes: five days later nothing changed, and no day or streak shows', async ({
    page,
    browserName,
  }) => {
    test.setTimeout(240_000);
    await openClose(page, browserName, needy());
    const before = await storeSection(page, 'stable');
    await page.clock.setFixedTime(Date.now() + 5 * 24 * 60 * 60 * 1000);
    await page.reload();
    await page.locator('[data-screen="menu"]').waitFor();
    const after = await storeSection(page, 'stable');
    expect(after.horses).toEqual(before.horses);
    expect(after.selectedBox).toBe(before.selectedBox);
    await page.locator('[data-entry="stable"]').click();
    await viewIs(page, 'aisle');
    await settled(page);
    const text = (await cssText(page)).toLowerCase();
    for (const word of ['day', 'streak', 'days in a row', 'tage', 'serie']) {
      expect(text, word).not.toContain(word);
    }
    expect(
      horseOf(await snap(page), 1)
        .open.slice()
        .sort(),
    ).toEqual(ALL_FOUR);
  });

  // Browser only: the real browser APIs for permission and push are watched through the whole path;
  // check:stable-docs searches the code.
  test('no reminder: the whole circle asks for no permission and sends no push', async ({
    page,
    browserName,
  }) => {
    test.setTimeout(300_000);
    await page.addInitScript(() => {
      window.__calls = { permission: 0, subscribe: 0, show: 0 };
      if (window.Notification) {
        Notification.requestPermission = () => {
          window.__calls.permission += 1;
          return Promise.resolve('denied');
        };
      }
      if (window.PushManager) {
        PushManager.prototype.subscribe = () => {
          window.__calls.subscribe += 1;
          return Promise.reject(new Error('no push'));
        };
      }
      if (window.ServiceWorkerRegistration) {
        ServiceWorkerRegistration.prototype.showNotification = () => {
          window.__calls.show += 1;
          return Promise.resolve();
        };
      }
    });
    await openClose(page, browserName, hungry());
    await feedHayAndWater(page);
    await page.keyboard.press('Escape');
    await selectionIs(page, null);
    await press(page, 'ride');
    await viewIs(page, 'rideChoice');
    await settled(page);
    await press(page, 'rideFree');
    await waitForRide(page, 'free');
    expect(await page.evaluate(() => window.__calls)).toEqual({
      permission: 0,
      subscribe: 0,
      show: 0,
    });
  });

  // Browser only: the real screens of the menu, the course selection, the ride, the pause and the
  // results are read for need texts; menu.test.js proves the menu alone.
  test('nothing outside the stable: no need text or symbol in the menu, course selection, pre-start, ride, pause or results', async ({
    page,
    browserName,
  }) => {
    test.setTimeout(300_000);
    await openGameMenu(page, test, browserName, { save: needy() });
    const needText = /hungry|thirsty|sweaty|dirty|needs? care/i;
    expect(await cssText(page)).not.toMatch(needText);
    await expect(page.locator('[data-need]')).toHaveCount(0);
    // the sign at the entry shows only with a move-in to come: none is pending here
    await expect(page.locator('[data-entry="stable"] .menu-mark')).toHaveCount(0);
    // the course selection and the pre-start
    await page.locator('[data-entry="courses"]').click();
    await page.locator('[data-course="1"]').waitFor();
    expect(await cssText(page)).not.toMatch(needText);
    await expect(page.locator('[data-need]')).toHaveCount(0);
    await page.locator('[data-course="1"]').click();
    await page.locator('[data-action="go"]').click();
    const prestart = await waitForRide(page, 'course');
    expect(prestart.hud.phase).toBe('prestart');
    expect(await cssText(page)).not.toMatch(needText);
    await expect(page.locator('[data-need]')).toHaveCount(0);
    await page.keyboard.press('Escape');
    expect(await page.locator('[data-overlay="pause"]').innerText()).not.toMatch(needText);
    // the free ride
    await page.evaluate(() => window.__zhfTest.go('menu'));
    await page.locator('[data-screen="menu"]').waitFor();
    await startFreeRide(page);
    expect(await cssText(page)).not.toMatch(needText);
    await expect(page.locator('[data-need]')).toHaveCount(0);
    await page.keyboard.press('Escape');
    expect(await page.locator('[data-overlay="pause"]').innerText()).not.toMatch(needText);
    // the results
    await page.evaluate((params) => window.__zhfTest.go('results', params), resultOf(1));
    await page.locator('.panel-results').waitFor();
    expect(await page.locator('.panel-results').innerText()).not.toMatch(needText);
    await expect(page.locator('[data-need]')).toHaveCount(0);
  });
});

// --- part 3: edge cases --------------------------------------------------------------------------

test.describe('edge cases', () => {
  // Browser only: the name question appears in the booted app before the menu and the real stable
  // shows the default name; the rules are unit-tested (horse-service.test.js).
  test('E1: no horse name - the name question shows and the horse has its default name', async ({
    page,
  }) => {
    test.setTimeout(240_000);
    const save = saveOf({ horses: { 1: { name: null } } });
    save.stable.nameAnswered = false;
    await openGame(page, { save, lang: 'en' });
    await expect(page.locator('[data-screen="namePrompt"]')).toBeVisible({ timeout: 60_000 });
    await page.locator('[data-action="skip"]').click();
    await page.locator('[data-screen="menu"]').waitFor();
    await page.locator('[data-entry="stable"]').click();
    await viewIs(page, 'aisle');
    await settled(page);
    await intoClose(page);
    await expect(page.locator('[data-field="stableName"]')).toHaveText('Flash');
  });

  // Browser only: eight real horses in the real scene and the walk along the whole aisle; the
  // roster rules are unit-tested (stable-flow.test.js, stable-service.test.js).
  test('E2: all eight boxes - the aisle shows eight horses and the walk reaches box 8', async ({
    page,
    browserName,
  }) => {
    test.setTimeout(240_000);
    const horses = Object.fromEntries(
      Array.from({ length: 8 }, (_, i) => [i + 1, { name: i === 0 ? 'Blitz' : null }]),
    );
    await openGameMenu(page, test, browserName, { save: saveOf({ horses }) });
    await page.locator('[data-entry="stable"]').click();
    await viewIs(page, 'aisle');
    await settled(page);
    expect((await snap(page)).horses).toHaveLength(8);
    for (let box = 2; box <= 8; box++) {
      await page.keyboard.press('ArrowRight');
      await page.waitForFunction((b) => window.__zhfTest.stable()?.box === b, box, WAIT);
      await settled(page);
    }
    expect((await snap(page)).box).toBe(8);
  });

  // E3 (two conditions at once), E4 (a condition in the free mode) and E5 (a condition in the close
  // view) are proven in stable-move-in.spec.js: `at least: two pending move-ins happen in box order`,
  // `a condition met in the free mode moves in at the next opening (box 5)` and `S8 the care in the
  // stable announces the horse; the move-in starts only when the close view is left`.

  // Browser only: a real reload of the page in the middle of the ride; the saved state is
  // unit-tested (riding-unit.test.js).
  test('E6: reload during the ride - the stable is back with the same needs and box', async ({
    page,
    browserName,
  }) => {
    test.setTimeout(300_000);
    await openClose(page, browserName, hungry());
    await press(page, 'ride');
    await viewIs(page, 'rideChoice');
    await settled(page);
    await press(page, 'rideFree');
    await waitForRide(page, 'free');
    await page.reload();
    await page.locator('[data-screen="menu"]').waitFor();
    expect((await storeSection(page, 'stable')).selectedBox).toBe(1);
    expect((await stored(page)).needs).toMatchObject({ hunger: true, thirst: true });
  });

  // Browser only: riding time on the game clock of a real ride and the stable afterwards; the rule
  // is proven in riding-unit.test.js (a horse with partly done care is opened afresh).
  test('E7: ride again with open needs - riding works at once, new needs make all four open, the count stays', async ({
    page,
    browserName,
  }) => {
    test.setTimeout(420_000);
    // a horse with care half done: hunger is open, one tool of the grooming is done, the box is clean
    const partly = freshGrooming();
    for (const spot of TOOL_SPOTS[TOOLS[0]]) partly[TOOLS[0]][spot] = STROKES;
    const save = saveOf({
      horses: {
        1: {
          name: 'Blitz',
          needs: { hunger: true, thirst: false, sweaty: false, grooming: partly },
          boxState: 'clean',
        },
      },
    });
    save.stable.caredCount = 2;
    await openClose(page, browserName, save);
    // hunger is open and the grooming that was begun counts as open, thirst and sweat are done
    expect(
      horseOf(await snap(page))
        .open.slice()
        .sort(),
    ).toEqual(['grooming', 'hunger']);
    await press(page, 'ride');
    await viewIs(page, 'rideChoice');
    await settled(page);
    await press(page, 'rideFree');
    await waitForRide(page, 'free');
    // riding long enough (pure riding time) makes the needs again
    await page.keyboard.down('w');
    await page.waitForFunction(
      (minimum) => window.__zhfTest.ridingUnit().ridingTimeS >= minimum,
      TUNING.stable.minRidingTimeS + 1,
      { polling: 250, timeout: 400_000 },
    );
    await page.keyboard.up('w');
    await page.keyboard.press('Escape');
    await page.locator('[data-action="toStable"]').click();
    await screenIs(page, 'stable');
    await viewIs(page, 'close');
    await settled(page);
    expect(
      horseOf(await snap(page))
        .open.slice()
        .sort(),
    ).toEqual(ALL_FOUR);
    // the grooming starts afresh, the box is dirty again, and the count did not change
    const after = await stored(page);
    expect(after.needs.grooming).toEqual(freshGrooming());
    expect(after.boxState).toBe('dirty');
    expect((await storeSection(page, 'stable')).caredCount).toBe(2);
  });

  // Browser only: the move-in, the editor and the first ride of the new horse over several screens
  // and the real scene; the single steps are proven in move-in.test.js and stable-move-in.spec.js.
  test('new horse earned: the move-in of box 2 comes first, "Next" leads on, and box 2 rides', async ({
    page,
    browserName,
  }) => {
    // The announcement (toast, results line, mark at the menu entry) is proven in stable-move-in.spec.js
    // (`S1 a course ride`), the order tips, move-in, editor in stable-help.spec.js (`H4`).
    test.setTimeout(420_000);
    const save = saveOf({ horses: { 1: { name: 'Blitz' } } });
    save.stable.metBoxes = [2];
    await openGameMenu(page, test, browserName, { save });
    await page.locator('[data-entry="stable"]').click();
    await viewIs(page, 'editor');
    await settled(page);
    expect((await snap(page)).box).toBe(2);
    await press(page, 'editorContinue');
    await viewIs(page, 'aisle');
    await settled(page);
    expect(Object.keys((await storeSection(page, 'stable')).horses)).toEqual(['1', '2']);
    await page.keyboard.press('ArrowRight');
    await page.waitForFunction(() => window.__zhfTest.stable()?.box === 2, null, WAIT);
    await settled(page);
    await intoClose(page);
    expect((await snap(page)).box).toBe(2);
    await press(page, 'ride');
    await viewIs(page, 'rideChoice');
    await settled(page);
    await press(page, 'rideFree');
    await waitForRide(page, 'free');
    expect(await page.evaluate(() => window.__zhfTest.ridingUnit().box)).toBe(2);
  });

  // Browser only: a real reload of the page in the middle of the grooming; the strokes are
  // unit-tested (domain/stable/care.test.js).
  test('E8: care aborted by reload - the tools and spots that were done stay done, the rest is open', async ({
    page,
    browserName,
  }) => {
    test.setTimeout(420_000);
    await openClose(page, browserName, needy());
    const done = TOOLS.slice(0, 2);
    await groomTools(page, 'mouse', 1, done);
    // the app is closed in the middle of the grooming (the third tool is chosen)
    await press(page, TOOLS[2]);
    await heldIs(page, TOOLS[2]);
    await page.reload();
    await page.locator('[data-screen="menu"]').waitFor();
    const grooming = (await stored(page)).needs.grooming;
    for (const [i, tool] of TOOLS.entries()) {
      for (const spot of TOOL_SPOTS[tool]) {
        const strokes = grooming[tool]?.[spot] ?? 0;
        if (i < done.length)
          expect(strokes, `${tool} ${spot} done`).toBeGreaterThanOrEqual(STROKES);
        else expect(strokes, `${tool} ${spot} open`).toBe(0);
      }
    }
    await page.locator('[data-entry="stable"]').click();
    await viewIs(page, 'aisle');
    await settled(page);
    expect(horseOf(await snap(page), 1).open).toContain('grooming');
  });

  // Browser only: a real reload of the page in the middle of the dry walk; the rule is unit-tested
  // (care-runner.test.js).
  test('E9: run aborted by reload - the horse is in its box and the need is counted once', async ({
    page,
    browserName,
  }) => {
    test.setTimeout(300_000);
    await openClose(
      page,
      browserName,
      saveOf({
        horses: {
          1: { name: 'Blitz', needs: { sweaty: true, grooming: null }, boxState: 'clean' },
        },
      }),
    );
    await press(page, 'afterRide');
    await selectionIs(page, 'afterRide');
    await settled(page);
    await press(page, 'dryWalk');
    await runIs(page, 'dryWalk');
    await page.reload();
    await page.locator('[data-screen="menu"]').waitFor();
    const section = await storeSection(page, 'stable');
    expect(section.horses[1].needs.sweaty).toBe(false);
    expect(section.caredCount).toBe(1);
    await page.locator('[data-entry="stable"]').click();
    await viewIs(page, 'aisle');
    await settled(page);
    expect(horseOf(await snap(page), 1).open).toEqual([]);
  });

  // Browser only: a real blocked localStorage while the stable moves in, cares and changes the
  // horse; the notice rule is unit-tested (local-store.test.js).
  test('E11: storage blocked - care, the count, the move-in and the choice of the horse work in the session, the notice shows once', async ({
    page,
    browserName,
  }) => {
    test.setTimeout(420_000);
    const watch = watchPage(page);
    // writing fails from the moment the flag is set (the save is written once before the start)
    await page.addInitScript(() => {
      const write = Storage.prototype.setItem;
      Storage.prototype.setItem = function setItem(...args) {
        if (window.__blockWrites) throw new DOMException('blocked', 'QuotaExceededError');
        return write.apply(this, args);
      };
    });
    // box 2 is met: its horse moves in when the stable opens
    const save = hungry();
    save.stable.metBoxes = [2];
    await openGameMenu(page, test, browserName, { save });
    await page.evaluate(() => {
      window.__blockWrites = true;
    });
    await page.locator('[data-entry="stable"]').click();
    // the move-in runs, then the editor with "Next"
    await viewIs(page, 'editor');
    await settled(page);
    expect((await snap(page)).box).toBe(2);
    await press(page, 'editorContinue');
    await viewIs(page, 'aisle');
    await settled(page);
    expect((await snap(page)).horses.map((h) => h.box)).toEqual([1, 2, 3]);
    expect((await snap(page)).box).toBe(1);
    await intoClose(page);
    await feedHayAndWater(page);
    // the care works in the session: the needs are gone and the count rose
    expect(horseOf(await snap(page)).open).toEqual([]);
    expect((await storeSection(page, 'stable')).caredCount).toBe(1);
    // the choice of the horse works: the arrow leads to box 2 and "Ride" rides that horse
    await closeSelection(page);
    await press(page, 'next');
    await page.waitForFunction(() => window.__zhfTest.stable()?.box === 2, null, WAIT);
    await settled(page);
    expect(await snap(page)).toMatchObject({ view: 'close', box: 2 });
    await rideAgain(page, 2);
    // several writes failed (move-in, name, care, choice), the notice shows exactly once
    await expect(page.locator('[data-notice="save"]')).toHaveCount(1);
    expect(watch.errors.filter((e) => !/blocked|quota/i.test(String(e)))).toEqual([]);
  });

  // Browser only: the real service worker and the browser in offline mode through the move-in, the
  // care and the ride; no unit test has a network.
  test('E13: offline - after the first load the stable opens, the move-in, the care and riding go on without a network', async ({
    page,
    context,
    browserName,
  }) => {
    test.setTimeout(480_000);
    const save = hungry();
    save.stable.metBoxes = [2];
    await openGameMenu(page, test, browserName, { save });
    await page.evaluate(() => navigator.serviceWorker?.ready);
    await context.setOffline(true);
    await page.locator('[data-entry="stable"]').click();
    // the move-in and the editor complete without a network
    await viewIs(page, 'editor');
    await settled(page);
    await press(page, 'editorContinue');
    await viewIs(page, 'aisle');
    await settled(page);
    expect((await snap(page)).horses.map((h) => h.box)).toEqual([1, 2, 3]);
    expect((await snap(page)).box).toBe(1);
    await intoClose(page);
    await feedHayAndWater(page);
    expect(horseOf(await snap(page)).open).toEqual([]);
    await rideAgain(page, 1);
    await page.keyboard.press('Escape');
    await page.locator('[data-action="toStable"]').click();
    await screenIs(page, 'stable');
    await viewIs(page, 'close');
    await context.setOffline(false);
  });
});

// --- part 4: scenes and level ------------------------------------------------------------------

const useScene = (page, kind) => page.evaluate((k) => window.__zhfTest.useScene(k), kind);
async function switchTo(page, kind) {
  const n = await useScene(page, kind);
  expect(n).not.toBe(false);
  await page.waitForFunction(
    (number) => window.__zhfTest.scene().requests[number - 1]?.state !== 'pending',
    n,
    WAIT,
  );
}
const drawn = (page, count = 3) =>
  page.waitForFunction(
    (c) => {
      const s = window.__zhfTest.scene();
      return s.kind !== null && s.frames >= c;
    },
    count,
    WAIT,
  );
const memory = async (page) => {
  await drawn(page);
  return page.evaluate(() => window.__zhfTest.gpuMemory());
};

test.describe('scenes and level', () => {
  // Browser only: the GPU memory that three.js holds after each of the six real scene switches; the
  // switch order is unit-tested (scene-slot.test.js).
  test('scene paths: three ways in and three ways out leave nothing of the old scene', async ({
    page,
    browserName,
  }, testInfo) => {
    test.setTimeout(600_000);
    await openGameMenu(page, test, browserName, { save: hungry({ settings: { ...SETTINGS } }) });
    await page.locator('[data-entry="stable"]').click();
    await viewIs(page, 'aisle');
    await settled(page);
    // the first request starts the recording of the scene switches in the test hook
    await switchTo(page, 'stable');
    // out 1: "Free ride" from the choice
    await intoClose(page);
    await press(page, 'ride');
    await viewIs(page, 'rideChoice');
    await settled(page);
    await press(page, 'rideFree');
    await waitForRide(page, 'free');
    await drawn(page);
    // in 2: "To stable" of the results (the arena is the scene of the results)
    await page.evaluate((params) => window.__zhfTest.go('results', params), resultOf(1));
    await page.locator('[data-action="toStable"]').click();
    await viewIs(page, 'close');
    await settled(page);
    // out 2: "Courses", then in 3: "Back" of the course selection leads to the stable
    await press(page, 'ride');
    await viewIs(page, 'rideChoice');
    await settled(page);
    await press(page, 'rideCourse');
    await screenIs(page, 'courseSelect');
    await page.locator('[data-action="back"]').click();
    await screenIs(page, 'stable');
    await viewIs(page, 'close');
    await settled(page);
    // out 3: back to the main menu
    await press(page, 'back');
    await viewIs(page, 'aisle');
    await press(page, 'back');
    await page.locator('[data-screen="menu"]').waitFor();
    // in 1: the main menu
    await page.locator('[data-entry="stable"]').click();
    await viewIs(page, 'aisle');
    await settled(page);
    const info = await sceneInfo(page);
    // every way in and every way out made exactly one switch, in the order of the walk
    const ARENA_STABLE = [
      ['stable', 'arena'], // out 1: "Free ride"
      ['arena', 'stable'], // in 2: "To stable"
      ['stable', 'arena'], // out 2: "Courses"
      ['arena', 'stable'], // in 3: "Back" of the course selection
      ['stable', 'arena'], // out 3: the main menu
      ['arena', 'stable'], // in 1: the main menu
    ];
    expect(info.switches.map((e) => [e.from, e.to])).toEqual(ARENA_STABLE);
    // the values behind the checks go to the report
    await testInfo.attach('scene-switches', {
      body: JSON.stringify(info.switches.map((e) => ({ from: e.from, to: e.to, ...e.between }))),
      contentType: 'application/json',
    });
    for (const entry of info.switches) {
      // a scene was given back and nothing of it is left on the GPU
      expect(entry.between.geometries, `${entry.from} to ${entry.to}: geometries`).toBe(0);
      // one texture may be left: the one of the renderer itself (it has no scene to give back), never
      // one of the left scene (the values of every switch are attached as `scene-switches`)
      expect(entry.between.textures, `${entry.from} to ${entry.to}: textures`).toBeLessThanOrEqual(
        1,
      );
      expect(
        entry.between.programs - entry.between.shadowPrograms,
        `${entry.from} to ${entry.to}: programs`,
      ).toBe(0);
    }
  });

  // Browser only: the GPU memory after ten real scene switches; no unit test has a GPU.
  test('ten switches: the memory after the tenth is not above the first', async ({
    page,
    browserName,
  }) => {
    test.setTimeout(480_000);
    await openGameMenu(page, test, browserName, {
      save: { ...NAMED, settings: { graphicsAuto: false, graphicsLevel: 'low' } },
    });
    await startFreeRide(page);
    await switchTo(page, 'stable');
    const first = await memory(page);
    for (let i = 0; i < 9; i++) await switchTo(page, i % 2 === 0 ? 'arena' : 'stable');
    await switchTo(page, 'stable');
    const last = await memory(page);
    expect(last.geometries).toBeLessThanOrEqual(first.geometries);
    expect(last.textures).toBeLessThanOrEqual(first.textures);
  });

  for (const auto of [true, false]) {
    // Browser only: the saved graphics level against the real engine after a visit to the stable;
    // the settings rules are unit-tested (settings-service.test.js).
    test(`level kept: the stable visit does not change the level (${auto ? 'auto' : 'manual'})`, async ({
      page,
      browserName,
    }) => {
      test.setTimeout(300_000);
      await openGameMenu(page, test, browserName, {
        save: hungry({ settings: { graphicsAuto: auto, graphicsLevel: 'medium' } }),
      });
      const before = await storeSection(page, 'settings');
      await page.locator('[data-entry="stable"]').click();
      await viewIs(page, 'aisle');
      await settled(page);
      await intoClose(page);
      expect((await snap(page)).level).toBe(before.graphicsLevel);
      await press(page, 'back');
      await viewIs(page, 'aisle');
      await press(page, 'back');
      await page.locator('[data-screen="menu"]').waitFor();
      const after = await storeSection(page, 'settings');
      expect(after.graphicsLevel).toBe(before.graphicsLevel);
      expect(after.graphicsAuto).toBe(before.graphicsAuto);
    });
  }

  // Browser only: the fps display counts real frames in every view; the text format is unit-tested
  // (fps-display.test.js).
  test('fps in every view: the display shows a number in the aisle, close view, selection, run and ride choice', async ({
    page,
    browserName,
  }) => {
    test.setTimeout(300_000);
    await openClose(
      page,
      browserName,
      saveOf({
        horses: {
          1: {
            name: 'Blitz',
            needs: { hunger: true, thirst: false, sweaty: true, grooming: null },
          },
        },
        settings: { showFps: true },
      }),
    );
    const fps = page.locator('[data-hud="fps"]');
    await expect(fps).toBeVisible();
    await expect(fps).toHaveText(/\d+ fps/);
    await press(page, 'feed');
    await selectionIs(page, 'feed');
    await expect(fps).toHaveText(/\d+ fps/);
    await page.keyboard.press('Escape');
    // a run
    await press(page, 'afterRide');
    await selectionIs(page, 'afterRide');
    await settled(page);
    await press(page, 'dryWalk');
    await runIs(page, 'dryWalk');
    await expect(fps).toBeVisible();
    await expect(fps).toHaveText(/\d+ fps/);
    await runIs(page, null);
    await settled(page);
    // the choice after "Ride"
    await press(page, 'ride');
    await viewIs(page, 'rideChoice');
    await expect(fps).toHaveText(/\d+ fps/);
    await press(page, 'back');
    await viewIs(page, 'close');
    await press(page, 'back');
    await viewIs(page, 'aisle');
    await expect(fps).toHaveText(/\d+ fps/);
  });

  for (const auto of [true, false]) {
    // Browser only: the real arena after the stable on the GPU, with the crash protection mark; the
    // guard is unit-tested (crash-guard.test.js).
    test(`riding after the stable: the arena is complete and the level is as before (${auto ? 'auto' : 'manual'})`, async ({
      page,
      browserName,
    }) => {
      test.setTimeout(420_000);
      await openGameMenu(page, test, browserName, {
        save: saveOf({
          horses: { 1: { name: 'Blitz', blanket: true, needs: NEEDS } },
          settings: { graphicsAuto: auto, graphicsLevel: 'low' },
        }),
      });
      await page.locator('[data-entry="stable"]').click();
      await viewIs(page, 'aisle');
      await settled(page);
      // the way out of the stable is "Back" (twice), then the free ride starts as always
      await press(page, 'back');
      await page.locator('[data-screen="menu"]').waitFor();
      await startFreeRide(page);
      await drawn(page, 5);
      const info = await sceneInfo(page);
      expect(info.kind).toBe('arena');
      // the crash protection watches the ride: its mark is set while the arena draws
      expect((await storeSection(page, 'crashGuard')).rendering).toBe(true);
      // the arena is complete: it has its own objects on the GPU and the horse is ridden
      const memory = await page.evaluate(() => window.__zhfTest.gpuMemory());
      expect(memory.geometries).toBeGreaterThan(10);
      expect((await page.evaluate(() => window.__zhfTest.ride())).horse).toBeTruthy();
      // no blanket on the ridden horse, whatever the stable showed
      expect((await stored(page)).blanket).toBe(false);
      const settings = await storeSection(page, 'settings');
      expect(settings.graphicsLevel).toBe('low');
      expect(settings.graphicsAuto).toBe(auto);
    });
  }

  // Browser only: the virtual joystick takes real touch events on the tablet and the ride pauses
  // and resumes; the stick mapping is unit-tested (joystick-mapping.test.js), but not with real touch
  // input.
  test('tablet touch ride: the virtual joystick moves the horse; pause and resume', async ({
    browser,
    browserName,
  }, testInfo) => {
    test.setTimeout(420_000);
    const context = await browser.newContext({
      baseURL: testInfo.project.use.baseURL,
      viewport: { width: 1024, height: 768 },
      hasTouch: true,
      isMobile: true,
    });
    const page = await context.newPage();
    const watch = watchPage(page);
    await openGameMenu(page, test, browserName, { save: hungry() });
    await page.locator('[data-entry="free"]').tap();
    const start = await waitForRide(page, 'free');
    expect(start.horse.speed).toBe(0);
    const box = await page.locator('[data-control="joystick"]').boundingBox();
    const cx = box.x + box.width / 2;
    const cy = box.y + box.height / 2;
    const finger = await createFinger(page);
    await finger.down(cx, cy);
    await finger.move(cx + 10, cy - 10);
    await finger.move(cx + 40, cy - 60);
    await finger.move(cx + 45, cy - 62);
    await page.waitForFunction(() => window.__zhfTest.ride().horse.speed > 0.5, null, WAIT);
    await finger.up();
    // pause with the touch button (inside the window) and resume with a tap on the button
    const pause = page.locator('.touch-pause');
    const pauseBox = await pause.boundingBox();
    expect(pauseBox.x + pauseBox.width).toBeLessThanOrEqual(1024);
    expect(pauseBox.y + pauseBox.height).toBeLessThanOrEqual(768);
    await pause.tap();
    await page.waitForFunction(() => window.__zhfTest.ride().paused);
    await page.locator('[data-action="resume"]').tap();
    await page.waitForFunction(() => window.__zhfTest.ride().paused === false);
    expect(watch.errors).toEqual([]);
    await context.close();
  });
});

// --- part 5: crash protection ------------------------------------------------------------------

/** Waits for the note of the lost picture, brings the picture back and waits until the note is gone. */
async function loseAndRestore(page) {
  expect(await page.evaluate(() => window.__zhfTest.loseContext())).toBe(true);
  await expect(page.locator('[data-overlay="stable-lost"]')).toBeVisible({ timeout: 30_000 });
  await page.evaluate(() => window.__zhfTest.restoreContext());
  await expect(page.locator('[data-overlay="stable-lost"]')).toBeHidden({ timeout: 60_000 });
  await settled(page);
}

/** The engine stands in the arena (a visit to the stable and back), so the next switch evicts it. */
async function engineInMenu(page, browserName, save) {
  await openGameMenu(page, test, browserName, { save });
  await page.locator('[data-entry="stable"]').click();
  await viewIs(page, 'aisle');
  await settled(page);
  await press(page, 'back');
  await page.locator('[data-screen="menu"]').waitFor();
  await page.waitForFunction(() => window.__zhfTest.scene()?.kind === 'arena', null, WAIT);
}

/** The next switch to the stable loses the picture as soon as the old scene is given back. */
const loseWhileLoading = (page) =>
  page.evaluate(() => window.__zhfTest.useScene('stable', { loseContextAt: 'evicted' }));

/** The note shows instead of the veil, and after the restore the stable comes up in `view`. */
async function noteInsteadOfVeil(page, view) {
  await expect(page.locator('[data-overlay="stable-lost"]')).toBeVisible({ timeout: 60_000 });
  await expect(page.locator('[data-overlay="veil"]')).toBeHidden();
  await page.evaluate(() => window.__zhfTest.restoreContext());
  await screenIs(page, 'stable');
  await viewIs(page, view);
  await settled(page);
  await expect(page.locator('[data-overlay="stable-lost"]')).toBeHidden();
}

test.describe('context loss', () => {
  // Browser only: a lost WebGL context can only be provoked and restored in a real browser; that the
  // screen keeps view and box through a loss is proven in stable-screen.test.js (a lost 3D picture).
  for (const view of ['aisle', 'close', 'help', 'editor']) {
    test(`lost in every view: ${view} shows the note and comes back`, async ({
      page,
      browserName,
    }) => {
      test.setTimeout(300_000);
      if (view === 'help') {
        // the tips of the first visit stand in front of the aisle
        await openGameMenu(page, test, browserName, {
          save: hungry({ settings: { stableHelpSeen: false } }),
        });
        await page.locator('[data-entry="stable"]').click();
      } else {
        await openClose(page, browserName, hungry());
        if (view === 'aisle') {
          await press(page, 'back');
          await viewIs(page, 'aisle');
        }
        if (view === 'editor') await press(page, 'looks');
      }
      await viewIs(page, view);
      await settled(page);
      await loseAndRestore(page);
      expect(await snap(page)).toMatchObject({ view, lost: false });
    });
  }

  // Browser only: the loss comes while the scene switch of the entry is still running (the engine
  // evicts the old scene); stable-screen.test.js proves the note and the veil on a fake engine.
  test('lost while loading, main menu: the note shows instead of the veil, then the aisle', async ({
    page,
    browserName,
  }) => {
    test.setTimeout(300_000);
    await engineInMenu(page, browserName, hungry());
    await loseWhileLoading(page);
    await page.locator('[data-entry="stable"]').click();
    await noteInsteadOfVeil(page, 'aisle');
  });

  // Browser only: the results screen hands over from the arena scene; see the test above.
  test('lost while loading, "To stable" of the results: the note shows instead of the veil, then the close view', async ({
    page,
    browserName,
  }) => {
    test.setTimeout(300_000);
    await engineInMenu(page, browserName, hungry());
    await page.evaluate((params) => window.__zhfTest.go('results', params), resultOf(1));
    await page.locator('.panel-results').waitFor();
    await loseWhileLoading(page);
    await page.locator('[data-action="toStable"]').click();
    await noteInsteadOfVeil(page, 'close');
  });

  // Browser only: the course selection hands over from the arena scene; see the test above.
  test('lost while loading, "Back" of the course selection: the note shows instead of the veil, then the close view', async ({
    page,
    browserName,
  }) => {
    test.setTimeout(300_000);
    await openClose(page, browserName, hungry());
    await press(page, 'ride');
    await viewIs(page, 'rideChoice');
    await settled(page);
    await press(page, 'rideCourse');
    await screenIs(page, 'courseSelect');
    await page.waitForFunction(() => window.__zhfTest.scene()?.kind === 'arena', null, WAIT);
    await loseWhileLoading(page);
    await page.locator('[data-action="back"]').click();
    await noteInsteadOfVeil(page, 'close');
  });

  // Browser only: a real lost context while a run plays; the run end is unit-tested
  // (care-runner.test.js).
  test('lost in a run: the dry walk ends like "Back", the horse stands in its box, sweaty stays done', async ({
    page,
    browserName,
  }) => {
    test.setTimeout(300_000);
    await openClose(
      page,
      browserName,
      saveOf({
        horses: {
          1: { name: 'Blitz', needs: { sweaty: true, grooming: null }, boxState: 'clean' },
        },
      }),
    );
    await press(page, 'afterRide');
    await selectionIs(page, 'afterRide');
    await settled(page);
    await press(page, 'dryWalk');
    await runIs(page, 'dryWalk');
    expect(await page.evaluate(() => window.__zhfTest.loseContext())).toBe(true);
    await expect(page.locator('[data-overlay="stable-lost"]')).toBeVisible({ timeout: 30_000 });
    await page.evaluate(() => window.__zhfTest.restoreContext());
    await expect(page.locator('[data-overlay="stable-lost"]')).toBeHidden({ timeout: 60_000 });
    await settled(page);
    const after = await snap(page);
    expect(after).toMatchObject({ run: null, selection: null, view: 'close' });
    expect(horseOf(after).open).toEqual([]);
    expect((await stored(page)).needs.sweaty).toBe(false);
  });

  // Browser only: a real lost and restored context with the groom selection open; the screen state
  // is unit-tested (stable-screen.test.js).
  test('lost with the groom selection open: after the restore the selection, the tool and the done spots are as before', async ({
    page,
    browserName,
  }) => {
    test.setTimeout(420_000);
    await openClose(page, browserName, needy());
    await groomTools(page, 'mouse', 1, TOOLS.slice(0, 1));
    await press(page, TOOLS[1]);
    await heldIs(page, TOOLS[1]);
    const before = (await stored(page)).needs;
    expect(await page.evaluate(() => window.__zhfTest.loseContext())).toBe(true);
    await expect(page.locator('[data-overlay="stable-lost"]')).toBeVisible({ timeout: 30_000 });
    await page.evaluate(() => window.__zhfTest.restoreContext());
    await expect(page.locator('[data-overlay="stable-lost"]')).toBeHidden({ timeout: 60_000 });
    await settled(page);
    expect(await snap(page)).toMatchObject({
      view: 'close',
      box: 1,
      selection: 'groom',
      held: TOOLS[1],
      lost: false,
    });
    expect((await stored(page)).needs).toEqual(before);
  });

  // Browser only: a real lost and restored context in the ride choice with a blanketed horse; the
  // tack rule is unit-tested (stable-screen.test.js).
  test('lost in the ride choice: after the restore the horse is still saddled and has no visible blanket', async ({
    page,
    browserName,
  }) => {
    test.setTimeout(300_000);
    await openClose(
      page,
      browserName,
      saveOf({ horses: { 1: { name: 'Blitz', coat: 'black', blanket: true } } }),
    );
    await press(page, 'ride');
    await viewIs(page, 'rideChoice');
    await settled(page);
    expect(horseOf(await snap(page))).toMatchObject({ saddled: true, blanketVisible: false });
    expect(await page.evaluate(() => window.__zhfTest.loseContext())).toBe(true);
    await expect(page.locator('[data-overlay="stable-lost"]')).toBeVisible({ timeout: 30_000 });
    await page.evaluate(() => window.__zhfTest.restoreContext());
    await expect(page.locator('[data-overlay="stable-lost"]')).toBeHidden({ timeout: 60_000 });
    await settled(page);
    expect(await snap(page)).toMatchObject({ view: 'rideChoice', lost: false });
    expect(horseOf(await snap(page))).toMatchObject({ saddled: true, blanketVisible: false });
    await press(page, 'rideFree');
    await waitForRide(page, 'free');
  });

  // Browser only: the saved mark of a real stable session is read at the next real start; the
  // decision is proven in crash-guard.test.js.
  test('crash mark in the stable: a mark left by a stable session counts as a crash at the next start', async ({
    page,
    browserName,
  }) => {
    test.setTimeout(240_000);
    await openGameMenu(page, test, browserName, {
      save: {
        ...hungry({ settings: { graphicsAuto: true, graphicsLevel: 'medium' } }),
        crashGuard: { rendering: true, level: 'medium', auto: true, since: 1000, lastSeen: 8400 },
      },
    });
    const settings = await storeSection(page, 'settings');
    expect(settings).toMatchObject({ graphicsAuto: true, graphicsLevel: 'low' });
    expect((await storeSection(page, 'crashGuard')).lastCrash).toMatchObject({ level: 'medium' });
    // the stable opens on the lower level and sets its mark again
    await page.locator('[data-entry="stable"]').click();
    await viewIs(page, 'aisle');
    await settled(page);
    expect((await snap(page)).level).toBe('low');
    expect((await storeSection(page, 'crashGuard')).rendering).toBe(true);
  });

  // Browser only: a real reload leaves no mark; the marking is proven in stable-screen.test.js.
  test('crash mark in the stable: leaving the stable normally leaves no mark', async ({
    page,
    browserName,
  }) => {
    test.setTimeout(240_000);
    await openGameMenu(page, test, browserName, { save: hungry() });
    await page.locator('[data-entry="stable"]').click();
    await viewIs(page, 'aisle');
    await settled(page);
    expect((await storeSection(page, 'crashGuard')).rendering).toBe(true);
    await page.reload();
    await page.locator('[data-screen="menu"]').waitFor();
    const guard = await storeSection(page, 'crashGuard');
    expect(guard.lastCrash).toBeNull();
  });
});

// --- part 6: sizes -----------------------------------------------------------------------------

// the seven buttons of the close view and every button of a selection or of the ride choice are at
// least 64 x 64 px, the arrows and "Back" at least 44 x 44 px
const BIG = ['feed', 'groom', 'pet', 'box', 'afterRide', 'looks', 'ride'];
const SMALL = ['back', 'prev', 'next'];
const SELECTIONS = ['feed', 'groom', 'box', 'afterRide'];
const SIZES = [
  { name: 'tablet', width: 1024, height: 768, tag: [] },
  { name: 'PC', width: 1280, height: 800, tag: [] },
];

const rectInside = (rect, width, height) =>
  rect.x >= 0 && rect.y >= 0 && rect.x + rect.width <= width && rect.y + rect.height <= height;
const overlap = (a, b) =>
  a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;

/** No button covers the point (the hit test of the real page). */
const freeOfButtons = (page, point) =>
  page.evaluate(
    ({ x, y }) => document.elementFromPoint(x, y)?.closest('[data-stable-button]') === null,
    point,
  );

/**
 * The buttons of the view that the stable reports: inside the window, apart from each other and
 * big enough (`isBig(id)`: at least 64 x 64 px, else 44 x 44 px).
 */
function expectButtons(s, size, what, isBig) {
  expect(s.buttons.length, `${what}: has buttons`).toBeGreaterThan(0);
  for (const { id, rect } of s.buttons) {
    expect(rectInside(rect, size.width, size.height), `${what} ${id} inside`).toBe(true);
    const least = isBig(id) ? 64 : 44;
    expect(rect.width, `${what} ${id} width`).toBeGreaterThanOrEqual(least);
    expect(rect.height, `${what} ${id} height`).toBeGreaterThanOrEqual(least);
  }
  for (let i = 0; i < s.buttons.length; i++) {
    for (let j = i + 1; j < s.buttons.length; j++) {
      expect(
        overlap(s.buttons[i].rect, s.buttons[j].rect),
        `${what}: ${s.buttons[i].id} / ${s.buttons[j].id}`,
      ).toBe(false);
    }
  }
}

/** The manger and the trough are in view and no button covers them (the horse does not hide them either). */
async function expectPlacesFree(page, s, size, what) {
  for (const name of ['manger', 'trough']) {
    const point = s.anchors[name];
    expect(point, `${what}: anchor ${name} is in view`).toBeTruthy();
    expect(point.x >= 0 && point.x <= size.width, `${what}: anchor ${name} x`).toBe(true);
    expect(point.y >= 0 && point.y <= size.height, `${what}: anchor ${name} y`).toBe(true);
    expect(await freeOfButtons(page, point), `${what}: anchor ${name} is free of buttons`).toBe(
      true,
    );
  }
}

for (const size of SIZES) {
  test.describe(`sizes on ${size.name}`, () => {
    // the tablet is a touch device (the target device); the PC works with the mouse
    test.use({
      viewport: { width: size.width, height: size.height },
      hasTouch: size.name === 'tablet',
      isMobile: size.name === 'tablet',
    });

    // Browser only: sizes and hit tests of the real page over the real picture; the computed layout
    // is proven in stable-layout.test.js (six cells of at least 64 x 64, nothing covers the horse,
    // manger, trough or floor).
    test(`buttons and spots on ${size.name}: inside the window, apart, and big enough`, async ({
      page,
      browserName,
    }) => {
      test.setTimeout(300_000);
      await openClose(page, browserName, needy());
      const s = await snap(page);
      expectButtons(s, size, 'close view', (id) => BIG.includes(id));
      const rects = s.buttons.map((b) => ({ id: b.id, rect: b.rect }));
      const ride = rects.find((r) => r.id === 'ride').rect;
      for (const { id, rect } of rects.filter((r) => r.id !== 'ride')) {
        expect(ride.width * ride.height, `ride is larger than ${id}`).toBeGreaterThanOrEqual(
          rect.width * rect.height,
        );
      }
      await expectPlacesFree(page, s, size, 'close view');
      for (const name of ['mouth', 'pet']) {
        const point = s.anchors[name];
        expect(point, `anchor ${name} is in view`).toBeTruthy();
        expect(
          point.x >= 0 && point.x <= size.width && point.y >= 0 && point.y <= size.height,
        ).toBe(true);
      }
      for (const [name, point] of Object.entries(s.spots ?? {})) {
        if (!point) continue;
        expect(await freeOfButtons(page, point), `spot ${name} is not covered by a button`).toBe(
          true,
        );
      }
    });

    // Browser only: sizes and hit tests of every selection, the ride choice and the aisle in the
    // real page; the computed layout is proven in stable-layout.test.js and stable-hud.test.js.
    test(`selections, ride choice and aisle on ${size.name}: inside the window, apart, and big enough`, async ({
      page,
      browserName,
    }) => {
      test.setTimeout(420_000);
      await openClose(page, browserName, needy());
      // the four selections: every button is at least 64 x 64 px, the places stay free
      for (const selection of SELECTIONS) {
        await press(page, selection);
        await selectionIs(page, selection);
        await settled(page);
        const s = await snap(page);
        expectButtons(s, size, selection, (id) => !SMALL.includes(id));
        await expectPlacesFree(page, s, size, selection);
        await closeSelection(page);
        await settled(page);
      }
      // the ride choice: "Free ride" and "Courses" are at least 64 x 64 px
      await press(page, 'ride');
      await viewIs(page, 'rideChoice');
      await settled(page);
      const choice = await snap(page);
      for (const id of ['rideFree', 'rideCourse']) {
        expect(
          choice.buttons.find((b) => b.id === id),
          `ride choice has ${id}`,
        ).toBeTruthy();
      }
      expectButtons(choice, size, 'ride choice', (id) => !SMALL.includes(id));
      await press(page, 'back');
      await viewIs(page, 'close');
      // the aisle
      await press(page, 'back');
      await viewIs(page, 'aisle');
      await settled(page);
      expectButtons(await snap(page), size, 'aisle', () => false);
    });

    // Browser only: the real editor page fits the window; the editor rules are unit-tested
    // (appearance-editor.test.js).
    test(`appearance and name on ${size.name}: the editor fits`, async ({ page, browserName }) => {
      test.setTimeout(300_000);
      await openClose(page, browserName, needy());
      await press(page, 'looks');
      await viewIs(page, 'editor');
      await settled(page);
      const fits = await page.evaluate(() => {
        const out = [];
        for (const el of document.querySelectorAll('[data-screen="stable"] button')) {
          if (el.offsetParent === null) continue;
          const r = el.getBoundingClientRect();
          out.push({
            inside: r.top >= 0 && r.bottom <= innerHeight && r.left >= 0 && r.right <= innerWidth,
            big: r.width >= 44 && r.height >= 44,
          });
        }
        return out;
      });
      expect(fits.length).toBeGreaterThan(0);
      expect(fits.every((f) => f.inside && f.big)).toBe(true);
    });
  });
}

/** Per button of a selector: inside the window, hit at its centre, and at least `least` px big. */
const fitOf = (page, selector, least = 44) =>
  page.evaluate(
    ({ sel, min }) =>
      [...document.querySelectorAll(sel)]
        .filter((el) => el.offsetParent !== null)
        .map((el) => {
          const r = el.getBoundingClientRect();
          const top = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2);
          return {
            name: el.dataset.action ?? el.dataset.stableButton ?? el.className,
            inside: r.top >= 0 && r.bottom <= innerHeight && r.left >= 0 && r.right <= innerWidth,
            hit: el.contains(top),
            big: r.width >= min && r.height >= min,
          };
        }),
    { sel: selector, min: least },
  );
const expectFits = (list, what) => {
  expect(list.length, `${what}: has buttons`).toBeGreaterThan(0);
  for (const entry of list)
    expect(entry, `${what}: ${entry.name}`).toMatchObject({ inside: true, hit: true, big: true });
};
/** The panel does not scroll: its content is as high as its box. */
const noScroll = (page, selector) =>
  page.evaluate((sel) => {
    const el = document.querySelector(sel);
    return el.scrollHeight <= el.clientHeight + 1;
  }, selector);

test.describe('sizes on a phone', { tag: '@variant' }, () => {
  test.use({ viewport: { width: 568, height: 320 } });

  // Browser only: layout and hit areas of the results (with badges, new horses and "To stable") and
  // the pause at 568 x 320 in the real page.
  test('results and pause at 568 x 320: with new badges, two new horses and "To stable" every button is inside the window, can be hit and nothing scrolls', async ({
    page,
    browserName,
  }) => {
    test.setTimeout(300_000);
    await openGameMenu(page, test, browserName, {
      save: needy({ extra: { progress: { unlocked: 2, courses: {}, jumps: 0 } } }),
    });
    await page.evaluate((params) => window.__zhfTest.go('results', params), {
      ...resultOf(1),
      awarded: ['clean', 'oxerPro', 'comboPro'],
      newHorses: [2, 5],
    });
    await page.locator('.panel-results').waitFor();
    // the new elements are really there, so the fit below covers them
    await expect(page.locator('[data-result="badges"]')).toBeVisible();
    await expect(page.locator('[data-result="newHorses"] .new-horse')).toHaveCount(2);
    await expect(page.locator('.panel-results [data-action="toStable"]')).toBeVisible();
    expectFits(await fitOf(page, '.panel-results [data-action]'), 'results');
    expect(await noScroll(page, '.panel-results')).toBe(true);
    await page.evaluate(() => window.__zhfTest.go('menu'));
    await startFreeRide(page);
    await page.keyboard.press('Escape');
    await page.locator('[data-overlay="pause"]').waitFor();
    expectFits(await fitOf(page, '[data-overlay="pause"] [data-action]'), 'pause');
    expect(await noScroll(page, '[data-overlay="pause"]')).toBe(true);
  });

  for (const box of [1, 3]) {
    // Browser only: layout and hit areas of the stable views at 568 x 320 in the real page; the
    // computed layout is proven in stable-layout.test.js.
    test(`stable at 568 x 320, ${box === 1 ? 'horse' : 'pony'}: buttons, body spots, the selections, the ride choice, the aisle and the editor`, async ({
      page,
      browserName,
    }) => {
      test.setTimeout(420_000);
      await openClose(page, browserName, needy({ selectedBox: box }));
      let s = await snap(page);
      expect(s.box).toBe(box);
      for (const b of s.buttons) {
        expect(rectInside(b.rect, 568, 320), b.id).toBe(true);
        expect(b.rect.width, `${b.id} width`).toBeGreaterThanOrEqual(44);
        expect(b.rect.height, `${b.id} height`).toBeGreaterThanOrEqual(44);
      }
      // the four selections ("Pet" is an action, not a selection): their buttons are in the window and the places (mouth, trough, spots) are free
      for (const [button, selection] of [
        ['feed', 'feed'],
        ['groom', 'groom'],
        ['box', 'box'],
        ['afterRide', 'afterRide'],
      ]) {
        await press(page, button);
        await selectionIs(page, selection);
        await settled(page);
        s = await snap(page);
        for (const b of s.buttons)
          expect(rectInside(b.rect, 568, 320), `${selection} ${b.id}`).toBe(true);
        if (selection === 'groom') {
          // the 14 body spots: every one is in the window and no button covers it
          const spots = Object.entries(s.spots ?? {});
          expect(spots.length).toBe(14);
          for (const [name, point] of spots) {
            expect(point, `spot ${name} is in view`).not.toBeNull();
            expect(point.x >= 0 && point.x <= 568 && point.y >= 0 && point.y <= 320, name).toBe(
              true,
            );
            const covered = await page.evaluate(
              ({ x, y }) =>
                document.elementFromPoint(x, y)?.closest('[data-stable-button]') !== null,
              point,
            );
            expect(covered, `spot ${name} is not covered by a button`).toBe(false);
          }
        }
        if (selection === 'feed') {
          for (const name of ['manger', 'trough', 'mouth']) {
            const point = s.anchors[name];
            expect(point, `anchor ${name}`).toBeTruthy();
            expect(point.x >= 0 && point.x <= 568 && point.y >= 0 && point.y <= 320, name).toBe(
              true,
            );
          }
          // no button covers the manger or the trough
          for (const name of ['manger', 'trough']) {
            expect(
              await freeOfButtons(page, s.anchors[name]),
              `anchor ${name} is free of buttons`,
            ).toBe(true);
          }
        }
        await page.keyboard.press('Escape');
        await selectionIs(page, null);
        await settled(page);
      }
      // the ride choice
      await press(page, 'ride');
      await viewIs(page, 'rideChoice');
      await settled(page);
      expectFits(await fitOf(page, '[data-screen="stable"] [data-stable-button]'), 'ride choice');
      await press(page, 'back');
      await viewIs(page, 'close');
      // the aisle
      await press(page, 'back');
      await viewIs(page, 'aisle');
      await settled(page);
      expectFits(await fitOf(page, '[data-screen="stable"] [data-stable-button]'), 'aisle');
      await intoClose(page);
      // the editor
      await press(page, 'looks');
      await viewIs(page, 'editor');
      await settled(page);
      // "Back" / "Next", the name field and the arrows fit; only the list of the choices may scroll
      expectFits(await fitOf(page, '[data-screen="stable"] button:not(.btn-choice)'), 'editor');
      const choices = await fitOf(page, '[data-screen="stable"] .btn-choice');
      expect(choices.length, 'editor has choice buttons').toBeGreaterThan(0);
      for (const choice of choices) expect(choice.big, `choice ${choice.name} is 44 px`).toBe(true);
    });
  }

  // Browser only: layout of the tips and of the lost-picture note at 568 x 320 in the real page.
  test('tips and the lost-picture note at 568 x 320 fit the window', async ({
    page,
    browserName,
  }) => {
    test.setTimeout(300_000);
    await openGameMenu(page, test, browserName, {
      save: needy({ settings: { stableHelpSeen: false } }),
    });
    await page.locator('[data-entry="stable"]').click();
    await viewIs(page, 'help');
    await settled(page);
    expectFits(await fitOf(page, '.stable-help [data-action]'), 'tips');
    expect(await noScroll(page, '.stable-help')).toBe(true);
    await page.locator('.stable-help [data-action="help-done"]').click();
    await viewIs(page, 'aisle');
    await settled(page);
    expect(await page.evaluate(() => window.__zhfTest.loseContext())).toBe(true);
    const note = page.locator('[data-overlay="stable-lost"]');
    await expect(note).toBeVisible({ timeout: 30_000 });
    const rect = await note.evaluate((el) => el.getBoundingClientRect().toJSON());
    expect(rectInside(rect, 568, 320)).toBe(true);
    await page.evaluate(() => window.__zhfTest.restoreContext());
  });
});

// --- part 7: the pictures of the tour --------------------------------------------------------------

const LEVELS = ['low', 'medium', 'high'];
const HARNESS_ROOT = '.stable-harness';
const PONY_BOXES = [3, 6, 8]; // the example roster of the test page (render-harness.js)

const tourState = (page) =>
  page.evaluate(
    (selector) => JSON.parse(document.querySelector(selector).dataset.state),
    HARNESS_ROOT,
  );

/** Moves the stepwise tour to its next step and waits until that step is shown and settled. */
async function tourTo(page, step) {
  await page.evaluate(() => document.dispatchEvent(new Event('zhf-harness-next')));
  await page.waitForFunction(
    ([selector, name]) => {
      const el = document.querySelector(selector);
      return el?.dataset.step === name && el.dataset.settled === 'true';
    },
    [HARNESS_ROOT, step],
    { polling: 100, timeout: 300_000 },
  );
  // the state is written in the frame that reported the settling
  await page.waitForFunction(
    ([selector, name]) => JSON.parse(document.querySelector(selector).dataset.state).step === name,
    [HARNESS_ROOT, step],
    { polling: 100, timeout: 60_000 },
  );
  return tourState(page);
}

test.describe('visual tour', () => {
  for (const level of LEVELS) {
    // Browser only: the pictures and the world boxes of the skinned horses, the camera and the
    // front of the boxes come from the real WebGL scene; render-harness-screen.test.js proves the
    // states on a fake renderer.
    test(`visual tour on ${level}: the tour of the test page, with a picture per step`, async ({
      page,
      browserName,
    }, testInfo) => {
      test.setTimeout(900_000);
      const watch = watchPage(page);
      await page.goto(`./?testhooks&harness=stable&level=${level}&stepwise`);
      await webglOrSkip(page, test, browserName);
      await page.locator(HARNESS_ROOT).waitFor({ state: 'attached' });
      const steps = [];
      for (const [index, step] of HARNESS_STEPS.entries()) {
        let state;
        if (index === 0) {
          await page.waitForFunction(
            (selector) => {
              const el = document.querySelector(selector);
              return el?.dataset.step === 'aisle-1' && el.dataset.settled === 'true';
            },
            HARNESS_ROOT,
            { polling: 100, timeout: 300_000 },
          );
          state = await tourState(page);
        } else {
          state = await tourTo(page, step);
        }
        steps.push(state.step);
        await testInfo.attach(`${level}-${String(index).padStart(2, '0')}-${state.step}`, {
          body: await page.screenshot(),
          contentType: 'image/png',
        });
        const horses = state.scene.horses;
        // V2: every horse stays inside its box (the sides, the depth and the height)
        for (const [box, horse] of Object.entries(horses)) {
          const { min, max } = horse.bounds;
          const inner = state.inner[box];
          for (const axis of [0, 1, 2]) {
            expect(min[axis], `${step} box ${box} min ${axis}`).toBeGreaterThanOrEqual(
              inner.min[axis] - BOUNDS_SLACK,
            );
            expect(max[axis], `${step} box ${box} max ${axis}`).toBeLessThanOrEqual(
              inner.max[axis] + BOUNDS_SLACK,
            );
          }
          // V5: the tier follows the level (the horse in front of the camera is full everywhere)
          const inFront = Number(box) === state.box;
          const expected = level === 'high' || inFront ? 'full' : 'calm';
          expect(horse.tier, `${step} box ${box} tier`).toBe(expected);
          expect(horse.size, `${step} box ${box} size`).toBe(
            PONY_BOXES.includes(Number(box)) ? 'pony' : 'horse',
          );
        }
        // V2: a pony stands lower than every horse of the roster
        if (step === 'aisle-1') {
          const ponyTop = Math.max(...PONY_BOXES.map((b) => horses[b].bounds.max[1]));
          const horseTop = Math.min(
            ...Object.keys(horses)
              .map(Number)
              .filter((b) => !PONY_BOXES.includes(b))
              .map((b) => horses[b].bounds.max[1]),
          );
          expect(ponyTop, 'the ponies are lower than the horses').toBeLessThan(horseTop);
        }
        // V6: the front of the box in the close view is open, in the aisle every front is shown
        const closeView = /^(close|saddle|unsaddle|groom|drywalk|wash|dry)-/.test(step);
        if (closeView) expect(state.fronts[state.box], `${step} front`).toBe(false);
        else
          for (const shown of Object.values(state.fronts))
            expect(shown, `${step} fronts`).toBe(true);
        // V9: the blanket of box 3 shows on every level until the horse is saddled
        if (['aisle-1', 'aisle-3', 'close-2', 'close-3'].includes(step)) {
          expect(horses[3].blanketVisible, `${step} blanket`).toBe(true);
        }
        if (step === 'saddle-3') expect(horses[3].blanketVisible).toBe(false);
        // V4: the three states of the box, each in a close view without the front (the pictures show them)
        const STATES = { 'close-2': 'dirty', 'close-3': 'clean', 'close-4': 'mucked' };
        if (STATES[step]) {
          expect(state.scene.boxes[state.box].state, `${step} box state`).toBe(STATES[step]);
        }
      }
      expect(steps).toEqual([...HARNESS_STEPS]);
      expect(watch.errors).toEqual([]);
    });
  }
});
