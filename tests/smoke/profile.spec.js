// SRT-005 in the browser, only what no unit test can prove: the first start end to end through
// main.js (real typing, reload), the menu order composed in the booted app, the position of the
// badge toast in px, the layout of the delete question on a phone and the boot on a stored
// version 1 save. The screens themselves (name question, badges, delete progress, greeting) are
// unit tests under src/adapters/ui/screens/profile/ (the horse screen moved into the stable, see
// stable.spec.js).
import { expect, test } from '@playwright/test';
import {
  jumpOverCross,
  NAMED,
  openGame,
  openGameMenu,
  startFreeRide,
  storeSection,
  waitForRide,
  webglOrSkip,
} from './helpers.js';

test.use({ viewport: { width: 640, height: 400 } });

test.describe('name question (first start)', () => {
  // Why not a unit test: the first start end to end through main.js (the question before the menu,
  // again after a real reload while unanswered, real typing, the help between question and menu).
  test('appears before the menu and after a reload, then leads through the help to the menu', async ({
    page,
    browserName,
  }) => {
    await openGame(page);
    await webglOrSkip(page, test, browserName);
    const ok = page.locator('[data-action="ok"]');
    const input = page.locator('[data-field="horseName"]');
    await expect(page.locator('[data-screen="namePrompt"]')).toBeVisible();
    await expect(page.locator('[data-screen="menu"]')).toHaveCount(0);
    await input.fill('  Sternchen  ');
    // the question comes back after a reload as long as it is unanswered
    await page.reload();
    await expect(page.locator('[data-screen="namePrompt"]')).toBeVisible();
    await input.fill('  Sternchen  ');
    await ok.click();
    // the controls help comes between the name question and the menu (rule 56)
    await page.locator('[data-action="help-done"]').click();
    await expect(page.locator('[data-field="greeting"]')).toContainText('Sternchen');
    // the answer is saved: the question does not come back after a reload
    await page.reload();
    await expect(page.locator('[data-screen="menu"]')).toBeVisible();
  });
});

test.describe('main menu entries', () => {
  // Why not a unit test: the order is composed from registrations spread over main.js and the
  // register modules; only the booted app shows the real order.
  test('all entries of rule 53 in the order of the booted app', async ({ page, browserName }) => {
    await openGameMenu(page, test, browserName);
    const ids = await page
      .locator('[data-screen="menu"] [data-entry]')
      .evaluateAll((nodes) => nodes.map((n) => n.dataset.entry));
    expect(ids).toEqual(['courses', 'free', 'stable', 'badges', 'help', 'settings']);
  });
});

test.describe('badge toast', () => {
  // Why not a unit test: position and size in px in a real browser after a real jump (the removal
  // after the duration is in badge-toast.test.js).
  test('is small and sits at the bottom centre', async ({ page, browserName }) => {
    test.setTimeout(150_000);
    await openGameMenu(page, test, browserName);
    await startFreeRide(page);
    await jumpOverCross(page);
    // the first counted jump gives the first badge
    const toast = page.locator('.badge-toast[data-toast="firstJump"]');
    await expect(toast).toBeVisible();
    const box = await toast.boundingBox();
    const view = page.viewportSize();
    // at the bottom, centred (the course HUD sits top left)
    expect(box.y + box.height).toBeGreaterThan(view.height * 0.6);
    expect(Math.abs(box.x + box.width / 2 - view.width / 2)).toBeLessThan(4);
    expect(box.height).toBeLessThanOrEqual(48);
    const emblem = await toast.locator('.badge-emblem').boundingBox();
    expect(emblem.width).toBeLessThanOrEqual(40);
  });
});

test.describe('badge toast on a phone (touch mode)', { tag: '@variant' }, () => {
  test.use({ viewport: { width: 568, height: 320 }, hasTouch: true, isMobile: true });

  // Why not a unit test: bounding boxes of the toast and the touch controls in a real layout.
  test('stays in the gap between the joystick and the buttons and covers no touch control', async ({
    page,
    browserName,
  }) => {
    test.skip(browserName === 'firefox', 'isMobile is not supported by Firefox');
    test.setTimeout(150_000);
    await openGameMenu(page, test, browserName, { lang: 'de' });
    expect(await page.evaluate(() => window.__zhfTest.touchMode())).toBe(true);
    await page.locator('[data-entry="free"]').tap();
    await waitForRide(page, 'free');
    await jumpOverCross(page);
    const toast = page.locator('.badge-toast[data-toast="firstJump"]');
    await expect(toast).toBeVisible();
    // measure once the entry animation is over
    await page.evaluate(() => Promise.all(document.getAnimations().map((a) => a.finished)));
    const toastBox = await toast.boundingBox();
    const view = page.viewportSize();
    expect(toastBox.x).toBeGreaterThanOrEqual(0);
    expect(toastBox.x + toastBox.width).toBeLessThanOrEqual(view.width);
    expect(toastBox.y + toastBox.height).toBeLessThanOrEqual(view.height);
    // toast box ∩ every touch control box = ∅ (joystick area, Gallop, Jump, Camera, Pause)
    const controls = await page
      .locator('.touch-btn, .touch-left')
      .evaluateAll((els) => els.map((el) => el.getBoundingClientRect().toJSON()));
    expect(controls.length).toBeGreaterThanOrEqual(5);
    for (const c of controls) {
      const overlaps =
        toastBox.x < c.right &&
        toastBox.x + toastBox.width > c.left &&
        toastBox.y < c.bottom &&
        toastBox.y + toastBox.height > c.top;
      expect(
        overlaps,
        `toast overlaps a control at ${Math.round(c.left)},${Math.round(c.top)}`,
      ).toBe(false);
    }
  });
});

test.describe('delete progress', () => {
  const SAVE = {
    ...NAMED,
    settings: { lang: 'en', graphicsAuto: false, graphicsLevel: 'low', musicVolume: 0.8 },
    horse: { nameAnswered: true, name: 'Blitz', coat: 'black', marking: 'snip' },
    progress: {
      unlocked: 3,
      courses: { 1: { faults: 0, timeCs: 3000, stars: 3 } },
      jumps: 150,
      finishedRides: 4,
      badges: { firstJump: '2026-10-01T10:00:00.000Z' },
    },
  };

  // Why not a unit test: bounding boxes of the question and both buttons inside the scrolling
  // settings list at a phone viewport (the texts and the flow are in reset-section.test.js).
  for (const lang of ['en', 'de']) {
    test(
      `the confirmation is fully visible on a low phone screen (568x320, ${lang})`,
      { tag: '@variant' },
      async ({ page, browserName }) => {
        await page.setViewportSize({ width: 568, height: 320 });
        const save = { ...SAVE, settings: { ...SAVE.settings, lang } };
        await openGameMenu(page, test, browserName, { save });
        await expectResetDialogVisible(page);
      },
    );
  }

  async function expectResetDialogVisible(page) {
    await page.locator('[data-entry="settings"]').click();
    await page.locator('[data-action="reset"]').click();
    const body = await page.locator('.panel-settings .settings-body').boundingBox();
    // the question and both buttons are inside the visible part of the scrolling settings list
    for (const selector of [
      '[data-dialog="reset"]',
      '[data-action="reset-confirm"]',
      '[data-action="reset-cancel"]',
    ]) {
      const box = await page.locator(selector).boundingBox();
      expect(box.y, selector).toBeGreaterThanOrEqual(body.y - 1);
      expect(box.y + box.height, selector).toBeLessThanOrEqual(body.y + body.height + 1);
    }
    // nothing of the settings list sticks out sideways
    const overflow = await page.evaluate(() => {
      const el = document.querySelector('.panel-settings .settings-body');
      return { scroll: el.scrollWidth, client: el.clientWidth };
    });
    expect(overflow.scroll).toBeLessThanOrEqual(overflow.client);
  }
});

// STA-007: save game version 2 with several horses
const DONE_COURSE = { faults: 0, timeCs: 3000, stars: 3 };
const AT = '2026-10-01T10:00:00.000Z';

test.describe('save game with several horses (STA-007)', () => {
  // Why not a unit test: the boot of main.js on a stored version 1 save in real localStorage (the
  // menu is the first screen, the move-ins are noted at boot, the save is rewritten as version 2).
  // The migration itself is in stable-save.test.js.
  test('a version 1 save boots into the menu, notes the met move-ins silently and is stored as version 2', async ({
    page,
    browserName,
  }) => {
    const save = {
      horse: { name: 'Blitz', coat: 'black', marking: 'snip', nameAnswered: true },
      progress: {
        unlocked: 4,
        courses: { 1: DONE_COURSE, 3: DONE_COURSE },
        badges: { firstJump: AT, jumpMouse: AT, clean: AT },
        jumps: 80,
      },
    };
    await openGameMenu(page, test, browserName, { save });
    await expect(page.locator('[data-field="greeting"]')).toContainText('Blitz');
    // no name question, no toast: the menu is the first screen
    await expect(page.locator('[data-toast]')).toHaveCount(0);
    expect((await storeSection(page, 'stable')).metBoxes).toEqual([2, 3, 5]);
    // the old horse area stays in the stored save
    const stored = await page.evaluate(
      (key) => JSON.parse(localStorage.getItem(key)),
      'zoes-horse-farm.save',
    );
    expect(stored.version).toBe(2);
    expect(stored.horse).toMatchObject({ name: 'Blitz', coat: 'black' });
  });
});
