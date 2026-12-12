// The one way for every care action (STA-016a: petting; STA-016b: the satisfied reaction, the
// deferral during a run, the registry for new horses, dust and water on/off): call the care rule
// exactly once, bring the scene and the display up to date from the save game, tell the registry
// about new horses, then show the reaction (movement, sound, effect, short text).
//
// No DOM and no timer: time only passes through `update(dt)`. While a movement of a reaction
// lasts (the duration is what `emote` returns) or a satisfied reaction waits for it, `busy` is true
// (the test hook then says "not settled").
//
// The satisfied reaction (`content`, R17) follows a care action that cared for the last open need:
// first the reaction of the action, then `content`; at most one waits, a new tap plays its reaction
// at once. During "dry walk" and "wash" it waits for `runEnded()`. `content(box, { done })` shows
// the same reaction on its own (after a move-in); `done` is called exactly once (end of the
// movement, replaced by another reaction, or `cancel`), never inside the call of `content`.
import { WATER_REPEAT_S } from '../../../audio/index.js';
import { reactionView } from './reactions.js';

const RUN_ACTIONS = ['dryWalk', 'wash'];
const RUN_REACTIONS = ['walkStart', 'washStart'];
const EPSILON = 1e-9;

/**
 * @param {{
 *   careFor: (box: number, action: object) => { reaction: string|null, cared?: boolean,
 *     newHorses?: number[] },
 *   reconcile: () => void,
 *   horse: (box: number) => { emote: (kind: string) => number }|null,
 *   playSfx: (name: string) => void,
 *   showBubble: (bubble: { key: string, box: number, point: object|null }) => void,
 *   burst?: (kind: 'dust'|'straw', point: object) => void,
 * }} deps
 */
export function createCareRunner({ careFor, reconcile, horse, playSfx, showBubble, burst }) {
  let now = 0; // seconds since the start (only moves in `update`)
  let motion = 0; // seconds the movement of the shown reaction still lasts
  let sounds = []; // { due, name } sounds that start later
  let pending = null; // { box, point, done, waitsForRun } the satisfied reaction that waits
  let playing = null; // { done } the satisfied reaction whose movement runs
  let waterAt = null; // time of the next water sound while the jet runs
  const listeners = new Set();

  const callDone = (done) => done?.();

  function finishPlaying() {
    const current = playing;
    playing = null;
    if (current) callDone(current.done);
  }

  function schedule(name, atS = 0) {
    if (atS > 0) sounds.push({ due: now + atS, name });
    else playSfx(name);
  }

  /** Shows a reaction view: movement, sounds, effect, text. */
  function show(view, box, point) {
    finishPlaying();
    if (view.emote) {
      const seconds = horse(box)?.emote(view.emote) ?? 0;
      motion = Number.isFinite(seconds) && seconds > 0 ? seconds : 0;
    }
    view.sfx.forEach((name, i) => schedule(name, view.sfxAtS?.[i] ?? 0));
    if (view.burst && point && burst) burst(view.burst, point);
    showBubble({ key: view.bubbleKey, box, point: point ?? null });
  }

  function startContent({ box, point, done }) {
    show(reactionView('content'), box, point);
    playing = { done };
  }

  /** Starts the waiting satisfied reaction once nothing moves and no run is awaited. */
  function startPending() {
    if (!pending || pending.waitsForRun || motion > 0) return;
    const next = pending;
    pending = null;
    startContent(next);
  }

  function setPending(next) {
    const old = pending;
    pending = next;
    if (old) callDone(old.done);
  }

  const isRun = (action, outcome) =>
    RUN_ACTIONS.includes(action?.type) || RUN_REACTIONS.includes(outcome?.reaction);

  return {
    get busy() {
      return motion > 0 || pending !== null;
    },
    /** Tells `fn(boxes)` which boxes got a new horse by a care action; returns the off function. */
    onNewHorses(fn) {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },
    /**
     * One care action on the horse of `box`; `point` is where it happens (a point of the world, or
     * null). `options.outcome` replaces the call of the care rule: a reaction only, nothing is written
     * (the friendly reaction at the feeding place, and test content).
     * @returns the outcome of the care
     */
    run(action, box, point, { outcome: given } = {}) {
      const outcome = given ?? careFor(box, action);
      reconcile();
      const fresh = outcome?.newHorses;
      if (Array.isArray(fresh) && fresh.length > 0) {
        for (const fn of [...listeners]) fn([...fresh]);
      }
      const view = reactionView(outcome?.reaction);
      if (view) show(view, box, point);
      if (outcome?.cared) {
        setPending({ box, point, done: undefined, waitsForRun: isRun(action, outcome) });
      }
      startPending();
      return outcome;
    },
    /** The satisfied reaction on its own; `done` is called once, later (see the header). */
    content(box, { done } = {}) {
      finishPlaying();
      setPending({ box, point: null, done, waitsForRun: false });
      startPending();
    },
    /** The run (dry walk, wash) ended or was cancelled: a waiting satisfied reaction may start. */
    runEnded() {
      if (!pending?.waitsForRun) return;
      pending.waitsForRun = false;
      startPending();
    },
    /** The water jet runs: the sound plays at once and again every `WATER_REPEAT_S`. */
    waterOn() {
      if (waterAt !== null) return;
      playSfx('water');
      waterAt = now + WATER_REPEAT_S;
    },
    waterOff() {
      waterAt = null;
    },
    /** Moves on by `dt` seconds (once per frame). */
    update(dt) {
      now += dt;
      if (motion > 0) {
        motion -= dt;
        if (motion < EPSILON) motion = 0;
      }
      if (waterAt !== null && waterAt - now < EPSILON) {
        playSfx('water');
        waterAt += WATER_REPEAT_S;
        if (waterAt < now) waterAt = now + WATER_REPEAT_S;
      }
      startPending();
      if (sounds.length > 0) {
        const due = sounds.filter((sound) => sound.due - now < EPSILON);
        sounds = sounds.filter((sound) => sound.due - now >= EPSILON);
        for (const sound of due) playSfx(sound.name);
      }
      if (playing && motion === 0) finishPlaying();
    },
    /** Drops everything that runs or waits; each `done` still waiting is called once. */
    cancel() {
      motion = 0;
      sounds = [];
      waterAt = null;
      const waiting = pending;
      pending = null;
      finishPlaying();
      if (waiting) callDone(waiting.done);
    },
  };
}
