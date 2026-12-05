// The riding arena (world, horse and rider) as a scene module of the engine (see
// docs/specs/pferdestall/architecture.md, "Engine: Szenen-Slots"). The build is what engine.js did
// itself before: one world, one horse in it.
import { createWorld } from './world.js';
import { createHorse } from './horse/index.js';
import { DEFAULT_APPEARANCE } from '../../domain/horse/appearance.js';
import { releaseNow } from './resilience.js';

/**
 * `quality`: the preset of the level that applies (fitted to the budget); `release`: frees a GPU
 * object (createGpuEpoch.release). Returns the scene module, plus `world` and `horse` for the
 * ride screen and "My horse".
 */
export function createArenaScene(renderer, { quality, release = releaseNow }) {
  const world = createWorld(renderer, { quality, release });
  const horse = createHorse({
    ...DEFAULT_APPEARANCE,
    quality: quality.characterDetail,
    release,
  });
  world.scene.add(horse.object);

  return {
    kind: 'arena',
    world,
    horse,
    scene: world.scene,
    compileRoot: world.compileRoot,
    setQuality(preset, opts) {
      world.setQuality(preset, opts);
      horse.setQuality(preset.characterDetail);
    },
    applyQualityStage(id, preset) {
      if (id === 'characters') horse.setQuality(preset.characterDetail);
      else world.applyQualityStage(id, preset);
    },
    syncAnisotropy: (preset) => world.syncAnisotropy(preset),
    restoreAfterContextLoss: () => world.restoreAfterContextLoss(),
    /** Gives every GPU object of the arena back (nothing is called while the context is lost). */
    evictGpu() {
      for (const object of world.gpuObjects()) release(object);
    },
    gpuObjects: () => world.gpuObjects(),
    update: (dt, camera) => world.update(dt, camera),
    dispose() {
      horse.dispose();
      world.dispose();
    },
  };
}
