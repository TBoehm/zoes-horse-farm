// STA-020 in the browser: the selections "Box" (fork, straw) and "After the ride" (walk dry, hose
// down, blanket) of the close view (docs/specs/pferdestall/STA-020-box-nach-dem-ritt.md; the codes
// B*, L*, D*, T* are the criteria of the ticket, in its order). The tests read the screen through
// `__zhfTest.stable()` and wait for `settled`, never for fixed times (exceptions: the windows of
// L8 and L17). Chromium only (WebGL). The tablet (1024 x 768) is the target device; 568 x 320 is the
// phone that must keep working.
import { expect, test } from '@playwright/test';
import { TUNING } from '../../src/domain/sim/tuning.js';
import {
  createFinger,
  openGame,
  setTabHidden,
  sfxCounts,
  startGameClock,
  storeSection,
  watchPage,
} from './helpers.js';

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
const CLEAN = saveOf({ boxState: 'clean' });
const MUCKED = saveOf({ boxState: 'mucked' });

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
const ids = (s) => s.buttons.map((b) => b.id);
/** The buttons of the close view: the seven care and riding buttons, the box keys and "?" (STA-023). */
const CLOSE_IDS = [
  'back',
  'prev',
  'next',
  'feed',
  'groom',
  'pet',
  'box',
  'afterRide',
  'looks',
  'ride',
  'help',
];
const horseOf = (s, box = 1) => s.horses.find((h) => h.box === box);
const boxOf = (s, box = 1) => s.boxes.find((b) => b.box === box);
const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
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

const readTexts = (page) =>
  page.evaluate(() =>
    [...document.querySelectorAll('.stable-slot-strip .stable-btn')].map((b) => b.textContent),
  );

// --- the box on the tablet ---------------------------------------------------------------------

test.describe('the box selection on the tablet', () => {
  test.use({ viewport: { width: 1024, height: 768 }, hasTouch: true });

  test('B1-B4, T2: the box opens with fork and straw, marks the choice and closes again', async ({
    page,
  }) => {
    test.setTimeout(180_000);
    const watch = watchPage(page);
    await openClose(page, NEEDY);
    let s = await snap(page);
    expect(button(s, 'box').disabled).toBe(false);
    expect(button(s, 'afterRide').disabled).toBe(false);
    await openSelection(page, 'box');
    s = await snap(page);
    expect(ids(s).sort()).toEqual(['back', 'fork', 'straw']);
    expect(s.held).toBe('hand');
    // T2: size, distance and look of the buttons
    await expectButtonLayout(page, ['fork', 'straw']);
    // B7: the straw is greyed out in a dirty box
    expect(button(s, 'straw').disabled).toBe(true);
    // B4: the fork is chosen and marked
    await press(page, 'fork');
    await heldIs(page, 'fork');
    const fork = page.locator('[data-stable-button="fork"]');
    await expect(fork).toHaveAttribute('aria-pressed', 'true');
    expect(
      await fork.evaluate((el) => parseFloat(getComputedStyle(el).borderTopWidth)),
    ).toBeGreaterThanOrEqual(4);
    await expect(page.locator('[data-stable-button="straw"]')).toHaveAttribute(
      'aria-pressed',
      'false',
    );
    // B7: a click on the greyed-out straw changes nothing
    await page.locator('[data-stable-button="straw"]').click({ force: true });
    await settled(page);
    expect((await snap(page)).held).toBe('fork');
    // B3: back closes the selection and the hand is held again
    await press(page, 'back');
    await selectionIs(page, null);
    await settled(page);
    expect(await snap(page)).toMatchObject({ view: 'close', held: 'hand' });
    // B3: Escape closes it too
    await openSelection(page, 'box');
    await page.keyboard.press('Escape');
    await selectionIs(page, null);
    await settled(page);
    expect(await snap(page)).toMatchObject({ view: 'close', held: 'hand' });
    expect(watch.errors).toEqual([]);
  });

  test('B5, B6, B7, B15, B16, B18: mucking out, then bedding down, saved at once', async ({
    page,
  }) => {
    test.setTimeout(240_000);
    const watch = watchPage(page);
    await openClose(page, NEEDY);
    await openSelection(page, 'box');
    const before = await snap(page);
    const caredBefore = (await storeSection(page, 'stable')).caredCount;
    // B5: a tap with the fork on the bedding
    await press(page, 'fork');
    await heldIs(page, 'fork');
    {
      // B10: the symbol moves at the spot right after the tap
      const spot = (await snap(page)).anchors.bedding;
      await page.touchscreen.tap(spot.x, spot.y);
      const ghost = await page.evaluate(() => {
        const el = document.querySelector('.stable-ghost');
        const r = el?.getBoundingClientRect();
        return el && !el.hidden ? { item: el.dataset.item, x: r.x + r.width / 2, y: r.y } : null;
      });
      expect(ghost, 'the symbol is shown right after the tap').toMatchObject({ item: 'fork' });
      expect(Math.abs(ghost.x - spot.x), 'the symbol is at the spot').toBeLessThan(150);
      await settled(page);
    }
    let s = await snap(page);
    expect(boxOf(s).state).toBe('mucked');
    expect((await stored(page)).boxState).toBe('mucked');
    // B7: the straw can be chosen now
    expect(button(s, 'straw').disabled).toBe(false);
    // B16: the needs stay as they were
    expect(horseOf(s).open).toEqual(horseOf(before).open);
    expect((await storeSection(page, 'stable')).caredCount).toBe(caredBefore);
    // B18: a reload at once keeps the state
    await reloadIntoClose(page);
    expect(boxOf(await snap(page)).state).toBe('mucked');
    expect((await stored(page)).boxState).toBe('mucked');
    // B6, B15: bedding down gives one straw sound
    await openSelection(page, 'box');
    await press(page, 'straw');
    await heldIs(page, 'straw');
    const straw = await sfx(page, 'straw');
    await tapBedding(page);
    s = await snap(page);
    expect(boxOf(s).state).toBe('clean');
    expect((await stored(page)).boxState).toBe('clean');
    expect((await sfx(page, 'straw')) - straw).toBe(1);
    // B16: bedding down does not touch the needs either
    expect(horseOf(s).open).toEqual(horseOf(before).open);
    expect((await storeSection(page, 'stable')).caredCount).toBe(caredBefore);
    await reloadIntoClose(page);
    expect(boxOf(await snap(page)).state).toBe('clean');
    expect(watch.errors).toEqual([]);
  });

  test('B8: in a tidy box fork and straw answer with a friendly text and change nothing', async ({
    page,
  }) => {
    test.setTimeout(240_000);
    const watch = watchPage(page);
    await openClose(page, CLEAN);
    await openSelection(page, 'box');
    for (const item of ['fork', 'straw']) {
      await press(page, item);
      await heldIs(page, item);
      await tapBedding(page);
      await expect(page.locator('.stable-bubble')).toHaveText('The box is tidy');
      expect(boxOf(await snap(page)).state).toBe('clean');
      expect((await stored(page)).boxState).toBe('clean');
    }
    expect(watch.errors).toEqual([]);
  });

  test('B9: the fork in a mucked-out box says that fresh straw is missing', async ({ page }) => {
    test.setTimeout(240_000);
    const watch = watchPage(page);
    await openClose(page, MUCKED);
    await openSelection(page, 'box');
    await press(page, 'fork');
    await heldIs(page, 'fork');
    await tapBedding(page);
    await expect(page.locator('.stable-bubble')).toHaveText(/straw/i);
    expect(boxOf(await snap(page)).state).toBe('mucked');
    expect((await stored(page)).boxState).toBe('mucked');
    expect(watch.errors).toEqual([]);
  });

  test('B10, B11, B12, B13: a drag from the button works like a tap, the page stays still', async ({
    page,
  }) => {
    test.setTimeout(240_000);
    const watch = watchPage(page);
    await openClose(page, NEEDY);
    await openSelection(page, 'box');
    const finger = await createFinger(page);
    const centre = async (id) => {
      const { rect } = button(await snap(page), id);
      return { x: rect.x + rect.width / 2, y: rect.y + rect.height / 2 };
    };
    // B7: a drag from the greyed-out straw chooses nothing and changes nothing
    const from = await centre('straw');
    const { bedding } = (await snap(page)).anchors;
    await finger.down(from.x, from.y);
    await finger.move(bedding.x, bedding.y);
    await finger.move(bedding.x + 60, bedding.y);
    await finger.up();
    await settled(page);
    expect(await snap(page)).toMatchObject({ held: 'hand' });
    expect(boxOf(await snap(page)).state).toBe('dirty');
    // B10: a drag from the fork chooses it and mucks out on the way over the bedding
    const fork = await centre('fork');
    await finger.down(fork.x, fork.y);
    // B4 on the drag path: the mark follows the pick while the finger is still on the button
    await marked(page, 'fork', true);
    await marked(page, 'straw', false);
    await finger.move(bedding.x - 80, bedding.y);
    for (let i = 0; i < 4; i++) {
      await finger.move(bedding.x + 80, bedding.y + (i % 2) * 8);
      await finger.move(bedding.x - 80, bedding.y - (i % 2) * 8);
    }
    expect(await page.evaluate(() => [window.scrollX, window.scrollY])).toEqual([0, 0]);
    expect(await page.evaluate(() => window.visualViewport.scale)).toBe(1);
    await finger.up();
    await settled(page);
    let s = await snap(page);
    expect(s.held).toBe('fork');
    expect(boxOf(s).state).toBe('mucked');
    expect((await stored(page)).boxState).toBe('mucked');
    // B11, B12: the straw is enabled now; a drag that starts on its button chooses it and beds
    // down on the way over the bedding, and the page neither scrolls nor zooms
    expect(button(s, 'straw').disabled).toBe(false);
    const straw = await centre('straw');
    await finger.down(straw.x, straw.y);
    await marked(page, 'straw', true);
    await marked(page, 'fork', false);
    await finger.move(bedding.x - 80, bedding.y);
    for (let i = 0; i < 4; i++) {
      await finger.move(bedding.x + 80, bedding.y + (i % 2) * 8);
      await finger.move(bedding.x - 80, bedding.y - (i % 2) * 8);
    }
    expect(await page.evaluate(() => [window.scrollX, window.scrollY])).toEqual([0, 0]);
    expect(await page.evaluate(() => window.visualViewport.scale)).toBe(1);
    await finger.up();
    await settled(page);
    s = await snap(page);
    expect(s.held).toBe('straw');
    expect(boxOf(s).state).toBe('clean');
    expect((await stored(page)).boxState).toBe('clean');
    // B4 on the drag path: a drag released away from the bedding leaves the right mark
    const size = page.viewportSize();
    const fork2 = await centre('fork');
    await finger.down(fork2.x, fork2.y);
    await marked(page, 'fork', true);
    await finger.move(size.width / 2, 12);
    await finger.up();
    await settled(page);
    expect((await snap(page)).held).toBe('fork');
    await marked(page, 'fork', true);
    await marked(page, 'straw', false);
    expect(watch.errors).toEqual([]);
  });

  test('B11: with the item already chosen a finger drag on the bedding works', async ({ page }) => {
    test.setTimeout(240_000);
    const watch = watchPage(page);
    await openClose(page, NEEDY);
    await openSelection(page, 'box');
    const finger = await createFinger(page);
    const { bedding } = (await snap(page)).anchors;
    const dragOnBedding = async () => {
      await finger.down(bedding.x - 80, bedding.y);
      for (let i = 0; i < 4; i++) {
        await finger.move(bedding.x + 80, bedding.y + (i % 2) * 8);
        await finger.move(bedding.x - 80, bedding.y - (i % 2) * 8);
      }
      await finger.up();
      await settled(page);
    };
    // the item is chosen with a tap; the press then starts on the bedding, not on a button
    await press(page, 'fork');
    await heldIs(page, 'fork');
    await dragOnBedding();
    expect(boxOf(await snap(page)).state).toBe('mucked');
    expect((await stored(page)).boxState).toBe('mucked');
    await press(page, 'straw');
    await heldIs(page, 'straw');
    await dragOnBedding();
    expect(boxOf(await snap(page)).state).toBe('clean');
    expect((await stored(page)).boxState).toBe('clean');
    expect(watch.errors).toEqual([]);
  });

  test('B11, B14: with the item already chosen a mouse drag on the bedding works', async ({
    page,
  }) => {
    test.setTimeout(240_000);
    const watch = watchPage(page);
    await openClose(page, NEEDY);
    await openSelection(page, 'box');
    const { bedding } = (await snap(page)).anchors;
    const dragOnBedding = async () => {
      await page.mouse.move(bedding.x - 80, bedding.y);
      await page.mouse.down();
      for (let i = 0; i < 4; i++) {
        await page.mouse.move(bedding.x + 80, bedding.y + (i % 2) * 8, { steps: 4 });
        await page.mouse.move(bedding.x - 80, bedding.y - (i % 2) * 8, { steps: 4 });
      }
      await page.mouse.up();
      await settled(page);
    };
    await press(page, 'fork');
    await heldIs(page, 'fork');
    await dragOnBedding();
    expect(boxOf(await snap(page)).state).toBe('mucked');
    await press(page, 'straw');
    await heldIs(page, 'straw');
    await dragOnBedding();
    expect(boxOf(await snap(page)).state).toBe('clean');
    expect((await stored(page)).boxState).toBe('clean');
    expect(watch.errors).toEqual([]);
  });

  test('B13: a second tap right after the first is not lost while the first plays', async ({
    page,
  }) => {
    test.setTimeout(240_000);
    await openClose(page, NEEDY);
    await openSelection(page, 'box');
    await press(page, 'fork');
    await heldIs(page, 'fork');
    const { bedding } = (await snap(page)).anchors;
    // The page itself notes, on the game clock, every press (with the settled flag at that moment)
    // and when the box state becomes "clean", so the delay of the test's own calls never counts.
    await startGameClock(page, TUNING.sim.maxDt);
    await page.evaluate(() => {
      const clock = window.__zhfGameClock;
      const log = { downs: [], changedAt: null, settledAtChange: null };
      window.__zhfSecondTap = log;
      window.addEventListener(
        'pointerdown',
        () => log.downs.push({ t: clock.seconds, settled: window.__zhfTest.stable().settled }),
        true,
      );
      const tick = () => {
        if (log.downs.length >= 2 && log.changedAt === null) {
          const s = window.__zhfTest.stable();
          if (s.boxes.find((b) => b.box === 1)?.state === 'clean') {
            log.changedAt = clock.seconds;
            log.settledAtChange = s.settled;
          }
        }
        requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    });
    // fast taps without any waiting in between: the bedding, the straw, the bedding again, while the
    // symbol and the reaction of the mucking out still play
    const { rect } = button(await snap(page), 'straw');
    const finger = await createFinger(page);
    const tapAt = (x, y) => [finger.down(x, y), finger.up()];
    // the commands are sent together (no round trip in between), the order stays
    await Promise.all([
      ...tapAt(bedding.x, bedding.y),
      ...tapAt(rect.x + rect.width / 2, rect.y + rect.height / 2),
      ...tapAt(bedding.x, bedding.y),
    ]);
    await page.waitForFunction(() => window.__zhfSecondTap.changedAt !== null, null, WAIT);
    const log = await page.evaluate(() => window.__zhfSecondTap);
    const last = log.downs[log.downs.length - 1];
    expect(last.settled, 'the first reaction still played at the second tap').toBe(false);
    expect(log.changedAt - last.t, 'game seconds from the second tap to the change').toBeLessThan(
      0.3,
    );
    expect(log.settledAtChange, 'the box changed before the stable settled').toBe(false);
    await settled(page);
    expect(boxOf(await snap(page)).state).toBe('clean');
    expect((await stored(page)).boxState).toBe('clean');
  });

  for (const [name, save, state] of [
    ['dirty', NEEDY, 'dirty'],
    ['mucked', MUCKED, 'mucked'],
    ['clean', CLEAN, 'clean'],
  ]) {
    test(`B17: the stored box state "${name}" is shown after opening`, async ({ page }) => {
      test.setTimeout(240_000);
      await openClose(page, save);
      expect(boxOf(await snap(page)).state).toBe(state);
    });
  }

  for (const settings of [{ sfxMuted: true }, { sfxVolume: 0 }]) {
    test(`B15: with the sound off (${JSON.stringify(settings)}) the straw makes no sound`, async ({
      page,
    }) => {
      test.setTimeout(240_000);
      await openClose(page, saveOf({ boxState: 'mucked' }, { settings }));
      await openSelection(page, 'box');
      await press(page, 'straw');
      await heldIs(page, 'straw');
      const before = await sfx(page, 'straw');
      await tapBedding(page);
      expect(boxOf(await snap(page)).state).toBe('clean');
      expect(await sfx(page, 'straw')).toBe(before);
    });
  }

  test('T1: the texts of the box in German and English, friendly and without a "!"', async ({
    page,
  }) => {
    test.setTimeout(180_000);
    await openClose(page, NEEDY);
    await openSelection(page, 'box');
    expect((await readTexts(page)).join('|')).toMatch(/Muck out.*Fresh straw/);
    await page.evaluate(() => window.__zhfTest.setLanguage('de'));
    expect((await readTexts(page)).join('|')).toMatch(/Ausmisten.*Einstreuen/);
    await press(page, 'back');
    await selectionIs(page, null);
    await settled(page);
    await openSelection(page, 'afterRide');
    // the German words may carry a soft hyphen to wrap
    expect((await readTexts(page)).join('|').replaceAll('\u00AD', '')).toMatch(
      /Trockenführen.*Abspritzen.*Decke auf/,
    );
    await page.evaluate(() => window.__zhfTest.setLanguage('en'));
    expect((await readTexts(page)).join('|')).toMatch(/Walk dry.*Hose down.*Blanket on/);
  });
});

// --- the box with the mouse -----------------------------------------------------------------------------

test.describe('the box with the mouse', () => {
  test.use({ viewport: { width: 1024, height: 768 } });

  test('B14: clicks with the mouse change the box step by step', async ({ page }) => {
    test.setTimeout(240_000);
    const watch = watchPage(page);
    await openClose(page, NEEDY);
    await openSelection(page, 'box');
    const { bedding } = (await snap(page)).anchors;
    // B5 with the mouse: click the fork, then the bedding: dirty -> mucked
    expect(boxOf(await snap(page)).state).toBe('dirty');
    await press(page, 'fork');
    await heldIs(page, 'fork');
    await marked(page, 'fork', true);
    await page.mouse.click(bedding.x, bedding.y);
    await settled(page);
    expect(boxOf(await snap(page)).state).toBe('mucked');
    expect((await stored(page)).boxState).toBe('mucked');
    // B6 with the mouse: click the straw, then the bedding: mucked -> clean
    await press(page, 'straw');
    await heldIs(page, 'straw');
    await marked(page, 'straw', true);
    await marked(page, 'fork', false);
    await page.mouse.click(bedding.x, bedding.y);
    await settled(page);
    expect(boxOf(await snap(page)).state).toBe('clean');
    expect((await stored(page)).boxState).toBe('clean');
    expect(watch.errors).toEqual([]);
  });

  test('B14: a drag with the mouse from the buttons works like the finger', async ({ page }) => {
    test.setTimeout(240_000);
    const watch = watchPage(page);
    await openClose(page, NEEDY);
    await openSelection(page, 'box');
    const { bedding } = (await snap(page)).anchors;
    const strokeOver = async () => {
      await page.mouse.move(bedding.x - 80, bedding.y, { steps: 10 });
      for (let i = 0; i < 4; i++) {
        await page.mouse.move(bedding.x + 80, bedding.y + (i % 2) * 8, { steps: 6 });
        await page.mouse.move(bedding.x - 80, bedding.y - (i % 2) * 8, { steps: 6 });
      }
    };
    const dragFrom = async (id) => {
      const { rect } = button(await snap(page), id);
      await page.mouse.move(rect.x + rect.width / 2, rect.y + rect.height / 2);
      await page.mouse.down();
      await marked(page, id, true);
      await strokeOver();
      await page.mouse.up();
      await settled(page);
    };
    // B10 with the mouse: a drag that starts on the fork chooses it and mucks out
    await dragFrom('fork');
    expect((await snap(page)).held).toBe('fork');
    expect(boxOf(await snap(page)).state).toBe('mucked');
    // B11 with the mouse: a drag that starts on the straw chooses it and beds down
    await dragFrom('straw');
    await marked(page, 'fork', false);
    expect((await snap(page)).held).toBe('straw');
    expect(boxOf(await snap(page)).state).toBe('clean');
    expect(watch.errors).toEqual([]);
  });
});

// --- after the ride on the tablet ------------------------------------------------------------------

test.describe('after the ride on the tablet', () => {
  test.use({ viewport: { width: 1024, height: 768 }, hasTouch: true });

  test('L1, L2, L3: three buttons, none of them chooses an item, back and Escape close', async ({
    page,
  }) => {
    test.setTimeout(180_000);
    await openClose(page, NEEDY);
    await openSelection(page, 'afterRide');
    let s = await snap(page);
    expect(ids(s).sort()).toEqual(['back', 'blanket', 'dryWalk', 'wash']);
    expect(s.held).toBe('hand');
    await expectButtonLayout(page, ['dryWalk', 'wash', 'blanket']);
    // L2: a tap on the blanket chooses nothing, the hand stays (the run buttons: see the run tests)
    for (let i = 0; i < 2; i++) {
      await press(page, 'blanket');
      await settled(page);
      expect(await snap(page)).toMatchObject({ selection: 'afterRide', held: 'hand' });
    }
    await press(page, 'back');
    await selectionIs(page, null);
    await settled(page);
    await openSelection(page, 'afterRide');
    await page.keyboard.press('Escape');
    await selectionIs(page, null);
    await settled(page);
    s = await snap(page);
    expect(s).toMatchObject({ view: 'close', run: null, held: 'hand' });
    expect(ids(s)).toEqual(CLOSE_IDS);
  });

  for (const kind of ['dryWalk', 'wash']) {
    test(`L4-L7, L10, L12-L14, L18, L22: the run "${kind}" from the tap to the end`, async ({
      page,
    }, testInfo) => {
      test.setTimeout(300_000);
      const watch = watchPage(page);
      await openClose(page, saveOf({ needs: { sweaty: true }, boxState: 'clean' }));
      const size = page.viewportSize();
      await openSelection(page, 'afterRide');
      const water = await sfx(page, 'water');
      const whinny = await sfx(page, 'whinny');
      const cared = (await storeSection(page, 'stable')).caredCount;
      const started = Date.now();
      await press(page, kind);
      // L22, L10: the need is cared for and counted at once
      expect((await storeSection(page, 'stable')).caredCount).toBe(cared + 1);
      expect((await stored(page)).needs.sweaty).toBe(false);
      await runIs(page, kind);
      expect(await sfx(page, 'water'), 'L7: no water straight after the tap').toBe(water);
      // L12: the three buttons are greyed out and a tap does nothing
      let s = await snap(page);
      // L2: the tap on the button did not choose an item while the run is still going
      expect(s.held).toBe('hand');
      for (const id of ['dryWalk', 'wash', 'blanket']) {
        expect(button(s, id).disabled, id).toBe(true);
      }
      await page.locator('[data-stable-button="blanket"]').click({ force: true });
      expect((await stored(page)).blanket).toBe(false);
      // L13: "back" is visible and big enough
      const back = button(s, 'back');
      expect(back, 'back is shown').toBeTruthy();
      expect(back.rect.width).toBeGreaterThanOrEqual(44);
      expect(back.rect.height).toBeGreaterThanOrEqual(44);
      // L5, L6: samples of the run
      let frontAlways = true;
      let mouthIn = 0;
      let samples = 0;
      let waterSeen = false;
      let playTime = null;
      while (true) {
        s = await snap(page);
        if (s.run === null) break;
        samples += 1;
        expect(s.run).toBe(kind);
        if (s.runTime?.kind === kind) playTime = s.runTime;
        // L5: the front of every box is shown while the horse is out
        if (!s.boxes.every((b) => b.front === true)) frontAlways = false;
        if (inWindow(s.anchors.mouth, size)) mouthIn += 1;
        if ((await sfx(page, 'water')) > water) waterSeen = true;
        // L20: no satisfied reaction while the run goes on
        expect(await sfx(page, 'whinny'), 'L20: no whinny during the run').toBe(whinny);
        await wait(250);
      }
      const seconds = (Date.now() - started) / 1000;
      await testInfo.attach(`${kind}-seconds`, { body: JSON.stringify({ seconds, playTime }) });
      // L4: a run of about 15 s of play time (the guide is 10 to 15 s) and it ends by itself. The
      // play time comes from the game clock: on a slow machine (software WebGL in CI) the game clock
      // runs slower than the wall clock, so the wall clock only gives the lower bound.
      expect(playTime, 'the play time of the run was seen').not.toBeNull();
      expect(playTime.of, 'play time of the run in seconds').toBeGreaterThanOrEqual(10);
      // a small allowance for the sum of the path pieces in floating point (15.000000000000002)
      expect(playTime.of, 'play time of the run in seconds').toBeLessThanOrEqual(15 + 1e-6);
      expect(playTime.at, 'the run played to its end').toBeGreaterThanOrEqual(playTime.of - 1);
      expect(seconds, 'duration of the run in seconds').toBeGreaterThanOrEqual(10);
      expect(frontAlways, 'the fronts of all boxes were shown during the run').toBe(true);
      expect(mouthIn / samples, 'the mouth stays in the picture').toBeGreaterThanOrEqual(0.8);
      expect(waterSeen, 'L7: water only with the wash').toBe(kind === 'wash');
      // L20: the satisfied reaction follows the regular end
      await expect.poll(() => sfx(page, 'whinny'), WAIT).toBe(whinny + 1);
      await settled(page);
      // L7: no water after the end
      const after = await sfx(page, 'water');
      await wait(1500);
      expect(await sfx(page, 'water')).toBe(after);
      // L14: the selection closed and the horse is cared for
      s = await snap(page);
      expect(s).toMatchObject({ view: 'close', selection: null, run: null, held: 'hand' });
      expect(ids(s)).toEqual(CLOSE_IDS);
      expect(boxOf(s).front, 'the front of the box is closed again').toBe(false);
      await expect(page.locator('[data-need="sweaty"]')).toHaveCount(0);
      expect(horseOf(s).open).toEqual([]);
      if (kind === 'wash') {
        // L18: the coat is wet, then dries without input
        expect(horseOf(s).wet).toBeGreaterThan(0);
        // drying takes 25 s of the game clock, which lags the wall clock on a slow machine
        await page.waitForFunction(() => window.__zhfTest.stable()?.horses[0]?.wet === 0, null, {
          polling: 500,
          timeout: WAIT.timeout,
        });
      }
      expect(watch.errors).toEqual([]);
    });
  }

  test('L8, L13, L20, L22: "back" during the wash ends the run, the water stops, the horse neighs after', async ({
    page,
  }) => {
    test.setTimeout(300_000);
    const watch = watchPage(page);
    await openClose(page, SWEATY_ONLY);
    await openSelection(page, 'afterRide');
    const whinny = await sfx(page, 'whinny');
    const cared = (await storeSection(page, 'stable')).caredCount;
    await press(page, 'wash');
    await runIs(page, 'wash');
    await expect.poll(() => sfx(page, 'water'), WAIT).toBeGreaterThan(0);
    expect(await sfx(page, 'whinny'), 'L20: no whinny during the run').toBe(whinny);
    // L13: a finger tap on the back button ends the run
    const { rect: backRect } = button(await snap(page), 'back');
    await page.touchscreen.tap(backRect.x + backRect.width / 2, backRect.y + backRect.height / 2);
    await runIs(page, null);
    const mark = await sfx(page, 'water');
    await wait(1000);
    expect(await sfx(page, 'water'), 'the water stopped').toBe(mark);
    // L13: the horse is in the box again, the view is the close view
    const s = await snap(page);
    expect(s).toMatchObject({ view: 'close', selection: null, run: null });
    expect(boxOf(s).front).toBe(false);
    expect(ids(s)).toEqual(CLOSE_IDS); // L14: the seven buttons and the rest are back
    expect(s.held).toBe('hand');
    await expect(page.locator('[data-need="sweaty"]')).toHaveCount(0);
    expect(inWindow(s.anchors.mouth, page.viewportSize())).toBe(true);
    expect((await stored(page)).needs.sweaty).toBe(false);
    // L22: counted exactly once
    expect((await storeSection(page, 'stable')).caredCount).toBe(cared + 1);
    // L20: the satisfied reaction (whinny) only after the run ended
    await expect.poll(() => sfx(page, 'whinny'), WAIT).toBe(whinny + 1);
    await settled(page);
    expect((await storeSection(page, 'stable')).caredCount).toBe(cared + 1);
    expect(watch.errors).toEqual([]);
  });

  test('L13, L20: Escape ends a dry walk and the whinny follows only after it', async ({
    page,
  }) => {
    test.setTimeout(300_000);
    await openClose(page, SWEATY_ONLY);
    await openSelection(page, 'afterRide');
    const whinny = await sfx(page, 'whinny');
    await press(page, 'dryWalk');
    await runIs(page, 'dryWalk');
    expect(await sfx(page, 'whinny')).toBe(whinny);
    await page.keyboard.press('Escape');
    await runIs(page, null);
    await expect.poll(() => sfx(page, 'whinny'), WAIT).toBe(whinny + 1);
    expect(await snap(page)).toMatchObject({ view: 'close', selection: null });
  });

  test('L11: in a horse without needs both runs work and change no counter', async ({ page }) => {
    test.setTimeout(300_000);
    await openClose(page, CLEAN);
    const before = await storeSection(page, 'stable');
    await openSelection(page, 'afterRide');
    await press(page, 'dryWalk');
    await runIs(page, 'dryWalk');
    await runIs(page, null);
    await settled(page);
    await openSelection(page, 'afterRide');
    await press(page, 'wash');
    await runIs(page, 'wash');
    await press(page, 'back');
    await runIs(page, null);
    await settled(page);
    const after = await storeSection(page, 'stable');
    expect(after.caredCount).toBe(before.caredCount);
    expect(horseOf(await snap(page)).open).toEqual([]);
  });

  test('L15: a reload during a run opens the close view again, the need stays cared for', async ({
    page,
  }) => {
    test.setTimeout(300_000);
    await openClose(page, SWEATY_ONLY);
    await openSelection(page, 'afterRide');
    await press(page, 'dryWalk');
    await runIs(page, 'dryWalk');
    await reloadIntoClose(page);
    const s = await snap(page);
    expect(s.run).toBeNull();
    expect(inWindow(s.anchors.mouth, page.viewportSize())).toBe(true);
    expect((await stored(page)).needs.sweaty).toBe(false);
    expect(horseOf(s).open).toEqual([]);
  });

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
    const s = await snap(page);
    expect(s).toMatchObject({ view: 'close', box: 1 });
    // the need stays cared for and the horse stands in its box, the mouth in the picture
    expect((await stored(page)).needs.sweaty).toBe(false);
    expect(horseOf(s).open).toEqual([]);
    expect(inWindow(s.anchors.mouth, page.viewportSize())).toBe(true);
    await expect.poll(() => sfx(page, 'whinny'), WAIT).toBe(whinny + 1);
    expect(watch.errors.filter((e) => !/context/i.test(e))).toEqual([]);
  });

  test('L19: wet fur is dry again after a reload', async ({ page }) => {
    test.setTimeout(300_000);
    await openClose(page, CLEAN);
    await openSelection(page, 'afterRide');
    await press(page, 'wash');
    await runIs(page, 'wash');
    await runIs(page, null);
    await settled(page);
    expect(horseOf(await snap(page)).wet).toBeGreaterThan(0);
    const open = horseOf(await snap(page)).open;
    await reloadIntoClose(page);
    const s = await snap(page);
    expect(horseOf(s).wet).toBe(0);
    expect(horseOf(s).open).toEqual(open);
  });

  test('L17: the run goes on in the background (the clock stops, nothing jumps ahead)', async ({
    page,
  }, testInfo) => {
    test.setTimeout(420_000);
    const durationOf = async (freeze) => {
      await openSelection(page, 'afterRide');
      const started = Date.now();
      await press(page, 'dryWalk');
      await runIs(page, 'dryWalk');
      expect((await snap(page)).run).toBe('dryWalk');
      let jump = null;
      if (freeze) {
        // the page does not draw for 4 s, like a tab in the background: the frame after it must
        // not jump 4 s ahead (the engine limits `dt`); the emulated hidden state sends the events
        await wait(1000);
        const before = (await snap(page)).runTime;
        await setTabHidden(page, true);
        await page.evaluate(() => {
          const start = performance.now();
          while (performance.now() - start < 4000);
        });
        await setTabHidden(page, false);
        const after = (await snap(page)).runTime;
        jump = { before, after };
      }
      await runIs(page, null);
      await settled(page);
      return { seconds: (Date.now() - started) / 1000, jump };
    };
    await openClose(page, saveOf({ needs: {} }));
    const plain = await durationOf(false);
    const frozen = await durationOf(true);
    await testInfo.attach('durations', { body: JSON.stringify({ plain, frozen }) });
    // the play time of the run (game clock) went on by far less than the 4 s of the freeze; the
    // wall clock is not compared, because on a slow machine (software WebGL in CI) it varies by
    // more than the freeze from run to run
    const { before, after } = frozen.jump;
    expect(before?.kind, 'the run was seen before the freeze').toBe('dryWalk');
    expect(after?.kind, 'the run goes on after the freeze').toBe('dryWalk');
    expect(after.at - before.at, 'play time across the 4 s freeze').toBeLessThan(1.5);
    expect(frozen.seconds, 'the frozen run took at least the freeze').toBeGreaterThanOrEqual(4);
  });
});

// --- the blanket on the tablet -----------------------------------------------------------------

test.describe('the blanket on the tablet', () => {
  test.use({ viewport: { width: 1024, height: 768 }, hasTouch: true });

  const label = (page) => page.locator('[data-stable-button="blanket"]').innerText();

  test('D1, D4, D7: the blanket goes on and off, symbol and text show the next tap, saved at once', async ({
    page,
  }) => {
    test.setTimeout(240_000);
    const watch = watchPage(page);
    await openClose(page, CLEAN);
    await openSelection(page, 'afterRide');
    const before = await snap(page);
    expect(await label(page)).toBe('Blanket on');
    await press(page, 'blanket');
    await settled(page);
    expect((await stored(page)).blanket).toBe(true);
    expect(await label(page)).toBe('Blanket off');
    expect(horseOf(await snap(page)).blanketVisible).toBe(true);
    // D7: a reload at once keeps it
    await reloadIntoClose(page);
    expect(horseOf(await snap(page)).blanketVisible).toBe(true);
    await openSelection(page, 'afterRide');
    expect(await label(page)).toBe('Blanket off');
    await press(page, 'blanket');
    await settled(page);
    expect((await stored(page)).blanket).toBe(false);
    expect(await label(page)).toBe('Blanket on');
    await reloadIntoClose(page);
    expect(horseOf(await snap(page)).blanketVisible).toBe(false);
    // D4: no need changed and nothing counted
    const after = await snap(page);
    expect(horseOf(after).open).toEqual(horseOf(before).open);
    expect((await storeSection(page, 'stable')).caredCount).toBe(0);
    expect(watch.errors).toEqual([]);
  });

  for (const graphicsLevel of ['high', 'low']) {
    test(`D2: the blanket of box 3 is seen from box 1 and the aisle (graphicsLevel ${graphicsLevel})`, async ({
      page,
    }) => {
      test.setTimeout(240_000);
      await openClose(
        page,
        saveOf({ boxState: 'clean' }, { settings: { graphicsAuto: false, graphicsLevel } }),
      );
      await press(page, 'next');
      await page.waitForFunction(() => window.__zhfTest.stable()?.box === 3, null, WAIT);
      await settled(page);
      await openSelection(page, 'afterRide');
      await press(page, 'blanket');
      await settled(page);
      expect((await stored(page, 3)).blanket).toBe(true);
      await press(page, 'back');
      await selectionIs(page, null);
      await press(page, 'prev');
      await page.waitForFunction(() => window.__zhfTest.stable()?.box === 1, null, WAIT);
      await settled(page);
      expect(horseOf(await snap(page), 3).blanketVisible).toBe(true);
      await page.keyboard.press('Escape');
      await viewIs(page, 'aisle');
      await settled(page);
      expect(horseOf(await snap(page), 3).blanketVisible).toBe(true);
    });
  }

  test('D5: the wash takes the blanket off, the dry walk leaves it', async ({ page }) => {
    test.setTimeout(300_000);
    await openClose(page, saveOf({ blanket: true }));
    await openSelection(page, 'afterRide');
    expect(await label(page)).toBe('Blanket off');
    await press(page, 'dryWalk');
    await runIs(page, 'dryWalk');
    expect(horseOf(await snap(page)).blanketVisible).toBe(true);
    await runIs(page, null);
    await settled(page);
    expect((await stored(page)).blanket).toBe(true);
    expect(horseOf(await snap(page)).blanketVisible).toBe(true); // D6
    await openSelection(page, 'afterRide');
    await press(page, 'wash');
    expect((await stored(page)).blanket).toBe(false);
    await runIs(page, 'wash');
    expect(horseOf(await snap(page)).blanketVisible, 'D5: off right after the tap').toBe(false);
    await press(page, 'back');
    await runIs(page, null);
    await settled(page);
    expect(horseOf(await snap(page)).blanketVisible).toBe(false);
  });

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

  test('T3: both selections fit into the window and keep the bedding free', async ({ page }) => {
    test.setTimeout(240_000);
    await openClose(page, NEEDY);
    const size = page.viewportSize();
    for (const name of ['box', 'afterRide']) {
      await openSelection(page, name);
      const s = await snap(page);
      const rects = s.buttons.map((b) => b.rect);
      for (const rect of rects) {
        expect(rect.x).toBeGreaterThanOrEqual(-0.5);
        expect(rect.y).toBeGreaterThanOrEqual(-0.5);
        expect(rect.x + rect.width).toBeLessThanOrEqual(size.width + 0.5);
        expect(rect.y + rect.height).toBeLessThanOrEqual(size.height + 0.5);
      }
      for (const [i, a] of rects.entries()) {
        for (const b of rects.slice(i + 1)) expect(overlaps(a, b), 'buttons overlap').toBe(false);
      }
      expect(await page.evaluate(() => [window.scrollX, window.scrollY])).toEqual([0, 0]);
      const bedding = s.anchors.bedding;
      for (const selector of ['.stable-name', '.stable-needs']) {
        const el = await page.locator(selector).boundingBox();
        if (el)
          expect(inWindow(bedding, size) && overlaps({ ...bedding, width: 1, height: 1 }, el)).toBe(
            false,
          );
      }
      for (const rect of rects) {
        expect(overlaps({ x: bedding.x, y: bedding.y, width: 1, height: 1 }, rect)).toBe(false);
      }
      await press(page, 'back');
      await selectionIs(page, null);
      await settled(page);
    }
    // box 3 has no needs: the same
    await press(page, 'next');
    await page.waitForFunction(() => window.__zhfTest.stable()?.box === 3, null, WAIT);
    await settled(page);
    await openSelection(page, 'box');
    const s = await snap(page);
    for (const { rect } of s.buttons) {
      expect(rect.x + rect.width).toBeLessThanOrEqual(size.width + 0.5);
      expect(rect.y + rect.height).toBeLessThanOrEqual(size.height + 0.5);
    }
  });
});
