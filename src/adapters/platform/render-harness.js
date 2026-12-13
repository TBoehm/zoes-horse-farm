// The test page of the stable (STA-013a): `?testhooks&harness=stable&level=low|medium|high[&stepwise]`.
// It replaces the start screen (test-hooks.js registers it and sends the first `app.go` here),
// shows the stable with a fixed example roster and drives a fixed tour: the aisle in front of the
// boxes 1 to 8, the close view of a horse (box 2) and of a pony (box 3), saddling and taking the
// gear off again, then the runs of STA-013b (dry walk, wash, the view of the drying horse, the box
// without its horse, the move-in, the whole roster again); the tour then starts again. Nothing is written to the save game; the one exception
// is the graphics setting: the chosen level is saved as the manual level while the page is open;
// leaving the page restores the earlier setting (automatic graphics on or off, and the level).
//
//   harnessRequested(search), harnessSearch(search)   the URL
//   harnessBoxes()                                   the example roster (StableView.boxes)
//   HARNESS_STEPS, stepPlan(step), createTour(...)   the tour (pure)
//   createStableHarnessScreen(ctx)                   the screen
//
// STA-024: the tour has a grooming step (`groom-2`) after the saddling; each step shows its measured
// values (frame rate, frame time, draw calls, triangles, memory estimate: `data-state.metrics` and one
// line under the frame-rate display), and after each round the list of all steps (`data-summary`).
// With `step=<name>` (a step of the tour, e.g. `movein-8`) the tour starts there (STA-028).
// With `shot=aisle|boxes|wash|entrance|close-2|close-3|close-6` the page holds one fixed camera of
// STA-025a instead of the tour and measures the pictures A (no horses, no effects), B (no horses,
// effects) and the picture with the shot roster plus the shader programs; the result is the JSON in
// `data-shot`, then `data-settled` is 'true'.
//
// The page reports its state in attributes of its root element: `data-step` (the step that runs),
// `data-settled` ('true' when the camera arrived and no sequence runs), `data-level`, and
// `data-state` (JSON: the step, `settledS` (seconds since it settled), the debug state of the stable and
// the projected anchors of the shown box). With
// `stepwise` the tour waits for the document event `zhf-harness-next` before each next step. The event
// `zhf-harness-state` writes the state at once (it is otherwise written every 0.15 s of scene time). The text
// on the page is the frame-rate display of the ride, the measured values of the step (`debug.harnessMetrics`,
// with the values of the run while it played) and the list of the last round (`data-summary`).
import { freshGrooming, groomingAfterTools } from '../../domain/stable/horse-record.js';
import { TOOLS } from '../../domain/stable/grooming.js';
import { TUNING } from '../../domain/sim/tuning.js';
import { stableView } from '../../application/stable-service.js';
import { createFpsMeter, formatFpsText } from '../ui/fps-display.js';
import { h } from '../ui/dom.js';
import { getLang } from '../ui/i18n.js';
import { getEngine } from '../view3d/engine.js';
import { QUALITY_PRESETS, estimateStableMB } from '../view3d/quality.js';
import { boxLayout, STABLE_LAYOUT } from '../view3d/stable/layout.js';
import { pastureHorses, stableHorses } from '../view3d/stable/stable-budget.js';
import { CAMERA_FOV, closeShot } from '../view3d/stable/stable-camera.js';
import { GRAPHICS_LEVELS } from '../../application/graphics-levels.js';

export const HARNESS_SCREEN = 'stableHarness';
// the smoke test (tests/smoke/stable-harness.spec.js) sends this event by name
const HARNESS_NEXT_EVENT = 'zhf-harness-next';
// the smoke test sends this one from the callback of an animation frame, right after the frame was
// drawn: the state (projected points included) is then written for exactly that frame
const HARNESS_STATE_EVENT = 'zhf-harness-state';

const HOLD_S = 1.5;
/** The close view leaves this many pixels at the bottom free (where the buttons will be). */
const BOTTOM_STRIP_PX = 152;

const SEARCH = () => globalThis.location?.search ?? '';

/** Is the test page of the stable asked for? Only together with the test hooks. */
export function harnessRequested(search = SEARCH()) {
  const params = new URLSearchParams(search);
  return params.has('testhooks') && params.get('harness') === 'stable';
}

// the test route outdoors (STA-028): only through `step=`, not in the tour (it takes minutes on a
// software renderer, and the tour is measured on the stable)
/** The kind of concentrate feed the test page picks at the trough (all kinds have the same effect). */
const HARNESS_PORTION = 'muesli';
// STA-033a: `pasture-8` is the pasture view with all eight horses out (the memory estimate counts them)
const OUTSIDE_STEPS = /^((leadyard|leadgate|feedstand)-[1-8]|pasture-8|pasture-roll)$/;
// STA-033c: `pasture-roll` is the same view, the horse of box `ROLL_BOX` rolls `ROLL_AT_S` seconds after the start
const ROLL_BOX = 3;
const ROLL_AT_S = 2;
const validStartStep = (name) =>
  HARNESS_STEPS.includes(name) || OUTSIDE_STEPS.test(name ?? '') ? name : null;

export function harnessSearch(search = SEARCH()) {
  const params = new URLSearchParams(search);
  const level = params.get('level');
  const shot = params.get('shot');
  return {
    level: GRAPHICS_LEVELS.includes(level) ? level : 'low',
    stepwise: params.has('stepwise'),
    shot: SHOT_NAMES.includes(shot) ? shot : null,
    // `step=movein-8`: the tour starts at that step (STA-028, the test page for a run)
    startStep: validStartStep(params.get('step')),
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
function exampleStable({ grooming = freshGrooming() } = {}) {
  return {
    horses: {
      1: record('horse', 'bay', 'star'),
      2: record('horse', 'palomino', 'blaze', {
        needs: needs({ hunger: true, thirst: true, sweaty: true, grooming }),
        boxState: 'dirty',
      }),
      3: record('pony', 'grey', 'snip', { blanket: true }),
      4: record('horse', 'black', 'none', { boxState: 'mucked' }),
      5: record('horse', 'pinto', 'star'),
      6: record('pony', 'dun', 'blaze'),
      7: record('horse', 'chestnut', 'snip'),
      8: record('pony', 'bay', 'none'),
    },
    selectedBox: 1,
    caredCount: 0,
    metBoxes: [2, 3, 4, 5, 6, 7, 8],
    nameAnswered: true,
  };
}

const viewOf = (section) =>
  stableView({ get: (name) => (name === 'stable' ? section : undefined) }).boxes;

/** The example roster as the stable view reports it (through a store that only reads). */
export function harnessBoxes() {
  return viewOf(exampleStable());
}

// --- grooming (STA-024) -----------------------------------------------------------------------

/** Play seconds that one tool takes in the grooming step (a display constant of the test page). */
export const GROOM_TOOL_S = 0.8;

/**
 * The grooming step `t` play seconds after its start: how many tools are done, the tool that is
 * being used (null at the end) and whether the step is finished.
 */
export function groomPlan(t) {
  const toolsDone = Math.min(TOOLS.length, Math.max(0, Math.floor(t / GROOM_TOOL_S + 1e-9)));
  const finished = toolsDone >= TOOLS.length;
  return { toolsDone, tool: finished ? null : TOOLS[toolsDone], finished };
}

/**
 * The example roster with the horse of box 2 after its first `toolsDone` tools: their spots have all
 * the strokes (the dirt per spot then comes from grooming.js through the stable view). With all
 * tools done the horse is clean.
 */
export function groomedBoxes(toolsDone) {
  if (toolsDone >= TOOLS.length) {
    const section = exampleStable({ grooming: null });
    return viewOf(section);
  }
  const grooming = groomingAfterTools(toolsDone, TUNING.stable.strokesPerSpot);
  return viewOf(exampleStable({ grooming }));
}

// --- the tour ---------------------------------------------------------------------------------

export const HARNESS_STEPS = Object.freeze([
  ...[1, 2, 3, 4, 5, 6, 7, 8].map((box) => `aisle-${box}`),
  'close-2',
  'close-3',
  'saddle-3',
  'unsaddle-3',
  // STA-024: the mucked box 4 (its front hides the bedding in the aisle), so all three states show
  'close-4',
  // STA-024: the grooming of the horse in box 2, one tool after the other
  'groom-2',
  // STA-031: the same horse seen from the wall side and from behind (the cut walls, the other horses)
  'groom-orbit',
  'groom-orbit-tail',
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
  // STA-028: the test route outdoors with the horse of the box (not in the tour)
  leadyard: { mode: 'aisle', run: 'leadYard', roster: null },
  // STA-030: the lead of the saddled horse to the gate of the arena, where it stays (not in the tour)
  leadgate: { mode: 'aisle', run: 'rideLead', roster: null },
  // STA-032b: the walk to the feeding place; at the trough the page takes muesli by itself (not in the tour)
  feedstand: { mode: 'aisle', run: 'feedWalk', roster: null },
});

/**
 * What a step does: the camera on a box (`mode`), and `saddle` 'on' | 'off' | null. The steps of
 * STA-013b say more: `run` ('dryWalk' | 'wash' | 'moveIn' | null) is the sequence that starts, `roster`
 * ('free': the box has no horse; 'full': the whole example roster) what the roster shows.
 */
export function stepPlan(step) {
  if (step === 'groom-orbit' || step === 'groom-orbit-tail') {
    // the close view of box 2, walked round to the wall side (pi) or the tail (pi / 2)
    const orbit = step === 'groom-orbit' ? Math.PI : Math.PI / 2;
    return { box: 2, mode: 'close', saddle: null, run: null, roster: null, orbit };
  }
  if (step === 'groom-2') {
    return { box: 2, mode: 'close', saddle: null, run: null, roster: null, groom: true };
  }
  if (step === 'pasture-8') {
    return { box: 8, mode: 'aisle', saddle: null, run: null, roster: null, pasture: true };
  }
  if (step === 'pasture-roll') {
    return {
      box: 8,
      mode: 'aisle',
      saddle: null,
      run: null,
      roster: null,
      pasture: true,
      roll: ROLL_BOX,
    };
  }
  const more = /^(drywalk|wash|dry|free|movein|roster|leadyard|leadgate|feedstand)-([1-8])$/.exec(
    step ?? '',
  );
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
    start: (name = null) => go(Math.max(0, steps.indexOf(name))),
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

// --- measured values (STA-024) ----------------------------------------------------------------

const round1 = (value) => Math.round(value * 10) / 10;

/** A measured number in the number format of the language (DE: decimal comma), for the lines of the page. */
export function formatNumber(value, lang = getLang()) {
  return typeof value === 'number' && Number.isFinite(value)
    ? new Intl.NumberFormat(lang, { maximumFractionDigits: 2, useGrouping: false }).format(value)
    : String(value);
}

/**
 * The values of one step: the mean frame rate and frame time over the frames that were added (from
 * the raw frame length, which the game clock does not clamp) and the maximum of the draw calls and
 * triangles of those frames. `reset()` starts the next step.
 */
export function createStepMetrics() {
  let frames = 0;
  let seconds = 0;
  let calls = 0;
  let triangles = 0;
  return {
    add(rawDt, info) {
      if (!Number.isFinite(rawDt) || rawDt <= 0) return;
      frames += 1;
      seconds += rawDt;
      calls = Math.max(calls, info?.calls ?? 0);
      triangles = Math.max(triangles, info?.triangles ?? 0);
    },
    reset() {
      frames = 0;
      seconds = 0;
      calls = 0;
      triangles = 0;
    },
    read() {
      if (frames === 0) return { fps: 0, frameMs: 0, calls: 0, triangles: 0 };
      return {
        fps: round1(frames / seconds),
        frameMs: round1((seconds / frames) * 1000),
        calls,
        triangles,
      };
    },
  };
}

/**
 * The memory estimate of the stable for the horses of a step (`boxes`: the roster of the view,
 * `focusBox` the box in front of the camera). Never asks the engine for its preset: that would clear
 * the queue of the level change.
 */
export function stepEstimateMB({ level, ctx, boxes, focusBox, pasture = false }) {
  const occupied = boxes
    .filter((entry) => entry.horse)
    .map((e) => ({ box: e.box, size: e.horse.size }));
  return estimateStableMB(QUALITY_PRESETS[level], ctx, {
    // on the pasture the horses are out of their boxes: the tiers of the pasture, no focus horse
    horses: pasture
      ? pastureHorses({ level, boxes: occupied })
      : stableHorses({ level, boxes: occupied, focusBox }),
  });
}

// --- the fixed cameras (shot, STA-024) ---------------------------------------------------------

export const SHOT_NAMES = Object.freeze([
  'aisle',
  'boxes',
  'wash',
  'entrance',
  'close-2',
  'close-3',
  'close-6',
]);

const x4 = boxLayout(4).x0 + 3.55;

/**
 * The cameras of STA-025a ("fixed cameras"): eye, target and angle of view in degrees, the boxes
 * whose front is hidden, and `water` (the wash bay shows water). The close cameras use the close
 * view of the stable (`close`: the box) and carry no pose.
 */
export const SHOTS = Object.freeze({
  aisle: {
    eye: [0.5, 1.7, 3.3],
    target: [11, 1.3, -0.3],
    fov: 78,
    hide: [],
    water: false,
    close: null,
  },
  boxes: {
    eye: [x4, 1.45, 3.7],
    target: [x4, 1.25, -2],
    fov: 80,
    hide: [4, 5],
    water: false,
    close: null,
  },
  wash: {
    eye: [26.8, 1.8, 3.4],
    target: [31, 0.9, 1.8],
    fov: 75,
    hide: [],
    water: true,
    close: null,
  },
  entrance: {
    eye: [6, 1.6, 2.2],
    target: [-3, 1, 2.4],
    fov: 70,
    hide: [],
    water: false,
    close: null,
  },
  'close-2': { hide: [], water: false, close: 2 },
  'close-3': { hide: [], water: false, close: 3 },
  'close-6': { hide: [], water: false, close: 6 },
});

/** The roster of the shot pictures: six horses and ponies, box 7 and 8 free (as in STA-025a). */
export function shotBoxes() {
  const hungry = needs({ hunger: true, thirst: true });
  const section = {
    horses: {
      1: record('horse', 'bay', 'star', { needs: hungry }),
      2: record('horse', 'chestnut', 'blaze'),
      3: record('horse', 'grey', 'none'),
      4: record('pony', 'palomino', 'snip', { needs: hungry }),
      5: record('pony', 'pinto', 'none'),
      6: record('horse', 'black', 'star', { needs: hungry }),
    },
    selectedBox: 1,
    caredCount: 0,
    metBoxes: [2, 3, 4, 5, 6],
    nameAnswered: true,
  };
  return viewOf(section);
}

/** The box that has its door open in the shot pictures. */
export const SHOT_OPEN_DOOR = 4;

const PHASES = Object.freeze([
  { name: 'bare', holdS: 3 }, // no horses, no effects: picture A (triangles)
  { name: 'effects', holdS: 0.2 }, // no horses, dust, straw and water: picture B (draw calls)
  { name: 'programs', holdS: 0 }, // the shader programs, before the horses
  { name: 'roster', holdS: 1 }, // the shot roster: triangles and draw calls
]);
const PHASE_MIN_FRAMES = 2;

/**
 * The order of the measurements of a shot. A phase ends when its hold time has passed in play time
 * and at least 2 frames were drawn in it (`frames` is the count of frames drawn so far).
 * `tick` returns `{ finished, next }` when a phase ends, otherwise null.
 */
export function createShotPhases() {
  let index = -1;
  let elapsed = 0;
  let startFrames = 0;
  return {
    get current() {
      return index >= 0 && index < PHASES.length ? PHASES[index].name : null;
    },
    get done() {
      return index >= PHASES.length;
    },
    start() {
      index = 0;
      elapsed = 0;
      startFrames = 0;
      return PHASES[0].name;
    },
    tick(dt, frames) {
      if (index < 0 || index >= PHASES.length) return null;
      if (elapsed === 0 && startFrames === 0) startFrames = frames;
      elapsed += dt;
      if (elapsed < PHASES[index].holdS || frames - startFrames < PHASE_MIN_FRAMES) return null;
      const finished = PHASES[index].name;
      index += 1;
      elapsed = 0;
      startFrames = frames;
      return { finished, next: index < PHASES.length ? PHASES[index].name : null };
    },
  };
}

// --- the screen -------------------------------------------------------------------------------

/** How long the list of a round stays on the screen (scene seconds). */
const SUMMARY_SHOWN_S = 20;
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

/** The inner space of box `box` (world metres): `{ min: [x, y, z], max: [x, y, z] }`, from layout.js. */
export function boxInner(box) {
  const { x0, x1 } = boxLayout(box);
  const { depth } = STABLE_LAYOUT.box;
  return { min: [x0, 0, -depth], max: [x1, STABLE_LAYOUT.ceiling, 0] };
}

const round2 = (value) => Math.round(value * 100) / 100;

export function createStableHarnessScreen(ctx) {
  const { settings, t } = ctx;
  const { level, stepwise, shot, startStep } = harnessSearch();
  // the level first, so that the engine starts on it; the setting before is restored on leaving
  const before = settings.get();
  settings.setGraphicsLevel(level);
  const engine = getEngine(ctx);

  const fpsEl = h(
    'div',
    {
      class: 'ride-fps',
      dataset: { hud: 'fps' },
      style: { position: 'absolute', top: '8px', left: '8px', pointerEvents: 'none' },
    },
    // no empty pill in the first second, before the first rate is measured
    t('debug.none'),
  );
  // the measured values of the step (one line) and the list of the last round stand in one column
  // below the frame-rate display: the list follows the height of the line above it (which wraps in a
  // small window) and scrolls inside the rest of the window instead of running over its bottom edge
  const lineStyle = {
    pointerEvents: 'none',
    color: '#fff',
    // a long line wraps inside a small window (568 px) instead of being cut at the edge
    whiteSpace: 'pre-wrap',
  };
  const metricsEl = h('div', {
    class: 'ride-fps',
    dataset: { hud: 'harness-metrics' },
    style: { ...lineStyle, fontSize: '12px', flex: '0 0 auto' },
  });
  const summaryEl = h('div', {
    class: 'ride-fps',
    dataset: { hud: 'harness-summary' },
    style: { ...lineStyle, fontSize: '11px', flex: '0 1 auto', minHeight: '0', overflowY: 'auto' },
  });
  const columnEl = h('div', {
    style: {
      position: 'absolute',
      top: '34px',
      left: '8px',
      maxWidth: 'calc(100vw - 16px)',
      maxHeight: 'calc(100vh - 42px)',
      display: 'flex',
      flexDirection: 'column',
      alignItems: 'flex-start',
      gap: '4px',
      pointerEvents: 'none',
    },
  });
  columnEl.append(metricsEl, summaryEl);
  summaryEl.hidden = true; // no empty pill before the first round is listed
  const el = h('div', {
    class: 'stable-harness',
    dataset: { step: '', settled: 'false', level, state: '{}', summary: '[]', shot: '' },
  });
  el.append(fpsEl, columnEl);

  const tour = createTour({ stepwise });
  const fpsMeter = createFpsMeter();
  const metrics = createStepMetrics(); // the hold time of a step (the stable stands still)
  const runMetrics = createStepMetrics(); // the frames while a run or the grooming plays
  let runPrograms = 0; // the most shader programs of the stable while a run plays (STA-028)
  let stable = null;
  let run = null;
  let step = null;
  let boxes = harnessBoxes(); // the roster that is shown (for the memory estimate)
  let estimateMB = 0;
  let groom = null; // { t, shown } while the grooming step runs
  let groomed = false; // the roster still shows a groomed box 2
  let orbitDone = true; // the walk round the horse of an orbit step has been set
  let groomInfo = null; // { toolsDone, emoteS } of the grooming step, in the state
  let roundLog = [];
  let summaryShownS = 0; // scene seconds that the list of the round has been on the screen
  const stateGate = createStateGate();
  let settledS = 0; // scene seconds since the camera arrived and no run plays
  let destroyed = false;
  // the world boxes of the horses cost much (skinned meshes): read once per step, when it arrives,
  // and kept for the states that follow; the frame after that read is not counted in the values
  let horseBounds = {};
  let skipMeasure = false;
  let wasShown = false;
  const startFov = engine.camera.fov;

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

  const wholeRect = () => ({
    x: 0,
    y: 0,
    width: window.innerWidth,
    height: window.innerHeight,
    viewWidth: window.innerWidth,
    viewHeight: window.innerHeight,
  });

  /** The memory estimate of the stable for what is shown now (the level of the page, the window). */
  function estimate(focusBox, shown = boxes, pasture = false) {
    const diag = engine.diagnostics();
    return round2(
      stepEstimateMB({
        level,
        ctx: {
          cssWidth: window.innerWidth,
          cssHeight: window.innerHeight,
          devicePixelRatio: diag.devicePixelRatio,
          pixelRatio: diag.pixelRatio,
          antialias: diag.antialias,
        },
        boxes: shown,
        focusBox,
        pasture,
      }),
    );
  }

  const currentMetrics = () => ({
    ...metrics.read(),
    run: { ...runMetrics.read(), programs: runPrograms },
    estimateMB,
    arenaMB: round2(engine.diagnostics().gpuEstimateMB ?? 0),
  });

  // before the first measured frame a value is not known: show a dash, not a zero
  const shownValue = (values, key) =>
    values.fps > 0 ? formatNumber(values[key]) : t('debug.none');
  const lineOf = (name, values) => {
    const line = t('debug.harnessMetrics', {
      step: name,
      fps: shownValue(values, 'fps'),
      frameMs: shownValue(values, 'frameMs'),
      calls: shownValue(values, 'calls'),
      triangles: shownValue(values, 'triangles'),
      estimate: formatNumber(values.estimateMB),
      arena: formatNumber(values.arenaMB),
    });
    const run = values.run;
    if (!run || run.fps <= 0) return line;
    return `${line} ${t('debug.harnessRun', {
      fps: formatNumber(run.fps),
      frameMs: formatNumber(run.frameMs),
      calls: formatNumber(run.calls),
      triangles: formatNumber(run.triangles),
    })}`;
  };

  /** Closes the step that ran (its values go to the list of the round) and shows the list after a round. */
  function logStep(next) {
    if (step) roundLog.push({ step, ...currentMetrics() });
    if (next === HARNESS_STEPS[0] && roundLog.length > 1) {
      el.dataset.summary = JSON.stringify(roundLog);
      summaryEl.textContent = roundLog.map((entry) => lineOf(entry.step, entry)).join('\n');
      summaryEl.hidden = false;
      summaryShownS = 0;
      roundLog = [];
    }
  }

  function setRoster(next) {
    boxes = next;
    stable.setRoster(next);
  }

  function begin(name, first = false) {
    logStep(name);
    step = name;
    const plan = stepPlan(name);
    el.dataset.step = name;
    el.dataset.settled = 'false';
    settledS = 0;
    groom = null;
    groomInfo = null;
    horseBounds = {};
    wasShown = false;
    metrics.reset();
    runMetrics.reset();
    runPrograms = 0;
    if (groomed && name === HARNESS_STEPS[0]) {
      groomed = false;
      setRoster(harnessBoxes());
    }
    if (plan.saddle !== 'off' && plan.saddle !== 'on') {
      run?.cancel();
      run = null;
    }
    if (plan.pasture) {
      // all eight horses out on the pasture, the camera at the viewpoint (STA-033a)
      groomed = false;
      setRoster(harnessBoxes());
      stable.setPastureHorses(
        boxes
          .filter((entry) => entry.horse)
          .map((entry) => ({
            box: entry.box,
            appearance: {
              size: entry.horse.size,
              coat: entry.horse.coat,
              marking: entry.horse.marking,
            },
            blanket: Boolean(entry.horse.blanket),
            rollAtS: plan.roll === entry.box ? ROLL_AT_S : null,
          })),
      );
      stable.setPastureView(true, { viewRect: wholeRect(), immediate: first });
      orbitDone = true;
      estimateMB = estimate(plan.box, boxes, true);
      return;
    }
    if (plan.saddle === 'on') {
      run = stable.play('saddleUp', plan.box);
    } else if (plan.saddle === 'off') {
      run?.cancel();
      run = null;
    } else {
      if (plan.roster === 'free') {
        setRoster(harnessBoxes().filter((entry) => entry.box !== plan.box));
      } else if (plan.roster === 'full') {
        groomed = false;
        setRoster(harnessBoxes());
      }
      // the view that the run ends on (or the view itself)
      stable.setFocus(plan.box, plan.mode, {
        viewRect: plan.mode === 'close' ? closeRect() : undefined,
        immediate: first,
      });
      if (plan.run) {
        const entry = harnessBoxes().find((e) => e.box === plan.box);
        const { size, coat, marking } = entry.horse;
        // the lead to the gate belongs to a saddled horse; its fade-in is settled when the lead starts
        if (plan.run === 'rideLead') stable.play('saddleUp', plan.box, { bridle: false });
        run = stable.play(plan.run, plan.box, { appearance: { size, coat, marking } });
        // nobody taps at the trough here: the page takes a kind itself, so that the walk goes on
        if (plan.run === 'feedWalk') {
          const walk = run;
          walk.onArrive?.(() => walk.choose?.(HARNESS_PORTION));
        }
      }
      if (!plan.orbit && stable.orbitYaw() !== 0) stable.setOrbit(0);
      orbitDone = !plan.orbit;
      if (plan.groom) {
        groom = { t: 0, shown: 0 };
        groomInfo = { toolsDone: 0, emoteS: 0 };
        groomed = true;
      }
    }
    // the horse that moves in is drawn from the first frame of its walk: count it in the estimate
    estimateMB = estimate(plan.box, plan.run === 'moveIn' ? harnessBoxes() : boxes);
  }

  /** The grooming step: one tool after the other, then the horse is content (play time). */
  function groomFrame(dt) {
    groom.t += dt;
    const plan = groomPlan(groom.t);
    if (plan.toolsDone !== groom.shown) {
      groom.shown = plan.toolsDone;
      groomInfo.toolsDone = plan.toolsDone;
      setRoster(groomedBoxes(plan.toolsDone));
    }
    if (plan.finished) {
      // the horse is content when all tools are done; emote tells for how long it shows it (0: not at all)
      groomInfo.emoteS = stable.horse(2)?.emote('content') ?? 0;
      groom = null;
    }
  }

  /** The scene state; with `withBounds` the world boxes of the horses are read and kept. */
  function sceneState(withBounds) {
    const scene = stable.debugState({ bounds: withBounds });
    if (withBounds) {
      horseBounds = Object.fromEntries(
        Object.entries(scene.horses).map(([box, horse]) => [box, horse.bounds]),
      );
    } else {
      for (const [box, horse] of Object.entries(scene.horses)) {
        if (horseBounds[box]) horse.bounds = horseBounds[box];
      }
    }
    return scene;
  }

  function writeState(withBounds) {
    const plan = stepPlan(step);
    const anchors = stable.anchors(plan.box);
    const projected = {};
    for (const key of ANCHOR_KEYS) {
      projected[key] = anchors[key] ? stable.project(anchors[key]) : null;
    }
    const scene = sceneState(withBounds);
    // where the halter ring and the hand on the rope are in the picture (the smoke test counts the
    // colours of the halter and the rope there)
    const lead = scene.lead
      ? { ring: stable.project(scene.lead.ring), hand: stable.project(scene.lead.hand) }
      : null;
    const inner = {};
    for (let box = 1; box <= STABLE_LAYOUT.box.count; box += 1) inner[box] = boxInner(box);
    el.dataset.state = JSON.stringify({
      step,
      settledS,
      level: engine.level,
      box: plan.box,
      scene,
      lead,
      fronts: Object.fromEntries(
        Array.from({ length: STABLE_LAYOUT.box.count }, (_, i) => [
          i + 1,
          stable.boxInfo(i + 1).front,
        ]),
      ),
      anchors: projected,
      inner,
      metrics: currentMetrics(),
      groom: groomInfo,
    });
    metricsEl.textContent = lineOf(step, currentMetrics());
  }

  function frame(dt, rawDt) {
    // an orbit step turns the view as soon as the camera has arrived in the close view
    if (!orbitDone && stable.debugState({ bounds: false }).cameraMoving === false) {
      orbitDone = stable.setOrbit(stepPlan(step).orbit);
    }
    stable.update(dt, engine.camera);
    const fps = fpsMeter.frame(rawDt);
    if (fps !== null) {
      fpsEl.textContent = formatFpsText({ fps, level: engine.level, auto: false }, t);
    }
    if (groom) groomFrame(dt);
    // the list of a round covers the scene: it stays for a while, then only `data-summary` keeps it
    if (!summaryEl.hidden) {
      summaryShownS += dt;
      if (summaryShownS > SUMMARY_SHOWN_S) summaryEl.hidden = true;
    }
    // the bounds of the horses are only needed in the written state: not every frame
    const debug = stable.debugState({ bounds: false });
    const settled = !debug.cameraMoving && !debug.runPlaying && groom === null && orbitDone;
    settledS = settled ? settledS + dt : 0;
    // the values of a step are those of its hold time (the frames while it stands still)
    // (the frame after the read of the world boxes is left out: its length holds that read)
    if (skipMeasure) skipMeasure = false;
    else if (settled) metrics.add(rawDt, engine.frameInfo());
    // the frames of a run or of the grooming are the heaviest ones: the follow camera, the water, the wet coat
    else if (debug.runPlaying || groom !== null) {
      runMetrics.add(rawDt, engine.frameInfo());
      if (typeof engine.gpuMemory === 'function') {
        const memory = engine.gpuMemory();
        runPrograms = Math.max(runPrograms, memory.programs - (memory.shadowPrograms ?? 0));
      }
    }
    // STA-031: the shader programs while the view is walked round (the cut plane is on the materials
    // from the start, so there must be no program more than in the other steps)
    if (orbitDone && stepPlan(step).orbit !== undefined && typeof engine.gpuMemory === 'function') {
      const memory = engine.gpuMemory();
      runPrograms = Math.max(runPrograms, memory.programs - (memory.shadowPrograms ?? 0));
    }
    const next = tour.tick(dt, settled);
    if (next) begin(next);
    const shown = settled && next === null;
    if (el.dataset.settled !== String(shown)) el.dataset.settled = String(shown);
    // the state is written on its beat and once when the step has arrived (not in every frame after)
    const arrived = shown && !wasShown;
    wasShown = shown;
    if (stateGate.due(dt) || arrived) {
      writeState(arrived);
      if (arrived) skipMeasure = true;
    }
  }

  // --- one fixed camera (shot) ----------------------------------------------------------------

  const shotDef = shot ? SHOTS[shot] : null;
  const shotResult = { shot, level, a: null, b: null, programs: null, roster: null, assets: null };
  const phases = createShotPhases();
  let pose = null; // { eye, target, fov } of the shot

  function shotPose() {
    if (!shotDef.close) return { eye: shotDef.eye, target: shotDef.target, fov: shotDef.fov };
    const size = shotBoxes()[shotDef.close - 1].horse.size;
    const { position: p, target: q } = closeShot(STABLE_LAYOUT, shotDef.close, size, wholeRect());
    return { eye: [p.x, p.y, p.z], target: [q.x, q.y, q.z], fov: CAMERA_FOV };
  }

  function applyShotPose() {
    const { camera } = engine;
    camera.position.set(...pose.eye);
    camera.lookAt(...pose.target);
    if (camera.fov !== pose.fov) {
      camera.fov = pose.fov;
      camera.updateProjectionMatrix();
    }
    camera.updateMatrixWorld();
  }

  // picture A is the stable inside (STABLE_LIMITS.staticTriangles): the yard and the pasture (STA-033a)
  // are measured on their own
  const setYard = (on) => {
    for (const name of ['stable-outdoor', 'stable-pasture']) {
      const mesh = stable.scene.getObjectByName(name);
      if (mesh) mesh.visible = on;
    }
  };

  function enterPhase(name) {
    el.dataset.step = `shot-${shot}-${name}`;
    if (name !== 'bare') setYard(true);
    if (name === 'effects') {
      for (const kind of ['dust', 'straw', 'water']) {
        stable.burst(kind, { x: pose.eye[0], y: 1.2, z: 1.5 }, 1);
      }
    } else if (name === 'roster') {
      setRoster(shotBoxes());
      if (shotDef.close) stable.setFocus(shotDef.close, 'close', { immediate: true });
      hideShotFronts();
      if (shotDef.water) {
        const { place } = STABLE_LAYOUT.washBay;
        stable.burst('water', { x: place.x, y: 1.1, z: place.z }, 1);
      }
    }
  }

  function endPhase(name) {
    const info = engine.frameInfo();
    if (name === 'bare') shotResult.a = info.triangles;
    else if (name === 'effects') shotResult.b = info.calls;
    else if (name === 'programs') {
      const memory = engine.gpuMemory();
      shotResult.programs = memory.programs - memory.shadowPrograms;
    } else if (name === 'roster') {
      shotResult.roster = { triangles: info.triangles, calls: info.calls };
      shotResult.assets = stable.debugState({ bounds: false }).assets;
    }
  }

  function shotFrame(dt, rawDt) {
    stable.update(dt, engine.camera);
    applyShotPose();
    const fps = fpsMeter.frame(rawDt);
    if (fps !== null) {
      fpsEl.textContent = formatFpsText({ fps, level: engine.level, auto: false }, t);
    }
    const change = phases.tick(dt, engine.sceneState().frames);
    if (!change) return;
    endPhase(change.finished);
    if (change.next) {
      enterPhase(change.next);
      return;
    }
    el.dataset.step = `shot-${shot}`;
    el.dataset.shot = JSON.stringify(shotResult);
    el.dataset.settled = 'true';
  }

  /** The fronts that the camera looks through are open (the STA-025a cameras); the door stays as set. */
  function hideShotFronts() {
    for (const box of shotDef.hide) stable.setFront(box, false);
    // a close camera stands in the cut-away close view: its front is open, too
    if (shotDef.close) stable.setFront(shotDef.close, false);
  }

  function beginShot() {
    // the shot shows no values of a step: no empty pill in the pictures
    metricsEl.hidden = true;
    pose = shotPose();
    // the stable without horses: eight free boxes
    setRoster(shotBoxes().map((entry) => ({ ...entry, horse: null })));
    // the focus first: it shows every front again (cutAway), then the fronts of the camera are hidden
    stable.setFocus(shotDef.close ?? 2, 'aisle', { immediate: true });
    hideShotFronts();
    stable.setDoor(SHOT_OPEN_DOOR, true);
    setYard(false);
    enterPhase(phases.start());
  }

  /** Puts the graphics setting back as it was before the page changed it (level and automatic). */
  function restoreGraphics() {
    if (before.graphicsAuto) {
      settings.setGraphicsAuto();
      settings.setAutoLevel(before.graphicsLevel);
    } else {
      settings.setGraphicsLevel(before.graphicsLevel);
    }
  }

  const onNext = () => {
    if (stable && stepwise && !shot) begin(tour.next());
  };
  document.addEventListener(HARNESS_NEXT_EVENT, onNext);
  // the state is written on a beat (STATE_EVERY_S) and so is behind the picture by up to the beat plus a
  // frame, and on a slow machine a frame is long: whoever compares the state with the pixels of the
  // canvas asks for the state of the frame that is on the canvas
  const onState = () => {
    if (stable && !shot) writeState(false);
  };
  document.addEventListener(HARNESS_STATE_EVENT, onState);

  engine.useScene('stable').then((scene) => {
    if (destroyed) return;
    stable = scene;
    if (shot) {
      beginShot();
      engine.run(shotFrame);
      return;
    }
    stable.setRoster(harnessBoxes());
    // a step that is not in the tour starts on its own; `next` then goes to the first step of the tour
    begin(
      startStep && !HARNESS_STEPS.includes(startStep) ? startStep : tour.start(startStep),
      true,
    );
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
      document.removeEventListener(HARNESS_STATE_EVENT, onState);
      engine.run(null);
      restoreGraphics();
      if (engine.camera.fov !== startFov) {
        engine.camera.fov = startFov;
        engine.camera.updateProjectionMatrix();
      }
      engine.useScene('arena');
    },
  };
}
