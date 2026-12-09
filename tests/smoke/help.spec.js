// SRT-012 in the browser: controls help on the first start, from the main menu and from the pause
// menu (rule 56).
//
// Only what no unit test can prove stays here (CLAUDE.md, "Browser-Tests sind die Ausnahme"): the
// boot sequence of main.js across screens with a real reload and the real localStorage, real
// keyboard focus, the real touch device, real layout and computed colours, and the pause menu over
// the live 3D ride. Rows, key caps, texts, the switch, the flags and where "Got it" leads are unit
// tested: help-panel.test.js, controls-help.test.js, help-sections.test.js, start-flow.test.js,
// settings-service.test.js, profile/register.test.js.
import { expect, test } from '@playwright/test';
import {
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

test.describe('first start', () => {
  // Why not a unit test: the boot sequence of main.js across the real screens, with a real reload
  // and the flag in the real localStorage. The sequence itself: start-flow.test.js.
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
    // reloading before "Got it" shows the help again: it was not closed yet
    await page.reload();
    await expect(help(page)).toBeVisible();
    expect((await storeSection(page, 'settings')).controlsHelpSeen).toBe(false);
    await done(page).click();
    await expect(menu(page)).toBeVisible();
    expect((await settings(page)).controlsHelpSeen).toBe(true);
    await page.reload();
    await expect(menu(page)).toBeVisible();
    await expect(help(page)).toHaveCount(0);
    expect(watch.errors).toEqual([]);
  });
});

test.describe('content and switch', () => {
  // Why not a unit test: real keyboard focus after the click on the menu entry. The rows, key caps,
  // texts and the switch: help-panel.test.js and controls-help.test.js.
  test('desktop: opened from the menu, the keyboard focus is on the keyboard option', async ({
    page,
    browserName,
  }) => {
    await openGameMenu(page, test, browserName, { lang: 'de' });
    await page.locator('[data-entry="help"]').click();
    await expect(page.locator('[data-name="helpMode"][data-value="keyboard"]')).toBeFocused();
  });

  // Why not a unit test: real layout, size and hit tests at a phone viewport.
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
  // Why not a unit test: the real touch device sets the input mode, and the glyph is really
  // visible (computed CSS).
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
  // Why not a unit test: computed CSS colours in the real browser.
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
  // Why not a unit test: the help is pushed over the paused live 3D ride (the horse must not move
  // over real frames) and the real keyboard focus returns to the pause menu. The screen's own
  // parameters and where "Got it" leads: controls-help.test.js.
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
