// STA-016a, release 2: the reduced behaviour of the stable screen while the content of the later
// tickets (STA-016b, STA-017 to STA-023) is not there yet. Each later ticket that fills one of
// these files removes its block from this file (and keeps the proof in its own smoke test). Since
// STA-018, STA-019 and STA-020 every selection has content; what is left is the move-in step that
// ends at once without an animation or a text, and the missing "?" button.
// Chromium only; waits for `settled` of the test access.
import { expect, test } from '@playwright/test';
import { NAMED, openGame } from './helpers.js';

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
