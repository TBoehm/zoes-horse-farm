// SRT-005 in the browser: name question, badges overview and "Delete progress" (the horse screen
// moved into the stable, see stable.spec.js).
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
import profileStrings from '../../src/adapters/ui/i18n/profile.js';

test.use({ viewport: { width: 640, height: 400 } });

/** The start horse (box 1) of the stable area; the name question works on it. */
const startHorse = async (page) => (await storeSection(page, 'stable')).horses[1];

test.describe('name question (first start)', () => {
  test('appears before the menu, rejects invalid names and accepts a valid one', async ({
    page,
    browserName,
  }) => {
    await openGame(page);
    await webglOrSkip(page, test, browserName);
    const ok = page.locator('[data-action="ok"]');
    const input = page.locator('[data-field="horseName"]');
    await expect(page.locator('[data-screen="namePrompt"]')).toBeVisible();
    await expect(page.locator('[data-screen="menu"]')).toHaveCount(0);
    await expect(ok).toBeDisabled();
    await input.fill('   ');
    await expect(ok).toBeDisabled();
    await input.fill('A'.repeat(17));
    await expect(ok).toBeDisabled();
    await input.fill('  Sternchen  ');
    await expect(ok).toBeEnabled();
    // the question comes back after a reload as long as it is unanswered
    await page.reload();
    await expect(page.locator('[data-screen="namePrompt"]')).toBeVisible();
    await input.fill('  Sternchen  ');
    await ok.click();
    // the controls help comes between the name question and the menu (rule 56)
    await page.locator('[data-action="help-done"]').click();
    await expect(page.locator('[data-field="greeting"]')).toContainText('Sternchen');
    // spaces around the name are removed; the answer is saved
    expect(await startHorse(page)).toMatchObject({ name: 'Sternchen' });
    expect((await storeSection(page, 'stable')).nameAnswered).toBe(true);
    await page.reload();
    await expect(page.locator('[data-screen="menu"]')).toBeVisible();
  });

  test('skipping gives the default name, which follows the language', async ({
    page,
    browserName,
  }) => {
    await openGame(page);
    await webglOrSkip(page, test, browserName);
    await page.locator('[data-action="skip"]').click();
    await page.locator('[data-action="help-done"]').click();
    const greeting = page.locator('[data-field="greeting"]');
    await expect(greeting).toContainText('Flash');
    // the default name changes with the language as long as there is no own name
    await page.locator('[data-entry="settings"]').click();
    await page.locator('[data-name="lang"][data-value="de"]').click();
    await page.locator('[data-action="back"]').click();
    await expect(greeting).toContainText('Blitz');
    expect((await startHorse(page)).name).toBeNull();
    await page.reload();
    await expect(page.locator('[data-screen="menu"]')).toBeVisible();
  });
});

test.describe('name question: language default name', () => {
  test('typing the default name keeps it following the language (name stays empty)', async ({
    page,
    browserName,
  }) => {
    await openGame(page, { lang: 'en' });
    await webglOrSkip(page, test, browserName);
    await page.locator('[data-field="horseName"]').fill('Flash');
    await page.locator('[data-action="ok"]').click();
    await page.locator('[data-action="help-done"]').click();
    await expect(page.locator('[data-field="greeting"]')).toContainText('Flash');
    expect(await startHorse(page)).toMatchObject({ name: null });
    expect((await storeSection(page, 'stable')).nameAnswered).toBe(true);
  });
});

test.describe('main menu entries', () => {
  test('all entries of rule 53 in order, with the horse name in the greeting', async ({
    page,
    browserName,
  }) => {
    await openGameMenu(page, test, browserName);
    const ids = await page
      .locator('[data-screen="menu"] [data-entry]')
      .evaluateAll((nodes) => nodes.map((n) => n.dataset.entry));
    expect(ids).toEqual(['courses', 'free', 'stable', 'badges', 'help', 'settings']);
    await expect(page.locator('[data-field="greeting"]')).toContainText('Blitz');
  });
});

test.describe('badges overview', () => {
  test('shows all 8 badges; earned ones with a date, missing ones with their condition', async ({
    page,
    browserName,
  }) => {
    await openGameMenu(page, test, browserName, {
      save: {
        ...NAMED,
        progress: { jumps: 5, badges: { firstJump: '2026-10-01T10:00:00.000Z' } },
      },
    });
    await page.locator('[data-entry="badges"]').click();
    await expect(page.locator('.badge-card')).toHaveCount(8);
    await expect(page.locator('.badge-card.is-earned')).toHaveCount(1);
    await expect(page.locator('.badge-card.is-missing')).toHaveCount(7);
    await expect(page.locator('[data-badge="firstJump"]')).toContainText('2026');
    await expect(page.locator('[data-badge="jumpMouse"] .badge-condition')).not.toBeEmpty();
  });

  test('oxer and combination badges say that it must happen in a course ride up to the finish', async ({
    page,
    browserName,
  }) => {
    await openGameMenu(page, test, browserName, { lang: 'de' });
    await page.locator('[data-entry="badges"]').click();
    for (const id of ['oxerPro', 'comboPro']) {
      const condition = page.locator(`[data-badge="${id}"] .badge-condition`);
      await expect(condition).toContainText('im Parcours');
      await expect(condition).toContainText('Komm ins Ziel');
    }
  });
});

test.describe('badge toast', () => {
  test('is small, sits at the bottom centre and goes away again', async ({ page, browserName }) => {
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
    await expect(toast).toHaveCount(0, { timeout: 6000 });
  });
});

test.describe('badge toast on a phone (touch mode)', { tag: '@variant' }, () => {
  test.use({ viewport: { width: 568, height: 320 }, hasTouch: true, isMobile: true });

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

  test('only in the settings of the main menu, only after confirming, keeps settings and horse', async ({
    page,
    browserName,
  }) => {
    await openGameMenu(page, test, browserName, { save: SAVE });
    await page.locator('[data-entry="settings"]').click();
    await page.locator('[data-action="reset"]').click();
    await expect(page.locator('[data-dialog="reset"]')).toBeVisible();
    // the safe choice has the focus
    await expect(page.locator('[data-action="reset-cancel"]')).toBeFocused();
    // "Cancel" changes nothing
    await page.locator('[data-action="reset-cancel"]').click();
    expect((await storeSection(page, 'progress')).jumps).toBe(150);
    await page.locator('[data-action="reset"]').click();
    await page.locator('[data-action="reset-confirm"]').click();
    expect(await storeSection(page, 'progress')).toMatchObject({
      unlocked: 1,
      courses: {},
      jumps: 0,
      finishedRides: 0,
      badges: {},
    });
    // settings and the horse stay
    expect(await storeSection(page, 'settings')).toMatchObject({
      graphicsLevel: 'low',
      graphicsAuto: false,
      musicVolume: 0.8,
    });
    expect(await startHorse(page)).toMatchObject({
      name: 'Blitz',
      coat: 'black',
      marking: 'snip',
    });
    // the name question does not come back
    await page.reload();
    await expect(page.locator('[data-screen="menu"]')).toBeVisible();
  });

  for (const lang of ['de', 'en']) {
    test(`the question says that the other horses move out (${lang})`, async ({
      page,
      browserName,
    }) => {
      const save = { ...SAVE, settings: { ...SAVE.settings, lang } };
      await openGameMenu(page, test, browserName, { save });
      await page.locator('[data-entry="settings"]').click();
      await page.locator('[data-action="reset"]').click();
      const question = page.locator('[data-dialog="reset"] p');
      await expect(question).toHaveText(profileStrings[lang]['reset.question']);
      await expect(question).toContainText(
        lang === 'de' ? 'anderen Pferde ziehen aus' : 'other horses move out',
      );
    });
  }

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

  test('the settings from the pause menu have no delete button', async ({ page, browserName }) => {
    await openGameMenu(page, test, browserName, { save: SAVE });
    await startFreeRide(page);
    await page.keyboard.press('Escape');
    await page.locator('[data-action="settings"]').click();
    await expect(page.locator('.panel-settings')).toBeVisible();
    await expect(page.locator('[data-action="reset"]')).toHaveCount(0);
  });
});

// STA-007: save game version 2 with several horses
const DONE_COURSE = { faults: 0, timeCs: 3000, stars: 3 };
const AT = '2026-10-01T10:00:00.000Z';

/** A version 2 save: box 1 "Blitz", box 3 and 4 moved in, box 3 selected (names as given). */
const stableSave = ({ box3Name = null, selectedBox = 3, extra = {} } = {}) => ({
  version: 2,
  stable: {
    horses: {
      1: {
        name: 'Blitz',
        coat: 'bay',
        marking: 'star',
        needs: { hunger: true, thirst: true },
        blanket: true,
        boxState: 'dirty',
        extrasGiven: 2,
      },
      3: { name: box3Name },
      4: { name: null },
    },
    selectedBox,
    caredCount: 7,
    metBoxes: [3, 4],
    nameAnswered: true,
  },
  ...extra,
});

test.describe('save game with several horses (STA-007)', () => {
  test('a version 1 save becomes the start horse and notes the met move-ins silently', async ({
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
    const stable = await storeSection(page, 'stable');
    expect(stable.horses[1]).toMatchObject({
      name: 'Blitz',
      coat: 'black',
      marking: 'snip',
      size: 'horse',
    });
    expect(Object.keys(stable.horses)).toEqual(['1']);
    expect(stable).toMatchObject({ selectedBox: 1, caredCount: 0, nameAnswered: true });
    expect(stable.metBoxes).toEqual([2, 3, 5]);
    expect(await storeSection(page, 'progress')).toMatchObject({ unlocked: 4, jumps: 80 });
    // the old horse area stays in the stored save
    const stored = await page.evaluate(
      (key) => JSON.parse(localStorage.getItem(key)),
      'zoes-horse-farm.save',
    );
    expect(stored.version).toBe(2);
    expect(stored.horse).toMatchObject({ name: 'Blitz', coat: 'black' });
  });

  test('the greeting shows the selected horse; its default name follows the language', async ({
    page,
    browserName,
  }) => {
    await openGameMenu(page, test, browserName, { save: stableSave(), lang: 'en' });
    const greeting = page.locator('[data-field="greeting"]');
    await expect(greeting).toContainText('Comet');
    await page.locator('[data-entry="settings"]').click();
    await page.locator('[data-name="lang"][data-value="de"]').click();
    await page.locator('[data-action="back"]').click();
    await expect(greeting).toContainText('Komet');
  });

  test('an own name of the selected horse stays in both languages', async ({
    page,
    browserName,
  }) => {
    await openGameMenu(page, test, browserName, {
      save: stableSave({ box3Name: 'Sternschnuppe' }),
      lang: 'en',
    });
    const greeting = page.locator('[data-field="greeting"]');
    await expect(greeting).toContainText('Sternschnuppe');
    await page.locator('[data-entry="settings"]').click();
    await page.locator('[data-name="lang"][data-value="de"]').click();
    await page.locator('[data-action="back"]').click();
    await expect(greeting).toContainText('Sternschnuppe');
  });

  test('the results screen names the selected horse', async ({ page, browserName }) => {
    await openGameMenu(page, test, browserName, {
      save: stableSave({ box3Name: 'Sternschnuppe' }),
    });
    await page.evaluate((params) => window.__zhfTest.go('results', params), {
      courseId: 1,
      result: {
        courseId: 1,
        timeCs: 4827,
        faults: { knockdowns: 0, refusals: 0, timeFaults: 0, total: 0 },
        stars: 3,
      },
      isNewBest: false,
      unlockedCourse: null,
      awarded: [],
    });
    await expect(page.locator('.results-horse')).toContainText('Sternschnuppe');
  });

  test('cancelling the delete question keeps all horses and the met move-ins', async ({
    page,
    browserName,
  }) => {
    const save = stableSave({ extra: { settings: { lang: 'en', stableHelpSeen: true } } });
    await openGameMenu(page, test, browserName, { save });
    const before = await storeSection(page, 'stable');
    expect(Object.keys(before.horses)).toEqual(['1', '3', '4']);
    await page.locator('[data-entry="settings"]').click();
    await page.locator('[data-action="reset"]').click();
    await page.locator('[data-action="reset-cancel"]').click();
    const after = await storeSection(page, 'stable');
    expect(Object.keys(after.horses)).toEqual(['1', '3', '4']);
    expect(after.metBoxes).toEqual(before.metBoxes);
    expect(after.metBoxes).toEqual(expect.arrayContaining([3, 4]));
    expect(after).toEqual(before);
    await page.reload();
    await expect(page.locator('[data-screen="menu"]')).toBeVisible();
    expect(Object.keys((await storeSection(page, 'stable')).horses)).toEqual(['1', '3', '4']);
  });

  test('delete progress resets the stable: only the start horse stays, settings stay', async ({
    page,
    browserName,
  }) => {
    const save = stableSave({
      extra: {
        settings: { lang: 'en', musicVolume: 0.8, stableHelpSeen: true },
        progress: { unlocked: 3, courses: { 1: DONE_COURSE }, jumps: 10 },
      },
    });
    await openGameMenu(page, test, browserName, { save });
    await page.locator('[data-entry="settings"]').click();
    await page.locator('[data-action="reset"]').click();
    await page.locator('[data-action="reset-confirm"]').click();
    const stable = await storeSection(page, 'stable');
    expect(Object.keys(stable.horses)).toEqual(['1']);
    expect(stable).toMatchObject({
      selectedBox: 1,
      caredCount: 0,
      metBoxes: [],
      nameAnswered: true,
    });
    expect(stable.horses[1]).toMatchObject({
      name: 'Blitz',
      coat: 'bay',
      marking: 'star',
      blanket: false,
      boxState: 'clean',
      extrasGiven: 0,
      needs: { hunger: false, thirst: false, sweaty: false, grooming: null },
    });
    expect(await storeSection(page, 'settings')).toMatchObject({
      musicVolume: 0.8,
      stableHelpSeen: true,
    });
    await page.reload();
    await expect(page.locator('[data-screen="menu"]')).toBeVisible();
    await expect(page.locator('[data-field="greeting"]')).toContainText('Blitz');
    expect((await storeSection(page, 'stable')).metBoxes).toEqual([]);
  });
});
