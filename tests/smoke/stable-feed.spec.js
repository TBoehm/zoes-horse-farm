// STA-018 in the browser: feeding and watering (docs/specs/pferdestall/STA-018-fuettern-traenken.md).
// The tests read the screen through `__zhfTest.stable()`, count sounds with `audio().sfxCounts`
// and the save with `store('stable')`; they wait for `settled` and `expect.poll`, never for fixed
// times (only the 0.3 s between two taps of F7). Chromium only (WebGL, CDP touch). The tablet
// (1024 x 768) is the target device; 568 x 320 is the phone that must keep working.
import { expect, test } from '@playwright/test';
import { EXTRAS } from '../../src/domain/stable/care.js';
import strings from '../../src/adapters/ui/i18n/stable.js';
import { TUNING } from '../../src/domain/sim/tuning.js';
import { createFinger, openGame, sfxCounts, storeSection, watchPage } from './helpers.js';

test.skip(({ browserName }) => browserName !== 'chromium', 'WebGL, CDP touch');

const WAIT = { polling: 100, timeout: 120_000 };
const ITEMS = ['hay', 'water', 'oats', 'carrot', 'apple'];
const EN = strings.en;
/** The smallest change of the crop around the mouth that counts as "the horse moved" (0..1). */
const MOVED = 0.02;
/** The share of the picture around the mouth that shows the jaw (the head crop is 0.2). */
const JAW_SHARE = 0.08;
/** Extras a horse takes per round: the limit of the game, not a number of this test. */
const LIMIT = TUNING.stable.extrasLimit;
/** How far the stroking symbol reaches from its point: AMPLITUDE_SHARE in drag-ghost.js (of the shorter side). */
const GHOST_REACH_SHARE = 0.06;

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
const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const ghost = (page) => page.locator('.stable-ghost');
const centreOf = (box) => ({ x: box.x + box.width / 2, y: box.y + box.height / 2 });
const button = (s, id) => s.buttons.find((b) => b.id === id);
const buttonCentre = async (page, id) => centreOf(button(await snap(page), id).rect);
const horseOf = (s, box) => s.horses.find((x) => x.box === box);
const boxOf = (s, box) => s.boxes.find((x) => x.box === box);
const sfx = async (page, name) => (await sfxCounts(page))[name] ?? 0;
const saved = async (page, box = 1) => (await storeSection(page, 'stable')).horses[box];
const bubbleText = (page) => page.locator('.stable-bubble').textContent();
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

/** Everything that "nothing changes" compares. */
const world = async (page) => {
  const s = await snap(page);
  return {
    horses: s.horses.map((x) => ({ box: x.box, open: x.open, shown: x.shown })),
    boxes: s.boxes.map((x) => ({ box: x.box, hay: x.hay, water: x.water })),
    held: s.held,
    store: await storeSection(page, 'stable'),
    sfx: await sfxCounts(page),
    bubbleHidden: await page.locator('.stable-bubble').isHidden(),
  };
};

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

  test('S1 to S6, T3: the selection opens with five items, marks the chosen one and closes', async ({
    page,
  }) => {
    test.setTimeout(150_000);
    const watch = watchPage(page);
    await openStable(page);
    await openClose(page);
    expect(button(await snap(page), 'feed').disabled).toBe(false);
    const backClassInClose = await page
      .locator('[data-stable-button="back"]')
      .getAttribute('class');
    await press(page, 'feed');
    await selectionIs(page, 'feed');
    await settled(page);
    let s = await snap(page);
    // the test hook lists "Back" first; the five items follow in the order of the selection
    expect(s.buttons.map((b) => b.id)).toEqual(['back', ...ITEMS]);
    for (const item of ITEMS) {
      await expect(page.locator(`[data-stable-button="${item}"] .stable-icon-${item}`)).toHaveCount(
        1,
      );
    }
    // S3: the hand is held and nothing is marked
    expect(s.held).toBe('hand');
    await expect(page.locator('[data-stable-button][aria-pressed="true"]')).toHaveCount(0);
    // T3: sizes and separation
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
    // T3: "Back" looks like in the close view
    await expect(page.locator('[data-stable-button="back"]')).toHaveAttribute(
      'class',
      backClassInClose,
    );
    // S4: one marked button with a frame, never two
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
    await choose(page, 'hay');
    await expect(page.locator('[data-stable-button][aria-pressed="true"]')).toHaveCount(1);
    await expect(page.locator('[data-stable-button="hay"]')).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    // S5: after feeding by tap and by drag the item stays held and marked
    s = await snap(page);
    await page.mouse.click(s.spots.croup.x, s.spots.croup.y);
    await settled(page);
    expect((await snap(page)).held).toBe('hay');
    await dragItem(page, 'hay', (await snap(page)).anchors.mouth);
    await settled(page);
    expect((await snap(page)).held).toBe('hay');
    await expect(page.locator('[data-stable-button="hay"]')).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    // S6: "Back" and Esc close, the hand is held again
    for (const how of ['back', 'escape']) {
      if (how === 'back') await press(page, 'back');
      else await page.keyboard.press('Escape');
      await selectionIs(page, null);
      s = await snap(page);
      expect(s.view).toBe('close');
      expect(s.held).toBe('hand');
      await press(page, 'feed');
      await selectionIs(page, 'feed');
      expect((await snap(page)).held).toBe('hand');
      await expect(page.locator('[data-stable-button][aria-pressed="true"]')).toHaveCount(0);
      await choose(page, 'hay');
    }
    expect(watch.errors).toEqual([]);
  });

  test('F1, F2, F3, F8: dragging from a button to the mouth or the trough works with the mouse', async ({
    page,
  }) => {
    test.setTimeout(180_000);
    const watch = watchPage(page);
    await openFeed(page);
    let s = await snap(page);
    // hay to the mouth: hunger is gone
    await dragItem(page, 'hay', s.anchors.mouth);
    await settled(page);
    expect(horseOf(await snap(page), 1).open).toEqual(['thirst']);
    // water to the trough: thirst is gone, the trough is full
    await dragItem(page, 'water', (await snap(page)).anchors.trough);
    await settled(page);
    s = await snap(page);
    expect(horseOf(s, 1).open).toEqual([]);
    expect(boxOf(s, 1).water).toBe(true);
    // each extra dragged to the mouth counts; the head (spots.head) counts as well
    for (const [i, extra] of EXTRAS.entries()) {
      const now = await snap(page);
      await dragItem(page, extra, i === 2 ? now.spots.head : now.anchors.mouth);
      await settled(page);
      expect((await saved(page)).extrasGiven, extra).toBe(i + 1);
    }
    // F3: with an item held, a drag from a free point to the mouth feeds as well (box 3 pony)
    await openFeedInBox3(page);
    await choose(page, 'carrot');
    s = await snap(page);
    await drag(page, await missPoint(page), s.anchors.mouth);
    await settled(page);
    expect((await saved(page, 3)).extrasGiven).toBe(1);
    // F8: click on the item, click on the horse: once
    await choose(page, 'apple');
    await page.mouse.click(s.spots.croup.x, s.spots.croup.y);
    await settled(page);
    expect((await saved(page, 3)).extrasGiven).toBe(2);
    expect(watch.errors).toEqual([]);
  });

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

  test('F5, F7: a tap feeds and the symbol strokes; two quick taps both count', async ({
    page,
  }) => {
    test.setTimeout(150_000);
    await openFeed(page);
    await choose(page, 'carrot');
    const s = await snap(page);
    const reach = GHOST_REACH_SHARE * 768 + 4;
    await page.mouse.click(s.spots.croup.x, s.spots.croup.y);
    expect((await snap(page)).settled).toBe(false);
    await ghost(page).waitFor({ state: 'visible' });
    expect(dist(centreOf(await ghost(page).boundingBox()), s.spots.croup)).toBeLessThanOrEqual(
      reach,
    );
    await settled(page);
    expect((await saved(page)).extrasGiven).toBe(1);
    // water at the trough by a tap
    await choose(page, 'water');
    const trough = (await snap(page)).anchors.trough;
    await page.mouse.click(trough.x, trough.y);
    await settled(page);
    expect(horseOf(await snap(page), 1).open).toEqual(['hunger']);
    // F7: two taps 0.3 s apart
    await choose(page, 'carrot');
    const chewBefore = await sfx(page, 'chew');
    const again = (await snap(page)).spots;
    await page.mouse.click(again.croup.x, again.croup.y);
    await wait(300);
    await page.mouse.click(again.backBelly.x, again.backBelly.y);
    expect((await saved(page)).extrasGiven).toBe(3); // three taps, the limit allows them
    expect(dist(centreOf(await ghost(page).boundingBox()), again.backBelly)).toBeLessThanOrEqual(
      reach,
    );
    await settled(page);
    expect(await sfx(page, 'chew')).toBe(chewBefore + 2);
  });

  test('F6, H4: misses and wrong places change nothing', async ({ page }) => {
    test.setTimeout(180_000);
    const watch = watchPage(page);
    await openFeed(page);
    await openFeedInBox3(page);
    const s = await snap(page);
    for (const item of ['hay', 'carrot']) {
      await choose(page, item);
      const before = await world(page);
      const miss = await missPoint(page);
      // food beside the horse and at the trough: a tap and a real drop (a drag from the button)
      for (const [place, point] of [
        ['beside the horse', miss],
        ['at the trough', s.anchors.trough],
      ]) {
        await page.mouse.click(point.x, point.y);
        await settled(page);
        expect(await world(page), `${item} tap ${place}`).toEqual(before);
        await dragItem(page, item, point);
        await settled(page);
        expect(await world(page), `${item} drop ${place}`).toEqual(before);
      }
    }
    await choose(page, 'hay');
    let before = await world(page);
    await dragItem(page, 'hay', s.spots.croup);
    await settled(page);
    expect(await world(page), 'hay dragged to the body').toEqual(before);
    await choose(page, 'water');
    before = await world(page);
    const miss = await missPoint(page, { forWater: true });
    await page.mouse.click(miss.x, miss.y);
    await dragItem(page, 'water', miss);
    await dragItem(page, 'water', s.spots.croup);
    await page.mouse.click(s.spots.croup.x, s.spots.croup.y);
    await settled(page);
    expect(await world(page), 'water misses').toEqual(before);
    expect((await snap(page)).held).toBe('water');
    expect(watch.errors).toEqual([]);
  });

  test('F9 to F13, H1 to H3, H7, B3, B4, T1: hay and water care for the needs one by one', async ({
    page,
  }, testInfo) => {
    test.setTimeout(300_000);
    const watch = watchPage(page);
    await openFeed(page);
    let s = await snap(page);
    expect(boxOf(s, 1)).toMatchObject({ hay: false, water: false });
    // H1: the pony without needs has a full manger and a full trough
    expect(boxOf(s, 3)).toMatchObject({ hay: true, water: true });
    expect([...horseOf(s, 1).shown].sort()).toEqual(['hunger', 'thirst']);
    await attach(page, testInfo, 'before-feeding');
    // the extras do not satisfy a need (F11), leave manger and trough as they are (H4) and make
    // the horse chew visibly (F12)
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
      expect([...horseOf(s, 1).open].sort(), extra).toEqual(['hunger', 'thirst']);
      expect(boxOf(s, 1), `${extra}: manger and trough`).toMatchObject({
        hay: false,
        water: false,
      });
    }
    await expect(page.locator('[data-need]')).toHaveCount(2);
    // T1: reload right after the extras: needs and given extras are as before
    await reopenClose(page);
    expect((await saved(page)).extrasGiven).toBe(EXTRAS.length);
    expect((await saved(page)).needs).toMatchObject({ hunger: true, thirst: true });
    s = await snap(page);
    expect([...horseOf(s, 1).open].sort()).toEqual(['hunger', 'thirst']);
    await press(page, 'feed');
    await selectionIs(page, 'feed');
    await settled(page);
    // hay: F9, F12, H1, H3
    await choose(page, 'hay');
    const mouth = s.anchors.mouth;
    const still = await crop(page, mouth);
    const chew = await sfx(page, 'chew');
    await page.mouse.click(s.spots.croup.x, s.spots.croup.y);
    expect((await snap(page)).settled).toBe(false);
    await expect
      .poll(async () => difference(still, await crop(page, mouth)), { timeout: 10_000 })
      .toBeGreaterThan(MOVED);
    await settled(page);
    expect(await sfx(page, 'chew')).toBe(chew + 1);
    s = await snap(page);
    expect(horseOf(s, 1).open).toEqual(['thirst']);
    expect(boxOf(s, 1).hay).toBe(true);
    await expect(page.locator('[data-need="hunger"]')).toHaveCount(0);
    await expect(page.locator('[data-need="thirst"]')).toHaveCount(1);
    expect((await saved(page)).needs.hunger).toBe(false);
    // T1 and H7: reload right away; needs and given extras are as before
    await reopenClose(page);
    s = await snap(page);
    expect(horseOf(s, 1).open).toEqual(['thirst']);
    expect(boxOf(s, 1)).toMatchObject({ hay: true, water: false });
    await expect(page.locator('[data-need]')).toHaveCount(1);
    await expect(page.locator('[data-need="thirst"]')).toHaveCount(1);
    expect((await saved(page)).needs).toMatchObject({ hunger: false, thirst: true });
    expect((await saved(page)).extrasGiven).toBe(EXTRAS.length);
    await attach(page, testInfo, 'after-hay');
    // water: the last need, the horse is content (B3, B4, F13)
    await press(page, 'feed');
    await selectionIs(page, 'feed');
    await choose(page, 'water');
    const water = await sfx(page, 'water');
    const whinny = await sfx(page, 'whinny');
    const snort = await sfx(page, 'snort');
    expect((await storeSection(page, 'stable')).caredCount).toBe(0);
    await page.mouse.click(s.anchors.trough.x, s.anchors.trough.y);
    await settled(page);
    expect(await sfx(page, 'water')).toBe(water + 1);
    expect(await sfx(page, 'whinny')).toBe(whinny + 1);
    expect(await sfx(page, 'snort')).toBe(snort + 1);
    expect(await bubbleText(page)).toBe(EN['stable.bubble.content']);
    s = await snap(page);
    expect(horseOf(s, 1).open).toEqual([]);
    expect(boxOf(s, 1)).toMatchObject({ hay: true, water: true });
    expect((await storeSection(page, 'stable')).caredCount).toBe(1);
    // nothing to care for: the horse is full, caredCount stays
    await choose(page, 'hay');
    await page.mouse.click(s.spots.croup.x, s.spots.croup.y);
    await settled(page);
    expect(await bubbleText(page)).toBe(EN['stable.bubble.full']);
    await choose(page, 'water');
    await page.mouse.click(s.anchors.trough.x, s.anchors.trough.y);
    await settled(page);
    expect(await bubbleText(page)).toBe(EN['stable.bubble.notThirsty']);
    expect((await storeSection(page, 'stable')).caredCount).toBe(1);
    // H4: hay without hunger and water without thirst leave manger and trough full
    expect(boxOf(await snap(page), 1)).toMatchObject({ hay: true, water: true });
    expect(watch.errors).toEqual([]);
  });

  test('F10, H2: water first leaves the hunger', async ({ page }) => {
    test.setTimeout(150_000);
    await openFeed(page);
    await choose(page, 'water');
    const trough = (await snap(page)).anchors.trough;
    await page.mouse.click(trough.x, trough.y);
    await settled(page);
    const s = await snap(page);
    expect(horseOf(s, 1).open).toEqual(['hunger']);
    expect(boxOf(s, 1).water).toBe(true);
    expect(boxOf(s, 1).hay).toBe(false);
    await expect(page.locator('[data-need="thirst"]')).toHaveCount(0);
    await expect(page.locator('[data-need="hunger"]')).toHaveCount(1);
  });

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

  test('E1 to E4, B1, B2: extras are limited to three per round; a pony without needs enjoys them', async ({
    page,
  }) => {
    test.setTimeout(240_000);
    const watch = watchPage(page);
    await openFeed(page);
    let s = await snap(page);
    const chewBefore = await sfx(page, 'chew');
    for (let i = 0; i < LIMIT; i++) {
      await choose(page, EXTRAS[i % EXTRAS.length]);
      await page.mouse.click(s.spots.croup.x, s.spots.croup.y);
      await settled(page);
      expect((await saved(page)).extrasGiven).toBe(i + 1);
    }
    expect(await sfx(page, 'chew')).toBe(chewBefore + LIMIT);
    // the fourth of every kind: nothing counted, a snort and "full"
    for (const extra of EXTRAS) {
      await choose(page, extra);
      const snort = await sfx(page, 'snort');
      const chew = await sfx(page, 'chew');
      await page.mouse.click(s.spots.croup.x, s.spots.croup.y);
      await settled(page);
      expect((await saved(page)).extrasGiven, extra).toBe(LIMIT);
      expect(await sfx(page, 'chew')).toBe(chew);
      expect(await sfx(page, 'snort')).toBe(snort + 1);
      expect(await bubbleText(page)).toBe(EN['stable.bubble.full']);
    }
    // E3: another box starts at zero
    await openFeedInBox3(page);
    s = await snap(page);
    // B1, B2, E4: hay and water without needs, then an extra; manger and trough stay full (H1, H4)
    expect(boxOf(s, 3)).toMatchObject({ hay: true, water: true });
    const snort = await sfx(page, 'snort');
    await choose(page, 'hay');
    await page.mouse.click(s.spots.croup.x, s.spots.croup.y);
    await settled(page);
    expect(await sfx(page, 'snort')).toBe(snort + 1);
    expect(await bubbleText(page)).toBe(EN['stable.bubble.full']);
    expect(horseOf(await snap(page), 3).open).toEqual([]);
    await choose(page, 'water');
    await page.mouse.click(s.anchors.trough.x, s.anchors.trough.y);
    await settled(page);
    expect(await bubbleText(page)).toBe(EN['stable.bubble.notThirsty']);
    expect((await saved(page, 3)).extrasGiven ?? 0).toBe(0);
    await choose(page, 'carrot');
    await page.mouse.click(s.spots.croup.x, s.spots.croup.y);
    await settled(page);
    expect((await saved(page, 3)).extrasGiven).toBe(1);
    expect((await storeSection(page, 'stable')).caredCount).toBe(0);
    expect(boxOf(await snap(page), 3)).toMatchObject({ hay: true, water: true });
    expect(watch.errors).toEqual([]);
  });

  test('F14: the sound of chewing and drinking follows the volume and the mute switch', async ({
    browser,
  }, testInfo) => {
    test.setTimeout(240_000);
    for (const [label, extra, expected] of [
      ['default', {}, 1],
      ['volume 0', { sfxVolume: 0 }, 0],
      ['muted', { sfxMuted: true }, 0],
    ]) {
      const { page, close } = await freshPage(browser, testInfo);
      await openFeed(page, feedSave({ hunger: true, thirst: true }, extra));
      const s = await snap(page);
      const chew = await sfx(page, 'chew');
      const water = await sfx(page, 'water');
      await choose(page, 'hay');
      await page.mouse.click(s.spots.croup.x, s.spots.croup.y);
      await settled(page);
      await choose(page, 'water');
      await page.mouse.click(s.anchors.trough.x, s.anchors.trough.y);
      await settled(page);
      expect((await sfx(page, 'chew')) - chew, `${label}: chew`).toBe(expected);
      expect((await sfx(page, 'water')) - water, `${label}: water`).toBe(expected);
      await close();
    }
  });

  test('T2: the German labels and bubbles are friendly', async ({ page }) => {
    test.setTimeout(150_000);
    await openStable(page, { ...FEED_SAVE, settings: { lang: 'de', stableHelpSeen: true } }, 'de');
    await openClose(page);
    await press(page, 'feed');
    await selectionIs(page, 'feed');
    await settled(page);
    const labels = await page.locator('[data-stable-button] .stable-btn-label').allTextContents();
    for (const text of ['Heu', 'Wasser', 'Hafer', 'Karotte', 'Apfel']) {
      expect(labels, text).toContain(text);
    }
    await choose(page, 'hay');
    const s = await snap(page);
    await page.mouse.click(s.spots.croup.x, s.spots.croup.y);
    await expect.poll(() => bubbleText(page)).not.toBe('');
    expect(await bubbleText(page)).not.toContain('!');
    await settled(page);
  });
});

// --- phone -------------------------------------------------------------------------------------

test.describe('feeding on a phone (568 x 320)', () => {
  test.use({ viewport: { width: 568, height: 320 } });

  test('T4: all buttons fit and nothing the player needs lies under them', async ({ page }) => {
    test.setTimeout(180_000);
    await openStable(page);
    await openClose(page);
    const check = async (label) => {
      const s = await snap(page);
      expect(s.buttons.map((b) => b.id).sort(), label).toEqual([...ITEMS, 'back'].sort());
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
