// Scene slots of the engine (STA-004): at most one scene holds GPU objects at a time (rule 9 of the
// stable concept). `createSceneSlot` is the flow of a switch and knows no three.js and no DOM:
// everything it needs is handed in. SCENES is the table of the scenes the engine can show.
import * as THREE from 'three';
import { createArenaScene } from './arena-scene.js';
import { collectGpuObjects, createRestoreWatchdog, releaseNow } from './resilience.js';

const SHADOW_PROGRAM_TYPES = new Set(['MeshDepthMaterial', 'MeshDistanceMaterial']);

/**
 * The slot. `build(kind)` builds a scene (may throw), `currentPreset()` gives the preset of the
 * level that applies at the moment of an activation, `compile(module)` a promise for the shaders,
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
        target = build(kind);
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
 * The small second scene that stands for the stable until STA-012 replaces its table entry: a
 * coloured background, a light, a ground and a cube with a 2 x 2 texture. Nothing is culled, so
 * geometry and texture are uploaded at every camera and have to be given back again. No random
 * numbers, no files, no texts.
 */
function createTestScene(_renderer, { release = releaseNow } = {}) {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x8fb4d8);
  scene.add(new THREE.HemisphereLight(0xffffff, 0x556655, 1.5));
  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(200, 200).rotateX(-Math.PI / 2),
    new THREE.MeshLambertMaterial({ color: 0x6b8f4e }),
  );
  const texture = new THREE.DataTexture(
    new Uint8Array([255, 255, 255, 255, 200, 80, 60, 255, 60, 80, 200, 255, 255, 255, 255, 255]),
    2,
    2,
  );
  texture.needsUpdate = true;
  const cube = new THREE.Mesh(
    new THREE.BoxGeometry(1, 1, 1),
    new THREE.MeshLambertMaterial({ map: texture }),
  );
  cube.position.set(0, 0.5, -4);
  ground.frustumCulled = false;
  cube.frustumCulled = false;
  scene.add(ground, cube);
  const gpuObjects = () => collectGpuObjects(scene);
  return {
    kind: 'stable',
    scene,
    compileRoot: scene,
    setQuality() {},
    applyQualityStage() {},
    syncAnisotropy() {},
    restoreAfterContextLoss() {},
    evictGpu() {
      for (const object of gpuObjects()) release(object);
    },
    gpuObjects,
    update() {},
    dispose() {
      for (const object of gpuObjects()) object.dispose();
    },
  };
}

/** The scenes of the engine: kind → (renderer, { quality, release }) → scene module. */
export const SCENES = Object.freeze({ arena: createArenaScene, stable: createTestScene });
