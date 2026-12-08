// STA-019 in the browser: grooming with six tools (docs/specs/pferdestall/STA-019-putzen.md). The
// tests read the screen through `__zhfTest.stable()` and `__zhfTest.store('stable')` and wait for
// `settled`; the only fixed waits are the short gaps between two taps, the polls until a lifted
// hoof stands still and the polls of the symbol while the game strokes. Chromium only
// (WebGL, CDP touch). The tablet (1024 x 768, touch) is the target device; 568 x 320 is the phone
// that must keep working. The pure parts (states of the buttons, strokes of a tap, rule of the
// hoof, duration) are unit-tested in selections/groom.test.js.
import { expect, test } from '@playwright/test';
import { TUNING } from '../../src/domain/sim/tuning.js';
import { SPOTS, TOOL_SPOTS, TOOLS } from '../../src/domain/stable/grooming.js';
import { freshGrooming } from '../../src/domain/stable/horse-record.js';
import strings from '../../src/adapters/ui/i18n/stable.js';
import { createFinger, openGame, sfxCounts, storeSection, watchPage } from './helpers.js';

/**
 * Records in the page, for every press, whether the symbol of the game still strokes (`ghostBusy`)
 * before the game handles the press (capture phase) and after it did (bubble phase on the window,
 * which comes last). Both are read inside the same event, so the delay of the test's own calls never
 * counts. Read the record with `window.__zhfPresses`.
 */
const watchPresses = (page) =>
  page.evaluate(() => {
    const log = [];
    window.__zhfPresses = log;
    const busy = () => window.__zhfTest.stable().ghostBusy;
    window.addEventListener('pointerdown', () => log.push({ before: busy(), after: null }), true);
    window.addEventListener('pointerdown', () => (log[log.length - 1].after = busy()));
  });

test.skip(({ browserName }) => browserName !== 'chromium', 'WebGL, CDP touch');

const WAIT = { polling: 100, timeout: 150_000 };
const STROKES = TUNING.stable.strokesPerSpot;
const PAIRS = TOOLS.flatMap((tool) => TOOL_SPOTS[tool].map((spot) => ({ tool, spot })));
const DUST_BUBBLES = /dust flies|Shiny here already|coat shines/;

/** The progress with every pair done except the given pairs ("tool:spot") at 0 strokes. */
const allDoneExcept = (open = []) =>
  Object.fromEntries(
    TOOLS.map((tool) => [
      tool,
      Object.fromEntries(
        TOOL_SPOTS[tool].map((spot) => [spot, open.includes(`${tool}:${spot}`) ? 0 : STROKES]),
      ),
    ]),
  );

/**
 * Box 1 "Blitz" with the given progress (`grooming`: an object or null for a clean horse), box 3 a
 * pony that is not groomed at all. Only grooming is open unless `needs` says more; the display
 * values keep the game at the slowest software rendering of the container fair.
 */
function saveOf({ grooming = freshGrooming(), needs = {}, blanket = false, settings = {} } = {}) {
  return {
    version: 2,
    stable: {
      horses: {
        1: {
          name: 'Blitz',
          coat: 'bay',
          marking: 'star',
          blanket,
          needs: { hunger: false, thirst: false, sweaty: false, ...needs, grooming },
        },
        3: {
          name: 'Sturm',
          size: 'pony',
          needs: { hunger: false, thirst: false, sweaty: false, grooming: freshGrooming() },
        },
      },
      selectedBox: 1,
      caredCount: 0,
      metBoxes: [3],
      nameAnswered: true,
    },
    settings: {
      lang: 'en',
      stableHelpSeen: true,
      graphicsAuto: false,
      graphicsLevel: 'low',
      ...settings,
    },
  };
}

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
const btn = (page, id) => page.locator(`[data-stable-button="${id}"]`);
const ghost = (page) => page.locator('.stable-ghost');
const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const sfx = async (page, name) => (await sfxCounts(page))[name] ?? 0;
const centreOf = (box) => ({ x: box.x + box.width / 2, y: box.y + box.height / 2 });
const ghostCentre = async (page) => centreOf(await ghost(page).boundingBox());
const button = (s, id) => s.buttons.find((b) => b.id === id);
const horseOf = async (page, box = 1) => (await snap(page)).horses.find((h) => h.box === box);
const stored = async (page, box = 1) => (await storeSection(page, 'stable')).horses[box];
/** The strokes saved for a pair (all done counts as the full number; a clean horse is done). */
const strokesOf = async (page, tool, spot, box = 1) => {
  const grooming = (await stored(page, box)).needs.grooming;
  return grooming === null ? STROKES : (grooming[tool]?.[spot] ?? 0);
};
const overlaps = (a, b) =>
  a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;
/** The distance between two rects (0 when they touch or overlap). */
const rectGap = (a, b) =>
  Math.hypot(
    Math.max(0, a.x - (b.x + b.width), b.x - (a.x + a.width)),
    Math.max(0, a.y - (b.y + b.height), b.y - (a.y + a.height)),
  );
const contains = (rect, p) =>
  p.x >= rect.x && p.x <= rect.x + rect.width && p.y >= rect.y && p.y <= rect.y + rect.height;
const inWindow = (rect, width, height) =>
  rect.x >= -0.5 &&
  rect.y >= -0.5 &&
  rect.x + rect.width <= width + 0.5 &&
  rect.y + rect.height <= height + 0.5;
const marks = (page) =>
  page.locator('.stable-slot-strip [data-stable-button]').evaluateAll((els) =>
    Object.fromEntries(
      els.map((el) => [
        el.dataset.stableButton,
        {
          pressed: el.getAttribute('aria-pressed'),
          suggested: el.dataset.suggested,
          done: el.dataset.done,
        },
      ]),
    ),
  );

async function openStable(page, save = saveOf()) {
  await openGame(page, { save, lang: 'en' });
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

async function openGroom(page) {
  await press(page, 'groom');
  await selectionIs(page, 'groom');
  await settled(page);
}

async function startGroom(page, save) {
  await openStable(page, save);
  await openClose(page);
  await openGroom(page);
}

async function chooseTool(page, tool) {
  await press(page, tool);
  await heldIs(page, tool);
}

const spotAt = async (page, spot) => {
  const p = (await snap(page)).spots[spot];
  expect(p, `${spot} is in view`).not.toBeNull();
  return p;
};
/** Polls until the spot stops moving (two equal reads in a row), e.g. a hoof that finishes rising. */
const spotStill = async (page, spot) => {
  let last = await spotAt(page, spot);
  for (let i = 0; i < 40; i++) {
    await wait(100);
    const now = await spotAt(page, spot);
    if (Math.hypot(now.x - last.x, now.y - last.y) < 0.5) return now;
    last = now;
  }
  throw new Error(`the spot ${spot} never stood still`);
};

/** A tap with the mouse on the spot (a fresh point: the tail swings, a lifted hoof moves). */
async function tapSpot(page, spot) {
  const p = await spotAt(page, spot);
  await page.mouse.click(p.x, p.y);
}

/** The path (CSS px) of one stroke: the touch slop of the stage times the tuned share. */
const strokeLength = (page) =>
  page.evaluate((share) => {
    const r = document.querySelector('.stable-stage').getBoundingClientRect();
    return share * Math.min(r.width, r.height);
  }, TUNING.stable.strokeMinTravel);

const AMPLITUDE = 8;
/** The points of a wipe over `p` that is `strokes` strokes and half a stroke long. */
async function wipePoints(page, p, strokes) {
  const length = await strokeLength(page);
  const count = Math.max(
    2,
    Math.round(((strokes + 0.5) * length - AMPLITUDE) / (2 * AMPLITUDE)) + 1,
  );
  return Array.from({ length: count }, (_, i) => ({
    x: p.x + (i % 2 === 0 ? AMPLITUDE : -AMPLITUDE),
    y: p.y,
  }));
}

/** Wipes with the pressed mouse over `p`; counts `strokes` strokes of the gesture. */
async function wipe(page, p, strokes = 1) {
  const points = await wipePoints(page, p, strokes);
  await page.mouse.move(p.x, p.y);
  await page.mouse.down();
  for (const q of points) await page.mouse.move(q.x, q.y);
  await page.mouse.up();
}

/** Wipes with a finger over `p` after the finger went down at `from` (a button or the picture). */
async function fingerWipe(page, finger, from, p, strokes = 1) {
  const points = await wipePoints(page, p, strokes);
  await finger.down(from.x, from.y);
  for (let i = 1; i <= 8; i++) {
    await finger.move(from.x + ((p.x - from.x) * i) / 8, from.y + ((p.y - from.y) * i) / 8);
  }
  for (const q of points) await finger.move(q.x, q.y);
  await finger.up();
}

/** Wipes over the spot until the save has `want` strokes there (a miss is tried again, then clicked). */
async function wipeUntil(page, tool, spot, want = STROKES) {
  for (let attempt = 0; attempt < 6; attempt++) {
    const have = await strokesOf(page, tool, spot);
    if (have >= want) return;
    // a thin or half hidden spot (the far leg) may not take a wipe: a click does the whole spot
    if (attempt >= 2) await tapSpot(page, spot);
    else await wipe(page, await spotAt(page, spot), want - have);
  }
  expect(await strokesOf(page, tool, spot), `${tool} on ${spot}`).toBeGreaterThanOrEqual(want);
}

const noScrollOrZoom = (page) =>
  page.evaluate(() => ({
    x: window.scrollX,
    y: window.scrollY,
    scale: window.visualViewport.scale,
    selected: String(window.getSelection()),
  }));

// --- tablet ------------------------------------------------------------------------------------

test.describe('grooming on the tablet', () => {
  test.use({ viewport: { width: 1024, height: 768 }, hasTouch: true });

  test('buttons: available, in order, nothing chosen, the suggestion, sizes, back and Esc, texts', async ({
    page,
  }) => {
    test.setTimeout(240_000);
    const watch = watchPage(page);
    await openStable(page);
    await openClose(page);
    let s = await snap(page);
    expect(button(s, 'groom').disabled, 'groom is available').toBe(false);
    await expect(btn(page, 'groom')).toHaveAttribute('aria-disabled', 'false');
    expect(
      await btn(page, 'groom').evaluate((node) => getComputedStyle(node).borderTopStyle),
    ).not.toBe('dashed');
    await openGroom(page);
    s = await snap(page);
    expect(s.held, 'opening chooses nothing').toBe('hand');
    const byPlace = (a, b) => a.rect.y - b.rect.y || a.rect.x - b.rect.x;
    expect(
      s.buttons
        .filter((b) => TOOLS.includes(b.id))
        .sort(byPlace)
        .map((b) => b.id),
      'the tools sit in the order of TOOLS',
    ).toEqual(TOOLS);
    let state = await marks(page);
    expect(Object.keys(state)).toEqual(expect.arrayContaining(TOOLS));
    for (const tool of TOOLS) {
      expect(state[tool].pressed, `${tool} not pressed`).toBe('false');
      expect(state[tool].done, `${tool} not done`).toBe('false');
      expect(state[tool].suggested, `${tool} suggested`).toBe(tool === 'curry' ? 'true' : 'false');
    }
    // sizes: six tools of at least 64 x 64 with room between them, "Back" at least 44 x 44
    const tools = s.buttons.filter((b) => TOOLS.includes(b.id));
    for (const b of tools) {
      expect(b.rect.width, b.id).toBeGreaterThanOrEqual(64);
      expect(b.rect.height, b.id).toBeGreaterThanOrEqual(64);
    }
    for (let i = 0; i < s.buttons.length; i++) {
      for (let j = i + 1; j < s.buttons.length; j++) {
        expect(
          overlaps(s.buttons[i].rect, s.buttons[j].rect),
          `${s.buttons[i].id} / ${s.buttons[j].id}`,
        ).toBe(false);
        expect(
          rectGap(s.buttons[i].rect, s.buttons[j].rect),
          `${s.buttons[i].id} / ${s.buttons[j].id} do not touch`,
        ).toBeGreaterThan(0);
      }
    }
    expect(button(s, 'back').rect.width).toBeGreaterThanOrEqual(44);
    expect(button(s, 'back').rect.height).toBeGreaterThanOrEqual(44);
    // a tap chooses; the mark stays; the suggestion does not move with the choice
    await chooseTool(page, 'dandy');
    await settled(page);
    state = await marks(page);
    expect(Object.entries(state).filter(([, v]) => v.pressed === 'true')).toEqual([
      ['dandy', expect.any(Object)],
    ]);
    expect(state.curry.suggested).toBe('true');
    // the label never changes with the state; the texts follow the language
    for (const [lang, key] of [
      ['en', 'en'],
      ['de', 'de'],
      ['en', 'en'],
    ]) {
      await page.evaluate((l) => window.__zhfTest.setLanguage(l), lang);
      for (const tool of TOOLS) {
        await expect(btn(page, tool)).toHaveText(strings[key][`stable.item.${tool}`]);
      }
    }
    // "Back" and Esc close the selection and put the hand back
    await press(page, 'back');
    await selectionIs(page, null);
    expect((await snap(page)).held).toBe('hand');
    await openGroom(page);
    await chooseTool(page, 'body');
    await page.keyboard.press('Escape');
    await selectionIs(page, null);
    expect((await snap(page)).held).toBe('hand');
    expect(watch.errors).toEqual([]);
  });

  test('assignment: a tool only works on its own spots; the suggestion moves; a tool is done after all its spots', async ({
    page,
  }) => {
    test.setTimeout(300_000);
    const watch = watchPage(page);
    await startGroom(page);
    const before = JSON.stringify((await stored(page)).needs.grooming);
    for (const tool of TOOLS) {
      await chooseTool(page, tool);
      for (const spot of SPOTS.filter((name) => !TOOL_SPOTS[tool].includes(name))) {
        // the point is read again until it stands still, so that a horse that still moves (tail,
        // head, a hoof coming down) under a slow frame rate never has another spot under the tap
        const p = await spotStill(page, spot);
        await page.mouse.click(p.x, p.y);
      }
    }
    await settled(page);
    expect(
      JSON.stringify((await stored(page)).needs.grooming),
      'foreign spots change nothing',
    ).toBe(before);
    // an own spot is done at once; the tool is done only after its last spot
    for (const tool of TOOLS) {
      await chooseTool(page, tool);
      const spots = TOOL_SPOTS[tool];
      for (const [i, spot] of spots.entries()) {
        await tapSpot(page, spot);
        await settled(page);
        expect(await strokesOf(page, tool, spot), `${tool} on ${spot}`).toBe(STROKES);
        const last = i === spots.length - 1;
        expect((await marks(page))[tool].done, `${tool} after ${spot}`).toBe(String(last));
      }
      const next = TOOLS[TOOLS.indexOf(tool) + 1];
      const state = await marks(page);
      for (const id of TOOLS) {
        expect(state[id].suggested, `${tool} done: ${id} suggested`).toBe(String(id === next));
      }
      expect((await snap(page)).held, 'the tool stays chosen').toBe(tool);
    }
    expect(watch.errors).toEqual([]);
  });

  test('a free order: the hoof pick first saves the progress and answers with dust, done or shine', async ({
    page,
  }) => {
    test.setTimeout(240_000);
    const watch = watchPage(page);
    await startGroom(page);
    await chooseTool(page, 'hoofPick');
    await tapSpot(page, 'hoofFL');
    await expect(page.locator('.stable-bubble')).toHaveText(DUST_BUBBLES);
    await settled(page);
    expect(await strokesOf(page, 'hoofPick', 'hoofFL')).toBe(STROKES);
    expect((await marks(page)).curry.suggested, 'the suggestion stays the first tool').toBe('true');
    expect(watch.errors).toEqual([]);
  });

  test('a tap does the whole spot at once, the symbol strokes, a new tap jumps there at once', async ({
    page,
  }) => {
    test.setTimeout(240_000);
    const watch = watchPage(page);
    await startGroom(page);
    await chooseTool(page, 'curry');
    const reach = 0.06 * 768 + 4;
    const first = await spotAt(page, 'neckShoulder');
    await page.mouse.click(first.x, first.y);
    expect(await strokesOf(page, 'curry', 'neckShoulder'), 'done at once').toBe(STROKES);
    expect((await snap(page)).settled, 'the symbol is still stroking').toBe(false);
    await ghost(page).waitFor({ state: 'visible' });
    const near = await ghostCentre(page);
    expect(Math.hypot(near.x - first.x, near.y - first.y)).toBeLessThanOrEqual(reach);
    // a second tap 0.3 s later: both spots are done and the symbol is at the new place at once
    await wait(300);
    const second = await spotAt(page, 'croup');
    await page.mouse.click(second.x, second.y);
    expect(await strokesOf(page, 'curry', 'croup'), 'the second spot is done at once').toBe(
      STROKES,
    );
    expect(await strokesOf(page, 'curry', 'neckShoulder')).toBe(STROKES);
    const c = await ghostCentre(page);
    expect(Math.hypot(c.x - second.x, c.y - second.y)).toBeLessThanOrEqual(reach);
    await settled(page);
    expect(watch.errors).toEqual([]);
  });

  test('a tool change, a drag and "Back" end the strokes of the game at once; the spot stays done', async ({
    page,
  }) => {
    test.setTimeout(240_000);
    const watch = watchPage(page);
    await startGroom(page);
    await chooseTool(page, 'curry');
    const p = await spotAt(page, 'neckShoulder');
    for (const how of ['tool', 'drag', 'back']) {
      if (how === 'drag') {
        // the tap and the press are two touches of one finger that follow each other at once, so
        // that the strokes of the game surely still run at the press
        const finger = await createFinger(page);
        await watchPresses(page);
        await finger.down(p.x, p.y);
        await finger.up();
        await finger.down(p.x + 30, p.y + 30);
        const presses = await page.evaluate(() => window.__zhfPresses);
        expect(presses, 'a tap and a press').toHaveLength(2);
        expect(presses[1].before, 'drag: the game still strokes at the press').toBe(true);
        expect(presses[1].after, 'drag: the press ended the strokes of the game at once').toBe(
          false,
        );
        for (let i = 1; i <= 4; i++) await finger.move(p.x + 30 + i * 12, p.y + 30);
        await finger.up();
      } else {
        await page.touchscreen.tap(p.x, p.y);
        await ghost(page).waitFor({ state: 'visible' });
        if (how === 'tool') await btn(page, 'dandy').tap();
        else await btn(page, 'back').tap();
      }
      // a finger in the picture shows the symbol of the held item again, so only the other cases
      // check that it is gone
      if (how !== 'drag') {
        await expect(ghost(page), `${how}: the symbol is gone`).toBeHidden({ timeout: 700 });
      }
      await settled(page);
      expect(await strokesOf(page, 'curry', 'neckShoulder'), `${how}: stays done`).toBe(STROKES);
      if (how === 'back') break;
      await chooseTool(page, 'curry');
    }
    expect(watch.errors).toEqual([]);
  });

  test('strokes with the mouse: strokes are saved, dirt falls, brush and dust are heard, the 4th stroke finds it clean', async ({
    page,
  }) => {
    test.setTimeout(300_000);
    const watch = watchPage(page);
    await startGroom(page, saveOf({ grooming: allDoneExcept(['curry:croup', 'body:croup']) }));
    await chooseTool(page, 'curry');
    const dirt = (await horseOf(page)).dirt;
    expect(dirt, 'the croup is dirty').toBeGreaterThan(0.9);
    const brush = await sfx(page, 'brush');
    const dirtFall = await sfx(page, 'dirtFall');
    await wipe(page, await spotAt(page, 'croup'), 1);
    expect(await strokesOf(page, 'curry', 'croup'), 'one stroke is saved').toBe(1);
    await settled(page);
    expect((await horseOf(page)).dirt, 'the dirt sinks').toBeLessThan(dirt);
    expect(await sfx(page, 'brush')).toBeGreaterThan(brush);
    expect(await sfx(page, 'dirtFall')).toBeGreaterThan(dirtFall);
    // two more strokes make the spot done; the 4th finds nothing to do
    await wipe(page, await spotAt(page, 'croup'), 2);
    await settled(page);
    expect(await strokesOf(page, 'curry', 'croup')).toBe(STROKES);
    const fallen = await sfx(page, 'dirtFall');
    await wipe(page, await spotAt(page, 'croup'), 1);
    await expect(page.locator('.stable-bubble')).toHaveText('All clean here');
    await settled(page);
    expect(await strokesOf(page, 'curry', 'croup')).toBe(STROKES);
    expect(await sfx(page, 'dirtFall'), 'no new dust').toBe(fallen);
    expect(watch.errors).toEqual([]);
  });

  test('a drag from a button chooses the tool and strokes; with a finger nothing scrolls or zooms', async ({
    page,
  }) => {
    test.setTimeout(240_000);
    const watch = watchPage(page);
    await startGroom(page);
    // mouse: press on the button, drag into the picture
    const b = centreOf(await btn(page, 'curry').boundingBox());
    const p = await spotAt(page, 'backBelly');
    await page.mouse.move(b.x, b.y);
    await page.mouse.down();
    await page.mouse.move(p.x, p.y, { steps: 8 });
    expect((await snap(page)).held).toBe('curry');
    for (const q of await wipePoints(page, p, 1)) await page.mouse.move(q.x, q.y);
    await page.mouse.up();
    await settled(page);
    expect(await strokesOf(page, 'curry', 'backBelly')).toBeGreaterThanOrEqual(1);
    // a finger from the button of the body brush to the croup, then wiping in the picture
    const finger = await createFinger(page);
    const c = centreOf(await btn(page, 'body').boundingBox());
    await fingerWipe(page, finger, c, await spotAt(page, 'croup'), 1);
    await heldIs(page, 'body');
    await settled(page);
    expect(await strokesOf(page, 'body', 'croup')).toBeGreaterThanOrEqual(1);
    expect(await noScrollOrZoom(page)).toEqual({ x: 0, y: 0, scale: 1, selected: '' });
    // a finger wiping in the picture with the chosen tool
    const q = await spotAt(page, 'neckShoulder');
    await fingerWipe(page, finger, q, q, 1);
    await settled(page);
    expect(await strokesOf(page, 'body', 'neckShoulder')).toBeGreaterThanOrEqual(1);
    expect(await noScrollOrZoom(page)).toEqual({ x: 0, y: 0, scale: 1, selected: '' });
    expect(watch.errors).toEqual([]);
  });

  test('sound: nothing sounds muted, the sounds follow the volume', async ({ page }) => {
    test.setTimeout(240_000);
    const watch = watchPage(page);
    await startGroom(page, saveOf({ settings: { sfxMuted: true } }));
    await chooseTool(page, 'curry');
    await tapSpot(page, 'neckShoulder');
    await settled(page);
    expect(await strokesOf(page, 'curry', 'neckShoulder')).toBe(STROKES);
    expect(await sfx(page, 'brush'), 'muted: no brush').toBe(0);
    expect(await sfx(page, 'dirtFall'), 'muted: no dust').toBe(0);
    expect(watch.errors).toEqual([]);
  });

  test('sound: with the volume at 0.3 the brush and the falling dust are counted', async ({
    page,
  }) => {
    test.setTimeout(240_000);
    const watch = watchPage(page);
    await startGroom(page, saveOf({ settings: { sfxMuted: false, sfxVolume: 0.3 } }));
    await chooseTool(page, 'curry');
    await tapSpot(page, 'neckShoulder');
    await settled(page);
    expect(await sfx(page, 'brush')).toBeGreaterThan(0);
    expect(await sfx(page, 'dirtFall')).toBeGreaterThan(0);
    expect(watch.errors).toEqual([]);
  });

  test('the hoof: a stroke and a tap lift it, it stays up, another hoof, tool, "Back" and the aisle put it down', async ({
    page,
  }) => {
    test.setTimeout(300_000);
    const watch = watchPage(page);
    await startGroom(page);
    const hoof = async () => (await horseOf(page)).hoof;
    expect(await hoof()).toBeNull();
    await chooseTool(page, 'hoofPick');
    await wipe(page, await spotAt(page, 'hoofFL'), 1);
    await settled(page);
    expect(await hoof(), 'a stroke lifts the hoof').toBe('hoofFL');
    await spotStill(page, 'hoofFL'); // the hoof finishes rising before the next wipe aims at it
    // it stays up over more strokes and a pause
    await wipe(page, await spotAt(page, 'hoofFL'), 1);
    await settled(page);
    await spotStill(page, 'hoofFL');
    expect(await hoof()).toBe('hoofFL');
    // a tap on another hoof: the first one goes down, the other one is up
    await tapSpot(page, 'hoofHR');
    await settled(page);
    expect(await hoof(), 'a tap lifts the other hoof').toBe('hoofHR');
    // another tool puts it down
    await chooseTool(page, 'dandy');
    await settled(page);
    expect(await hoof()).toBeNull();
    // the hoof pick again: lift, then "Back" puts it down
    await chooseTool(page, 'hoofPick');
    await tapSpot(page, 'hoofFR');
    await settled(page);
    expect(await hoof()).toBe('hoofFR');
    await press(page, 'back');
    await selectionIs(page, null);
    await settled(page);
    expect(await hoof(), 'closing puts it down').toBeNull();
    // and leaving to the aisle after a lift
    await openGroom(page);
    await chooseTool(page, 'hoofPick');
    await tapSpot(page, 'hoofHL');
    await settled(page);
    expect(await hoof()).toBe('hoofHL');
    await press(page, 'back');
    await selectionIs(page, null);
    await press(page, 'back');
    await viewIs(page, 'aisle');
    await settled(page);
    expect(await hoof()).toBeNull();
    expect(watch.errors).toEqual([]);
  });

  test('the blanket: the curry comb takes it off with a stroke, the other tools leave it', async ({
    page,
  }) => {
    test.setTimeout(300_000);
    const watch = watchPage(page);
    await startGroom(page, saveOf({ blanket: true }));
    expect((await horseOf(page)).blanketVisible).toBe(true);
    const keeps = [
      ['dandy', 'legFL'],
      ['sponge', 'head'],
      ['comb', 'mane'],
      ['hoofPick', 'hoofFL'],
    ];
    for (const [tool, spot] of keeps) {
      await chooseTool(page, tool);
      await tapSpot(page, spot);
      await settled(page);
      expect(await strokesOf(page, tool, spot), `${tool} works`).toBe(STROKES);
      expect((await horseOf(page)).blanketVisible, `${tool} keeps the blanket`).toBe(true);
      expect((await stored(page)).blanket).toBe(true);
    }
    await chooseTool(page, 'curry');
    await wipe(page, await spotAt(page, 'neckShoulder'), 1);
    await settled(page);
    expect((await horseOf(page)).blanketVisible, 'a stroke of the curry comb').toBe(false);
    expect((await stored(page)).blanket).toBe(false);
    expect(watch.errors).toEqual([]);
  });

  for (const [how, save] of [
    ['a tap of the body brush', saveOf({ blanket: true })],
    ['a stroke of the body brush', saveOf({ blanket: true })],
    ['a tap of the body brush on a clean horse', saveOf({ grooming: null, blanket: true })],
  ]) {
    test(`the blanket: ${how} takes it off`, async ({ page }) => {
      test.setTimeout(300_000);
      const watch = watchPage(page);
      await startGroom(page, save);
      expect((await horseOf(page)).blanketVisible).toBe(true);
      await chooseTool(page, 'body');
      expect((await horseOf(page)).blanketVisible, 'choosing the tool is not enough').toBe(true);
      if (how.startsWith('a stroke')) await wipe(page, await spotAt(page, 'croup'), 1);
      else await tapSpot(page, 'croup');
      await settled(page);
      expect((await horseOf(page)).blanketVisible, how).toBe(false);
      expect((await stored(page)).blanket).toBe(false);
      expect(watch.errors).toEqual([]);
    });
  }

  test('the hoof pick: the symbol of the game follows the lifted hoof', async ({ page }) => {
    test.setTimeout(300_000);
    const watch = watchPage(page);
    await startGroom(page);
    await chooseTool(page, 'hoofPick');
    const reach = 0.06 * 768 + 4;
    const p = await spotAt(page, 'hoofFL');
    await page.touchscreen.tap(p.x, p.y);
    await ghost(page).waitFor({ state: 'visible' });
    await page.waitForFunction(
      () => window.__zhfTest.stable()?.horses.find((h) => h.box === 1)?.hoof === 'hoofFL',
      null,
      WAIT,
    );
    // the hoof lifts over some frames of the game clock, which can lag on a slow machine
    await expect
      .poll(async () => (await spotAt(page, 'hoofFL')).y, { ...WAIT, message: 'the hoof is up' })
      .toBeLessThan(p.y);
    let seen = 0;
    for (let i = 0; i < 4; i++) {
      await wait(150);
      const box = await ghost(page).boundingBox(); // null once the game has finished and hid it
      if (box === null) break;
      const c = centreOf(box);
      const at = await spotAt(page, 'hoofFL');
      expect(Math.hypot(c.x - at.x, c.y - at.y), 'the pick works at the hoof').toBeLessThanOrEqual(
        reach,
      );
      seen += 1;
    }
    expect(seen, 'the symbol was seen at work').toBeGreaterThan(0);
    await settled(page);
    expect(watch.errors).toEqual([]);
  });

  test('the hoof pick: a wipe in one go counts every stroke although the hoof lifts away', async ({
    page,
  }) => {
    test.setTimeout(300_000);
    const watch = watchPage(page);
    await startGroom(page);
    await chooseTool(page, 'hoofPick');
    await wipe(page, await spotAt(page, 'hoofFL'), STROKES);
    await settled(page);
    expect(await strokesOf(page, 'hoofPick', 'hoofFL'), 'one wipe, all strokes').toBe(STROKES);
    expect(watch.errors).toEqual([]);
  });

  test('a clean horse: every tool can be chosen, all are done, nothing is suggested, the answer is "all clean"', async ({
    page,
  }) => {
    test.setTimeout(300_000);
    const watch = watchPage(page);
    const needs = { hunger: true, thirst: true, sweaty: true };
    await startGroom(page, saveOf({ grooming: null, needs, blanket: true }));
    const before = (await stored(page)).needs;
    expect((await horseOf(page)).blanketVisible).toBe(true);
    const state = await marks(page);
    for (const tool of TOOLS) {
      expect(state[tool], tool).toMatchObject({ done: 'true', suggested: 'false' });
    }
    for (const tool of TOOLS) {
      await chooseTool(page, tool);
      expect((await marks(page))[tool].pressed).toBe('true');
      await tapSpot(page, TOOL_SPOTS[tool][0]);
      await expect(page.locator('.stable-bubble')).toHaveText('All clean here');
      await settled(page);
      if (tool === 'curry') {
        expect((await horseOf(page)).blanketVisible, 'the curry comb takes the blanket off').toBe(
          false,
        );
      }
    }
    expect((await stored(page)).needs, 'the needs are unchanged').toEqual(before);
    expect(watch.errors).toEqual([]);
  });

  test('the last need: the cared-for count rises once, the horse snorts and whinnies; the horse is clean', async ({
    page,
  }) => {
    test.setTimeout(300_000);
    const watch = watchPage(page);
    await startGroom(page, saveOf({ grooming: allDoneExcept(['comb:tail']) }));
    await chooseTool(page, 'comb');
    expect((await storeSection(page, 'stable')).caredCount).toBe(0);
    const snorts = await sfx(page, 'snort');
    const whinnies = await sfx(page, 'whinny');
    await tapSpot(page, 'tail');
    await settled(page);
    expect((await storeSection(page, 'stable')).caredCount).toBe(1);
    expect(await sfx(page, 'whinny')).toBeGreaterThan(whinnies);
    expect(await sfx(page, 'snort')).toBeGreaterThan(snorts);
    expect((await stored(page)).needs.grooming).toBeNull();
    expect((await horseOf(page)).dirt).toBe(0);
    await expect(page.locator('[data-need="grooming"]')).toHaveCount(0);
    expect(watch.errors).toEqual([]);
  });

  test('the whole job by tapping takes at most 60 seconds, the horse is clean at the end', async ({
    page,
  }) => {
    test.setTimeout(300_000);
    const watch = watchPage(page);
    await startGroom(page);
    await expect(page.locator('[data-need="grooming"]')).toHaveCount(1);
    expect((await horseOf(page)).dirt).toBeGreaterThan(0);
    // the budget is play time (game clock): on a slow machine (software WebGL in CI) the game clock
    // lags the wall clock and the test's own reads add wall time a child does not spend
    const playTime = async () => (await page.evaluate(() => window.__zhfTest.scene())).seconds;
    const start = await playTime();
    for (const tool of TOOLS) {
      await chooseTool(page, tool);
      const spots = TOOL_SPOTS[tool];
      for (const spot of spots) {
        if (tool === TOOLS[TOOLS.length - 1] && spot === spots[spots.length - 1]) {
          // five tools are done, the last one is open: the need stays
          await expect(page.locator('[data-need="grooming"]')).toHaveCount(1);
          expect((await stored(page)).needs.grooming).not.toBeNull();
        }
        await tapSpot(page, spot);
        await settled(page);
      }
    }
    const seconds = (await playTime()) - start;
    expect(seconds, 'seconds of play time of the whole job by tapping').toBeGreaterThan(0);
    expect(seconds, 'seconds of play time of the whole job by tapping').toBeLessThanOrEqual(60);
    test.info().annotations.push({ type: 'tap-run-seconds', description: String(seconds) });
    expect((await stored(page)).needs.grooming).toBeNull();
    expect((await horseOf(page)).dirt).toBe(0);
    await expect(page.locator('[data-need="grooming"]')).toHaveCount(0);
    // open again: every tool is done, nothing is suggested
    await press(page, 'back');
    await selectionIs(page, null);
    await openGroom(page);
    const state = await marks(page);
    for (const tool of TOOLS) {
      expect(state[tool], tool).toMatchObject({ done: 'true', suggested: 'false' });
    }
    expect(watch.errors).toEqual([]);
  });

  test('on a PC: the whole job with the mouse only (clicks and strokes) ends with a clean horse', async ({
    page,
  }) => {
    test.setTimeout(600_000);
    const watch = watchPage(page);
    await startGroom(page);
    for (const tool of TOOLS) {
      await chooseTool(page, tool);
      for (const spot of TOOL_SPOTS[tool]) {
        if (spot.startsWith('hoof')) await tapSpot(page, spot);
        else await wipeUntil(page, tool, spot);
      }
      await settled(page);
    }
    for (let attempt = 0; attempt < 3 && (await stored(page)).needs.grooming !== null; attempt++) {
      for (const { tool, spot } of PAIRS) {
        if ((await strokesOf(page, tool, spot)) >= STROKES) continue;
        await chooseTool(page, tool);
        await wipeUntil(page, tool, spot);
      }
      await settled(page);
    }
    expect((await stored(page)).needs.grooming).toBeNull();
    expect((await horseOf(page)).dirt).toBe(0);
    expect(watch.errors).toEqual([]);
  });

  test('the state is kept: closing, the aisle and a reload show the same marks, strokes and dirt', async ({
    page,
  }) => {
    test.setTimeout(300_000);
    const watch = watchPage(page);
    await startGroom(page);
    await chooseTool(page, 'curry');
    for (const spot of TOOL_SPOTS.curry) {
      await tapSpot(page, spot);
      await settled(page);
    }
    await chooseTool(page, 'dandy');
    await tapSpot(page, 'legFL');
    await settled(page);
    const marksBefore = await marks(page);
    const dirtBefore = (await horseOf(page)).dirt;
    const savedBefore = (await stored(page)).needs.grooming;
    await press(page, 'back');
    await selectionIs(page, null);
    await press(page, 'back');
    await viewIs(page, 'aisle');
    await settled(page);
    await page.reload();
    await page.locator('[data-screen="menu"]').waitFor();
    await page.locator('[data-entry="stable"]').click();
    await settled(page);
    await openClose(page);
    await openGroom(page);
    const after = await marks(page);
    for (const tool of TOOLS) {
      expect(after[tool].done, `${tool} done`).toBe(marksBefore[tool].done);
      expect(after[tool].suggested, `${tool} suggested`).toBe(marksBefore[tool].suggested);
    }
    expect((await stored(page)).needs.grooming).toEqual(savedBefore);
    expect((await horseOf(page)).dirt).toBeCloseTo(dirtBefore, 5);
    expect(watch.errors).toEqual([]);
  });

  test('each horse has its own state: grooming box 1 does not change box 3', async ({ page }) => {
    test.setTimeout(300_000);
    const watch = watchPage(page);
    await startGroom(page);
    const pony = JSON.stringify((await stored(page, 3)).needs.grooming);
    await chooseTool(page, 'curry');
    await tapSpot(page, 'neckShoulder');
    await settled(page);
    expect(JSON.stringify((await stored(page, 3)).needs.grooming)).toBe(pony);
    await press(page, 'back');
    await selectionIs(page, null);
    await press(page, 'next');
    await boxIs(page, 3);
    await settled(page);
    await openGroom(page);
    const state = await marks(page);
    for (const tool of TOOLS) {
      expect(state[tool], tool).toMatchObject({
        pressed: 'false',
        done: 'false',
        suggested: tool === 'curry' ? 'true' : 'false',
      });
    }
    expect((await snap(page)).held).toBe('hand');
    expect(watch.errors).toEqual([]);
  });

  test('every one of the 14 spots is in view and under no button, in box 1 and in box 3', async ({
    page,
  }) => {
    test.setTimeout(300_000);
    await startGroom(page);
    for (const box of [1, 3]) {
      if (box === 3) {
        await press(page, 'back');
        await selectionIs(page, null);
        await press(page, 'next');
        await boxIs(page, 3);
        await settled(page);
        await openGroom(page);
      }
      const s = await snap(page);
      const covers = s.buttons.map((b) => ({ id: b.id, rect: b.rect }));
      for (const selector of ['.stable-name', '.stable-needs']) {
        const el = page.locator(selector);
        if (await el.isVisible()) covers.push({ id: selector, rect: await el.boundingBox() });
      }
      for (const spot of SPOTS) {
        const p = s.spots[spot];
        expect(p, `box ${box}: ${spot} is there`).not.toBeNull();
        expect(p.visible, `box ${box}: ${spot} is visible`).toBe(true);
        expect(inWindow({ x: p.x, y: p.y, width: 0, height: 0 }, 1024, 768)).toBe(true);
        for (const { id, rect } of covers) {
          expect(contains(rect, p), `box ${box}: ${spot} under ${id}`).toBe(false);
        }
      }
    }
  });
});

// --- phone -------------------------------------------------------------------------------------

test.describe('grooming on a phone (568 x 320)', () => {
  test.use({ viewport: { width: 568, height: 320 } });

  test('six buttons fit and nothing is covered; a tap still grooms', async ({ page }) => {
    test.setTimeout(300_000);
    const watch = watchPage(page);
    await startGroom(page);
    for (const box of [1, 3]) {
      if (box === 3) {
        await press(page, 'back');
        await selectionIs(page, null);
        await press(page, 'next');
        await boxIs(page, 3);
        await settled(page);
        await openGroom(page);
      }
      const s = await snap(page);
      const tools = s.buttons.filter((b) => TOOLS.includes(b.id));
      expect(tools.map((b) => b.id)).toEqual(TOOLS);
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
      for (const spot of SPOTS) {
        const p = s.spots[spot];
        expect(p?.visible, `box ${box}: ${spot}`).toBe(true);
        for (const { id, rect } of covers) {
          expect(contains(rect, p), `box ${box}: ${spot} under ${id}`).toBe(false);
        }
      }
    }
    await press(page, 'back');
    await selectionIs(page, null);
    await press(page, 'prev');
    await boxIs(page, 1);
    await settled(page);
    await openGroom(page);
    await chooseTool(page, 'curry');
    await tapSpot(page, 'neckShoulder');
    await settled(page);
    expect(await strokesOf(page, 'curry', 'neckShoulder')).toBe(STROKES);
    expect(watch.errors).toEqual([]);
  });
});
