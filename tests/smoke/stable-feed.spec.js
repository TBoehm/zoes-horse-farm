// STA-018 in the browser: feeding and watering (docs/specs/pferdestall/STA-018-fuettern-traenken.md).
// Browser tests exist only for what no unit test can prove: the real WebGL picture, real layout in
// px, real mouse and touch input, and save and reload in the browser; each test says why. The rules,
// texts and flows are unit-tested next to their files. The tests read the screen through
// `__zhfTest.stable()` and the save with `store('stable')`; they wait for `settled` and
// `expect.poll`, never for fixed times. Chromium only (WebGL, CDP touch). The tablet (1024 x 768)
// is the target device; 568 x 320 is the phone that must keep working.
import { expect, test } from '@playwright/test';
import { EXTRAS } from '../../src/domain/stable/care.js';
import { createFinger, openGame, storeSection, watchPage } from './helpers.js';

test.skip(({ browserName }) => browserName !== 'chromium', 'WebGL, CDP touch');

const WAIT = { polling: 100, timeout: 120_000 };
const ITEMS = ['hay', 'water', 'treat', 'carrot', 'apple'];
/** The smallest change of the crop around the mouth that counts as "the horse moved" (0..1). */
const MOVED = 0.02;
/** The share of the picture around the mouth that shows the jaw (the head crop is 0.2). */
const JAW_SHARE = 0.08;

const settings = { lang: 'en', stableHelpSeen: true };
/** Box 1 "Blitz" with the given needs, box 3 "Sturm" a pony that was never ridden. */
const feedSave = (needs = { hunger: true, thirst: true }, extra = {}) => ({
  version: 2,
  stable: {
    horses: {
      1: { name: 'Blitz', coat: 'bay', marking: 'star', needs },
      3: { name: 'Sturm', size: 'pony' },
    },
    selectedBox: 1,
    caredCount: 0,
    metBoxes: [3],
    nameAnswered: true,
  },
  settings: { ...settings, ...extra },
});
const FEED_SAVE = feedSave();

const snap = (page) => page.evaluate(() => window.__zhfTest.stable());
const settled = (page) =>
  page.waitForFunction(() => window.__zhfTest.stable()?.settled === true, null, WAIT);
const viewIs = (page, view) =>
  page.waitForFunction((v) => window.__zhfTest.stable()?.view === v, view, WAIT);
const selectionIs = (page, name) =>
  page.waitForFunction((n) => window.__zhfTest.stable()?.selection === n, name, WAIT);
const heldIs = (page, item) =>
  page.waitForFunction((i) => window.__zhfTest.stable()?.held === i, item, WAIT);
const boxIs = (page, box) =>
  page.waitForFunction((b) => window.__zhfTest.stable()?.box === b, box, WAIT);
const press = (page, id) => page.locator(`[data-stable-button="${id}"]`).click();
const centreOf = (box) => ({ x: box.x + box.width / 2, y: box.y + box.height / 2 });
const button = (s, id) => s.buttons.find((b) => b.id === id);
const buttonCentre = async (page, id) => centreOf(button(await snap(page), id).rect);
const horseOf = (s, box) => s.horses.find((x) => x.box === box);
const boxOf = (s, box) => s.boxes.find((x) => x.box === box);
const saved = async (page, box = 1) => (await storeSection(page, 'stable')).horses[box];
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const apart = (a, b) =>
  a.x + a.width <= b.x || b.x + b.width <= a.x || a.y + a.height <= b.y || b.y + b.height <= a.y;

/**
 * A page of its own in a new context: `openGame` writes a save only into an empty storage, so every
 * variant of a save needs a storage of its own.
 */
async function freshPage(browser, testInfo) {
  const context = await browser.newContext({
    baseURL: testInfo.project.use.baseURL,
    viewport: { width: 1024, height: 768 },
    hasTouch: true,
  });
  return { page: await context.newPage(), close: () => context.close() };
}

async function openStable(page, save = FEED_SAVE, lang = 'en') {
  await openGame(page, { save, lang });
  await page.locator('[data-screen="menu"]').waitFor();
  await page.locator('[data-entry="stable"]').click();
  await settled(page);
}

async function openClose(page) {
  const s = await snap(page);
  const mid = s.anchors.board;
  const x = mid.reduce((sum, p) => sum + p.x, 0) / mid.length;
  const y = mid.reduce((sum, p) => sum + p.y, 0) / mid.length;
  await page.mouse.click(x, y + 40);
  await viewIs(page, 'close');
  await settled(page);
}

/** Reloads the page and walks back into the close view of the stable. */
async function reopenClose(page) {
  await page.reload();
  await page.locator('[data-screen="menu"]').waitFor();
  await page.locator('[data-entry="stable"]').click();
  await settled(page);
  await openClose(page);
}

async function openFeed(page, save = FEED_SAVE) {
  await openStable(page, save);
  await openClose(page);
  await press(page, 'feed');
  await selectionIs(page, 'feed');
  await settled(page);
}

/** Leaves the selection and walks to box 3 (the pony), then opens the feed selection there. */
async function openFeedInBox3(page) {
  await page.keyboard.press('Escape');
  await selectionIs(page, null);
  await press(page, 'next');
  await boxIs(page, 3);
  await settled(page);
  await press(page, 'feed');
  await selectionIs(page, 'feed');
  await settled(page);
}

/** Chooses an item with a tap on its button. */
async function choose(page, item) {
  await press(page, item);
  await heldIs(page, item);
}

/** A mouse drag from a point to a point in steps. */
async function drag(page, from, to) {
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  for (let i = 1; i <= 8; i++) {
    await page.mouse.move(from.x + ((to.x - from.x) * i) / 8, from.y + ((to.y - from.y) * i) / 8);
  }
  await page.mouse.up();
}

/** Takes the item with a drag from its button to a point. */
async function dragItem(page, item, to) {
  await drag(page, await buttonCentre(page, item), to);
}

const crop = (page, point, share = 0.2) =>
  page.evaluate(
    ({ p, share }) =>
      new Promise((resolve) =>
        requestAnimationFrame(() => {
          const canvas = document.querySelector('canvas.scene-canvas');
          const sx = canvas.width / window.innerWidth;
          const sy = canvas.height / window.innerHeight;
          const w = Math.round(canvas.width * share);
          const h = Math.round(canvas.height * share);
          const probe = document.createElement('canvas');
          probe.width = 32;
          probe.height = 24;
          const context = probe.getContext('2d', { willReadFrequently: true });
          context.drawImage(
            canvas,
            Math.round(p.x * sx - w / 2),
            Math.round(p.y * sy - h / 2),
            w,
            h,
            0,
            0,
            32,
            24,
          );
          const data = context.getImageData(0, 0, 32, 24).data;
          const out = [];
          for (let i = 0; i < data.length; i += 4) {
            out.push(0.2126 * data[i] + 0.7152 * data[i + 1] + 0.0722 * data[i + 2]);
          }
          resolve(out);
        }),
      ),
    { p: point, share },
  );
const difference = (a, b) => a.reduce((sum, v, i) => sum + Math.abs(v - b[i]), 0) / a.length / 255;
const attach = async (page, testInfo, name) =>
  testInfo.attach(name, { body: await page.screenshot(), contentType: 'image/png' });

/** A point of the picture away from every spot, the mouth, the trough, the manger (decision 13). */
async function missPoint(page, { forWater = false } = {}) {
  const s = await snap(page);
  const { w, h } = await page.evaluate(() => ({ w: window.innerWidth, h: window.innerHeight }));
  const minDist = 0.15 * Math.min(w, h);
  const avoid = [
    ...Object.values(s.spots).filter(Boolean),
    forWater ? s.anchors.trough : s.anchors.mouth,
  ];
  const candidates = [
    ...(forWater ? [] : [s.anchors.trough]),
    s.anchors.manger,
    ...[0.1, 0.9].flatMap((fx) => [0.1, 0.9].map((fy) => ({ x: fx * w, y: fy * h }))),
  ].filter(Boolean);
  const found = candidates.find((c) => avoid.every((p) => dist(p, c) >= minDist));
  if (!found) throw new Error('No point away from the horse found for a miss');
  return found;
}

// --- tablet ------------------------------------------------------------------------------------

test.describe('feeding and watering on the tablet', () => {
  test.use({ viewport: { width: 1024, height: 768 }, hasTouch: true });

  // Why a browser test: the rendered size and separation of the six buttons and the look of the
  // chosen one (the computed box-shadow of the real stylesheet) cannot be seen in jsdom. The items,
  // the mark and the flow of the selection are unit-tested (feed.test.js, stable-flow.test.js).
  test('S4, T3: the five items and back are big and apart, the chosen one has a frame', async ({
    page,
  }) => {
    test.setTimeout(150_000);
    const watch = watchPage(page);
    await openStable(page);
    await openClose(page);
    await press(page, 'feed');
    await selectionIs(page, 'feed');
    await settled(page);
    const s = await snap(page);
    for (const b of s.buttons) {
      const min = b.id === 'back' ? 44 : 64;
      expect(b.rect.width, `${b.id} width`).toBeGreaterThanOrEqual(min);
      expect(b.rect.height, `${b.id} height`).toBeGreaterThanOrEqual(min);
    }
    for (const a of s.buttons) {
      for (const b of s.buttons) {
        if (a.id < b.id) expect(apart(a.rect, b.rect), `${a.id} and ${b.id} apart`).toBe(true);
      }
    }
    await choose(page, 'carrot');
    await expect(page.locator('[data-stable-button="carrot"]')).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    expect(
      await page
        .locator('[data-stable-button="carrot"]')
        .evaluate((el) => getComputedStyle(el).boxShadow),
    ).toContain('inset');
    await expect(page.locator('[data-stable-button][aria-pressed="true"]')).toHaveCount(1);
    expect(watch.errors).toEqual([]);
  });

  // Why a browser test: a real mouse drag from a DOM button (pointer capture) into the canvas, and
  // from a free point of the stage, must be resolved on the real canvas at the projected mouth and
  // trough. The rules (what each drop feeds, the extras, the limit) are unit-tested (feed.test.js,
  // stable-pointer.test.js, hit-volumes.test.js, stroke-gesture.test.js).
  test('F1, F2, F3: a mouse drag from the button or from a free point to the mouth or the trough feeds', async ({
    page,
  }) => {
    test.setTimeout(180_000);
    const watch = watchPage(page);
    await openFeed(page);
    let s = await snap(page);
    await dragItem(page, 'hay', s.anchors.mouth);
    await settled(page);
    expect(horseOf(await snap(page), 1).open).toEqual(['thirst']);
    await dragItem(page, 'water', (await snap(page)).anchors.trough);
    await settled(page);
    s = await snap(page);
    expect(horseOf(s, 1).open).toEqual([]);
    expect(boxOf(s, 1).water).toBe(true);
    // F3: with an item held, a drag from a free point to the mouth feeds as well (box 3 pony)
    await openFeedInBox3(page);
    await choose(page, 'carrot');
    s = await snap(page);
    await drag(page, await missPoint(page), s.anchors.mouth);
    await settled(page);
    expect((await saved(page, 3)).extrasGiven).toBe(1);
    expect(watch.errors).toEqual([]);
  });

  // Why a browser test: a real touch drag from a DOM button into the canvas, and the browser's own
  // scrolling, zooming and text selection, which jsdom does not have. The logic is unit-tested
  // (feed.test.js, stroke-gesture.test.js, pointer-surface.test.js).
  test('F4: a finger dragged from the button to the mouth feeds and the page stays still', async ({
    page,
  }) => {
    test.setTimeout(150_000);
    await openFeed(page);
    const from = await buttonCentre(page, 'hay');
    const to = (await snap(page)).anchors.mouth;
    const finger = await createFinger(page);
    await finger.down(from.x, from.y);
    for (let i = 1; i <= 12; i++) {
      await finger.move(from.x + ((to.x - from.x) * i) / 12, from.y + ((to.y - from.y) * i) / 12);
    }
    await finger.up();
    await settled(page);
    expect(horseOf(await snap(page), 1).open).toEqual(['thirst']);
    expect(
      await page.evaluate(() => ({
        x: window.scrollX,
        y: window.scrollY,
        scale: window.visualViewport.scale,
        selected: String(window.getSelection()),
      })),
    ).toEqual({ x: 0, y: 0, scale: 1, selected: '' });
  });

  // Why a browser test: the real WebGL picture (the jaw around the mouth changes while the horse
  // chews each extra and the hay), screenshots for the sign-off and the save after a real page
  // reload. The care rules, counters, sounds and texts are unit-tested (care.test.js,
  // stable-service.test.js, reactions.test.js, stable-save.test.js).
  test('F12, T1, H7: the horse chews every extra and the hay in the picture, the save survives a reload', async ({
    page,
  }, testInfo) => {
    test.setTimeout(300_000);
    const watch = watchPage(page);
    await openFeed(page);
    let s = await snap(page);
    await attach(page, testInfo, 'before-feeding');
    for (const extra of EXTRAS) {
      await choose(page, extra);
      // the jaw is small: a tight crop, and the largest change while the horse chews counts
      const stillExtra = await crop(page, s.anchors.mouth, JAW_SHARE);
      await page.mouse.click(s.spots.croup.x, s.spots.croup.y);
      let peak = 0;
      await expect
        .poll(
          async () => {
            peak = Math.max(
              peak,
              difference(stillExtra, await crop(page, s.anchors.mouth, JAW_SHARE)),
            );
            return peak;
          },
          // chewing runs on the game clock, which lags the wall clock on a slow machine
          { intervals: [100], timeout: 60_000 },
        )
        .toBeGreaterThan(MOVED);
      await settled(page);
      s = await snap(page);
    }
    await choose(page, 'hay');
    const mouth = s.anchors.mouth;
    const still = await crop(page, mouth);
    await page.mouse.click(s.spots.croup.x, s.spots.croup.y);
    await expect
      .poll(async () => difference(still, await crop(page, mouth)), { timeout: 10_000 })
      .toBeGreaterThan(MOVED);
    await settled(page);
    await attach(page, testInfo, 'after-hay');
    // T1 and H7: reload right away; the needs and the given extras are as they were saved
    await reopenClose(page);
    s = await snap(page);
    expect(horseOf(s, 1).open).toEqual(['thirst']);
    await expect(page.locator('[data-need]')).toHaveCount(1);
    await expect(page.locator('[data-need="thirst"]')).toHaveCount(1);
    expect((await saved(page)).needs).toMatchObject({ hunger: false, thirst: true });
    expect((await saved(page)).extrasGiven).toBe(EXTRAS.length);
    expect(watch.errors).toEqual([]);
  });

  // Why a browser test: the postures of the head (the crop around the mouth in the real WebGL
  // picture) are compared, with screenshots. The head target itself is unit-tested
  // (stable-horses.test.js, rosterTargets R15); the needs shown (present-roster.test.js).
  test('H5, H6: the needs that decide where the head points are shown, screenshots of the postures', async ({
    browser,
  }, testInfo) => {
    test.setTimeout(240_000);
    // The target of the head (manger, trough, manger) is proven by stable-horses.test.js
    // (rosterTargets). Here the needs are read from the screen and the postures are compared in
    // the picture (the crop around the mouth, of a page of its own per posture); the values are
    // logged and stand in the appendix of the mini-spec.
    const pose = async (page) => {
      await settled(page);
      return crop(page, (await snap(page)).anchors.mouth);
    };
    const posture = {};
    let last = null;
    for (const [label, needs, shown] of [
      ['hunger', { hunger: true }, ['hunger']],
      ['thirst', { thirst: true }, ['thirst']],
      ['both', { hunger: true, thirst: true }, ['hunger', 'thirst']],
    ]) {
      await last?.close();
      last = await freshPage(browser, testInfo);
      const { page } = last;
      await openFeed(page, feedSave(needs));
      expect([...horseOf(await snap(page), 1).shown].sort(), `needs shown: ${label}`).toEqual(
        shown,
      );
      posture[label] = await pose(page);
      await attach(page, testInfo, `head-${label}`);
    }
    testInfo.annotations.push({
      type: 'measure',
      description: `STA-018 H5 crop differences: hunger-thirst ${difference(posture.hunger, posture.thirst).toFixed(4)}, both-hunger ${difference(posture.both, posture.hunger).toFixed(4)}, both-thirst ${difference(posture.both, posture.thirst).toFixed(4)}`,
    });
    expect(difference(posture.hunger, posture.thirst), 'two postures').toBeGreaterThan(MOVED);
    // both needs: the head goes to the manger, like with the hunger alone
    expect(difference(posture.both, posture.hunger)).toBeLessThan(
      difference(posture.both, posture.thirst),
    );
    // H6: after hay the hunger is gone and only the thirst is left, so the head goes to the trough
    const { page } = last;
    await choose(page, 'hay');
    const croup = (await snap(page)).spots.croup;
    await page.mouse.click(croup.x, croup.y);
    await settled(page);
    expect([...horseOf(await snap(page), 1).shown], 'needs shown after hay').toEqual(['thirst']);
    const after = await pose(page);
    testInfo.annotations.push({
      type: 'measure',
      description: `STA-018 H6 crop differences after hay: to thirst ${difference(after, posture.thirst).toFixed(4)}, to both ${difference(after, posture.both).toFixed(4)}`,
    });
    // after hay the head goes to the trough, like with the thirst alone
    expect(difference(after, posture.thirst)).toBeLessThan(difference(after, posture.both));
    await attach(page, testInfo, 'head-after-hay');
    await last.close();
  });
});

// --- phone -------------------------------------------------------------------------------------

test.describe('feeding on a phone (568 x 320)', () => {
  test.use({ viewport: { width: 568, height: 320 } });

  // Why a browser test: the rendered rects of the buttons and the need symbols at 568 x 320 must not
  // cover the projected mouth, trough and 14 spots (real layout and projection). The computed layout
  // is unit-tested (stable-layout.test.js).
  test('T4: all buttons fit and nothing the player needs lies under them', async ({ page }) => {
    test.setTimeout(180_000);
    await openStable(page);
    await openClose(page);
    const check = async (label) => {
      const s = await snap(page);
      expect(s.buttons.map((b) => b.id).sort(), label).toEqual(
        [...ITEMS, 'feedStand', 'back'].sort(),
      );
      for (const b of s.buttons) {
        const { x, y, width, height } = b.rect;
        expect(x >= 0 && y >= 0 && x + width <= 568 && y + height <= 320, `${label}: ${b.id}`).toBe(
          true,
        );
      }
      for (const a of s.buttons) {
        for (const b of s.buttons) {
          if (a.id < b.id) expect(apart(a.rect, b.rect), `${label}: ${a.id}/${b.id}`).toBe(true);
        }
      }
      for (const p of [s.anchors.mouth, s.anchors.trough, ...Object.values(s.spots)]) {
        for (const b of s.buttons) {
          const inside =
            p.x >= b.rect.x &&
            p.x <= b.rect.x + b.rect.width &&
            p.y >= b.rect.y &&
            p.y <= b.rect.y + b.rect.height;
          expect(inside, `${label}: point under ${b.id}`).toBe(false);
        }
      }
      // the need symbols of box 1 (hunger and thirst are open) hide no spot, mouth or trough either
      const needs = page.locator('.stable-needs');
      if (await needs.isVisible()) {
        const r = await needs.boundingBox();
        for (const [name, p] of Object.entries({
          mouth: s.anchors.mouth,
          trough: s.anchors.trough,
          ...s.spots,
        })) {
          if (!p) continue;
          const inside = p.x >= r.x && p.x <= r.x + r.width && p.y >= r.y && p.y <= r.y + r.height;
          expect(inside, `${label}: ${name} under the need symbols`).toBe(false);
        }
      }
      expect(
        await page.evaluate(() => [window.scrollX, window.scrollY]),
        `${label}: no scrolling`,
      ).toEqual([0, 0]);
    };
    await press(page, 'feed');
    await selectionIs(page, 'feed');
    await settled(page);
    await check('box 1');
    await openFeedInBox3(page);
    await check('box 3');
  });
});
