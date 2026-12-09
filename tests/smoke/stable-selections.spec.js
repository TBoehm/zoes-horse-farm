// STA-016b in the browser: the frame of the selections, the care path and the symbol at the pointer
// (docs/specs/pferdestall/STA-016b-streicheln-hand.md). The contents of the selections come with
// STA-018 to STA-020; until then the tests fill the four selections with test content
// (`__zhfTest.stableTestSelection`, adapters/platform/test-selection.js). The tests read the screen
// through `__zhfTest.stable()` and wait for `settled`, never for fixed times. Chromium only (WebGL).
// The tablet (1024 x 768) is the target device; 568 x 320 is the phone that must keep working.
//
// Why browser tests and not unit tests: real keyboard keys, real mouse clicks on the 3D picture, the
// symbol at the real mouse and the real CSS layout of the phone. The flow, audio, availability, the
// satisfied reactions, the wash timing, the strokes on the game clock and the handling of a lost
// context are proven in stable-screen.test.js (real screen, real scene, fake renderer),
// care-runner.test.js, test-selection.test.js and drag-ghost.test.js.
import { expect, test } from '@playwright/test';
import { TUNING } from '../../src/domain/sim/tuning.js';
import { TOOL_SPOTS, TOOLS } from '../../src/domain/stable/grooming.js';
import { openGame, storeSection, watchPage } from './helpers.js';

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
const centreOf = (box) => ({ x: box.x + box.width / 2, y: box.y + box.height / 2 });
const ghostCentre = async (page) => centreOf(await ghost(page).boundingBox());
const button = (s, id) => s.buttons.find((b) => b.id === id);
const setContent = (page, name, content) =>
  page.evaluate(([n, c]) => window.__zhfTest.stableTestSelection(n, c), [name, content]);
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

  // Why not a unit test: the arrow and Escape keys as the real browser delivers them while a
  // selection is open (the HUD releases the focus after a real pointer click on an item button).
  // The buttons, the held item, the arrows and Back in the flow, and the audio, are proven in
  // stable-flow.test.js, selections.test.js and stable-screen.test.js.
  test('R3, R4: with a selection open the real arrow keys do nothing and Escape closes it', async ({
    page,
  }) => {
    test.setTimeout(180_000);
    const watch = watchPage(page);
    await openStable(page);
    await openClose(page);
    expect(await setContent(page, 'feed', { buttons: [{ id: 'hay', item: 'hay' }] })).toBe(true);
    await openSelection(page, 'feed');
    await press(page, 'hay');
    await heldIs(page, 'hay');
    await page.keyboard.press('ArrowRight');
    await page.keyboard.press('ArrowLeft');
    await settled(page);
    expect(await snap(page)).toMatchObject({ box: 1, selection: 'feed', held: 'hay' });
    await page.keyboard.press('Escape');
    await selectionIs(page, null);
    expect(await snap(page)).toMatchObject({ view: 'close', selection: null, held: 'hand' });
    expect(watch.errors).toEqual([]);
  });
});

// --- the frame (phone) ---------------------------------------------------------------------------

test.describe('the frame of the selections on a phone (568 x 320)', { tag: '@variant' }, () => {
  test.use({ viewport: { width: 568, height: 320 } });

  // Why not a unit test: the real CSS boxes of the six buttons and of the HUD texts on the phone
  // window (sizes in px, inside the window, apart, nothing scrolls) and the projected places of the
  // horse under no real box. The computed layout alone is proven in stable-layout.test.js.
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

  // Why not a unit test: a real mouse click on the 3D picture goes through the pointer surface, the
  // stroke gesture and the pick of the real scene (real camera, real projection) to the right target:
  // back or belly (hay), trough (water), neck and shoulder (curry comb), bedding (fork). What a care
  // does (needs, box, display, save) is proven in stable-service.test.js and stable-screen.test.js.
  test('W6: real clicks in the picture feed, groom and muck out, and the save follows', async ({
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
    const stored = async () => (await storeSection(page, 'stable')).horses[1];

    await openSelection(page, 'feed');
    const s = await snap(page);
    await press(page, 'hay');
    await heldIs(page, 'hay');
    await page.mouse.click(s.spots.backBelly.x, s.spots.backBelly.y);
    await settled(page);
    expect((await stored()).needs).toMatchObject({ hunger: false, thirst: true });
    await press(page, 'water');
    await heldIs(page, 'water');
    await page.mouse.click(s.anchors.trough.x, s.anchors.trough.y);
    await settled(page);
    expect((await stored()).needs).toMatchObject({ hunger: false, thirst: false });
    await closeSelection(page);

    await openSelection(page, 'groom');
    await press(page, 'curry');
    await heldIs(page, 'curry');
    await page.mouse.click(s.spots.neckShoulder.x, s.spots.neckShoulder.y);
    await settled(page);
    expect((await stored()).needs).toMatchObject({ grooming: null, sweaty: true });
    await closeSelection(page);

    await openSelection(page, 'box');
    await press(page, 'fork');
    await heldIs(page, 'fork');
    await page.mouse.click(s.anchors.bedding.x, s.anchors.bedding.y);
    await settled(page);
    expect((await stored()).boxState).toBe('mucked');
    expect(watch.errors).toEqual([]);
  });
});

// --- the symbol at the pointer (tablet) ------------------------------------------------------------

test.describe('the symbol at the pointer on the tablet', () => {
  test.use({ viewport: { width: 1024, height: 768 }, hasTouch: true });

  // Why not a unit test: the symbol must follow the real mouse (its centre within 2 px of the pointer,
  // CSS centring and real hover events) and must not be hit by the real hit test of the browser. The
  // symbol and icon of every item, following and "no pointer events" in the style are proven in
  // drag-ghost.test.js and stable-icons.test.js.
  test('G1: the symbol of a chosen item follows the mouse and is not hit', async ({ page }) => {
    test.setTimeout(240_000);
    await openStable(page);
    await openClose(page);
    const groups = { feed: 'hay', groom: 'curry', box: 'fork' };
    for (const [name, item] of Object.entries(groups)) {
      await setContent(page, name, { buttons: [{ id: item, item }] });
    }
    let x = 500;
    for (const [name, item] of Object.entries(groups)) {
      await openSelection(page, name);
      await press(page, item);
      await heldIs(page, item);
      x += 7;
      await page.mouse.move(x, 300);
      await page.mouse.move(x + 3, 303);
      await expect(page.locator(`.stable-ghost[data-item="${item}"]`)).toBeVisible();
      const centre = await ghostCentre(page);
      expect(Math.hypot(centre.x - (x + 3), centre.y - 303), item).toBeLessThanOrEqual(2);
      const under = await page.evaluate(
        (p) => document.elementFromPoint(p.x, p.y)?.closest('.stable-ghost') !== null,
        centre,
      );
      expect(under, `${item}: the symbol is not hit`).toBe(false);
      await closeSelection(page);
    }
  });
});
