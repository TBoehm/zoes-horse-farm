// STA-016b in the browser: petting with the hand and the body spots (docs/specs/pferdestall/
// STA-016b-streicheln-hand.md). The tests read the screen through `__zhfTest.stable()` and wait for
// `settled`, never for fixed times (only the short gaps between two taps are fixed). Chromium only
// (WebGL, CDP touch). The tablet (1024 x 768, touch and pen) is the target device; 568 x 320 is the
// phone that must keep working. The pure parts (which hit makes which event, the strokes of the
// symbol, the reactions) are unit-tested next to their files.
import { expect, test } from '@playwright/test';
import { SPOTS, TOOLS, TOOL_SPOTS } from '../../src/domain/stable/grooming.js';
import { TUNING } from '../../src/domain/sim/tuning.js';
import {
  createFinger,
  gameSeconds,
  openGame,
  sfxCounts,
  startGameClock,
  tapTimes,
  watchPage,
  watchTaps,
} from './helpers.js';

test.skip(({ browserName }) => browserName !== 'chromium', 'WebGL, CDP touch');

const WAIT = { polling: 100, timeout: 120_000 };
/** The smallest change of the crop around the mouth that counts as "the horse moved" (0..1). */
const MOVED = 0.02;
const NOT_MOVED = 0.01;
/** The way of a stroke of the symbol on each side of its point (share of the shorter side). */
const AMPLITUDE = 0.06 * 768;

/** Box 1 "Blitz" (no needs: open needs now show a pointing head, STA-018), boxes 3 (pony) and 4 moved in. */
const SAVE = {
  version: 2,
  stable: {
    horses: {
      1: { name: 'Blitz', coat: 'bay', marking: 'star' },
      3: { name: 'Sturm', size: 'pony' },
      4: { name: null },
    },
    selectedBox: 1,
    caredCount: 0,
    metBoxes: [3, 4],
    nameAnswered: true,
  },
  settings: { lang: 'en', stableHelpSeen: true },
};

const snap = (page) => page.evaluate(() => window.__zhfTest.stable());
const settled = (page) =>
  page.waitForFunction(() => window.__zhfTest.stable()?.settled === true, null, WAIT);
const viewIs = (page, view) =>
  page.waitForFunction((v) => window.__zhfTest.stable()?.view === v, view, WAIT);
const boxIs = (page, box) =>
  page.waitForFunction((b) => window.__zhfTest.stable()?.box === b, box, WAIT);
const press = (page, id) => page.locator(`[data-stable-button="${id}"]`).click();
const snorts = async (page) => (await sfxCounts(page)).snort ?? 0;
const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const ghost = (page) => page.locator('.stable-ghost');
const centreOf = (box) => ({ x: box.x + box.width / 2, y: box.y + box.height / 2 });
const rectsContain = (rect, p) =>
  p.x >= rect.x && p.x <= rect.x + rect.width && p.y >= rect.y && p.y <= rect.y + rect.height;
const ghostCentre = async (page) => centreOf(await ghost(page).boundingBox());
/**
 * The symbol sits on a point (within `reach` px). The browser hands pointer events to the page
 * once per frame and a finger command is acknowledged before the page has handled it, so on a
 * slow renderer the symbol is a move behind for a moment: the check waits for it to arrive.
 */
const ghostIsAt = (page, point, reach, message) =>
  expect
    .poll(
      async () => {
        const box = await ghost(page).boundingBox();
        if (!box) return Infinity;
        const centre = centreOf(box);
        return Math.hypot(centre.x - point.x, centre.y - point.y);
      },
      { message, timeout: 10_000, intervals: [50] },
    )
    .toBeLessThanOrEqual(reach);
const flowOf = async (page) => {
  const { view, box, selection, held, run } = await snap(page);
  return { view, box, selection, held, run };
};

async function openStable(page) {
  await openGame(page, { save: SAVE, lang: 'en' });
  await page.locator('[data-screen="menu"]').waitFor();
  await page.locator('[data-entry="stable"]').click();
  await settled(page);
}

async function openClose(page, box = 1) {
  const s = await snap(page);
  const mid = s.anchors.board;
  const x = mid.reduce((sum, p) => sum + p.x, 0) / mid.length;
  const y = mid.reduce((sum, p) => sum + p.y, 0) / mid.length;
  await page.mouse.click(x, y + 40);
  await viewIs(page, 'close');
  await settled(page);
  expect((await snap(page)).box).toBe(box);
}

/** The luminance of a 20 % x 20 % crop of the picture around a point, 32 x 24 values (0..255). */
const crop = (page, point) =>
  page.evaluate(
    (p) =>
      new Promise((resolve) =>
        requestAnimationFrame(() => {
          const canvas = document.querySelector('canvas.scene-canvas');
          const sx = canvas.width / window.innerWidth;
          const sy = canvas.height / window.innerHeight;
          const w = Math.round(canvas.width * 0.2);
          const h = Math.round(canvas.height * 0.2);
          const probe = document.createElement('canvas');
          probe.width = 32;
          probe.height = 24;
          const context = probe.getContext('2d', { willReadFrequently: true });
          context.drawImage(
            canvas,
            Math.round(p.x * sx - w / 2),
            Math.round(p.y * sy - h / 2),
            w,
            h,
            0,
            0,
            32,
            24,
          );
          const data = context.getImageData(0, 0, 32, 24).data;
          const out = [];
          for (let i = 0; i < data.length; i += 4) {
            out.push(0.2126 * data[i] + 0.7152 * data[i + 1] + 0.0722 * data[i + 2]);
          }
          resolve(out);
        }),
      ),
    point,
  );
/** The mean absolute difference of two crops, 0..1. */
const difference = (a, b) => a.reduce((sum, v, i) => sum + Math.abs(v - b[i]), 0) / a.length / 255;

/** A screenshot of the picture as a test attachment (the look is signed off on the tablet). */
const attach = async (page, testInfo, name) =>
  testInfo.attach(name, { body: await page.screenshot(), contentType: 'image/png' });

// --- tablet ------------------------------------------------------------------------------------

test.describe('petting on the tablet', () => {
  test.use({ viewport: { width: 1024, height: 768 }, hasTouch: true });

  test('P1: the hand follows the mouse and the finger in the close view and nowhere else', async ({
    page,
  }) => {
    test.setTimeout(150_000);
    const watch = watchPage(page);
    await openStable(page);
    // the aisle never shows the symbol
    await page.mouse.move(300, 300);
    await page.mouse.move(330, 320);
    await expect(ghost(page)).toBeHidden();
    await openClose(page);
    // the mouse hovers: the symbol sits on the pointer after each move
    for (const [x, y] of [
      [200, 200],
      [520, 380],
      [640, 300],
    ]) {
      await page.mouse.move(x, y);
      await expect(ghost(page)).toBeVisible();
      await ghostIsAt(page, { x, y }, 2, `the symbol follows the mouse to ${x}, ${y}`);
      await expect(ghost(page)).toHaveAttribute('data-item', 'hand');
    }
    // a finger: down and move follow, lifting it hides the symbol
    const finger = await createFinger(page);
    await finger.down(300, 250);
    await expect(ghost(page)).toBeVisible();
    await finger.move(340, 270);
    await finger.move(380, 290);
    await ghostIsAt(page, { x: 380, y: 290 }, 2, 'the symbol follows the finger');
    await finger.up();
    await expect(ghost(page)).toBeHidden();
    // leaving the stage over a button hides the mouse symbol; the editor never shows it
    await page.mouse.move(520, 380);
    await expect(ghost(page)).toBeVisible();
    await page.locator('[data-stable-button="looks"]').hover();
    await expect(ghost(page)).toBeHidden();
    await press(page, 'looks');
    await viewIs(page, 'editor');
    await page.mouse.move(800, 300);
    await page.mouse.move(820, 320);
    await expect(ghost(page)).toBeHidden();
    expect(watch.errors).toEqual([]);
  });

  test('P2: a tap on neck and shoulder and the button "Pet" each give one snort and move the horse', async ({
    page,
  }, testInfo) => {
    test.setTimeout(150_000);
    const watch = watchPage(page);
    await openStable(page);
    await openClose(page);
    const s = await snap(page);
    const mouth = s.anchors.mouth;
    const first = await crop(page, mouth);
    await wait(1000);
    expect(difference(first, await crop(page, mouth)), 'a resting horse').toBeLessThan(NOT_MOVED);
    for (const how of ['tap', 'button']) {
      const before = await snorts(page);
      const still = await crop(page, mouth);
      if (how === 'tap') {
        await attach(page, testInfo, 'before-tap');
        await page.mouse.click(s.spots.neckShoulder.x, s.spots.neckShoulder.y);
      } else await press(page, 'pet');
      expect((await snap(page)).settled, `${how}: not settled`).toBe(false);
      // The horse moves while its reaction runs. How far it has come after a fixed second depends on
      // the frame rate (the reaction runs on the game clock, which a slow frame holds back), so the
      // picture is read until the horse has moved; it must do so before the reaction is over.
      // The loop is bounded in game time: the nudge lasts 2.4 s, so 4 s without a move is a failure.
      await startGameClock(page, TUNING.sim.maxDt);
      const startedAt = await gameSeconds(page);
      let moved = 0;
      let over = false;
      let gameS = 0;
      while (moved <= MOVED && !over && gameS < 4) {
        moved = difference(still, await crop(page, mouth));
        over = (await snap(page)).settled;
        gameS = (await gameSeconds(page)) - startedAt;
      }
      expect(
        moved,
        `${how}: the horse moved during its reaction (${gameS.toFixed(1)} s of game time, over: ${over})`,
      ).toBeGreaterThan(MOVED);
      if (how === 'tap') await attach(page, testInfo, 'horse-moving-after-tap');
      await settled(page);
      expect((await snorts(page)) - before, `${how}: one snort`).toBe(1);
    }
    expect(watch.errors).toEqual([]);
  });

  test('P4: the symbol strokes at the tapped point; P5: a new tap jumps at once', async ({
    page,
  }) => {
    test.setTimeout(150_000);
    await openStable(page);
    await openClose(page);
    const s = await snap(page);
    const reach = 0.06 * 768 + 4;
    const before = await snorts(page);
    const spot = s.spots.neckShoulder;
    await page.mouse.click(spot.x, spot.y);
    for (let i = 0; i < 4; i++) {
      await ghost(page).waitFor({ state: 'visible' });
      const centre = await ghostCentre(page);
      expect(Math.hypot(centre.x - spot.x, centre.y - spot.y)).toBeLessThanOrEqual(reach);
      await wait(150);
    }
    await settled(page);
    expect((await snorts(page)) - before).toBe(1);
    // Two taps close together: the second one moves the symbol to the new place at once, while the
    // stroke of the first still runs. Everything is timed in the page on the game clock and the
    // recorder is installed before the first tap, so that the test's own calls between the taps
    // cannot let the old stroke run out unseen.
    const pet = s.anchors.pet;
    await startGameClock(page, TUNING.sim.maxDt);
    await watchTaps(page, { point: pet, amplitude: AMPLITUDE });
    await page.mouse.click(spot.x, spot.y);
    await wait(100);
    await page.mouse.click(pet.x, pet.y);
    const taps = await tapTimes(page);
    const strokeS = 2 * TUNING.stable.autoStrokeS; // a tap with the hand strokes twice
    const left = strokeS - (taps.downs[1].t - taps.ups[0]);
    // the precondition: the second tap really interrupted a running stroke, with more of it left
    // than the bound of the jump (a stroke queued behind it would start only after that time)
    expect(taps.downs[1].busy, 'the old stroke still ran at the second press').toBe(true);
    expect(left, 'more of the old stroke left than the bound of the jump').toBeGreaterThan(0.3);
    // at once: the symbol strokes on the line of the new point within a few frames; the new point is
    // only 30 px below the old stroke, so the old stroke never satisfies the check
    expect(taps.arrived, 'the symbol strokes at the new place').not.toBeNull();
    expect(taps.arrived - taps.ups[1], 'the jump is not queued').toBeLessThanOrEqual(0.3);
    // the reaction lasts 2.4 s of the game clock (a slow frame holds that clock back: never Date.now())
    expect(taps.settledAt - taps.ups[1], 'settled within the reaction + 1 s').toBeLessThanOrEqual(
      3.4,
    );
    expect((await snorts(page)) - before).toBe(3);
  });

  test('P3 and P7: a finger wiping over neck and shoulder pets, the page stays still', async ({
    page,
  }) => {
    test.setTimeout(150_000);
    await openStable(page);
    await openClose(page);
    const s = await snap(page);
    const pet = s.anchors.pet;
    const before = await snorts(page);
    // A bubble stays 2.5 s and a finger command costs a frame or more: on a slow renderer the wipe
    // takes longer than a bubble lasts, so the bubble is watched during the whole wipe and not
    // looked at once after its end.
    await expect(page.locator('.stable-bubble')).toBeHidden();
    await page.evaluate(() => {
      const bubble = document.querySelector('.stable-bubble');
      window.__bubbleShown = false;
      // shown like toBeVisible means it: not hidden and with a box and a text
      const check = () => {
        if (!bubble.hidden && bubble.offsetWidth > 0 && bubble.offsetHeight > 0) {
          if (bubble.textContent.trim() !== '') window.__bubbleShown = true;
        }
      };
      new MutationObserver(check).observe(bubble, {
        attributes: true,
        attributeFilter: ['hidden', 'style'],
        childList: true,
        characterData: true,
        subtree: true,
      });
    });
    const finger = await createFinger(page);
    await finger.down(pet.x - 50, pet.y);
    for (let round = 0; round < 3; round++) {
      for (let i = 0; i <= 10; i++) await finger.move(pet.x - 50 + i * 10, pet.y);
      for (let i = 10; i >= 0; i--) await finger.move(pet.x - 50 + i * 10, pet.y);
    }
    expect(await page.evaluate(() => window.__bubbleShown), 'the wipe shows the bubble').toBe(true);
    await finger.up();
    await settled(page);
    expect((await snorts(page)) - before).toBeGreaterThanOrEqual(1);
    expect(
      await page.evaluate(() => ({
        x: window.scrollX,
        y: window.scrollY,
        scale: window.visualViewport.scale,
        selected: String(window.getSelection()),
      })),
    ).toEqual({ x: 0, y: 0, scale: 1, selected: '' });
  });

  test('P6: the other 13 spots and the empty picture do not pet; "Pet" strokes at the pet spot', async ({
    page,
  }) => {
    test.setTimeout(150_000);
    await openStable(page);
    await openClose(page);
    const s = await snap(page);
    const before = await snorts(page);
    const flow = await flowOf(page);
    for (const spot of SPOTS.filter((name) => name !== 'neckShoulder')) {
      await page.mouse.click(s.spots[spot].x, s.spots[spot].y);
      expect(await snorts(page), spot).toBe(before);
    }
    await page.mouse.click(30, 120);
    await page.mouse.click(700, 120);
    await settled(page);
    expect(await snorts(page)).toBe(before);
    expect(await flowOf(page)).toEqual(flow);
    await press(page, 'pet');
    const centre = await ghostCentre(page);
    expect(Math.hypot(centre.x - s.anchors.pet.x, centre.y - s.anchors.pet.y)).toBeLessThan(
      0.06 * 768 + 4,
    );
    await settled(page);
    expect((await snorts(page)) - before).toBe(1);
  });

  test('K2: a tap on each of the 14 spots with a tool of that spot hits exactly that spot', async ({
    page,
  }) => {
    test.setTimeout(180_000);
    await openStable(page);
    await openClose(page);
    await page.evaluate(
      (tools) =>
        window.__zhfTest.stableTestSelection('groom', {
          buttons: tools.map((id) => ({ id, item: id })),
        }),
      [...TOOLS],
    );
    await press(page, 'groom');
    await page.waitForFunction(() => window.__zhfTest.stable().selection === 'groom', null, WAIT);
    await settled(page);
    const log = () => page.evaluate(() => window.__zhfTest.stableTestSelection('groom'));
    for (const tool of TOOLS) {
      await press(page, tool);
      await page.waitForFunction((t) => window.__zhfTest.stable().held === t, tool, WAIT);
      for (const spot of TOOL_SPOTS[tool]) {
        // the tail swings, so its point moves between reading and tapping: take a fresh point
        // before each try; a miss may be tried again, a different spot never counts
        let last = null;
        for (let attempt = 0; attempt < 3 && last?.spot !== spot; attempt++) {
          const p = (await snap(page)).spots[spot];
          await page.mouse.click(p.x, p.y);
          last = (await log()).gestures.at(-1);
          if (last.spot !== null && last.spot !== spot) break;
        }
        expect(last, `${tool} on ${spot}`).toEqual({ type: 'tap', kind: 'spot', spot });
      }
    }
    expect(new Set(TOOLS.flatMap((tool) => TOOL_SPOTS[tool]))).toEqual(new Set(SPOTS));
  });
});

// --- phone -------------------------------------------------------------------------------------

test.describe('free body spots on a phone (568 x 320)', { tag: '@variant' }, () => {
  test.use({ viewport: { width: 568, height: 320 } });

  test('K1: in box 1 and 3, with and without a selection, all 14 spots are in view and not covered', async ({
    page,
  }) => {
    test.setTimeout(180_000);
    await openStable(page);
    await openClose(page);
    const check = async (label) => {
      const s = await snap(page);
      const covers = s.buttons.map((b) => ({ id: b.id, rect: b.rect }));
      for (const selector of ['.stable-name', '.stable-needs']) {
        const el = page.locator(selector);
        if (await el.isVisible()) covers.push({ id: selector, rect: await el.boundingBox() });
      }
      expect(Object.keys(s.spots).sort(), `${label}: spots`).toEqual([...SPOTS].sort());
      for (const [spot, p] of Object.entries(s.spots)) {
        expect(p, `${label}: ${spot}`).not.toBeNull();
        expect(p.visible, `${label}: ${spot} visible`).toBe(true);
        expect(p.x >= 0 && p.x <= 568 && p.y >= 0 && p.y <= 320, `${label}: ${spot} in view`).toBe(
          true,
        );
        for (const { id, rect } of covers) {
          expect(rectsContain(rect, p), `${label}: ${spot} under ${id}`).toBe(false);
        }
      }
    };
    const tools = {
      buttons: TOOLS.map((id) => ({ id, item: id })),
    };
    await check('box 1');
    await page.evaluate((content) => window.__zhfTest.stableTestSelection('groom', content), tools);
    await press(page, 'groom');
    await page.waitForFunction(() => window.__zhfTest.stable().selection === 'groom', null, WAIT);
    await settled(page);
    await check('box 1 with a selection');
    await page.keyboard.press('Escape');
    await page.waitForFunction(() => window.__zhfTest.stable().selection === null, null, WAIT);
    await press(page, 'next');
    await boxIs(page, 3);
    await settled(page);
    await check('box 3');
    await press(page, 'groom');
    await page.waitForFunction(() => window.__zhfTest.stable().selection === 'groom', null, WAIT);
    await settled(page);
    await check('box 3 with a selection');
  });
});
