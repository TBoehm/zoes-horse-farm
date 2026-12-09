// Scene slots of the engine (STA-004): at most one scene holds GPU objects at a time (rule 9 of the
// stable concept). `createSceneSlot` is the flow of a switch and knows no three.js and no DOM:
// everything it needs is handed in. SCENES is the table of the scenes the engine can show: the
// arena and, since STA-012, the stable (stable/stable-scene.js).
import { loadStableTier } from './assets/asset-loader.js';
import { createArenaScene } from './arena-scene.js';
import { createRestoreWatchdog } from './resilience.js';
import { createStableScene } from './stable/stable-scene.js';
import { STABLE_SEED, createRng } from './textures.js';

const SHADOW_PROGRAM_TYPES = new Set(['MeshDepthMaterial', 'MeshDistanceMaterial']);

/**
 * The slot. `prepare(kind)` is awaited once per scene that was never built, before the old scene is
 * freed (the free assets of the stable are loaded then; a failure gives `null`), and its result is
 * the second argument of `build(kind, prepared)`, which builds a scene (may throw; the textures of
 * `prepared` are then released here). `currentPreset()` gives the preset of the level that applies
 * at the moment of an activation, `compile(module)` a promise for the shaders,
 * `isLost()` tells whether the 3D context is lost, `emit(type, { from, to })` announces
 * 'sceneEvicted' and 'sceneChanged'. The scene `initial` is built at once and active without an
 * activation. `createWatchdog` limits the wait for a lost context (the one of resilience.js).
 *
 * `use(kind)` returns a promise for the scene module. Requests run strictly one after the other.
 * `live` is the scene that can hold GPU objects: the active one, otherwise the target from its
 * build until it is active or has failed. The engine tells the slot about the loss and the restore
 * of the context (`contextLost`, `contextRestored`).
 */
export function createSceneSlot({
  kinds,
  build,
  prepare = async () => null,
  currentPreset,
  compile,
  isLost,
  emit,
  initial = 'arena',
  createWatchdog = createRestoreWatchdog,
}) {
  const builtScenes = new Map();
  let active = null;
  let live = null;
  let pending = 0;
  let chain = Promise.resolve();
  let lostSinceStart = false; // a loss was reported since the current activation began
  let waiters = [];

  const first = build(initial);
  builtScenes.set(initial, first);
  active = first;
  live = first;

  /** Waits until the context is back; rejects when it takes longer than the watchdog allows. */
  function waitForRestore() {
    return new Promise((resolve, reject) => {
      const watchdog = createWatchdog({
        onTimeout() {
          waiters = waiters.filter((waiter) => waiter !== done);
          reject(new Error('The 3D context was not restored in time'));
        },
      });
      const done = () => {
        watchdog.cancel();
        resolve();
      };
      waiters.push(done);
      watchdog.start();
    });
  }

  /** Brings the target up, again and again until an activation ran without a loss. */
  async function activate(target) {
    for (;;) {
      if (isLost()) await waitForRestore();
      lostSinceStart = false;
      let failure = null;
      try {
        const preset = currentPreset();
        target.setQuality(preset, { gpu: true });
        target.restoreAfterContextLoss();
        target.syncAnisotropy(preset);
        await compile(target);
      } catch (err) {
        failure = err;
      }
      // a loss during the activation (also one that is over by now) makes it worthless; a failure
      // that came with a loss is no failure of the scene
      if (lostSinceStart || isLost()) continue;
      if (failure) throw failure;
      return;
    }
  }

  async function perform(kind) {
    if (active && active.kind === kind) return active;
    const from = active?.kind ?? null;
    let target = null;
    let prepared = null;
    if (!builtScenes.has(kind)) {
      try {
        prepared = (await prepare(kind)) ?? null;
      } catch {
        prepared = null; // the scene is built without its extra files
      }
    }
    try {
      if (active) {
        const leaving = active;
        active = null;
        live = null;
        leaving.evictGpu();
      }
      emit('sceneEvicted', { from, to: kind });
      target = builtScenes.get(kind) ?? null;
      if (!target) {
        try {
          target = build(kind, prepared);
        } catch (err) {
          // the prepared textures were never handed over to a scene: nobody else frees them
          for (const texture of Object.values(prepared?.textures ?? {})) texture.dispose?.();
          throw err;
        }
        builtScenes.set(kind, target);
      }
      live = target;
      await activate(target);
    } catch (err) {
      live = null;
      active = null;
      if (target) {
        try {
          target.evictGpu();
        } catch {
          // the original failure is the one to report
        }
      }
      throw err;
    }
    active = target;
    emit('sceneChanged', { from, to: kind });
    return target;
  }

  return {
    use(kind) {
      if (!kinds.includes(kind)) return Promise.reject(new Error(`Unknown scene "${kind}"`));
      pending += 1;
      const result = chain.then(() => perform(kind));
      const settled = () => {
        pending -= 1;
      };
      chain = result.then(settled, settled);
      return result;
    },
    get active() {
      return active;
    },
    get live() {
      return live;
    },
    /** true while an accepted request is open. */
    get switching() {
      return pending > 0;
    },
    /** The scene that was built for `kind`, or null. */
    built(kind) {
      return builtScenes.get(kind) ?? null;
    },
    contextLost() {
      lostSinceStart = true;
    },
    contextRestored() {
      const open = waiters;
      waiters = [];
      for (const done of open) done();
    },
  };
}

/** Does the graphics automatic measure this frame? Only while riding in the arena, no switch. */
export function measuresRiding({ measuring, kind, switching }) {
  return Boolean(measuring) && kind === 'arena' && !switching;
}

/**
 * What three.js holds on the GPU, from `renderer.info`. `shadowPrograms`: the depth programs of the
 * shadow pass, which belong to no scene and stay until the next context loss.
 */
export function gpuMemoryOf(info) {
  const programs = Array.isArray(info?.programs) ? info.programs : [];
  return {
    geometries: info?.memory?.geometries ?? 0,
    textures: info?.memory?.textures ?? 0,
    programs: programs.length,
    shadowPrograms: programs.filter((p) => SHADOW_PROGRAM_TYPES.has(p?.type)).length,
  };
}

/**
 * Draw calls and triangles of the frame that was drawn last, from `renderer.info.render` (three.js
 * resets them per `render()` call, `autoReset`). Only reads; fills `out` when given, so the test
 * page can ask every frame without allocating (STA-024).
 */
export function frameInfoOf(info, out = { calls: 0, triangles: 0 }) {
  out.calls = info?.render?.calls ?? 0;
  out.triangles = info?.render?.triangles ?? 0;
  return out;
}

/** The scenes of the engine: kind → (renderer, { quality, release }, prepared) → scene module. */
export const SCENES = Object.freeze({
  arena: createArenaScene,
  // the stable draws its own seeded random numbers (straw, manure): the same build looks the same
  stable: (renderer, options, prepared = null) =>
    createStableScene(renderer, {
      ...options,
      rng: createRng(STABLE_SEED),
      assets: prepared,
      loadTier: loadStableTier,
    }),
});

/** What a scene needs loaded before it is built: kind → (level) → promise for `prepared`. */
export const PREPARE = Object.freeze({
  stable: (level) => loadStableTier(level),
});
