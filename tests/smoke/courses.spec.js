// SRT-004 (and the badge/progress part of SRT-005) in the browser, only what no unit test can
// prove: several screens end to end through main.js, layout of the results screen on a phone, the
// computed visibility of the HUD chips and a complete ride of course 1 with a keyboard bot,
// saved to real localStorage. The screens (course selection, pre-start, results, HUD), the course
// rules and the riding unit are unit tests (src/adapters/ui/screens/courses/*.test.js,
// ride-screen.test.js, src/application/*.test.js).
import { expect, test } from '@playwright/test';
import {
  NAMED,
  openGameMenu,
  rideCourseOne,
  screenName,
  storeSection,
  waitForRide,
  watchPage,
} from './helpers.js';

test.use({ viewport: { width: 640, height: 400 } });

// The riding unit of the stable (STA-008): running or not, ridden box, pure riding time
const ridingUnit = (page) => page.evaluate(() => window.__zhfTest.ridingUnit());

const RESULT = {
  courseId: 1,
  result: {
    courseId: 1,
    timeCs: 4827,
    faults: { knockdowns: 2, refusals: 1, timeFaults: 3, total: 15 },
    stars: 1,
  },
  isNewBest: true,
  unlockedCourse: 2,
  awarded: ['clean'],
};

test.describe('pre-start, HUD and pause in a course', () => {
  // Why not a unit test: several screens through the real app and main.js (course selection,
  // pre-start, ride, pause, back to the selection and the menu), the riding unit wired to the real
  // screen changes, and which HUD chips are visible under the real CSS.
  test('course selection, pre-start, Go, HUD chips, pause, back to the menu', async ({
    page,
    browserName,
  }) => {
    const watch = watchPage(page);
    await openGameMenu(page, test, browserName);
    await page.locator('[data-entry="courses"]').click();
    await page.locator('[data-course="1"]').click();
    await expect(page.locator('canvas.course-plan')).toBeVisible();
    // the pre-start card does not begin a riding unit
    expect(await ridingUnit(page)).toMatchObject({ active: false, ridingTimeS: 0 });
    await page.locator('[data-action="go"]').click();

    const ride = await waitForRide(page, 'course');
    expect(ride.hud.phase).toBe('prestart');
    // the HUD before the start line: the time chip is hidden, the allowed time is shown
    await expect(page.locator('[data-chip="time"]')).toBeHidden();
    await expect(page.locator('[data-chip="allowed"]')).toBeVisible();
    // the riding unit starts with the ride (box 1) ...
    expect(await ridingUnit(page)).toMatchObject({ active: true, box: 1 });
    // ... the course selection keeps it, the main menu ends it
    await page.keyboard.press('Escape');
    await page.waitForFunction(() => window.__zhfTest.ride().paused);
    await page.locator('[data-action="quit"]').click();
    await expect(page.locator('.course-card')).toHaveCount(5);
    expect((await ridingUnit(page)).active).toBe(true);
    await page.locator('[data-action="back"]').click();
    await page.locator('[data-screen="menu"]').waitFor();
    expect(await ridingUnit(page)).toEqual({
      active: false,
      box: null,
      ridingTimeS: 0,
      boosted: false,
    });
    expect(watch.errors).toEqual([]);
    expect(watch.forbidden).toEqual([]);
  });
});

test.describe('results screen', () => {
  // Why not a unit test (all three): layout in px at a phone viewport (no scrolling, boxes inside
  // the screen); the texts and figures of the screen are in screens.test.js.
  for (const [width, height] of [
    [640, 360],
    [568, 320],
  ]) {
    test(
      `new badges and the unlock note are visible without scrolling on a phone (${width}x${height})`,
      { tag: '@variant' },
      async ({ page, browserName }) => {
        await page.setViewportSize({ width, height });
        await openGameMenu(page, test, browserName, {
          save: { ...NAMED, progress: { unlocked: 2 } },
        });
        await page.evaluate(
          (params) =>
            window.__zhfTest.go('results', {
              ...params,
              awarded: ['clean', 'oxerPro', 'comboPro'],
            }),
          RESULT,
        );
        await expect(page.locator('.new-badges [data-badge]')).toHaveCount(3);
        // nothing is hidden below the fold: the results body does not scroll ...
        const fit = await page.evaluate(() => {
          const body = document.querySelector('.results-body');
          return { scroll: body.scrollHeight, client: body.clientHeight };
        });
        expect(fit.scroll).toBeLessThanOrEqual(fit.client + 1);
        // ... and the badges, the unlock note and the buttons are all inside the screen
        for (const selector of ['.new-badges', '.unlocked-note', '[data-action="again"]']) {
          const box = await page.locator(selector).boundingBox();
          expect(box.y, selector).toBeGreaterThanOrEqual(0);
          expect(box.y + box.height, selector).toBeLessThanOrEqual(height);
        }
      },
    );
  }

  test(
    'six new badges still fit on a phone (568x320) without scrolling',
    { tag: '@variant' },
    async ({ page, browserName }) => {
      await page.setViewportSize({ width: 568, height: 320 });
      await openGameMenu(page, test, browserName, {
        save: { ...NAMED, progress: { unlocked: 2 } },
      });
      // the ride-end badges of the longest realistic case: six at once
      const awarded = ['clean', 'oxerPro', 'comboPro', 'allOpen', 'starRider', 'busy'];
      await page.evaluate((params) => window.__zhfTest.go('results', params), {
        ...RESULT,
        awarded,
      });
      await expect(page.locator('.new-badges [data-badge]')).toHaveCount(6);
      const fit = await page.evaluate(() => {
        const body = document.querySelector('.results-body');
        return { scroll: body.scrollHeight, client: body.clientHeight };
      });
      expect(fit.scroll).toBeLessThanOrEqual(fit.client + 1);
      for (const selector of ['.new-badges', '.unlocked-note', '[data-action="again"]']) {
        const box = await page.locator(selector).boundingBox();
        expect(box.y, selector).toBeGreaterThanOrEqual(0);
        expect(box.y + box.height, selector).toBeLessThanOrEqual(320);
      }
    },
  );
});

test.describe('a complete ride of course 1', () => {
  // Why not a unit test: a whole course ride with the real keyboard through the real renderer to
  // the results screen, the result in real localStorage after a real reload, no console errors.
  // The parts (time, stars, unlocking, badges, needs, sounds) are in ride-session.test.js.
  test('a whole ride ends on the results screen; the result is saved and read back', async ({
    page,
    browserName,
  }) => {
    test.setTimeout(300_000);
    const watch = watchPage(page);
    await openGameMenu(page, test, browserName, {
      save: { ...NAMED, settings: { aidCourse: true } },
    });
    await page.locator('[data-entry="courses"]').click();
    await page.locator('[data-course="1"]').click();
    await page.locator('[data-action="go"]').click();
    await waitForRide(page, 'course');
    await rideCourseOne(page);

    await expect(page.locator('.panel-results')).toBeVisible();
    expect(await screenName(page)).toBe('results');
    await expect(page.locator('[data-result="newBest"]')).toBeVisible();
    // the riding unit of the ride is still running at the results screen
    expect(await ridingUnit(page)).toMatchObject({ active: true, box: 1 });
    // what was saved is read back after a real reload: the next course is open, the ride counted
    await page.reload();
    await page.locator('[data-screen="menu"]').waitFor();
    const progress = await storeSection(page, 'progress');
    expect(progress).toMatchObject({ unlocked: 2, finishedRides: 1 });
    // the start horse rode it: remembered with the best result (STA-008)
    expect(progress.courses[1].horseBox).toBe(1);
    // a reload ends the riding unit; what was saved stays (needs open, box 2 noted, no move-in yet)
    expect(await ridingUnit(page)).toEqual({
      active: false,
      box: null,
      ridingTimeS: 0,
      boosted: false,
    });
    const stableReloaded = await storeSection(page, 'stable');
    expect(stableReloaded.horses[1]).toMatchObject({
      needs: { hunger: true, thirst: true, sweaty: true },
      boxState: 'dirty',
      extrasGiven: 0,
    });
    expect(stableReloaded.metBoxes).toContain(2);
    expect(Object.keys(stableReloaded.horses)).toEqual(['1']);
    expect(watch.errors).toEqual([]);
  });
});
