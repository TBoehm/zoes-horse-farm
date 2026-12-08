// STA-021 in the browser: riding the chosen horse (docs/specs/pferdestall/STA-021-reiten-gewaehltes-
// pferd.md): "Ride" chooses and saddles the horse, the choice works at the first tap, "Back" takes the
// saddle off, the two ways to the riding ground, "Back" of the course selection, "To stable" from
// the pause menu and the results. The tests read the stable through `__zhfTest.stable()` and wait
// for `settled` or states of the hook, never for fixed times. Chromium only (WebGL).
import { expect, test } from '@playwright/test';
import { contrastRatio } from '../support/color.js';
import {
  openGameMenu,
  rideCourseOne,
  rideState,
  startFreeRide,
  storeSection,
  waitForRide,
  watchPage,
} from './helpers.js';

test.use({ viewport: { width: 640, height: 400 } });
test.skip(({ browserName }) => browserName !== 'chromium', 'WebGL');

const WAIT = { polling: 100, timeout: 120_000 };

/** Box 1 "Blitz", box 2 a grey pony, box 3 a black horse with a blanket (needs open in box 1). */
const rideSave = ({ selectedBox = 1, settings = {}, extra = {} } = {}) => ({
  version: 2,
  stable: {
    horses: {
      1: { name: 'Blitz', coat: 'bay', marking: 'star', needs: { hunger: true, thirst: true } },
      2: { name: 'Sunny', size: 'pony', coat: 'grey', marking: 'star' },
      3: { name: 'Storm', coat: 'black', blanket: true },
    },
    selectedBox,
    caredCount: 0,
    metBoxes: [2, 3],
    nameAnswered: true,
  },
  settings: { lang: 'en', stableHelpSeen: true, ...settings },
  ...extra,
});

/**
 * Box 1 fully needy (all open needs, dirty box) and box 3 a black horse with a blanket that is
 * sweaty and has a dirty box: riding needs none of the care (R15, R16) and the arena shows them
 * well groomed (R22).
 */
const needySave = ({ selectedBox = 1, settings = {}, extra = {} } = {}) => {
  const save = rideSave({ selectedBox, settings, extra });
  const needs = { hunger: true, thirst: true, sweaty: true };
  save.stable.horses[1] = { ...save.stable.horses[1], needs, boxState: 'dirty' };
  save.stable.horses[3] = { ...save.stable.horses[3], needs, boxState: 'dirty' };
  return save;
};

/** A result as the results screen gets it (the ride of box 2, three stars). */
const RESULT = {
  courseId: 1,
  horseBox: 2,
  result: {
    courseId: 1,
    timeCs: 4827,
    faults: { knockdowns: 0, refusals: 0, timeFaults: 0, total: 0 },
    stars: 3,
  },
  isNewBest: true,
  unlockedCourse: 2,
  awarded: [],
};

const snap = (page) => page.evaluate(() => window.__zhfTest.stable());
const settled = (page) =>
  page.waitForFunction(() => window.__zhfTest.stable()?.settled === true, null, WAIT);
const viewIs = (page, view) =>
  page.waitForFunction((v) => window.__zhfTest.stable()?.view === v, view, WAIT);
const screenIs = (page, name) =>
  page.waitForFunction((n) => window.__zhfTest.screen() === n, name, WAIT);
const press = (page, id) => page.locator(`[data-stable-button="${id}"]`).click();
const ids = (snapshot) => snapshot.buttons.map((b) => b.id).sort();
const horseOf = (snapshot, box) => snapshot.horses.find((h) => h.box === box);

/** Opens the app and shows the close view of the selected horse (the way back from the riding ground). */
async function openClose(page, browserName, save, options = {}) {
  await openGameMenu(page, test, browserName, { save, ...options });
  await page.evaluate(() => window.__zhfTest.go('stable', { entry: 'toStable' }));
  await viewIs(page, 'close');
  await settled(page);
}

/**
 * Taps "Ride" and, in the same page task, waits for the frames while saddling still runs. There it
 * reads what the stable shows (`before`) and taps `id` of the choice (nothing for `null`), then
 * reads what it shows right after that tap (`after`), all in the same task.
 */
const rideAndTapDuringSaddling = (page, id, box = null) =>
  page.evaluate(
    ([buttonId, wanted]) =>
      new Promise((resolve, reject) => {
        const tap = (name) => document.querySelector(`[data-stable-button="${name}"]`).click();
        const read = (s) => {
          const horse = s.horses.find((h) => h.box === (wanted ?? s.box));
          return {
            view: s.view,
            ids: s.buttons.map((b) => b.id).sort(),
            veil: s.veil,
            settled: s.settled,
            saddled: horse?.saddled,
            blanketVisible: horse?.blanketVisible,
          };
        };
        tap('ride');
        let frames = 0;
        const check = () => {
          const s = window.__zhfTest.stable();
          const horse = s.horses.find((h) => h.box === (wanted ?? s.box));
          if (horse?.saddled && !s.settled) {
            const before = read(s);
            if (buttonId) tap(buttonId);
            resolve({
              before,
              after: read(window.__zhfTest.stable()),
              veilTransition: getComputedStyle(document.querySelector('[data-overlay="veil"]'))
                .transitionDuration,
              veilOpacity: getComputedStyle(document.querySelector('[data-overlay="veil"]'))
                .opacity,
            });
          } else if (++frames > 600) reject(new Error('saddling never seen in progress'));
          else requestAnimationFrame(check);
        };
        requestAnimationFrame(check);
      }),
    [id, box],
  );

/**
 * Records, frame by frame, the view of the stable and whether the veil shows (`window.__views`),
 * and every frame in which a screen shows the wrong scene without a veil in front (`window.__rec`:
 * the stable screen without the stable scene or in the middle of a scene switch, the ride without
 * the arena), together with the screens and scenes seen at all.
 */
const startRecorder = (page) =>
  page.evaluate(() => {
    const rec = { bad: [], screens: [], kinds: [] };
    window.__rec = rec;
    window.__views = [];
    const frame = () => {
      const hook = window.__zhfTest;
      const screen = hook.screen();
      const scene = hook.scene();
      const veilEl = document.querySelector('[data-overlay="veil"]');
      const veil = Boolean(veilEl) && !veilEl.hidden;
      if (screen && !rec.screens.includes(screen)) rec.screens.push(screen);
      if (scene?.kind && !rec.kinds.includes(scene.kind)) rec.kinds.push(scene.kind);
      if (scene) {
        const wrong =
          screen === 'stable'
            ? scene.kind !== 'stable' || scene.switching
            : scene.kind === 'stable' || scene.switching;
        if (wrong && !veil) rec.bad.push({ screen, kind: scene.kind, switching: scene.switching });
      }
      if (screen === 'stable') {
        window.__views.push({ view: hook.stable()?.view ?? null, veil });
      }
      requestAnimationFrame(frame);
    };
    requestAnimationFrame(frame);
  });
const recorded = (page) => page.evaluate(() => window.__rec);

/** Mean brightness (0..1) of a window of the arena picture; the window and the limits were
 * measured in ride.spec.js (the horse seen from behind at 640 x 400) and ride-pony.spec.js (the
 * pony, lower in the picture): grey above 0.45, black below 0.35. */
const brightnessAt = (page, centreY) =>
  page.evaluate(
    (y0) =>
      new Promise((resolve) => {
        requestAnimationFrame(() => {
          const canvas = document.querySelector('canvas.scene-canvas');
          const w = Math.round(canvas.width * 0.05);
          const h = Math.round(canvas.height * 0.08);
          const x = Math.round(canvas.width * 0.5 - w / 2);
          const y = Math.round(canvas.height * y0 - h / 2);
          const probe = document.createElement('canvas');
          probe.width = 16;
          probe.height = 12;
          const context = probe.getContext('2d', { willReadFrequently: true });
          context.drawImage(canvas, x, y, w, h, 0, 0, probe.width, probe.height);
          const { data } = context.getImageData(0, 0, probe.width, probe.height);
          let sum = 0;
          for (let i = 0; i < data.length; i += 4) {
            sum += 0.2126 * data[i] + 0.7152 * data[i + 1] + 0.0722 * data[i + 2];
          }
          resolve(sum / (data.length / 4) / 255);
        });
      }),
    centreY,
  );
/** The mean of four frames, which smooths the camera sway. */
async function meanBrightness(page, centreY) {
  let sum = 0;
  for (let i = 0; i < 4; i++) sum += await brightnessAt(page, centreY);
  return sum / 4;
}
const HORSE_Y = 0.72;
const PONY_Y = 0.66;

const startCourse = async (page) => {
  await page.locator('[data-course="1"]').click();
  await page.locator('[data-action="go"]').click();
  return waitForRide(page, 'course');
};
const pauseOpen = async (page) => {
  await page.keyboard.press('Escape');
  await page.waitForFunction(() => window.__zhfTest.ride().paused);
};
/** Taps "Ride" and then `id` of the choice (it works at the first tap, saddling or not). */
const chooseRide = async (page, id) => {
  await press(page, 'ride');
  await viewIs(page, 'rideChoice');
  await press(page, id);
};
/** Waits for a few frames, so that a resize or a language change has been laid out. */
const nextFrames = (page, count = 4) =>
  page.evaluate(
    (n) =>
      new Promise((resolve) => {
        let frames = 0;
        const tick = () => (++frames > n ? resolve() : requestAnimationFrame(tick));
        requestAnimationFrame(tick);
      }),
    count,
  );
const overlaps = (a, b) =>
  a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;
const within = (point, r) =>
  point.x >= r.x && point.x <= r.x + r.width && point.y >= r.y && point.y <= r.y + r.height;
/** The style of a button as the child sees it. */
const lookOf = (page, selector) =>
  page.locator(selector).evaluate((el) => {
    const style = getComputedStyle(el);
    const r = el.getBoundingClientRect();
    return {
      className: el.className,
      background: style.backgroundColor,
      color: style.color,
      border: `${style.borderTopWidth} ${style.borderTopStyle} ${style.borderTopColor}`,
      width: r.width,
      height: r.height,
      text: el.textContent.trim(),
    };
  });

test.describe('"Ride" in the close view', () => {
  test('chooses the horse for good, saddles it and shows the choice in the same step', async ({
    page,
    browserName,
  }) => {
    test.setTimeout(150_000);
    const watch = watchPage(page);
    await openClose(page, browserName, rideSave());
    await page.keyboard.press('ArrowRight');
    await page.waitForFunction(() => window.__zhfTest.stable()?.box === 2, null, WAIT);
    await settled(page);
    expect((await storeSection(page, 'stable')).selectedBox).toBe(1);
    const atTap = await page.evaluate(() => {
      document.querySelector('[data-stable-button="ride"]').click();
      const s = window.__zhfTest.stable();
      return { view: s.view, ids: s.buttons.map((b) => b.id).sort() };
    });
    expect(atTap.view).toBe('rideChoice');
    expect(atTap.ids).toEqual(['back', 'rideCourse', 'rideFree']);
    expect((await storeSection(page, 'stable')).selectedBox).toBe(2);
    // saddling runs on its own; nothing else to tap
    await settled(page);
    const s = await snap(page);
    expect(horseOf(s, 2).saddled).toBe(true);
    expect(s.boxes.find((b) => b.box === 2).front).toBe(false);
    // the horse stays chosen after a reload
    await page.reload();
    await page.locator('[data-screen="menu"]').waitFor();
    expect((await storeSection(page, 'stable')).selectedBox).toBe(2);
    // a tap on "Ride" at another horse chooses only that one
    await page.evaluate(() => window.__zhfTest.go('stable', { entry: 'toStable' }));
    await viewIs(page, 'close');
    await settled(page);
    await page.keyboard.press('ArrowLeft');
    await page.waitForFunction(() => window.__zhfTest.stable()?.box === 1, null, WAIT);
    await settled(page);
    await press(page, 'ride');
    await viewIs(page, 'rideChoice');
    expect((await storeSection(page, 'stable')).selectedBox).toBe(1);
    expect(watch.errors).toEqual([]);
  });

  test('with open needs and a dirty box "Ride" works at once, without a hint; the horse is fully in view; no music, the stable ambience', async ({
    page,
    browserName,
  }) => {
    test.setTimeout(150_000);
    const watch = watchPage(page);
    await openClose(page, browserName, needySave());
    const close = await snap(page);
    expect(horseOf(close, 1).open.length).toBeGreaterThan(0);
    expect(close.buttons.find((b) => b.id === 'ride').disabled).toBe(false);
    await expect(page.locator('.stable-bubble')).toBeHidden();
    await press(page, 'ride');
    await viewIs(page, 'rideChoice');
    await settled(page);
    await expect(page.locator('.stable-bubble')).toBeHidden();
    const s = await snap(page);
    expect(horseOf(s, 1).saddled).toBe(true);
    // the front wall of the box is out of the way; head, hooves and bedding are in the picture
    // and none of the buttons covers them
    expect(s.boxes.find((b) => b.box === 1).front).toBe(false);
    const buttons = s.buttons.map((b) => b.rect);
    for (const key of ['mouth', 'pet', 'bedding']) {
      expect(s.anchors[key].visible, key).toBe(true);
      expect(
        buttons.some((r) => within(s.anchors[key], r)),
        `${key} under a button`,
      ).toBe(false);
    }
    // no music; the stable ambience goes on
    await expect
      .poll(async () => (await page.evaluate(() => window.__zhfTest.audio())).ambiencePlaying)
      .toBe(true);
    expect(await page.evaluate(() => window.__zhfTest.audio())).toMatchObject({
      ambience: 'stable',
      musicPlaying: false,
    });
    expect(watch.errors).toEqual([]);
  });

  test('the choice buttons are green, big enough, with a symbol and a text; "Back" is light with a frame', async ({
    page,
    browserName,
  }) => {
    test.setTimeout(150_000);
    await openClose(page, browserName, rideSave());
    await page.mouse.move(0, 0); // no hover colour
    const rideLook = await lookOf(page, '[data-stable-button="ride"]');
    await press(page, 'ride');
    await viewIs(page, 'rideChoice');
    await settled(page);
    await page.mouse.move(0, 0);
    const s = await snap(page);
    const rectOf = (id) => s.buttons.find((x) => x.id === id).rect;
    for (const id of ['rideFree', 'rideCourse']) {
      expect(rectOf(id).width).toBeGreaterThanOrEqual(64);
      expect(rectOf(id).height).toBeGreaterThanOrEqual(64);
    }
    // a visible gap between the two big buttons, and "Back" is big enough
    const free = rectOf('rideFree');
    const course = rectOf('rideCourse');
    const gap = Math.max(
      course.x - (free.x + free.width),
      free.x - (course.x + course.width),
      course.y - (free.y + free.height),
      free.y - (course.y + course.height),
    );
    expect(gap).toBeGreaterThan(0);
    expect(rectOf('back').width).toBeGreaterThanOrEqual(44);
    expect(rectOf('back').height).toBeGreaterThanOrEqual(44);
    const free2 = await lookOf(page, '[data-stable-button="rideFree"]');
    const course2 = await lookOf(page, '[data-stable-button="rideCourse"]');
    const back = await lookOf(page, '[data-stable-button="back"]');
    expect(free2.text).toBe('Free Riding');
    expect(course2.text).toBe('Courses');
    const icons = await page.evaluate(() =>
      ['rideFree', 'rideCourse'].map((id) =>
        Boolean(document.querySelector(`[data-stable-button="${id}"] svg`)),
      ),
    );
    expect(icons).toEqual([true, true]);
    // green like "Ride", both the same
    expect(free2.background).toBe(rideLook.background);
    expect(course2.background).toBe(rideLook.background);
    expect(free2.className).toContain('stable-btn-ride');
    const hex = (c) =>
      `#${c
        .match(/\d+/g)
        .slice(0, 3)
        .map((n) => Number(n).toString(16).padStart(2, '0'))
        .join('')}`;
    expect(contrastRatio(hex(free2.color), hex(free2.background))).toBeGreaterThanOrEqual(4.5);
    // "Back" is light with a frame and not green
    expect(back.background).not.toBe(rideLook.background);
    expect(contrastRatio(hex(back.color), hex(back.background))).toBeGreaterThanOrEqual(4.5);
    expect(back.border).toMatch(/^[1-9]\d*(\.\d+)?px solid rgb\(/);
    // the group is named for assistive technology while the choice is open
    await expect(page.locator('[data-slot="strip"]')).toHaveAttribute('role', 'group');
    await press(page, 'back');
    await viewIs(page, 'close');
    await expect(page.locator('[data-slot="strip"]')).not.toHaveAttribute('role', 'group');
  });

  for (const how of ['Back', 'Esc']) {
    test(`"${how}" leads straight to the close view of the same horse without saddle; no entry steps, no veil`, async ({
      page,
      browserName,
    }) => {
      test.setTimeout(150_000);
      await openClose(page, browserName, rideSave({ selectedBox: 1 }));
      await page.keyboard.press('ArrowRight');
      await page.waitForFunction(() => window.__zhfTest.stable()?.box === 2, null, WAIT);
      await settled(page);
      await press(page, 'ride');
      await viewIs(page, 'rideChoice');
      await settled(page);
      expect(horseOf(await snap(page), 2).saddled).toBe(true);
      await startRecorder(page);
      if (how === 'Back') await press(page, 'back');
      else await page.keyboard.press('Escape');
      await viewIs(page, 'close');
      // a few more frames: nothing else shows up
      await nextFrames(page, 10);
      const views = await page.evaluate(() => window.__views);
      const seen = [...new Set(views.map((x) => x.view))];
      expect(
        seen.every((v) => ['rideChoice', 'close'].includes(v)),
        seen.join(),
      ).toBe(true);
      const firstClose = views.findIndex((x) => x.view === 'close');
      expect(views.slice(firstClose).every((x) => x.view === 'close' && !x.veil)).toBe(true);
      await settled(page);
      const s = await snap(page);
      expect(s.view).toBe('close');
      expect(s.box).toBe(2);
      expect(horseOf(s, 2).saddled).toBe(false);
      expect((await storeSection(page, 'stable')).selectedBox).toBe(2);
    });
  }

  test('the choice works at the first tap while saddling still runs: free riding with the pony', async ({
    page,
    browserName,
  }) => {
    test.setTimeout(150_000);
    const watch = watchPage(page);
    await openClose(page, browserName, rideSave({ selectedBox: 2 }));
    const during = await rideAndTapDuringSaddling(page, 'rideFree');
    expect(during.before.view).toBe('rideChoice');
    expect(during.before.ids).toEqual(['back', 'rideCourse', 'rideFree']);
    expect(during.before.settled).toBe(false);
    // the veil covers at once and the saddle is already off (no picture in between)
    expect(during.after.veil).toBe(true);
    expect(during.after.saddled).toBe(false);
    expect(during.veilTransition).toBe('0s');
    expect(during.veilOpacity).toBe('1');
    await screenIs(page, 'ride');
    const ride = await waitForRide(page, 'free');
    // size, coat and marking of the horse of box 2
    expect(ride.horseSize).toBe('pony');
    expect(await page.evaluate(() => window.__zhfTest.ridingUnit().box)).toBe(2);
    expect(await meanBrightness(page, PONY_Y)).toBeGreaterThan(0.45);
    const stable = await storeSection(page, 'stable');
    expect(stable.selectedBox).toBe(2);
    expect(stable.horses[2]).toMatchObject({ coat: 'grey', marking: 'star', size: 'pony' });
    expect(watch.errors).toEqual([]);
  });

  test('"Courses" opens the course selection with music; "Back" leads to the stable again', async ({
    page,
    browserName,
  }) => {
    test.setTimeout(150_000);
    const watch = watchPage(page);
    await openClose(page, browserName, rideSave({ selectedBox: 3 }));
    await rideAndTapDuringSaddling(page, 'rideCourse');
    await screenIs(page, 'courseSelect');
    const audio = await page.evaluate(() => window.__zhfTest.audio());
    expect(audio.musicPlaying).toBe(true);
    expect(audio.ambience).toBe(null);
    await page.locator('[data-action="back"]').click();
    await screenIs(page, 'stable');
    await viewIs(page, 'close');
    await settled(page);
    const s = await snap(page);
    expect(s.box).toBe(3);
    const horse = horseOf(s, 3);
    expect(horse.saddled).toBe(false);
    expect(horse.blanketVisible).toBe(true);
    expect((await storeSection(page, 'stable')).horses[3].blanket).toBe(true);
    // after a visit of the main menu "Back" leads to the menu again
    await press(page, 'back'); // close view -> aisle
    await viewIs(page, 'aisle');
    await press(page, 'back'); // aisle -> menu
    await page.locator('[data-screen="menu"]').waitFor();
    await page.locator('[data-entry="courses"]').click();
    await page.locator('[data-action="back"]').click();
    await page.locator('[data-screen="menu"]').waitFor();
    expect(watch.errors).toEqual([]);
  });

  test('a black horse with a blanket: the blanket is gone from the first tap while saddled, back with "Back"', async ({
    page,
    browserName,
  }) => {
    test.setTimeout(150_000);
    const watch = watchPage(page);
    await openClose(page, browserName, rideSave({ selectedBox: 3 }));
    expect(horseOf(await snap(page), 3).blanketVisible).toBe(true);
    // in the middle of saddling: saddle on, blanket already off; "Back" takes the saddle off in
    // the same task
    const mid = await rideAndTapDuringSaddling(page, 'back', 3);
    expect(mid.before).toMatchObject({ saddled: true, blanketVisible: false, settled: false });
    expect(mid.after).toMatchObject({ view: 'close', saddled: false, veil: false });
    await settled(page);
    const back = horseOf(await snap(page), 3);
    expect(back.saddled).toBe(false);
    expect(back.blanketVisible).toBe(true);
    // fully saddled
    await press(page, 'ride');
    await viewIs(page, 'rideChoice');
    await settled(page);
    const saddled = horseOf(await snap(page), 3);
    expect(saddled.saddled).toBe(true);
    expect(saddled.blanketVisible).toBe(false);
    await press(page, 'back');
    await viewIs(page, 'close');
    await settled(page);
    const again = horseOf(await snap(page), 3);
    expect(again.saddled).toBe(false);
    expect(again.blanketVisible).toBe(true);
    expect((await storeSection(page, 'stable')).horses[3].blanket).toBe(true);
    expect((await storeSection(page, 'stable')).selectedBox).toBe(3);
    expect(watch.errors).toEqual([]);
  });

  test('left in the middle of saddling: back at the stable by the menu, "To stable" or the course selection no horse is saddled, the blanket is back', async ({
    page,
    browserName,
  }) => {
    test.setTimeout(180_000);
    const watch = watchPage(page);
    await openClose(page, browserName, rideSave({ selectedBox: 3 }));
    // the course selection, then the main menu, then the stable
    const left = await rideAndTapDuringSaddling(page, 'rideCourse', 3);
    expect(left.before).toMatchObject({ saddled: true, blanketVisible: false, settled: false });
    await screenIs(page, 'courseSelect');
    await page.evaluate(() => window.__zhfTest.go('menu'));
    await page.locator('[data-entry="stable"]').click();
    await screenIs(page, 'stable');
    await settled(page);
    const viaMenu = await snap(page);
    expect(viaMenu.horses.every((h) => h.saddled === false)).toBe(true);
    expect(horseOf(viaMenu, 3).blanketVisible).toBe(true);
    expect((await storeSection(page, 'stable')).horses[3].blanket).toBe(true);
    // free riding, then "To stable" from the pause menu
    await page.evaluate(() => window.__zhfTest.go('stable', { entry: 'toStable' }));
    await viewIs(page, 'close');
    await settled(page);
    await rideAndTapDuringSaddling(page, 'rideFree', 3);
    await waitForRide(page, 'free');
    await pauseOpen(page);
    await page.locator('[data-action="toStable"]').click();
    await screenIs(page, 'stable');
    await viewIs(page, 'close');
    await settled(page);
    expect((await snap(page)).horses.every((h) => h.saddled === false)).toBe(true);
    expect(watch.errors).toEqual([]);
  });

  test('a lost graphics context in the middle of saddling: after the restore it is saddled and the choice works', async ({
    page,
    browserName,
  }) => {
    test.setTimeout(150_000);
    const watch = watchPage(page);
    await openClose(page, browserName, rideSave({ selectedBox: 3 }));
    // the context goes away while the horse is still being saddled
    const lost = await page.evaluate(
      () =>
        new Promise((resolve, reject) => {
          document.querySelector('[data-stable-button="ride"]').click();
          let frames = 0;
          const check = () => {
            const s = window.__zhfTest.stable();
            const horse = s.horses.find((h) => h.box === 3);
            if (horse?.saddled && !s.settled) resolve(window.__zhfTest.loseContext());
            else if (++frames > 600) reject(new Error('saddling never seen in progress'));
            else requestAnimationFrame(check);
          };
          requestAnimationFrame(check);
        }),
    );
    expect(lost).toBe(true);
    await page.waitForFunction(() => window.__zhfTest.stable()?.lost === true, null, WAIT);
    expect(await page.evaluate(() => window.__zhfTest.restoreContext())).toBe(true);
    await page.waitForFunction(() => window.__zhfTest.stable()?.lost === false, null, WAIT);
    await settled(page);
    const s = await snap(page);
    expect(ids(s)).toEqual(['back', 'rideCourse', 'rideFree']);
    expect(horseOf(s, 3).saddled).toBe(true);
    expect(horseOf(s, 3).blanketVisible).toBe(false);
    await press(page, 'rideCourse');
    await screenIs(page, 'courseSelect');
    expect(watch.errors).toEqual([]);
  });

  test('a lost graphics context in the middle of the choice: after the restore it is saddled and works', async ({
    page,
    browserName,
  }) => {
    test.setTimeout(150_000);
    const watch = watchPage(page);
    await openClose(page, browserName, rideSave({ selectedBox: 3 }));
    await press(page, 'ride');
    await viewIs(page, 'rideChoice');
    await settled(page);
    expect(await page.evaluate(() => window.__zhfTest.loseContext())).toBe(true);
    await page.waitForFunction(() => window.__zhfTest.stable()?.lost === true, null, WAIT);
    expect(await page.evaluate(() => window.__zhfTest.restoreContext())).toBe(true);
    await page.waitForFunction(() => window.__zhfTest.stable()?.lost === false, null, WAIT);
    await settled(page);
    const s = await snap(page);
    expect(ids(s)).toEqual(['back', 'rideCourse', 'rideFree']);
    expect(horseOf(s, 3).saddled).toBe(true);
    expect(horseOf(s, 3).blanketVisible).toBe(false);
    await press(page, 'rideCourse');
    await screenIs(page, 'courseSelect');
    expect(watch.errors).toEqual([]);
  });
});

test.describe('from the choice onto the riding ground', () => {
  test('the four new ways never show a half built scene; the blanket goes with the start of the riding unit', async ({
    page,
    browserName,
  }) => {
    test.setTimeout(180_000);
    const watch = watchPage(page);
    await openClose(page, browserName, needySave({ selectedBox: 3 }));
    expect((await storeSection(page, 'stable')).horses[3].blanket).toBe(true);
    await startRecorder(page);
    // 1. from the choice into free riding
    await chooseRide(page, 'rideFree');
    await screenIs(page, 'ride');
    await waitForRide(page, 'free');
    await page.waitForFunction(() => window.__zhfTest.ridingUnit()?.active === true);
    // the ride starts a riding unit for this horse and the blanket is off from then on
    expect(await page.evaluate(() => window.__zhfTest.ridingUnit().box)).toBe(3);
    expect((await storeSection(page, 'stable')).horses[3].blanket).toBe(false);
    // 2. "To stable" from the pause menu of a ride that began with the choice
    await pauseOpen(page);
    await page.locator('[data-action="toStable"]').click();
    await screenIs(page, 'stable');
    await viewIs(page, 'close');
    await settled(page);
    expect((await snap(page)).box).toBe(3);
    // 3. from the choice into the course selection, 4. "Back" from there
    await chooseRide(page, 'rideCourse');
    await screenIs(page, 'courseSelect');
    await page.locator('[data-action="back"]').click();
    await screenIs(page, 'stable');
    await viewIs(page, 'close');
    await settled(page);
    expect((await recorded(page)).bad).toEqual([]);
    expect(watch.errors).toEqual([]);
  });

  test('a course started after the choice is ridden with this horse; "To stable" in the pre-start and in the course ride', async ({
    page,
    browserName,
  }) => {
    test.setTimeout(180_000);
    const watch = watchPage(page);
    await openClose(page, browserName, rideSave({ selectedBox: 2 }));
    await chooseRide(page, 'rideCourse');
    await screenIs(page, 'courseSelect');
    const prestart = await startCourse(page);
    expect(prestart.hud.phase).toBe('prestart');
    expect(prestart.horseSize).toBe('pony');
    expect(await page.evaluate(() => window.__zhfTest.ridingUnit().box)).toBe(2);
    // the pause menu of the pre-start offers "To stable"
    await pauseOpen(page);
    await expect(page.locator('[data-action="toStable"]')).toBeVisible();
    await expect(page.locator('[data-action="toStable"]')).toHaveText('To stable');
    await page.locator('[data-action="resume"]').click();
    await page.waitForFunction(() => window.__zhfTest.ride().paused === false);
    // over the start line: still this horse, and the pause menu of the ride has it as well
    await rideCourseOne(page, { stopWhen: (state) => state.hud.phase !== 'prestart' });
    const underWay = await rideState(page);
    expect(underWay.hud.phase).not.toBe('prestart');
    expect(underWay.horseSize).toBe('pony');
    expect(await page.evaluate(() => window.__zhfTest.horseSize())).toBe('pony');
    expect(await page.evaluate(() => window.__zhfTest.ridingUnit().box)).toBe(2);
    await pauseOpen(page);
    await expect(page.locator('[data-action="toStable"]')).toHaveText('To stable');
    await page.locator('[data-action="toStable"]').click();
    await screenIs(page, 'stable');
    await viewIs(page, 'close');
    await settled(page);
    expect((await snap(page)).box).toBe(2);
    expect(watch.errors).toEqual([]);
  });

  test('"To stable" from the course ride counts as an abort without a rating; the jump that was made counts', async ({
    page,
    browserName,
  }) => {
    test.setTimeout(240_000);
    const watch = watchPage(page);
    await openClose(page, browserName, rideSave({ selectedBox: 1, settings: { aidCourse: true } }));
    await chooseRide(page, 'rideCourse');
    await screenIs(page, 'courseSelect');
    await startCourse(page);
    // over the start line to behind the first jump
    await rideCourseOne(page, {
      stopWhen: (ride) => ride.hud.phase === 'riding' && ride.hud.nextLabel === 2,
    });
    expect((await rideState(page)).hud.phase).toBe('riding');
    await pauseOpen(page);
    await page.locator('[data-action="toStable"]').click();
    await screenIs(page, 'stable');
    await viewIs(page, 'close');
    await settled(page);
    expect((await snap(page)).box).toBe(1);
    const progress = await storeSection(page, 'progress');
    expect(progress).toMatchObject({ unlocked: 1, finishedRides: 0, courses: {} });
    expect(progress.badges).toEqual({ firstJump: expect.any(String) });
    expect(progress.jumps).toBeGreaterThanOrEqual(1);
    expect(watch.errors).toEqual([]);
  });

  test('"Back" of the course selection leads to the stable after "To courses" from the results and from the pause menu; after a visit of the menu it leads to the menu', async ({
    page,
    browserName,
  }) => {
    test.setTimeout(180_000);
    const watch = watchPage(page);
    await openClose(
      page,
      browserName,
      rideSave({ selectedBox: 2, extra: { progress: { unlocked: 2 } } }),
    );
    const backToStable = async () => {
      await page.locator('[data-action="back"]').click();
      await screenIs(page, 'stable');
      await viewIs(page, 'close');
      await settled(page);
      const s = await snap(page);
      expect(s.box).toBe(2);
      expect(s.horses.every((h) => h.saddled === false)).toBe(true);
      expect((await storeSection(page, 'stable')).selectedBox).toBe(2);
    };
    // from the results
    await chooseRide(page, 'rideCourse');
    await screenIs(page, 'courseSelect');
    await page.evaluate((params) => window.__zhfTest.go('results', params), RESULT);
    await page.locator('[data-action="toSelect"]').click();
    await screenIs(page, 'courseSelect');
    await backToStable();
    // from the pause menu of a course ride
    await chooseRide(page, 'rideCourse');
    await screenIs(page, 'courseSelect');
    await startCourse(page);
    await pauseOpen(page);
    await page.locator('[data-action="quit"]').click();
    await screenIs(page, 'courseSelect');
    await backToStable();
    // a visit of the stable ends it
    await chooseRide(page, 'rideCourse');
    await screenIs(page, 'courseSelect');
    await page.evaluate(() => window.__zhfTest.go('stable', { entry: 'toStable' }));
    await viewIs(page, 'close');
    await settled(page);
    await page.evaluate(() => window.__zhfTest.go('courseSelect'));
    await screenIs(page, 'courseSelect');
    await page.locator('[data-action="back"]').click();
    await page.locator('[data-screen="menu"]').waitFor();
    // and so does a visit of the main menu
    await page.evaluate(() => window.__zhfTest.go('stable', { entry: 'toStable' }));
    await viewIs(page, 'close');
    await settled(page);
    await chooseRide(page, 'rideCourse');
    await screenIs(page, 'courseSelect');
    await page.evaluate(() => window.__zhfTest.go('menu'));
    await page.locator('[data-entry="courses"]').click();
    await page.locator('[data-action="back"]').click();
    await page.locator('[data-screen="menu"]').waitFor();
    expect(watch.errors).toEqual([]);
  });

  test('after riding through the choice the pause menu still says "To menu" for free riding', async ({
    page,
    browserName,
  }) => {
    test.setTimeout(150_000);
    await openClose(page, browserName, rideSave({ selectedBox: 1 }));
    await chooseRide(page, 'rideFree');
    await waitForRide(page, 'free');
    await pauseOpen(page);
    await expect(page.locator('[data-action="quit"]')).toHaveText('To menu');
    await page.locator('[data-action="quit"]').click();
    await page.locator('[data-screen="menu"]').waitFor();
  });

  test('the name of the horse in the course selection is the current one: renamed in the stable, not translated', async ({
    page,
    browserName,
  }) => {
    test.setTimeout(150_000);
    const progress = {
      unlocked: 1,
      courses: { 1: { stars: 2, faults: 4, timeCs: 5000, horseBox: 3 } },
    };
    await openClose(page, browserName, rideSave({ selectedBox: 3, extra: { progress } }));
    await press(page, 'looks');
    await viewIs(page, 'editor');
    await page.locator('[data-field="horseName"]').fill('Donner');
    await expect
      .poll(async () => (await storeSection(page, 'stable')).horses[3].name)
      .toBe('Donner');
    await press(page, 'editorBack');
    await viewIs(page, 'close');
    await settled(page);
    await chooseRide(page, 'rideCourse');
    await screenIs(page, 'courseSelect');
    await expect(page.locator('[data-course="1"] [data-best-horse]')).toHaveText('with Donner');
    // the name is not translated
    await page.evaluate(() => window.__zhfTest.setLanguage('de'));
    await expect(page.locator('[data-course="1"] [data-best-horse]')).toHaveText('mit Donner');
  });

  test('the default name of a horse follows the language in the course selection', async ({
    page,
    browserName,
  }) => {
    await openGameMenu(page, test, browserName, {
      save: {
        version: 2,
        stable: {
          horses: { 1: { name: 'Blitz' }, 2: { size: 'pony', coat: 'grey', marking: 'star' } },
          selectedBox: 2,
          metBoxes: [2],
          nameAnswered: true,
        },
        settings: { lang: 'en', stableHelpSeen: true },
        progress: {
          unlocked: 1,
          courses: { 1: { stars: 2, faults: 4, timeCs: 5000, horseBox: 2 } },
        },
      },
    });
    await page.locator('[data-entry="courses"]').click();
    await expect(page.locator('[data-course="1"] [data-best-horse]')).toHaveText('with Sunny');
    await page.evaluate(() => window.__zhfTest.setLanguage('de'));
    await expect(page.locator('[data-course="1"] [data-best-horse]')).toHaveText('mit Sonne');
  });
});

test.describe('riding from the main menu', () => {
  for (const mode of ['free', 'course']) {
    test(`${mode}: the main menu rides the chosen black horse, groomed, without the stable and without saddling`, async ({
      page,
      browserName,
    }) => {
      test.setTimeout(150_000);
      const watch = watchPage(page);
      await openGameMenu(page, test, browserName, { save: needySave({ selectedBox: 3 }) });
      await startRecorder(page);
      const ride = mode === 'free' ? await startFreeRide(page) : await startMenuCourse(page);
      expect(ride.horseSize).toBe('horse');
      expect(await page.evaluate(() => window.__zhfTest.horseSize())).toBe('horse');
      expect(await page.evaluate(() => window.__zhfTest.ridingUnit().box)).toBe(3);
      // the black coat of box 3 (the sand around the horse is bright)
      expect(await meanBrightness(page, HORSE_Y)).toBeLessThan(0.35);
      // sweaty, dirty box and blanket in the stable: the blanket is off with the riding unit
      expect((await storeSection(page, 'stable')).horses[3].blanket).toBe(false);
      // no way through the stable: neither its screen nor its scene was ever there
      const rec = await recorded(page);
      expect(rec.screens).not.toContain('stable');
      expect(rec.kinds).not.toContain('stable');
      expect(rec.bad).toEqual([]);
      // "To stable" is there as well, and leads to the close view of this horse
      await pauseOpen(page);
      await expect(page.locator('[data-action="toStable"]')).toHaveText('To stable');
      await page.locator('[data-action="toStable"]').click();
      await screenIs(page, 'stable');
      await viewIs(page, 'close');
      await settled(page);
      expect((await snap(page)).box).toBe(3);
      expect(watch.errors).toEqual([]);
    });
  }
});

/** Course 1 from the main menu: selection, card, "Go". */
async function startMenuCourse(page) {
  await page.locator('[data-entry="courses"]').click();
  return startCourse(page);
}

test.describe('"To stable" from the riding ground', () => {
  test('the pause menu of free riding leads to the close view of the ridden horse', async ({
    page,
    browserName,
  }) => {
    test.setTimeout(150_000);
    const watch = watchPage(page);
    await openGameMenu(page, test, browserName, { save: rideSave({ selectedBox: 3 }) });
    await startFreeRide(page);
    await pauseOpen(page);
    const buttons = page.locator('[data-overlay="pause"] [data-action]:visible');
    await expect(buttons).toHaveCount(6);
    await expect(page.locator('[data-action="toStable"]')).toHaveText('To stable');
    // light with a frame like "To menu" and big enough
    await page.mouse.move(0, 0);
    const toStable = await lookOf(page, '[data-action="toStable"]');
    const quit = await lookOf(page, '[data-action="quit"]');
    expect(toStable.className).toBe(quit.className);
    expect(toStable.background).toBe(quit.background);
    expect(toStable.border).toBe(quit.border);
    expect(toStable.width).toBeGreaterThanOrEqual(44);
    expect(toStable.height).toBeGreaterThanOrEqual(44);
    await page.locator('[data-action="toStable"]').click();
    await screenIs(page, 'stable');
    await viewIs(page, 'close');
    await settled(page);
    const s = await snap(page);
    expect(s.box).toBe(3);
    expect(horseOf(s, 3).saddled).toBe(false);
    expect(s.horses.every((h) => h.saddled === false)).toBe(true);
    expect(watch.errors).toEqual([]);
  });

  test('the results screen offers "To stable" next to the other buttons', async ({
    page,
    browserName,
  }) => {
    test.setTimeout(150_000);
    await openGameMenu(page, test, browserName, {
      save: rideSave({ selectedBox: 2, extra: { progress: { unlocked: 2 } } }),
    });
    await page.evaluate((params) => window.__zhfTest.go('results', params), RESULT);
    await expect(page.locator('.results-horse')).toContainText('Sunny');
    const actions = await page
      .locator('.panel-results [data-action]')
      .evaluateAll((nodes) => nodes.map((n) => n.dataset.action));
    expect(actions).toEqual(['again', 'next', 'toSelect', 'toStable']);
    await page.mouse.move(0, 0);
    const toSelect = await lookOf(page, '[data-action="toSelect"]');
    const toStable = await lookOf(page, '[data-action="toStable"]');
    expect(toStable.className).toBe(toSelect.className);
    expect(toStable.background).toBe(toSelect.background);
    expect(toStable.border).toBe(toSelect.border);
    expect(toStable.text).toBe('To stable');
    expect(toStable.width).toBeGreaterThanOrEqual(44);
    expect(toStable.height).toBeGreaterThanOrEqual(44);
    await page.locator('[data-action="toStable"]').click();
    await screenIs(page, 'stable');
    await viewIs(page, 'close');
    await settled(page);
    expect((await snap(page)).box).toBe(2);
  });

  test(
    '568 x 320: the choice and the buttons of the pause menu are reachable',
    { tag: '@variant' },
    async ({ page, browserName }) => {
      test.setTimeout(150_000);
      await page.setViewportSize({ width: 568, height: 320 });
      await openClose(page, browserName, rideSave());
      await press(page, 'ride');
      await viewIs(page, 'rideChoice');
      await settled(page);
      const s = await snap(page);
      const free = s.buttons.find((b) => b.id === 'rideFree').rect;
      const course = s.buttons.find((b) => b.id === 'rideCourse').rect;
      for (const r of [free, course]) {
        expect(r.x).toBeGreaterThanOrEqual(0);
        expect(r.y).toBeGreaterThanOrEqual(0);
        expect(r.x + r.width).toBeLessThanOrEqual(568);
        expect(r.y + r.height).toBeLessThanOrEqual(320);
      }
      expect(overlaps(free, course)).toBe(false);
      expect(await page.evaluate(() => document.scrollingElement.scrollHeight <= innerHeight)).toBe(
        true,
      );
      for (const id of ['rideFree', 'rideCourse']) {
        const hit = await page.evaluate((buttonId) => {
          const el = document.querySelector(`[data-stable-button="${buttonId}"]`);
          const r = el.getBoundingClientRect();
          const top = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2);
          return el.contains(top);
        }, id);
        expect(hit, id).toBe(true);
      }
      // the pause menu of the ride
      await page.evaluate(() => window.__zhfTest.go('menu'));
      await page.locator('[data-screen="menu"]').waitFor();
      await startFreeRide(page);
      await pauseOpen(page);
      const fits = await page.evaluate(() => {
        const out = [];
        for (const el of document.querySelectorAll('[data-overlay="pause"] [data-action]')) {
          if (el.offsetParent === null) continue;
          const r = el.getBoundingClientRect();
          const top = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2);
          out.push({
            action: el.dataset.action,
            inside: r.top >= 0 && r.bottom <= innerHeight && r.left >= 0 && r.right <= innerWidth,
            hit: el.contains(top),
          });
        }
        const panel = document.querySelector('.panel-pause');
        return { out, scroll: panel.scrollHeight <= panel.clientHeight };
      });
      expect(
        fits.out.every((x) => x.inside && x.hit),
        JSON.stringify(fits.out),
      ).toBe(true);
      expect(fits.scroll).toBe(true);
    },
  );
});

test.describe('the choice on tablets', () => {
  test('1024 x 768 and 1280 x 800, English and German: two square buttons with the whole label', async ({
    page,
    browserName,
  }) => {
    test.setTimeout(150_000);
    await page.setViewportSize({ width: 1024, height: 768 });
    await openClose(page, browserName, rideSave());
    await press(page, 'ride');
    await viewIs(page, 'rideChoice');
    await settled(page);
    for (const [width, height] of [
      [1024, 768],
      [1280, 800],
    ]) {
      await page.setViewportSize({ width, height });
      await nextFrames(page);
      for (const lang of ['en', 'de']) {
        await page.evaluate((l) => window.__zhfTest.setLanguage(l), lang);
        await page.waitForFunction(
          (l) =>
            document.querySelector('[data-stable-button="rideCourse"]').textContent.trim() ===
            (l === 'de' ? 'Parcours' : 'Courses'),
          lang,
        );
        await nextFrames(page);
        const sizes = await page.evaluate(() =>
          ['rideFree', 'rideCourse'].map((id) => {
            const el = document.querySelector(`[data-stable-button="${id}"]`);
            const r = el.getBoundingClientRect();
            const label = el.querySelector('.stable-btn-label');
            return {
              id,
              width: r.width,
              height: r.height,
              cut: el.scrollWidth > el.clientWidth || label.scrollWidth > label.clientWidth,
              inside: r.right <= innerWidth && r.bottom <= innerHeight,
            };
          }),
        );
        for (const size of sizes) {
          const name = `${width}x${height} ${lang} ${size.id}`;
          expect(size.cut, `${name} cut off`).toBe(false);
          expect(size.inside, `${name} inside`).toBe(true);
          expect(size.width, name).toBeGreaterThanOrEqual(64);
          expect(Math.abs(size.width - size.height), `${name} square`).toBeLessThanOrEqual(8);
        }
      }
    }
  });
});

test.describe('results at 568 x 320', { tag: '@variant' }, () => {
  for (const lang of ['en', 'de']) {
    test(`${lang}: with six new badges every button, "To stable" included, is inside and can be hit, and so is every badge`, async ({
      page,
      browserName,
    }) => {
      await page.setViewportSize({ width: 568, height: 320 });
      await openGameMenu(page, test, browserName, {
        save: rideSave({ settings: { lang }, extra: { progress: { unlocked: 2 } } }),
      });
      const awarded = ['clean', 'oxerPro', 'comboPro', 'allOpen', 'starRider', 'busy'];
      await page.evaluate(
        (badges) =>
          window.__zhfTest.go('results', {
            courseId: 1,
            result: {
              courseId: 1,
              timeCs: 4827,
              faults: { knockdowns: 2, refusals: 1, timeFaults: 3, total: 15 },
              stars: 1,
            },
            isNewBest: true,
            unlockedCourse: 2,
            awarded: badges,
          }),
        awarded,
      );
      await expect(page.locator('[data-action="toStable"]')).toBeVisible();
      await expect(page.locator('.new-badges [data-badge]')).toHaveCount(awarded.length);
      const fits = await page.evaluate(() => {
        const out = [];
        const hitAt = (el) => {
          const r = el.getBoundingClientRect();
          const top = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2);
          return { r, hit: el.contains(top) };
        };
        for (const el of document.querySelectorAll('.panel-results [data-action]')) {
          const { r, hit } = hitAt(el);
          out.push({
            what: el.dataset.action,
            inside: r.top >= 0 && r.bottom <= innerHeight && r.right <= innerWidth,
            hit,
            big: r.width >= 44 && r.height >= 44,
          });
        }
        for (const el of document.querySelectorAll('.new-badges [data-badge]')) {
          const { r, hit } = hitAt(el);
          out.push({
            what: el.dataset.badge,
            inside: r.top >= 0 && r.bottom <= innerHeight && r.left >= 0 && r.right <= innerWidth,
            hit,
            big: true,
          });
        }
        const body = document.querySelector('.results-body');
        return { out, scroll: body.scrollHeight <= body.clientHeight + 1 };
      });
      expect(fits.out.length).toBe(4 + awarded.length);
      expect(
        fits.out.every((x) => x.inside && x.hit && x.big),
        JSON.stringify(fits.out),
      ).toBe(true);
      expect(fits.scroll).toBe(true);
    });
  }
});

test.describe('texts', () => {
  test('German texts of the choice, of the results and of the pause menu', async ({
    page,
    browserName,
  }) => {
    test.setTimeout(150_000);
    await openClose(page, browserName, rideSave({ settings: { lang: 'de' } }));
    await press(page, 'ride');
    await viewIs(page, 'rideChoice');
    await expect(page.locator('[data-stable-button="rideFree"]')).toHaveText('Freier Modus');
    await expect(page.locator('[data-stable-button="rideCourse"]')).toHaveText('Parcours');
    await page.evaluate((params) => window.__zhfTest.go('results', params), RESULT);
    await expect(page.locator('[data-action="toStable"]')).toHaveText('Zum Stall');
    await page.evaluate(() => window.__zhfTest.go('menu'));
    await page.locator('[data-screen="menu"]').waitFor();
    await startFreeRide(page);
    await pauseOpen(page);
    await expect(page.locator('[data-action="toStable"]')).toHaveText('Zum Stall');
  });
});
