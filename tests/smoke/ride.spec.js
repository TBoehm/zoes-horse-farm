// SRT-002 and SRT-003 in the browser: only what no unit test can prove (real WebGL picture, real
// keyboard focus and keys, real touch, layout in px, several screens end to end, save and reload).
// The riding rules, the pause menu flow, the camera toggle and the settings are unit tests:
// src/adapters/ui/screens/ride-screen.test.js, src/adapters/ui/settings-screen.test.js,
// src/application/*.test.js. The tests read the state through the hook `window.__zhfTest`;
// time-based waits are replaced by "wait for state" (the software renderer of CI is slow).
import { expect, test } from '@playwright/test';
import {
  canvasScreenshotSize,
  createFinger,
  jumpOverCross,
  openGameMenu,
  rideState,
  screenName,
  startFreeRide,
  storeSection,
  waitForRide,
  watchPage,
} from './helpers.js';

// A small window keeps the software renderer of the CI browser fast enough
test.use({ viewport: { width: 640, height: 400 } });

test.describe('free riding (SRT-002)', () => {
  // Why not a unit test: the real WebGL picture (pixels), the real console and the real network.
  test('starts, renders a non-blank 3D scene without console errors or asset files', async ({
    page,
    browserName,
  }) => {
    const watch = watchPage(page);
    await openGameMenu(page, test, browserName);
    await startFreeRide(page);
    // a few frames later the canvas shows a real scene, not one flat colour
    await page.waitForFunction(
      () => document.querySelector('canvas.scene-canvas')?.clientWidth > 0,
    );
    expect(await canvasScreenshotSize(page)).toBeGreaterThan(30_000);
    await page.waitForLoadState('networkidle');
    expect(watch.errors).toEqual([]);
    expect(watch.forbidden).toEqual([]);
  });

  // Why not a unit test: real keyboard focus (focus in the dialog, Tab navigation, Space on a
  // focused button is the browser's own click) and which pause buttons are visible under the CSS.
  test('pause menu: Esc continues, Tab stays inside, Space presses the focused button', async ({
    page,
    browserName,
  }) => {
    await openGameMenu(page, test, browserName);
    await startFreeRide(page);
    await page.keyboard.press('Escape');
    await page.waitForFunction(() => window.__zhfTest.ride().paused);
    // the "Reload" button exists only while a lost WebGL context does not come back
    await expect(page.locator('[data-overlay="pause"] [data-action]:visible')).toHaveCount(6);
    await expect(page.locator('[data-action="resume"]')).toBeFocused();
    // Tab never leaves the buttons of the dialog
    for (let i = 0; i < 6; i += 1) await page.keyboard.press('Tab');
    expect(
      await page.evaluate(() => document.activeElement.closest('[data-overlay="pause"]') !== null),
    ).toBe(true);
    // Esc in the pause menu continues the ride
    await page.keyboard.press('Escape');
    await page.waitForFunction(() => !window.__zhfTest.ride().paused);
    // Space on a focused menu button is not swallowed by the game: it presses the button
    await page.keyboard.press('Escape');
    await page.waitForFunction(() => window.__zhfTest.ride().paused);
    await expect(page.locator('[data-action="resume"]')).toBeFocused();
    await page.keyboard.press('Space');
    await page.waitForFunction(() => !window.__zhfTest.ride().paused);
  });

  // Why not a unit test: several screens through the real app and main.js (settings pushed over the
  // paused ride, back to a visible pause menu, the real menu screen after "to menu").
  test('pause menu: settings keep the pause, "to menu" leaves', async ({ page, browserName }) => {
    await openGameMenu(page, test, browserName);
    await startFreeRide(page);
    await page.keyboard.press('Escape');
    await page.locator('[data-action="settings"]').click();
    await expect(page.locator('.panel-settings')).toBeVisible();
    await page.locator('.panel-settings [data-action="back"]').click();
    await expect(page.locator('[data-overlay="pause"]')).toBeVisible();
    await page.locator('[data-action="quit"]').click();
    await expect(page.locator('[data-screen="menu"]')).toBeVisible();
    expect(await screenName(page)).toBe('menu');
  });

  // Why not a unit test: the real "c" key and the saved camera in real localStorage across a real
  // reload (the toggle itself is in ride-screen.test.js).
  test('C toggles the camera and the choice survives a reload', async ({ page, browserName }) => {
    await openGameMenu(page, test, browserName);
    expect((await startFreeRide(page)).cameraMode).toBe('follow');
    await page.keyboard.press('c');
    await page.waitForFunction(() => window.__zhfTest.ride().cameraMode === 'rider');
    expect((await storeSection(page, 'settings')).camera).toBe('rider');
    await page.reload();
    await page.locator('[data-entry="free"]').click();
    expect((await waitForRide(page)).cameraMode).toBe('rider');
  });

  // Why not a unit test: the real engine (WebGL) runs the ride at the chosen level, and a real
  // reload keeps the manual level (the crash guard of the real page lifecycle does not lower it).
  test('the graphics choice is applied in the ride and kept after a reload', async ({
    page,
    browserName,
  }) => {
    await openGameMenu(page, test, browserName);
    await page.locator('[data-entry="settings"]').click();
    // a manual choice is saved, automatic is off, and it is used in the ride
    await page.locator('[data-name="graphics"][data-value="medium"]').click();
    expect(await storeSection(page, 'settings')).toMatchObject({
      graphicsAuto: false,
      graphicsLevel: 'medium',
    });
    await page.locator('[data-action="back"]').click();
    expect((await startFreeRide(page)).graphicsLevel).toBe('medium');
    await page.reload();
    expect(await storeSection(page, 'settings')).toMatchObject({
      graphicsAuto: false,
      graphicsLevel: 'medium',
    });
  });
});

test.describe('touch controls (SRT-002)', { tag: '@variant' }, () => {
  test.use({ viewport: { width: 900, height: 420 }, hasTouch: true, isMobile: true });

  // Why not a unit test: sizes in px at a real viewport and real taps that reach each button.
  test('joystick, gallop, jump, pause and camera are visible and at least 44x44 px', async ({
    page,
    browserName,
  }) => {
    test.skip(browserName === 'firefox', 'isMobile is not supported by Firefox');
    await openGameMenu(page, test, browserName);
    expect(await page.evaluate(() => window.__zhfTest.touchMode())).toBe(true);
    await page.locator('[data-entry="free"]').tap();
    await waitForRide(page, 'free');
    for (const selector of [
      '[data-control="joystick"]',
      '.touch-gallop',
      '.touch-jump',
      '.touch-pause',
      '.touch-camera',
    ]) {
      const box = await page.locator(selector).boundingBox();
      expect(box, selector).not.toBeNull();
      expect(box.width, `${selector} width`).toBeGreaterThanOrEqual(44);
      expect(box.height, `${selector} height`).toBeGreaterThanOrEqual(44);
    }
    // "Gallop" shows whether it is on, and the horse starts with it off (rule 39)
    await expect(page.locator('.touch-gallop')).toHaveAttribute('aria-pressed', 'false');
    await page.locator('.touch-gallop').tap();
    await expect(page.locator('.touch-gallop')).toHaveAttribute('aria-pressed', 'true');
    // the pause button pauses; the pause menu is usable by touch
    await page.locator('.touch-pause').tap();
    await page.waitForFunction(() => window.__zhfTest.ride().paused);
    await expect(page.locator('[data-action="resume"]')).toBeVisible();
    // the camera button toggles
    await page.locator('[data-action="resume"]').tap();
    await page.locator('.touch-camera').tap();
    await page.waitForFunction(() => window.__zhfTest.ride().cameraMode === 'rider');
  });

  // Why not a unit test: a real touch drag through nipplejs (force and angle from real pointer
  // events and the element geometry) and the real "end" event on release.
  test('dragging the joystick rides: speed rises, the horse turns, no page errors', async ({
    page,
    browserName,
  }) => {
    test.skip(browserName !== 'chromium', 'CDP touch input needs Chromium');
    const watch = watchPage(page);
    await openGameMenu(page, test, browserName);
    await page.locator('[data-entry="free"]').tap();
    const start = await waitForRide(page, 'free');
    expect(start.horse.speed).toBe(0);
    const box = await page.locator('[data-control="joystick"]').boundingBox();
    const cx = box.x + box.width / 2;
    const cy = box.y + box.height / 2;
    const finger = await createFinger(page);

    // push forward and to the right: the horse speeds up and turns right (heading decreases)
    await finger.down(cx, cy);
    await finger.move(cx + 10, cy - 10);
    await finger.move(cx + 40, cy - 60);
    await finger.move(cx + 45, cy - 62);
    await page.waitForFunction(() => window.__zhfTest.ride().horse.speed > 0.5, null, {
      polling: 100,
    });
    await page.waitForFunction(() => window.__zhfTest.ride().horse.heading < -0.05, null, {
      polling: 100,
    });
    const moving = await rideState(page);
    expect(moving.horse.gait).not.toBe('halt');

    // the stick released: steering and throttle stop (the speed stays, like after releasing W)
    await finger.up();
    const frames = (n) =>
      page.evaluate(
        (count) =>
          new Promise((resolve) => {
            let left = count;
            const tick = () => (--left <= 0 ? resolve() : requestAnimationFrame(tick));
            requestAnimationFrame(tick);
          }),
        n,
      );
    await frames(6); // the turn rate eases out
    const released = await rideState(page);
    await frames(6);
    const later = await rideState(page);
    expect(Math.abs(later.horse.heading - released.horse.heading)).toBeLessThan(0.03);
    expect(Math.abs(later.horse.speed - released.horse.speed)).toBeLessThan(0.3);
    expect(watch.errors).toEqual([]);
  });

  // Why not a unit test: a real downward touch drag (the angle convention of nipplejs) reaching
  // the simulation as rein-back; the mapping itself is in joystick-mapping.test.js.
  test('dragging the joystick straight down from halt reins the horse back', async ({
    page,
    browserName,
  }) => {
    test.skip(browserName !== 'chromium', 'CDP touch input needs Chromium');
    const watch = watchPage(page);
    await openGameMenu(page, test, browserName);
    await page.locator('[data-entry="free"]').tap();
    const start = await waitForRide(page, 'free');
    expect(start.horse.speed).toBe(0);
    const box = await page.locator('[data-control="joystick"]').boundingBox();
    const cx = box.x + box.width / 2;
    const cy = box.y + box.height / 2;
    const finger = await createFinger(page);

    await finger.down(cx, cy);
    await finger.move(cx, cy + 20);
    await finger.move(cx, cy + 60);
    await page.waitForFunction(() => window.__zhfTest.ride().horse.gait === 'back', null, {
      polling: 100,
    });
    expect((await rideState(page)).horse.speed).toBeLessThan(0);

    // released: the horse stops
    await finger.up();
    await page.waitForFunction(() => window.__zhfTest.ride().horse.speed === 0, null, {
      polling: 100,
    });
    expect(watch.errors).toEqual([]);
  });

  // Why not a unit test: a real viewport change fires resize, the notice is visible under the real
  // CSS, and main.js wires the notice to the pause (notices.test.js and ride-screen.test.js cover
  // the parts).
  test('turning to portrait pauses the ride and shows the rotate notice', async ({
    page,
    browserName,
  }) => {
    test.skip(browserName === 'firefox', 'isMobile is not supported by Firefox');
    await openGameMenu(page, test, browserName);
    await page.locator('[data-entry="free"]').tap();
    await waitForRide(page, 'free');
    await page.setViewportSize({ width: 420, height: 900 });
    await expect(page.locator('[data-notice="rotate"]')).toBeVisible();
    await page.waitForFunction(() => window.__zhfTest.ride().paused);
    await page.setViewportSize({ width: 900, height: 420 });
    await expect(page.locator('[data-notice="rotate"]')).toBeHidden();
  });

  // Why not a unit test: button heights and positions in px at a real viewport.
  test('menus fit the low landscape screen and every button is at least 44 px high', async ({
    page,
    browserName,
  }) => {
    test.skip(browserName === 'firefox', 'isMobile is not supported by Firefox');
    await openGameMenu(page, test, browserName);
    const heights = await page.evaluate(() =>
      [...document.querySelectorAll('[data-screen="menu"] button')].map((b) => [
        b.getBoundingClientRect().height,
        b.getBoundingClientRect().bottom,
      ]),
    );
    expect(heights).toHaveLength(6);
    for (const [height, bottom] of heights) {
      expect(height).toBeGreaterThanOrEqual(44);
      expect(bottom).toBeLessThanOrEqual(420);
    }
  });
});

test.describe('no touch controls without touch mode', () => {
  // Why not a unit test: computed visibility under the real CSS (.touch-controls[hidden]).
  test('the desktop ride has no touch controls, only the pause hint', async ({
    page,
    browserName,
  }) => {
    await openGameMenu(page, test, browserName);
    await startFreeRide(page);
    await expect(page.locator('.touch-controls')).toBeHidden();
    await expect(page.locator('.ride-hint')).toBeVisible();
  });
});

test.describe('jumping in free mode (SRT-003)', () => {
  // Why not a unit test: a real keyboard ride over the cross end to end, and the jump in real
  // localStorage at once and after a real reload (the counting is in ride-session.test.js).
  test('a jump over the cross counts once and is saved at once', async ({ page, browserName }) => {
    test.setTimeout(150_000);
    await openGameMenu(page, test, browserName);
    await startFreeRide(page);
    expect((await storeSection(page, 'progress')).jumps).toBe(0);

    await jumpOverCross(page);
    // the jump is counted and saved immediately (also visible after a reload)
    await expect.poll(async () => (await storeSection(page, 'progress')).jumps).toBe(1);
    const saved = await page.evaluate(
      (key) => JSON.parse(localStorage.getItem(key)).progress.jumps,
      'zoes-horse-farm.save',
    );
    expect(saved).toBe(1);
    await page.reload();
    await page.locator('[data-screen="menu"]').waitFor();
    expect((await storeSection(page, 'progress')).jumps).toBe(1);
  });
});

// STA-007: the ride shows the selected horse (coat and marking of its box)
test.describe('the selected horse in the ride (STA-007)', () => {
  const stableSave = (selectedBox) => ({
    version: 2,
    stable: {
      horses: { 1: { name: 'Blitz' }, 3: {}, 4: {} },
      selectedBox,
      metBoxes: [3, 4],
      nameAnswered: true,
    },
  });

  /**
   * Mean brightness (0..1) of a window of 5 % x 8 % of the picture at 50 % / 72 %, where the
   * hindquarters of the horse are seen from behind at 640 x 400 (free riding and course 1).
   * Measured on the software renderer: grey 0.64 to 0.67, black 0.15 to 0.17 (the sand around the
   * horse is bright), so the limits sit far from both.
   */
  const horseBrightness = (page) =>
    page.evaluate(
      () =>
        new Promise((resolve) => {
          requestAnimationFrame(() => {
            const canvas = document.querySelector('canvas.scene-canvas');
            const w = Math.round(canvas.width * 0.05);
            const h = Math.round(canvas.height * 0.08);
            const x = Math.round(canvas.width * 0.5 - w / 2);
            const y = Math.round(canvas.height * 0.72 - h / 2);
            const probe = document.createElement('canvas');
            probe.width = 16;
            probe.height = 12;
            const context = probe.getContext('2d', { willReadFrequently: true });
            context.drawImage(canvas, x, y, w, h, 0, 0, probe.width, probe.height);
            const { data } = context.getImageData(0, 0, probe.width, probe.height);
            let sum = 0;
            for (let i = 0; i < data.length; i += 4) {
              sum += 0.2126 * data[i] + 0.7152 * data[i + 1] + 0.0722 * data[i + 2];
            }
            resolve(sum / (data.length / 4) / 255);
          });
        }),
    );

  async function rideBrightness(page, browserName, selectedBox) {
    await openGameMenu(page, test, browserName, { save: stableSave(selectedBox) });
    await startFreeRide(page);
    // the horse stands at the start; the mean of a few frames smooths the camera sway
    let sum = 0;
    for (let i = 0; i < 4; i++) sum += await horseBrightness(page);
    return sum / 4;
  }

  // Why not a unit test: the coat of the horse in the real WebGL picture (pixels). That the course
  // ride gives the horse the same look is in ride-screen.test.js.
  test('free: the grey horse of box 4 is much brighter than the black horse of box 3', async ({
    page,
    browser,
    browserName,
  }) => {
    const grey = await rideBrightness(page, browserName, 4);
    // its own context: the save game of the first page must not be seen
    const other = await browser.newContext({ viewport: { width: 640, height: 400 } });
    const black = await rideBrightness(await other.newPage(), browserName, 3);
    await other.close();
    expect(grey).toBeGreaterThan(0.45);
    expect(black).toBeLessThan(0.35);
  });
});
