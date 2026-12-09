// Test double of the 3D engine for the stable screens in jsdom: `useScene('stable')` builds the REAL
// stable scene on a fake renderer (no WebGL), so that screens and the test page run against the real
// scene logic. The frame function the screen hands to `run` is kept; `step()` calls it like the
// render loop would (game seconds). Only what the screens read is faked.
import * as THREE from 'three';
import { createEmitter } from '../../src/shared/events.js';
import { QUALITY_PRESETS } from '../../src/adapters/view3d/quality.js';
import { STABLE_SEED, createRng } from '../../src/adapters/view3d/textures.js';
import { createStableScene } from '../../src/adapters/view3d/stable/stable-scene.js';

/** A renderer that is as large as the window of the test (the stable projects into it). */
const fakeRenderer = () => ({
  shadowMap: { enabled: true },
  capabilities: { getMaxAnisotropy: () => 8 },
  getSize: (target) => target.set(window.innerWidth, window.innerHeight),
});

/**
 * @param {{ level?: 'low'|'medium'|'high' }} [options]
 * @returns the engine double; `engine.stable` is the real stable scene once `useScene('stable')` ran
 */
export function createFakeEngine({ level = 'low' } = {}) {
  const emitter = createEmitter();
  let frameFn = null;
  let frames = 0;
  let sceneKind = 'arena';
  let stable = null;
  const calls = { useScene: [], run: [] };
  const engine = {
    level,
    contextLost: false,
    camera: new THREE.PerspectiveCamera(),
    calls,
    get scene() {
      return sceneKind === 'stable' ? stable : null;
    },
    get stable() {
      return stable;
    },
    on: (type, fn) => emitter.on(type, fn),
    takeGraphicsHint: () => false,
    // what the test page of the stable reads (STA-024): fixed values, no GPU behind them
    diagnostics: () => ({ devicePixelRatio: 1, pixelRatio: 1, antialias: false, gpuEstimateMB: 1 }),
    frameInfo: () => ({ calls: 1, triangles: 1 }),
    gpuMemory: () => ({ programs: 0, shadowPrograms: 0 }),
    sceneState: () => ({ frames, switching: false }),
    async useScene(kind) {
      calls.useScene.push(kind);
      if (kind === 'stable') {
        stable ??= createStableScene(fakeRenderer(), {
          quality: QUALITY_PRESETS[level],
          rng: createRng(STABLE_SEED),
        });
        sceneKind = 'stable';
        return stable;
      }
      sceneKind = kind;
      return { kind };
    },
    run(fn) {
      calls.run.push(fn);
      frameFn = fn;
    },
    /** Runs `count` frames of `dt` game seconds each (the render loop's job). */
    step(count = 1, dt = 1 / 60, rawDt = dt) {
      for (let i = 0; i < count; i += 1) {
        frames += 1;
        frameFn?.(dt, rawDt);
      }
    },
    /** Runs frames for `seconds` of game time in steps of at most 0.1 s. */
    stepSeconds(seconds, dt = 0.1) {
      for (let t = 0; t < seconds - 1e-9; t += dt) engine.step(1, dt);
    },
    loseContext() {
      engine.contextLost = true;
      emitter.emit('contextLost');
    },
    restoreContext() {
      engine.contextLost = false;
      emitter.emit('contextRestored');
    },
  };
  return engine;
}
