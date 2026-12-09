// SRT-006 in the browser: no sound before the first interaction, no audio files, large controls for
// the volume. Real listening is not possible here; the test checks the state of the audio service
// through the hook.
// Why not a unit test: only a real browser has the autoplay policy (a real user click unlocks a real
// AudioContext, which then runs), a real network (no audio or media file is requested) and a real
// layout (size of the switches in px). Everything else about the sound is unit-tested: the service
// (audio.test.js), the wiring of screens, volumes and the background (audio-wiring.test.js,
// music-gate.test.js), the music and effects each screen asks for (ride-screen.test.js,
// settings-screen.test.js, menu.test.js, courses/screens.test.js, profile/name-prompt.test.js,
// help/help-panel.test.js) and the settings defaults and "Delete progress" (settings-schema.test.js,
// progress-service.test.js, settings-screen.test.js).
import { expect, test } from '@playwright/test';
import { audioState, openGameMenu, watchPage } from './helpers.js';

test.use({ viewport: { width: 640, height: 400 } });

test.describe('audio', () => {
  test('nothing starts before the first interaction, then a real click unlocks a running context', async ({
    page,
    browserName,
  }) => {
    const watch = watchPage(page);
    await openGameMenu(page, test, browserName);
    expect((await audioState(page)).unlocked).toBe(false);
    await page.locator('[data-entry="settings"]').click();
    await expect.poll(async () => (await audioState(page)).unlocked).toBe(true);
    // the browser lets the context run after the gesture (autoplay policy)
    await expect.poll(async () => (await audioState(page)).running).toBe(true);
    await page.waitForLoadState('networkidle');
    // everything is synthesized: no audio, media or sound files were requested
    expect(watch.forbidden).toEqual([]);
    expect(watch.errors).toEqual([]);
  });

  test('the volume sliders and switches are large enough for touch', async ({
    page,
    browserName,
  }) => {
    await openGameMenu(page, test, browserName);
    await page.locator('[data-entry="settings"]').click();
    for (const name of ['musicMuted', 'sfxMuted']) {
      const box = await page.locator(`[data-name="${name}"]`).boundingBox();
      expect(box.width).toBeGreaterThanOrEqual(44);
      expect(box.height).toBeGreaterThanOrEqual(44);
    }
  });
});
