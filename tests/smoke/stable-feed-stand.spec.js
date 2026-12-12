// STA-032b in the browser: the feeding place (docs/specs/pferdestall/STA-032-futterplatz-kraftfutter.md,
// "Teil STA-032b"). Browser tests exist only for what no unit test can prove: the real WebGL picture
// and the camera outdoors, the rendered button rects in px (the sentence and the kinds at the trough
// must not cover the horse or each other), real mouse and touch taps, and save and reload in the
// browser. The rules (flow, care action, reactions, texts, path of the walk, budgets) are unit-tested
// next to their files. Each test says why a unit test is not enough. The tests read the screen
// through `__zhfTest.stable()` and the save with `storeSection`; they wait for states, never for
// fixed times. Chromium only (WebGL, CDP touch). The tablet (1024 x 768) is the target device; the
// phone block carries `@variant` and runs only in the CI.
import { expect, test } from '@playwright/test';
import { openGame, storeSection, watchPage } from './helpers.js';

test.skip(({ browserName }) => browserName !== 'chromium', 'WebGL, CDP touch');
test.setTimeout(300_000);

const WAIT = { polling: 100, timeout: 240_000 };
const KINDS = ['oats', 'muesli', 'pellets'];
const MIN_SIZE = 64;

const save = (extra = {}) => ({
  version: 2,
  stable: {
    horses: { 1: { name: 'Blitz', coat: 'bay', marking: 'star', needs: {}, ...extra } },
    selectedBox: 1,
    caredCount: 0,
    metBoxes: [],
    nameAnswered: true,
  },
  settings: { lang: 'en', stableHelpSeen: true },
});

const snap = (page) => page.evaluate(() => window.__zhfTest.stable());
const waitFor = (page, test, arg = null) =>
  page.waitForFunction(
    `(${test.toString()})(window.__zhfTest.stable(), ${JSON.stringify(arg)})`,
    null,
    WAIT,
  );
const settled = (page) => waitFor(page, (s) => s?.settled === true);
const press = (page, id) => page.locator(`[data-stable-button="${id}"]`).click();
const saved = async (page) => (await storeSection(page, 'stable')).horses[1];
const button = (s, id) => s.buttons.find((b) => b.id === id);
const apart = (a, b) =>
  a.x + a.width <= b.x || b.x + b.width <= a.x || a.y + a.height <= b.y || b.y + b.height <= a.y;

async function openFeed(page, extra) {
  await openGame(page, { save: save(extra), lang: 'en' });
  await page.locator('[data-screen="menu"]').waitFor();
  await page.locator('[data-entry="stable"]').click();
  await settled(page);
  const s = await snap(page);
  const board = s.anchors.board;
  const x = board.reduce((sum, p) => sum + p.x, 0) / board.length;
  const y = board.reduce((sum, p) => sum + p.y, 0) / board.length;
  await page.mouse.click(x, y + 40);
  await waitFor(page, (st) => st?.view === 'close');
  await settled(page);
  await press(page, 'feed');
  await waitFor(page, (st) => st?.selection === 'feed');
  await settled(page);
}

/** The layout at the trough: three kinds of at least 64 x 64, the sentence and "Back" all apart, inside the picture. */
async function expectChoiceLayout(page, { width, height }) {
  const s = await snap(page);
  const ids = s.buttons.map((b) => b.id).sort();
  expect(ids).toEqual([...KINDS, 'back'].sort());
  for (const id of KINDS) {
    const { x, y, width: w, height: h } = button(s, id).rect;
    expect(w >= MIN_SIZE && h >= MIN_SIZE, `${id} is at least 64 x 64`).toBe(true);
    expect(x >= 0 && y >= 0 && x + w <= width && y + h <= height, `${id} is inside`).toBe(true);
  }
  const hint = await page.locator('.stable-feed-hint').boundingBox();
  expect(hint, 'the sentence shows').not.toBeNull();
  expect(
    hint.x >= 0 && hint.y >= 0 && hint.x + hint.width <= width && hint.y + hint.height <= height,
    'the sentence is inside',
  ).toBe(true);
  const rects = [...s.buttons.map((b) => [b.id, b.rect]), ['hint', hint]];
  for (const [a, ra] of rects) {
    for (const [b, rb] of rects) {
      if (a < b) expect(apart(ra, rb), `${a} / ${b} do not overlap`).toBe(true);
    }
  }
  // the horse is free: its mouth is in the picture and under none of the buttons
  const mouth = s.anchors.mouth;
  expect(mouth, 'the horse is in the picture').not.toBeNull();
  expect(mouth.x > 0 && mouth.y > 0 && mouth.x < width && mouth.y < height).toBe(true);
  for (const [name, r] of rects) {
    const inside =
      mouth.x >= r.x && mouth.x <= r.x + r.width && mouth.y >= r.y && mouth.y <= r.y + r.height;
    expect(inside, `the mouth is not under ${name}`).toBe(false);
  }
  expect(await page.evaluate(() => [window.scrollX, window.scrollY])).toEqual([0, 0]);
}

test.describe('the feeding place on the tablet (1024 x 768)', () => {
  test.use({ viewport: { width: 1024, height: 768 }, hasTouch: true });

  // Why a browser test: the way out in the real picture (camera outdoors, the portion in the trough
  // drawn by the real mesh), the real button rects at the trough, and the save written when the
  // kind is tapped. The flow, the care action and the path are unit-tested.
  test('a tap leads out, at the trough a kind is chosen, the horse eats and goes back', async ({
    page,
  }, testInfo) => {
    const watch = watchPage(page);
    await openFeed(page);
    await page.screenshot({ path: testInfo.outputPath('selection.png') });
    const first = await snap(page);
    const stand = button(first, 'feedStand');
    expect(stand.rect.width >= MIN_SIZE && stand.rect.height >= MIN_SIZE).toBe(true);

    await press(page, 'feedStand');
    await waitFor(page, (s) => s?.run === 'feedWalk' && s.feed === 'out');
    // while the pair walks the picture is outdoors and only "Back" is there; nothing is given yet
    await waitFor(page, (s) => s?.runTime?.at > 3);
    await page.screenshot({ path: testInfo.outputPath('walk.png') });
    expect((await snap(page)).buttons.map((b) => b.id)).toEqual(['back']);
    expect((await saved(page)).boost).toBeFalsy();

    await waitFor(page, (s) => s?.feed === 'choice');
    await expectChoiceLayout(page, { width: 1024, height: 768 });
    await page.screenshot({ path: testInfo.outputPath('choice.png') });
    expect((await saved(page)).boost).toBeFalsy();

    await press(page, 'pellets');
    await waitFor(page, (s) => s?.feed === 'eat' && s.portion === 'pellets');
    expect((await saved(page)).boost).toBe(true);
    await page.screenshot({ path: testInfo.outputPath('eating.png') });

    // the pair goes back, the horse is in its box without the halter, the selection is closed
    await waitFor(page, (s) => s?.run === null && s.selection === null && s.settled === true);
    const done = await snap(page);
    expect(done.view).toBe('close');
    expect(done.portion).toBeNull();
    expect(done.horses.find((h) => h.box === 1).halter).toBe(0);
    expect(done.horses.find((h) => h.box === 1).boost).toBe(true);
    expect(watch.errors).toEqual([]);
    expect(watch.forbidden).toEqual([]);
  });

  // Why a browser test: "Back" must leave the real scene clean (no leader, no halter, no portion)
  // and the real save without a portion. (The loss of the 3D view is unit-tested in
  // stable-screen-editor.test.js.)
  test('"Back" at the trough ends the walk; nothing is given', async ({ page }) => {
    await openFeed(page);
    await press(page, 'feedStand');
    await waitFor(page, (s) => s?.feed === 'choice');
    await press(page, 'back');
    await waitFor(page, (s) => s?.run === null && s.selection === null && s.settled === true);
    const s = await snap(page);
    expect(s.horses.find((h) => h.box === 1).halter).toBe(0);
    expect(s.portion).toBeNull();
    expect((await saved(page)).boost).toBeFalsy();
  });

  // Why a browser test: a reload in the middle of the walk is a real page load; the save must have
  // no portion and the stable must open normally.
  test('a reload during the walk gives no portion', async ({ page }) => {
    await openFeed(page);
    await press(page, 'feedStand');
    await waitFor(page, (s) => s?.run === 'feedWalk' && s.runTime?.at > 2);
    await page.reload();
    await page.locator('[data-screen="menu"]').waitFor();
    await page.locator('[data-entry="stable"]').click();
    await settled(page);
    expect((await saved(page)).boost).toBeFalsy();
  });

  // Why a browser test: whether the tick of "done" is really drawn (the CSS rule of the strip, as
  // the browser computes it) can only be seen in a real browser; that a tap starts no walk is
  // unit-tested (selections/feed.test.js, stable-flow.test.js).
  test('with an unused portion the button shows a drawn tick', async ({ page }) => {
    await openFeed(page, { boost: true });
    const tick = (id) =>
      page.evaluate((buttonId) => {
        const el = document.querySelector(`[data-stable-button="${buttonId}"]`);
        return {
          done: el.dataset.done,
          after: getComputedStyle(el, '::after').content,
          before: getComputedStyle(el, '::before').content,
        };
      }, id);
    const shown = await tick('feedStand');
    expect(shown.done).toBe('true');
    expect(shown.after).not.toBe('none');
    expect(shown.before).not.toBe('none');
    // another button of the strip carries no tick
    expect((await tick('hay')).after).toBe('none');
  });
});

// Why a browser test: the rendered rects at 568 x 320 (nothing covered, nothing scrolls, the whole
// horse free) and real touch input; the computed layout is unit-tested (stable-layout.test.js).
test.describe('the feeding place on a phone (568 x 320)', { tag: '@variant' }, () => {
  test.use({ viewport: { width: 568, height: 320 }, hasTouch: true });

  test('the kinds and the sentence fit, the horse is free, a tap gives the portion', async ({
    page,
  }) => {
    await openFeed(page);
    const s = await snap(page);
    const stand = button(s, 'feedStand');
    expect(stand.rect.width >= MIN_SIZE && stand.rect.height >= MIN_SIZE).toBe(true);
    await page.locator('[data-stable-button="feedStand"]').tap();
    await waitFor(page, (st) => st?.feed === 'choice');
    await expectChoiceLayout(page, { width: 568, height: 320 });
    await page.locator('[data-stable-button="oats"]').tap();
    await waitFor(page, (st) => st?.feed === 'eat');
    await waitFor(page, (st) => st?.run === null && st.selection === null && st.settled === true);
    expect((await saved(page)).boost).toBe(true);
  });
});
