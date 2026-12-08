// STA-016a, release 2: the reduced behaviour of the stable screen while the content of the later
// tickets (STA-016b, STA-017 to STA-023) is not there yet. Each later ticket that fills one of
// these files removes its block from this file (and keeps the proof in its own smoke test). Since
// STA-018, STA-019 and STA-020 every selection has content and since STA-022b the move-in is a
// sequence (`stable-move-in.spec.js`); what is left is the missing "?" button.
// Chromium only; waits for `settled` of the test access.
import { expect, test } from '@playwright/test';
import { NAMED, openGame } from './helpers.js';

test.use({ viewport: { width: 640, height: 400 } });
test.skip(({ browserName }) => browserName !== 'chromium', 'WebGL');

const WAIT = { polling: 100, timeout: 120_000 };
const SAVE = { ...NAMED, settings: { lang: 'en', stableHelpSeen: true } };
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

test.describe('release 2: help', () => {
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
