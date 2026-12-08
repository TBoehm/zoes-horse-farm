// STA-016b in the browser: the frame of the selections, the care path and the symbol at the pointer
// (docs/specs/pferdestall/STA-016b-streicheln-hand.md). The contents of the selections come with
// STA-018 to STA-020; until then the tests fill the four selections with test content
// (`__zhfTest.stableTestSelection`, adapters/platform/test-selection.js). The tests read the screen
// through `__zhfTest.stable()` and wait for `settled`, never for fixed times. Chromium only (WebGL).
// The tablet (1024 x 768) is the target device; 568 x 320 is the phone that must keep working.
import { expect, test } from '@playwright/test';
import { TUNING } from '../../src/domain/sim/tuning.js';
import { TOOL_SPOTS, TOOLS } from '../../src/domain/stable/grooming.js';
import {
  audioState,
  openGame,
  sfxCounts,
  startGameClock,
  storeSection,
  tapTimes,
  watchPage,
  watchTaps,
} from './helpers.js';

test.skip(({ browserName }) => browserName !== 'chromium', 'WebGL');

const WAIT = { polling: 100, timeout: 150_000 };

/** Every pair of every tool done, except the curry comb on neck and shoulder (R19). */
const NEARLY_CLEAN = Object.fromEntries(
  TOOLS.map((tool) => [
    tool,
    Object.fromEntries(
      TOOL_SPOTS[tool].map((spot) => [
        spot,
        tool === 'curry' && spot === 'neckShoulder' ? 0 : TUNING.stable.strokesPerSpot,
      ]),
    ),
  ]),
);

/** Box 1 after a ride (hungry, thirsty, sweaty, one spot not groomed, dirty box), box 3 a pony. */
const SAVE = {
  version: 2,
  stable: {
    horses: {
      1: {
        name: 'Blitz',
        coat: 'bay',
        marking: 'star',
        needs: { hunger: true, thirst: true, sweaty: true, grooming: NEARLY_CLEAN },
        boxState: 'dirty',
      },
      3: { name: 'Sturm', size: 'pony' },
    },
    selectedBox: 1,
    caredCount: 0,
    metBoxes: [3],
    nameAnswered: true,
  },
  settings: { lang: 'en', stableHelpSeen: true },
};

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
const ghost = (page) => page.locator('.stable-ghost');
const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const centreOf = (box) => ({ x: box.x + box.width / 2, y: box.y + box.height / 2 });
const ghostCentre = async (page) => centreOf(await ghost(page).boundingBox());
const ids = (s) => s.buttons.map((b) => b.id);
const button = (s, id) => s.buttons.find((b) => b.id === id);
const sfx = async (page, name) => (await sfxCounts(page))[name] ?? 0;
const setContent = (page, name, content) =>
  page.evaluate(([n, c]) => window.__zhfTest.stableTestSelection(n, c), [name, content]);
const logOf = (page, name) => page.evaluate((n) => window.__zhfTest.stableTestSelection(n), name);
const overlaps = (a, b) =>
  a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;
const contains = (rect, p) =>
  p.x >= rect.x && p.x <= rect.x + rect.width && p.y >= rect.y && p.y <= rect.y + rect.height;
const inWindow = (rect, width, height) =>
  rect.x >= -0.5 &&
  rect.y >= -0.5 &&
  rect.x + rect.width <= width + 0.5 &&
  rect.y + rect.height <= height + 0.5;

async function openStable(page) {
  await openGame(page, { save: SAVE, lang: 'en' });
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

async function openSelection(page, name) {
  await press(page, name);
  await selectionIs(page, name);
  await settled(page);
}

async function closeSelection(page) {
  await press(page, 'back');
  await selectionIs(page, null);
  await settled(page);
}

/** The tools of the groom selection as test buttons (one per tool). */
const toolButtons = (extra = {}) => TOOLS.map((id) => ({ id, item: id, ...extra }));

// --- the frame (tablet) --------------------------------------------------------------------------

test.describe('the frame of the selections on the tablet', () => {
  test.use({ viewport: { width: 1024, height: 768 }, hasTouch: true });

  test('R1, R3, R4, R5, R6, R8: a selection replaces the seven buttons, the arrows and the tips', async ({
    page,
  }) => {
    test.setTimeout(180_000);
    const watch = watchPage(page);
    await openStable(page);
    await openClose(page);
    let s = await snap(page);
    expect(button(s, 'feed').disabled, 'no content yet').toBe(true);
    const items = [
      { id: 'hay', item: 'hay' },
      { id: 'water', item: 'water' },
      { id: 'greyed', disabled: true },
    ];
    expect(await setContent(page, 'feed', { buttons: items })).toBe(true);
    s = await snap(page);
    expect(button(s, 'feed').disabled, 'test content is available').toBe(false);
    expect(s.selection).toBeNull();
    expect(s.held).toBe('hand');
    await openSelection(page, 'feed');
    s = await snap(page);
    // R1, R3, R8: only the test buttons and "Back", each with a rectangle and its disabled state
    expect(ids(s).sort()).toEqual(['back', 'greyed', 'hay', 'water']);
    for (const id of ['hay', 'water', 'greyed']) {
      expect(button(s, id).rect.width, id).toBeGreaterThan(0);
    }
    expect(button(s, 'greyed').disabled).toBe(true);
    expect(button(s, 'hay').disabled).toBe(false);
    // R5: the hand is held after opening, the item after choosing it
    expect(s.held).toBe('hand');
    await press(page, 'hay');
    await heldIs(page, 'hay');
    // R3: the arrows do nothing with a selection open
    await page.keyboard.press('ArrowRight');
    await page.keyboard.press('ArrowLeft');
    await settled(page);
    s = await snap(page);
    expect(s).toMatchObject({ box: 1, selection: 'feed', held: 'hay' });
    // R6: no music, the stable ambience goes on
    await expect.poll(async () => (await audioState(page)).ambiencePlaying).toBe(true);
    expect(await audioState(page)).toMatchObject({ musicPlaying: false, ambience: 'stable' });
    // R4: "Back" and Esc both lead to the close view without a selection; R5: the hand again
    await closeSelection(page);
    s = await snap(page);
    expect(s).toMatchObject({ view: 'close', selection: null, held: 'hand' });
    expect(ids(s)).toEqual(expect.arrayContaining(['feed', 'groom', 'pet', 'box', 'prev', 'next']));
    await openSelection(page, 'feed');
    expect((await snap(page)).held).toBe('hand');
    await page.keyboard.press('Escape');
    await selectionIs(page, null);
    expect(await snap(page)).toMatchObject({ view: 'close', selection: null, held: 'hand' });
    expect(watch.errors).toEqual([]);
  });

  test('R2: with a selection open the front is cut away and mouth, manger, trough and floor are in view', async ({
    page,
  }) => {
    test.setTimeout(180_000);
    await openStable(page);
    await openClose(page);
    await setContent(page, 'feed', { buttons: [{ id: 'hay', item: 'hay' }] });
    for (const box of [1, 3]) {
      if (box === 3) {
        await press(page, 'next');
        await boxIs(page, 3);
        await settled(page);
      }
      await openSelection(page, 'feed');
      const s = await snap(page);
      expect(s.box).toBe(box);
      expect(s.boxes.find((b) => b.box === box).front, `box ${box}: front`).toBe(false);
      for (const key of ['mouth', 'manger', 'trough', 'bedding']) {
        const p = s.anchors[key];
        expect(p?.visible, `box ${box}: ${key} visible`).toBe(true);
        expect(
          p.x >= 0 && p.x <= 1024 && p.y >= 0 && p.y <= 768,
          `box ${box}: ${key} in view`,
        ).toBe(true);
      }
      await closeSelection(page);
    }
  });
});

// --- the frame (phone) ---------------------------------------------------------------------------

test.describe('the frame of the selections on a phone (568 x 320)', { tag: '@variant' }, () => {
  test.use({ viewport: { width: 568, height: 320 } });

  test('R7: six buttons fit, apart, big enough, nothing scrolls and no place is covered', async ({
    page,
  }) => {
    test.setTimeout(180_000);
    await openStable(page);
    await openClose(page);
    await setContent(page, 'groom', { buttons: toolButtons() });
    for (const box of [1, 3]) {
      if (box === 3) {
        await press(page, 'next');
        await boxIs(page, 3);
        await settled(page);
      }
      await openSelection(page, 'groom');
      const s = await snap(page);
      const tools = s.buttons.filter((b) => TOOLS.includes(b.id));
      expect(tools.map((b) => b.id).sort()).toEqual([...TOOLS].sort());
      for (const b of s.buttons) {
        expect(inWindow(b.rect, 568, 320), `box ${box}: ${b.id} inside`).toBe(true);
      }
      for (const b of tools) {
        expect(b.rect.width, b.id).toBeGreaterThanOrEqual(64);
        expect(b.rect.height, b.id).toBeGreaterThanOrEqual(64);
      }
      expect(button(s, 'back').rect.width).toBeGreaterThanOrEqual(44);
      expect(button(s, 'back').rect.height).toBeGreaterThanOrEqual(44);
      for (let i = 0; i < s.buttons.length; i++) {
        for (let j = i + 1; j < s.buttons.length; j++) {
          expect(
            overlaps(s.buttons[i].rect, s.buttons[j].rect),
            `box ${box}: ${s.buttons[i].id} / ${s.buttons[j].id}`,
          ).toBe(false);
        }
      }
      // nothing scrolls; the places of the horse lie under no button and no text of the HUD
      expect(
        await page.evaluate(() => ({
          x: window.scrollX,
          y: window.scrollY,
          wide: document.documentElement.scrollWidth > window.innerWidth,
          tall: document.documentElement.scrollHeight > window.innerHeight,
        })),
      ).toEqual({ x: 0, y: 0, wide: false, tall: false });
      const covers = s.buttons.map((b) => ({ id: b.id, rect: b.rect }));
      for (const selector of ['.stable-name', '.stable-needs']) {
        const el = page.locator(selector);
        if (await el.isVisible()) covers.push({ id: selector, rect: await el.boundingBox() });
      }
      const places = [
        ...['mouth', 'manger', 'trough', 'bedding', 'pet'].map((key) => [key, s.anchors[key]]),
        ...Object.entries(s.spots),
      ];
      for (const [name, p] of places) {
        expect(p?.visible, `box ${box}: ${name}`).toBe(true);
        for (const { id, rect } of covers) {
          expect(contains(rect, p), `box ${box}: ${name} under ${id}`).toBe(false);
        }
      }
      await closeSelection(page);
    }
  });
});

// --- the care path (tablet) ----------------------------------------------------------------------

test.describe('the care path with test content on the tablet', () => {
  test.use({ viewport: { width: 1024, height: 768 }, hasTouch: true });

  // STA-020: "After the ride" has its content, so the need "sweaty" is shown (R38) and stays open here.
  test('W6: feeding, grooming and mucking out with real actions change the display and the save', async ({
    page,
  }) => {
    test.setTimeout(240_000);
    const watch = watchPage(page);
    await openStable(page);
    await openClose(page);
    await setContent(page, 'feed', {
      buttons: [
        { id: 'hay', item: 'hay', action: { type: 'feed', food: 'hay' } },
        { id: 'water', item: 'water', action: { type: 'water' } },
      ],
    });
    await setContent(page, 'groom', {
      buttons: [
        {
          id: 'curry',
          item: 'curry',
          action: { type: 'groomSpot', tool: 'curry', spot: 'neckShoulder' },
        },
      ],
    });
    await setContent(page, 'box', {
      buttons: [{ id: 'fork', item: 'fork', action: { type: 'muckOut' } }],
    });
    const needs = () =>
      page.locator('.stable-needs [data-need]').evaluateAll((n) => n.map((e) => e.dataset.need));
    const horse = async () => (await snap(page)).horses.find((h) => h.box === 1);
    const box1 = async () => (await snap(page)).boxes.find((b) => b.box === 1);
    expect(await needs()).toEqual(['hunger', 'thirst', 'grooming', 'sweaty']);
    expect(await box1()).toMatchObject({ hay: false, water: false, state: 'dirty' });
    const dirt = (await horse()).dirt;
    expect(dirt).toBeGreaterThan(0);

    // feeding: the symbols go without opening the selection again
    await openSelection(page, 'feed');
    const s = await snap(page);
    await press(page, 'hay');
    await heldIs(page, 'hay');
    await page.mouse.click(s.spots.backBelly.x, s.spots.backBelly.y);
    await settled(page);
    expect(await needs()).toEqual(['thirst', 'grooming', 'sweaty']);
    expect((await box1()).hay).toBe(true);
    await press(page, 'water');
    await heldIs(page, 'water');
    await page.mouse.click(s.anchors.trough.x, s.anchors.trough.y);
    await settled(page);
    expect(await needs()).toEqual(['grooming', 'sweaty']);
    expect(await box1()).toMatchObject({ hay: true, water: true });
    expect((await snap(page)).selection).toBe('feed');
    await closeSelection(page);

    // grooming: the dirt gets less
    await openSelection(page, 'groom');
    await press(page, 'curry');
    await heldIs(page, 'curry');
    await page.mouse.click(s.spots.neckShoulder.x, s.spots.neckShoulder.y);
    await settled(page);
    expect((await horse()).dirt).toBeLessThan(dirt);
    expect(await needs()).toEqual(['sweaty']);
    await closeSelection(page);

    // mucking out
    await openSelection(page, 'box');
    await press(page, 'fork');
    await heldIs(page, 'fork');
    await page.mouse.click(s.anchors.bedding.x, s.anchors.bedding.y);
    await settled(page);
    expect((await box1()).state).toBe('mucked');

    // the save has what the display shows
    const stored = (await storeSection(page, 'stable')).horses[1];
    expect(stored.needs).toMatchObject({
      hunger: false,
      thirst: false,
      grooming: null,
      sweaty: true,
    });
    expect(stored.boxState).toBe('mucked');
    expect(watch.errors).toEqual([]);
  });

  test('W7, W9, W13: the satisfied reaction after the last need, on its own, and new horses', async ({
    page,
  }) => {
    test.setTimeout(240_000);
    const watch = watchPage(page);
    await openStable(page);
    await openClose(page);
    await setContent(page, 'feed', {
      buttons: [
        {
          id: 'hay',
          item: 'hay',
          answer: { reaction: 'eats', cared: true, newHorses: [7] },
        },
        { id: 'content', content: true },
      ],
    });
    await openSelection(page, 'feed');
    const s = await snap(page);
    await press(page, 'hay');
    await heldIs(page, 'hay');
    const before = {
      chew: await sfx(page, 'chew'),
      snort: await sfx(page, 'snort'),
      whinny: await sfx(page, 'whinny'),
    };
    await page.mouse.click(s.spots.backBelly.x, s.spots.backBelly.y);
    await settled(page);
    // W7: the reaction of the action first, then the satisfied one with a snort and a whinny
    expect(await sfx(page, 'chew')).toBe(before.chew + 1);
    expect(await sfx(page, 'snort')).toBe(before.snort + 1);
    expect(await sfx(page, 'whinny')).toBe(before.whinny + 1);
    // W13: the new horse changes nothing in the view; the next tap works
    expect(await snap(page)).toMatchObject({ view: 'close', selection: 'feed', held: 'hay' });
    await page.mouse.click(s.spots.backBelly.x, s.spots.backBelly.y);
    await settled(page);
    expect(await sfx(page, 'chew')).toBe(before.chew + 2);
    expect(await sfx(page, 'whinny')).toBe(before.whinny + 2);
    // W9: the satisfied reaction on its own, and its end is reported once
    await press(page, 'content');
    await settled(page);
    expect(await sfx(page, 'whinny')).toBe(before.whinny + 3);
    expect((await logOf(page, 'feed')).contentDone).toBe(1);
    expect(watch.errors).toEqual([]);
  });

  test('W8: after the wash the satisfied reaction comes only when the run is over', async ({
    page,
  }) => {
    test.setTimeout(240_000);
    const watch = watchPage(page);
    await openStable(page);
    await openClose(page);
    await setContent(page, 'afterRide', {
      buttons: [
        {
          id: 'wash',
          run: 'wash',
          answer: { reaction: 'washStart', cared: true, newHorses: [] },
        },
      ],
    });
    await openSelection(page, 'afterRide');
    const before = await sfx(page, 'whinny');
    await press(page, 'wash');
    await page.waitForFunction(() => window.__zhfTest.stable()?.run === 'wash', null, WAIT);
    // no satisfied reaction while the run goes on
    for (let i = 0; i < 6; i++) {
      if ((await snap(page)).run === null) break;
      expect(await sfx(page, 'whinny')).toBe(before);
      await wait(500);
    }
    await page.waitForFunction(() => window.__zhfTest.stable()?.run === null, null, WAIT);
    await expect.poll(() => sfx(page, 'whinny'), WAIT).toBe(before + 1);
    await settled(page);
    expect(await sfx(page, 'whinny')).toBe(before + 1);
    expect(await sfx(page, 'water')).toBeGreaterThan(0);
    expect((await logOf(page, 'afterRide')).runs).toEqual([{ kind: 'wash', cancelled: false }]);
    expect(watch.errors).toEqual([]);
  });
});

// --- the symbol at the pointer (tablet) ------------------------------------------------------------

test.describe('the symbol at the pointer on the tablet', () => {
  test.use({ viewport: { width: 1024, height: 768 }, hasTouch: true });

  test('G1: each chosen item shows its symbol, which follows the mouse and takes no pointer events', async ({
    page,
  }) => {
    test.setTimeout(240_000);
    await openStable(page);
    await openClose(page);
    const groups = {
      feed: ['hay', 'water', 'oats', 'carrot', 'apple'],
      groom: [...TOOLS],
      box: ['fork', 'straw'],
    };
    for (const [name, items] of Object.entries(groups)) {
      await setContent(page, name, { buttons: items.map((id) => ({ id, item: id })) });
    }
    let x = 500;
    for (const [name, items] of Object.entries(groups)) {
      await openSelection(page, name);
      for (const item of items) {
        await press(page, item);
        await heldIs(page, item);
        x += 7;
        await page.mouse.move(x, 300);
        await page.mouse.move(x + 3, 303);
        await expect(page.locator(`.stable-ghost[data-item="${item}"]`)).toBeVisible();
        await expect(page.locator(`.stable-ghost .stable-icon-${item}`)).toHaveCount(1);
        const centre = await ghostCentre(page);
        expect(Math.hypot(centre.x - (x + 3), centre.y - 303), item).toBeLessThanOrEqual(2);
        const under = await page.evaluate(
          (p) => document.elementFromPoint(p.x, p.y)?.closest('.stable-ghost') !== null,
          centre,
        );
        expect(under, `${item}: the symbol is not hit`).toBe(false);
      }
      await closeSelection(page);
    }
  });

  test('G2, G3: a tap with a tool strokes at the point as often as asked and a new tap jumps at once', async ({
    page,
  }) => {
    test.setTimeout(240_000);
    await openStable(page);
    await openClose(page);
    await setContent(page, 'groom', {
      buttons: [
        {
          id: 'curry',
          item: 'curry',
          strokes: 3,
          action: { type: 'groomSpot', tool: 'curry', spot: 'neckShoulder' },
          answer: { reaction: 'toolDone', cared: false, newHorses: [] },
        },
      ],
    });
    await openSelection(page, 'groom');
    await press(page, 'curry');
    await heldIs(page, 'curry');
    const s = await snap(page);
    const legS = TUNING.stable.autoStrokeS;
    const legMs = legS * 1000;
    // a leg is 450 ms: a window of 250 ms tells three strokes from two (450 ms less)
    const TOLERANCE_MS = 250;
    const AMPLITUDE = 0.06 * 768;
    // sample the horizontal place of the symbol on every frame
    await page.evaluate(() => {
      window.__xs = [];
      const el = document.querySelector('.stable-ghost');
      const tick = () => {
        if (!el.hidden) window.__xs.push(parseFloat(el.style.left));
        window.__sampler = requestAnimationFrame(tick);
      };
      tick();
    });
    // the strokes last on the game clock (a slow frame holds it back, the wall clock runs on); both
    // ends of each duration are taken in the page, so that the test's own calls do not count
    await startGameClock(page, TUNING.sim.maxDt);
    await watchTaps(page, { point: s.spots.neckShoulder, amplitude: AMPLITUDE });
    await page.mouse.click(s.spots.neckShoulder.x, s.spots.neckShoulder.y);
    expect((await snap(page)).settled).toBe(false);
    const first = await tapTimes(page);
    const duration = (first.settledAt - first.ups[0]) * 1000;
    // frames count at most 0.1 s, the settling is seen one frame late: 0.25 s tell 3 from 2 strokes
    expect(Math.abs(duration - 3 * legMs), 'three strokes last three ways').toBeLessThanOrEqual(
      TOLERANCE_MS,
    );
    const xs = await page.evaluate(() => window.__xs);
    let turns = 0;
    let last = 0;
    for (let i = 1; i < xs.length; i++) {
      const direction = Math.sign(xs[i] - xs[i - 1]);
      if (direction === 0) continue;
      if (last !== 0 && direction !== last) turns += 1;
      last = direction;
    }
    // three legs turn twice; the glide from the pointer to the point may add one more
    expect(turns, 'at least two changes of direction').toBeGreaterThanOrEqual(2);
    // G3: a second tap after 0.5 s jumps to the new place and starts the three strokes again
    await watchTaps(page, { point: s.spots.croup, amplitude: AMPLITUDE });
    await page.mouse.click(s.spots.neckShoulder.x, s.spots.neckShoulder.y);
    await wait(500);
    await page.mouse.click(s.spots.croup.x, s.spots.croup.y);
    const taps = await tapTimes(page);
    const left = 3 * legS - (taps.downs[1].t - taps.ups[0]);
    // the precondition: the second tap interrupted a running stroke with more left than the jump bound
    expect(taps.downs[1].busy, 'the old stroke still ran at the second press').toBe(true);
    expect(left, 'more of the old stroke left than the bound of the jump').toBeGreaterThan(0.3);
    // the symbol strokes at the new place within a few frames; a stroke queued behind the running
    // one would start only after it
    expect(taps.arrived, 'the symbol strokes at the new place').not.toBeNull();
    expect(taps.arrived - taps.ups[1], 'the jump is not queued').toBeLessThanOrEqual(0.3);
    const again = (taps.settledAt - taps.ups[1]) * 1000;
    expect(Math.abs(again - 3 * legMs), 'three strokes again').toBeLessThanOrEqual(TOLERANCE_MS);
    await page.evaluate(() => cancelAnimationFrame(window.__sampler));
  });
});

// --- losing the 3D picture (tablet) -----------------------------------------------------------------

test.describe('a lost picture with a selection on the tablet', () => {
  test.use({ viewport: { width: 1024, height: 768 }, hasTouch: true });

  const lose = async (page) => {
    expect(await page.evaluate(() => window.__zhfTest.loseContext())).toBe(true);
    await page.waitForFunction(() => window.__zhfTest.stable()?.lost === true, null, WAIT);
  };
  const restore = async (page) => {
    expect(await page.evaluate(() => window.__zhfTest.restoreContext())).toBe(true);
    await page.waitForFunction(() => window.__zhfTest.stable()?.lost === false, null, WAIT);
  };
  const WASH = {
    id: 'wash',
    run: 'wash',
    answer: { reaction: 'washStart', cared: true, newHorses: [] },
  };

  test('A1: an open selection stays open and works after the restore', async ({ page }) => {
    test.setTimeout(240_000);
    const watch = watchPage(page);
    await openStable(page);
    await openClose(page);
    await setContent(page, 'groom', { buttons: toolButtons() });
    await openSelection(page, 'groom');
    const before = await snap(page);
    await lose(page);
    await restore(page);
    await settled(page);
    const s = await snap(page);
    expect(s).toMatchObject({ view: 'close', box: before.box, selection: 'groom' });
    for (const tool of TOOLS) expect(ids(s)).toContain(tool);
    await press(page, 'dandy');
    await heldIs(page, 'dandy');
    expect(watch.errors).toEqual([]);
  });

  test('A2: a run that ends with the loss gives the satisfied reaction only after the restore', async ({
    page,
  }) => {
    test.setTimeout(240_000);
    await openStable(page);
    await openClose(page);
    await setContent(page, 'afterRide', { buttons: [WASH], endRunOnLost: true });
    await openSelection(page, 'afterRide');
    const before = await sfx(page, 'whinny');
    await press(page, 'wash');
    await page.waitForFunction(() => window.__zhfTest.stable()?.run === 'wash', null, WAIT);
    await lose(page);
    await page.waitForFunction(() => window.__zhfTest.stable()?.selection === null, null, WAIT);
    const s = await snap(page);
    expect(s).toMatchObject({ view: 'close', selection: null, run: null });
    expect((await logOf(page, 'afterRide')).messages).toContain('lost');
    expect(await sfx(page, 'whinny')).toBe(before);
    await restore(page);
    await expect.poll(() => sfx(page, 'whinny'), WAIT).toBe(before + 1);
    const { messages } = await logOf(page, 'afterRide');
    expect(messages).toContain('restored');
    expect(messages.indexOf('restored')).toBeGreaterThan(messages.indexOf('lost'));
  });

  test('A3: without endRunOnLost the loss changes nothing in the flow; the run ends by itself', async ({
    page,
  }) => {
    test.setTimeout(240_000);
    await openStable(page);
    await openClose(page);
    await setContent(page, 'afterRide', { buttons: [WASH], endRunOnLost: false });
    await openSelection(page, 'afterRide');
    await press(page, 'wash');
    await page.waitForFunction(() => window.__zhfTest.stable()?.run === 'wash', null, WAIT);
    await lose(page);
    expect(await snap(page)).toMatchObject({ view: 'close', selection: 'afterRide', run: 'wash' });
    await restore(page);
    await page.waitForFunction(() => window.__zhfTest.stable()?.run === null, null, WAIT);
    await settled(page);
    expect((await logOf(page, 'afterRide')).runs).toHaveLength(1);
  });
});
