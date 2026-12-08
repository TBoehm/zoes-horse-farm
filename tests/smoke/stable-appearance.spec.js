// STA-017 in the browser: "Look/Name" of the stable with the size choice and the version after a
// move-in (docs/specs/pferdestall/STA-017-aussehen-name.md). The tests read the screen through
// `__zhfTest.stable()` and wait for `view` and `settled`, never for fixed times. Chromium only
// (WebGL). Pictures of the two sizes go to the scratch folder named in `PICTURES` (when set).
import { expect, test } from '@playwright/test';
import { BOXES } from '../../src/domain/stable/boxes.js';
import profileStrings from '../../src/adapters/ui/i18n/profile.js';
import stableStrings from '../../src/adapters/ui/i18n/stable.js';
import { contrastRatio } from '../support/color.js';
import { openGame, storeSection, watchPage } from './helpers.js';

test.use({ viewport: { width: 640, height: 400 } });
test.skip(({ browserName }) => browserName !== 'chromium', 'WebGL');

const WAIT = { polling: 100, timeout: 120_000 };
const PICTURES = process.env.STA017_PICTURES ?? null;
const SIZES = ['horse', 'pony'];
const COATS = ['chestnut', 'bay', 'black', 'grey', 'pinto', 'dun', 'palomino'];
const MARKINGS = ['none', 'star', 'blaze', 'snip'];
const TEXTS = {
  de: { ...profileStrings.de, ...stableStrings.de },
  en: { ...profileStrings.en, ...stableStrings.en },
};
const defaultNameOf = (lang, box) => TEXTS[lang][BOXES[box - 1].defaults.nameKey];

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

/** A horse in each of the eight boxes with explicit looks; boxes 2 to 8 keep the default names. */
const fullSave = () => ({
  version: 2,
  stable: {
    horses: Object.fromEntries(
      BOXES.map((b) => [
        b.box,
        {
          name: b.box === 1 ? 'Blitz' : null,
          size: b.defaults.size,
          coat: b.defaults.coat,
          marking: b.defaults.marking,
        },
      ]),
    ),
    selectedBox: 1,
    caredCount: 0,
    metBoxes: [2, 3, 4, 5, 6, 7, 8],
    nameAnswered: true,
  },
  settings: { lang: 'en', stableHelpSeen: true },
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
const nameOf = async (page, box) => (await snap(page)).horses.find((h) => h.box === box)?.name;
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

/** The values that are marked in the group `name`. */
const checkedIn = (page, name) =>
  page
    .locator(`[data-name="${name}"][aria-checked="true"]`)
    .evaluateAll((nodes) => nodes.map((n) => n.dataset.value));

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

/** Projected height of the horse relative to the fixed manger height (independent of the zoom). */
const relativeHeight = (anchors) =>
  (anchors.bedding.y - anchors.pet.y) / (anchors.bedding.y - anchors.manger.y);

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
  test('opens with the looks of every horse of a full stable; the choices are 2 sizes, 7 coats, 4 markings', async ({
    page,
  }) => {
    test.setTimeout(600_000);
    const watch = watchPage(page);
    await openStable(page, { save: fullSave() });
    for (const { box, defaults } of BOXES) {
      await openEditor(page, box);
      const stored = await savedHorse(page, box);
      const expectedName = stored.name ?? defaultNameOf('en', box);
      await expect(field(page)).toHaveValue(expectedName);
      expect(await checkedIn(page, 'size'), `box ${box} size`).toEqual([defaults.size]);
      expect(await checkedIn(page, 'coat'), `box ${box} coat`).toEqual([defaults.coat]);
      expect(await checkedIn(page, 'marking'), `box ${box} marking`).toEqual([defaults.marking]);
      if (box === 1) {
        const values = (name) =>
          page.locator(`[data-name="${name}"]`).evaluateAll((n) => n.map((e) => e.dataset.value));
        expect(await values('size')).toEqual(SIZES);
        expect(await values('coat')).toEqual(COATS);
        expect(await values('marking')).toEqual(MARKINGS);
        const ids = (await snap(page)).buttons.map((b) => b.id);
        for (const id of [
          'editorBack',
          ...SIZES.map((v) => `size-${v}`),
          ...COATS.map((v) => `coat-${v}`),
          ...MARKINGS.map((v) => `marking-${v}`),
        ]) {
          expect(ids, id).toContain(id);
        }
        expect(ids).not.toContain('editorContinue');
      }
      await press(page, 'editorBack');
      await viewIs(page, 'close');
    }
    expect(watch.errors).toEqual([]);
  });

  test('Pony is smaller at once, Horse is big again, name, coat and marking stay; the whole horse stays in view', async ({
    page,
  }) => {
    test.setTimeout(240_000);
    await openStable(page, { save: stableSave() });
    await openEditor(page, 1);
    await expectWholeHorse(page, 640, 400);
    const horseHeight = relativeHeight((await snap(page)).anchors);
    await savePicture(page, 'horse');
    await choice(page, 'size', 'pony').click();
    await settled(page);
    let s = await snap(page);
    expect(s.horses.find((h) => h.box === 1).size).toBe('pony');
    expect(relativeHeight(s.anchors), 'the pony is clearly smaller').toBeLessThan(
      horseHeight * 0.92,
    );
    await expectWholeHorse(page, 640, 400);
    expect(await savedHorse(page, 1)).toMatchObject({
      name: 'Blitz',
      coat: 'bay',
      marking: 'star',
      size: 'pony',
    });
    await savePicture(page, 'pony');
    await choice(page, 'size', 'horse').click();
    await settled(page);
    s = await snap(page);
    expect(s.horses.find((h) => h.box === 1).size).toBe('horse');
    expect(relativeHeight(s.anchors)).toBeGreaterThan(horseHeight * 0.97);
    expect(relativeHeight(s.anchors)).toBeLessThan(horseHeight * 1.03);
    await expectWholeHorse(page, 640, 400);
    expect(await savedHorse(page, 1)).toMatchObject({
      name: 'Blitz',
      coat: 'bay',
      marking: 'star',
      size: 'horse',
    });
  });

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
    // the marking is saved at once
    await choice(page, 'marking', 'snip').click();
    expect((await savedHorse(page, 1)).marking).toBe('snip');
  });

  test('the front view of the head shows each marking at once, on the horse and on the pony, in box 1 and box 4', async ({
    page,
  }) => {
    test.setTimeout(240_000);
    await openStable(page, { save: stableSave() });
    for (const box of [1, 4]) {
      await openEditor(page, box);
      const preview = page.locator('[data-field="headPreview"] svg');
      for (const size of ['horse', 'pony']) {
        await choice(page, 'size', size).click();
        for (const [marking, shapes] of [
          ['none', 0],
          ['star', 1],
          ['blaze', 1],
          ['snip', 1],
        ]) {
          await choice(page, 'marking', marking).click();
          await expect(preview, `box ${box} ${size} ${marking}`).toHaveAttribute(
            'data-marking',
            marking,
          );
          await expect(preview).toHaveAttribute('data-size', size);
          await expect(preview.locator('[data-marking-shape]')).toHaveCount(shapes);
          if (shapes) {
            await expect(preview.locator(`[data-marking-shape="${marking}"]`)).toBeVisible();
          }
          const box_ = await preview.boundingBox();
          expect(box_.width, 'the head picture has a size').toBeGreaterThan(30);
          expect(box_.height).toBeGreaterThan(30);
          expect((await savedHorse(page, box)).marking).toBe(marking);
        }
      }
      await choice(page, 'coat', 'palomino').click();
      await expect(preview).toHaveAttribute('data-coat', 'palomino');
      await press(page, 'editorBack');
      await viewIs(page, 'close');
      await press(page, 'back');
      await viewIs(page, 'aisle');
    }
  });

  test('the name is trimmed, 1 to 16 characters; an invalid input is not saved, also after Back', async ({
    page,
  }) => {
    test.setTimeout(240_000);
    await openStable(page, { save: stableSave() });
    await openEditor(page, 1);
    await field(page).fill('  Donner  ');
    await expect.poll(async () => (await savedHorse(page, 1)).name).toBe('Donner');
    await field(page).fill('1234567890123456');
    await expect.poll(async () => (await savedHorse(page, 1)).name).toBe('1234567890123456');
    await field(page).fill('x'.repeat(17));
    await expect(page.locator('.stable-editor .field-hint')).toBeVisible();
    await field(page).fill('   ');
    await expect(page.locator('.stable-editor .field-hint')).toBeVisible();
    expect((await savedHorse(page, 1)).name).toBe('1234567890123456');
    await field(page).fill('Donner');
    await expect.poll(async () => (await savedHorse(page, 1)).name).toBe('Donner');
    await field(page).fill('');
    await press(page, 'editorBack');
    await viewIs(page, 'close');
    expect((await savedHorse(page, 1)).name).toBe('Donner');
    expect(await nameOf(page, 1)).toBe('Donner');
  });

  test('every change is saved at once and survives a reload', async ({ page }) => {
    test.setTimeout(240_000);
    await openStable(page, { save: stableSave() });
    await openEditor(page, 1);
    await field(page).fill('Donner');
    await choice(page, 'size', 'pony').click();
    await choice(page, 'coat', 'dun').click();
    await choice(page, 'marking', 'blaze').click();
    await expect
      .poll(async () => savedHorse(page, 1))
      .toMatchObject({ name: 'Donner', size: 'pony', coat: 'dun', marking: 'blaze' });
    await reloadIntoStable(page);
    expect(await savedHorse(page, 1)).toMatchObject({
      name: 'Donner',
      size: 'pony',
      coat: 'dun',
      marking: 'blaze',
    });
    await openEditor(page, 1);
    await expect(field(page)).toHaveValue('Donner');
    expect(await checkedIn(page, 'size')).toEqual(['pony']);
    expect(await checkedIn(page, 'coat')).toEqual(['dun']);
    expect(await checkedIn(page, 'marking')).toEqual(['blaze']);
  });

  test('all four entries can be changed on the selected horse with open needs and on a pony', async ({
    page,
  }) => {
    test.setTimeout(240_000);
    await openStable(page, { save: stableSave() });
    // box 1: selected, hungry and thirsty
    await openEditor(page, 1);
    expect((await snap(page)).horses.find((h) => h.box === 1).open).toEqual(
      expect.arrayContaining(['hunger', 'thirst']),
    );
    await field(page).fill('Donner');
    await choice(page, 'size', 'pony').click();
    await choice(page, 'coat', 'black').click();
    await choice(page, 'marking', 'none').click();
    await expect
      .poll(async () => savedHorse(page, 1))
      .toMatchObject({ name: 'Donner', size: 'pony', coat: 'black', marking: 'none' });
    await press(page, 'editorBack');
    await viewIs(page, 'close');
    await press(page, 'back');
    await viewIs(page, 'aisle');
    // box 3: a pony
    await openEditor(page, 3);
    expect(await checkedIn(page, 'size')).toEqual(['pony']);
    await field(page).fill('Wolke');
    await choice(page, 'size', 'horse').click();
    await choice(page, 'coat', 'chestnut').click();
    await choice(page, 'marking', 'blaze').click();
    await expect
      .poll(async () => savedHorse(page, 3))
      .toMatchObject({ name: 'Wolke', size: 'horse', coat: 'chestnut', marking: 'blaze' });
  });

  test('Back and Escape return to the close view of the same horse with the new values; Back is light with a border', async ({
    page,
  }) => {
    test.setTimeout(240_000);
    await openStable(page, { save: stableSave() });
    await openEditor(page, 3);
    const style = await page.locator('[data-stable-button="editorBack"]').evaluate((el) => {
      const cs = getComputedStyle(el);
      return {
        border: parseFloat(cs.borderTopWidth),
        borderStyle: cs.borderTopStyle,
        background: cs.backgroundColor,
        color: cs.color,
        text: el.textContent.trim(),
      };
    });
    expect(style.border).toBeGreaterThanOrEqual(2);
    expect(style.borderStyle).toBe('solid');
    const bg = parseCssColor(style.background);
    expect(Math.min(bg.r, bg.g, bg.b), 'a light background').toBeGreaterThan(200);
    expect(style.text).toBe('Back');
    await choice(page, 'size', 'horse').click();
    await press(page, 'editorBack');
    await viewIs(page, 'close');
    let s = await snap(page);
    expect(s.box).toBe(3);
    expect(s.horses.find((h) => h.box === 3)).toMatchObject({ size: 'horse', name: 'Sturm' });
    await press(page, 'looks');
    await viewIs(page, 'editor');
    await field(page).focus();
    await page.keyboard.press('Escape');
    await viewIs(page, 'close');
    s = await snap(page);
    expect(s.box).toBe(3);
  });

  test('the Default name follows the language, an own name stays (all eight boxes)', async ({
    page,
  }) => {
    test.setTimeout(600_000);
    await openStable(page, { save: fullSave() });
    // typing the default name of the language is no own name
    for (const box of [1, 2, 3, 4, 5, 6, 7, 8]) {
      await openEditor(page, box);
      await field(page).fill('Zed');
      await expect.poll(async () => (await savedHorse(page, box)).name).toBe('Zed');
      await field(page).fill(defaultNameOf('en', box));
      await expect.poll(async () => (await savedHorse(page, box)).name).toBeNull();
      if (box === 1) {
        // the start horse gets its own name back, which differs from the English default
        await field(page).fill('Blitz');
        await expect.poll(async () => (await savedHorse(page, box)).name).toBe('Blitz');
      }
      await press(page, 'editorBack');
      await viewIs(page, 'close');
      await press(page, 'back');
      await viewIs(page, 'aisle');
    }
    // box 4 gets an own name that differs from the default
    await openEditor(page, 4);
    await field(page).fill('Wolke');
    await expect.poll(async () => (await savedHorse(page, 4)).name).toBe('Wolke');
    await press(page, 'editorBack');
    await viewIs(page, 'close');
    await page.evaluate(() => window.__zhfTest.setLanguage('de'));
    await expect
      .poll(async () => (await snap(page)).horses.map((h) => h.name))
      .toEqual([
        'Blitz',
        ...[2, 3, 4, 5, 6, 7, 8].map((b) => (b === 4 ? 'Wolke' : defaultNameOf('de', b))),
      ]);
    await page.evaluate(() => window.__zhfTest.setLanguage('en'));
    await expect
      .poll(async () => (await snap(page)).horses.map((h) => h.name))
      .toEqual([
        'Blitz',
        ...[2, 3, 4, 5, 6, 7, 8].map((b) => (b === 4 ? 'Wolke' : defaultNameOf('en', b))),
      ]);
  });

  test('the start horse without an own name is Blitz in German and Flash in English', async ({
    page,
  }) => {
    test.setTimeout(240_000);
    const withoutName = stableSave();
    withoutName.stable.horses[1].name = null;
    await openStable(page, { save: withoutName });
    expect(await nameOf(page, 1)).toBe(TEXTS.en['horse.defaultName']);
    await page.evaluate(() => window.__zhfTest.setLanguage('de'));
    await expect.poll(() => nameOf(page, 1)).toBe(TEXTS.de['horse.defaultName']);
    expect((await savedHorse(page, 1)).name).toBeNull();
  });

  test('the unchanged Default name follows the language: Sunny becomes Sonne, an own name stays', async ({
    page,
  }) => {
    test.setTimeout(240_000);
    await openStable(page, { save: fullSave() });
    await openEditor(page, 2);
    await expect(field(page)).toHaveValue('Sunny');
    expect((await savedHorse(page, 2)).name).toBeNull();
    await page.evaluate(() => window.__zhfTest.setLanguage('de'));
    await expect(field(page)).toHaveValue('Sonne');
    expect(await nameOf(page, 2)).toBe('Sonne');
    // an own name differs from the default of the language and stays
    await field(page).fill('Wolke');
    await expect.poll(async () => (await savedHorse(page, 2)).name).toBe('Wolke');
    await page.evaluate(() => window.__zhfTest.setLanguage('en'));
    await expect.poll(() => nameOf(page, 2)).toBe('Wolke');
  });
});

// --- after a move-in ("Next") ------------------------------------------------------------------

test.describe('Look/Name after a move-in', () => {
  test('shows the defaults of box 2, only "Next" in green, no "Back"; the horse looks like this', async ({
    page,
  }) => {
    test.setTimeout(240_000);
    const watch = watchPage(page);
    await moveInEditor(page);
    await expect(field(page)).toHaveValue('Sonne');
    expect(await checkedIn(page, 'size')).toEqual(['pony']);
    expect(await checkedIn(page, 'coat')).toEqual(['palomino']);
    expect(await checkedIn(page, 'marking')).toEqual(['blaze']);
    const s = await snap(page);
    expect(s.horses.find((h) => h.box === 2)).toMatchObject({ name: 'Sonne', size: 'pony' });
    expect(await savedHorse(page, 2)).toMatchObject({
      size: 'pony',
      coat: 'palomino',
      marking: 'blaze',
    });
    const ids = s.buttons.map((b) => b.id);
    expect(ids).not.toContain('editorBack');
    expect(ids).toContain('editorContinue');
    const css = await page.locator('[data-stable-button="editorContinue"]').evaluate((el) => {
      const cs = getComputedStyle(el);
      return { bg: cs.backgroundColor, color: cs.color, text: el.textContent.trim() };
    });
    const bg = parseCssColor(css.bg);
    const ink = parseCssColor(css.color);
    expect(bg.g, 'green dominates').toBeGreaterThan(bg.r);
    expect(bg.g).toBeGreaterThan(bg.b);
    expect(contrastRatio(bg.hex, ink.hex)).toBeGreaterThanOrEqual(4.5);
    expect(css.text).toBe('Weiter');
    expect(watch.errors).toEqual([]);
    // the palomino is on the horse: a black coat at its neck is clearly darker (and back again)
    const { pet } = s.anchors;
    const light = await brightnessWithCoat(page, pet, 'palomino');
    const dark = await brightnessWithCoat(page, pet, 'black');
    expect(light - dark, 'the palomino is clearly brighter than black').toBeGreaterThan(0.2);
  });

  test('all four entries can be changed and "Next" keeps the shown values and closes the view', async ({
    page,
  }) => {
    test.setTimeout(240_000);
    await moveInEditor(page);
    await field(page).fill('Wolke');
    await choice(page, 'size', 'horse').click();
    await choice(page, 'coat', 'grey').click();
    await choice(page, 'marking', 'snip').click();
    await settled(page);
    await press(page, 'editorContinue');
    await viewIs(page, 'aisle');
    const s = await snap(page);
    expect(s.horses.find((h) => h.box === 2)).toMatchObject({ name: 'Wolke', size: 'horse' });
    expect(await savedHorse(page, 2)).toMatchObject({
      name: 'Wolke',
      size: 'horse',
      coat: 'grey',
      marking: 'snip',
    });
  });

  test('Escape acts like "Next", also from the name field', async ({ page }) => {
    test.setTimeout(240_000);
    await moveInEditor(page);
    await field(page).focus();
    await page.keyboard.press('Escape');
    await viewIs(page, 'aisle');
    const stored = await storeSection(page, 'stable');
    expect((await snap(page)).box).toBe(stored.selectedBox);
    expect(stored.horses[2]).toBeTruthy();
  });

  test('an invalid name at "Next" is not taken: the Default name stays, or the last valid name', async ({
    page,
  }) => {
    test.setTimeout(300_000);
    await moveInEditor(page);
    await field(page).fill('');
    await press(page, 'editorContinue');
    await viewIs(page, 'aisle');
    expect((await savedHorse(page, 2)).name).toBeNull();
    expect(await nameOf(page, 2)).toBe('Sonne');
  });

  test('an invalid name at "Next" after a valid one: the last valid name stays', async ({
    page,
  }) => {
    test.setTimeout(300_000);
    await moveInEditor(page);
    await field(page).fill('Wolke');
    await expect.poll(async () => (await savedHorse(page, 2)).name).toBe('Wolke');
    await field(page).fill('x'.repeat(17));
    await press(page, 'editorContinue');
    await viewIs(page, 'aisle');
    expect((await savedHorse(page, 2)).name).toBe('Wolke');
    expect(await nameOf(page, 2)).toBe('Wolke');
  });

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

  test('a reload without a change keeps the defaults of the box', async ({ page }) => {
    test.setTimeout(300_000);
    await moveInEditor(page);
    await reloadIntoStable(page);
    expect((await snap(page)).view).toBe('aisle');
    expect(await savedHorse(page, 2)).toMatchObject({
      size: 'pony',
      coat: 'palomino',
      marking: 'blaze',
    });
    expect(await nameOf(page, 2)).toBe('Sonne');
  });

  test('later from the close view there is "Back" again and everything can be changed', async ({
    page,
  }) => {
    test.setTimeout(300_000);
    await moveInEditor(page);
    await press(page, 'editorContinue');
    await viewIs(page, 'aisle');
    await settled(page);
    await openEditor(page, 2);
    const ids = (await snap(page)).buttons.map((b) => b.id);
    expect(ids).toContain('editorBack');
    expect(ids).not.toContain('editorContinue');
    await choice(page, 'coat', 'black').click();
    await field(page).fill('Wolke');
    await expect
      .poll(async () => savedHorse(page, 2))
      .toMatchObject({ coat: 'black', name: 'Wolke' });
    await press(page, 'editorBack');
    await viewIs(page, 'close');
  });
});

// --- small windows and texts -------------------------------------------------------------------

for (const [width, height] of [
  [640, 400],
  [568, 320],
]) {
  test.describe(`Look/Name at ${width} x ${height}`, { tag: width < 600 ? '@variant' : [] }, () => {
    test.use({ viewport: { width, height } });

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
      await choice(page, 'size', 'pony').click();
      await expectFits(page, 'editorBack');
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

test.describe('Texts in both languages', () => {
  test('sizes and "Next" in German and English, also when the language changes while open', async ({
    page,
  }) => {
    test.setTimeout(240_000);
    await moveInEditor(page, { lang: 'de' });
    await expect(choice(page, 'size', 'horse')).toHaveText('Pferd');
    await expect(choice(page, 'size', 'pony')).toHaveText('Pony');
    await expect(page.locator('[data-stable-button="editorContinue"]')).toContainText('Weiter');
    await expect(page.locator('.setting-label').first()).toHaveText('Größe');
    await page.evaluate(() => window.__zhfTest.setLanguage('en'));
    await expect(choice(page, 'size', 'horse')).toHaveText('Horse');
    await expect(choice(page, 'size', 'pony')).toHaveText('Pony');
    await expect(page.locator('[data-stable-button="editorContinue"]')).toContainText('Next');
    await expect(page.locator('.setting-label').first()).toHaveText('Size');
    // the language change does not turn the version around
    const ids = (await snap(page)).buttons.map((b) => b.id);
    expect(ids).toContain('editorContinue');
    expect(ids).not.toContain('editorBack');
  });
});
