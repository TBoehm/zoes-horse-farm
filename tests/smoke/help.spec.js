// SRT-012 in the browser: controls help on the first start, from the main menu and from the pause
// menu (rule 56).
import { expect, test } from '@playwright/test';
import helpStrings from '../../src/adapters/ui/i18n/help.js';
import stableStrings from '../../src/adapters/ui/i18n/stable.js';
import {
  audioState,
  openGame,
  openGameMenu,
  rideState,
  screenName,
  startFreeRide,
  storeSection,
  watchPage,
  webglOrSkip,
} from './helpers.js';

test.use({ viewport: { width: 640, height: 400 } });

const help = (page) => page.locator('[data-screen="controlsHelp"]');
const menu = (page) => page.locator('[data-screen="menu"]');
const settings = (page) => storeSection(page, 'settings');
const done = (page) => page.locator('[data-action="help-done"]');
const section = (page, value) => page.locator(`[data-name="helpSection"][data-value="${value}"]`);
const mode = (page, value) => page.locator(`[data-name="helpMode"][data-value="${value}"]`);
const TEXTS = {
  de: { ...helpStrings.de, ...stableStrings.de },
  en: { ...helpStrings.en, ...stableStrings.en },
};
const TOPICS = ['boxes', 'open', 'items', 'pet', 'ride'];
const rowIds = (page) =>
  help(page)
    .locator('[data-help]')
    .evaluateAll((nodes) => nodes.map((n) => n.dataset.help));
const rowTexts = (page) =>
  help(page)
    .locator('.help-text')
    .evaluateAll((nodes) => nodes.map((n) => n.textContent));
const selected = (page, name) =>
  page
    .locator(`[data-name="${name}"][aria-checked="true"]`)
    .evaluateAll((nodes) => nodes.map((n) => n.dataset.value));

test.describe('first start', () => {
  test('name question, then the controls help, then the menu; not again after a reload', async ({
    page,
    browserName,
  }) => {
    const watch = watchPage(page);
    await openGame(page);
    await webglOrSkip(page, test, browserName);
    await page.locator('[data-action="skip"]').click();
    await expect(help(page)).toBeVisible();
    await expect(menu(page)).toHaveCount(0);
    // M3: only the riding, no switch between the sections
    await expect(page.locator('[data-name="helpSection"]')).toHaveCount(0);
    await expect(help(page).locator('[data-help-section="ride"]')).toHaveCount(1);
    // reloading before "Got it" shows the help again: it was not closed yet
    await page.reload();
    await expect(help(page)).toBeVisible();
    expect((await storeSection(page, 'settings')).controlsHelpSeen).toBe(false);
    await done(page).click();
    await expect(menu(page)).toBeVisible();
    expect(await settings(page)).toMatchObject({ controlsHelpSeen: true, stableHelpSeen: false });
    await page.reload();
    await expect(menu(page)).toBeVisible();
    await expect(help(page)).toHaveCount(0);
    expect(watch.errors).toEqual([]);
  });

  test('an existing save that never closed the help sees it once before the menu', async ({
    page,
    browserName,
  }) => {
    await openGame(page, {
      save: { horse: { nameAnswered: true, name: 'Blitz' } },
      helpSeen: false,
    });
    await webglOrSkip(page, test, browserName);
    await expect(help(page)).toBeVisible();
    await expect(page.locator('[data-screen="namePrompt"]')).toHaveCount(0);
    await done(page).click();
    await expect(menu(page)).toBeVisible();
    await expect(page.locator('[data-field="greeting"]')).toContainText('Blitz');
  });
});

test.describe('content and switch', () => {
  test('desktop: key caps first, the switch shows the touch controls and back', async ({
    page,
    browserName,
  }) => {
    await openGameMenu(page, test, browserName, { lang: 'de' });
    await page.locator('[data-entry="help"]').click();
    const keyboard = page.locator('[data-name="helpMode"][data-value="keyboard"]');
    const touch = page.locator('[data-name="helpMode"][data-value="touch"]');
    await expect(keyboard).toHaveAttribute('aria-checked', 'true');
    await expect(touch).toHaveAttribute('aria-checked', 'false');
    // keyboard focus starts on the switch
    await expect(keyboard).toBeFocused();
    const rows = page.locator('[data-screen="controlsHelp"] [data-help]');
    expect(await rows.evaluateAll((nodes) => nodes.map((n) => n.dataset.help))).toEqual([
      'faster',
      'slower',
      'steer',
      'gallop',
      'jump',
      'camera',
      'pause',
    ]);
    const caps = await help(page)
      .locator('kbd.keycap')
      .evaluateAll((nodes) => nodes.map((n) => n.textContent));
    expect(caps).toEqual([
      'W',
      '↑',
      'S',
      '↓',
      'A',
      'D',
      '←',
      '→',
      'Shift',
      'Leertaste',
      'C',
      'Esc',
    ]);

    await touch.click();
    await expect(touch).toHaveAttribute('aria-checked', 'true');
    expect(await rows.evaluateAll((nodes) => nodes.map((n) => n.dataset.help))).toEqual([
      'speed',
      'steer',
      'gallop',
      'jump',
      'cameraPause',
    ]);
    await expect(help(page).locator('kbd')).toHaveCount(0);
    await expect(help(page).locator('.help-glyph-jump')).toHaveText('Springen');
    await keyboard.click();
    await expect(help(page).locator('kbd.keycap').first()).toHaveText('W');
  });

  test('shows the texts of the chosen language, for the key caps and the touch symbols', async ({
    page,
    browserName,
  }) => {
    await openGameMenu(page, test, browserName, { lang: 'en' });
    await page.locator('[data-entry="help"]').click();
    await expect(help(page).locator('h2')).toHaveText('Controls');
    await expect(done(page)).toHaveText('Got it');
    await page.locator('[data-name="helpMode"][data-value="touch"]').click();
    await expect(help(page).locator('.help-glyph-jump')).toHaveText('Jump');
  });

  test(
    'every control is at least 44 px, inside the window, and the help fits a low phone screen (M6)',
    { tag: '@variant' },
    async ({ page, browserName }) => {
      await page.setViewportSize({ width: 568, height: 320 });
      await openGameMenu(page, test, browserName);
      await page.locator('[data-entry="help"]').click();
      for (const value of ['ride', 'stable']) {
        await section(page, value).click();
        for (const m of ['keyboard', 'touch']) {
          await mode(page, m).click();
          const boxes = await help(page)
            .locator('button')
            .evaluateAll((nodes) =>
              nodes.map((n) => {
                const r = n.getBoundingClientRect();
                return {
                  name: n.dataset.name ?? n.dataset.action,
                  x: r.x,
                  y: r.y,
                  w: r.width,
                  h: r.height,
                  hit: (() => {
                    const top = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2);
                    return n === top || n.contains(top);
                  })(),
                };
              }),
            );
          // two switches and "Got it"
          expect(boxes.length).toBeGreaterThanOrEqual(5);
          for (const box of boxes) {
            expect(box.w, box.name).toBeGreaterThanOrEqual(44);
            expect(box.h, box.name).toBeGreaterThanOrEqual(44);
            expect(box.x).toBeGreaterThanOrEqual(-0.5);
            expect(box.y).toBeGreaterThanOrEqual(-0.5);
            expect(box.x + box.w).toBeLessThanOrEqual(568.5);
            expect(box.y + box.h).toBeLessThanOrEqual(320.5);
            expect(box.hit, `${box.name} is not covered`).toBe(true);
          }
        }
      }
    },
  );
});

test.describe('touch device', { tag: '@variant' }, () => {
  test.use({ viewport: { width: 800, height: 400 }, hasTouch: true, isMobile: true });
  test('starts on the touch controls', async ({ page, browserName }) => {
    test.skip(browserName === 'firefox', 'isMobile is not supported by Firefox');
    await openGameMenu(page, test, browserName);
    await page.locator('[data-entry="help"]').click();
    await expect(page.locator('[data-name="helpMode"][data-value="touch"]')).toHaveAttribute(
      'aria-checked',
      'true',
    );
    await expect(help(page).locator('.help-glyph-gallop')).toBeVisible();
  });
});

test.describe('the switch between "Riding" and "Stable" (stable tips)', () => {
  test('M1: the switch starts on "Riding", shows the stable rows and starts on "Riding" again', async ({
    page,
    browserName,
  }) => {
    const watch = watchPage(page);
    await openGameMenu(page, test, browserName, { lang: 'en' });
    await page.locator('[data-entry="help"]').click();
    expect(await selected(page, 'helpSection')).toEqual(['ride']);
    await expect(help(page).locator('[data-help-section="ride"]')).toHaveCount(1);
    expect(await rowIds(page)).toEqual([
      'faster',
      'slower',
      'steer',
      'gallop',
      'jump',
      'camera',
      'pause',
    ]);
    await section(page, 'stable').click();
    expect(await selected(page, 'helpSection')).toEqual(['stable']);
    await expect(help(page).locator('[data-help-section="stable"]')).toHaveCount(1);
    expect(await rowIds(page)).toEqual(TOPICS);
    expect(await rowTexts(page)).toEqual(
      TOPICS.map((id) => TEXTS.en[id === 'ride' ? 'help.stable.ride' : `help.stable.kb.${id}`]),
    );
    // the input type stays; the touch rows have no key caps
    await mode(page, 'touch').click();
    expect(await rowTexts(page)).toEqual(
      TOPICS.map((id) => TEXTS.en[id === 'ride' ? 'help.stable.ride' : `help.stable.touch.${id}`]),
    );
    await expect(help(page).locator('kbd')).toHaveCount(0);
    await mode(page, 'keyboard').click();
    await expect(help(page).locator('kbd.keycap').first()).toHaveText('←');
    await section(page, 'ride').click();
    expect(await rowIds(page)).toContain('faster');
    // leaving with "Stable" selected: the next opening starts on "Riding" again
    await section(page, 'stable').click();
    await done(page).click();
    await expect(menu(page)).toBeVisible();
    await page.locator('[data-entry="help"]').click();
    expect(await selected(page, 'helpSection')).toEqual(['ride']);
    expect(await rowIds(page)).toContain('faster');
    expect(watch.errors).toEqual([]);
  });

  test('M2: "Got it" leads to the menu and sets only the flag of the shown section', async ({
    page,
    browserName,
  }) => {
    await openGameMenu(page, test, browserName);
    expect(await settings(page)).toMatchObject({ controlsHelpSeen: true, stableHelpSeen: false });
    // "Stable": only the stable flag (the riding flag was already set and stays)
    await page.locator('[data-entry="help"]').click();
    await section(page, 'stable').click();
    await done(page).click();
    await expect(menu(page)).toBeVisible();
    expect(await settings(page)).toMatchObject({ controlsHelpSeen: true, stableHelpSeen: true });
  });

  test('M2: "Riding" leaves the stable flag alone', async ({ page, browserName }) => {
    await openGameMenu(page, test, browserName);
    await page.locator('[data-entry="help"]').click();
    await done(page).click();
    await expect(menu(page)).toBeVisible();
    expect(await settings(page)).toMatchObject({ controlsHelpSeen: true, stableHelpSeen: false });
  });

  test('M4: the menu tune plays, also on "Stable"', async ({ page, browserName }) => {
    await openGameMenu(page, test, browserName);
    await page.locator('[data-entry="help"]').click();
    await section(page, 'stable').click();
    await page.locator('body').click({ position: { x: 5, y: 395 } });
    await expect.poll(async () => (await audioState(page)).musicPlaying).toBe(true);
  });

  test('M5: green "Got it", no red button, the chosen value is not only a colour', async ({
    page,
    browserName,
  }) => {
    await openGameMenu(page, test, browserName);
    await page.locator('[data-entry="help"]').click();
    for (const value of ['ride', 'stable']) {
      await section(page, value).click();
      const report = await help(page)
        .locator('button')
        .evaluateAll((nodes) => {
          const probe = document.createElement('i');
          probe.style.background = 'var(--c-positive)';
          document.body.append(probe);
          const positive = getComputedStyle(probe).backgroundColor;
          probe.remove();
          return nodes.map((n) => {
            const css = getComputedStyle(n);
            const [r, g, b] = css.backgroundColor.match(/[\d.]+/g).map(Number);
            return {
              name: n.dataset.action ?? `${n.dataset.name}:${n.dataset.value}`,
              background: css.backgroundColor,
              border: css.borderTopColor,
              checked: n.getAttribute('aria-checked'),
              positive,
              red: r > 170 && g < 90 && b < 90,
            };
          });
        });
      for (const b of report) expect(b.red, `${b.name} is not red`).toBe(false);
      const got = report.find((b) => b.name === 'help-done');
      expect(got.background).toBe(got.positive);
      for (const name of ['helpSection', 'helpMode']) {
        const group = report.filter((b) => b.name.startsWith(`${name}:`));
        const on = group.filter((b) => b.checked === 'true');
        expect(on, name).toHaveLength(1);
        for (const off of group.filter((b) => b.checked === 'false')) {
          expect(off.border === on[0].border && off.background === on[0].background, name).toBe(
            false,
          );
        }
      }
    }
  });
});

test.describe('open again', () => {
  test('main menu entry opens the help, "Got it" leads back to the menu', async ({
    page,
    browserName,
  }) => {
    await openGameMenu(page, test, browserName);
    await page.locator('[data-entry="help"]').click();
    await expect(help(page)).toBeVisible();
    await done(page).click();
    await expect(menu(page)).toBeVisible();
    await expect(help(page)).toHaveCount(0);
  });

  test('pause menu: the help opens on top, "Got it" returns to the open pause menu', async ({
    page,
    browserName,
  }) => {
    await openGameMenu(page, test, browserName);
    await startFreeRide(page);
    await page.keyboard.press('Escape');
    await page.waitForFunction(() => window.__zhfTest.ride().paused);
    await page.locator('[data-action="help"]').click();
    await expect(help(page)).toBeVisible();
    expect(await screenName(page)).toBe('controlsHelp');
    await expect(page.locator('[data-name="helpSection"]')).toHaveCount(0);
    await expect(help(page).locator('[data-help-section="ride"]')).toHaveCount(1);
    const before = await rideState(page);
    await done(page).click();
    await expect(help(page)).toHaveCount(0);
    expect(await screenName(page)).toBe('ride');
    await expect(page.locator('[data-overlay="pause"]')).toBeVisible();
    // the ride did not go on
    await page.evaluate(
      () => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))),
    );
    const after = await rideState(page);
    expect(after.paused).toBe(true);
    expect(after.horse.z).toBe(before.horse.z);
    expect(after.horse.x).toBe(before.horse.x);
    // focus is back in the pause menu
    expect(
      await page.evaluate(() => document.activeElement.closest('[data-overlay="pause"]') !== null),
    ).toBe(true);
  });
});
