// Shared checks for smoke tests: console errors and forbidden files (rule 2; files of the asset
// register are allowed, STA-025a).
import { readFileSync } from 'node:fs';
import { expect } from '@playwright/test';

/** The files of the asset register (paths relative to public/); no other media file may be fetched. */
const REGISTER = JSON.parse(
  readFileSync(new URL('../../assets/manifest.json', import.meta.url), 'utf8'),
);
export const REGISTER_FILES = REGISTER.assets.flatMap((asset) => asset.files.map((f) => f.path));
export const isRegisterFile = (pathname) =>
  REGISTER_FILES.some((path) => pathname.endsWith(`/${path}`));

const ALLOWED_FILES = [/\/icon\.svg$/, /\/generated\/[\w-]+\.png$/];
const FORBIDDEN_EXT =
  /\.(png|jpe?g|gif|webp|avif|bmp|ico|svg|mp3|wav|ogg|m4a|aac|flac|webm|mp4|glb|gltf|obj|fbx|ktx2?|basis|hdr|exr|woff2?|ttf|otf|eot)(\?|$)/i;

/**
 * Known warnings that are not the app's: Playwright's own line when a test blocks the service
 * worker, headless Chromium without the extension three.js looks for, and the driver's note that
 * the test's own screenshots (pixel readback) stall the GPU. Everything else counts.
 */
export const KNOWN_BROWSER_WARNINGS = [
  /^Service Worker registration blocked by Playwright$/,
  /^THREE\.WebGLRenderer: KHR_parallel_shader_compile extension not supported\.$/,
  /GL Driver Message.*GPU stall due to ReadPixels/,
];

/**
 * Collects console errors and forbidden requests. With `allowBlockedMedia` the browser's lines
 * "Failed to load resource" for files of the register (a test blocks them on purpose) go to
 * `blocked` (url, text) instead of `errors`; console warnings are always collected in `warnings`,
 * log, info and debug lines in `logs`, so that a test can assert that no other line appears.
 */
export function watchPage(page, { allowBlockedMedia = false } = {}) {
  const errors = [];
  const forbidden = [];
  const blocked = [];
  const warnings = [];
  const logs = [];
  page.on('console', (msg) => {
    if (msg.type() === 'warning') warnings.push(msg.text());
    if (['log', 'info', 'debug'].includes(msg.type())) logs.push(msg.text());
    const url = msg.location()?.url ?? '';
    if (
      allowBlockedMedia &&
      msg.type() === 'error' &&
      /Failed to load resource/.test(msg.text()) &&
      url &&
      isRegisterFile(new URL(url).pathname)
    ) {
      blocked.push({ url, text: msg.text() });
    } else if (msg.type() === 'error' || /Missing text/.test(msg.text())) errors.push(msg.text());
    // Chromium logs WebGL errors (e.g. deleting a handle of a lost context) only as warnings,
    // WebKit as errors: count both, so that Chromium catches what WebKit would
    else if (/WebGL: INVALID_/.test(msg.text())) errors.push(`[${msg.type()}] ${msg.text()}`);
  });
  page.on('pageerror', (err) => errors.push(String(err)));
  page.on('request', (req) => {
    const url = req.url();
    const type = req.resourceType();
    const pathname = new URL(url).pathname;
    if (ALLOWED_FILES.some((re) => re.test(pathname)) || isRegisterFile(pathname)) return;
    if (['image', 'media', 'font'].includes(type) || FORBIDDEN_EXT.test(url)) {
      forbidden.push(`${type} ${url}`);
    }
  });
  return { errors, forbidden, blocked, warnings, logs };
}

// Browsers in which WebGL MUST be available in the test (otherwise the test fails instead of
// skipping)
const REQUIRE_WEBGL = (process.env.SMOKE_REQUIRE_WEBGL ?? 'chromium,msedge').split(',');

/** true = WebGL available; false = not available and allowed for this browser (test is skipped). */
export async function webglOrSkip(page, test, browserName) {
  const ok = await hasWebGL(page);
  if (!ok && REQUIRE_WEBGL.includes(browserName)) {
    throw new Error(`WebGL is missing in ${browserName}, but required there`);
  }
  test.skip(!ok, 'no WebGL in the test browser');
  return ok;
}

export async function hasWebGL(page) {
  return page.evaluate(() => {
    const c = document.createElement('canvas');
    return Boolean(c.getContext('webgl2') || c.getContext('webgl'));
  });
}

/**
 * Opens the app and gets through the first-start screens if they appear: the name prompt (skip)
 * and the controls help ("Got it"), up to the main menu.
 */
export async function openMenu(page) {
  await page.goto('./');
  const skip = page.locator('[data-action="skip"]');
  const helpDone = page.locator('[data-action="help-done"]');
  const menu = page.locator('[data-screen="menu"]');
  await skip.or(helpDone).or(menu).first().waitFor();
  if (await skip.isVisible()) await skip.click();
  await helpDone.or(menu).first().waitFor();
  if (await helpDone.isVisible()) await helpDone.click();
  await menu.waitFor();
}

// ---------------------------------------------------------------------------------------------
// Helpers for the game flows. They use the test hook `window.__zhfTest` (only active with
// `?testhooks`, see src/adapters/platform/test-hooks.js).

export const SAVE_KEY = 'zoes-horse-farm.save';

/**
 * Opens the app with the test hook; an optional save game is written once before the first load.
 * `query`: more URL parameters, e.g. '&debug'. A given `save` counts as a player who already
 * closed the controls help (`helpSeen: false` for one who did not); without a save the app starts
 * from scratch (name question, then the help).
 */
export async function openGame(page, { save, lang, query = '', helpSeen = true } = {}) {
  if (save || lang) {
    await page.addInitScript(
      ({ key, data, lang: l, seen }) => {
        if (localStorage.getItem(key)) return;
        const base = { version: 1, settings: l ? { lang: l } : {}, ...data };
        if (l) base.settings = { lang: l, ...base.settings };
        if (data && Object.keys(data).length) {
          base.settings = { ...base.settings, controlsHelpSeen: seen };
        }
        localStorage.setItem(key, JSON.stringify(base));
      },
      { key: SAVE_KEY, data: save ?? {}, lang, seen: helpSeen },
    );
  }
  await page.goto(`./?testhooks${query}`);
}

/** Save game of a player who already named the horse (no name question). */
export const NAMED = { horse: { nameAnswered: true, name: 'Blitz' } };

/**
 * Opens the app with the hook and the name question already answered. Skips the test when the
 * browser has no WebGL (see webglOrSkip), then waits for the main menu.
 */
export async function openGameMenu(page, test, browserName, options = {}) {
  await openGame(page, { save: NAMED, ...options });
  await webglOrSkip(page, test, browserName);
  await page.locator('[data-screen="menu"]').waitFor();
}

export const screenName = (page) => page.evaluate(() => window.__zhfTest.screen());
export const rideState = (page) => page.evaluate(() => window.__zhfTest.ride());
export const storeSection = (page, name) => page.evaluate((n) => window.__zhfTest.store(n), name);
export const audioState = (page) => page.evaluate(() => window.__zhfTest.audio());
/** How often each effect was really played (dropped ones are not counted). */
export const sfxCounts = async (page) => (await audioState(page)).sfxCounts;

/**
 * Emulates a tab that goes to the background (or comes back): `hidden`, `visibilityState` and
 * `visibilitychange`.
 */
export const setTabHidden = (page, hidden) =>
  page.evaluate((value) => {
    Object.defineProperty(document, 'hidden', { configurable: true, get: () => value });
    Object.defineProperty(document, 'visibilityState', {
      configurable: true,
      get: () => (value ? 'hidden' : 'visible'),
    });
    document.dispatchEvent(new Event('visibilitychange'));
  }, hidden);

/** Waits until a ride is running (optionally in a given mode) and returns its state. */
export async function waitForRide(page, mode) {
  await page.waitForFunction((m) => {
    const ride = window.__zhfTest?.ride();
    return Boolean(ride) && (!m || ride.mode === m);
  }, mode);
  return rideState(page);
}

/** Starts free riding from the main menu. */
export async function startFreeRide(page) {
  await page.locator('[data-entry="free"]').click();
  return waitForRide(page, 'free');
}

/** PNG size of the 3D canvas alone (a blank or flat canvas gives a tiny file). */
export async function canvasScreenshotSize(page) {
  await page.addStyleTag({
    content: '.layer-ui, .layer-overlay { visibility: hidden !important; }',
  });
  const buffer = await page.locator('canvas.scene-canvas').screenshot();
  await page.evaluate(() => {
    for (const el of document.querySelectorAll('style')) {
      if (el.textContent.includes('.layer-overlay { visibility: hidden !important; }')) el.remove();
    }
  });
  return buffer.length;
}

/**
 * Distinct colours in a small copy of the 3D canvas as it was drawn in the next frame, in the whole
 * picture (`total`) and in its lower half only (`lower`). A blank or flat canvas gives 1. It reads
 * the drawing buffer inside an animation frame callback, which runs after the engine's own callback
 * of the same frame, while the buffer is still valid. A screenshot of the canvas costs seconds on
 * the software renderer of the CI browser (a PNG of the full device-pixel picture), this costs a few
 * milliseconds. Colours are quantised to 4 bits per channel, so a smooth gradient is only a few
 * colours.
 */
export function canvasColorStats(page) {
  return page.evaluate(
    () =>
      new Promise((resolve) => {
        requestAnimationFrame(() => {
          const canvas = document.querySelector('canvas.scene-canvas');
          const probe = document.createElement('canvas');
          probe.width = 64;
          probe.height = 40;
          const context = probe.getContext('2d', { willReadFrequently: true });
          context.drawImage(canvas, 0, 0, probe.width, probe.height);
          const { data } = context.getImageData(0, 0, probe.width, probe.height);
          const all = new Set();
          const lower = new Set();
          for (let i = 0; i < data.length; i += 4) {
            const color = ((data[i] >> 4) << 8) | ((data[i + 1] >> 4) << 4) | (data[i + 2] >> 4);
            all.add(color);
            if (i >= data.length / 2) lower.add(color);
          }
          resolve({ total: all.size, lower: lower.size });
        });
      }),
  );
}

// Measured on the software renderer (4-bit colours, probe of 64 × 40): the sky alone gives 8 in
// the whole picture and 1 in the lower half (at 640 × 400, 640 × 360 and 900 × 420; a sun in view
// may add some, so the limit has room above it); a ride scene gives 88 to 178 in total (lowest: low,
// 640 × 360) and 27 to 47 in the lower half. The limits sit between the two.
const MIN_PICTURE_COLORS = 40;
const MIN_LOWER_HALF_COLORS = 12;

/**
 * Waits until the 3D canvas shows a drawn scene, not only the sky (a blank canvas, one flat colour
 * or the sky gradient alone). A ride scene (arena, horse, scenery) has far more colours than the
 * sky shader, in the lower half of the picture too (the ground, which the sky never covers).
 */
export async function expectPicture(page, timeout = 30_000) {
  const samples = [];
  const started = Date.now();
  try {
    await expect
      .poll(
        async () => {
          const begin = Date.now();
          const { total, lower } = await canvasColorStats(page);
          samples.push({ total, lower, probeMs: Date.now() - begin });
          return total >= MIN_PICTURE_COLORS && lower >= MIN_LOWER_HALF_COLORS;
        },
        { timeout, message: 'the 3D canvas shows a drawn scene, not only the sky' },
      )
      .toBe(true);
  } catch (error) {
    // On a slow runner a missing picture is either slow frames or a real stall: say which
    error.message +=
      `\n\nPicture check after ${Date.now() - started} ms (limits ${MIN_PICTURE_COLORS}` +
      ` / ${MIN_LOWER_HALF_COLORS}), samples: ${JSON.stringify(samples)}\n` +
      JSON.stringify(await pictureDiagnostics(page), null, 1);
    throw error;
  }
}

// Each diagnostic read gives up after this long; they run in parallel, so the total stays small
const DIAGNOSTIC_READ_MS = 3_000;

/** Resolves with the promise's value, or with 'timeout' after `ms`: a stalled page must not hide the answer. */
const within = (promise, ms) =>
  Promise.race([promise, new Promise((resolve) => setTimeout(() => resolve('timeout'), ms))]);

/** State for a failed picture check: ride, debug box, canvas and the real frame intervals. */
async function pictureDiagnostics(page) {
  const read = (work) =>
    within(
      page.evaluate(work).catch((e) => `error: ${e.message}`),
      DIAGNOSTIC_READ_MS,
    );
  // In parallel: with sequential reads a stalled page would eat the whole test timeout
  const [ride, debugBox, canvas, frameIntervalsMs] = await Promise.all([
    read(() => {
      const ride = window.__zhfTest?.ride();
      return (
        ride && {
          paused: ride.paused,
          contextLost: ride.contextLost,
          graphicsLevel: ride.graphicsLevel,
          graphicsSettling: ride.graphicsSettling,
          graphicsPixelRatio: ride.graphicsPixelRatio,
          horse: { z: ride.horse.z, speed: ride.horse.speed },
        }
      );
    }),
    read(() => document.querySelector('[data-hud="debug"]')?.innerText ?? null),
    read(() => {
      const canvas = document.querySelector('canvas.scene-canvas');
      return {
        width: canvas?.width,
        height: canvas?.height,
        hidden: document.hidden,
        visibility: document.visibilityState,
      };
    }),
    read(
      () =>
        new Promise((resolve) => {
          const intervals = [];
          let last = performance.now();
          const tick = (now) => {
            intervals.push(Math.round(now - last));
            last = now;
            if (intervals.length < 6) requestAnimationFrame(tick);
            else resolve(intervals);
          };
          requestAnimationFrame(tick);
        }),
    ),
  ]);
  return { ride, debugBox, canvas, frameIntervalsMs };
}

/** Touch input through the Chrome DevTools Protocol (real touch events, like a finger). */
export async function createFinger(page) {
  const client = await page.context().newCDPSession(page);
  const send = (type, points) =>
    client.send('Input.dispatchTouchEvent', { type, touchPoints: points });
  return {
    down: (x, y) => send('touchStart', [{ x, y, id: 1 }]),
    move: (x, y) => send('touchMove', [{ x, y, id: 1 }]),
    up: () => send('touchEnd', []),
  };
}

/**
 * Starts a clock of the page that runs like the game's own: it adds up the time between the
 * animation frames, each frame counted for at most `maxFrameS` (the cap of the engine,
 * `TUNING.sim.maxDt`). On a slow device (software WebGL on a CI runner) the game then runs slower than
 * the wall clock, so what it does for a number of seconds (a reaction, a stroke of the symbol) is
 * measured on this clock and never with `Date.now()`. Read it with `gameSeconds`.
 */
export const startGameClock = (page, maxFrameS) =>
  page.evaluate((cap) => {
    if (window.__zhfGameClock) return;
    const clock = { seconds: 0, last: null };
    window.__zhfGameClock = clock;
    const tick = (time) => {
      if (clock.last !== null) clock.seconds += Math.min(cap, (time - clock.last) / 1000);
      clock.last = time;
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  }, maxFrameS);
/** The seconds of the game clock that `startGameClock` runs. */
export const gameSeconds = (page) => page.evaluate(() => window.__zhfGameClock.seconds);

/** Throws in the page when `startGameClock` was not called first. */
const NEEDS_CLOCK = 'startGameClock must be called before the game clock is used';

/**
 * Records in the page, on the game clock (`startGameClock` first), what the taps that follow do to
 * the symbol at the pointer (`.stable-ghost`). Every time is taken inside the page, so the delay of
 * the test's own calls (and the load of the machine) never counts. Install it BEFORE the first tap
 * of a pair. Read it with `tapTimes`.
 *
 *  - `downs`: per press `{ t, busy }`, `busy` = a stroke of the symbol still ran when the pointer
 *    went down (the capture listener runs before the game's own);
 *  - `ups`: the game time of each release;
 *  - `arrived`: the game time at which, after the LAST release, the symbol strokes at `point`: the
 *    stable reports a stroke (`ghostBusy`: a symbol that only follows the pointer does not count),
 *    the symbol is on the line of the point (4 px) and within one swing (`amplitude + 4` px) of it;
 *  - `settledAt`: the game time of the first frame after the LAST release in which the stable is
 *    settled.
 * Both `arrived` and `settledAt` start over with each release. The frame loop ends when both are
 * found, or after `maxS` game seconds, so that it cannot ask the stable for ever.
 */
export const watchTaps = (page, { point, amplitude, maxS = 30 }) =>
  page.evaluate(
    ({ target, swing, limit, message }) => {
      if (!window.__zhfGameClock) throw new Error(message);
      window.__zhfTapsOff?.();
      const clock = window.__zhfGameClock;
      const log = { downs: [], ups: [], arrived: null, settledAt: null };
      window.__zhfTaps = log;
      const el = document.querySelector('.stable-ghost');
      const onDown = () => {
        log.downs.push({ t: clock.seconds, busy: window.__zhfTest.stable().ghostBusy });
      };
      const onUp = () => {
        log.ups.push(clock.seconds);
        log.arrived = null;
        log.settledAt = null;
      };
      window.addEventListener('pointerdown', onDown, true);
      window.addEventListener('pointerup', onUp, true);
      let running = true;
      const startedAt = clock.seconds;
      window.__zhfTapsOff = () => {
        running = false;
        window.removeEventListener('pointerdown', onDown, true);
        window.removeEventListener('pointerup', onUp, true);
      };
      const tick = () => {
        if (!running || clock.seconds - startedAt > limit) return;
        if (log.ups.length > 0 && (log.arrived === null || log.settledAt === null)) {
          const state = window.__zhfTest.stable();
          if (log.arrived === null && !el.hidden && state.ghostBusy) {
            const r = el.getBoundingClientRect();
            const dx = r.x + r.width / 2 - target.x;
            const dy = r.y + r.height / 2 - target.y;
            if (Math.abs(dy) <= 4 && Math.abs(dx) <= swing + 4) log.arrived = clock.seconds;
          }
          if (log.settledAt === null && state.settled) log.settledAt = clock.seconds;
        }
        requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    },
    { target: point, swing: amplitude, limit: maxS, message: NEEDS_CLOCK },
  );

/** Waits until the page has found the settling after the last release; returns the record. */
export async function tapTimes(page) {
  await expect
    .poll(() => page.evaluate(() => window.__zhfTaps.settledAt), {
      message: 'the stable settles after the last tap',
      timeout: 30_000,
      intervals: [50],
    })
    .not.toBeNull();
  return page.evaluate(() => window.__zhfTaps);
}

// ---- a small rider bot (keyboard) -------------------------------------------------------------

const wrapAngle = (a) => {
  let x = a;
  while (x > Math.PI) x -= 2 * Math.PI;
  while (x < -Math.PI) x += 2 * Math.PI;
  return x;
};

/** Holds or releases keys; remembers what is down so that repeated calls cost nothing. */
export function createKeys(page) {
  const down = new Set();
  return {
    async set(key, on) {
      if (down.has(key) === on) return;
      if (on) down.add(key);
      else down.delete(key);
      await page.keyboard[on ? 'down' : 'up'](key);
    },
    async releaseAll() {
      for (const key of [...down]) await this.set(key, false);
    },
  };
}

/**
 * Rides a free-mode line toward the cross `f1` (13, −12), jumping in the canter, and returns once
 * the jump is over. The horse starts at the free-mode start pose.
 */
export async function jumpOverCross(page, { timeoutMs = 90_000 } = {}) {
  const keys = createKeys(page);
  const t0 = Date.now();
  const check = (what) => {
    if (Date.now() - t0 > timeoutMs) throw new Error(`bot: timeout (${what})`);
  };
  // Steers toward a point with A/D and returns the current ride state
  const steer = async (tx, tz) => {
    const ride = await rideState(page);
    const err = wrapAngle(Math.atan2(tx - ride.horse.x, tz - ride.horse.z) - ride.horse.heading);
    await keys.set('d', err < -0.04);
    await keys.set('a', err > 0.04);
    return ride;
  };
  // 1. trot to the line in front of the cross
  await keys.set('w', true);
  for (;;) {
    const { horse } = await steer(13, -27);
    if (Math.hypot(13 - horse.x, -27 - horse.z) < 2.5) break;
    check('line');
  }
  // 2. stop (the speed stays when W is released), 3. turn toward the cross on the spot
  await keys.releaseAll();
  await keys.set('s', true);
  await page.waitForFunction(() => window.__zhfTest.ride().horse.speed < 0.2, null, {
    polling: 100,
  });
  await keys.set('s', false);
  for (;;) {
    const { horse } = await rideState(page);
    const err = wrapAngle(Math.atan2(13 - horse.x, -12 - horse.z) - horse.heading);
    if (Math.abs(err) < 0.04) break;
    await keys.set('d', err < 0);
    await keys.set('a', err > 0);
    check('turn');
  }
  await keys.releaseAll();
  // 4. canter straight at the cross; at the last take-off point the horse jumps by itself
  await keys.set('w', true);
  await keys.set('Shift', true);
  let sawAid = false;
  let jumped = false;
  for (;;) {
    const ride = await steer(13, 5);
    sawAid ||= Boolean(ride.aid);
    if (ride.horse.jump) jumped = true;
    if (jumped && !ride.horse.jump) break;
    check('jump');
  }
  await keys.releaseAll();
  return { sawAid };
}

/** Waypoints of the ride line of course 1 (start line at x = −1, finish line at z = −25). */
const COURSE_1_LINE = [
  [4, -28],
  [10, -22],
  [10, -2],
  [10, 8],
  [10, 17],
  [9, 24],
  [3, 29],
  [-5, 27],
  [-10, 20],
  [-10, 6],
  [-10, -6],
  [-10, -18],
  [-10, -26],
  [-10, -34],
];

/**
 * Rides course 1 from the pre-start to the finish in the canter (needs the jump aid in the courses:
 * Space is pressed in the middle of the take-off zone). Returns once the results screen is shown,
 * or earlier when `stopWhen(ride)` (a function of the ride state) returns true.
 */
export async function rideCourseOne(page, { timeoutMs = 240_000, stopWhen } = {}) {
  const keys = createKeys(page);
  const t0 = Date.now();
  const pressed = new Set();
  let waypoint = 0;
  await keys.set('Shift', true);
  while ((await screenName(page)) === 'ride') {
    if (Date.now() - t0 > timeoutMs) throw new Error('bot: course 1 not finished in time');
    const ride = await rideState(page);
    if (!ride) break;
    if (stopWhen?.(ride)) break;
    const { horse, aid } = ride;
    // canter at medium speed
    await keys.set('w', horse.speed < 5.0);
    await keys.set('s', horse.speed > 6.0);
    // Space in the middle of the take-off zone
    if (aid?.zone && !horse.jump) {
      const el = ride.obstacles.flatMap((o) => o.elements).find((e) => e.id === aid.elementId);
      const nx = Math.sin(el.rot) * aid.dir;
      const nz = Math.cos(el.rot) * aid.dir;
      const distance = (el.x - horse.x) * nx + (el.z - horse.z) * nz - el.spread / 2;
      const middle = (aid.zone.far + aid.zone.near) / 2;
      const once = `${el.id}:${aid.dir}:${Math.round(horse.z / 5)}`;
      if (distance > 0 && distance <= middle + horse.speed * 0.12 && !pressed.has(once)) {
        pressed.add(once);
        await page.keyboard.press('Space');
      }
    }
    const [tx, tz] = COURSE_1_LINE[Math.min(waypoint, COURSE_1_LINE.length - 1)];
    if (Math.hypot(tx - horse.x, tz - horse.z) < 3 && waypoint < COURSE_1_LINE.length - 1) {
      waypoint++;
    }
    const err = wrapAngle(Math.atan2(tx - horse.x, tz - horse.z) - horse.heading);
    await keys.set('d', err < -0.05);
    await keys.set('a', err > 0.05);
  }
  await keys.releaseAll();
}

/**
 * Gets the horse ready the way a child does (STA-030, rule 39): in the view `tackUp` it taps the
 * button of a piece and then the neck of the horse, for the halter and the saddle, and then takes
 * "Next" of the lead at once, so the ride starts at the gate. Needs the test hook of the stable.
 */
export async function getReady(page, { timeout = 120_000 } = {}) {
  const wait = { polling: 100, timeout };
  const state = () => page.evaluate(() => window.__zhfTest.stable());
  await page.waitForFunction(() => window.__zhfTest.stable()?.view === 'tackUp', null, wait);
  for (const item of ['halter', 'saddle']) {
    await page.waitForFunction(() => window.__zhfTest.stable()?.settled === true, null, wait);
    await page.locator(`[data-stable-button="${item}"]`).click();
    const { anchors } = await state();
    await page.mouse.click(anchors.pet.x, anchors.pet.y);
    await page.waitForFunction((i) => window.__zhfTest.stable()?.tack?.[i] === true, item, wait);
  }
  await page.waitForFunction(() => window.__zhfTest.stable()?.view === 'leadOut', null, wait);
  await page.locator('[data-stable-button="skip"]').click();
}
