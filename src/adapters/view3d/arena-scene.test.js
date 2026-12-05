// The riding arena as a scene module (STA-004): the interface, the horse, and that giving the
// scene back leaves nothing on the (imaginary) GPU. No WebGL: tests/support/gpu-tracker.js.
import { beforeAll, describe, expect, it, vi } from 'vitest';
import * as THREE from 'three';
import { installFakeCanvas } from '../../../tests/support/fake-canvas.js';
import { createGpuTracker } from '../../../tests/support/gpu-tracker.js';
import { createArenaScene } from './arena-scene.js';
import { createGpuEpoch } from './resilience.js';
import { QUALITY_PRESETS } from './quality.js';

const renderer = { shadowMap: { enabled: false }, capabilities: { getMaxAnisotropy: () => 8 } };
// the environment map needs a real GL context (PMREM), everything else is the real preset
const testPreset = (level) => ({ ...QUALITY_PRESETS[level], envMap: false });

beforeAll(() => installFakeCanvas());

function build(level = 'low', release) {
  return createArenaScene(renderer, { quality: testPreset(level), release });
}

describe('createArenaScene', () => {
  it('fills every member of the scene module interface', () => {
    const arena = build();
    expect(arena.kind).toBe('arena');
    expect(arena.scene.isScene).toBe(true);
    expect(typeof arena.compileRoot.traverse).toBe('function');
    for (const name of [
      'setQuality',
      'applyQualityStage',
      'syncAnisotropy',
      'restoreAfterContextLoss',
      'evictGpu',
      'gpuObjects',
      'update',
      'dispose',
    ]) {
      expect(typeof arena[name], name).toBe('function');
    }
    arena.dispose();
  });

  it('exposes the world and the horse, and the horse hangs in the scene', () => {
    const arena = build();
    expect(arena.world.scene).toBe(arena.scene);
    expect(arena.horse.object.parent).toBe(arena.scene);
    arena.dispose();
  });

  it('sends the horse detail of setQuality to the horse and the rest to the world', () => {
    const arena = build('low');
    const horse = vi.spyOn(arena.horse, 'setQuality');
    const world = vi.spyOn(arena.world, 'setQuality');
    const preset = testPreset('high');
    arena.setQuality(preset, { gpu: false });
    expect(world).toHaveBeenCalledWith(preset, { gpu: false });
    expect(horse).toHaveBeenCalledWith(preset.characterDetail);
    arena.dispose();
  });

  it('sends the characters stage to the horse and every other stage to the world', () => {
    const arena = build('low');
    const horse = vi.spyOn(arena.horse, 'setQuality');
    const world = vi.spyOn(arena.world, 'applyQualityStage');
    const preset = testPreset('medium');
    arena.applyQualityStage('characters', preset);
    expect(horse).toHaveBeenCalledWith(preset.characterDetail);
    expect(world).not.toHaveBeenCalled();
    arena.applyQualityStage('density', preset);
    expect(world).toHaveBeenCalledWith('density', preset);
    arena.dispose();
  });

  it('delegates update and the anisotropy to the world', () => {
    const arena = build();
    const update = vi.spyOn(arena.world, 'update');
    const anisotropy = vi.spyOn(arena.world, 'syncAnisotropy');
    const camera = new THREE.PerspectiveCamera();
    arena.update(0.016, camera);
    expect(update).toHaveBeenCalledWith(0.016, camera);
    const preset = testPreset('low');
    arena.syncAnisotropy(preset);
    expect(anisotropy).toHaveBeenCalledWith(preset);
    arena.dispose();
  });
});

describe('giving the arena back', () => {
  /** Disposes the textures that were uploaded as well (the tracker counts only meshes). */
  function textureSpies(arena) {
    const textures = arena.gpuObjects().filter((o) => o.isTexture);
    textures.forEach((t) => vi.spyOn(t, 'dispose'));
    return textures;
  }

  it('leaves nothing on the GPU and disposes every texture, at every level', () => {
    for (const level of ['low', 'medium', 'high']) {
      const epoch = createGpuEpoch();
      const arena = build(level, epoch.release);
      const tracker = createGpuTracker({ scene: arena.scene, renderer });
      tracker.compile(arena.compileRoot);
      expect(tracker.snapshot().geometries, level).toBeGreaterThan(0);
      const textures = textureSpies(arena);
      expect(textures.length).toBeGreaterThan(0);
      arena.evictGpu();
      expect(tracker.snapshot(), level).toEqual({
        programs: 0,
        materials: 0,
        geometries: 0,
        instanced: 0,
      });
      for (const t of textures) expect(t.dispose, level).toHaveBeenCalled();
      arena.dispose();
    }
  }, 30_000);

  it('also frees what a downgrade from high to low detached from the scene', () => {
    const epoch = createGpuEpoch();
    const arena = build('high', epoch.release);
    arena.setQuality(testPreset('low'));
    const tracker = createGpuTracker({ scene: arena.scene, renderer });
    tracker.compile(arena.compileRoot);
    const textures = textureSpies(arena);
    arena.evictGpu();
    expect(tracker.snapshot().geometries).toBe(0);
    for (const t of textures) expect(t.dispose).toHaveBeenCalled();
    arena.dispose();
  }, 30_000);

  it('looks the same after the next compile as before it was given back', () => {
    const epoch = createGpuEpoch();
    const arena = build('medium', epoch.release);
    const before = createGpuTracker({ scene: arena.scene, renderer });
    before.compile(arena.compileRoot);
    const reference = before.snapshot();
    arena.evictGpu();
    arena.setQuality(testPreset('medium'));
    arena.restoreAfterContextLoss();
    const after = createGpuTracker({ scene: arena.scene, renderer });
    after.compile(arena.compileRoot);
    expect(after.snapshot()).toEqual(reference);
    arena.dispose();
  }, 30_000);

  it('calls no dispose while the context is lost', () => {
    const epoch = createGpuEpoch();
    const arena = build('low', epoch.release);
    const objects = arena.gpuObjects();
    const spies = objects.map((o) => vi.spyOn(o, 'dispose'));
    epoch.contextLost();
    arena.evictGpu();
    for (const spy of spies) expect(spy).not.toHaveBeenCalled();
    arena.dispose();
  }, 30_000);
});
