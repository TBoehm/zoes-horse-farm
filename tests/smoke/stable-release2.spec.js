// STA-016a, release 2: the reduced behaviour of the stable screen while the content of the later
// tickets (STA-016b, STA-017 to STA-023) is not there yet. Every file of that content is an empty
// fixed file, so the matching button is greyed out and opens nothing, the needs it would care for
// are shown as fulfilled (R38), the move-in step ends at once without an animation or a text, and
// there is no "?" button. Each later ticket that fills one of
// these files removes its block from this file (and keeps the proof in its own smoke test).
// Chromium only; waits for `settled` of the test access.
import { expect, test } from '@playwright/test';
import { NAMED, openGame, storeSection, watchPage } from './helpers.js';

test.use({ viewport: { width: 640, height: 400 } });
test.skip(({ browserName }) => browserName !== 'chromium', 'WebGL');

const WAIT = { polling: 100, timeout: 120_000 };
const SAVE = { ...NAMED, settings: { lang: 'en', stableHelpSeen: true } };
// course 1 is finished and box 2 is already noted: `stableEnter` can then ask for the move-in
const MOVE_IN_SAVE = {
  version: 2,
  stable: {
    horses: { 1: { name: 'Blitz' } },
    selectedBox: 1,
    caredCount: 0,
    metBoxes: [2],
    nameAnswered: true,
  },
  progress: { unlocked: 2, courses: { 1: { faults: 0, timeCs: 3000, stars: 3 } }, jumps: 10 },
  settings: { lang: 'en', stableHelpSeen: true },
};

// what a riding unit of 45 s or a finished course leaves (courses.spec.js): all four needs open, a
// dirty coat and a dirty box; a save from main can hold the same
const AFTER_RIDE_SAVE = {
  version: 2,
  stable: {
    horses: {
      1: {
        name: 'Blitz',
        needs: { hunger: true, thirst: true, sweaty: true, grooming: {} },
        boxState: 'dirty',
      },
    },
    selectedBox: 1,
    caredCount: 0,
    metBoxes: [],
    nameAnswered: true,
  },
  settings: { lang: 'en', stableHelpSeen: true },
};
// the selection that fulfils each need (R38 in "Release 2 – reduziertes Verhalten")
const NEED_SELECTION = { hunger: 'feed', thirst: 'feed', grooming: 'groom', sweaty: 'afterRide' };

const snap = (page) => page.evaluate(() => window.__zhfTest.stable());
const settled = (page) =>
  page.waitForFunction(() => window.__zhfTest.stable()?.settled === true, null, WAIT);

async function openCloseView(page, save = SAVE) {
  await openGame(page, { save });
  await page.locator('[data-screen="menu"]').waitFor();
  await page.locator('[data-entry="stable"]').click();
  await settled(page);
  await page.keyboard.press('Enter');
  await page.waitForFunction(() => window.__zhfTest.stable()?.view === 'close', null, WAIT);
  await settled(page);
}

/** One selection that is not there yet: greyed out, aria-disabled, dashed, opens nothing. */
async function expectGreyedOut(page, id) {
  const watch = watchPage(page);
  await openCloseView(page);
  const el = page.locator(`[data-stable-button="${id}"]`);
  await expect(el).toBeVisible();
  await expect(el).toHaveAttribute('aria-disabled', 'true');
  expect(await el.evaluate((node) => getComputedStyle(node).borderTopStyle)).toBe('dashed');
  const entry = (await snap(page)).buttons.find((b) => b.id === id);
  expect(entry.disabled).toBe(true);
  await el.click({ force: true }); // aria-disabled: Playwright would wait for it to be enabled
  await settled(page);
  const s = await snap(page);
  expect(s.view).toBe('close');
  expect(s.selection).toBeNull();
  expect(s.run).toBeNull();
  expect(watch.errors).toEqual([]);
}

// One block per selection: the ticket that fills the file removes only its own block (STA-018 feed,
// STA-019 groom, STA-020 box and afterRide).
test.describe('release 2: selections that are not there yet', () => {
  test('"Feed" is greyed out and opens nothing', async ({ page }) => {
    test.setTimeout(150_000);
    await expectGreyedOut(page, 'feed');
  });

  test('"Groom" is greyed out and opens nothing', async ({ page }) => {
    test.setTimeout(150_000);
    await expectGreyedOut(page, 'groom');
  });

  test('"Box" is greyed out and opens nothing', async ({ page }) => {
    test.setTimeout(150_000);
    await expectGreyedOut(page, 'box');
  });

  test('"After ride" is greyed out and opens nothing', async ({ page }) => {
    test.setTimeout(150_000);
    await expectGreyedOut(page, 'afterRide');
  });
});

// R38: while a selection is greyed out, the stable shows its needs as fulfilled; the save keeps them.
// The checks follow each button, so STA-018 (feed), STA-019 (groom) and STA-020 (box, after ride)
// lift their part without touching this block; it goes with the last of them.
test.describe('release 2: needs of greyed-out care', () => {
  test('after a ride the horse looks cared for while care is greyed out', async ({ page }) => {
    test.setTimeout(150_000);
    const watch = watchPage(page);
    await openCloseView(page, AFTER_RIDE_SAVE);

    /** Shown needs, symbols, manger, trough, bedding and coat against the greyed-out buttons. */
    async function expectShownAsCaredFor() {
      const s = await snap(page);
      const on = (name) => s.buttons.find((b) => b.id === name)?.disabled === false;
      const horse = s.horses.find((h) => h.box === 1);
      // the stored needs: all four open
      expect(horse.open).toEqual(['hunger', 'thirst', 'grooming', 'sweaty']);
      // shown: only the needs whose selection can be used
      const shown = horse.open.filter((need) => on(NEED_SELECTION[need]));
      expect(horse.shown).toEqual(shown);
      expect(await page.locator('.stable-needs [data-need]').count()).toBe(shown.length);
      for (const need of shown) await expect(page.locator(`[data-need="${need}"]`)).toHaveCount(1);
      // the 3D view: hay in the manger, a full trough, clean bedding, no dirt, no sweat
      const box = s.boxes.find((b) => b.box === 1);
      expect(box.hay).toBe(!on('feed'));
      expect(box.water).toBe(!on('feed'));
      expect(box.state).toBe(on('box') ? 'dirty' : 'clean');
      if (on('groom')) expect(horse.dirt).toBeGreaterThan(0);
      else expect(horse.dirt).toBe(0);
      expect(horse.sweat).toBe(on('afterRide') ? 1 : 0);
      return s;
    }

    const first = await expectShownAsCaredFor();
    // the rule only matters while at least one care selection is greyed out; the checks above
    // follow each button, so a selection that becomes available lifts its part by itself
    const greyed = ['feed', 'groom', 'box', 'afterRide'].filter(
      (id) => first.buttons.find((b) => b.id === id)?.disabled === true,
    );
    expect(greyed.length).toBeGreaterThan(0);
    // petting goes the care path, which redraws the roster: the look stays
    await page.locator('[data-stable-button="pet"]').click();
    await settled(page);
    await expectShownAsCaredFor();
    // display only: the save keeps every need and the dirty box
    const stored = (await storeSection(page, 'stable')).horses[1];
    expect(stored.needs).toMatchObject({ hunger: true, thirst: true, sweaty: true });
    expect(stored.needs.grooming).not.toBeNull();
    expect(stored.boxState).toBe('dirty');
    expect(watch.errors).toEqual([]);
  });
});

test.describe('release 2: move-in and help', () => {
  test('the move-in step ends at once: no animation, no text, the editor follows', async ({
    page,
  }) => {
    test.setTimeout(150_000);
    await openGame(page, { save: MOVE_IN_SAVE });
    await page.locator('[data-screen="menu"]').waitFor();
    await page.locator('[data-entry="stable"]').click();
    await settled(page);
    expect(await page.evaluate(() => window.__zhfTest.stableEnter('menu', { pending: [2] }))).toBe(
      true,
    );
    await settled(page);
    const s = await snap(page);
    expect(s.view).toBe('editor');
    expect(s.horses.map((h) => h.box)).toContain(2);
    // no text of the move-in step in the DOM
    await expect(page.locator('[data-slot="text"]')).toBeHidden();
    expect(await page.locator('[data-slot="text"]').innerText()).toBe('');
    expect(await page.locator('.stable-ghost:not([hidden])').count()).toBe(0);
  });

  test('there is no "?" button in the aisle and the close view; its place stays free', async ({
    page,
  }) => {
    test.setTimeout(150_000);
    await openCloseView(page);
    expect((await snap(page)).buttons.map((b) => b.id)).not.toContain('help');
    await expect(page.locator('[data-slot="help"] button')).toHaveCount(0);
    await page.keyboard.press('Escape');
    await page.waitForFunction(() => window.__zhfTest.stable()?.view === 'aisle', null, WAIT);
    await settled(page);
    expect((await snap(page)).buttons.map((b) => b.id)).not.toContain('help');
    await expect(page.locator('[data-slot="help"] button')).toHaveCount(0);
  });
});
