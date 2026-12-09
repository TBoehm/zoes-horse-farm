// STA-019 in the browser: grooming with six tools (docs/specs/pferdestall/STA-019-putzen.md). Only
// what no unit test can prove stays here (real WebGL picture, laid-out px, real input devices,
// reload, the screens end to end); each test says why. The rules, states of the buttons, strokes
// of a tap, the hoof, the blanket, sounds and texts are unit-tested in selections/groom.test.js,
// domain/stable/care.test.js, stable-service.test.js and the files named there. The tests read the
// screen through `__zhfTest.stable()` and `__zhfTest.store('stable')` and wait for `settled`.
// Chromium only (WebGL, CDP touch). The tablet (1024 x 768, touch) is the target device; 568 x 320
// is the phone that must keep working.
import { expect, test } from '@playwright/test';
import { TUNING } from '../../src/domain/sim/tuning.js';
import { SPOTS, TOOL_SPOTS, TOOLS } from '../../src/domain/stable/grooming.js';
import { freshGrooming } from '../../src/domain/stable/horse-record.js';
import { createFinger, openGame, sfxCounts, storeSection, watchPage } from './helpers.js';

/**
 * Records in the page, for every press, whether the symbol of the game still strokes (`ghostBusy`)
 * before the game handles the press (capture phase) and after it did (bubble phase on the window,
 * which comes last). Both are read inside the same event, so the delay of the test's own calls never
 * counts. Read the record with `window.__zhfPresses`.
 */
const watchPresses = (page) =>
  page.evaluate(() => {
    const log = [];
    window.__zhfPresses = log;
    const busy = () => window.__zhfTest.stable().ghostBusy;
    window.addEventListener('pointerdown', () => log.push({ before: busy(), after: null }), true);
    window.addEventListener('pointerdown', () => (log[log.length - 1].after = busy()));
  });

test.skip(({ browserName }) => browserName !== 'chromium', 'WebGL, CDP touch');

const WAIT = { polling: 100, timeout: 150_000 };
const STROKES = TUNING.stable.strokesPerSpot;
const PAIRS = TOOLS.flatMap((tool) => TOOL_SPOTS[tool].map((spot) => ({ tool, spot })));

/**
 * Box 1 "Blitz" with the given progress (`grooming`: an object or null for a clean horse), box 3 a
 * pony that is not groomed at all. Only grooming is open unless `needs` says more; the display
 * values keep the game at the slowest software rendering of the container fair.
 */
function saveOf({ grooming = freshGrooming(), needs = {}, blanket = false, settings = {} } = {}) {
  return {
    version: 2,
    stable: {
      horses: {
        1: {
          name: 'Blitz',
          coat: 'bay',
          marking: 'star',
          blanket,
          needs: { hunger: false, thirst: false, sweaty: false, ...needs, grooming },
        },
        3: {
          name: 'Sturm',
          size: 'pony',
          needs: { hunger: false, thirst: false, sweaty: false, grooming: freshGrooming() },
        },
      },
      selectedBox: 1,
      caredCount: 0,
      metBoxes: [3],
      nameAnswered: true,
    },
    settings: {
      lang: 'en',
      stableHelpSeen: true,
      graphicsAuto: false,
      graphicsLevel: 'low',
      ...settings,
    },
  };
}

const snap = (page) => page.evaluate(() => window.__zhfTest.stable());
const settled = (page) =>
  page.waitForFunction(() => window.__zhfTest.stable()?.settled === true, null, WAIT);
const viewIs = (page, view) =>
  page.waitForFunction((v) => window.__zhfTest.stable()?.view === v, view, WAIT);
const selectionIs = (page, name) =>
  page.waitForFunction((n) => window.__zhfTest.stable()?.selection === n, name, WAIT);
const heldIs = (page, item) =>
  page.waitForFunction((i) => window.__zhfTest.stable()?.held === i, item, WAIT);
const boxIs = (page, box) =>
  page.waitForFunction((b) => window.__zhfTest.stable()?.box === b, box, WAIT);
const press = (page, id) => page.locator(`[data-stable-button="${id}"]`).click();
const btn = (page, id) => page.locator(`[data-stable-button="${id}"]`);
const ghost = (page) => page.locator('.stable-ghost');
const sfx = async (page, name) => (await sfxCounts(page))[name] ?? 0;
const centreOf = (box) => ({ x: box.x + box.width / 2, y: box.y + box.height / 2 });
const button = (s, id) => s.buttons.find((b) => b.id === id);
const horseOf = async (page, box = 1) => (await snap(page)).horses.find((h) => h.box === box);
const stored = async (page, box = 1) => (await storeSection(page, 'stable')).horses[box];
/** The strokes saved for a pair (all done counts as the full number; a clean horse is done). */
const strokesOf = async (page, tool, spot, box = 1) => {
  const grooming = (await stored(page, box)).needs.grooming;
  return grooming === null ? STROKES : (grooming[tool]?.[spot] ?? 0);
};
const overlaps = (a, b) =>
  a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;
/** The distance between two rects (0 when they touch or overlap). */
const rectGap = (a, b) =>
  Math.hypot(
    Math.max(0, a.x - (b.x + b.width), b.x - (a.x + a.width)),
    Math.max(0, a.y - (b.y + b.height), b.y - (a.y + a.height)),
  );
const contains = (rect, p) =>
  p.x >= rect.x && p.x <= rect.x + rect.width && p.y >= rect.y && p.y <= rect.y + rect.height;
const inWindow = (rect, width, height) =>
  rect.x >= -0.5 &&
  rect.y >= -0.5 &&
  rect.x + rect.width <= width + 0.5 &&
  rect.y + rect.height <= height + 0.5;
const marks = (page) =>
  page.locator('.stable-slot-strip [data-stable-button]').evaluateAll((els) =>
    Object.fromEntries(
      els.map((el) => [
        el.dataset.stableButton,
        {
          pressed: el.getAttribute('aria-pressed'),
          suggested: el.dataset.suggested,
          done: el.dataset.done,
        },
      ]),
    ),
  );

async function openStable(page, save = saveOf()) {
  await openGame(page, { save, lang: 'en' });
  await page.locator('[data-screen="menu"]').waitFor();
  await page.locator('[data-entry="stable"]').click();
  await settled(page);
}

async function openClose(page) {
  const s = await snap(page);
  const mid = s.anchors.board;
  const x = mid.reduce((sum, p) => sum + p.x, 0) / mid.length;
  const y = mid.reduce((sum, p) => sum + p.y, 0) / mid.length;
  await page.mouse.click(x, y + 40);
  await viewIs(page, 'close');
  await settled(page);
}

async function openGroom(page) {
  await press(page, 'groom');
  await selectionIs(page, 'groom');
  await settled(page);
}

async function startGroom(page, save) {
  await openStable(page, save);
  await openClose(page);
  await openGroom(page);
}

async function chooseTool(page, tool) {
  await press(page, tool);
  await heldIs(page, tool);
}

const spotAt = async (page, spot) => {
  const p = (await snap(page)).spots[spot];
  expect(p, `${spot} is in view`).not.toBeNull();
  return p;
};
/** A tap with the mouse on the spot (a fresh point: the tail swings, a lifted hoof moves). */
async function tapSpot(page, spot) {
  const p = await spotAt(page, spot);
  await page.mouse.click(p.x, p.y);
}

/** The path (CSS px) of one stroke: the touch slop of the stage times the tuned share. */
const strokeLength = (page) =>
  page.evaluate((share) => {
    const r = document.querySelector('.stable-stage').getBoundingClientRect();
    return share * Math.min(r.width, r.height);
  }, TUNING.stable.strokeMinTravel);

const AMPLITUDE = 8;
/** The points of a wipe over `p` that is `strokes` strokes and half a stroke long. */
async function wipePoints(page, p, strokes) {
  const length = await strokeLength(page);
  const count = Math.max(
    2,
    Math.round(((strokes + 0.5) * length - AMPLITUDE) / (2 * AMPLITUDE)) + 1,
  );
  return Array.from({ length: count }, (_, i) => ({
    x: p.x + (i % 2 === 0 ? AMPLITUDE : -AMPLITUDE),
    y: p.y,
  }));
}

/** Wipes with the pressed mouse over `p`; counts `strokes` strokes of the gesture. */
async function wipe(page, p, strokes = 1) {
  const points = await wipePoints(page, p, strokes);
  await page.mouse.move(p.x, p.y);
  await page.mouse.down();
  for (const q of points) await page.mouse.move(q.x, q.y);
  await page.mouse.up();
}

/** Wipes with a finger over `p` after the finger went down at `from` (a button or the picture). */
async function fingerWipe(page, finger, from, p, strokes = 1) {
  const points = await wipePoints(page, p, strokes);
  await finger.down(from.x, from.y);
  for (let i = 1; i <= 8; i++) {
    await finger.move(from.x + ((p.x - from.x) * i) / 8, from.y + ((p.y - from.y) * i) / 8);
  }
  for (const q of points) await finger.move(q.x, q.y);
  await finger.up();
}

/** Wipes over the spot until the save has `want` strokes there (a miss is tried again, then clicked). */
async function wipeUntil(page, tool, spot, want = STROKES) {
  for (let attempt = 0; attempt < 6; attempt++) {
    const have = await strokesOf(page, tool, spot);
    if (have >= want) return;
    // a thin or half hidden spot (the far leg) may not take a wipe: a click does the whole spot
    if (attempt >= 2) await tapSpot(page, spot);
    else await wipe(page, await spotAt(page, spot), want - have);
  }
  expect(await strokesOf(page, tool, spot), `${tool} on ${spot}`).toBeGreaterThanOrEqual(want);
}

const noScrollOrZoom = (page) =>
  page.evaluate(() => ({
    x: window.scrollX,
    y: window.scrollY,
    scale: window.visualViewport.scale,
    selected: String(window.getSelection()),
  }));

// --- tablet ------------------------------------------------------------------------------------

test.describe('grooming on the tablet', () => {
  test.use({ viewport: { width: 1024, height: 768 }, hasTouch: true });

  // Why a browser test: a unit test cannot measure the laid-out px of the real CSS (sizes, gaps,
  // the order of the buttons on screen) and cannot deliver a real Escape key to the screen.
  // Everything else about the buttons (available, order, nothing chosen, marks, texts, Back) is
  // proven in selections/groom.test.js, stable-hud.test.js and stable-flow.test.js.
  test('buttons: sizes, gaps and places at 1024 x 768; Escape closes the selection', async ({
    page,
  }) => {
    test.setTimeout(240_000);
    const watch = watchPage(page);
    await startGroom(page);
    const s = await snap(page);
    const byPlace = (a, b) => a.rect.y - b.rect.y || a.rect.x - b.rect.x;
    expect(
      s.buttons
        .filter((b) => TOOLS.includes(b.id))
        .sort(byPlace)
        .map((b) => b.id),
      'the tools sit in the order of TOOLS',
    ).toEqual(TOOLS);
    // sizes: six tools of at least 64 x 64 with room between them, "Back" at least 44 x 44
    const tools = s.buttons.filter((b) => TOOLS.includes(b.id));
    expect(tools).toHaveLength(TOOLS.length);
    for (const b of tools) {
      expect(b.rect.width, b.id).toBeGreaterThanOrEqual(64);
      expect(b.rect.height, b.id).toBeGreaterThanOrEqual(64);
    }
    for (let i = 0; i < s.buttons.length; i++) {
      for (let j = i + 1; j < s.buttons.length; j++) {
        expect(
          overlaps(s.buttons[i].rect, s.buttons[j].rect),
          `${s.buttons[i].id} / ${s.buttons[j].id}`,
        ).toBe(false);
        expect(
          rectGap(s.buttons[i].rect, s.buttons[j].rect),
          `${s.buttons[i].id} / ${s.buttons[j].id} do not touch`,
        ).toBeGreaterThan(0);
      }
    }
    expect(button(s, 'back').rect.width).toBeGreaterThanOrEqual(44);
    expect(button(s, 'back').rect.height).toBeGreaterThanOrEqual(44);
    // Escape from the real keyboard closes the selection and puts the hand back
    await chooseTool(page, 'body');
    await page.keyboard.press('Escape');
    await selectionIs(page, null);
    expect((await snap(page)).held).toBe('hand');
    expect(watch.errors).toEqual([]);
  });

  // Why a browser test: the press of a real touch in the picture, as the browser delivers it while
  // the symbol of the game still strokes, must end the strokes within the same pointerdown. The
  // cancel lives in the pointer handler of stable-screen.js (no unit harness, it needs the WebGL
  // engine). Tool change and Back are proven in groom.test.js and stable-flow.test.js.
  test('a drag in the picture ends the strokes of the game at once; the spot stays done', async ({
    page,
  }) => {
    test.setTimeout(240_000);
    const watch = watchPage(page);
    await startGroom(page);
    await chooseTool(page, 'curry');
    const p = await spotAt(page, 'neckShoulder');
    // the tap and the press are two touches of one finger that follow each other at once, so
    // that the strokes of the game surely still run at the press
    const finger = await createFinger(page);
    await watchPresses(page);
    await finger.down(p.x, p.y);
    await finger.up();
    await finger.down(p.x + 30, p.y + 30);
    const presses = await page.evaluate(() => window.__zhfPresses);
    expect(presses, 'a tap and a press').toHaveLength(2);
    expect(presses[1].before, 'drag: the game still strokes at the press').toBe(true);
    expect(presses[1].after, 'drag: the press ended the strokes of the game at once').toBe(false);
    for (let i = 1; i <= 4; i++) await finger.move(p.x + 30 + i * 12, p.y + 30);
    await finger.up();
    await settled(page);
    expect(await strokesOf(page, 'curry', 'neckShoulder'), 'drag: stays done').toBe(STROKES);
    expect(watch.errors).toEqual([]);
  });

  // Why a browser test: real mouse and CDP touch input from a DOM button into the WebGL stage
  // (pointer capture, the move across elements) and the page's real scroll position, zoom scale
  // and text selection after a finger drag; whether the browser scrolls or zooms cannot be
  // proven in jsdom (pointer-surface.test.js and stroke-gesture.test.js cover the messages).

  test('a drag from a button chooses the tool and strokes; with a finger nothing scrolls or zooms', async ({
    page,
  }) => {
    test.setTimeout(240_000);
    const watch = watchPage(page);
    await startGroom(page);
    // mouse: press on the button, drag into the picture
    const b = centreOf(await btn(page, 'curry').boundingBox());
    const p = await spotAt(page, 'backBelly');
    await page.mouse.move(b.x, b.y);
    await page.mouse.down();
    await page.mouse.move(p.x, p.y, { steps: 8 });
    expect((await snap(page)).held).toBe('curry');
    for (const q of await wipePoints(page, p, 1)) await page.mouse.move(q.x, q.y);
    await page.mouse.up();
    await settled(page);
    expect(await strokesOf(page, 'curry', 'backBelly')).toBeGreaterThanOrEqual(1);
    // a finger from the button of the body brush to the croup, then wiping in the picture
    const finger = await createFinger(page);
    const c = centreOf(await btn(page, 'body').boundingBox());
    await fingerWipe(page, finger, c, await spotAt(page, 'croup'), 1);
    await heldIs(page, 'body');
    await settled(page);
    expect(await strokesOf(page, 'body', 'croup')).toBeGreaterThanOrEqual(1);
    expect(await noScrollOrZoom(page)).toEqual({ x: 0, y: 0, scale: 1, selected: '' });
    // a finger wiping in the picture with the chosen tool
    const q = await spotAt(page, 'neckShoulder');
    await fingerWipe(page, finger, q, q, 1);
    await settled(page);
    expect(await strokesOf(page, 'body', 'neckShoulder')).toBeGreaterThanOrEqual(1);
    expect(await noScrollOrZoom(page)).toEqual({ x: 0, y: 0, scale: 1, selected: '' });
    expect(watch.errors).toEqual([]);
  });

  // Why a browser test: the real skinned horse lifts the hoof over frames of the game clock; the
  // projected spot of the hoof and the laid-out box of the symbol need the real browser and
  // WebGL (the logic is in groom.test.js 'the symbol on a hoof follows the spot of the hoof').

  test('the hoof pick: the symbol of the game follows the lifted hoof', async ({ page }) => {
    test.setTimeout(300_000);
    const watch = watchPage(page);
    await startGroom(page);
    await chooseTool(page, 'hoofPick');
    const reach = 0.06 * 768 + 4;
    const p = await spotAt(page, 'hoofFL');
    await page.touchscreen.tap(p.x, p.y);
    await ghost(page).waitFor({ state: 'visible' });
    await page.waitForFunction(
      () => window.__zhfTest.stable()?.horses.find((h) => h.box === 1)?.hoof === 'hoofFL',
      null,
      WAIT,
    );
    // the hoof lifts over some frames of the game clock, which can lag on a slow machine
    await expect
      .poll(async () => (await spotAt(page, 'hoofFL')).y, { ...WAIT, message: 'the hoof is up' })
      .toBeLessThan(p.y);
    // The symbol searches the hoof point only every 4th frame (groom.js), so it trails the hoof
    // while the hoof rises; on a slow machine 4 frames are a lot of game time. It is measured
    // once the hoof rests up (the lift takes 0.7 s of game time, the 3 strokes 1.35 s): every
    // frame in the browser, the symbol and the hoof read in the same frame.
    const samples = await page.evaluate(
      () =>
        new Promise((resolve) => {
          const out = [];
          let lastY = null;
          let still = 0;
          const tick = () => {
            const el = document.querySelector('.stable-ghost');
            const r = el?.getBoundingClientRect();
            const shown = el && !el.hidden && r.width > 0;
            const at = window.__zhfTest.stable()?.spots?.hoofFL ?? null;
            if (!shown || at === null || out.length >= 4) {
              resolve({ out, shown: Boolean(shown), at });
              return;
            }
            still = lastY !== null && Math.abs(at.y - lastY) < 0.5 ? still + 1 : 0;
            lastY = at.y;
            if (still >= 2)
              out.push(Math.hypot(r.x + r.width / 2 - at.x, r.y + r.height / 2 - at.y));
            requestAnimationFrame(tick);
          };
          requestAnimationFrame(tick);
        }),
    );
    expect(samples.out.length, 'the symbol was seen at work at the raised hoof').toBeGreaterThan(0);
    for (const d of samples.out) expect(d, 'the pick works at the hoof').toBeLessThanOrEqual(reach);
    await settled(page);
    expect(watch.errors).toEqual([]);
  });

  // Why a browser test: the measured run (AK "Dauer, Teil 2"): every one of the 17 pairs tapped
  // at its projected spot in the real 3D close view, with the play time of the real game clock.
  // It is also the only end-to-end proof that the composed screen plays the care sounds through
  // the real audio service and that the real save counts the cared-for horse.

  test('the whole job by tapping takes at most 60 seconds, the horse is clean at the end', async ({
    page,
  }) => {
    test.setTimeout(300_000);
    const watch = watchPage(page);
    await startGroom(page);
    await expect(page.locator('[data-need="grooming"]')).toHaveCount(1);
    expect((await horseOf(page)).dirt).toBeGreaterThan(0);
    // the budget is play time (game clock): on a slow machine (software WebGL in CI) the game clock
    // lags the wall clock and the test's own reads add wall time a child does not spend
    const playTime = async () => (await page.evaluate(() => window.__zhfTest.scene())).seconds;
    const start = await playTime();
    expect((await storeSection(page, 'stable')).caredCount).toBe(0);
    const heard = {};
    for (const name of ['brush', 'dirtFall', 'snort', 'whinny'])
      heard[name] = await sfx(page, name);
    for (const tool of TOOLS) {
      await chooseTool(page, tool);
      const spots = TOOL_SPOTS[tool];
      for (const spot of spots) {
        await tapSpot(page, spot);
        await settled(page);
        // the tail swings away under a slow frame rate: like a child, tap again once on a miss
        if ((await strokesOf(page, tool, spot)) < STROKES) {
          await tapSpot(page, spot);
          await settled(page);
        }
      }
    }
    const seconds = (await playTime()) - start;
    expect(seconds, 'seconds of play time of the whole job by tapping').toBeGreaterThan(0);
    expect(seconds, 'seconds of play time of the whole job by tapping').toBeLessThanOrEqual(60);
    test.info().annotations.push({ type: 'tap-run-seconds', description: String(seconds) });
    expect((await stored(page)).needs.grooming).toBeNull();
    expect((await horseOf(page)).dirt).toBe(0);
    await expect(page.locator('[data-need="grooming"]')).toHaveCount(0);
    // the care sounds went through the real audio service; the last need counts the horse once
    for (const name of ['brush', 'dirtFall', 'snort', 'whinny']) {
      expect(await sfx(page, name), `${name} was heard`).toBeGreaterThan(heard[name]);
    }
    expect((await storeSection(page, 'stable')).caredCount).toBe(1);
    expect(watch.errors).toEqual([]);
  });

  // Why a browser test: real mouse input only (clicks and wipes measured against the real stage
  // size) over the real 3D horse; picking the moving mesh under a real pointer cannot be proven
  // in jsdom.

  test('on a PC: the whole job with the mouse only (clicks and strokes) ends with a clean horse', async ({
    page,
  }) => {
    test.setTimeout(600_000);
    const watch = watchPage(page);
    await startGroom(page);
    for (const tool of TOOLS) {
      await chooseTool(page, tool);
      for (const spot of TOOL_SPOTS[tool]) {
        if (spot.startsWith('hoof')) await tapSpot(page, spot);
        else await wipeUntil(page, tool, spot);
      }
      await settled(page);
    }
    for (let attempt = 0; attempt < 3 && (await stored(page)).needs.grooming !== null; attempt++) {
      for (const { tool, spot } of PAIRS) {
        if ((await strokesOf(page, tool, spot)) >= STROKES) continue;
        await chooseTool(page, tool);
        await wipeUntil(page, tool, spot);
      }
      await settled(page);
    }
    expect((await stored(page)).needs.grooming).toBeNull();
    expect((await horseOf(page)).dirt).toBe(0);
    expect(watch.errors).toEqual([]);
  });

  // Why a browser test: save and reload in the browser (localStorage, a fresh page, menu ->
  // stable -> close view -> groom).

  test('the state is kept: closing, the aisle and a reload show the same marks, strokes and dirt', async ({
    page,
  }) => {
    test.setTimeout(300_000);
    const watch = watchPage(page);
    await startGroom(page);
    await chooseTool(page, 'curry');
    for (const spot of TOOL_SPOTS.curry) {
      await tapSpot(page, spot);
      await settled(page);
    }
    await chooseTool(page, 'dandy');
    await tapSpot(page, 'legFL');
    await settled(page);
    const marksBefore = await marks(page);
    const dirtBefore = (await horseOf(page)).dirt;
    const savedBefore = (await stored(page)).needs.grooming;
    await press(page, 'back');
    await selectionIs(page, null);
    await press(page, 'back');
    await viewIs(page, 'aisle');
    await settled(page);
    await page.reload();
    await page.locator('[data-screen="menu"]').waitFor();
    await page.locator('[data-entry="stable"]').click();
    await settled(page);
    await openClose(page);
    await openGroom(page);
    const after = await marks(page);
    for (const tool of TOOLS) {
      expect(after[tool].done, `${tool} done`).toBe(marksBefore[tool].done);
      expect(after[tool].suggested, `${tool} suggested`).toBe(marksBefore[tool].suggested);
    }
    expect((await stored(page)).needs.grooming).toEqual(savedBefore);
    expect((await horseOf(page)).dirt).toBeCloseTo(dirtBefore, 5);
    expect(watch.errors).toEqual([]);
  });

  // Why a browser test: stable-screen.js hands the selection the view of the current box (no unit
  // harness, it needs the WebGL engine). The isolation of the store is proven in
  // stable-service.test.js 'grooming one horse leaves the grooming of another horse unchanged'.
  test('each horse has its own state: box 3 shows its own marks after box 1 was groomed', async ({
    page,
  }) => {
    test.setTimeout(300_000);
    const watch = watchPage(page);
    await startGroom(page);
    await chooseTool(page, 'curry');
    await tapSpot(page, 'neckShoulder');
    await settled(page);
    await press(page, 'back');
    await selectionIs(page, null);
    await press(page, 'next');
    await boxIs(page, 3);
    await settled(page);
    await openGroom(page);
    const state = await marks(page);
    for (const tool of TOOLS) {
      expect(state[tool], tool).toMatchObject({
        pressed: 'false',
        done: 'false',
        suggested: tool === 'curry' ? 'true' : 'false',
      });
    }
    expect((await snap(page)).held).toBe('hand');
    expect(watch.errors).toEqual([]);
  });

  // Why a browser test: the projected points of the 14 spots of the real horse and pony in WebGL
  // compared with the laid-out boxes of the buttons, the name and the needs.

  test('every one of the 14 spots is in view and under no button, in box 1 and in box 3', async ({
    page,
  }) => {
    test.setTimeout(300_000);
    await startGroom(page);
    for (const box of [1, 3]) {
      if (box === 3) {
        await press(page, 'back');
        await selectionIs(page, null);
        await press(page, 'next');
        await boxIs(page, 3);
        await settled(page);
        await openGroom(page);
      }
      const s = await snap(page);
      const covers = s.buttons.map((b) => ({ id: b.id, rect: b.rect }));
      for (const selector of ['.stable-name', '.stable-needs']) {
        const el = page.locator(selector);
        if (await el.isVisible()) covers.push({ id: selector, rect: await el.boundingBox() });
      }
      for (const spot of SPOTS) {
        const p = s.spots[spot];
        expect(p, `box ${box}: ${spot} is there`).not.toBeNull();
        expect(p.visible, `box ${box}: ${spot} is visible`).toBe(true);
        expect(inWindow({ x: p.x, y: p.y, width: 0, height: 0 }, 1024, 768)).toBe(true);
        for (const { id, rect } of covers) {
          expect(contains(rect, p), `box ${box}: ${spot} under ${id}`).toBe(false);
        }
      }
    }
  });
});

// --- phone -------------------------------------------------------------------------------------

test.describe('grooming on a phone (568 x 320)', () => {
  test.use({ viewport: { width: 568, height: 320 } });

  // Why a browser test: the laid-out px at 568 x 320 (inside the window, sizes, overlap, no page
  // scroll) and the projected spots under the buttons need the real CSS and WebGL.
  test('six buttons fit and nothing is covered (568 x 320)', async ({ page }) => {
    test.setTimeout(300_000);
    const watch = watchPage(page);
    await startGroom(page);
    for (const box of [1, 3]) {
      if (box === 3) {
        await press(page, 'back');
        await selectionIs(page, null);
        await press(page, 'next');
        await boxIs(page, 3);
        await settled(page);
        await openGroom(page);
      }
      const s = await snap(page);
      const tools = s.buttons.filter((b) => TOOLS.includes(b.id));
      for (const b of s.buttons) {
        expect(inWindow(b.rect, 568, 320), `box ${box}: ${b.id} inside`).toBe(true);
      }
      for (const b of tools) {
        expect(b.rect.width, b.id).toBeGreaterThanOrEqual(64);
        expect(b.rect.height, b.id).toBeGreaterThanOrEqual(64);
      }
      expect(button(s, 'back').rect.width).toBeGreaterThanOrEqual(44);
      expect(button(s, 'back').rect.height).toBeGreaterThanOrEqual(44);
      for (let i = 0; i < s.buttons.length; i++) {
        for (let j = i + 1; j < s.buttons.length; j++) {
          expect(
            overlaps(s.buttons[i].rect, s.buttons[j].rect),
            `box ${box}: ${s.buttons[i].id} / ${s.buttons[j].id}`,
          ).toBe(false);
        }
      }
      expect(
        await page.evaluate(() => ({
          x: window.scrollX,
          y: window.scrollY,
          wide: document.documentElement.scrollWidth > window.innerWidth,
          tall: document.documentElement.scrollHeight > window.innerHeight,
        })),
      ).toEqual({ x: 0, y: 0, wide: false, tall: false });
      const covers = s.buttons.map((b) => ({ id: b.id, rect: b.rect }));
      for (const selector of ['.stable-name', '.stable-needs']) {
        const el = page.locator(selector);
        if (await el.isVisible()) covers.push({ id: selector, rect: await el.boundingBox() });
      }
      for (const spot of SPOTS) {
        const p = s.spots[spot];
        expect(p?.visible, `box ${box}: ${spot}`).toBe(true);
        for (const { id, rect } of covers) {
          expect(contains(rect, p), `box ${box}: ${spot} under ${id}`).toBe(false);
        }
      }
    }
    expect(watch.errors).toEqual([]);
  });
});
