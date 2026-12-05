// Stable ambience: a quiet, endless bed of single sounds (birds, straw, chewing, snorting) that a
// planner schedules at random intervals. No fixed loop, so there is no seam (rule 35). It runs on
// the effects channel, never on the music channel.

import { holdParam, tone } from './dsp.js';
import { chew, snort, straw } from './sfx.js';

export const AMBIENCE_KINDS = Object.freeze(['stable']);
// The ambience bus is at most 30 % as loud as a single care sound
export const AMBIENCE_LEVEL = 0.3;
export const AMBIENCE_FADE_IN = 0.25;
export const AMBIENCE_FADE_OUT = 0.1;
export const AMBIENCE_TICK_MS = 250;
export const AMBIENCE_LOOKAHEAD = 0.5;
export const AMBIENCE_START_DELAY = 0.3;
const FAST_FADE_OUT = 0.02;
const DISCONNECT_MS = 900;
const DISCONNECT_FAST_MS = 250;

// Gaps in seconds between two events, lowest gain of an event, voices with weights
export const STABLE_AMBIENCE = Object.freeze({
  minGap: 1.2,
  maxGap: 3.5,
  minGain: 0.6,
  voices: Object.freeze([
    Object.freeze(['bird', 4]),
    Object.freeze(['straw', 3]),
    Object.freeze(['chew', 2]),
    Object.freeze(['snort', 1]),
  ]),
});

/** The ambience plays while it is wanted, the app is visible, not paused and effects are on. */
export function shouldAmbienceRun({ kind, hidden, paused, muted }) {
  return AMBIENCE_KINDS.includes(kind) && !hidden && !paused && !muted;
}

// Weighted draw that never returns `last`
function pick(rng, last, voices) {
  const pool = voices.filter(([name]) => name !== last);
  const total = pool.reduce((sum, [, weight]) => sum + weight, 0);
  let x = rng() * total;
  for (const [name, weight] of pool) {
    x -= weight;
    if (x < 0) return name;
  }
  return pool[pool.length - 1][0];
}

/**
 * Pure planner: the events that fall into [now, now + lookahead) and the state to continue with.
 * When the planner is more than `maxLate` behind (e.g. the tab was frozen), it restarts at
 * `now + restartDelay` instead of catching up.
 * @returns {{ events: { voice: string, time: number, gain: number }[], nextTime: number, last: string | null }}
 */
export function planAmbience({
  now,
  nextTime,
  last = null,
  lookahead,
  rng,
  maxLate = 0.5,
  restartDelay = 0.3,
}) {
  const { minGap, maxGap, minGain, voices } = STABLE_AMBIENCE;
  let time = nextTime;
  let previous = last;
  if (time < now - maxLate) time = now + restartDelay;
  const events = [];
  while (time < now + lookahead) {
    previous = pick(rng, previous, voices);
    events.push({
      voice: previous,
      time: Math.max(time, now),
      gain: minGain + rng() * (1 - minGain),
    });
    time += minGap + rng() * (maxGap - minGap);
  }
  return { events, nextTime: time, last: previous };
}

// Twittering of a small bird: two to four chirps with a short glide up or down. Only used here.
export function bird(v, out, t) {
  const count = 2 + Math.floor(v.rng() * 3);
  for (let i = 0; i < count; i++) {
    const freq = 3200 + v.rng() * 1400;
    tone(v, out, t + i * 0.13 + (i ? (v.rng() - 0.5) * 0.04 : 0), {
      freq,
      freqEnd: freq * (v.rng() < 0.5 ? 0.72 : 1.3),
      glide: 0.06,
      attack: 0.006,
      decay: 0.07,
      peak: 0.25,
    });
  }
}

const VOICES = { bird, straw, chew, snort };

/** Plays one planned event through its own gain (the event's loudness) into `out`. */
export function playAmbienceEvent(v, out, event) {
  const g = v.ctx.createGain();
  g.gain.value = event.gain;
  g.connect(out);
  VOICES[event.voice](v, g, event.time);
}

/**
 * Runs the ambience on a timer: start/stop with fades, and a tick that keeps the plan ahead of
 * the audio clock. `voice` is the shared voice context (its `ctx` and `noise` are set by the
 * audio service before `start`), `rng` drives the plan.
 */
export function createAmbienceRunner({ voice, rng }) {
  let run = null; // { ctx, gain, timer, nextTime, last }

  function tick() {
    if (!run) return;
    const plan = planAmbience({
      now: run.ctx.currentTime,
      nextTime: run.nextTime,
      last: run.last,
      lookahead: AMBIENCE_LOOKAHEAD,
      rng,
    });
    for (const event of plan.events) playAmbienceEvent(voice, run.gain, event);
    run.nextTime = plan.nextTime;
    run.last = plan.last;
  }

  return {
    get playing() {
      return Boolean(run);
    },
    start(ctx, destination) {
      if (run) return;
      const now = ctx.currentTime;
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0, now);
      gain.gain.setTargetAtTime(AMBIENCE_LEVEL, now + 0.02, AMBIENCE_FADE_IN);
      gain.connect(destination);
      run = {
        ctx,
        gain,
        nextTime: now + AMBIENCE_START_DELAY,
        last: null,
        timer: setInterval(tick, AMBIENCE_TICK_MS),
      };
      tick();
    },
    stop(fast = false) {
      const old = run;
      if (!old) return;
      run = null;
      clearInterval(old.timer);
      const now = old.ctx.currentTime;
      holdParam(old.gain.gain, now);
      old.gain.gain.setTargetAtTime(0, now, fast ? FAST_FADE_OUT : AMBIENCE_FADE_OUT);
      setTimeout(
        () => {
          try {
            old.gain.disconnect();
          } catch {
            // already disconnected
          }
        },
        fast ? DISCONNECT_FAST_MS : DISCONNECT_MS,
      );
    },
    /** Clears the timer only (the audio context is being closed anyway). */
    clear() {
      if (run) clearInterval(run.timer);
      run = null;
    },
  };
}
