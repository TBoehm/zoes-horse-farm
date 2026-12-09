// STA-016a in the browser: the stable screen that replaces "My horse" (docs/specs/pferdestall/
// STA-016a-stall-bildschirm.md). The tests read the screen through `__zhfTest.stable()` and wait for
// `settled`, never for fixed times. Chromium only (WebGL, CDP touch). The layout, the plans of the
// buttons, the reactions and the signs are unit-tested next to their files, the flows, keys,
// languages and failures of the screen in src/adapters/ui/screens/stable/stable-screen.test.js.
// Only what a unit test cannot prove stays here: real pixels, layout, input devices, GPU memory,
// several screens end to end and saving across a reload. Each test says why.
import { expect, test } from '@playwright/test';
import { freshGrooming } from '../../src/domain/stable/horse-record.js';
import { contrastRatio } from '../support/color.js';
import {
  NAMED,
  SAVE_KEY,
  audioState,
  createFinger,
  openGame,
  openGameMenu,
  screenName,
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

/** One horse in box 1 with all four needs open (hungry, thirsty, sweaty, dirty) in a dirty box. */
const needySave = () => ({
  version: 2,
  stable: {
    horses: {
      1: {
        name: 'Blitz',
        needs: { hunger: true, thirst: true, sweaty: true, grooming: freshGrooming() },
        boxState: 'dirty',
      },
    },
    selectedBox: 1,
    caredCount: 0,
    metBoxes: [],
    nameAnswered: true,
  },
  settings: { lang: 'en', stableHelpSeen: true },
});

// --- helpers -----------------------------------------------------------------------------------

const snap = (page) => page.evaluate(() => window.__zhfTest.stable());
const button = (snapshot, id) => snapshot.buttons.find((b) => b.id === id);
const settled = (page) =>
  page.waitForFunction(() => window.__zhfTest.stable()?.settled === true, null, WAIT);
const viewIs = (page, view) =>
  page.waitForFunction((v) => window.__zhfTest.stable()?.view === v, view, WAIT);
const press = (page, id) => page.locator(`[data-stable-button="${id}"]`).click();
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
  // Browser only: the veil is checked in every frame with the real engine (it covers from the first
  // moment and hides only once the engine's scene is 'stable' and a frame of it was drawn), the
  // engine owns exactly one canvas, and a real run logs no console errors. The order of the entries
  // is proven by profile.spec.js, the veil logic by stable-screen.test.js.
  test('the stable opens behind a veil and never shows half built, on one canvas', async ({
    page,
    browserName,
  }) => {
    test.setTimeout(150_000);
    const watch = watchPage(page);
    await openGameMenu(page, test, browserName, { save: singleSave() });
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
    expect(await page.locator('canvas.scene-canvas').count()).toBe(1);
    expect(watch.errors).toEqual([]);
  });
});

// --- the aisle ---------------------------------------------------------------------------------

test.describe('the aisle', () => {
  // Browser only: the centre of each real DOM sign lies inside its name board as the real camera
  // projects it, also when the text width changes (rename, language). jsdom has no layout. The texts
  // are proven by box-signs.test.js, i18n/stable.test.js and stable-screen.test.js.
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
    };
    for (let box = 1; box <= 8; box++) {
      if (box > 1) await walkTo(page, box);
      await onBoard(box);
    }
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
    await onBoard(8);
    // a language change while the stable is open: all signs stay on their boards
    await page.evaluate(() => window.__zhfTest.setLanguage('de'));
    await onBoard(8);
    for (let box = 7; box >= 1; box--) {
      await walkTo(page, box);
      await onBoard(box);
    }
  });

  // Browser only: for each free box the centre of the real DOM sign lies outside the board quad of
  // the real camera. The texts are proven by box-signs.test.js.
  test('a free box shows its sign at the door and leaves its board empty', async ({ page }) => {
    test.setTimeout(300_000);
    await openStable(page, { save: stableSave({ selectedBox: 1 }) });
    const FREE = [2, 5, 6, 7, 8];
    for (let box = 1; box <= 8; box++) {
      if (box > 1) await walkTo(page, box);
      if (!FREE.includes(box)) continue;
      const s = await snap(page);
      const sign = page.locator(`[data-box-sign="${box}"]`);
      await expect(sign).toBeVisible();
      const inBoard = pointInQuad(s.anchors.board, centreOf(await sign.boundingBox()));
      expect(inBoard, `free box ${box}: the board stays empty`).toBe(false);
    }
  });

  // Browser only: real text metrics (scrollWidth against clientWidth at a real viewport with real
  // fonts); jsdom has no layout.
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

  // Browser only: a real mouse click at a screen point becomes a ray and the 3D box under the pointer
  // is picked, from another box than the shown one. The Enter key and the flow are proven by
  // stable-screen.test.js, stable-flow.test.js and stable-pointer.test.js.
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
  });

  // Browser only: the real focus as the browser leaves it after a real mouse click on a button, then
  // a real Enter key press. Parts are proven by stable-hud.test.js and stable-screen.test.js.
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
  // Browser only: computed styles of the real cascade (no running animation, nothing red). The
  // texts without "!" are proven by i18n/stable.test.js, the need symbols by stable-hud.test.js.
  test('nothing red, no animation', async ({ page }) => {
    // the horse has every need open, so the need symbols are in the page when the colours are read
    await openStable(page, { save: needySave() });
    await openClose(page, 1);
    await expect(page.locator('.stable-needs [data-need]')).toHaveCount(4);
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
      }
      return out;
    });
    expect(problems).toEqual([]);
  });

  // Browser only: computed colours and borders of the real cascade (contrast 4.5:1, a solid border
  // of at least 2 px). The label of Back is proven by stable-hud.test.js.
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
    expect(Number.parseFloat(back.border)).toBeGreaterThanOrEqual(2);
    expect(back.borderStyle).toBe('solid');
    const light = back.background.match(/\d+/g).map(Number);
    expect(Math.min(...light.slice(0, 3))).toBeGreaterThan(200);
    // every button with a text, also the greyed-out ones, in the aisle, the close view and the editor
    const checkAll = async (label) => {
      for (const b of (await snap(page)).buttons) {
        // the choice buttons of the editor have the global settings style (checked there)
        if (/^(coat|marking|size)-/.test(b.id)) continue;
        // every button of the snapshot has its stable button attribute exactly once
        expect(await page.locator(`[data-stable-button="${b.id}"]`).count(), b.id).toBe(1);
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

  // Browser only: the dashed border from the real cascade. That a greyed-out button is marked and
  // opens nothing is proven by stable-hud.test.js and stable-screen.test.js.
  test('a button that is not available yet has a dashed border', async ({ page }) => {
    await openStable(page, { save: singleSave() });
    await openClose(page, 1);
    for (const id of ['feed', 'groom', 'box', 'afterRide']) {
      await page.evaluate((n) => window.__zhfTest.stableUnavailable(n), id);
      const el = page.locator(`[data-stable-button="${id}"]`);
      await expect(el).toHaveAttribute('aria-disabled', 'true');
      expect(await el.evaluate((node) => getComputedStyle(node).borderTopStyle), id).toBe('dashed');
    }
  });
});

// --- petting -----------------------------------------------------------------------------------

test.describe('petting', () => {
  // Browser only: the real layout and projection (the hand starts at the projected pet spot, the
  // bubble lies inside the window) and the real WebAudio does not fail. The count of snorts, the
  // queue and the placing of the bubble are proven by stable-screen.test.js and care-runner.test.js.
  test('a tap on "Pet" puts the hand at the pet spot and the bubble inside the window', async ({
    page,
  }) => {
    test.setTimeout(150_000);
    const watch = watchPage(page);
    await openStable(page, { save: singleSave() });
    await openClose(page, 1);
    await press(page, 'pet');
    await expect(page.locator('.stable-ghost')).toBeVisible();
    const s = await snap(page);
    // the hand starts at the pet spot of the horse (it strokes at most 6 % of the picture around it)
    const hand = centreOf(await page.locator('.stable-ghost').boundingBox());
    expect(Math.hypot(hand.x - s.anchors.pet.x, hand.y - s.anchors.pet.y)).toBeLessThan(40);
    await expect(page.locator('.stable-bubble')).toBeVisible({ timeout: 60_000 });
    const bubble = await page.locator('.stable-bubble').boundingBox();
    expect(inside(bubble, 640, 400)).toBe(true);
    await settled(page);
    expect((await audioState(page)).failed).toBe(false);
    expect(watch.errors).toEqual([]);
  });
});

// --- touch -------------------------------------------------------------------------------------

test.describe('a finger wiping over the stable (touch)', { tag: '@variant' }, () => {
  test.use({ viewport: { width: 568, height: 320 }, hasTouch: true, isMobile: true });

  // Browser only: real touch scrolling, zoom and text selection as the browser handles a wipe (CDP).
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

  // Browser only: real taps on the touchscreen (HUD buttons, the board in the picture with real
  // picking, Pet, Look/Name, a coat, the way back). The flows are proven by stable-flow.test.js and
  // stable-screen.test.js.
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
  // Browser only: real layout, every button of the editor is at least 44 x 44 px at 640 x 400, and a
  // real run logs no console errors. The choices, the saving and the name are proven by
  // appearance-editor.test.js, stable-service.test.js and stable-screen.test.js.
  test('the buttons of "Look/Name" are big enough', async ({ page }) => {
    test.setTimeout(150_000);
    const watch = watchPage(page);
    await openStable(page, { save: stableSave({ selectedBox: 1 }) });
    await openClose(page, 1);
    await press(page, 'looks');
    await viewIs(page, 'editor');
    await settled(page);
    const listed = await snap(page);
    expect(listed.buttons.length).toBeGreaterThan(0);
    for (const b of listed.buttons) {
      expect(b.rect.width, `${b.id} width`).toBeGreaterThanOrEqual(44);
      expect(b.rect.height, `${b.id} height`).toBeGreaterThanOrEqual(44);
    }
    expect(watch.errors).toEqual([]);
  });

  // Browser only: reads the pixels of the real WebGL canvas.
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
});

test.describe('"Look/Name" on a phone', { tag: '@variant' }, () => {
  test.use({ viewport: { width: 568, height: 320 } });

  // Browser only: the real layout at 568 x 320 (element rects, page scroll, scrolling inside the list,
  // the projected mouth outside the panel). stable-layout.test.js proves only the planned rects.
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

// --- the layout --------------------------------------------------------------------------------

test.describe('layout on a phone (568 x 320)', { tag: '@variant' }, () => {
  test.use({ viewport: { width: 568, height: 320 } });

  // Browser only: the real DOM rects of all buttons at 568 x 320 and the real projected anchors of the
  // animated horse. stable-layout.test.js proves the planned rects.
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

  // Browser only: the real bounding box of the display with its real text. The text is proven by
  // fps-display.test.js, the planned rect by stable-layout.test.js.
  test('the frame-rate display sits apart from all buttons', async ({ page }) => {
    await openStable(page, { save: singleSave({ showFps: true }) });
    await openClose(page, 1);
    const fps = page.locator('[data-hud="fps"]');
    await expect(fps).toBeVisible({ timeout: 60_000 });
    const rect = await fps.boundingBox();
    const s = await snap(page);
    for (const b of s.buttons) expect(rectsOverlap(rect, b.rect), `fps / ${b.id}`).toBe(false);
  });
});

// every button shows a symbol and a label that is not cut off (the arrows: accessible name)
// Browser only: real text metrics (the label against its button at real viewports and fonts);
// jsdom has no layout. Symbol and label keys are proven by stable-hud.test.js.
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
  // Browser only: the real WebAudio after a real user gesture (the stable ambience plays and the
  // music does not; after a real way out the menu music is back). Per view, the mute and the
  // music controls are proven by stable-screen.test.js, audio-wiring.test.js and audio.test.js.
  test('stable ambience instead of music; the menu tune is back after leaving', async ({
    page,
  }) => {
    test.setTimeout(180_000);
    await openStable(page, { save: singleSave() });
    await page.locator('body').click({ position: { x: 5, y: 395 } });
    await expect.poll(async () => (await audioState(page)).ambience).toBe('stable');
    await expect.poll(async () => (await audioState(page)).ambiencePlaying).toBe(true);
    expect((await audioState(page)).musicPlaying).toBe(false);
    await leaveByBack(page);
    await expect.poll(async () => (await audioState(page)).ambience).toBeNull();
    await expect.poll(async () => (await audioState(page)).ambiencePlaying).toBe(false);
    await expect.poll(async () => (await audioState(page)).musicPlaying).toBe(true);
  });
});

// --- scene switches ----------------------------------------------------------------------------

test.describe('leaving and coming back', () => {
  // Browser only: several screens end to end with the real engine (stable, menu, free ride and course
  // ride show the arena canvas, the veil is up during the real switch, no console errors).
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

  // Browser only: real GPU memory (geometries, textures) over real screen round trips.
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
});

// --- crash protection --------------------------------------------------------------------------

test.describe('lost 3D picture', () => {
  // Browser only: saving and reloading in the browser (the page is closed without beforeunload, a new
  // browser context starts with the aged save). The decision is proven by crash-guard.test.js, the
  // marking by stable-screen.test.js.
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
