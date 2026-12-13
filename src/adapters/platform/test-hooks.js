// Test hook for browser tests (smoke tests, manual play-tests): `window.__zhfTest`.
// Only installed when the URL contains `?testhooks`; the game itself never uses it. The helpers
// return plain copies of the state; `go` (jumps to a screen, e.g. to look at the results screen
// without riding a whole course), `loseContext` / `restoreContext` (simulated WebGL context loss)
// `setFrameFeed` (replaces the frame times the graphics automatic measures) and `useScene` (starts
// a scene switch of the engine) are the only actions. `?harness=stable` (STA-013a) sends the first
// `go` to the test page of the stable (render-harness.js) instead of the start screen.

import { setLang } from '../ui/i18n.js';
import { HARNESS_SCREEN, createStableHarnessScreen, harnessRequested } from './render-harness.js';
import { checkTestContent, createTestSelection } from './test-selection.js';

const round = (n, digits = 3) => (Number.isFinite(n) ? Number(n.toFixed(digits)) : n);

export function testHooksRequested(search = globalThis.location?.search ?? '') {
  return new URLSearchParams(search).has('testhooks');
}

/**
 * `?testhooks&gpubudget=MB` replaces the GPU memory budget of the engine, so that browser tests can
 * force the "level does not fit" case. null without the test hooks or without a valid number.
 */
export function gpuBudgetOverride(search = globalThis.location?.search ?? '') {
  if (!testHooksRequested(search)) return null;
  const value = Number(new URLSearchParams(search).get('gpubudget'));
  return Number.isFinite(value) && value > 0 ? value : null;
}

/**
 * A feed for the frame times of the graphics automatic: every real frame counts as `repeat` frames
 * of `dt` seconds, so that a browser test does not have to wait through the warm-up and windows of
 * the governors (3 s, 10 s, 20 s) at the slow software renderer. The engine counts what it
 * measured in `fedSeconds`. null for an invalid feed.
 */
function createFrameFeed({ dt, repeat = 1 } = {}) {
  if (!(Number.isFinite(dt) && dt > 0) || !Number.isInteger(repeat) || repeat < 1) return null;
  return { dt, repeat, fedSeconds: 0 };
}

function snapshotObstacles(obstacles) {
  return obstacles.map((o) => ({
    number: o.number,
    directed: o.directed,
    elements: o.elements.map((e) => ({
      id: e.id,
      kind: e.kind,
      height: e.height,
      spread: e.spread,
      x: e.x,
      z: e.z,
      rot: e.rot,
    })),
  }));
}

function snapshotRide(ride, app) {
  if (!ride) return null;
  const view = ride.session.view;
  const horse = view.horse;
  return {
    mode: ride.session.modeId,
    paused: ride.screen.paused,
    cameraMode: ride.engine.cameraRig.mode,
    graphicsLevel: ride.engine.level,
    contextLost: ride.engine.contextLost,
    // a level change is still being applied in stages / shaders are compiling
    graphicsSettling: ride.engine.settling,
    graphicsPixelRatio: ride.engine.renderer?.getPixelRatio?.(),
    horse: {
      x: round(horse.x),
      z: round(horse.z),
      y: round(horse.y ?? 0),
      heading: round(horse.heading),
      speed: round(horse.speed),
      gait: horse.gait,
      gallop: horse.gallop,
      jump: horse.jump ? { ...horse.jump } : null,
      hop: horse.hop ? { ...horse.hop } : null,
      refusal: horse.refusal ? { ...horse.refusal } : null,
    },
    rails: Object.fromEntries([...view.rails].map(([id, rails]) => [id, [...rails]])),
    aid: view.aid ? { ...view.aid } : null,
    highlight: view.highlight ? { ...view.highlight } : null,
    finishMarked: view.finishMarked,
    lines: view.lines ? JSON.parse(JSON.stringify(view.lines)) : null,
    hud: view.hud ? JSON.parse(JSON.stringify(view.hud)) : null,
    obstacles: snapshotObstacles(ride.session.obstacles),
    horsePosition: ride.engine.horse.object.position.toArray().map((n) => round(n)),
    // the size of the horse that is shown and the position of the camera (STA-015)
    horseSize: ride.session.horseSize,
    camera: ride.engine.camera.position.toArray().map((n) => round(n)),
    app: app.stack,
  };
}

/**
 * Returns a function that calls loseContext / restoreContext of the engine's WebGL context
 * (false if that is not possible). A lost context hands out no extensions any more, so the
 * extension is kept from the first call.
 */
function createContextLossControl(app) {
  let extension = null;
  return (method) => {
    extension ??=
      app.services.engine?.renderer.getContext().getExtension('WEBGL_lose_context') ?? null;
    if (!extension) return false;
    extension[method]();
    return true;
  };
}

/**
 * The state of the open stable screen for browser tests (STA-016a): the screen's own state (`info`
 * of stable-screen.js) joined with `debugState()` of the stable scene. `settled` is true when
 * nothing moves: no veil, no scene switch, no camera glide, no run, no care step, no hand, no
 * move-in; without a scene state it is false. Per horse `open` is the stored list of open needs (the
 * save) and `shown` the needs the screen shows: in release 2 a need whose selection is greyed out
 * is shown as fulfilled (R38 in "Release 2 – reduziertes Verhalten"); `boxes[]` reports the scene,
 * i.e. what is shown. `ghostBusy` is true while the symbol at the pointer performs a stroke; `orbit` and `hint` (STA-031)
 * report the walk round the horse and whether its hint shows, and a turn that glides is not settled.
 * `runTime` is the play time of the running sequence (`{ kind, at, of }` in seconds of the game
 * clock, so a slow machine does not change it) or null.
 */
export function snapshotStable(info, debugState) {
  const debug = debugState ?? null;
  const settled =
    debug !== null &&
    !info.veil &&
    !info.switching &&
    !debug.cameraMoving &&
    !debug.orbit?.turning &&
    !debug.runPlaying &&
    !info.careBusy &&
    !info.ghostBusy &&
    !info.moveInRunning &&
    (debug.pasture?.passes?.length ?? 0) === 0;
  const horses = [];
  const boxes = [];
  info.boxes.forEach(({ box, horse }, i) => {
    if (horse) {
      horses.push({
        box,
        name: info.names[i],
        size: horse.size,
        open: [...horse.open],
        shown: [...(info.shown?.[i] ?? horse.open)],
        // unused concentrate feed (R47)
        boost: Boolean(horse.boost),
        ...(debug?.horses?.[box] ?? {}),
      });
    }
    const scene = debug?.boxes?.[box];
    boxes.push({
      box,
      state: scene?.state ?? null,
      hay: scene?.hay ?? null,
      water: scene?.water ?? null,
      front: info.fronts[i] ?? null,
    });
  });
  return {
    view: info.state?.view ?? null,
    box: info.state?.box ?? null,
    selection: info.state?.selection ?? null,
    held: info.state?.held ?? null,
    run: info.state?.run ?? null,
    // the walk to the feeding place (STA-032b): the phase of the flow (out, choice, eat, back), the
    // phase of the scene's sequence and the kind of portion in the trough
    feed: info.state?.feed ?? null,
    runPhase: debug?.run?.phase ?? null,
    portion: debug?.portion ?? null,
    mode: info.state?.mode ?? null,
    // the pasture (STA-033b): the boxes of the horses outside, the queue of the bringing in, the passes
    // through the paddock door that run or wait and the name buttons of the pasture view
    outside: [...(info.outside ?? [])],
    bring: info.state?.bring ? { ...info.state.bring, queue: [...info.state.bring.queue] } : null,
    passes: [...(debug?.pasture?.passes ?? [])],
    waiting: [...(info.passQueue ?? [])],
    pastureButtons: (info.pastureButtons ?? []).map((b) => ({ ...b })),
    tack: info.state?.tack ? { ...info.state.tack } : null,
    runTime: debug?.run ? { kind: debug.run.kind, at: debug.run.s, of: debug.run.seconds } : null,
    settled,
    ghostBusy: Boolean(info.ghostBusy),
    // the walk round the horse (STA-031): { yaw, cut, hiddenHorses, turning } and whether a hint shows
    orbit: debug?.orbit ? { ...debug.orbit, hiddenHorses: [...debug.orbit.hiddenHorses] } : null,
    hint: Boolean(info.hint),
    veil: info.veil,
    switching: info.switching,
    lost: info.lost,
    level: info.level,
    horses,
    boxes,
    anchors: info.anchors,
    spots: info.spots ? { ...info.spots } : null,
    buttons: info.buttons.map((button) => ({ ...button, rect: { ...button.rect } })),
    assets: debug?.assets ? { ...debug.assets } : null,
  };
}

/**
 * The scene switch of the engine for browser tests (STA-004). `useScene(kind, { loseContextAt })`
 * starts a switch and returns the number of the request at once; `scene()` reports the engine's
 * scene state with every request (`state`: pending | done | failed) and every switch with the GPU
 * memory at the moment the old scene was given back (`between`). `loseContextAt: 'evicted'` loses
 * the WebGL context right after that snapshot of the next switch to this target.
 */
function createSceneHooks(app, contextLoss) {
  const requests = [];
  const switches = [];
  const lossAtTarget = new Map(); // target scene → number of losses still to cause
  let watched = null;

  function watch(engine) {
    if (watched === engine) return;
    watched = engine;
    engine.on('sceneEvicted', ({ from, to }) => {
      switches.push({ from, to, between: engine.gpuMemory() });
      const left = lossAtTarget.get(to) ?? 0;
      if (left > 0) {
        lossAtTarget.set(to, left - 1);
        contextLoss('loseContext');
      }
    });
  }

  return {
    useScene(kind, { loseContextAt } = {}) {
      const engine = app.services.engine;
      if (!engine) return false;
      watch(engine);
      if (loseContextAt === 'evicted') lossAtTarget.set(kind, (lossAtTarget.get(kind) ?? 0) + 1);
      const request = { n: requests.length + 1, kind, state: 'pending', error: null };
      requests.push(request);
      const fail = (err) => {
        request.state = 'failed';
        request.error = String(err?.message ?? err);
      };
      try {
        engine.useScene(kind).then(() => {
          request.state = 'done';
        }, fail);
      } catch (err) {
        fail(err);
      }
      return request.n;
    },
    scene() {
      const engine = app.services.engine;
      if (!engine) return null;
      return {
        ...engine.sceneState(),
        requests: requests.map((request) => ({ ...request })),
        switches: switches.map((entry) => ({ ...entry, between: { ...entry.between } })),
      };
    },
    gpuMemory: () => app.services.engine?.gpuMemory() ?? null,
    // The state of the free texture files of the stable (STA-025a): { assets: { requested, loaded,
    // failed, pending } }, null before the stable was built. Later tickets add fields.
    stable() {
      const state = app.services.engine?.stable?.debugState();
      const screen = app.services.stableScreen?.info();
      if (screen) return snapshotStable(screen, state ?? null);
      return state ? { assets: { ...state.assets } } : null;
    },
    // Starts the screen over with another entry / facts, and greys out a selection (STA-016a). The
    // facts `occupied` and `helpSeen` stay in force until the next entry; `selectedBox` and
    // `pending` count for the entry only.
    stableEnter: (entry, facts) => app.services.stableScreen?.info().restart(entry, facts) ?? false,
    stableUnavailable: (name) => {
      const screen = app.services.stableScreen?.info();
      if (!screen) return false;
      screen.unavailable(name);
      return true;
    },
    // Puts horses on the pasture and takes them off again (STA-033a, only for tests and the test page):
    // `entries` is [{ box, appearance: { size, coat, marking }, blanket }], `view` true moves the
    // camera to the viewpoint of the pasture (at once), false gives the horses of the boxes back.
    // False without a stable scene.
    stablePasture(entries, view = false) {
      const stable = app.services.engine?.stable;
      if (!stable?.setPastureHorses) return false;
      stable.setPastureHorses(entries ?? []);
      stable.setPastureView(Boolean(view), { immediate: true });
      return true;
    },
    // Test content for a selection (STA-016b): with `content` the selection `name` gets the test
    // file of test-selection.js (false without an open screen); without it the log of that file
    // (null without an open screen or without test content)
    stableTestSelection(name, content) {
      const screen = app.services.stableScreen?.info();
      if (content === undefined) return screen ? screen.testSelectionLog(name) : null;
      if (!screen) return false;
      checkTestContent(content);
      screen.testSelection(name, (deps) => createTestSelection(deps, content));
      return true;
    },
  };
}

/**
 * `?testhooks&harness=stable`: registers the test page of the stable as a screen and sends exactly
 * the first `app.go` (the one of the start) to it; later calls go where they are meant to.
 */
function redirectToHarness(app, search) {
  if (!harnessRequested(search)) return;
  app.register(HARNESS_SCREEN, createStableHarnessScreen);
  const original = app.go;
  app.go = (_name, params) => {
    app.go = original;
    return original.call(app, HARNESS_SCREEN, params);
  };
}

/** Installs `window.__zhfTest` (read-only helpers) for browser tests. */
export function installTestHooks({
  app,
  store,
  inputMode,
  target = window,
  search = globalThis.location?.search ?? '',
}) {
  redirectToHarness(app, search);
  // The stable time (STA-033b, R43) lets horses change their place by itself; browser tests that count on
  // the horses in their boxes switch it off, `&stabletime` keeps it.
  if (!new URLSearchParams(search).has('stabletime')) app.services.stableTime = { off: true };
  const contextLoss = createContextLossControl(app);
  const sceneHooks = createSceneHooks(app, contextLoss);
  target.__zhfTest = {
    screen: () => app.current,
    stack: () => app.stack,
    ride: () => snapshotRide(app.services.ride, app),
    store: (section) => store.get(section),
    // The size of the horse shown in the arena right now ('horse' | 'pony'), null without an engine
    horseSize: () => app.services.engine?.horse.size ?? null,
    // The riding unit of the stable (STA-008): is one running, for which box, pure riding time, boosted
    ridingUnit: () => {
      const unit = app.services.ridingUnit;
      return unit
        ? {
            active: unit.active,
            box: unit.box,
            ridingTimeS: unit.ridingTimeS,
            // the unit has concentrate feed (STA-032a, R47)
            boosted: unit.boosted,
          }
        : null;
    },
    // The state of the app update (SRT-019): is a new version waiting, was the switch sent
    appUpdate: () => app.services.appUpdate?.state() ?? null,
    audio: () => app.services.audio?.getState?.() ?? null,
    touchMode: () => inputMode.touch,
    go: (name, params) => app.go(name, params),
    // Switches the language of the open app like the settings screen does (STA-016a: the stable
    // follows a language change while it is open)
    setLanguage: (lang) => setLang(lang),
    // Simulates a lost / restored WebGL context (WEBGL_lose_context) to test rule 4. Returns false
    // when there is no engine or the browser does not offer the extension.
    loseContext: () => contextLoss('loseContext'),
    restoreContext: () => contextLoss('restoreContext'),
    // Frame times for the graphics automatic (null: the real ones again), see createFrameFeed
    setFrameFeed: (feed) => {
      app.services.frameFeed = feed ? createFrameFeed(feed) : null;
    },
    frameFeed: () => (app.services.frameFeed ? { ...app.services.frameFeed } : null),
    // Scene switch and GPU memory of the engine (STA-004), see createSceneHooks
    ...sceneHooks,
  };
}
