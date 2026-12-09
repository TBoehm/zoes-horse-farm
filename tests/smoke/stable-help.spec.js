// STA-023 in the browser (docs/specs/pferdestall/STA-023-stall-tipps.md): the section "Stable" of
// the controls help. It shows by itself when the stable opens as long as `stableHelpSeen` is false
// (before the move-ins and the target of the entry), it is reachable with the "?" button in the
// aisle and the close view (not while a selection or a run is open), "Got it" is the only way out,
// and the flag of the section is kept apart from the one of the riding tips. Tests read the screen
// through `__zhfTest.stable()` and wait for states (`view`, `box`, `settled`), never for fixed
// times (the game clock of a slow runner lags the wall clock). Chromium only (WebGL). The tablet
// (1024 x 768) is the target device; 568 x 320 (tag @variant, CI only) is the phone that must work.
//
// Only what no unit test can prove stays here (CLAUDE.md, "Browser-Tests sind die Ausnahme"):
// real layout and sizes, real keys, the real touch device, the "?" against the projected 3D spots,
// a real reload and the way across screens. Rows, texts, languages, the flow of entries, move-ins
// and flags are unit tested: help-panel.test.js, stable-help.test.js, stable-flow.test.js,
// stable-hud.test.js, controls-help.test.js, stable-save.test.js, settings-service.test.js.
import { expect, test } from '@playwright/test';
import { openGame, storeSection, watchPage } from './helpers.js';

test.skip(({ browserName }) => browserName !== 'chromium', 'WebGL');
test.use({ viewport: { width: 1024, height: 768 } });

const WAIT = { polling: 100, timeout: 240_000 };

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
const press = (page, id) => page.locator(`[data-stable-button="${id}"]`).click();
const ids = (s) => s.buttons.map((b) => b.id);
const settings = (page) => storeSection(page, 'settings');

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
    setInterval(() => {
      const view = window.__zhfTest?.stable?.()?.view;
      if (view && window.__views[window.__views.length - 1] !== view) window.__views.push(view);
    }, 40);
  });
const views = (page) => page.evaluate(() => window.__views);

const modeOptions = (page) =>
  page
    .locator('[data-name="helpMode"]')
    .evaluateAll((nodes) =>
      Object.fromEntries(nodes.map((n) => [n.dataset.value, n.getAttribute('aria-checked')])),
    );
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
  // Why not a unit test: sizes, position, hit test and computed colours of the controls at
  // 1024 x 768, and the real keys. The rows, texts, languages, the switch, the flag and the
  // ambience: help-panel.test.js, stable-help.test.js, stable-flow.test.js, audio-wiring.test.js.
  test('H1, H7, H15: the tips open by themselves; the controls fit; no key leaves the view', async ({
    page,
  }) => {
    test.setTimeout(240_000);
    const watch = watchPage(page);
    await openStable(page, makeSave({ lang: 'en' }));
    await viewIs(page, 'help');
    await settled(page);
    await expect(page.locator('[data-help-section="stable"]')).toBeVisible();
    await expectControls(page);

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
    expect(watch.errors).toEqual([]);
  });

  test.describe('with touch', () => {
    test.use({ hasTouch: true, isMobile: true });
    // Why not a unit test: the browser reports the real touch device (hasTouch, isMobile) that
    // sets the input mode. The touch texts: help-panel.test.js; the preselection from the input:
    // stable-help.test.js.
    test('H2: touch is preselected on a touch device', async ({ page }) => {
      test.setTimeout(180_000);
      await openStable(page, makeSave({ lang: 'en' }));
      await viewIs(page, 'help');
      expect(await modeOptions(page)).toEqual({ keyboard: 'false', touch: 'true' });
    });
  });
});

// --- by itself, with the three entries (H3, H4, H5, H6, H14) -----------------------------------------

test.describe('by itself when the stable opens', () => {
  // Why not a unit test: a real page reload with the flag in the real localStorage. The flag logic
  // and its independence of the riding tips: stable-help.test.js and settings-service.test.js.
  test('H5: a reload before "Got it" shows it again; after it never again', async ({ page }) => {
    test.setTimeout(300_000);
    await recordViews(page);
    await openStable(page, makeSave());
    await viewIs(page, 'help');
    await page.reload();
    await page.locator('[data-screen="menu"]').waitFor();
    expect((await settings(page)).stableHelpSeen).toBe(false);
    await page.locator('[data-entry="stable"]').click();
    await viewIs(page, 'help');
    await gotIt(page);
    await viewAndBox(page, 'aisle', 1);
    expect((await settings(page)).stableHelpSeen).toBe(true);
    await page.reload();
    await page.locator('[data-screen="menu"]').waitFor();
    await page.locator('[data-entry="stable"]').click();
    await viewAndBox(page, 'aisle', 1);
    expect(await views(page)).not.toContain('help');
  });
});

// --- the "?" button (H8-H13, H15) ---------------------------------------------------------------------

test.describe('the "?" button', () => {
  // Why not a unit test: the "?" against the projected 3D anchors and the real layout, and one
  // real press -> tips -> "Got it" cycle through the stable screen's wiring. The flow, the flags
  // and the hud plan: stable-flow.test.js, stable-help.test.js, stable-hud.test.js.
  test('H8, H15: the "?" in the aisle and the close view is free; "Got it" returns to the same view and box', async ({
    page,
  }) => {
    test.setTimeout(420_000);
    const watch = watchPage(page);
    await openStable(page, makeSave({ ...NEEDY, seen: true }));
    await viewAndBox(page, 'aisle', 1);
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
      // one real cycle is enough (the others are unit tested): press "?", "Got it", same view
      if (view === 'close' && box === 3) {
        await press(page, 'help');
        await viewIs(page, 'help');
        await expect(page.locator('[data-help-section="stable"]')).toBeVisible();
        await gotIt(page);
        await viewAndBox(page, view, box);
        s = await snap(page);
        expect(ids(s)).toContain('help');
      }
    }
    expect(watch.errors).toEqual([]);
  });

  // Why not a unit test: no `[hidden]` rule protects the slots of the stable, so only the computed
  // CSS shows whether the "?" is really gone. That it is not in the plan for any selection, run,
  // editor or ride choice: stable-hud.test.js.
  test('H9: the "?" is hidden by CSS while a selection is open and visible again after "Back"', async ({
    page,
  }) => {
    test.setTimeout(300_000);
    await openClose(page, makeSave({ ...NEEDY, seen: true }));
    await expect(page.locator('[data-slot="help"]')).toBeVisible();
    await press(page, 'feed');
    await selectionIs(page, 'feed');
    await settled(page);
    await expect(page.locator('[data-slot="help"]')).toBeHidden();
    await press(page, 'back');
    await selectionIs(page, null);
    await settled(page);
    await expect(page.locator('[data-slot="help"]')).toBeVisible();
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

  // Why not a unit test: real phone layout with touch, hit tests and the projected 3D anchors.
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
