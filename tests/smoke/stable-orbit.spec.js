// STA-031 in the browser: walking round the horse while grooming
// (docs/specs/pferdestall/STA-031-rundum-putzen.md). Only what no unit test can prove stays here:
// real touch and mouse input on the stage (no scroll, no zoom, the press on free space against the
// press on the horse), real key events, the real WebGL picture from the wall side (no wall in front
// of the horse) and the laid-out px of the turn buttons and the free strip at 568 x 320. The rules,
// the decision of a press, the buttons, the keys, the hint and the camera poses are unit-tested in
// orbit.test.js, stable-screen.test.js, stable-hud.test.js, stable-layout.test.js, stable-keys.test.js,
// groom.test.js, orbit-camera.test.js and stable-scene.test.js. The tests read the screen through
// `__zhfTest.stable()` (`orbit` = { yaw, cut, hiddenHorses, turning }) and wait for `settled`.
// Chromium only (WebGL, CDP touch). The tablet (1024 x 768) is the target device.
import { expect, test } from '@playwright/test';
import { TOOL_SPOTS } from '../../src/domain/stable/grooming.js';
import { freshGrooming } from '../../src/domain/stable/horse-record.js';
import { createFinger, openGame, storeSection, watchPage } from './helpers.js';

test.skip(({ browserName }) => browserName !== 'chromium', 'WebGL, CDP touch');

const WAIT = { polling: 100, timeout: 150_000 };
const TAU = 2 * Math.PI;

/** A black horse (a coat far darker than the plaster, the wood and the bricks) in box 1. */
const saveOf = () => ({
  version: 2,
  stable: {
    horses: {
      1: {
        name: 'Blitz',
        coat: 'black',
        marking: 'none',
        needs: { hunger: false, thirst: false, sweaty: false, grooming: freshGrooming() },
      },
    },
    selectedBox: 1,
    caredCount: 0,
    metBoxes: [],
    nameAnswered: true,
  },
  settings: { lang: 'en', stableHelpSeen: true, graphicsAuto: false, graphicsLevel: 'low' },
});

const snap = (page) => page.evaluate(() => window.__zhfTest.stable());
const settled = (page) =>
  page.waitForFunction(() => window.__zhfTest.stable()?.settled === true, null, WAIT);
const press = (page, id) => page.locator(`[data-stable-button="${id}"]`).click();
const yawOf = async (page) => (await snap(page)).orbit.yaw;
/** The yaw as an angle in [0, 2 pi): the view direction, whatever the number of rounds. */
const angleOf = (yaw) => ((yaw % TAU) + TAU) % TAU;
const near = (a, b, tol = 0.02) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b))) < tol;

async function startGroom(page) {
  await openGame(page, { save: saveOf(), lang: 'en' });
  await page.locator('[data-screen="menu"]').waitFor();
  await page.locator('[data-entry="stable"]').click();
  await settled(page);
  const s = await snap(page);
  const mid = s.anchors.board;
  await page.mouse.click(
    mid.reduce((sum, p) => sum + p.x, 0) / mid.length,
    mid.reduce((sum, p) => sum + p.y, 0) / mid.length + 40,
  );
  await page.waitForFunction(() => window.__zhfTest.stable()?.view === 'close', null, WAIT);
  await settled(page);
  await press(page, 'groom');
  await page.waitForFunction(() => window.__zhfTest.stable()?.selection === 'groom', null, WAIT);
  await settled(page);
}

/** The pixels of the 3D canvas at CSS points (read in a frame, where the buffer is valid). */
const pixelsAt = (page, points) =>
  page.evaluate(
    (list) =>
      new Promise((resolve) => {
        requestAnimationFrame(() => {
          const canvas = document.querySelector('canvas.scene-canvas');
          const box = canvas.getBoundingClientRect();
          const probe = document.createElement('canvas');
          probe.width = canvas.width;
          probe.height = canvas.height;
          const context = probe.getContext('2d', { willReadFrequently: true });
          context.drawImage(canvas, 0, 0);
          resolve(
            list.map((p) => {
              const x = Math.round(((p.x - box.x) / box.width) * canvas.width);
              const y = Math.round(((p.y - box.y) / box.height) * canvas.height);
              const [r, g, b] = context.getImageData(x, y, 1, 1).data;
              return { r, g, b, luma: 0.2126 * r + 0.7152 * g + 0.0722 * b };
            }),
          );
        });
      }),
    points,
  );

/** The free area of the picture: left of the strip of the tools, below the top bar. */
const freeOf = (s) => {
  const tools = s.buttons.filter((b) =>
    ['curry', 'dandy', 'body', 'comb', 'sponge', 'hoofPick'].includes(b.id),
  );
  const right = Math.min(...tools.map((b) => b.rect.x)) - 8;
  return { x0: 0, x1: right, y0: 60 };
};

/** The middle of the wider free strip beside the horse (its spots), and how wide it is. */
function gapOf(s) {
  const free = freeOf(s);
  const xs = Object.values(s.spots)
    .filter(Boolean)
    .map((p) => p.x);
  const left = Math.min(...xs) - free.x0;
  const right = free.x1 - Math.max(...xs);
  const wide = left >= right ? 'left' : 'right';
  const width = Math.max(left, right);
  const x = wide === 'left' ? Math.min(...xs) / 2 : (Math.max(...xs) + free.x1) / 2;
  return { x, width, y: free.y0 + 200 };
}

const noScrollOrZoom = (page) =>
  page.evaluate(() => ({
    x: window.scrollX,
    y: window.scrollY,
    scale: window.visualViewport.scale,
  }));

// --- tablet, touch ---------------------------------------------------------------------------

test.describe('walking round the horse on the tablet', () => {
  test.use({ viewport: { width: 1024, height: 768 }, hasTouch: true });

  // Why a browser test: only a real finger (CDP touch) shows that the browser hands the swipe on
  // free space to the stage without scrolling, zooming or selecting, and that a press on the horse
  // strokes instead of turning (rule 40). The decision itself is unit-tested (orbit.test.js).
  test('a finger swipe on free space turns the view; a press on the horse does not', async ({
    page,
  }) => {
    test.setTimeout(240_000);
    const watch = watchPage(page);
    await startGroom(page);
    const finger = await createFinger(page);
    const s = await snap(page);
    expect(s.orbit.yaw).toBe(0);
    const gap = gapOf(s);
    expect(gap.width, 'a free strip beside the horse').toBeGreaterThanOrEqual(44);
    const from = { x: gap.x, y: gap.y };
    await finger.down(from.x, from.y);
    for (let i = 1; i <= 10; i += 1) await finger.move(from.x - i * 8, from.y + i);
    await finger.up();
    await settled(page);
    const turned = await yawOf(page);
    expect(turned, 'a swipe to the left makes the yaw grow').toBeGreaterThan(0.1);
    expect(await noScrollOrZoom(page)).toEqual({ x: 0, y: 0, scale: 1 });
    // the view stays where the finger left it
    await page.waitForTimeout(400);
    expect(await yawOf(page)).toBeCloseTo(turned, 6);

    // a press on the horse (a spot of it) and a wipe sideways does not turn the view
    await press(page, 'orbitRight');
    await settled(page);
    await press(page, 'orbitLeft');
    await settled(page);
    const before = await yawOf(page);
    const now = await snap(page);
    const spot = Object.values(now.spots).find(Boolean);
    await finger.down(spot.x, spot.y);
    for (let i = 1; i <= 10; i += 1) await finger.move(spot.x - i * 6, spot.y);
    await finger.up();
    await settled(page);
    expect(await yawOf(page)).toBeCloseTo(before, 6);
    expect(watch.errors).toEqual([]);
  });

  // Why a browser test: the real WebGL picture. The cut of the walls and the left out neighbours
  // are proved in unit tests as numbers (orbit-camera.test.js: sight rays), but only the picture
  // shows that the wall side has no wall in front of the horse: a black horse is far darker than
  // the wall, wood and bricks, so its body points must be dark pixels. The taps and strokes on the
  // far legs are unit-tested for the hit volumes (hit-volumes.test.js); here the real tap counts.
  test('the wall side shows the horse without a wall in front, and its far leg can be groomed', async ({
    page,
  }) => {
    test.setTimeout(240_000);
    const watch = watchPage(page);
    await startGroom(page);
    await press(page, 'orbitLeft');
    await settled(page);
    await press(page, 'orbitLeft');
    await settled(page);
    const s = await snap(page);
    expect(near(angleOf(s.orbit.yaw), Math.PI)).toBe(true);
    expect(s.orbit.cut).toBe(true);
    const body = ['neckShoulder', 'backBelly', 'croup']
      .map((spot) => s.spots[spot])
      .filter(Boolean);
    expect(body.length, 'body spots in view').toBe(3);
    const pixels = await pixelsAt(page, body);
    const dark = pixels.filter((p) => p.luma < 80).length;
    expect(dark, JSON.stringify(pixels)).toBeGreaterThanOrEqual(Math.ceil(body.length * 0.6));

    // the far leg (the right front leg, now the near one) takes a tap with its tool
    const tool = Object.keys(TOOL_SPOTS).find((name) => TOOL_SPOTS[name].includes('legFR'));
    await press(page, tool);
    await page.waitForFunction((t) => window.__zhfTest.stable()?.held === t, tool, WAIT);
    const leg = (await snap(page)).spots.legFR;
    expect(leg, 'legFR is in view from the wall side').not.toBeNull();
    await page.mouse.click(leg.x, leg.y);
    await settled(page);
    const grooming = (await storeSection(page, 'stable')).horses[1].needs.grooming;
    expect(grooming[tool].legFR, 'the tap counted strokes on legFR').toBeGreaterThan(0);

    // back to the aisle side with the selection closed
    await press(page, 'back');
    await settled(page);
    expect(angleOf((await snap(page)).orbit.yaw)).toBeCloseTo(0, 6);
    expect(watch.errors).toEqual([]);
  });

  // Why a browser test: the real glide of the camera in the real picture with the real buttons; the
  // stops and directions are unit-tested (orbit.test.js nextStop, stable-screen.test.js).
  test('four turns to the right come round to the aisle side again', async ({ page }) => {
    test.setTimeout(240_000);
    const watch = watchPage(page);
    await startGroom(page);
    for (let i = 0; i < 4; i += 1) {
      await press(page, 'orbitRight');
      await settled(page);
    }
    expect(near(angleOf(await yawOf(page)), 0)).toBe(true);
    expect((await snap(page)).orbit.cut).toBe(false);
    expect(watch.errors).toEqual([]);
  });
});

// --- PC, mouse and keyboard ------------------------------------------------------------------

test.describe('walking round the horse with mouse and keyboard', () => {
  test.use({ viewport: { width: 1024, height: 768 } });

  // Why a browser test: a real mouse drag with the button held (pointer capture) and real key
  // events with the real focus (a focused button must not eat the arrow keys); the decisions are
  // unit-tested (stable-keys.test.js, stable-screen.test.js).
  test('dragging beside the horse and the arrow keys turn the view', async ({ page }) => {
    test.setTimeout(240_000);
    const watch = watchPage(page);
    await startGroom(page);
    const s = await snap(page);
    const gap = gapOf(s);
    await page.mouse.move(gap.x, gap.y);
    await page.mouse.down();
    for (let i = 1; i <= 10; i += 1) await page.mouse.move(gap.x - i * 8, gap.y);
    await page.mouse.up();
    await settled(page);
    expect(await yawOf(page)).toBeGreaterThan(0.1);
    await page.keyboard.press('ArrowRight');
    await settled(page);
    await page.keyboard.press('ArrowRight');
    await settled(page);
    expect(await yawOf(page)).toBeLessThan(0);
    // the arrows do not change the horse, and the selection stays open
    const after = await snap(page);
    expect(after.box).toBe(1);
    expect(after.selection).toBe('groom');
    expect(watch.errors).toEqual([]);
  });
});

// --- the phone (rule 36, limit case) ---------------------------------------------------------

test.describe('walking round the horse on the phone @variant', () => {
  test.use({ viewport: { width: 568, height: 320 }, hasTouch: true });

  // Why a browser test: the laid-out px of the real CSS (the turn buttons of 44 x 44, no overlap
  // with the horse) and the real picture at the smallest window; the numbers of the layout and the
  // camera are unit-tested (stable-layout.test.js, orbit-camera.test.js).
  test('the turn buttons are 44 x 44, and a free strip of 44 px stays at every quarter @variant', async ({
    page,
  }) => {
    test.setTimeout(240_000);
    const watch = watchPage(page);
    await startGroom(page);
    for (let i = 0; i < 4; i += 1) {
      const s = await snap(page);
      for (const id of ['orbitLeft', 'orbitRight']) {
        const b = s.buttons.find((x) => x.id === id);
        expect(b, id).toBeDefined();
        expect(b.rect.width, `${id} width`).toBeGreaterThanOrEqual(44);
        expect(b.rect.height, `${id} height`).toBeGreaterThanOrEqual(44);
      }
      const free = freeOf(s);
      for (const p of Object.values(s.spots).filter(Boolean)) {
        expect(p.x, 'a spot in the free area').toBeGreaterThan(free.x0);
        expect(p.x, 'a spot in the free area').toBeLessThan(free.x1);
      }
      expect(gapOf(s).width, `free strip at quarter ${i}`).toBeGreaterThanOrEqual(44);
      await press(page, 'orbitLeft');
      await settled(page);
    }
    expect(watch.errors).toEqual([]);
  });
});
