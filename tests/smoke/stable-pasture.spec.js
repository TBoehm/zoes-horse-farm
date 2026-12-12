// STA-033b in the browser: the horses go out to the pasture through their paddock door and come back
// (docs/specs/pferdestall/STA-033b-koppel-orte.md). Only what a unit test cannot prove stays here: the real
// WebGL picture of the pasture view after the walk through the door, the laid-out px of the real CSS
// (the buttons "Auf die Koppel"/"Hereinholen"/"Koppel" and the eight name buttons at the smallest window),
// real pointer and touch input on those buttons and the place of the horses after a reload. The rules (places,
// queue, order, stable time, settling, save format), the walk plans, the passes and the layout numbers are
// unit-tested in pasture.test.js, stable-flow.test.js, stable-time.test.js, stable-service.test.js,
// walk-path.test.js, paddock-pass.test.js, stable-scene.test.js, stable-layout.test.js, stable-hud.test.js,
// pasture-view.test.js and stable-screen.test.js. The tests read the screen through `__zhfTest.stable()`
// (`outside`, `bring`, `passes`, `pastureButtons`) and wait for reported states, never for fixed times. The
// stable time is switched off by the test hook (`&stabletime` keeps it). Chromium only (WebGL, CDP touch).
import { expect, test } from '@playwright/test';
import { createFinger, expectPicture, openGame, watchPage } from './helpers.js';

test.skip(({ browserName }) => browserName !== 'chromium', 'WebGL, CDP touch');

const WAIT = { polling: 100, timeout: 150_000 };

/** Boxes 1 "Blitz", 3 "Sturm" and 4 in their boxes, box 3 selected; `outside` lists boxes on the pasture. */
const saveOf = ({ outside = [], selectedBox = 3 } = {}) => {
  const horses = {
    1: { name: 'Blitz', coat: 'bay', marking: 'star' },
    3: { name: 'Sturm', size: 'pony' },
    4: { name: 'Wolke' },
  };
  for (const box of outside) horses[box] = { ...horses[box], place: 'pasture' };
  return {
    version: 2,
    stable: { horses, selectedBox, caredCount: 0, metBoxes: [3, 4], nameAnswered: true },
    settings: { lang: 'en', stableHelpSeen: true, graphicsAuto: false, graphicsLevel: 'low' },
  };
};

/** A horse in each of the eight boxes, all of them on the pasture. */
const allOutSave = () => ({
  version: 2,
  stable: {
    horses: Object.fromEntries(
      Array.from({ length: 8 }, (_, i) => [i + 1, { name: `Horse${i + 1}`, place: 'pasture' }]),
    ),
    selectedBox: 1,
    caredCount: 0,
    metBoxes: [2, 3, 4, 5, 6, 7, 8],
    nameAnswered: true,
  },
  settings: { lang: 'en', stableHelpSeen: true, graphicsAuto: false, graphicsLevel: 'low' },
});

const snap = (page) => page.evaluate(() => window.__zhfTest.stable());
const button = (snapshot, id) => snapshot.buttons.find((b) => b.id === id);
const settled = (page) =>
  page.waitForFunction(() => window.__zhfTest.stable()?.settled === true, null, WAIT);
const viewIs = (page, view) =>
  page.waitForFunction((v) => window.__zhfTest.stable()?.view === v, view, WAIT);
const press = (page, id) => page.locator(`[data-stable-button="${id}"]`).click();
const placeOf = (page, box) =>
  page.evaluate((b) => window.__zhfTest.store('stable').horses[b].place, box);

async function openStable(page, save) {
  await openGame(page, { save, lang: 'en' });
  await page.locator('[data-screen="menu"]').waitFor();
  await page.locator('[data-entry="stable"]').click();
  await settled(page);
}

/** From the aisle in front of a box with a horse to its close view (a tap on the box). */
async function openClose(page) {
  const s = await snap(page);
  const mid = s.anchors.board;
  const x = mid.reduce((sum, p) => sum + p.x, 0) / mid.length;
  const y = mid.reduce((sum, p) => sum + p.y, 0) / mid.length;
  await page.mouse.click(x, y + 40);
  await viewIs(page, 'close');
  await settled(page);
}

const insideWindow = (rect, size) =>
  rect.x >= 0 &&
  rect.y >= 0 &&
  rect.x + rect.width <= size.width + 0.5 &&
  rect.y + rect.height <= size.height + 0.5;

test.describe('the pasture on the tablet', () => {
  test.use({ viewport: { width: 1024, height: 768 } });

  // Why not a unit test: the real walk through the door ends in the real picture of the pasture view (a drawn
  // scene, not the sky), the laid-out px of the real CSS and the save across a real reload.
  test('P1: a horse goes out, shows on the pasture view, comes back by tap, and stays out after a reload', async ({
    page,
  }) => {
    test.setTimeout(420_000);
    const watch = watchPage(page);
    await openStable(page, saveOf());
    await openClose(page);
    await press(page, 'toPasture');
    await viewIs(page, 'pasture');
    await settled(page);
    let s = await snap(page);
    expect(s.outside).toEqual([3]);
    expect(await placeOf(page, 3)).toBe('pasture');
    expect(s.pastureButtons).toEqual([{ box: 3, status: 'idle' }]);
    const name = button(s, 'pastureHorse3');
    expect(name.rect.width).toBeGreaterThanOrEqual(64);
    expect(name.rect.height).toBeGreaterThanOrEqual(64);
    expect(name.rect.y + name.rect.height).toBeGreaterThan((768 * 2) / 3);
    await expectPicture(page);

    // a reload: the horse is still on the pasture; the aisle shows "Bring in" in front of its empty box
    await page.reload();
    await page.locator('[data-screen="menu"]').waitFor();
    await page.locator('[data-entry="stable"]').click();
    await settled(page);
    s = await snap(page);
    expect(s).toMatchObject({ view: 'aisle', box: 3, outside: [3] });
    const bring = button(s, 'bringIn');
    expect(bring.rect.width).toBeGreaterThanOrEqual(64);
    expect(bring.rect.height).toBeGreaterThanOrEqual(64);

    // the pasture view, a tap on the name button brings the horse in; the view stays
    await press(page, 'pastureOpen');
    await viewIs(page, 'pasture');
    await settled(page);
    await press(page, 'pastureHorse3');
    await page.waitForFunction(() => window.__zhfTest.stable()?.outside.length === 0, null, WAIT);
    await settled(page);
    s = await snap(page);
    expect(s.view).toBe('pasture');
    expect(s.bring).toEqual({ current: null, queue: [] });
    expect(await placeOf(page, 3)).toBe('box');
    await press(page, 'back');
    await viewIs(page, 'aisle');
    await settled(page);
    expect(watch.errors).toEqual([]);
  });

  // Why not a unit test: the real pointer on the real button in front of the empty box, and the walk through
  // the real door up to the close view.
  test('P2: "Bring in" in front of the empty box opens the close view when the horse is in', async ({
    page,
  }) => {
    test.setTimeout(300_000);
    const watch = watchPage(page);
    await openStable(page, saveOf({ outside: [3] }));
    expect(await snap(page)).toMatchObject({ view: 'aisle', box: 3, outside: [3] });
    await press(page, 'bringIn');
    await viewIs(page, 'close');
    await settled(page);
    expect((await snap(page)).outside).toEqual([]);
    expect(await placeOf(page, 3)).toBe('box');
    expect(watch.errors).toEqual([]);
  });

  // Why not a unit test: the laid-out px of the real CSS of the eight name buttons (two rows at most, lower
  // third) and a tap on a name button waiting in the queue.
  test('P3: eight name buttons in at most two rows, and the second tap waits in the queue', async ({
    page,
  }) => {
    test.setTimeout(420_000);
    const watch = watchPage(page);
    await openStable(page, allOutSave());
    await press(page, 'pastureOpen');
    await viewIs(page, 'pasture');
    await settled(page);
    const s = await snap(page);
    const names = s.buttons.filter((b) => b.id.startsWith('pastureHorse'));
    expect(names).toHaveLength(8);
    for (const b of names) {
      expect(b.rect.width, b.id).toBeGreaterThanOrEqual(64);
      expect(b.rect.height, b.id).toBeGreaterThanOrEqual(64);
      expect(insideWindow(b.rect, { width: 1024, height: 768 }), b.id).toBe(true);
      expect(b.rect.y + b.rect.height, b.id).toBeGreaterThan((768 * 2) / 3);
    }
    expect(new Set(names.map((b) => Math.round(b.rect.y))).size).toBeLessThanOrEqual(2);
    await press(page, 'pastureHorse2');
    await press(page, 'pastureHorse5');
    await page.waitForFunction(
      () => window.__zhfTest.stable()?.pastureButtons.some((b) => b.status === 'waiting'),
      null,
      WAIT,
    );
    // the horse that comes first arrives; then the second one starts, one after the other
    await page.waitForFunction(
      () => {
        const o = window.__zhfTest.stable()?.outside ?? [];
        return !o.includes(2) && !o.includes(5);
      },
      null,
      WAIT,
    );
    expect((await snap(page)).view).toBe('pasture');
    await press(page, 'back');
    await viewIs(page, 'aisle');
    expect(watch.errors).toEqual([]);
  });
});

test.describe('the pasture on the phone @variant', () => {
  test.use({ viewport: { width: 568, height: 320 }, hasTouch: true });

  // Why not a unit test: the real CSS at the smallest window (nothing hidden or scrolling, 64 px buttons)
  // and a real touch on the buttons.
  test('P4: the buttons fit at 568 x 320 and a touch brings a horse in @variant', async ({
    page,
  }) => {
    test.setTimeout(420_000);
    const watch = watchPage(page);
    const finger = await createFinger(page);
    await openStable(page, saveOf());
    await openClose(page);
    let s = await snap(page);
    const out = button(s, 'toPasture');
    expect(out.rect.width).toBeGreaterThanOrEqual(64);
    expect(out.rect.height).toBeGreaterThanOrEqual(64);
    expect(insideWindow(out.rect, { width: 568, height: 320 })).toBe(true);
    await press(page, 'toPasture');
    await viewIs(page, 'pasture');
    await settled(page);
    s = await snap(page);
    const name = button(s, 'pastureHorse3');
    expect(insideWindow(name.rect, { width: 568, height: 320 })).toBe(true);
    expect(name.rect.width).toBeGreaterThanOrEqual(64);
    await finger.down(name.rect.x + name.rect.width / 2, name.rect.y + name.rect.height / 2);
    await finger.up();
    await page.waitForFunction(() => window.__zhfTest.stable()?.outside.length === 0, null, WAIT);
    expect((await snap(page)).view).toBe('pasture');
    const noScroll = await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    );
    expect(noScroll).toBe(true);
    expect(watch.errors).toEqual([]);
  });

  // Why not a unit test: the eight name buttons in the real CSS at the smallest window.
  test('P5: eight name buttons fit at 568 x 320 in two rows at the bottom @variant', async ({
    page,
  }) => {
    test.setTimeout(240_000);
    const watch = watchPage(page);
    await openStable(page, allOutSave());
    await press(page, 'pastureOpen');
    await viewIs(page, 'pasture');
    await settled(page);
    const s = await snap(page);
    const names = s.buttons.filter((b) => b.id.startsWith('pastureHorse'));
    expect(names).toHaveLength(8);
    for (const b of names) {
      expect(b.rect.width, b.id).toBeGreaterThanOrEqual(64);
      expect(b.rect.height, b.id).toBeGreaterThanOrEqual(64);
      expect(insideWindow(b.rect, { width: 568, height: 320 }), b.id).toBe(true);
    }
    expect(new Set(names.map((b) => Math.round(b.rect.y))).size).toBeLessThanOrEqual(2);
    expect(watch.errors).toEqual([]);
  });
});
