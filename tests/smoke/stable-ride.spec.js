// STA-021 in the browser: riding the chosen horse (docs/specs/pferdestall/STA-021-reiten-gewaehltes-
// pferd.md): "Ride" chooses and saddles the horse, the choice works at the first tap, "Back" takes the
// saddle off, the two ways to the riding ground, "Back" of the course selection, "To stable" from
// the pause menu and the results. The tests read the stable through `__zhfTest.stable()` and wait
// for `settled` or states of the hook, never for fixed times. Chromium only (WebGL).
import { expect, test } from '@playwright/test';
import { contrastRatio } from '../support/color.js';
import { openGameMenu, startFreeRide, storeSection, waitForRide, watchPage } from './helpers.js';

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
 * Taps "Ride" and, in the same page task, waits for the frames while saddling still runs, then taps
 * `id` of the choice there. Returns what the page showed right after that tap.
 */
const rideAndTapDuringSaddling = (page, id) =>
  page.evaluate(
    (buttonId) =>
      new Promise((resolve, reject) => {
        const tap = (name) => document.querySelector(`[data-stable-button="${name}"]`).click();
        tap('ride');
        let frames = 0;
        const check = () => {
          const s = window.__zhfTest.stable();
          const box = s.box;
          const horse = s.horses.find((h) => h.box === box);
          if (horse?.saddled && !s.settled) {
            tap(buttonId);
            const after = window.__zhfTest.stable();
            resolve({
              viewBefore: s.view,
              ids: s.buttons.map((b) => b.id).sort(),
              veil: after.veil,
              saddled: after.horses.find((h) => h.box === box)?.saddled,
              veilTransition: getComputedStyle(document.querySelector('[data-overlay="veil"]'))
                .transitionDuration,
            });
          } else if (++frames > 600) reject(new Error('saddling never seen in progress'));
          else requestAnimationFrame(check);
        };
        requestAnimationFrame(check);
      }),
    id,
  );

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
    expect(watch.errors).toEqual([]);
  });

  test('the choice buttons are green, big enough, with a symbol and a text', async ({
    page,
    browserName,
  }) => {
    test.setTimeout(150_000);
    await openClose(page, browserName, rideSave());
    await press(page, 'ride');
    await viewIs(page, 'rideChoice');
    await settled(page);
    const s = await snap(page);
    for (const id of ['rideFree', 'rideCourse']) {
      const b = s.buttons.find((x) => x.id === id);
      expect(b.rect.width).toBeGreaterThanOrEqual(64);
      expect(b.rect.height).toBeGreaterThanOrEqual(64);
    }
    await page.mouse.move(0, 0); // no hover colour
    const look = await page.evaluate(() => {
      const style = (el) => getComputedStyle(el);
      const read = (id) => {
        const el = document.querySelector(`[data-stable-button="${id}"]`);
        return {
          background: style(el).backgroundColor,
          color: style(el).color,
          text: el.textContent.trim(),
          icon: Boolean(el.querySelector('svg')),
        };
      };
      return { free: read('rideFree'), course: read('rideCourse') };
    });
    expect(look.free.text).toBe('Free Riding');
    expect(look.course.text).toBe('Courses');
    expect(look.free.icon && look.course.icon).toBe(true);
    expect(look.free.background).toBe(look.course.background);
    const hex = (c) =>
      `#${c
        .match(/\d+/g)
        .slice(0, 3)
        .map((n) => Number(n).toString(16).padStart(2, '0'))
        .join('')}`;
    expect(contrastRatio(hex(look.free.color), hex(look.free.background))).toBeGreaterThanOrEqual(
      4.5,
    );
    // the group is named for assistive technology while the choice is open
    await expect(page.locator('[data-slot="strip"]')).toHaveAttribute('role', 'group');
    await press(page, 'back');
    await viewIs(page, 'close');
    await expect(page.locator('[data-slot="strip"]')).not.toHaveAttribute('role', 'group');
  });

  test('the choice works at the first tap while saddling still runs: free riding with the pony', async ({
    page,
    browserName,
  }) => {
    test.setTimeout(150_000);
    const watch = watchPage(page);
    await openClose(page, browserName, rideSave({ selectedBox: 2 }));
    const during = await rideAndTapDuringSaddling(page, 'rideFree');
    expect(during.viewBefore).toBe('rideChoice');
    expect(during.ids).toEqual(['back', 'rideCourse', 'rideFree']);
    // the veil covers at once and the saddle is already off (no picture in between)
    expect(during.veil).toBe(true);
    expect(during.saddled).toBe(false);
    expect(during.veilTransition).toBe('0s');
    await screenIs(page, 'ride');
    const ride = await waitForRide(page, 'free');
    expect(ride.horseSize).toBe('pony');
    expect(await page.evaluate(() => window.__zhfTest.ridingUnit().box)).toBe(2);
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

  test('a black horse with a blanket: the blanket is gone while saddled, back with "Back"', async ({
    page,
    browserName,
  }) => {
    test.setTimeout(150_000);
    const watch = watchPage(page);
    await openClose(page, browserName, rideSave({ selectedBox: 3 }));
    expect(horseOf(await snap(page), 3).blanketVisible).toBe(true);
    await press(page, 'ride');
    await viewIs(page, 'rideChoice');
    await settled(page);
    const saddled = horseOf(await snap(page), 3);
    expect(saddled.saddled).toBe(true);
    expect(saddled.blanketVisible).toBe(false);
    await press(page, 'back');
    await viewIs(page, 'close');
    await settled(page);
    const back = horseOf(await snap(page), 3);
    expect(back.saddled).toBe(false);
    expect(back.blanketVisible).toBe(true);
    expect((await storeSection(page, 'stable')).horses[3].blanket).toBe(true);
    expect((await storeSection(page, 'stable')).selectedBox).toBe(3);
    expect(watch.errors).toEqual([]);
  });

  test('"Back" in the middle of saddling takes the saddle off in the same task', async ({
    page,
    browserName,
  }) => {
    test.setTimeout(150_000);
    await openClose(page, browserName, rideSave({ selectedBox: 3 }));
    const result = await page.evaluate(
      () =>
        new Promise((resolve, reject) => {
          document.querySelector('[data-stable-button="ride"]').click();
          let frames = 0;
          const check = () => {
            const s = window.__zhfTest.stable();
            const horse = s.horses.find((h) => h.box === 3);
            if (horse.saddled && !s.settled) {
              document.querySelector('[data-stable-button="back"]').click();
              const after = window.__zhfTest.stable();
              resolve({
                view: after.view,
                saddled: after.horses.find((h) => h.box === 3).saddled,
                veil: after.veil,
              });
            } else if (++frames > 600) reject(new Error('saddling never seen in progress'));
            else requestAnimationFrame(check);
          };
          requestAnimationFrame(check);
        }),
    );
    expect(result).toEqual({ view: 'close', saddled: false, veil: false });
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

test.describe('"To stable" from the riding ground', () => {
  test('the pause menu of free riding leads to the close view of the ridden horse', async ({
    page,
    browserName,
  }) => {
    test.setTimeout(150_000);
    const watch = watchPage(page);
    await openGameMenu(page, test, browserName, { save: rideSave({ selectedBox: 3 }) });
    await startFreeRide(page);
    await page.keyboard.press('Escape');
    await page.waitForFunction(() => window.__zhfTest.ride().paused);
    const buttons = page.locator('[data-overlay="pause"] [data-action]:visible');
    await expect(buttons).toHaveCount(6);
    await expect(page.locator('[data-action="toStable"]')).toHaveText('To stable');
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

  test('after riding through the choice the pause menu still says "To menu" for free riding', async ({
    page,
    browserName,
  }) => {
    test.setTimeout(150_000);
    await openClose(page, browserName, rideSave({ selectedBox: 1 }));
    await press(page, 'ride');
    await viewIs(page, 'rideChoice');
    await press(page, 'rideFree');
    await waitForRide(page, 'free');
    await page.keyboard.press('Escape');
    await page.waitForFunction(() => window.__zhfTest.ride().paused);
    await page.locator('[data-action="quit"]').click();
    await page.locator('[data-screen="menu"]').waitFor();
  });

  test('the results screen offers "To stable" next to the other buttons', async ({
    page,
    browserName,
  }) => {
    test.setTimeout(150_000);
    await openGameMenu(page, test, browserName, {
      save: rideSave({ selectedBox: 2, extra: { progress: { unlocked: 2 } } }),
    });
    await page.evaluate(() =>
      window.__zhfTest.go('results', {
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
      }),
    );
    await expect(page.locator('.results-horse')).toContainText('Sunny');
    const actions = await page
      .locator('.panel-results [data-action]')
      .evaluateAll((nodes) => nodes.map((n) => n.dataset.action));
    expect(actions).toEqual(['again', 'next', 'toSelect', 'toStable']);
    const toSelect = await page.locator('[data-action="toSelect"]').evaluate((n) => n.className);
    const toStable = await page.locator('[data-action="toStable"]').evaluate((n) => n.className);
    expect(toStable).toBe(toSelect);
    await page.locator('[data-action="toStable"]').click();
    await screenIs(page, 'stable');
    await viewIs(page, 'close');
    await settled(page);
    expect((await snap(page)).box).toBe(2);
  });

  test('568 x 320: the choice and the buttons of the pause menu and the results are reachable', async ({
    page,
    browserName,
  }) => {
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
    const disjoint =
      free.x + free.width <= course.x ||
      course.x + course.width <= free.x ||
      free.y + free.height <= course.y ||
      course.y + course.height <= free.y;
    expect(disjoint).toBe(true);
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
    await page.keyboard.press('Escape');
    await page.waitForFunction(() => window.__zhfTest.ride().paused);
    const fits = await page.evaluate(() => {
      const out = [];
      for (const el of document.querySelectorAll('[data-overlay="pause"] [data-action]')) {
        if (el.offsetParent === null) continue;
        const r = el.getBoundingClientRect();
        const top = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2);
        out.push({
          action: el.dataset.action,
          inside: r.top >= 0 && r.bottom <= innerHeight,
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
  });
});

test.describe('results at 568 x 320', () => {
  test('with six new badges every button, "To stable" included, is inside and can be hit', async ({
    page,
    browserName,
  }) => {
    await page.setViewportSize({ width: 568, height: 320 });
    await openGameMenu(page, test, browserName, {
      save: rideSave({ extra: { progress: { unlocked: 2 } } }),
    });
    const awarded = ['clean', 'oxerPro', 'comboPro', 'allOpen', 'starRider', 'busy'];
    await page.evaluate(() =>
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
        awarded: ['clean', 'oxerPro', 'comboPro', 'allOpen', 'starRider', 'busy'],
      }),
    );
    expect(awarded).toHaveLength(6);
    await expect(page.locator('[data-action="toStable"]')).toBeVisible();
    const fits = await page.evaluate(() => {
      const out = [];
      for (const el of document.querySelectorAll('.panel-results [data-action]')) {
        const r = el.getBoundingClientRect();
        const top = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2);
        out.push({
          action: el.dataset.action,
          inside: r.top >= 0 && r.bottom <= innerHeight && r.right <= innerWidth,
          hit: el.contains(top),
          big: r.width >= 44 && r.height >= 44,
        });
      }
      const body = document.querySelector('.results-body');
      return { out, scroll: body.scrollHeight <= body.clientHeight + 1 };
    });
    expect(fits.out.length).toBeGreaterThanOrEqual(4);
    expect(
      fits.out.every((x) => x.inside && x.hit && x.big),
      JSON.stringify(fits.out),
    ).toBe(true);
    expect(fits.scroll).toBe(true);
  });
});

test.describe('texts', () => {
  test('German texts of the choice', async ({ page, browserName }) => {
    test.setTimeout(150_000);
    await openClose(page, browserName, rideSave({ settings: { lang: 'de' } }));
    await press(page, 'ride');
    await viewIs(page, 'rideChoice');
    await expect(page.locator('[data-stable-button="rideFree"]')).toHaveText('Freier Modus');
    await expect(page.locator('[data-stable-button="rideCourse"]')).toHaveText('Parcours');
  });
});
