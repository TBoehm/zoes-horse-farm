// STA-023 in the browser (docs/specs/pferdestall/STA-023-stall-tipps.md): the section "Stable" of
// the controls help. It shows by itself when the stable opens as long as `stableHelpSeen` is false
// (before the move-ins and the target of the entry), it is reachable with the "?" button in the
// aisle and the close view (not while a selection or a run is open), "Got it" is the only way out,
// and the flag of the section is kept apart from the one of the riding tips. Tests read the screen
// through `__zhfTest.stable()` and wait for states (`view`, `box`, `settled`), never for fixed
// times (the game clock of a slow runner lags the wall clock). Chromium only (WebGL). The tablet
// (1024 x 768) is the target device; 568 x 320 (tag @variant, CI only) is the phone that must work.
import { expect, test } from '@playwright/test';
import helpStrings from '../../src/adapters/ui/i18n/help.js';
import stableStrings from '../../src/adapters/ui/i18n/stable.js';
import { audioState, NAMED, openGame, storeSection, watchPage } from './helpers.js';

test.skip(({ browserName }) => browserName !== 'chromium', 'WebGL');
test.use({ viewport: { width: 1024, height: 768 } });

const WAIT = { polling: 100, timeout: 240_000 };
const TEXTS = {
  de: { ...helpStrings.de, ...stableStrings.de },
  en: { ...helpStrings.en, ...stableStrings.en },
};
const TOPICS = ['boxes', 'open', 'items', 'pet', 'ride'];
const textKeyOf = (id, kind) => (id === 'ride' ? 'help.stable.ride' : `help.stable.${kind}.${id}`);

/** A version 2 save: horses of the boxes, the pending move-ins in `metBoxes`, the flag as given. */
const makeSave = ({
  lang = 'en',
  horses = { 1: { name: 'Blitz' } },
  selectedBox = 1,
  metBoxes = [],
  seen = false,
  needs = null,
  caredCount = 0,
} = {}) => ({
  version: 2,
  stable: {
    horses: needs ? { ...horses, 1: { ...horses[1], ...needs } } : horses,
    selectedBox,
    caredCount,
    metBoxes,
    nameAnswered: true,
  },
  settings: { lang, stableHelpSeen: seen },
});
/** Box 1 a horse after a ride, box 3 a pony: every selection has content. */
const NEEDY = {
  horses: { 1: { name: 'Blitz' }, 3: { name: 'Sturm', size: 'pony' } },
  metBoxes: [3],
  needs: {
    needs: { hunger: true, thirst: true, sweaty: true, grooming: null },
    boxState: 'dirty',
  },
};

const snap = (page) => page.evaluate(() => window.__zhfTest.stable());
const settled = (page) =>
  page.waitForFunction(() => window.__zhfTest.stable()?.settled === true, null, WAIT);
const viewIs = (page, view) =>
  page.waitForFunction((v) => window.__zhfTest.stable()?.view === v, view, WAIT);
const viewAndBox = (page, view, box) =>
  page.waitForFunction(
    ([v, b]) => {
      const s = window.__zhfTest.stable();
      return s?.view === v && s.box === b && s.settled === true;
    },
    [view, box],
    WAIT,
  );
const selectionIs = (page, name) =>
  page.waitForFunction((n) => window.__zhfTest.stable()?.selection === n, name, WAIT);
const runIs = (page, run) =>
  page.waitForFunction((r) => window.__zhfTest.stable()?.run === r, run, WAIT);
const press = (page, id) => page.locator(`[data-stable-button="${id}"]`).click();
const ids = (s) => s.buttons.map((b) => b.id);
const settings = (page) => storeSection(page, 'settings');
const stored = (page) => storeSection(page, 'stable');

async function openMenu(page, save) {
  await openGame(page, { save, lang: save.settings.lang });
  await page.locator('[data-screen="menu"]').waitFor();
}
async function openStable(page, save) {
  await openMenu(page, save);
  await page.locator('[data-entry="stable"]').click();
}
/** Opens the stable of a save whose tips were seen, then the close view of the selected box. */
async function openClose(page, save) {
  await openStable(page, save);
  await viewIs(page, 'aisle');
  await settled(page);
  await page.keyboard.press('Enter');
  await viewIs(page, 'close');
  await settled(page);
}
async function walkTo(page, box) {
  for (;;) {
    const current = (await snap(page)).box;
    if (current === box) return;
    const next = current < box ? current + 1 : current - 1;
    await page.keyboard.press(current < box ? 'ArrowRight' : 'ArrowLeft');
    await page.waitForFunction((b) => window.__zhfTest.stable()?.box === b, next, WAIT);
    await settled(page);
  }
}
/** "Got it" in the stable. */
const gotIt = (page) => page.locator('.stable-help [data-action="help-done"]').click();

/** Records the views of the stable (as `window.__views`), also the short ones. */
const recordViews = (page) =>
  page.addInitScript(() => {
    window.__views = [];
    window.__moveInHelp = [];
    setInterval(() => {
      const state = window.__zhfTest?.stable?.();
      const view = state?.view;
      if (view === 'moveIn') {
        const slot = document.querySelector('[data-slot="help"]');
        const shown = !!slot && !slot.hidden && getComputedStyle(slot).display !== 'none';
        const listed = (state.buttons ?? []).some((b) => b.id === 'help');
        window.__moveInHelp.push(shown || listed);
      }
      if (view && window.__views[window.__views.length - 1] !== view) window.__views.push(view);
    }, 40);
  });
const views = (page) => page.evaluate(() => window.__views);
const moveInHelp = (page) => page.evaluate(() => window.__moveInHelp);

const rowsOf = (page) =>
  page.locator('[data-help-section="stable"] [data-help]').evaluateAll((nodes) =>
    nodes.map((n) => ({
      id: n.dataset.help,
      text: n.querySelector('.help-text').textContent,
      icons: n.querySelectorAll('.stable-icon').length,
      caps: [...n.querySelectorAll('kbd')].map((k) => k.textContent),
    })),
  );

/** The rows of the section in `mode`: topics, texts of the language, symbols and key caps. */
async function expectRows(page, lang, mode) {
  const kind = mode === 'touch' ? 'touch' : 'kb';
  const rows = await rowsOf(page);
  expect(rows.map((r) => r.id)).toEqual(TOPICS);
  for (const row of rows) {
    expect(row.text, row.id).toBe(TEXTS[lang][textKeyOf(row.id, kind)]);
    expect(row.icons, `${row.id} has a symbol`).toBeGreaterThan(0);
  }
  const byId = Object.fromEntries(rows.map((r) => [r.id, r]));
  if (mode === 'touch') {
    for (const row of rows) expect(row.caps, row.id).toEqual([]);
  } else {
    expect(byId.boxes.caps).toEqual(['←', '→']);
    expect(byId.open.caps).toEqual(['Enter']);
    expect(byId.items.caps).toEqual([]);
  }
  expect(byId.boxes.icons).toBe(2);
}

const modeOptions = (page) =>
  page
    .locator('[data-name="helpMode"]')
    .evaluateAll((nodes) =>
      Object.fromEntries(nodes.map((n) => [n.dataset.value, n.getAttribute('aria-checked')])),
    );
const mode = (page, value) => page.locator(`[data-name="helpMode"][data-value="${value}"]`);

/** Size, window, hit and colour of every control of the tips (H15, H16, M5, M6). */
async function expectControls(page, { root = '.panel-help' } = {}) {
  const size = page.viewportSize();
  const report = await page.locator(`${root} button`).evaluateAll((nodes) => {
    const probe = document.createElement('i');
    probe.style.background = 'var(--c-positive)';
    document.body.append(probe);
    const positive = getComputedStyle(probe).backgroundColor;
    probe.remove();
    return nodes.map((n) => {
      const r = n.getBoundingClientRect();
      const hit = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2);
      const css = getComputedStyle(n);
      const [red, green, blue] = css.backgroundColor.match(/[\d.]+/g).map(Number);
      return {
        name: n.dataset.action ?? `${n.dataset.name}:${n.dataset.value}`,
        rect: { x: r.x, y: r.y, w: r.width, h: r.height },
        hit: n === hit || n.contains(hit),
        background: css.backgroundColor,
        border: css.borderTopColor,
        checked: n.getAttribute('aria-checked'),
        positive,
        red: red > 170 && green < 90 && blue < 90,
      };
    });
  });
  expect(report.length).toBeGreaterThanOrEqual(3);
  for (const b of report) {
    expect(b.rect.w, `${b.name} width`).toBeGreaterThanOrEqual(44);
    expect(b.rect.h, `${b.name} height`).toBeGreaterThanOrEqual(44);
    expect(b.rect.x, `${b.name} inside`).toBeGreaterThanOrEqual(-0.5);
    expect(b.rect.y).toBeGreaterThanOrEqual(-0.5);
    expect(b.rect.x + b.rect.w).toBeLessThanOrEqual(size.width + 0.5);
    expect(b.rect.y + b.rect.h).toBeLessThanOrEqual(size.height + 0.5);
    expect(b.hit, `${b.name} is not covered`).toBe(true);
    expect(b.red, `${b.name} is not red`).toBe(false);
  }
  const done = report.find((b) => b.name === 'help-done');
  expect(done.background, 'Got it is green').toBe(done.positive);
  // the chosen value of a switch is not only another colour: aria-checked plus another border
  for (const name of ['helpMode', 'helpSection']) {
    const group = report.filter((b) => b.name.startsWith(`${name}:`));
    if (group.length === 0) continue;
    const on = group.filter((b) => b.checked === 'true');
    expect(on, name).toHaveLength(1);
    for (const off of group.filter((b) => b.checked === 'false')) {
      expect(off.border === on[0].border && off.background === on[0].background, name).toBe(false);
    }
  }
}

// --- the section itself (H1, H2, H7, H12, H15) -----------------------------------------------------

test.describe('the section "Stable" on the tablet', () => {
  test('H1, H7, H12, H15: rows, switch, languages, only "Got it" leaves, ambience, controls', async ({
    page,
  }) => {
    test.setTimeout(240_000);
    const watch = watchPage(page);
    await openStable(page, makeSave({ lang: 'en' }));
    await viewIs(page, 'help');
    await settled(page);
    const section = page.locator('[data-help-section="stable"]');
    await expect(section).toBeVisible();
    await expect(page.locator('[data-help-section="ride"]')).toHaveCount(0);
    await expect(page.locator('[data-name="helpSection"]')).toHaveCount(0);
    await expect(section.locator('h2')).toHaveText(TEXTS.en['help.stable.title']);
    expect(await modeOptions(page)).toEqual({ keyboard: 'true', touch: 'false' });
    await expectRows(page, 'en', 'keyboard');
    await expectControls(page);

    // H12: ambience instead of music
    await expect.poll(async () => (await audioState(page)).ambience).toBe('stable');
    await expect.poll(async () => (await audioState(page)).ambiencePlaying).toBe(true);
    expect((await audioState(page)).musicPlaying).toBe(false);

    // H7: nothing but the three controls, and no key leaves the view
    const before = await snap(page);
    expect(before.buttons.map((b) => b.id).sort()).toEqual([
      'helpDone',
      'helpKeyboard',
      'helpTouch',
    ]);
    for (const key of ['Escape', 'ArrowLeft', 'ArrowRight', 'Enter'])
      await page.keyboard.press(key);
    const after = await snap(page);
    expect(after.view).toBe('help');
    expect(after.box).toBe(before.box);
    expect(ids(after).every((id) => ['helpDone', 'helpKeyboard', 'helpTouch'].includes(id))).toBe(
      true,
    );

    // the switch shows the touch rows and back
    await mode(page, 'touch').click();
    await expectRows(page, 'en', 'touch');
    await mode(page, 'keyboard').click();
    await expectRows(page, 'en', 'keyboard');

    // German texts, the input type stays
    await mode(page, 'touch').click();
    await page.evaluate(() => window.__zhfTest.setLanguage('de'));
    await expect(section.locator('h2')).toHaveText(TEXTS.de['help.stable.title']);
    expect(await modeOptions(page)).toEqual({ keyboard: 'false', touch: 'true' });
    await expectRows(page, 'de', 'touch');
    await mode(page, 'keyboard').click();
    await expectRows(page, 'de', 'keyboard');

    // "Got it": the flag of the section, the target of the entry
    await gotIt(page);
    await viewAndBox(page, 'aisle', 1);
    expect((await settings(page)).stableHelpSeen).toBe(true);
    expect(watch.errors).toEqual([]);
  });

  test.describe('with touch', () => {
    test.use({ hasTouch: true, isMobile: true });
    test('H2: touch is preselected and shows the touch texts', async ({ page }) => {
      test.setTimeout(180_000);
      await openStable(page, makeSave({ lang: 'en' }));
      await viewIs(page, 'help');
      expect(await modeOptions(page)).toEqual({ keyboard: 'false', touch: 'true' });
      await expectRows(page, 'en', 'touch');
    });
  });
});

// --- by itself, with the three entries (H3, H4, H5, H6, H14) -----------------------------------------

test.describe('by itself when the stable opens', () => {
  test('H3: from the main menu: the tips, then the aisle in front of the chosen box', async ({
    page,
  }) => {
    test.setTimeout(180_000);
    await openStable(
      page,
      makeSave({
        horses: { 1: { name: 'Blitz' }, 3: { name: 'Sturm' } },
        selectedBox: 3,
        metBoxes: [3],
      }),
    );
    await viewIs(page, 'help');
    await gotIt(page);
    await viewAndBox(page, 'aisle', 3);
  });

  for (const entry of ['toStable', 'courseBack']) {
    test(`H3: entry ${entry}: the tips, then the close view of the chosen horse`, async ({
      page,
    }) => {
      test.setTimeout(180_000);
      await openMenu(
        page,
        makeSave({
          horses: { 1: { name: 'Blitz' }, 3: { name: 'Sturm' } },
          selectedBox: 3,
          metBoxes: [3],
        }),
      );
      await page.evaluate((e) => window.__zhfTest.go('stable', { entry: e }), entry);
      await viewIs(page, 'help');
      await expect(page.locator('[data-help-section="stable"]')).toBeVisible();
      await gotIt(page);
      await viewAndBox(page, 'close', 3);
    });
  }

  test('H4: with a pending move-in the tips come first, then the move-in, then the editor', async ({
    page,
  }) => {
    test.setTimeout(420_000);
    await recordViews(page);
    await openStable(page, makeSave({ metBoxes: [2] }));
    await viewIs(page, 'help');
    await settled(page);
    expect(await views(page)).not.toContain('moveIn');
    await gotIt(page);
    await viewIs(page, 'editor');
    await settled(page);
    await page.locator('[data-stable-button="editorContinue"]').click();
    await viewAndBox(page, 'aisle', 1);
    const seen = await views(page);
    expect(seen.indexOf('help')).toBeGreaterThanOrEqual(0);
    expect(seen.indexOf('moveIn')).toBeGreaterThan(seen.indexOf('help'));
    expect(seen.indexOf('editor')).toBeGreaterThan(seen.indexOf('moveIn'));
    // H10: no "?" at any sampled moment of the move-in
    const helpDuring = await moveInHelp(page);
    expect(helpDuring.length).toBeGreaterThan(0);
    expect(helpDuring.every((shown) => shown === false)).toBe(true);
  });

  test('H5: a reload before "Got it" shows it again; after it never again (flag kept apart)', async ({
    page,
  }) => {
    test.setTimeout(300_000);
    await recordViews(page);
    await openStable(page, makeSave());
    await viewIs(page, 'help');
    await page.reload();
    await page.locator('[data-screen="menu"]').waitFor();
    expect((await settings(page)).stableHelpSeen).toBe(false);
    await page.locator('[data-entry="stable"]').click();
    await viewIs(page, 'help');
    const riding = (await settings(page)).controlsHelpSeen;
    await gotIt(page);
    await viewAndBox(page, 'aisle', 1);
    expect(await settings(page)).toMatchObject({ stableHelpSeen: true, controlsHelpSeen: riding });
    await page.reload();
    await page.locator('[data-screen="menu"]').waitFor();
    await page.locator('[data-entry="stable"]').click();
    await viewAndBox(page, 'aisle', 1);
    expect(await views(page)).not.toContain('help');
  });

  test('H6: a save that closed the riding tips long ago sees the stable tips once', async ({
    page,
  }) => {
    test.setTimeout(180_000);
    await openGame(page, { save: NAMED });
    await page.locator('[data-screen="menu"]').waitFor();
    expect((await settings(page)).controlsHelpSeen).toBe(true);
    await page.locator('[data-entry="stable"]').click();
    await viewIs(page, 'help');
  });

  test('H14: closed in the main menu on "Stable": not by itself; on "Riding": still by itself', async ({
    page,
  }) => {
    test.setTimeout(300_000);
    await recordViews(page);
    await openMenu(page, makeSave());
    await page.locator('[data-entry="help"]').click();
    await page.locator('[data-name="helpSection"][data-value="stable"]').click();
    await page.locator('[data-action="help-done"]').click();
    await page.locator('[data-screen="menu"]').waitFor();
    await page.locator('[data-entry="stable"]').click();
    await viewAndBox(page, 'aisle', 1);
    expect(await views(page)).not.toContain('help');
  });

  test('H14: closed in the main menu on "Riding": the stable tips still come by themselves', async ({
    page,
  }) => {
    test.setTimeout(240_000);
    await openMenu(page, makeSave());
    await page.locator('[data-entry="help"]').click();
    await page.locator('[data-action="help-done"]').click();
    await page.locator('[data-screen="menu"]').waitFor();
    expect(await settings(page)).toMatchObject({ stableHelpSeen: false, controlsHelpSeen: true });
    await page.locator('[data-entry="stable"]').click();
    await viewIs(page, 'help');
  });
});

// --- the "?" button (H8-H13, H15) ---------------------------------------------------------------------

test.describe('the "?" button', () => {
  test('H8, H15: in the aisle and the close view; "Got it" returns to the same view and box', async ({
    page,
  }) => {
    test.setTimeout(420_000);
    const watch = watchPage(page);
    await openStable(page, makeSave({ ...NEEDY, seen: false }));
    await viewIs(page, 'help');
    await gotIt(page);
    await viewAndBox(page, 'aisle', 1);
    const riding = (await settings(page)).controlsHelpSeen;
    await expect(page.locator('[data-slot="help"]')).toBeVisible();
    for (const [view, box] of [
      ['aisle', 1],
      ['close', 1],
      ['aisle', 2],
      ['close', 3],
    ]) {
      if (view === 'aisle') {
        if ((await snap(page)).view !== 'aisle') {
          await press(page, 'back');
          await viewIs(page, 'aisle');
        }
        await walkTo(page, box);
      } else {
        await walkTo(page, box);
        await page.keyboard.press('Enter');
        await viewAndBox(page, 'close', box);
      }
      let s = await snap(page);
      expect(ids(s), `${view} ${box}`).toContain('help');
      const rect = s.buttons.find((b) => b.id === 'help').rect;
      expect(rect.width).toBeGreaterThanOrEqual(44);
      expect(rect.height).toBeGreaterThanOrEqual(44);
      await expectHelpButtonFree(page, s, rect);
      await press(page, 'help');
      await viewIs(page, 'help');
      await expect(page.locator('[data-help-section="stable"]')).toBeVisible();
      await expect(page.locator('[data-name="helpSection"]')).toHaveCount(0);
      await gotIt(page);
      await viewAndBox(page, view, box);
      s = await snap(page);
      expect(ids(s)).toContain('help');
      expect(await settings(page)).toMatchObject({
        stableHelpSeen: true,
        controlsHelpSeen: riding,
      });
    }
    expect(watch.errors).toEqual([]);
  });

  test('H9, H10: no "?" while a selection is open, none in the editor and the ride choice', async ({
    page,
  }) => {
    test.setTimeout(600_000);
    await openClose(page, makeSave({ ...NEEDY, seen: true }));
    expect(ids(await snap(page))).toContain('help');
    for (const name of ['feed', 'groom', 'box', 'afterRide']) {
      await press(page, name);
      await selectionIs(page, name);
      await settled(page);
      expect(ids(await snap(page)), name).not.toContain('help');
      await expect(page.locator('[data-slot="help"]')).toBeHidden();
      await press(page, 'back');
      await selectionIs(page, null);
      await settled(page);
      expect(ids(await snap(page)), `after ${name}`).toContain('help');
      await expect(page.locator('[data-slot="help"]')).toBeVisible();
    }
    // H10: the editor and the ride choice
    await press(page, 'looks');
    await viewIs(page, 'editor');
    expect(ids(await snap(page))).not.toContain('help');
    await page.keyboard.press('Escape');
    await viewIs(page, 'close');
    await settled(page);
    await press(page, 'ride');
    await viewIs(page, 'rideChoice');
    await settled(page);
    expect(ids(await snap(page))).not.toContain('help');
  });

  for (const kind of ['dryWalk', 'wash']) {
    test(`H9: no "?" while the run "${kind}" goes on, it is back after the run`, async ({
      page,
    }) => {
      test.setTimeout(420_000);
      await openClose(page, makeSave({ ...NEEDY, seen: true }));
      await press(page, 'afterRide');
      await selectionIs(page, 'afterRide');
      await settled(page);
      await press(page, kind);
      await runIs(page, kind);
      expect(ids(await snap(page)), kind).not.toContain('help');
      await expect(page.locator('[data-slot="help"]')).toBeHidden();
      await runIs(page, null);
      await settled(page);
      const s = await snap(page);
      expect(s.selection).toBe(null);
      expect(ids(s), `after ${kind}`).toContain('help');
      await expect(page.locator('[data-slot="help"]')).toBeVisible();
    });
  }

  test('H11: a move-in that is due is not started by the "?" and "Got it", only by the aisle', async ({
    page,
  }) => {
    test.setTimeout(420_000);
    await recordViews(page);
    // one more care step makes box 7 move in (thirst of the horse of box 1)
    await openStable(
      page,
      makeSave({
        horses: {
          1: { name: 'Blitz', needs: { thirst: true } },
          3: { name: 'Sturm', size: 'pony' },
        },
        metBoxes: [3],
        caredCount: 4,
        seen: true,
      }),
    );
    await viewAndBox(page, 'aisle', 1);
    await page.keyboard.press('Enter');
    await viewAndBox(page, 'close', 1);
    await press(page, 'feed');
    await selectionIs(page, 'feed');
    await settled(page);
    await press(page, 'water');
    const trough = (await snap(page)).anchors.trough;
    await page.mouse.move(trough.x, trough.y);
    await page.mouse.down();
    await page.mouse.up();
    await expect.poll(async () => (await stored(page)).metBoxes).toContain(7);
    await press(page, 'back');
    await selectionIs(page, null);
    await settled(page);
    await press(page, 'help');
    await viewIs(page, 'help');
    await gotIt(page);
    await viewAndBox(page, 'close', 1);
    expect(await views(page)).not.toContain('moveIn');
    // leaving the close view for the aisle: now the horse of box 7 moves in
    await press(page, 'back');
    await viewAndBox(page, 'editor', 7);
    expect(await views(page)).toContain('moveIn');
  });

  test('H13: the flag stays when the progress is deleted', async ({ page }) => {
    test.setTimeout(240_000);
    await recordViews(page);
    await openMenu(page, makeSave({ seen: true }));
    await page.locator('[data-entry="settings"]').click();
    await page.locator('[data-action="reset"]').click();
    await page.locator('[data-action="reset-confirm"]').click();
    expect((await settings(page)).stableHelpSeen).toBe(true);
    await page.locator('[data-action="back"]').click();
    await page.locator('[data-screen="menu"]').waitFor();
    await page.locator('[data-entry="stable"]').click();
    await viewAndBox(page, 'aisle', 1);
    expect(await views(page)).not.toContain('help');
    expect(await stored(page)).toBeTruthy();
  });

  test('H12: the tips opened with the "?" have the stable ambience, no music', async ({ page }) => {
    test.setTimeout(240_000);
    await openClose(page, makeSave({ seen: true }));
    await press(page, 'help');
    await viewIs(page, 'help');
    await expect.poll(async () => (await audioState(page)).ambience).toBe('stable');
    await expect.poll(async () => (await audioState(page)).ambiencePlaying).toBe(true);
    expect((await audioState(page)).musicPlaying).toBe(false);
    await gotIt(page);
    await viewIs(page, 'close');
  });
});

/** The "?" is not covered, does not touch another button, the name, the needs or a body spot. */
async function expectHelpButtonFree(page, s, rect) {
  const inside = (p) =>
    Boolean(p) &&
    p.x >= rect.x &&
    p.x <= rect.x + rect.width &&
    p.y >= rect.y &&
    p.y <= rect.y + rect.height;
  const overlap = (a, b) =>
    a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;
  for (const other of s.buttons.filter((b) => b.id !== 'help')) {
    expect(overlap(rect, other.rect), `"?" and ${other.id}`).toBe(false);
  }
  const boxes = await page.evaluate(() =>
    [...document.querySelectorAll('.stable-name:not([hidden]), .stable-needs:not([hidden])')].map(
      (el) => {
        const r = el.getBoundingClientRect();
        return { x: r.x, y: r.y, width: r.width, height: r.height };
      },
    ),
  );
  for (const box of boxes) expect(overlap(rect, box), 'name or needs').toBe(false);
  for (const [name, p] of Object.entries(s.spots ?? {}))
    expect(inside(p), `spot ${name}`).toBe(false);
  for (const key of ['mouth', 'trough', 'manger', 'bedding', 'door']) {
    expect(inside(s.anchors?.[key]), `anchor ${key}`).toBe(false);
  }
  for (const corner of s.anchors?.board ?? []) expect(inside(corner), 'board corner').toBe(false);
  const hit = await page.evaluate(
    (r) =>
      document
        .elementFromPoint(r.x + r.width / 2, r.y + r.height / 2)
        ?.closest('[data-stable-button]')?.dataset.stableButton,
    rect,
  );
  expect(hit).toBe('help');
}

// --- the phone (H16, tag @variant: only in CI) ---------------------------------------------------------

test.describe('the phone window', { tag: '@variant' }, () => {
  test.use({ viewport: { width: 568, height: 320 }, hasTouch: true });

  test('H16: the "?" and the tips fit into the window (aisle, close view, help)', async ({
    page,
  }) => {
    test.setTimeout(420_000);
    await openStable(page, makeSave({ ...NEEDY, seen: false }));
    await viewIs(page, 'help');
    await settled(page);
    await expectControls(page);
    await gotIt(page);
    await viewAndBox(page, 'aisle', 1);
    for (const [view, box] of [
      ['aisle', 1],
      ['close', 1],
      ['close', 3],
    ]) {
      if ((await snap(page)).view !== 'aisle') {
        await press(page, 'back');
        await viewIs(page, 'aisle');
      }
      await walkTo(page, box);
      if (view === 'close') {
        await page.keyboard.press('Enter');
        await viewAndBox(page, 'close', box);
      }
      const s = await snap(page);
      const rect = s.buttons.find((b) => b.id === 'help').rect;
      expect(rect.width).toBeGreaterThanOrEqual(44);
      expect(rect.height).toBeGreaterThanOrEqual(44);
      await expectHelpButtonFree(page, s, rect);
    }
    await press(page, 'help');
    await viewIs(page, 'help');
    await expectControls(page);
  });
});
