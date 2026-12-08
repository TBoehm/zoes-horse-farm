// STA-017 in the browser: "Look/Name" of the stable with the size choice and the version after a
// move-in (docs/specs/pferdestall/STA-017-aussehen-name.md). The tests read the screen through
// `__zhfTest.stable()` and wait for `view` and `settled`, never for fixed times. Chromium only
// (WebGL). Pictures of the two sizes go to the scratch folder named in `PICTURES` (when set).
//
// Why browser tests and not unit tests: every test here needs the real WebGL picture (pixels), the real
// CSS layout (computed styles, bounding boxes, sizes in px), the real keyboard focus or a real page
// reload with the local storage. The name rules, the flow, the texts and the language follow-up of the
// editor are proven in appearance-editor.test.js, stable-service.test.js, stable-screen.test.js,
// stable-flow.test.js and i18n/stable.test.js.
import { expect, test } from '@playwright/test';
import { contrastRatio } from '../support/color.js';
import { openGame, storeSection, watchPage } from './helpers.js';

test.use({ viewport: { width: 640, height: 400 } });
test.skip(({ browserName }) => browserName !== 'chromium', 'WebGL');

const WAIT = { polling: 100, timeout: 120_000 };
const PICTURES = process.env.STA017_PICTURES ?? null;

// --- saves -------------------------------------------------------------------------------------

/** Box 1 "Blitz" (hungry and thirsty, selected), box 3 "Sturm" (pony), box 4 default name. */
const stableSave = ({ lang = 'en' } = {}) => ({
  version: 2,
  stable: {
    horses: {
      1: {
        name: 'Blitz',
        size: 'horse',
        coat: 'bay',
        marking: 'star',
        needs: { hunger: true, thirst: true },
      },
      3: { name: 'Sturm', size: 'pony', coat: 'grey', marking: 'snip' },
      4: { name: null },
    },
    selectedBox: 1,
    caredCount: 0,
    metBoxes: [3, 4],
    nameAnswered: true,
  },
  settings: { lang, stableHelpSeen: true },
});

/** The way to check the version after a move-in: course 1 done, box 2 is free and noted. */
const moveInSave = ({ lang = 'de' } = {}) => ({
  version: 2,
  stable: {
    horses: { 1: { name: 'Blitz' } },
    selectedBox: 1,
    caredCount: 0,
    metBoxes: [2],
    nameAnswered: true,
  },
  progress: { unlocked: 2, courses: { 1: { faults: 0, timeCs: 3000, stars: 3 } }, jumps: 10 },
  settings: { lang, stableHelpSeen: true },
});

// --- helpers -----------------------------------------------------------------------------------

const snap = (page) => page.evaluate(() => window.__zhfTest.stable());
const button = (snapshot, id) => snapshot.buttons.find((b) => b.id === id);
const settled = (page) =>
  page.waitForFunction(() => window.__zhfTest.stable()?.settled === true, null, WAIT);
const viewIs = (page, view) =>
  page.waitForFunction((v) => window.__zhfTest.stable()?.view === v, view, WAIT);
const boxIs = (page, box) =>
  page.waitForFunction((b) => window.__zhfTest.stable()?.box === b, box, WAIT);
const press = (page, id) => page.locator(`[data-stable-button="${id}"]`).click();
const choice = (page, name, value) => page.locator(`[data-name="${name}"][data-value="${value}"]`);
const field = (page) => page.locator('[data-field="horseName"]');
const savedHorse = async (page, box) => (await storeSection(page, 'stable')).horses[box];
const parseCssColor = (css) => {
  const [r, g, b] = css.match(/\d+(\.\d+)?/g).map(Number);
  return {
    r,
    g,
    b,
    hex: `#${[r, g, b].map((v) => Math.round(v).toString(16).padStart(2, '0')).join('')}`,
  };
};
const inside = (rect, width, height) =>
  rect.x >= -0.5 &&
  rect.y >= -0.5 &&
  rect.x + rect.width <= width + 0.5 &&
  rect.y + rect.height <= height + 0.5;
const rectsOverlap = (a, b) =>
  a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;
const pointIn = (rect, p) =>
  p.x >= rect.x && p.x <= rect.x + rect.width && p.y >= rect.y && p.y <= rect.y + rect.height;

/** Mean brightness at `point` after choosing `coat` (the frame with the new coat comes second). */
const brightnessWithCoat = async (page, point, coat) => {
  await choice(page, 'coat', coat).click();
  await brightnessAt(page, point);
  return brightnessAt(page, point);
};

async function openStable(page, { save }) {
  await openGame(page, { save, lang: save.settings.lang });
  await page.locator('[data-screen="menu"]').waitFor();
  await page.locator('[data-entry="stable"]').click();
  await settled(page);
}

async function openClose(page, box) {
  const s = await snap(page);
  expect(s.box, 'the box in front of the child').toBe(box);
  const mid = s.anchors.board;
  const x = mid.reduce((sum, p) => sum + p.x, 0) / mid.length;
  const y = mid.reduce((sum, p) => sum + p.y, 0) / mid.length;
  await page.mouse.click(x, y + 40);
  await viewIs(page, 'close');
  await settled(page);
}

async function walkTo(page, box) {
  for (;;) {
    const current = (await snap(page)).box;
    if (current === box) break;
    await page.keyboard.press(current < box ? 'ArrowRight' : 'ArrowLeft');
    await boxIs(page, current < box ? current + 1 : current - 1);
    await settled(page);
  }
}

/** From the aisle in front of `box` into "Look/Name" (version "edit"). */
async function openEditor(page, box) {
  await walkTo(page, box);
  await openClose(page, box);
  await press(page, 'looks');
  await viewIs(page, 'editor');
  await settled(page);
}

/** The test hook starts the stable with a pending move-in of box 2 (as in STA-016a). */
async function moveInEditor(page, { lang = 'de' } = {}) {
  await openStable(page, { save: moveInSave({ lang }) });
  expect(await page.evaluate(() => window.__zhfTest.stableEnter('menu', { pending: [2] }))).toBe(
    true,
  );
  await viewIs(page, 'editor');
  await settled(page);
}

/** Reloads the page and opens the stable again (the save stays in the local storage). */
async function reloadIntoStable(page) {
  await page.reload();
  await page.locator('[data-screen="menu"]').waitFor();
  await page.locator('[data-entry="stable"]').click();
  await settled(page);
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

/** The anchors that show the whole horse are in the window and not behind the panel. */
async function expectWholeHorse(page, width, height) {
  const s = await snap(page);
  const panel = await page.locator('.stable-slot-editor').boundingBox();
  for (const key of ['mouth', 'pet', 'manger', 'bedding']) {
    const p = s.anchors[key];
    expect(p, key).toBeTruthy();
    expect(p.x >= 0 && p.x <= width && p.y >= 0 && p.y <= height, `${key} in the window`).toBe(
      true,
    );
    expect(pointIn(panel, p), `${key} outside the panel`).toBe(false);
  }
}

const savePicture = async (page, path) => {
  if (PICTURES) await page.screenshot({ path: `${PICTURES}/${path}.png` });
};

// --- from the close view ("Back") --------------------------------------------------------------

test.describe('Look/Name from the close view', () => {
  // Why not a unit test: the brightness of the real WebGL picture at the neck of the horse and of
  // the pony (a black coat is dark, a palomino is clearly brighter) exists only on the GPU. Saving the
  // choices is proven in appearance-editor.test.js and stable-service.test.js.
  test('a new coat shows on the horse and on the pony at once', async ({ page }) => {
    test.setTimeout(240_000);
    await openStable(page, { save: stableSave() });
    await openEditor(page, 1);
    for (const size of ['horse', 'pony']) {
      await choice(page, 'size', size).click();
      await settled(page);
      const { pet } = (await snap(page)).anchors;
      const dark = await brightnessWithCoat(page, pet, 'black');
      const light = await brightnessWithCoat(page, pet, 'palomino');
      expect(dark, `${size}: a black horse is dark`).toBeLessThan(0.25);
      expect(light - dark, `${size}: a palomino is clearly brighter`).toBeGreaterThan(0.2);
    }
  });

  // Why not a unit test: the head picture is an SVG whose real size and visible marking shape come
  // from the browser's layout and paint. Which marking, size and coat the picture carries and that the
  // choices are saved is proven in head-preview.test.js and appearance-editor.test.js.
  test('the front view of the head is drawn in a real size, with the marking visible, on the horse and on the pony', async ({
    page,
  }) => {
    test.setTimeout(240_000);
    await openStable(page, { save: stableSave() });
    await openEditor(page, 1);
    const preview = page.locator('[data-field="headPreview"] svg');
    for (const size of ['horse', 'pony']) {
      await choice(page, 'size', size).click();
      for (const marking of ['none', 'star', 'blaze', 'snip']) {
        await choice(page, 'marking', marking).click();
        if (marking !== 'none') {
          await expect(
            preview.locator(`[data-marking-shape="${marking}"]`),
            `${size} ${marking}`,
          ).toBeVisible();
        }
        const size_ = await preview.boundingBox();
        expect(size_.width, 'the head picture has a size').toBeGreaterThan(30);
        expect(size_.height).toBeGreaterThan(30);
      }
    }
  });

  // Why not a unit test: the colour and border of "Back" are the computed CSS of the real cascade.
  // Back and Escape returning to the close view of the same horse are proven in stable-flow.test.js
  // and stable-screen.test.js; the label in appearance-editor.test.js.
  test('"Back" is light with a border', async ({ page }) => {
    test.setTimeout(240_000);
    await openStable(page, { save: stableSave() });
    await openEditor(page, 3);
    const style = await page.locator('[data-stable-button="editorBack"]').evaluate((el) => {
      const cs = getComputedStyle(el);
      return {
        border: parseFloat(cs.borderTopWidth),
        borderStyle: cs.borderTopStyle,
        background: cs.backgroundColor,
      };
    });
    expect(style.border).toBeGreaterThanOrEqual(2);
    expect(style.borderStyle).toBe('solid');
    const bg = parseCssColor(style.background);
    expect(Math.min(bg.r, bg.g, bg.b), 'a light background').toBeGreaterThan(200);
  });
});

test.describe('Look/Name after a move-in', () => {
  // Why not a unit test: the green colour and the contrast of "Next" are the computed CSS of the real
  // cascade. The defaults of box 2, "Next" without "Back" and the texts are proven in
  // appearance-editor.test.js, stable-service.test.js and stable-screen.test.js; the colour tokens in
  // palette.test.js.
  test('"Next" is green with a readable text', async ({ page }) => {
    test.setTimeout(240_000);
    const watch = watchPage(page);
    await moveInEditor(page);
    const css = await page.locator('[data-stable-button="editorContinue"]').evaluate((el) => {
      const cs = getComputedStyle(el);
      return { bg: cs.backgroundColor, color: cs.color };
    });
    const bg = parseCssColor(css.bg);
    const ink = parseCssColor(css.color);
    expect(bg.g, 'green dominates').toBeGreaterThan(bg.r);
    expect(bg.g).toBeGreaterThan(bg.b);
    expect(contrastRatio(bg.hex, ink.hex)).toBeGreaterThanOrEqual(4.5);
    expect(watch.errors).toEqual([]);
  });

  // Why not a unit test: a real Escape key press in the focused name input of the browser must reach
  // the screen. What Escape does (like "Next", the selected box) is proven in stable-screen.test.js
  // and stable-flow.test.js.
  test('Escape acts like "Next", also from the name field', async ({ page }) => {
    test.setTimeout(240_000);
    await moveInEditor(page);
    await field(page).focus();
    await page.keyboard.press('Escape');
    await viewIs(page, 'aisle');
  });

  // Why not a unit test: the save lives in the browser's local storage and has to survive a real page
  // reload that brings the stable back to the aisle without a second move-in. The values themselves
  // are proven in stable-save.test.js (reload with the real store) and stable-screen.test.js.
  test('a reload with the view open keeps the horse with the last values or the defaults', async ({
    page,
  }) => {
    test.setTimeout(300_000);
    await moveInEditor(page);
    await choice(page, 'coat', 'grey').click();
    await expect.poll(async () => (await savedHorse(page, 2))?.coat).toBe('grey');
    await reloadIntoStable(page);
    expect((await snap(page)).view).toBe('aisle');
    expect(await savedHorse(page, 2)).toMatchObject({
      size: 'pony',
      coat: 'grey',
      marking: 'blaze',
    });
    expect((await snap(page)).horses.map((h) => h.box)).toEqual([1, 2]);
  });
});

// --- small windows and texts -------------------------------------------------------------------

for (const [width, height] of [
  [640, 400],
  [568, 320],
]) {
  test.describe(`Look/Name at ${width} x ${height}`, { tag: width < 600 ? '@variant' : [] }, () => {
    test.use({ viewport: { width, height } });

    // Why not a unit test: the real CSS boxes of the editor at this window size (sizes of buttons and
    // the field, inside the window, no scroll, the list not under the button, every choice button
    // reachable) and the projected places of the horse outside the real panel. The computed layout
    // alone is proven in stable-layout.test.js.
    /** The checks of one open "Look/Name" view. */
    async function expectFits(page, buttonId) {
      await settled(page);
      const s = await snap(page);
      const main = button(s, buttonId);
      expect(main, buttonId).toBeTruthy();
      expect(main.rect.width).toBeGreaterThanOrEqual(44);
      expect(main.rect.height).toBeGreaterThanOrEqual(44);
      expect(inside(main.rect, width, height)).toBe(true);
      for (const b of s.buttons) {
        expect(b.rect.width, `${b.id} width`).toBeGreaterThanOrEqual(44);
        expect(b.rect.height, `${b.id} height`).toBeGreaterThanOrEqual(44);
      }
      const input = await field(page).boundingBox();
      expect(inside(input, width, height)).toBe(true);
      expect(input.height).toBeGreaterThanOrEqual(44);
      expect(await page.evaluate(() => [window.scrollX, window.scrollY])).toEqual([0, 0]);
      const list = await page.locator('.editor-list').boundingBox();
      expect(rectsOverlap(list, main.rect), 'the list does not overlap the button').toBe(false);
      await expectWholeHorse(page, width, height);
      // every choice button can be reached inside the list
      for (const name of ['size', 'coat', 'marking']) {
        const buttons = page.locator(`[data-name="${name}"]`);
        for (let i = 0; i < (await buttons.count()); i++) {
          await buttons.nth(i).scrollIntoViewIfNeeded();
          const box = await buttons.nth(i).boundingBox();
          expect(box.y, `${name} ${i}`).toBeGreaterThanOrEqual(list.y - 1);
          expect(box.y + box.height, `${name} ${i}`).toBeLessThanOrEqual(list.y + list.height + 1);
          expect(box.width).toBeGreaterThanOrEqual(44);
          expect(box.height).toBeGreaterThanOrEqual(44);
        }
      }
    }

    test('from the close view: horse and pony fit, "Back" and the field stay in view', async ({
      page,
    }) => {
      test.setTimeout(240_000);
      await openStable(page, { save: stableSave() });
      await openEditor(page, 1);
      await expectFits(page, 'editorBack');
      await savePicture(page, `horse-${width}`);
      await choice(page, 'size', 'pony').click();
      await expectFits(page, 'editorBack');
      await savePicture(page, `pony-${width}`);
    });

    test('after a move-in: pony and horse fit, "Next" and the field stay in view', async ({
      page,
    }) => {
      test.setTimeout(240_000);
      await moveInEditor(page);
      await expectFits(page, 'editorContinue');
      await choice(page, 'size', 'horse').click();
      await expectFits(page, 'editorContinue');
    });
  });
}
