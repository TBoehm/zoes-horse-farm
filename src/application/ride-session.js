// Ride session (use case "ride"): owns the riding sim and everything around a single ride that is
// a rule, not a pixel: stepping the sim, rebuilding fallen rails, counting jumps with instant
// badges, the jump aid, feedback and the end of a course ride. The UI adapter only feeds input
// and time, shows `view` and executes the returned commands. No DOM, no three.js.
import { tuningForBoost } from '../domain/sim/boost-tuning.js';
import { createRidingSim } from '../domain/sim/riding-sim.js';
import { tuningForSize } from '../domain/sim/size-tuning.js';
import { finishRide, recordJump } from './progress-service.js';
import { selectedHorse, syncMoveIns } from './stable-service.js';
import { createSoundMapper } from './ride-sounds.js';

// Shared result for steps without commands/events (read only): no allocation per frame.
const NONE = Object.freeze([]);

// Stand-in for the riding unit when none is given (e.g. autopilot tests): reports go nowhere.
const NO_RIDING_UNIT = Object.freeze({
  addRidingTime() {},
  courseFinished() {},
  start() {},
  boosted: false,
});

/**
 * @param {object} deps
 * @param {object} deps.mode strategy from application/modes (free or course)
 * @param {object} deps.store store port { get, update, onChange }
 * @param {{ nowIso(): string }} deps.clock clock port (badge dates)
 * @param {() => number} deps.rng random source in [0, 1)
 * @param {{ addRidingTime(dt: number): void, courseFinished(): void, start(): void,
 *   boosted: boolean }} [deps.ridingUnit] gets the pure riding time of every step and the end of a
 *   finished course ride (stable concept R14); the session starts it (it is a no-op inside a
 *   running unit) and rides with the concentrate feed values while it reports `boosted` (R47)
 *
 * Commands returned by restart()/step():
 *   { type: 'endGallop' }  { type: 'resetTouchGallop' }  { type: 'feedback', key }
 *   { type: 'badges', ids }  { type: 'newHorses', boxes }
 *   { type: 'sound', name }  (takeoff, landing, railDown, finishSignal)
 *   `newHorses` comes right after `badges` when instant badges met a move-in condition (R25);
 *   the ride screen shows one toast per box (STA-022b).
 *   { type: 'finished', screen, params }  (course ride ended, progress is already saved;
 *   a { type: 'sound', name: 'finishSignal' } comes right before it; `params` carry `horseBox`,
 *   `boosted` (the unit had concentrate feed, R48) and `newHorses`, the boxes whose move-in
 *   condition this ride met)
 */
export function createRideSession({ mode, store, clock, rng, ridingUnit = NO_RIDING_UNIT }) {
  // The riding screen is created before its screen event: the unit starts here, so that the
  // feed is used up and reported (R47) before the sim is built; a running unit stays as it is
  ridingUnit.start();
  const boosted = ridingUnit.boosted === true;
  // The horse of the ride (best result memory, R31): the selected one when the session starts
  const selected = selectedHorse(store);
  const horseBox = selected.box;
  // its size sets the length-dependent distances (fence stop, rein-back); all else is the same
  const horseSize = selected.size;
  const sim = createRidingSim({
    obstacles: mode.obstacles,
    rules: mode.rules,
    rng,
    tuning: boosted ? tuningForBoost(tuningForSize(horseSize)) : tuningForSize(horseSize),
  });
  let rebuilds = [];
  let finished = false;
  let commands = [];
  // Direction (+1 / −1) of the last fall per element, for the pole animation of the 3D view
  const fallDirs = new Map();
  // Scratch objects reused every frame (the view is read by the render loop at 60 Hz)
  const prev = { x: 0, z: 0 };
  const frame = { horse: sim.horse, prev };
  const aidScratch = { elementId: null, dir: 1, zone: null };
  const view = {
    horse: sim.horse,
    rails: sim.rails,
    fallDirs,
    aid: null,
    highlight: null,
    finishMarked: false,
    // a jump is in progress (take-off, flight, landing): the graphics automatic does not start a
    // level step then (rule 4)
    jumping: false,
    // an obstacle is being approached (closer than the approach distance, on its line): the
    // automatic does not start a level step then either, a stage can stall the frames for seconds
    approaching: false,
    lines: null,
    hud: null,
  };
  const sounds = createSoundMapper();
  // The jump aid needs the settings every frame: keep a copy and refresh it on change
  let settings = store.get('settings');
  const stopListening = store.onChange('settings', (next) => {
    settings = next;
  });

  function cancelRebuild(elementId) {
    if (rebuilds.length > 0) rebuilds = rebuilds.filter((r) => r.elementId !== elementId);
  }

  // What a mode may ask for while it handles events or updates.
  const host = {
    feedback: (key) => commands.push({ type: 'feedback', key }),
    rebuildIn(elementId, seconds) {
      cancelRebuild(elementId);
      rebuilds.push({ elementId, left: seconds });
    },
    rebuildNow(elementId) {
      cancelRebuild(elementId);
      sim.rebuild(elementId);
    },
    cancelRebuild,
  };

  function handleEvents(events) {
    for (const e of events) {
      if (e.type === 'gallopEnded') commands.push({ type: 'endGallop' });
      if (e.type === 'landed') {
        // Every jump over an obstacle counts, saved at once (rules 40, 45)
        const ids = recordJump(store, clock);
        if (ids.length) {
          commands.push({ type: 'badges', ids });
          // badges may meet a move-in condition: note it at once, never lose it (R25, R26)
          const boxes = syncMoveIns(store);
          if (boxes.length) commands.push({ type: 'newHorses', boxes });
        }
      }
      if (e.type === 'railDown') fallDirs.set(e.elementId, e.dir);
    }
    commands.push(...sounds.commandsFor(events));
    mode.onEvents(events, host);
  }

  function tickRebuilds(dt) {
    if (rebuilds.length === 0) return;
    let due = false;
    for (const r of rebuilds) {
      r.left -= dt;
      if (r.left <= 0) {
        sim.rebuild(r.elementId);
        due = true;
      }
    }
    if (due) rebuilds = rebuilds.filter((r) => r.left > 0);
  }

  function finish({ screen, result, params }) {
    finished = true;
    commands.push({ type: 'sound', name: 'finishSignal' });
    const outcome = finishRide(store, clock, result, { horseBox, boosted });
    ridingUnit.courseFinished();
    const newHorses = syncMoveIns(store);
    commands.push({
      type: 'finished',
      screen,
      params: { ...params, result, ...outcome, horseBox, boosted, newHorses },
    });
  }

  function takeCommands() {
    if (commands.length === 0) return NONE;
    const out = commands;
    commands = [];
    return out;
  }

  function restart() {
    rebuilds = [];
    finished = false;
    sounds.reset();
    fallDirs.clear();
    sim.reset(mode.startPose());
    sim.rebuildAll();
    mode.onRestart();
    commands = [{ type: 'resetTouchGallop' }];
    return { commands: takeCommands() };
  }

  /**
   * One simulation step.
   * @param {number} dt seconds
   * @param {object} input InputState (steer, throttle, gallop, jump)
   * @returns {{ events: object[], commands: object[] }}
   */
  function step(dt, input) {
    if (finished) return { events: NONE, commands: NONE };
    ridingUnit.addRidingTime(dt);
    prev.x = sim.horse.x;
    prev.z = sim.horse.z;
    const events = sim.step(dt, input);
    handleEvents(events);
    const update = mode.update(dt, frame, host);
    tickRebuilds(dt);
    if (update?.finished) finish(update.finished);
    return { events, commands: takeCommands() };
  }

  restart();

  return {
    restart,
    step,
    modeId: mode.id,
    /** Size of the horse of this ride ('horse' | 'pony'), see tuningForSize. */
    horseSize,
    /** The ride has the concentrate feed values (R47); the same for every session of a unit. */
    boosted,
    obstacles: mode.obstacles,
    flags: mode.flags,
    quitLabelKey: mode.quitLabelKey,
    quitScreen: mode.quitScreen,
    /** Stops listening to the store; call when the ride screen is left. */
    dispose: stopListening,
    /**
     * Plain data for the UI to display. The same object (and the same `aid` object) is reused on
     * every read: read it, do not keep it. `horse`, `rails` and `fallDirs` are live (not copied).
     */
    get view() {
      const target = mode.aidTarget({ approach: sim.approach, settings });
      if (target) {
        aidScratch.elementId = target.elementId;
        aidScratch.dir = target.dir;
        aidScratch.zone = sim.zoneFor(target.elementId, target.dir, sim.horse.speed);
        view.aid = aidScratch;
      } else {
        view.aid = null;
      }
      view.highlight = mode.highlight ?? null;
      view.finishMarked = Boolean(mode.finishMarked);
      view.jumping = Boolean(sim.horse.jump);
      view.approaching = sim.approach !== null;
      view.lines = mode.lines ?? null;
      view.hud = mode.hudModel ? mode.hudModel() : null;
      return view;
    },
  };
}
