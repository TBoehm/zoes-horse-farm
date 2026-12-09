// SRT-013 in the browser, as smoke tests: the crash guard (concept rule 4). A leftover "rendering"
// mark in the save stands for a game that ended unexpectedly during the 3D picture (the browser
// killed the tab). The kill is simulated by seeding that mark before the page loads. Normal exits
// must not leave the mark behind. Chromium only. The rules (own and foreign tab marks, grace times,
// blocked levels, hint once, old saves, the debug line) are unit-tested in
// src/application/crash-guard.test.js, src/adapters/ui/debug-display.test.js and, for the hint and
// the mark of the ride, src/adapters/ui/screens/ride-screen.test.js.
// Why not a unit test: the boot wiring of main.js (check the previous run before the first screen)
// together with the real save, and the real pagehide of a page reload.
import { expect, test } from '@playwright/test';
import { NAMED, openGameMenu, startFreeRide, storeSection } from './helpers.js';

// A small window keeps the software renderer of the CI browser fast enough
test.use({ viewport: { width: 640, height: 400 } });

// Seconds between the start mark (1000) and the last heartbeat (8400) → 7 s into the session
const rendering = (level, auto) => ({
  rendering: true,
  level,
  auto,
  since: 1000,
  lastSeen: 8400,
});

const seed = ({ level, auto, guard }) => ({
  ...NAMED,
  settings: { graphicsAuto: auto, graphicsLevel: level },
  crashGuard: guard,
});

// the toast text (it stays in the element after it faded out, which a slow frame loop can cause)
const feedback = (page) => page.locator('.ride-feedback');
const guardState = (page) => storeSection(page, 'crashGuard');

test.describe('crash guard (rule 4)', () => {
  test('after a crash at a manual level above low, the next ride shows the hint', async ({
    page,
    browserName,
  }) => {
    await openGameMenu(page, test, browserName, {
      lang: 'en',
      save: seed({ level: 'high', auto: false, guard: rendering('high', false) }),
    });
    await startFreeRide(page);
    await expect(feedback(page)).toContainText('Pick a lower level in the settings');
  });

  test('a normal reload during the ride is not a crash (pagehide)', async ({
    page,
    browserName,
  }) => {
    await openGameMenu(page, test, browserName, { lang: 'en' });
    await startFreeRide(page);
    expect((await guardState(page)).rendering).toBe(true);
    await page.reload();
    await page.locator('[data-screen="menu"]').waitFor();
    const guard = await guardState(page);
    expect(guard.lastCrash).toBeNull();
    expect(guard.blockedLevels).toEqual([]);
  });
});
