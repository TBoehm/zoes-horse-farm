// STA-016a in the browser: the stable screen that replaces "My horse" (docs/specs/pferdestall/
// STA-016a-stall-bildschirm.md). The tests read the screen through `__zhfTest.stable()` and wait for
// `settled`, never for fixed times. Chromium only (WebGL, CDP touch). The layout, the plans of the
// buttons, the reactions and the signs are unit-tested next to their files.
import { expect, test } from '@playwright/test';
import { contrastRatio } from '../support/color.js';
import {
  NAMED,
  SAVE_KEY,
  audioState,
  createFinger,
  openGame,
  openGameMenu,
  screenName,
  setTabHidden,
  sfxCounts,
  startFreeRide,
  storeSection,
  waitForRide,
  watchPage,
} from './helpers.js';

test.use({ viewport: { width: 640, height: 400 } });
test.skip(({ browserName }) => browserName !== 'chromium', 'WebGL, CDP touch');

const WAIT = { polling: 100, timeout: 120_000 };

// --- saves -------------------------------------------------------------------------------------

/** Box 1 "Blitz" (hungry and thirsty), boxes 3 and 4 moved in, box 3 selected. */
const stableSave = ({ selectedBox = 3, settings = {}, extra = {} } = {}) => ({
  version: 2,
  stable: {
    horses: {
      1: {
        name: 'Blitz',
        coat: 'bay',
        marking: 'star',
        needs: { hunger: true, thirst: true },
      },
      3: { name: 'Sturm', size: 'pony' },
      4: { name: null },
    },
    selectedBox,
    caredCount: 0,
    metBoxes: [3, 4],
    nameAnswered: true,
  },
  settings: { lang: 'en', stableHelpSeen: true, ...settings },
  ...extra,
});

/** A horse in each of the eight boxes (boxes 2 to 8 keep the default names). */
const fullSave = ({ settings = {} } = {}) => ({
  version: 2,
  stable: {
    horses: Object.fromEntries(
      Array.from({ length: 8 }, (_, i) => [i + 1, i === 0 ? { name: 'Blitz' } : { name: null }]),
    ),
    selectedBox: 1,
    caredCount: 0,
    metBoxes: [2, 3, 4, 5, 6, 7, 8],
    nameAnswered: true,
  },
  settings: { lang: 'en', stableHelpSeen: true, ...settings },
});

/** One horse, no needs. */
const singleSave = (settings = {}) => ({
  ...NAMED,
  settings: { lang: 'en', stableHelpSeen: true, ...settings },
});

// --- helpers -----------------------------------------------------------------------------------

const snap = (page) => page.evaluate(() => window.__zhfTest.stable());
// the buttons of the stable itself; fixed files of later tickets add their own (ride choice, "?")
const OWN_IDS = [
  'back',
  'prev',
  'next',
  'feed',
  'groom',
  'pet',
  'box',
  'afterRide',
  'looks',
  'ride',
];
const ownIds = (snapshot) => snapshot.buttons.map((b) => b.id).filter((id) => OWN_IDS.includes(id));
const button = (snapshot, id) => snapshot.buttons.find((b) => b.id === id);
const settled = (page) =>
  page.waitForFunction(() => window.__zhfTest.stable()?.settled === true, null, WAIT);
const viewIs = (page, view) =>
  page.waitForFunction((v) => window.__zhfTest.stable()?.view === v, view, WAIT);
const press = (page, id) => page.locator(`[data-stable-button="${id}"]`).click();
/** Presses Enter on the page, not on a button that kept the focus (Enter would press it). */
const pressEnter = async (page) => {
  await page.evaluate(() => document.activeElement?.blur());
  await page.keyboard.press('Enter');
};
const boxIs = (page, box) =>
  page.waitForFunction((b) => window.__zhfTest.stable()?.box === b, box, WAIT);
const centreOf = (rect) => ({ x: rect.x + rect.width / 2, y: rect.y + rect.height / 2 });
const quadCentre = (quad) => ({
  x: quad.reduce((sum, p) => sum + p.x, 0) / quad.length,
  y: quad.reduce((sum, p) => sum + p.y, 0) / quad.length,
});

/** Glides along the aisle with the arrow keys to `box`, one box after the other. */
async function walkTo(page, box) {
  for (;;) {
    const current = (await snap(page)).box;
    if (current === box) break;
    await page.keyboard.press(current < box ? 'ArrowRight' : 'ArrowLeft');
    await boxIs(page, current < box ? current + 1 : current - 1);
    await settled(page);
  }
}

/** The mean brightness (0..1) of a window of 10 % x 10 % of the picture around a point. */
const brightnessAt = (page, point) =>
  page.evaluate(
    (p) =>
      new Promise((resolve) => {
        requestAnimationFrame(() => {
          const canvas = document.querySelector('canvas.scene-canvas');
          const scaleX = canvas.width / window.innerWidth;
          const scaleY = canvas.height / window.innerHeight;
          const w = Math.round(canvas.width * 0.1);
          const h = Math.round(canvas.height * 0.1);
          const probe = document.createElement('canvas');
          probe.width = 16;
          probe.height = 12;
          const context = probe.getContext('2d', { willReadFrequently: true });
          context.drawImage(
            canvas,
            Math.round(p.x * scaleX - w / 2),
            Math.round(p.y * scaleY - h / 2),
            w,
            h,
            0,
            0,
            probe.width,
            probe.height,
          );
          const { data } = context.getImageData(0, 0, probe.width, probe.height);
          let sum = 0;
          for (let i = 0; i < data.length; i += 4) {
            sum += 0.2126 * data[i] + 0.7152 * data[i + 1] + 0.0722 * data[i + 2];
          }
          resolve(sum / (data.length / 4) / 255);
        });
      }),
    point,
  );

/** Every visible button of the stable: symbol, label (or accessible name of an arrow), fit. */
const buttonProblems = (page) =>
  page.evaluate(() => {
    const out = [];
    const shown = [...document.querySelectorAll('[data-stable-button]')].filter(
      (el) => !el.hidden && !el.closest('[hidden]'),
    );
    for (const el of shown) {
      const id = el.dataset.stableButton;
      if (!el.querySelector('svg')) out.push(`${id}: no symbol`);
      const label = el.querySelector('.stable-btn-label');
      if (!label) {
        // the arrows have no room for a text at 568 x 320: accessible name instead
        if (!el.classList.contains('stable-btn-arrow')) out.push(`${id}: no label element`);
        if (!(el.getAttribute('aria-label') ?? '').trim()) out.push(`${id}: no accessible name`);
        continue;
      }
      if (!label.textContent.trim()) out.push(`${id}: empty label`);
      if (label.scrollWidth > label.clientWidth + 1) out.push(`${id}: label cut off (width)`);
      if (label.scrollHeight > label.clientHeight + 1) out.push(`${id}: label cut off (height)`);
      const box = el.getBoundingClientRect();
      const text = label.getBoundingClientRect();
      if (
        text.left < box.left - 1 ||
        text.right > box.right + 1 ||
        text.top < box.top - 1 ||
        text.bottom > box.bottom + 1
      ) {
        out.push(`${id}: label outside its button`);
      }
    }
    return out;
  });

async function openStable(page, { save, query = '' } = {}) {
  await openGame(page, { save, lang: 'en', query });
  await page.locator('[data-screen="menu"]').waitFor();
  await page.locator('[data-entry="stable"]').click();
  await settled(page);
}

async function openClose(page, box = 1) {
  const s = await snap(page);
  const mid = s.anchors.board;
  expect(s.box, 'the box in front of the child').toBe(box);
  const x = mid.reduce((sum, p) => sum + p.x, 0) / mid.length;
  const y = mid.reduce((sum, p) => sum + p.y, 0) / mid.length;
  await page.mouse.click(x, y + 40);
  await viewIs(page, 'close');
  await settled(page);
}

async function leaveByBack(page) {
  await press(page, 'back');
  await page.locator('[data-screen="menu"]').waitFor();
}

/**
 * Resolves when the screen logs that its own scene switch was given up (the switch of the hook
 * before it fails first, then the screen's own waits for the picture once more).
 */
const gaveUp = (page, text) =>
  page.waitForEvent('console', {
    predicate: (msg) => msg.text().includes(text),
    timeout: 90_000,
  });

/**
 * The main menu with an engine: it is built on the first visit of the stable or the ride, and the
 * scene hook needs it, so the stable is opened and left once.
 */
async function engineInMenu(page, test, browserName) {
  await openGameMenu(page, test, browserName, { save: singleSave() });
  await page.locator('[data-entry="stable"]').click();
  await settled(page);
  await leaveByBack(page);
  await page.waitForFunction(() => window.__zhfTest.scene()?.kind === 'arena', null, WAIT);
}

const rectsOverlap = (a, b) =>
  a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;

const inside = (rect, width, height) =>
  rect.x >= -0.5 &&
  rect.y >= -0.5 &&
  rect.x + rect.width <= width + 0.5 &&
  rect.y + rect.height <= height + 0.5;

const pointIn = (rect, p) =>
  p.x >= rect.x && p.x <= rect.x + rect.width && p.y >= rect.y && p.y <= rect.y + rect.height;

function pointInQuad(quad, p) {
  // the board is a convex quad: all cross products have the same sign
  let sign = 0;
  for (let i = 0; i < quad.length; i++) {
    const a = quad[i];
    const b = quad[(i + 1) % quad.length];
    const cross = (b.x - a.x) * (p.y - a.y) - (b.y - a.y) * (p.x - a.x);
    if (cross !== 0) {
      if (sign === 0) sign = Math.sign(cross);
      else if (Math.sign(cross) !== sign) return false;
    }
  }
  return true;
}

const rgbToHex = (rgb) => {
  const m = /rgba?\((\d+),\s*(\d+),\s*(\d+)/.exec(rgb);
  return `#${[m[1], m[2], m[3]].map((n) => Number(n).toString(16).padStart(2, '0')).join('')}`;
};

// --- menu and entry ----------------------------------------------------------------------------

test.describe('entry from the menu', () => {
  test('"Stable" is the third entry, there is no "My horse", and the stable opens behind a veil', async ({
    page,
    browserName,
  }) => {
    test.setTimeout(150_000);
    const watch = watchPage(page);
    await openGameMenu(page, test, browserName, { save: singleSave() });
    const ids = await page
      .locator('[data-screen="menu"] [data-entry]')
      .evaluateAll((nodes) => nodes.map((n) => n.dataset.entry));
    expect(ids).toEqual(['courses', 'free', 'stable', 'badges', 'help', 'settings']);
    expect(ids).not.toContain('horse');
    await expect(page.locator('[data-entry="stable"]')).toHaveText(/Stable/);
    // the veil is there in the very first moment; the stable never shows half built
    const veilAtOnce = await page.evaluate(() => {
      window.__halfBuilt = false;
      const check = () => {
        const veil = document.querySelector('[data-overlay="veil"]');
        const hidden = !veil || veil.hidden;
        const scene = window.__zhfTest.scene();
        if (hidden && scene && scene.kind !== 'stable' && window.__zhfTest.screen() === 'stable') {
          window.__halfBuilt = true;
        }
        requestAnimationFrame(check);
      };
      document.querySelector('[data-entry="stable"]').click();
      const veil = document.querySelector('[data-overlay="veil"]');
      requestAnimationFrame(check);
      return Boolean(veil) && !veil.hidden;
    });
    expect(veilAtOnce).toBe(true);
    await settled(page);
    expect((await page.evaluate(() => window.__zhfTest.scene())).kind).toBe('stable');
    await expect(page.locator('[data-overlay="veil"]')).toBeHidden();
    expect(await page.evaluate(() => window.__halfBuilt)).toBe(false);
    expect(await screenName(page)).toBe('stable');
    expect(watch.errors).toEqual([]);
  });

  test('the aisle stands in front of the selected box and shows the horses', async ({ page }) => {
    await openStable(page, { save: stableSave({ selectedBox: 3 }) });
    const s = await snap(page);
    expect(s).toMatchObject({ view: 'aisle', box: 3, veil: false, lost: false });
    expect(s.horses.map((h) => h.box)).toEqual([1, 3, 4]);
    expect(s.horses.map((h) => h.name)).toEqual(['Blitz', 'Sturm', 'Cloud']);
    expect(s.horses.find((h) => h.box === 1).size).toBe('horse');
    expect(s.horses.find((h) => h.box === 3).size).toBe('pony');
    expect(s.boxes).toHaveLength(8);
    expect(s.boxes.every((b) => b.front === true)).toBe(true);
    expect(await page.locator('canvas.scene-canvas').count()).toBe(1);
  });

  test('a new name shows in the greeting of the menu', async ({ page }) => {
    await openStable(page, { save: singleSave() });
    await openClose(page);
    await press(page, 'looks');
    await viewIs(page, 'editor');
    await page.locator('[data-field="horseName"]').fill('Donner');
    await expect
      .poll(async () => (await storeSection(page, 'stable')).horses[1].name)
      .toBe('Donner');
    await press(page, 'editorBack');
    await viewIs(page, 'close');
    await press(page, 'back');
    await viewIs(page, 'aisle');
    await leaveByBack(page);
    await expect(page.locator('[data-field="greeting"]')).toContainText('Donner');
  });
});

// --- the aisle ---------------------------------------------------------------------------------

test.describe('the aisle', () => {
  test('arrows and arrow keys glide box by box, also to free ones; box 1 and box 8 end the row', async ({
    page,
  }) => {
    test.setTimeout(180_000);
    await openStable(page, { save: singleSave() });
    let s = await snap(page);
    expect(s.box).toBe(1);
    expect(button(s, 'prev').disabled).toBe(true);
    expect(button(s, 'next').disabled).toBe(false);
    await page.keyboard.press('ArrowLeft'); // does nothing on box 1
    await settled(page);
    expect((await snap(page)).box).toBe(1);
    await press(page, 'next');
    await page.waitForFunction(() => window.__zhfTest.stable()?.box === 2, null, WAIT);
    await settled(page);
    s = await snap(page);
    expect(s.horses.map((h) => h.box)).toEqual([1]); // box 2 is free
    for (let box = 3; box <= 8; box++) {
      await page.keyboard.press('ArrowRight');
      await page.waitForFunction((b) => window.__zhfTest.stable()?.box === b, box, WAIT);
      await settled(page);
    }
    s = await snap(page);
    expect(s.box).toBe(8);
    expect(button(s, 'next').disabled).toBe(true);
    expect(button(s, 'prev').disabled).toBe(false);
    await page.keyboard.press('ArrowRight');
    await settled(page);
    expect((await snap(page)).box).toBe(8);
    await page.keyboard.press('ArrowLeft');
    await page.waitForFunction(() => window.__zhfTest.stable()?.box === 7, null, WAIT);
  });

  test('all eight signs sit on their name boards, also after a rename and a language change', async ({
    page,
  }) => {
    test.setTimeout(420_000);
    await openStable(page, { save: fullSave() });
    // the centre of the DOM sign of the box in front of the child lies inside its name board
    const onBoard = async (box) => {
      const s = await snap(page);
      expect(s.box).toBe(box);
      const sign = page.locator(`[data-box-sign="${box}"]`);
      await expect(sign).toBeVisible();
      const rect = await sign.boundingBox();
      expect(rect.width).toBeGreaterThan(0);
      expect(pointInQuad(s.anchors.board, centreOf(rect)), `sign of box ${box} on its board`).toBe(
        true,
      );
      return sign.innerText();
    };
    const texts = [];
    for (let box = 1; box <= 8; box++) {
      if (box > 1) await walkTo(page, box);
      texts.push(await onBoard(box));
    }
    expect(texts[0]).toBe('Blitz');
    expect(texts[3]).toBe('Cloud'); // the default name follows the language
    expect(texts[7]).toBe('Luna');
    // a rename: the sign shows the new name, still on its board
    await openClose(page, 8);
    await press(page, 'looks');
    await viewIs(page, 'editor');
    await page.locator('[data-field="horseName"]').fill('Donner');
    await expect
      .poll(async () => (await storeSection(page, 'stable')).horses[8].name)
      .toBe('Donner');
    await press(page, 'editorBack');
    await viewIs(page, 'close');
    await press(page, 'back');
    await viewIs(page, 'aisle');
    await settled(page);
    expect(await onBoard(8)).toBe('Donner');
    // a language change while the stable is open: default names follow, all signs stay on board
    await page.evaluate(() => window.__zhfTest.setLanguage('de'));
    await expect(page.locator('[data-stable-button="back"]')).toContainText('Zurück');
    expect(await onBoard(8)).toBe('Donner');
    for (let box = 7; box >= 1; box--) {
      await walkTo(page, box);
      const text = await onBoard(box);
      if (box === 4) expect(text).toBe('Wolke');
      if (box === 1) expect(text).toBe('Blitz');
    }
  });

  test('a free box shows its condition as a text at the door and leaves its board empty', async ({
    page,
  }) => {
    test.setTimeout(300_000);
    await openStable(page, { save: stableSave({ selectedBox: 1 }) });
    const FREE = [2, 5, 6, 7, 8];
    for (let box = 1; box <= 8; box++) {
      if (box > 1) await walkTo(page, box);
      const s = await snap(page);
      const sign = page.locator(`[data-box-sign="${box}"]`);
      await expect(sign).toBeVisible();
      const inBoard = pointInQuad(s.anchors.board, centreOf(await sign.boundingBox()));
      if (FREE.includes(box)) {
        expect(inBoard, `free box ${box}: the board stays empty`).toBe(false);
        expect((await sign.innerText()).length, `condition of box ${box}`).toBeGreaterThan(0);
        if (box === 2) expect(await sign.innerText()).toMatch(/\d/);
      } else {
        expect(inBoard, `box ${box}: the name stands on the board`).toBe(true);
      }
    }
    // a condition is a text: no bar, nothing red
    await expect(page.locator('.box-sign [role="progressbar"], .box-sign progress')).toHaveCount(0);
  });

  for (const [width, height] of [
    [568, 320],
    [1280, 800],
  ]) {
    for (const lang of ['en', 'de']) {
      test(
        `the condition texts of free boxes are not clipped (${width} x ${height}, ${lang})`,
        { tag: width < 600 ? '@variant' : [] },
        async ({ page }) => {
          test.setTimeout(300_000);
          await page.setViewportSize({ width, height });
          await openStable(page, { save: stableSave({ selectedBox: 1 }) });
          if (lang === 'de') await page.evaluate(() => window.__zhfTest.setLanguage('de'));
          const seen = new Set();
          for (let box = 1; box <= 8; box++) {
            if (box > 1) await walkTo(page, box);
            const clipped = await page.evaluate(() =>
              [...document.querySelectorAll('.box-sign.is-free:not([hidden])')].map((sign) => {
                const text = sign.querySelector('.box-sign-text');
                return {
                  box: sign.dataset.boxSign,
                  text: text.textContent,
                  wide: text.scrollWidth - text.clientWidth,
                  high: text.scrollHeight - text.clientHeight,
                };
              }),
            );
            for (const c of clipped) {
              seen.add(c.box);
              // 1 px of slack: scrollHeight rounds a fractional line height up
              expect(c.wide, `box ${c.box} "${c.text}" is cut sideways`).toBeLessThanOrEqual(1);
              expect(c.high, `box ${c.box} "${c.text}" is cut vertically`).toBeLessThanOrEqual(1);
            }
          }
          expect(seen.size, 'free signs were checked').toBeGreaterThanOrEqual(3);
        },
      );
    }
  }

  test('one tap opens an occupied box or glides to a free one, whichever box the camera is at', async ({
    page,
  }) => {
    test.setTimeout(300_000);
    await openStable(page, { save: stableSave({ selectedBox: 1 }) });
    // how far one box lies on the screen: the board of box 2 and the sign of box 3 beside it
    await walkTo(page, 2);
    const board2 = quadCentre((await snap(page)).anchors.board);
    const sign3 = centreOf(await page.locator('[data-box-sign="3"]').boundingBox());
    const boxWidth = sign3.x - board2.x;
    expect(boxWidth).toBeGreaterThan(100);
    // the camera stands in front of box 2: one tap on the sign of the occupied box 3 opens it
    await page.mouse.click(sign3.x, sign3.y);
    await viewIs(page, 'close');
    await settled(page);
    expect((await snap(page)).box).toBe(3);
    await press(page, 'back');
    await viewIs(page, 'aisle');
    await settled(page);
    // a tap on the sign of the box in front of the child opens it as well
    const own = centreOf(await page.locator('[data-box-sign="3"]').boundingBox());
    await page.mouse.click(own.x, own.y);
    await viewIs(page, 'close');
    await settled(page);
    expect((await snap(page)).box).toBe(3);
    await press(page, 'back');
    await viewIs(page, 'aisle');
    await settled(page);
    // box 1 in front of the child: a tap on the board of the free box 2 beside it only glides there
    await walkTo(page, 1);
    const board1 = quadCentre((await snap(page)).anchors.board);
    await page.mouse.click(board1.x + boxWidth, board1.y);
    await boxIs(page, 2);
    await settled(page);
    expect((await snap(page)).view).toBe('aisle');
    // Enter opens an occupied box; on a free one nothing happens
    await pressEnter(page);
    await settled(page);
    expect((await snap(page)).view).toBe('aisle');
    await walkTo(page, 1);
    await pressEnter(page);
    await viewIs(page, 'close');
    await settled(page);
    expect((await snap(page)).box).toBe(1);
  });

  test('Enter opens the close view after a mouse click on a HUD button (no second press of it)', async ({
    page,
  }) => {
    test.setTimeout(150_000);
    await openStable(page, { save: stableSave({ selectedBox: 1 }) });
    await viewIs(page, 'aisle');
    await press(page, 'next');
    await boxIs(page, 2);
    await settled(page);
    await press(page, 'prev');
    await boxIs(page, 1);
    await settled(page);
    // no blur here: the mouse click must not leave the focus on "Previous box"
    await page.keyboard.press('Enter');
    await viewIs(page, 'close');
    expect((await snap(page)).box).toBe(1);
  });
});

// --- the close view ----------------------------------------------------------------------------

test.describe('the close view', () => {
  test('seven action buttons always, the front is off, one symbol per open need', async ({
    page,
  }) => {
    await openStable(page, { save: stableSave({ selectedBox: 1 }) });
    await openClose(page, 1);
    const s = await snap(page);
    const ids = s.buttons.map((b) => b.id);
    for (const id of ['feed', 'groom', 'pet', 'box', 'afterRide', 'looks', 'ride']) {
      expect(ids, id).toContain(id);
    }
    expect(s.boxes[0].front).toBe(false);
    expect(s.boxes[2].front).toBe(true);
    // one symbol per need the screen shows: hunger and thirst once "Feed" can be used; while it
    // is greyed out (release 2) both are shown as fulfilled (R38, stable-release2.spec.js)
    const feedOn = !s.buttons.find((b) => b.id === 'feed').disabled;
    const shown = feedOn ? ['hunger', 'thirst'] : [];
    expect(s.horses.find((h) => h.box === 1).shown).toEqual(shown);
    expect(await page.locator('.stable-needs [data-need]').count()).toBe(shown.length);
    await expect(page.locator('[data-need="hunger"]')).toHaveCount(feedOn ? 1 : 0);
    await expect(page.locator('[data-need="thirst"]')).toHaveCount(feedOn ? 1 : 0);
    await expect(page.locator('[data-field="stableName"]')).toHaveText('Blitz');
    // the front is back in the aisle
    await press(page, 'back');
    await viewIs(page, 'aisle');
    await settled(page);
    expect((await snap(page)).boxes[0].front).toBe(true);
  });

  test('no symbols without needs; nothing red, no animation, no exclamation mark', async ({
    page,
  }) => {
    await openStable(page, { save: singleSave() });
    await openClose(page, 1);
    expect(await page.locator('.stable-needs [data-need]').count()).toBe(0);
    expect((await snap(page)).buttons.length).toBeGreaterThanOrEqual(10);
    const problems = await page.evaluate(() => {
      const out = [];
      for (const el of document.querySelectorAll('.stable-root *')) {
        const style = getComputedStyle(el);
        if (style.animationName !== 'none' && style.animationDuration !== '0s') {
          out.push(`animation on ${el.className}`);
        }
        for (const prop of ['color', 'backgroundColor', 'borderTopColor']) {
          const m = /rgba?\((\d+),\s*(\d+),\s*(\d+)(?:,\s*([\d.]+))?/.exec(style[prop]);
          if (!m || (m[4] !== undefined && Number(m[4]) === 0)) continue;
          const [r, g, b] = [Number(m[1]), Number(m[2]), Number(m[3])];
          if (r > 170 && g < 90 && b < 90) out.push(`red ${prop} on ${el.className}`);
        }
        if (el.children.length === 0 && el.textContent.includes('!')) {
          out.push(`"!" in ${el.className}`);
        }
      }
      return out;
    });
    expect(problems).toEqual([]);
  });

  test('"Ride" is green with enough contrast, "Back" is light with a border and a label', async ({
    page,
  }) => {
    await openStable(page, { save: singleSave() });
    await openClose(page, 1);
    const style = (id) =>
      page.locator(`[data-stable-button="${id}"]`).evaluate((el) => {
        const s = getComputedStyle(el);
        return {
          color: s.color,
          background: s.backgroundColor,
          border: s.borderTopWidth,
          borderStyle: s.borderTopStyle,
          text: el.textContent.trim(),
        };
      });
    const ride = await style('ride');
    const [r, g, b] = ride.background.match(/\d+/g).map(Number);
    expect(g, 'green dominates').toBeGreaterThan(r);
    expect(g).toBeGreaterThan(b);
    expect(contrastRatio(rgbToHex(ride.color), rgbToHex(ride.background))).toBeGreaterThanOrEqual(
      4.5,
    );
    const back = await style('back');
    expect(back.text).toBe('Back');
    expect(Number.parseFloat(back.border)).toBeGreaterThanOrEqual(2);
    expect(back.borderStyle).toBe('solid');
    const light = back.background.match(/\d+/g).map(Number);
    expect(Math.min(...light.slice(0, 3))).toBeGreaterThan(200);
    // every button with a text, also the greyed-out ones, in the aisle, the close view and the editor
    const checkAll = async (label) => {
      for (const b of (await snap(page)).buttons) {
        // the choice buttons of the editor have the global settings style (checked there)
        if (/^(coat|marking)-/.test(b.id)) continue;
        // a button of a later ticket may carry no stable button attribute: only look at the ones with it
        if ((await page.locator(`[data-stable-button="${b.id}"]`).count()) === 0) continue;
        const look = await style(b.id);
        if (!look.text) continue; // the arrows have a symbol only
        expect(
          contrastRatio(rgbToHex(look.color), rgbToHex(look.background)),
          `${label}: ${b.id}`,
        ).toBeGreaterThanOrEqual(4.5);
      }
    };
    await checkAll('close view');
    await press(page, 'looks');
    await viewIs(page, 'editor');
    await checkAll('editor');
    await press(page, 'editorBack');
    await viewIs(page, 'close');
    await press(page, 'back');
    await viewIs(page, 'aisle');
    await checkAll('aisle');
  });

  test('arrows change the horse and skip free boxes; with a single horse both are greyed out', async ({
    page,
  }) => {
    await openStable(page, { save: stableSave({ selectedBox: 1 }) });
    await openClose(page, 1);
    expect(button(await snap(page), 'prev').disabled).toBe(true);
    await press(page, 'next');
    await page.waitForFunction(() => window.__zhfTest.stable()?.box === 3, null, WAIT);
    await settled(page);
    expect((await snap(page)).view).toBe('close');
    await expect(page.locator('[data-field="stableName"]')).toHaveText('Sturm');
    await page.keyboard.press('ArrowRight');
    await page.waitForFunction(() => window.__zhfTest.stable()?.box === 4, null, WAIT);
    await settled(page);
    expect(button(await snap(page), 'next').disabled).toBe(true);
    await page.keyboard.press('ArrowLeft');
    await page.waitForFunction(() => window.__zhfTest.stable()?.box === 3, null, WAIT);
    await settled(page);
    // a single horse
    await page.goto('./?testhooks');
    await page.evaluate(
      ([key, data]) => localStorage.setItem(key, JSON.stringify(data)),
      [
        SAVE_KEY,
        {
          ...singleSave(),
          version: 1,
          settings: { ...singleSave().settings, controlsHelpSeen: true },
        },
      ],
    );
    await page.reload();
    await page.locator('[data-entry="stable"]').click();
    await settled(page);
    await openClose(page, 1);
    const s = await snap(page);
    expect(button(s, 'prev').disabled).toBe(true);
    expect(button(s, 'next').disabled).toBe(true);
  });

  test('a button that is not available yet is greyed out, dashed, aria-disabled and opens nothing', async ({
    page,
  }) => {
    await openStable(page, { save: singleSave() });
    await openClose(page, 1);
    for (const name of ['feed', 'groom', 'box', 'afterRide']) {
      const id = { feed: 'feed', groom: 'groom', box: 'box', afterRide: 'afterRide' }[name];
      await page.evaluate((n) => window.__zhfTest.stableUnavailable(n), name);
      const el = page.locator(`[data-stable-button="${id}"]`);
      await expect(el).toHaveAttribute('aria-disabled', 'true');
      expect(await el.evaluate((node) => getComputedStyle(node).borderTopStyle)).toBe('dashed');
      await el.click({ force: true }); // aria-disabled: Playwright would wait for it to be enabled
      await settled(page);
      const s = await snap(page);
      expect(s.view, `${id} opens nothing`).toBe('close');
      expect(s.selection, `${id} selection`).toBeNull();
      expect(s.run).toBeNull();
    }
  });
});

// --- petting -----------------------------------------------------------------------------------

test.describe('petting', () => {
  test('a tap on "Pet" shows the hand, plays one snort, shows a bubble and does not queue', async ({
    page,
  }) => {
    test.setTimeout(150_000);
    const watch = watchPage(page);
    await openStable(page, { save: singleSave() });
    await openClose(page, 1);
    expect((await snap(page)).held).toBe('hand');
    const before = (await sfxCounts(page)).snort ?? 0;
    // the bubble never shows before it has its place (not even for one frame at the corner)
    await page.evaluate(() => {
      const el = document.querySelector('.stable-bubble');
      window.__bubbleShownUnplaced = false;
      new MutationObserver(() => {
        if (!el.hidden && !el.style.left) window.__bubbleShownUnplaced = true;
      }).observe(el, { attributes: true, attributeFilter: ['hidden'] });
    });
    await press(page, 'pet');
    await expect(page.locator('.stable-ghost')).toBeVisible();
    const s = await snap(page);
    expect(s.settled).toBe(false); // the stroke is in progress
    // the hand starts at the pet spot of the horse (it strokes at most 6 % of the picture around it)
    const hand = centreOf(await page.locator('.stable-ghost').boundingBox());
    expect(Math.hypot(hand.x - s.anchors.pet.x, hand.y - s.anchors.pet.y)).toBeLessThan(40);
    await expect(page.locator('.stable-bubble')).toBeVisible({ timeout: 60_000 });
    const bubble = await page.locator('.stable-bubble').boundingBox();
    expect(inside(bubble, 640, 400)).toBe(true);
    expect(await page.evaluate(() => window.__bubbleShownUnplaced)).toBe(false);
    await settled(page);
    expect((await sfxCounts(page)).snort ?? 0).toBe(before + 1);
    // every tap pets once and starts at once: two more quick taps give exactly two more snorts
    await press(page, 'pet');
    await press(page, 'pet');
    await settled(page);
    expect((await sfxCounts(page)).snort ?? 0).toBe(before + 3);
    expect((await audioState(page)).failed).toBe(false);
    expect(watch.errors).toEqual([]);
  });

  test('the hand is in hand after changing the horse', async ({ page }) => {
    await openStable(page, { save: stableSave({ selectedBox: 1 }) });
    await openClose(page, 1);
    await press(page, 'next');
    await page.waitForFunction(() => window.__zhfTest.stable()?.box === 3, null, WAIT);
    await settled(page);
    expect((await snap(page)).held).toBe('hand');
  });
});

// --- touch -------------------------------------------------------------------------------------

test.describe('a finger wiping over the stable (touch)', { tag: '@variant' }, () => {
  test.use({ viewport: { width: 568, height: 320 }, hasTouch: true, isMobile: true });

  test('the page does not scroll or zoom, and nothing gets selected', async ({ page }) => {
    test.setTimeout(150_000);
    await openStable(page, { save: stableSave({ selectedBox: 1 }) });
    const finger = await createFinger(page);
    const wipe = async () => {
      await finger.down(60, 250);
      for (let i = 1; i <= 8; i++) await finger.move(60 + i * 30, 250 - i * 12);
      await finger.up();
    };
    const page_ = async () =>
      page.evaluate(() => ({
        x: window.scrollX,
        y: window.scrollY,
        scale: window.visualViewport.scale,
        selected: String(window.getSelection()),
      }));
    await wipe();
    expect(await page_()).toEqual({ x: 0, y: 0, scale: 1, selected: '' });
    await openClose(page, 1);
    await wipe();
    expect(await page_()).toEqual({ x: 0, y: 0, scale: 1, selected: '' });
    expect((await snap(page)).selection).toBeNull();
  });

  test('the stable can be used with a finger alone', async ({ page }) => {
    test.setTimeout(150_000);
    await openStable(page, { save: stableSave({ selectedBox: 1 }) });
    await page.locator('[data-stable-button="next"]').tap();
    await page.waitForFunction(() => window.__zhfTest.stable()?.box === 2, null, WAIT);
    await settled(page);
    await page.locator('[data-stable-button="prev"]').tap();
    await page.waitForFunction(() => window.__zhfTest.stable()?.box === 1, null, WAIT);
    await settled(page);
    const s = await snap(page);
    const mid = s.anchors.board;
    const x = mid.reduce((sum, p) => sum + p.x, 0) / mid.length;
    const y = mid.reduce((sum, p) => sum + p.y, 0) / mid.length;
    await page.touchscreen.tap(x, y + 40);
    await viewIs(page, 'close');
    await settled(page);
    // petting, "Look/Name" and the way back: buttons only, with the finger
    await page.locator('[data-stable-button="pet"]').tap();
    await expect(page.locator('.stable-ghost')).toBeVisible();
    await settled(page);
    await page.locator('[data-stable-button="looks"]').tap();
    await viewIs(page, 'editor');
    await page.locator('[data-name="coat"][data-value="grey"]').tap();
    await expect.poll(async () => (await storeSection(page, 'stable')).horses[1].coat).toBe('grey');
    await page.locator('[data-stable-button="editorBack"]').tap();
    await viewIs(page, 'close');
    await page.locator('[data-stable-button="back"]').tap();
    await viewIs(page, 'aisle');
  });
});

// --- look and name -----------------------------------------------------------------------------

test.describe('"Look/Name"', () => {
  test('name, seven coats and four markings; changes apply at once and only to this horse', async ({
    page,
  }) => {
    test.setTimeout(150_000);
    const watch = watchPage(page);
    await openStable(page, { save: stableSave({ selectedBox: 1 }) });
    await openClose(page, 1);
    await press(page, 'looks');
    await viewIs(page, 'editor');
    await settled(page);
    // in "Look/Name" the hook lists "Back" and the 7 coat and 4 marking buttons, no help place
    const COAT_IDS = ['chestnut', 'bay', 'black', 'grey', 'pinto', 'dun', 'palomino'].map(
      (c) => `coat-${c}`,
    );
    const MARKING_IDS = ['none', 'star', 'blaze', 'snip'].map((m) => `marking-${m}`);
    const listed = await snap(page);
    // later tickets may add buttons (size choice): this ticket's buttons must be contained
    const listedIds = listed.buttons.map((b) => b.id);
    for (const id of ['editorBack', ...COAT_IDS, ...MARKING_IDS]) {
      expect(listedIds, `${id} is listed`).toContain(id);
    }
    for (const b of listed.buttons) {
      expect(b.disabled, `${b.id} is not greyed out`).toBe(false);
      expect(b.rect.width, `${b.id} width`).toBeGreaterThanOrEqual(44);
      expect(b.rect.height, `${b.id} height`).toBeGreaterThanOrEqual(44);
    }
    await expect(page.locator('[data-slot="help"]')).toBeHidden();
    await expect(page.locator('[data-field="horseName"]')).toHaveValue('Blitz');
    expect(
      await page
        .locator('[data-name="coat"]')
        .evaluateAll((nodes) => nodes.map((n) => n.dataset.value)),
    ).toEqual(['chestnut', 'bay', 'black', 'grey', 'pinto', 'dun', 'palomino']);
    await expect(page.locator('[data-name="marking"]')).toHaveCount(4);
    await expect(page.locator('[data-name="coat"][data-value="bay"]')).toHaveAttribute(
      'aria-checked',
      'true',
    );
    await page.locator('[data-name="coat"][data-value="grey"]').click();
    await page.locator('[data-name="marking"][data-value="blaze"]').click();
    const stable = await storeSection(page, 'stable');
    expect(stable.horses[1]).toMatchObject({ coat: 'grey', marking: 'blaze' });
    expect(stable.horses[3]).toMatchObject({ size: 'pony' });
    expect(stable.horses[3].coat).not.toBe('grey');
    // the horse stays visible next to the panel
    const s = await snap(page);
    expect(s.horses.find((h) => h.box === 1)).toBeTruthy();
    expect(watch.errors).toEqual([]);
  });

  test('a change of the coat shows on the horse in the box at once', async ({ page }) => {
    test.setTimeout(150_000);
    await openStable(page, { save: singleSave() });
    await openClose(page, 1);
    await press(page, 'looks');
    await viewIs(page, 'editor');
    await settled(page);
    // a window on the neck of the horse, at its pet spot, as drawn in the next frame
    const { pet } = (await snap(page)).anchors;
    const brightnessWith = async (coat) => {
      await page.locator(`[data-name="coat"][data-value="${coat}"]`).click();
      await brightnessAt(page, pet); // the frame with the new coat is on the canvas after this one
      return brightnessAt(page, pet);
    };
    const dark = await brightnessWith('black');
    const light = await brightnessWith('palomino');
    expect(dark, 'a black horse is dark').toBeLessThan(0.25);
    expect(light - dark, 'a palomino is clearly brighter').toBeGreaterThan(0.2);
    expect(await brightnessWith('black')).toBeLessThan(0.25); // and back again
  });

  test('a language change while the editor is open changes its texts and the buttons', async ({
    page,
  }) => {
    test.setTimeout(150_000);
    await openStable(page, { save: singleSave() });
    await openClose(page, 1);
    await press(page, 'looks');
    await viewIs(page, 'editor');
    await expect(page.locator('.editor-title')).toContainText('Look');
    await page.evaluate(() => window.__zhfTest.setLanguage('de'));
    await expect(page.locator('.editor-title')).toContainText('Aussehen');
    await page.keyboard.press('Escape');
    await viewIs(page, 'close');
    await expect(page.locator('[data-stable-button="pet"]')).toContainText('Streicheln');
    await expect(page.locator('[data-stable-button="back"]')).toContainText('Zurück');
  });

  test('name rules: 1 to 16 characters, trimmed; an invalid name keeps the last valid one', async ({
    page,
  }) => {
    await openStable(page, { save: singleSave() });
    await openClose(page, 1);
    await press(page, 'looks');
    await viewIs(page, 'editor');
    const input = page.locator('[data-field="horseName"]');
    const name = async () => (await storeSection(page, 'stable')).horses[1].name;
    await input.fill('  Donner ');
    await expect.poll(name).toBe('Donner');
    await input.fill('   ');
    await input.fill('X'.repeat(17));
    expect(await name()).toBe('Donner');
    await input.fill('Y'.repeat(16));
    await expect.poll(name).toBe('Y'.repeat(16));
    // arrows and Enter belong to the field while typing
    await input.fill('Wind');
    await input.press('ArrowLeft');
    await input.press('Enter');
    await settled(page);
    expect((await snap(page)).view).toBe('editor');
    // Escape leaves the editor even from the field
    await input.press('Escape');
    await viewIs(page, 'close');
  });

  test('back paths: editor, close view, aisle, menu - by the button and by Escape', async ({
    page,
  }) => {
    test.setTimeout(150_000);
    await openStable(page, { save: singleSave() });
    await openClose(page, 1);
    await press(page, 'looks');
    await viewIs(page, 'editor');
    await press(page, 'editorBack');
    await viewIs(page, 'close');
    await press(page, 'back');
    await viewIs(page, 'aisle');
    await leaveByBack(page);
    expect(await screenName(page)).toBe('menu');
    // with Escape all the way
    await page.locator('[data-entry="stable"]').click();
    await settled(page);
    await openClose(page, 1);
    await press(page, 'looks');
    await viewIs(page, 'editor');
    await page.keyboard.press('Escape');
    await viewIs(page, 'close');
    await page.keyboard.press('Escape');
    await viewIs(page, 'aisle');
    await page.keyboard.press('Escape');
    await page.locator('[data-screen="menu"]').waitFor();
  });
});

test.describe('"Look/Name" on a phone', { tag: '@variant' }, () => {
  test.use({ viewport: { width: 568, height: 320 } });

  test('only the list scrolls: title, name field, "Back" and the horse stay in view, every button is reachable', async ({
    page,
  }) => {
    test.setTimeout(150_000);
    await openStable(page, { save: singleSave() });
    await openClose(page, 1);
    await press(page, 'looks');
    await viewIs(page, 'editor');
    await settled(page);
    const s = await snap(page);
    const back = button(s, 'editorBack');
    expect(inside(back.rect, 568, 320)).toBe(true);
    const field = await page.locator('[data-field="horseName"]').boundingBox();
    expect(inside(field, 568, 320)).toBe(true);
    expect(field.height).toBeGreaterThanOrEqual(44);
    expect(back.rect.height).toBeGreaterThanOrEqual(44);
    expect(await page.evaluate(() => [window.scrollX, window.scrollY])).toEqual([0, 0]);
    const list = page.locator('.editor-list');
    const listBox = await list.boundingBox();
    expect(rectsOverlap(listBox, back.rect)).toBe(false);
    for (const name of ['coat', 'marking']) {
      const buttons = page.locator(`[data-name="${name}"]`);
      for (let i = 0; i < (await buttons.count()); i++) {
        await buttons.nth(i).scrollIntoViewIfNeeded();
        const box = await buttons.nth(i).boundingBox();
        expect(box.y, `${name} ${i}`).toBeGreaterThanOrEqual(listBox.y - 1);
        expect(box.y + box.height, `${name} ${i}`).toBeLessThanOrEqual(
          listBox.y + listBox.height + 1,
        );
      }
    }
    // the horse is visible: its mouth lies outside the panel
    const panel = await page.locator('.stable-slot-editor').boundingBox();
    expect(pointIn(panel, { x: s.anchors.mouth.x, y: s.anchors.mouth.y })).toBe(false);
  });
});

// --- ride choice -------------------------------------------------------------------------------

test.describe('"Ride"', () => {
  test('opens the ride choice with only "Back"; Back and Escape return to the close view of the same horse', async ({
    page,
  }) => {
    test.setTimeout(150_000);
    await openStable(page, { save: stableSave({ selectedBox: 3 }) });
    await openClose(page, 3);
    await press(page, 'ride');
    await viewIs(page, 'rideChoice');
    await settled(page);
    expect(ownIds(await snap(page))).toEqual(['back']);
    await press(page, 'back');
    await viewIs(page, 'close');
    expect((await snap(page)).box).toBe(3);
    await press(page, 'ride');
    await viewIs(page, 'rideChoice');
    await page.keyboard.press('Escape');
    await viewIs(page, 'close');
    expect((await snap(page)).box).toBe(3);
  });
});

// --- the layout --------------------------------------------------------------------------------

test.describe('layout on a phone (568 x 320)', { tag: '@variant' }, () => {
  test.use({ viewport: { width: 568, height: 320 } });

  test('buttons are big enough, inside the window, apart, and cover neither horse nor places', async ({
    page,
  }) => {
    test.setTimeout(180_000);
    await openStable(page, { save: stableSave({ selectedBox: 1 }) });
    const check = async (label) => {
      const s = await snap(page);
      for (const b of s.buttons) {
        expect(inside(b.rect, 568, 320), `${label}: ${b.id} inside`).toBe(true);
        expect(b.rect.width, `${label}: ${b.id} width`).toBeGreaterThanOrEqual(44);
        expect(b.rect.height, `${label}: ${b.id} height`).toBeGreaterThanOrEqual(44);
      }
      for (let i = 0; i < s.buttons.length; i++) {
        for (let j = i + 1; j < s.buttons.length; j++) {
          expect(
            rectsOverlap(s.buttons[i].rect, s.buttons[j].rect),
            `${label}: ${s.buttons[i].id} / ${s.buttons[j].id}`,
          ).toBe(false);
        }
      }
      return s;
    };
    await check('aisle');
    await openClose(page, 1);
    const s = await check('close');
    // the actions are 64 x 64, "Ride" is the biggest
    const ride = button(s, 'ride').rect;
    for (const id of ['feed', 'groom', 'pet', 'box', 'afterRide', 'looks']) {
      const r = button(s, id).rect;
      expect(r.width, id).toBeGreaterThanOrEqual(64);
      expect(r.height, id).toBeGreaterThanOrEqual(64);
      expect(ride.width * ride.height, 'ride is the biggest').toBeGreaterThan(r.width * r.height);
    }
    // mouth, manger, trough, the floor in front and the pet spot lie outside every button
    for (const key of ['mouth', 'manger', 'trough', 'bedding', 'pet']) {
      const p = s.anchors[key];
      expect(p, key).toBeTruthy();
      expect(p.visible, key).toBe(true);
      for (const b of s.buttons) expect(pointIn(b.rect, p), `${key} under ${b.id}`).toBe(false);
    }
    // the place of the "?" is free: at least 44 x 44 around the help place
    const help = await page.locator('[data-slot="help"]').boundingBox();
    expect(help.width).toBeGreaterThanOrEqual(44);
    expect(help.height).toBeGreaterThanOrEqual(44);
    // the "?" button of STA-023 sits inside this place itself
    for (const b of await page.evaluate(() =>
      window.__zhfTest
        .stable()
        .buttons.filter(
          (x) => !document.querySelector(`[data-slot="help"] [data-stable-button="${x.id}"]`),
        ),
    ))
      expect(rectsOverlap(help, b.rect), `help / ${b.id}`).toBe(false);
  });

  test('the frame-rate display sits apart from all buttons', async ({ page }) => {
    await openStable(page, { save: singleSave({ showFps: true }) });
    await openClose(page, 1);
    const fps = page.locator('[data-hud="fps"]');
    await expect(fps).toBeVisible({ timeout: 60_000 });
    // it shows the frame rate and the graphics level
    await expect(fps).toContainText(/fps · \S+/);
    const rect = await fps.boundingBox();
    const s = await snap(page);
    for (const b of s.buttons) expect(rectsOverlap(rect, b.rect), `fps / ${b.id}`).toBe(false);
  });

  test('the pony in box 3 is free to see as well: mouth, manger, trough, floor and pet spot', async ({
    page,
  }) => {
    test.setTimeout(150_000);
    await openStable(page, { save: stableSave({ selectedBox: 3 }) });
    await openClose(page, 3);
    const s = await snap(page);
    expect(s.horses.find((h) => h.box === 3).size).toBe('pony');
    for (const key of ['mouth', 'manger', 'trough', 'bedding', 'pet']) {
      const p = s.anchors[key];
      expect(p, key).toBeTruthy();
      expect(p.visible, key).toBe(true);
      expect(p.x >= 0 && p.x <= 568 && p.y >= 0 && p.y <= 320, `${key} on the screen`).toBe(true);
      for (const b of s.buttons) expect(pointIn(b.rect, p), `${key} under ${b.id}`).toBe(false);
    }
  });
});

// every button shows a symbol and a label that is not cut off (the arrows: accessible name)
for (const [width, height] of [
  [568, 320],
  [1024, 768],
]) {
  test.describe(
    `button labels at ${width} x ${height}`,
    { tag: width < 600 ? '@variant' : [] },
    () => {
      test.use({ viewport: { width, height } });

      for (const lang of ['de', 'en']) {
        test(`${lang}: aisle, close view and editor`, async ({ page }) => {
          test.setTimeout(180_000);
          await openStable(page, { save: stableSave({ selectedBox: 1, settings: { lang } }) });
          expect(await buttonProblems(page), 'aisle').toEqual([]);
          await openClose(page, 1);
          expect((await snap(page)).buttons.length).toBeGreaterThanOrEqual(10);
          expect(await buttonProblems(page), 'close view').toEqual([]);
          await press(page, 'looks');
          await viewIs(page, 'editor');
          await settled(page);
          expect(await buttonProblems(page), 'editor').toEqual([]);
        });
      }
    },
  );
}

// --- sound -------------------------------------------------------------------------------------

test.describe('sound', () => {
  test('stable ambience instead of music in every view; the menu tune is back after leaving', async ({
    page,
  }) => {
    test.setTimeout(180_000);
    await openStable(page, { save: singleSave() });
    await page.locator('body').click({ position: { x: 5, y: 395 } });
    await expect.poll(async () => (await audioState(page)).ambience).toBe('stable');
    await expect.poll(async () => (await audioState(page)).ambiencePlaying).toBe(true);
    expect((await audioState(page)).musicPlaying).toBe(false);
    await openClose(page, 1);
    expect((await audioState(page)).musicPlaying).toBe(false);
    await press(page, 'looks');
    await viewIs(page, 'editor');
    expect((await audioState(page)).musicPlaying).toBe(false);
    await page.keyboard.press('Escape');
    await viewIs(page, 'close');
    await press(page, 'ride');
    await viewIs(page, 'rideChoice');
    expect((await audioState(page)).musicPlaying).toBe(false);
    expect((await audioState(page)).ambience).toBe('stable');
    await page.keyboard.press('Escape');
    await viewIs(page, 'close');
    await press(page, 'back');
    await viewIs(page, 'aisle');
    await leaveByBack(page);
    await expect.poll(async () => (await audioState(page)).ambience).toBeNull();
    await expect.poll(async () => (await audioState(page)).ambiencePlaying).toBe(false);
    await expect.poll(async () => (await audioState(page)).musicPlaying).toBe(true);
  });

  test('the ambience follows the mute of the effects: muted, the stable is wanted but silent', async ({
    page,
  }) => {
    test.setTimeout(150_000);
    await openStable(page, { save: singleSave({ sfxMuted: true }) });
    await page.locator('body').click({ position: { x: 5, y: 395 } });
    await expect.poll(async () => (await audioState(page)).unlocked).toBe(true);
    await expect.poll(async () => (await audioState(page)).ambience).toBe('stable');
    expect((await audioState(page)).ambiencePlaying).toBe(false);
  });

  test('the music controls do not change the ambience: music muted and silent, it plays', async ({
    page,
  }) => {
    test.setTimeout(150_000);
    await openStable(page, { save: singleSave({ musicMuted: true, musicVolume: 0 }) });
    await page.locator('body').click({ position: { x: 5, y: 395 } });
    await expect.poll(async () => (await audioState(page)).ambiencePlaying).toBe(true);
    expect((await audioState(page)).ambience).toBe('stable');
  });
});

// --- scene switches ----------------------------------------------------------------------------

test.describe('leaving and coming back', () => {
  test('the veil stays up until the arena is there; the menu and the ride show the arena', async ({
    page,
  }) => {
    test.setTimeout(240_000);
    const watch = watchPage(page);
    await openStable(page, { save: singleSave() });
    const left = await page.evaluate(() => {
      document.querySelector('[data-stable-button="back"]').click();
      const veil = document.querySelector('[data-overlay="veil"]');
      return Boolean(veil) && !veil.hidden;
    });
    expect(left).toBe(true);
    await page.locator('[data-screen="menu"]').waitFor();
    expect((await page.evaluate(() => window.__zhfTest.scene())).kind).toBe('arena');
    // the stable is nowhere to be seen in the menu: the scene canvas is hidden, as before the visit
    await expect(page.locator('canvas.scene-canvas')).toBeHidden();
    await startFreeRide(page);
    expect((await page.evaluate(() => window.__zhfTest.scene())).kind).toBe('arena');
    await expect(page.locator('canvas.scene-canvas')).toBeVisible();
    // and a course ride shows the arena as well
    await page.keyboard.press('Escape');
    await page.locator('[data-action="quit"]').click();
    await page.locator('[data-screen="menu"]').waitFor();
    await page.locator('[data-entry="courses"]').click();
    await page.locator('[data-course="1"]').click();
    await page.locator('[data-action="go"]').click();
    await waitForRide(page, 'course');
    expect((await page.evaluate(() => window.__zhfTest.scene())).kind).toBe('arena');
    expect(watch.errors).toEqual([]);
  });

  test('"go menu" from the stable shows the arena; three round trips give the memory back', async ({
    page,
  }) => {
    test.setTimeout(300_000);
    await openStable(page, { save: singleSave() });
    const memory = () => page.evaluate(() => window.__zhfTest.gpuMemory());
    const first = await memory();
    await page.evaluate(() => window.__zhfTest.go('menu'));
    await page.locator('[data-screen="menu"]').waitFor();
    await page.waitForFunction(() => window.__zhfTest.scene().kind === 'arena', null, WAIT);
    for (let i = 0; i < 3; i++) {
      await page.locator('[data-entry="stable"]').click();
      await settled(page);
      await page.locator('[data-stable-button="back"]').click();
      await page.locator('[data-screen="menu"]').waitFor();
      await page.waitForFunction(() => window.__zhfTest.scene().kind === 'arena', null, WAIT);
    }
    const info = await page.evaluate(() => window.__zhfTest.scene());
    for (const entry of info.switches) {
      expect(entry.between.geometries, 'nothing is left between two scenes').toBe(0);
    }
    const last = await memory();
    expect(last.geometries).toBeLessThanOrEqual(first.geometries);
    expect(last.textures).toBeLessThanOrEqual(first.textures);
  });

  test('the graphics level of the stable is the level of riding, also with a slow frame feed', async ({
    page,
  }) => {
    test.setTimeout(240_000);
    await openGame(page, {
      save: { ...singleSave(), settings: { lang: 'en', stableHelpSeen: true, graphicsAuto: true } },
      query: '',
    });
    await page.locator('[data-screen="menu"]').waitFor();
    await startFreeRide(page);
    const level = await page.evaluate(() => window.__zhfTest.ride().graphicsLevel ?? null);
    await page.keyboard.press('Escape');
    await page.locator('[data-action="quit"]').click();
    await page.locator('[data-screen="menu"]').waitFor();
    await page.evaluate(() => window.__zhfTest.setFrameFeed({ dt: 0.2, repeat: 1 }));
    await page.locator('[data-entry="stable"]').click();
    await settled(page);
    expect((await snap(page)).level, 'the stable opens at the level of riding').toBe(level);
    const frames = (await page.evaluate(() => window.__zhfTest.scene())).frames;
    await page.waitForFunction((f) => window.__zhfTest.scene().frames >= f + 20, frames, WAIT);
    await page.evaluate(() => window.__zhfTest.setFrameFeed(null));
    expect((await snap(page)).level, 'and leaves at the same level').toBe(level);
    await leaveByBack(page);
    expect(await storeSection(page, 'settings')).toMatchObject({ graphicsAuto: true });
    await startFreeRide(page);
    expect(await page.evaluate(() => window.__zhfTest.ride().graphicsLevel ?? null)).toBe(level);
  });
});

// --- crash protection --------------------------------------------------------------------------

test.describe('lost 3D picture', () => {
  test('a lost context shows the note, the picture comes back with the same view and box', async ({
    page,
  }) => {
    test.setTimeout(180_000);
    await openStable(page, { save: stableSave({ selectedBox: 3 }) });
    await openClose(page, 3);
    const before = await snap(page);
    expect(await page.evaluate(() => window.__zhfTest.loseContext())).toBe(true);
    await expect(page.locator('[data-overlay="stable-lost"]')).toBeVisible({ timeout: 30_000 });
    await expect(page.locator('[data-note="graphics-lost"]')).toBeVisible();
    expect((await snap(page)).lost).toBe(true);
    await page.evaluate(() => window.__zhfTest.restoreContext());
    await expect(page.locator('[data-overlay="stable-lost"]')).toBeHidden({ timeout: 60_000 });
    await settled(page);
    const after = await snap(page);
    expect(after.view).toBe(before.view);
    expect(after.box).toBe(before.box);
    expect(after.lost).toBe(false);
  });

  test('without a return the reload button shows after 8 seconds and the veil does not hang', async ({
    page,
  }) => {
    test.setTimeout(180_000);
    await openStable(page, { save: singleSave() });
    expect(await page.evaluate(() => window.__zhfTest.loseContext())).toBe(true);
    await expect(page.locator('[data-action="reload"]')).toBeVisible({ timeout: 30_000 });
    await expect(page.locator('[data-overlay="veil"]')).toBeHidden();
  });

  test('a loss during loading shows the note instead of the veil; after the return the aisle shows', async ({
    page,
    browserName,
  }) => {
    test.setTimeout(240_000);
    await engineInMenu(page, test, browserName);
    await page.evaluate(() => window.__zhfTest.useScene('stable', { loseContextAt: 'evicted' }));
    await page.locator('[data-entry="stable"]').click();
    await expect(page.locator('[data-overlay="stable-lost"]')).toBeVisible({ timeout: 60_000 });
    await expect(page.locator('[data-overlay="veil"]')).toBeHidden();
    await page.evaluate(() => window.__zhfTest.restoreContext());
    await settled(page);
    expect((await snap(page)).view).toBe('aisle');
  });

  test('a stable that does not come back while loading shows the reload note, and a late return does not bring the veil back', async ({
    page,
    browserName,
  }) => {
    test.setTimeout(240_000);
    await engineInMenu(page, test, browserName);
    await page.evaluate(() => window.__zhfTest.useScene('stable', { loseContextAt: 'evicted' }));
    const given = gaveUp(page, 'The stable could not be loaded');
    await page.locator('[data-entry="stable"]').click();
    await expect(page.locator('[data-action="reload"]')).toBeVisible({ timeout: 60_000 });
    await expect(page.locator('[data-overlay="veil"]')).toBeHidden();
    // the screen gives up as well; the picture comes back too late: nothing is loading any more,
    // so the note stays
    await given;
    await page.evaluate(() => window.__zhfTest.restoreContext());
    await page.waitForTimeout(2000);
    await expect(page.locator('[data-action="reload"]')).toBeVisible();
    await expect(page.locator('[data-overlay="veil"]')).toBeHidden();
    expect(await screenName(page)).toBe('stable');
  });

  test('a loss while the riding ground loads on leaving shows the note instead of the veil; after the return the menu shows the arena', async ({
    page,
  }) => {
    test.setTimeout(240_000);
    await openStable(page, { save: singleSave() });
    await page.evaluate(() => {
      window.__zhfTest.useScene('arena', { loseContextAt: 'evicted' });
      document.querySelector('[data-stable-button="back"]').click();
    });
    await expect(page.locator('[data-overlay="stable-lost"]')).toBeVisible({ timeout: 60_000 });
    await expect(page.locator('[data-overlay="veil"]')).toBeHidden();
    await page.evaluate(() => window.__zhfTest.restoreContext());
    await page.locator('[data-screen="menu"]').waitFor({ timeout: 60_000 });
    await page.waitForFunction(() => window.__zhfTest.scene().kind === 'arena', null, WAIT);
    await expect(page.locator('[data-action="reload"]')).toHaveCount(0);
    expect(await screenName(page)).toBe('menu');
  });

  test('without a return while leaving the reload button shows, the veil does not hang, and a late return keeps it', async ({
    page,
  }) => {
    test.setTimeout(240_000);
    await openStable(page, { save: singleSave() });
    const given = gaveUp(page, 'The riding ground could not be loaded');
    await page.evaluate(() => {
      window.__zhfTest.useScene('arena', { loseContextAt: 'evicted' });
      document.querySelector('[data-stable-button="back"]').click();
    });
    await expect(page.locator('[data-action="reload"]')).toBeVisible({ timeout: 60_000 });
    await expect(page.locator('[data-overlay="veil"]')).toBeHidden();
    await given;
    await page.evaluate(() => window.__zhfTest.restoreContext());
    await page.waitForTimeout(2000);
    await expect(page.locator('[data-action="reload"]')).toBeVisible();
    await expect(page.locator('[data-overlay="veil"]')).toBeHidden();
  });

  test('automatic graphics: a loss in the foreground saves "Low", "Automatic" stays on', async ({
    page,
  }) => {
    test.setTimeout(240_000);
    await openStable(page, {
      save: singleSave({ graphicsAuto: true, graphicsLevel: 'medium' }),
      query: '&gpubudget=50',
    });
    expect((await snap(page)).level).toBe('medium');
    expect(await page.evaluate(() => window.__zhfTest.loseContext())).toBe(true);
    await expect
      .poll(async () => storeSection(page, 'settings'))
      .toMatchObject({ graphicsAuto: true, graphicsLevel: 'low' });
    await page.evaluate(() => window.__zhfTest.restoreContext());
    await expect(page.locator('[data-overlay="stable-lost"]')).toBeHidden({ timeout: 60_000 });
    await settled(page);
    expect((await snap(page)).level).toBe('low');
  });

  test('automatic graphics: a loss in the background changes nothing', async ({ page }) => {
    test.setTimeout(240_000);
    await openStable(page, {
      save: singleSave({ graphicsAuto: true }),
    });
    await setTabHidden(page, true);
    expect(await page.evaluate(() => window.__zhfTest.loseContext())).toBe(true);
    await page.evaluate(() => window.__zhfTest.restoreContext());
    await setTabHidden(page, false);
    await settled(page);
    expect((await storeSection(page, 'settings')).graphicsAuto).toBe(true);
    expect((await storeSection(page, 'crashGuard')).hintPending).toBe(false);
  });

  test('a manual level above "Low" stays after a loss and the note adds the hint', async ({
    page,
  }) => {
    test.setTimeout(240_000);
    await openStable(page, { save: singleSave({ graphicsAuto: false, graphicsLevel: 'medium' }) });
    expect(await page.evaluate(() => window.__zhfTest.loseContext())).toBe(true);
    await expect(page.locator('[data-note="graphics-hint"]')).toBeVisible({ timeout: 30_000 });
    expect(await storeSection(page, 'settings')).toMatchObject({
      graphicsAuto: false,
      graphicsLevel: 'medium',
    });
    await page.evaluate(() => window.__zhfTest.restoreContext());
    await expect(page.locator('[data-overlay="stable-lost"]')).toBeHidden({ timeout: 60_000 });
  });

  test('closing the page hard with the stable open counts as a crash at the next start', async ({
    page,
    browser,
  }) => {
    test.setTimeout(240_000);
    await openStable(page, { save: singleSave({ graphicsAuto: false, graphicsLevel: 'medium' }) });
    await expect
      .poll(async () => (await storeSection(page, 'crashGuard')).rendering, WAIT)
      .toBe(true);
    const savedRaw = await page.evaluate((key) => localStorage.getItem(key), SAVE_KEY);
    // the whole browser was killed some time ago: the mark of the other tab has an old heartbeat
    const aged = JSON.parse(savedRaw);
    aged.crashGuard.since -= 600_000;
    aged.crashGuard.lastSeen -= 600_000;
    const saved = JSON.stringify(aged);
    await page.close({ runBeforeUnload: false });
    const next = await (
      await browser.newContext({ viewport: { width: 640, height: 400 } })
    ).newPage();
    await next.addInitScript(
      ({ key, data }) => {
        if (!localStorage.getItem(key)) localStorage.setItem(key, data);
      },
      { key: SAVE_KEY, data: saved },
    );
    await next.goto('./?testhooks');
    await next.locator('[data-screen="menu"]').waitFor();
    const guard = await storeSection(next, 'crashGuard');
    expect(guard.rendering).toBe(false);
    expect(guard.lastCrash).toBeTruthy();
    await next.context().close();
  });
});

// --- move-in and the test access ---------------------------------------------------------------

test.describe('move-in', () => {
  test('a met condition with a free box moves a horse in with the defaults and opens the editor', async ({
    page,
  }) => {
    test.setTimeout(180_000);
    // course 1 is finished and box 2 is noted; the content of STA-022 will ask for the pending
    // move-ins itself, until then `stableEnter` asks for one
    const save = {
      version: 2,
      stable: {
        horses: { 1: { name: 'Blitz' } },
        selectedBox: 1,
        caredCount: 0,
        metBoxes: [2],
        nameAnswered: true,
      },
      progress: { unlocked: 2, courses: { 1: { faults: 0, timeCs: 3000, stars: 3 } }, jumps: 10 },
      settings: { lang: 'en', stableHelpSeen: true },
    };
    await openStable(page, { save });
    expect(await page.evaluate(() => window.__zhfTest.stableEnter('menu', { pending: [2] }))).toBe(
      true,
    );
    await viewIs(page, 'editor');
    await settled(page);
    const s = await snap(page);
    expect(s.horses.map((h) => h.box)).toEqual([1, 2]);
    const horse = s.horses.find((h) => h.box === 2);
    expect(horse).toMatchObject({ name: 'Sunny', size: 'pony' });
    const stored = (await storeSection(page, 'stable')).horses[2];
    expect(stored).toMatchObject({ size: 'pony', coat: 'palomino', marking: 'blaze' });
  });
});

test.describe('the test access', () => {
  test('settled is false while the camera glides, true when it rests; boxes and horses match the save', async ({
    page,
  }) => {
    test.setTimeout(150_000);
    await openStable(page, { save: stableSave({ selectedBox: 1 }) });
    await page.keyboard.press('ArrowRight');
    const during = await page
      .waitForFunction(
        () => {
          const s = window.__zhfTest.stable();
          return s && s.box === 2 && s.settled === false ? true : null;
        },
        null,
        { polling: 'raf', timeout: 30_000 },
      )
      .catch(() => null);
    expect(during, 'a glide was observed').not.toBeNull();
    await settled(page);
    const s = await snap(page);
    const save = await storeSection(page, 'stable');
    expect(s.horses.map((h) => h.box)).toEqual(Object.keys(save.horses).map(Number));
    expect(s.horses[0]).toMatchObject({ name: 'Blitz', saddled: false, wet: 0, hoof: null });
    expect(s.boxes.map((b) => b.box)).toEqual([1, 2, 3, 4, 5, 6, 7, 8]);
    expect(s.boxes[0].state).toBe('clean');
    for (const key of ['sign', 'door', 'manger', 'trough', 'bedding', 'mouth', 'pet']) {
      expect(s.anchors, key).toHaveProperty(key);
    }
    expect(ownIds(s)).toEqual(['back', 'prev', 'next']);
    for (const b of s.buttons) {
      expect(b.rect.width).toBeGreaterThan(0);
      expect(typeof b.disabled).toBe('boolean');
    }
  });
});

// --- language and limits -----------------------------------------------------------------------

test.describe('language and limits', () => {
  test('German labels in the stable, and the aisle and close view show them', async ({ page }) => {
    test.setTimeout(150_000);
    await openGame(page, { save: singleSave({ lang: 'de' }) });
    await page.locator('[data-screen="menu"]').waitFor();
    await expect(page.locator('[data-entry="stable"]')).toHaveText(/Stall/);
    await page.locator('[data-entry="stable"]').click();
    await settled(page);
    await expect(page.locator('[data-stable-button="back"]')).toContainText('Zurück');
    await openClose(page, 1);
    await expect(page.locator('[data-stable-button="ride"]')).toContainText('Reiten');
    await expect(page.locator('[data-stable-button="pet"]')).toContainText('Streicheln');
    await press(page, 'looks');
    await viewIs(page, 'editor');
    await expect(page.locator('.editor-title')).toHaveText(/Aussehen|Name/);
  });

  test('without WebGL there is a note instead of the app, so no "Stable" entry either', async ({
    page,
  }) => {
    await page.addInitScript(() => {
      const original = HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext = function (type, ...rest) {
        if (/webgl/.test(type)) return null;
        return original.call(this, type, ...rest);
      };
    });
    await page.goto('./');
    await expect(page.locator('[data-notice="no3d"]')).toBeVisible();
    await expect(page.locator('[data-entry="stable"]')).toHaveCount(0);
  });
});
