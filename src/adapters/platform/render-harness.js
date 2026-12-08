// The test page of the stable (STA-013a): `?testhooks&harness=stable&level=low|medium|high[&stepwise]`.
// It replaces the start screen (test-hooks.js registers it and sends the first `app.go` here),
// shows the stable with a fixed example roster and drives a fixed tour: the aisle in front of the
// boxes 1 to 8, the close view of a horse (box 2) and of a pony (box 3), saddling and taking the
// gear off again, then the runs of STA-013b (dry walk, wash, the view of the drying horse, the box
// without its horse, the move-in, the whole roster again); the tour then starts again. Nothing is written to the save game; the one exception
// is the graphics setting: the chosen level is saved as the manual level (automatic graphics off), so
// after a device check the player has to select "Automatic" again.
//
//   harnessRequested(search), harnessSearch(search)   the URL
//   harnessBoxes()                                   the example roster (StableView.boxes)
//   HARNESS_STEPS, stepPlan(step), createTour(...)   the tour (pure)
//   createStableHarnessScreen(ctx)                   the screen
//
// The page reports its state in attributes of its root element: `data-step` (the step that runs),
// `data-settled` ('true' when the camera arrived and no sequence runs), `data-level`, and
// `data-state` (JSON: the step, `settledS` (seconds since it settled), the debug state of the stable and
// the projected anchors of the shown box). With
// `stepwise` the tour waits for the document event `zhf-harness-next` before each next step. The only
// text on the page is the frame-rate display of the ride.
import { freshGrooming } from '../../domain/stable/horse-record.js';
import { stableView } from '../../application/stable-service.js';
import { createFpsMeter, formatFpsText } from '../ui/fps-display.js';
import { h } from '../ui/dom.js';
import { getEngine } from '../view3d/engine.js';
import { GRAPHICS_LEVELS } from '../../application/graphics-levels.js';

export const HARNESS_SCREEN = 'stableHarness';
// the smoke test (tests/smoke/stable-harness.spec.js) sends this event by name
const HARNESS_NEXT_EVENT = 'zhf-harness-next';

const HOLD_S = 1.5;
/** The close view leaves this many pixels at the bottom free (where the buttons will be). */
const BOTTOM_STRIP_PX = 152;

const SEARCH = () => globalThis.location?.search ?? '';

/** Is the test page of the stable asked for? Only together with the test hooks. */
export function harnessRequested(search = SEARCH()) {
  const params = new URLSearchParams(search);
  return params.has('testhooks') && params.get('harness') === 'stable';
}

export function harnessSearch(search = SEARCH()) {
  const params = new URLSearchParams(search);
  const level = params.get('level');
  return {
    level: GRAPHICS_LEVELS.includes(level) ? level : 'low',
    stepwise: params.has('stepwise'),
  };
}

// --- the example roster -----------------------------------------------------------------------

const needs = (extra = {}) => ({
  hunger: false,
  thirst: false,
  sweaty: false,
  grooming: null,
  ...extra,
});
const record = (size, coat, marking, extra = {}) => ({
  name: null,
  size,
  coat,
  marking,
  needs: needs(),
  extrasGiven: 0,
  boxState: 'clean',
  blanket: false,
  ...extra,
});

/** The savegame section of the example roster (a plain object, never written anywhere). */
function exampleStable() {
  return {
    horses: {
      1: record('horse', 'bay', 'star'),
      2: record('horse', 'chestnut', 'blaze', {
        needs: needs({ hunger: true, thirst: true, sweaty: true, grooming: freshGrooming() }),
        boxState: 'dirty',
      }),
      3: record('pony', 'grey', 'snip', { blanket: true }),
      4: record('horse', 'black', 'none', { boxState: 'mucked' }),
      5: record('horse', 'pinto', 'star'),
      6: record('pony', 'dun', 'blaze'),
      7: record('horse', 'palomino', 'snip'),
      8: record('pony', 'bay', 'none'),
    },
    selectedBox: 1,
    caredCount: 0,
    metBoxes: [2, 3, 4, 5, 6, 7, 8],
    nameAnswered: true,
  };
}

/** The example roster as the stable view reports it (through a store that only reads). */
export function harnessBoxes() {
  const section = exampleStable();
  return stableView({ get: (name) => (name === 'stable' ? section : undefined) }).boxes;
}

// --- the tour ---------------------------------------------------------------------------------

export const HARNESS_STEPS = Object.freeze([
  ...[1, 2, 3, 4, 5, 6, 7, 8].map((box) => `aisle-${box}`),
  'close-2',
  'close-3',
  'saddle-3',
  'unsaddle-3',
  // STA-013b: the runs and the roster around them
  'drywalk-2',
  'wash-6',
  'dry-6',
  'free-8',
  'movein-8',
  'roster-8',
]);

/** The steps of STA-013b: the run that starts, the view, and what happens to the roster. */
const RUN_STEPS = Object.freeze({
  drywalk: { mode: 'close', run: 'dryWalk', roster: null },
  wash: { mode: 'close', run: 'wash', roster: null },
  dry: { mode: 'close', run: null, roster: null },
  free: { mode: 'aisle', run: null, roster: 'free' },
  movein: { mode: 'aisle', run: 'moveIn', roster: null },
  roster: { mode: 'aisle', run: null, roster: 'full' },
});

/**
 * What a step does: the camera on a box (`mode`), and `saddle` 'on' | 'off' | null. The steps of
 * STA-013b say more: `run` ('dryWalk' | 'wash' | 'moveIn' | null) is the sequence that starts, `roster`
 * ('free': the box has no horse; 'full': the whole example roster) what the roster shows.
 */
export function stepPlan(step) {
  const more = /^(drywalk|wash|dry|free|movein|roster)-([1-8])$/.exec(step ?? '');
  if (more) return { box: Number(more[2]), saddle: null, ...RUN_STEPS[more[1]] };
  const match = /^(aisle|close|saddle|unsaddle)-([1-8])$/.exec(step ?? '');
  if (!match) throw new Error(`Unknown step "${String(step)}"`);
  const box = Number(match[2]);
  switch (match[1]) {
    case 'aisle':
      return { box, mode: 'aisle', saddle: null };
    case 'close':
      return { box, mode: 'close', saddle: null };
    case 'saddle':
      return { box, mode: 'close', saddle: 'on' };
    default:
      return { box, mode: 'close', saddle: 'off' };
  }
}

/**
 * The order of the steps. `tick(dt, settled)` moves on `holdS` seconds after the step has settled
 * (returns the new step, otherwise null); with `stepwise` only `next()` moves on. After the last
 * step the first one follows.
 */
export function createTour({ steps = HARNESS_STEPS, holdS = HOLD_S, stepwise = false } = {}) {
  let index = -1;
  let held = 0;
  const go = (i) => {
    index = i % steps.length;
    held = 0;
    return steps[index];
  };
  return {
    get current() {
      return index < 0 ? null : steps[index];
    },
    start: () => go(0),
    next: () => go(index + 1),
    tick(dt, settled) {
      if (stepwise || index < 0) return null;
      if (!settled) {
        held = 0;
        return null;
      }
      held += dt;
      return held >= holdS ? go(index + 1) : null;
    },
  };
}

// --- the screen -------------------------------------------------------------------------------

const ANCHOR_KEYS = ['mouth', 'pet', 'sign', 'door', 'manger', 'trough', 'bedding', 'closeTarget'];
/** The page writes its state once per this much scene time (not per frame count: see below). */
const STATE_EVERY_S = 0.15;

/**
 * Says when the state is written: once per `everyS` of scene time. A count of frames would give
 * the tests fewer states per run on a slow device (a frame never counts for more than 0.1 s of
 * scene time), so that "enough states were read" would measure the frame rate, not the run.
 */
export function createStateGate(everyS = STATE_EVERY_S) {
  let sinceS = 0;
  return {
    due(dt) {
      sinceS += dt;
      if (sinceS < everyS - 1e-9) return false;
      sinceS -= everyS;
      return true;
    },
  };
}

export function createStableHarnessScreen(ctx) {
  const { settings, t } = ctx;
  const { level, stepwise } = harnessSearch();
  // the level first, so that the engine starts on it
  settings.setGraphicsLevel(level);
  const engine = getEngine(ctx);

  const fpsEl = h('div', {
    class: 'ride-fps',
    dataset: { hud: 'fps' },
    style: { position: 'absolute', top: '8px', left: '8px', pointerEvents: 'none' },
  });
  const el = h('div', {
    class: 'stable-harness',
    dataset: { step: '', settled: 'false', level, state: '{}' },
  });
  el.append(fpsEl);

  const tour = createTour({ stepwise });
  const fpsMeter = createFpsMeter();
  let stable = null;
  let run = null;
  let step = null;
  const stateGate = createStateGate();
  let settledS = 0; // scene seconds since the camera arrived and no run plays
  let destroyed = false;

  const closeRect = () => {
    const width = window.innerWidth;
    const height = window.innerHeight;
    return {
      x: 0,
      y: 0,
      width,
      height: Math.max(1, height - BOTTOM_STRIP_PX),
      viewWidth: width,
      viewHeight: height,
    };
  };

  function begin(name, first = false) {
    step = name;
    const plan = stepPlan(name);
    el.dataset.step = name;
    el.dataset.settled = 'false';
    settledS = 0;
    if (plan.saddle !== 'off' && plan.saddle !== 'on') {
      run?.cancel();
      run = null;
    }
    if (plan.saddle === 'on') {
      run = stable.play('saddleUp', plan.box);
    } else if (plan.saddle === 'off') {
      run?.cancel();
      run = null;
    } else {
      if (plan.roster === 'free') {
        stable.setRoster(harnessBoxes().filter((entry) => entry.box !== plan.box));
      } else if (plan.roster === 'full') {
        stable.setRoster(harnessBoxes());
      }
      // the view that the run ends on (or the view itself)
      stable.setFocus(plan.box, plan.mode, {
        viewRect: plan.mode === 'close' ? closeRect() : undefined,
        immediate: first,
      });
      if (plan.run) {
        const entry = harnessBoxes().find((e) => e.box === plan.box);
        const { size, coat, marking } = entry.horse;
        run = stable.play(plan.run, plan.box, { appearance: { size, coat, marking } });
      }
    }
  }

  function writeState() {
    const plan = stepPlan(step);
    const anchors = stable.anchors(plan.box);
    const projected = {};
    for (const key of ANCHOR_KEYS) {
      projected[key] = anchors[key] ? stable.project(anchors[key]) : null;
    }
    el.dataset.state = JSON.stringify({
      step,
      settledS,
      level: engine.level,
      box: plan.box,
      scene: stable.debugState(),
      anchors: projected,
    });
  }

  function frame(dt, rawDt) {
    stable.update(dt, engine.camera);
    const fps = fpsMeter.frame(rawDt);
    if (fps !== null) {
      fpsEl.textContent = formatFpsText({ fps, level: engine.level, auto: false }, t);
    }
    const debug = stable.debugState();
    const settled = !debug.cameraMoving && !debug.runPlaying;
    settledS = settled ? settledS + dt : 0;
    const next = tour.tick(dt, settled);
    if (next) begin(next);
    const shown = settled && next === null;
    if (el.dataset.settled !== String(shown)) el.dataset.settled = String(shown);
    if (stateGate.due(dt) || shown) writeState();
  }

  const onNext = () => {
    if (stable && stepwise) begin(tour.next());
  };
  document.addEventListener(HARNESS_NEXT_EVENT, onNext);

  engine.useScene('stable').then((scene) => {
    if (destroyed) return;
    stable = scene;
    stable.setRoster(harnessBoxes());
    begin(tour.start(), true);
    engine.run(frame);
  });

  return {
    el,
    music: false,
    rerenderOnLang: false,
    screenClass: 'screen-stable-harness',
    destroy() {
      destroyed = true;
      document.removeEventListener(HARNESS_NEXT_EVENT, onNext);
      engine.run(null);
      engine.useScene('arena');
    },
  };
}
