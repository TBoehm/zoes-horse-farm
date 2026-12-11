// STA-030 in the browser: getting ready and the lead to the gate of the arena (docs/specs/pferdestall/
// STA-028-fuehren-und-fertigmachen.md, concept rules 28, 36 and 39). Browser tests exist only for
// what no unit test can prove: the real picture (halter and saddle on the live 3D horse, the leader at
// the gate), the layout in px, real touch and mouse input from a button to the horse, the way across
// the screens (stable, arena, course selection) and the reload in the browser. The state, the order
// of the pieces, the waits, the texts and the layout rectangles are proven by stable-flow.test.js,
// tack-up.test.js, stable-layout.test.js, stable-hud.test.js and stable-pointer.test.js, the plan of
// the lead (length 15 to 25 s, speed, turns) by walk-path.test.js, lead-run.test.js and
// sequences.test.js. The tests read the stable through `__zhfTest.stable()` and wait for `settled`
// or states of the hook, never for fixed times. Chromium only (WebGL, CDP touch). The tablet is the
// target device; 568 x 320 is the phone that must keep working (tag @variant, CI only).
import { expect, test } from '@playwright/test';
import { createFinger, openGameMenu, storeSection, waitForRide, watchPage } from './helpers.js';

test.skip(({ browserName }) => browserName !== 'chromium', 'WebGL, CDP touch');
test.setTimeout(300_000);

const WAIT = { polling: 100, timeout: 240_000 };
/** Where the screenshots of the ticket go, when asked for (a review aid, no assertion). */
const SHOTS = process.env.STA030_SHOTS ?? null;

/** Box 1 "Blitz", box 3 a black horse with a blanket, box 2 a grey pony. */
const SAVE = {
  version: 2,
  stable: {
    horses: {
      1: { name: 'Blitz', coat: 'bay', marking: 'star' },
      2: { name: 'Sunny', size: 'pony', coat: 'grey', marking: 'star' },
      3: { name: 'Storm', coat: 'black', blanket: true },
    },
    selectedBox: 1,
    caredCount: 0,
    metBoxes: [2, 3],
    nameAnswered: true,
  },
  settings: { lang: 'en', stableHelpSeen: true },
};

const snap = (page) => page.evaluate(() => window.__zhfTest.stable());
const settled = (page) =>
  page.waitForFunction(() => window.__zhfTest.stable()?.settled === true, null, WAIT);
const viewIs = (page, view) =>
  page.waitForFunction((v) => window.__zhfTest.stable()?.view === v, view, WAIT);
const screenIs = (page, name) =>
  page.waitForFunction((n) => window.__zhfTest.screen() === n, name, WAIT);
const press = (page, id) => page.locator(`[data-stable-button="${id}"]`).click();
const horseOf = (s, box = s.box) => s.horses.find((h) => h.box === box);
const rectOf = (s, id) => s.buttons.find((b) => b.id === id)?.rect;
const centre = (r) => ({ x: r.x + r.width / 2, y: r.y + r.height / 2 });
const within = (p, r) => p.x >= r.x && p.x <= r.x + r.width && p.y >= r.y && p.y <= r.y + r.height;
const shot = (page, name) => (SHOTS ? page.screenshot({ path: `${SHOTS}/${name}.png` }) : null);

async function openClose(page, browserName, save = SAVE) {
  await openGameMenu(page, test, browserName, { save });
  await page.evaluate(() => window.__zhfTest.go('stable', { entry: 'toStable' }));
  await viewIs(page, 'close');
  await settled(page);
}

async function toTackUp(page, mode = 'rideFree') {
  await press(page, 'ride');
  await viewIs(page, 'rideChoice');
  await press(page, mode);
  await viewIs(page, 'tackUp');
  await settled(page);
}

/** A drag with the mouse from a point to a point in steps. */
async function mouseDrag(page, from, to) {
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  for (let i = 1; i <= 8; i++) {
    await page.mouse.move(from.x + ((to.x - from.x) * i) / 8, from.y + ((to.y - from.y) * i) / 8);
  }
  await page.mouse.up();
}

const tackOn = (page, item) =>
  page.waitForFunction((i) => window.__zhfTest.stable()?.tack?.[i] === true, item, WAIT);

test.describe('tablet with touch', () => {
  test.use({ viewport: { width: 1024, height: 768 }, hasTouch: true });

  // Why a browser test: a real touch drag from the button to the horse (the pointer capture, the
  // symbol at the finger and the hit of the 3D horse), the gear on the live 3D horse and the real
  // size of the buttons. The rules of the state: stable-flow.test.js and tack-up.test.js.
  test('a finger drags the halter and then the saddle to the horse; the buttons are at least 64 px', async ({
    page,
    browserName,
  }) => {
    const watch = watchPage(page);
    await openClose(page, browserName);
    await toTackUp(page);
    await shot(page, 'tackup-tablet');
    const start = await snap(page);
    expect(start.buttons.map((b) => b.id).sort()).toEqual(['back', 'halter', 'saddle']);
    for (const id of ['halter', 'saddle']) {
      expect(rectOf(start, id).width, id).toBeGreaterThanOrEqual(64);
      expect(rectOf(start, id).height, id).toBeGreaterThanOrEqual(64);
    }
    expect(horseOf(start)).toMatchObject({ saddled: false });
    const finger = await createFinger(page);
    for (const item of ['halter', 'saddle']) {
      const from = centre(rectOf(await snap(page), item));
      const to = (await snap(page)).anchors.pet;
      await finger.down(from.x, from.y);
      for (let i = 1; i <= 8; i++) {
        await finger.move(from.x + ((to.x - from.x) * i) / 8, from.y + ((to.y - from.y) * i) / 8);
      }
      await finger.up();
      await tackOn(page, item);
      if (item === 'halter') {
        await settled(page);
        expect((await snap(page)).tack).toEqual({ halter: true, saddle: false });
        await expect(page.locator('[data-stable-button="halter"]')).toHaveAttribute(
          'data-done',
          'true',
        );
        expect(horseOf(await snap(page)).halter).toBeGreaterThan(0);
      }
    }
    // with both on the lead begins at once (it ends in the arena: no settling here)
    await viewIs(page, 'leadOut');
    expect(horseOf(await snap(page))).toMatchObject({ saddled: true });
    expect(watch.errors).toEqual([]);
  });

  // Why a browser test: the real lead in the picture (the horse leaves its box and the yard to the
  // gate, never snaps back), its length in the clock of the game, the veil at the gate and the
  // arena after it. The plan: walk-path.test.js; the speed: lead-run.test.js.
  test('the lead takes 15 to 25 s, shows "Next" of 64 px and ends at the gate with the veil and the arena', async ({
    page,
    browserName,
  }) => {
    const watch = watchPage(page);
    await openClose(page, browserName, { ...SAVE, stable: { ...SAVE.stable, selectedBox: 2 } });
    await toTackUp(page);
    await getReadyWithoutSkip(page);
    await page.waitForFunction(() => window.__zhfTest.stable()?.run === 'rideLead', null, WAIT);
    const during = await snap(page);
    expect(during.view).toBe('leadOut');
    expect(rectOf(during, 'skip').width).toBeGreaterThanOrEqual(64);
    expect(rectOf(during, 'skip').height).toBeGreaterThanOrEqual(64);
    expect(during.runTime.of).toBeGreaterThanOrEqual(15);
    expect(during.runTime.of).toBeLessThanOrEqual(25);
    await page.waitForFunction(
      () => (window.__zhfTest.stable()?.runTime?.at ?? 0) > 14,
      null,
      WAIT,
    );
    await shot(page, 'lead-to-gate');
    // arrival: the veil comes at the gate and covers the picture; the horse is not drawn back into its box
    await page.waitForFunction(() => window.__zhfTest.stable()?.veil === true, null, {
      ...WAIT,
      polling: 'raf',
    });
    await shot(page, 'arena-after-veil');
    await screenIs(page, 'ride');
    const ride = await waitForRide(page, 'free');
    expect(ride.horseSize).toBe('pony');
    expect(watch.errors).toEqual([]);
  });

  // Why a browser test: "Back" in the middle of the lead puts the live 3D horse back in its box
  // without gear and a reload in the middle of the lead keeps the saved stable (a horse without
  // saddle). The state: stable-flow.test.js; the save: stable-save.test.js.
  test('"Back" during the lead and a reload during the lead both give an ungeared horse', async ({
    page,
    browserName,
  }) => {
    const watch = watchPage(page);
    await openClose(page, browserName, { ...SAVE, stable: { ...SAVE.stable, selectedBox: 3 } });
    await toTackUp(page);
    await getReadyWithoutSkip(page);
    await page.waitForFunction(() => window.__zhfTest.stable()?.run === 'rideLead', null, WAIT);
    await press(page, 'back');
    await viewIs(page, 'close');
    await settled(page);
    const back = horseOf(await snap(page), 3);
    expect(back).toMatchObject({ saddled: false, blanketVisible: true });
    expect(back.halter).toBeFalsy();
    // the same lead again, then the reload in the middle of it
    await toTackUp(page);
    await getReadyWithoutSkip(page);
    await page.waitForFunction(() => window.__zhfTest.stable()?.run === 'rideLead', null, WAIT);
    await page.reload();
    await page.locator('[data-screen="menu"]').waitFor();
    expect((await storeSection(page, 'stable')).selectedBox).toBe(3);
    await page.locator('[data-entry="stable"]').click();
    await settled(page);
    const after = await snap(page);
    expect(after.horses.every((h) => h.saddled === false)).toBe(true);
    expect(after.horses.every((h) => !h.halter)).toBe(true);
    expect(watch.errors).toEqual([]);
  });
});

test.describe('PC with mouse', () => {
  test.use({ viewport: { width: 1280, height: 800 } });

  // Why a browser test: the real mouse (a tap on a button, a tap on the horse, the hand that does
  // nothing, a tap beside the horse), the hit test on the live 3D horse and "Next" to the course
  // selection. The rules: tack-up.test.js (tackAction) and stable-flow.test.js.
  test('a tap on the piece and a tap on the horse put it on; beside the horse and a piece that is on do nothing; "Next" leads to the courses', async ({
    page,
    browserName,
  }) => {
    const watch = watchPage(page);
    await openClose(page, browserName);
    await toTackUp(page, 'rideCourse');
    const first = await snap(page);
    // no piece chosen: a tap on the horse does nothing
    await page.mouse.click(first.anchors.pet.x, first.anchors.pet.y);
    await settled(page);
    expect((await snap(page)).tack).toEqual({ halter: false, saddle: false });
    // a piece chosen, a tap beside the horse (the top left corner of the picture): nothing
    await press(page, 'saddle');
    await page.mouse.click(8, 120);
    expect((await snap(page)).tack).toEqual({ halter: false, saddle: false });
    // the tap on the horse: the saddle goes on first (any order)
    await page.mouse.click(first.anchors.pet.x, first.anchors.pet.y);
    await tackOn(page, 'saddle');
    await settled(page);
    expect(horseOf(await snap(page))).toMatchObject({ saddled: true });
    // the piece that is on is inert: a drag of it to the horse changes nothing
    await mouseDrag(
      page,
      centre(rectOf(await snap(page), 'saddle')),
      (await snap(page)).anchors.pet,
    );
    await settled(page);
    expect((await snap(page)).tack).toEqual({ halter: false, saddle: true });
    // the halter with a drag
    await mouseDrag(
      page,
      centre(rectOf(await snap(page), 'halter')),
      (await snap(page)).anchors.pet,
    );
    await tackOn(page, 'halter');
    await viewIs(page, 'leadOut');
    await press(page, 'skip');
    await screenIs(page, 'courseSelect');
    expect(watch.errors).toEqual([]);
  });

  // Why a browser test: the real keyboard focus and the key "Esc" on the buttons of getting ready.
  test('the buttons can be reached with the keyboard and "Esc" leads back to the close view', async ({
    page,
    browserName,
  }) => {
    const watch = watchPage(page);
    await openClose(page, browserName);
    await toTackUp(page);
    await page.locator('[data-stable-button="halter"]').focus();
    expect(
      await page.evaluate(() => document.activeElement?.getAttribute('data-stable-button')),
    ).toBe('halter');
    await page.keyboard.press('Escape');
    await viewIs(page, 'close');
    expect(watch.errors).toEqual([]);
  });
});

test.describe('568 x 320', { tag: '@variant' }, () => {
  test.use({ viewport: { width: 568, height: 320 }, hasTouch: true });

  // Why a browser test: the layout in px on the smallest picture: the buttons of at least 64 px, and
  // the head, the neck and the bedding of the horse in the picture and not under a button.
  test('getting ready and the lead keep their buttons at 64 px and the horse free of them', async ({
    page,
    browserName,
  }) => {
    const watch = watchPage(page);
    await openClose(page, browserName);
    await toTackUp(page);
    await shot(page, 'tackup-568x320');
    for (const view of ['tackUp', 'leadOut']) {
      const s = await snap(page);
      for (const b of s.buttons.filter((x) => x.id !== 'back')) {
        expect(b.rect.width, `${view} ${b.id}`).toBeGreaterThanOrEqual(64);
        expect(b.rect.height, `${view} ${b.id}`).toBeGreaterThanOrEqual(64);
        expect(b.rect.x + b.rect.width).toBeLessThanOrEqual(568);
        expect(b.rect.y + b.rect.height).toBeLessThanOrEqual(320);
      }
      for (const key of ['mouth', 'pet']) {
        expect(s.anchors[key].visible, `${view} ${key}`).toBe(true);
        expect(
          s.buttons.some((b) => within(s.anchors[key], b.rect)),
          `${view} ${key} under a button`,
        ).toBe(false);
      }
      if (view === 'tackUp') {
        await getReadyWithoutSkip(page);
        await viewIs(page, 'leadOut');
      }
    }
    await shot(page, 'leadout-568x320');
    expect(watch.errors).toEqual([]);
  });
});

/** The pieces on, but "Next" is not taken (the lead runs on its own). */
async function getReadyWithoutSkip(page) {
  for (const item of ['halter', 'saddle']) {
    await settled(page);
    await press(page, item);
    const { anchors } = await snap(page);
    await page.mouse.click(anchors.pet.x, anchors.pet.y);
    await tackOn(page, item);
  }
  await viewIs(page, 'leadOut');
}
