// Audio module: pure WebAudio synthesis, no audio files. See createAudio below.

import { AMBIENCE_KINDS, createAmbienceRunner, shouldAmbienceRun } from './ambience.js';
import { createImpulseBuffer, createNoiseBuffer, holdParam } from './dsp.js';
import { channelGain, mulberry32, normalizeSettings, planSteps, shouldMusicRun } from './logic.js';
import { LOOP_STEPS, STEP_SECONDS, buildLoop } from './melody.js';
import { playMusicEvent } from './music.js';
import * as sfxVoices from './sfx.js';

const MASTER_LEVEL = 2;
const LOOKAHEAD = 0.15;
const TICK_MS = 30;
const SMOOTH = 0.02; // Time constant for volume changes (no clicks)
const MUSIC_LEVEL = 0.8; // Mix the music slightly quieter than the effects
const MUSIC_FADE_IN = 0.25;
const MUSIC_FADE_OUT = 0.1;
const REVERB_SEND = 0.3;
const SUSPEND_DELAY_MS = 120;
// Events that count as a user gesture for the browser (touch pointerdown and Escape do not; the
// pointer events of a pen only count on pointerup/click).
const UNLOCK_EVENTS = ['pointerdown', 'pointerup', 'click', 'keydown', 'touchend'];
export const SFX_NAMES = Object.freeze([
  'hoof',
  'takeoff',
  'landing',
  'railDown',
  'startSignal',
  'finishSignal',
  'chew',
  'brush',
  'dirtFall',
  'water',
  'snort',
  'whinny',
  'straw',
]);
export const WATER_REPEAT_S = sfxVoices.WATER_REPEAT_S;

const noop = () => {};

/**
 * @param {{
 *   musicVolume?: number,
 *   musicMuted?: boolean,
 *   sfxVolume?: number,
 *   sfxMuted?: boolean,
 * }} settings
 * @param {{ AudioContext?: Function }} [deps] tests only: custom AudioContext constructor
 */
export function createAudio(settings = {}, deps = {}) {
  let s = normalizeSettings(settings);
  let ctx = null;
  let failed = false;
  let disposed = false;
  let wanted = false;
  let ambienceKind = null; // wanted ambience: 'stable' or null
  let hidden = false;
  let paused = false;
  let resumePromise = null;
  let suspendTimer = null;
  let graph = null; // { master, musicGain, sfxGain, reverbIn, noise }
  let run = null; // running melody: { gain, timer, nextTime, step }
  let sfxSession = null; // Gain through which all effects run; pause/background cuts it
  let unlockTarget = null; // where the gesture listeners live (installUnlock)
  let armed = false; // gesture listeners installed right now
  const sfxCounts = Object.fromEntries(SFX_NAMES.map((name) => [name, 0]));
  const voice = { ctx: null, noise: null, rng: mulberry32(2024), state: {} };
  const loop = buildLoop();
  const ambience = createAmbienceRunner({ voice, rng: mulberry32(4711) });

  const guard = (fn) => {
    try {
      return fn();
    } catch {
      return undefined;
    }
  };

  function build() {
    const Ctor = deps.AudioContext ?? globalThis.AudioContext ?? globalThis.webkitAudioContext;
    if (typeof Ctor !== 'function') {
      failed = true;
      return;
    }
    try {
      ctx = new Ctor({ latencyHint: 'interactive' });
      ctx.onstatechange = onStateChange;
      const master = ctx.createGain();
      master.gain.value = hidden ? 0 : MASTER_LEVEL;
      const comp = ctx.createDynamicsCompressor();
      comp.threshold.value = -10;
      comp.knee.value = 8;
      comp.ratio.value = 10;
      comp.attack.value = 0.003;
      comp.release.value = 0.25;
      master.connect(comp);
      comp.connect(ctx.destination);

      const musicGain = ctx.createGain();
      musicGain.gain.value = channelGain(s.musicVolume, s.musicMuted);
      musicGain.connect(master);
      const sfxGain = ctx.createGain();
      sfxGain.gain.value = channelGain(s.sfxVolume, s.sfxMuted);
      sfxGain.connect(master);

      // Reverb for the music: send path without bass into a convolution reverb
      const reverbIn = ctx.createBiquadFilter();
      reverbIn.type = 'highpass';
      reverbIn.frequency.value = 250;
      const send = ctx.createGain();
      send.gain.value = REVERB_SEND;
      const convolver = ctx.createConvolver();
      convolver.buffer = createImpulseBuffer(ctx, { seconds: 1.8, decay: 3 });
      reverbIn.connect(send);
      send.connect(convolver);
      convolver.connect(musicGain);

      const noise = createNoiseBuffer(ctx);
      graph = { master, musicGain, sfxGain, reverbIn, noise };
      voice.ctx = ctx;
      voice.noise = noise;
    } catch {
      teardown();
      failed = true;
    }
  }

  function teardown() {
    clearTimeout(suspendTimer);
    ambience.clear();
    if (run) {
      clearInterval(run.timer);
      run = null;
    }
    sfxSession = null;
    graph = null;
    voice.ctx = null;
    voice.noise = null;
    const old = ctx;
    ctx = null;
    if (old) old.onstatechange = null;
    if (old && typeof old.close === 'function') {
      try {
        const p = old.close();
        if (p && typeof p.catch === 'function') p.catch(noop);
      } catch {
        // already closed
      }
    }
  }

  function resumeContext() {
    if (!ctx || ctx.state === 'running') return;
    const p = ctx.resume();
    resumePromise = p && typeof p.then === 'function' ? p.catch(noop) : null;
  }

  function setChannelGains() {
    if (!ctx || !graph) return;
    const now = ctx.currentTime;
    graph.musicGain.gain.setTargetAtTime(channelGain(s.musicVolume, s.musicMuted), now, SMOOTH);
    graph.sfxGain.gain.setTargetAtTime(channelGain(s.sfxVolume, s.sfxMuted), now, SMOOTH);
  }

  // ---- Music ----

  function tick() {
    if (!run || !ctx) return;
    const plan = planSteps({
      now: ctx.currentTime,
      nextTime: run.nextTime,
      step: run.step,
      lookahead: LOOKAHEAD,
      stepDuration: STEP_SECONDS,
      loopSteps: LOOP_STEPS,
    });
    for (const e of plan.events) {
      for (const ev of loop[e.step]) playMusicEvent(voice, run.gain, ev, e.time);
    }
    run.nextTime = plan.nextTime;
    run.step = plan.step;
  }

  function startRun() {
    const now = ctx.currentTime;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0, now);
    gain.gain.setTargetAtTime(MUSIC_LEVEL, now + 0.02, MUSIC_FADE_IN);
    gain.connect(graph.musicGain);
    gain.connect(graph.reverbIn);
    run = { gain, nextTime: now + 0.08, step: 0, timer: setInterval(tick, TICK_MS) };
    tick();
  }

  function stopRun(fast) {
    const old = run;
    run = null;
    clearInterval(old.timer);
    const now = ctx.currentTime;
    holdParam(old.gain.gain, now);
    old.gain.gain.setTargetAtTime(0, now, fast ? 0.02 : MUSIC_FADE_OUT);
    setTimeout(() => guard(() => old.gain.disconnect()), fast ? 250 : 900);
  }

  function syncMusic() {
    if (!ctx || !graph || disposed) return;
    const want = shouldMusicRun({ wanted, hidden, muted: s.musicMuted });
    if (want && !run) startRun();
    else if (!want && run) stopRun(hidden);
  }

  // ---- Ambience ----
  // Runs on the effects channel through its own gain. At effects volume 0 it keeps running
  // silently (like the melody), muted effects, pause and background stop it.

  function syncAmbience() {
    if (!ctx || !graph || disposed) return;
    const want = shouldAmbienceRun({ kind: ambienceKind, hidden, paused, muted: s.sfxMuted });
    if (want && !ambience.playing) ambience.start(ctx, graph.sfxGain);
    else if (!want && ambience.playing) ambience.stop(hidden || paused);
  }

  // ---- Effects ----

  function dropSfxSession() {
    const old = sfxSession;
    sfxSession = null;
    if (!old || !ctx) return;
    old.gain.setTargetAtTime(0, ctx.currentTime, 0.008);
    setTimeout(() => guard(() => old.disconnect()), 150);
  }

  function canPlaySfx() {
    return (
      Boolean(ctx && graph) &&
      !disposed &&
      !paused &&
      !hidden &&
      ctx.state === 'running' &&
      !s.sfxMuted &&
      s.sfxVolume > 0
    );
  }

  function playSfx(name, fn, ...args) {
    if (!canPlaySfx()) return;
    sfxCounts[name]++;
    guard(() => {
      if (!sfxSession) {
        sfxSession = ctx.createGain();
        sfxSession.connect(graph.sfxGain);
      }
      fn(voice, sfxSession, ctx.currentTime + 0.004, ...args);
    });
  }

  // ---- Public API ----

  function unlock() {
    if (disposed) return;
    guard(() => {
      if (!ctx && !failed) build();
      if (!ctx) return;
      if (hidden) applyHidden();
      else resumeContext();
      syncMusic();
      syncAmbience();
    });
  }

  // ---- Gesture unlock (re-armed whenever the browser stops the context again) ----

  function onGesture(e) {
    if (e.type === 'pointerdown' && e.pointerType && e.pointerType !== 'mouse') return;
    if (e.type === 'pointerup' && (!e.pointerType || e.pointerType === 'mouse')) return;
    if (e.type === 'keydown' && e.key === 'Escape') return;
    unlock();
    // Stay armed until the context really runs (resume can be refused or stay pending)
    Promise.resolve(resumePromise).then(() => {
      if (disposed || failed || hidden || (ctx && ctx.state === 'running')) disarm();
    });
  }

  function arm() {
    if (armed || !unlockTarget || disposed || failed) return;
    armed = true;
    for (const type of UNLOCK_EVENTS) {
      unlockTarget.addEventListener(type, onGesture, { capture: true, passive: true });
    }
  }

  function disarm() {
    if (!armed || !unlockTarget) return;
    armed = false;
    for (const type of UNLOCK_EVENTS) unlockTarget.removeEventListener(type, onGesture, true);
  }

  // iOS interrupts the context (phone call, lock screen, other app) and a resume without gesture
  // can be refused: while the page is visible and the context is not running, wait for a gesture.
  function onStateChange() {
    if (!ctx || disposed) return;
    if (ctx.state === 'running') disarm();
    else if (!hidden) arm();
  }

  function installUnlock(target = globalThis) {
    if (!target || typeof target.addEventListener !== 'function') return noop;
    disarm();
    unlockTarget = target;
    arm();
    return () => {
      disarm();
      unlockTarget = null;
    };
  }

  function setVolumes(next = {}) {
    if (disposed) return;
    s = normalizeSettings({ ...s, ...next });
    guard(() => {
      setChannelGains();
      syncMusic();
      syncAmbience();
    });
  }

  function setAmbience(kind) {
    if (disposed) return;
    const next = AMBIENCE_KINDS.includes(kind) ? kind : null;
    if (next === ambienceKind) return;
    ambienceKind = next;
    guard(syncAmbience);
  }

  function setMusicWanted(value) {
    wanted = Boolean(value);
    guard(syncMusic);
  }

  function applyHidden() {
    if (!ctx || !graph) return;
    clearTimeout(suspendTimer);
    graph.master.gain.setTargetAtTime(hidden ? 0 : MASTER_LEVEL, ctx.currentTime, 0.015);
    if (hidden) {
      suspendTimer = setTimeout(() => {
        if (hidden && ctx && ctx.state === 'running') {
          guard(() => ctx.suspend()?.catch?.(noop));
        }
      }, SUSPEND_DELAY_MS);
    } else {
      resumeContext();
      if (ctx.state !== 'running') arm();
    }
  }

  function setHidden(value) {
    if (disposed) return;
    const next = Boolean(value);
    if (next === hidden) return;
    hidden = next;
    guard(() => {
      if (hidden) dropSfxSession();
      applyHidden();
      syncMusic();
      syncAmbience();
    });
  }

  function setPaused(value) {
    if (disposed) return;
    paused = Boolean(value);
    guard(() => {
      if (paused) dropSfxSession();
      syncAmbience();
    });
  }

  function dispose() {
    if (disposed) return;
    disarm();
    guard(() => {
      if (run) stopRun(true);
      ambience.stop(true);
    });
    disposed = true;
    guard(teardown);
  }

  function getState() {
    return {
      unlocked: Boolean(ctx),
      running: Boolean(ctx && ctx.state === 'running'),
      failed,
      hidden,
      paused,
      musicWanted: wanted,
      musicPlaying: Boolean(run),
      ambience: ambienceKind,
      ambiencePlaying: ambience.playing,
      sfxCounts: { ...sfxCounts },
    };
  }

  return {
    unlock,
    installUnlock,
    setVolumes,
    setMusicWanted,
    setAmbience,
    setHidden,
    setPaused,
    dispose,
    getState,
    sfx: {
      hoof: (gait) => playSfx('hoof', sfxVoices.hoof, gait),
      takeoff: () => playSfx('takeoff', sfxVoices.takeoff),
      landing: () => playSfx('landing', sfxVoices.landing),
      railDown: () => playSfx('railDown', sfxVoices.railDown),
      startSignal: () => playSfx('startSignal', sfxVoices.startSignal),
      finishSignal: () => playSfx('finishSignal', sfxVoices.finishSignal),
      chew: () => playSfx('chew', sfxVoices.chew),
      brush: () => playSfx('brush', sfxVoices.brush),
      dirtFall: () => playSfx('dirtFall', sfxVoices.dirtFall),
      water: () => playSfx('water', sfxVoices.water),
      snort: () => playSfx('snort', sfxVoices.snort),
      whinny: () => playSfx('whinny', sfxVoices.whinny),
      straw: () => playSfx('straw', sfxVoices.straw),
    },
  };
}
