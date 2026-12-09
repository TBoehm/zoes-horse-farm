import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import * as THREE from 'three';
import { createGpuTracker } from '../../../tests/support/gpu-tracker.js';
import { installFakeCanvas } from '../../../tests/support/fake-canvas.js';
import { QUALITY_PRESETS } from './quality.js';
import { createGpuEpoch } from './resilience.js';
import { loadStableTier } from './assets/asset-loader.js';
import {
  createSceneSlot,
  frameInfoOf,
  gpuMemoryOf,
  measuresRiding,
  PREPARE,
  SCENES,
} from './scene-slot.js';

vi.mock('./assets/asset-loader.js', () => ({
  loadStableTier: vi.fn(async (level) => ({ level, textures: {}, failed: [] })),
}));

const flush = () => vi.advanceTimersByTimeAsync(0);

/**
 * A slot with recording fake scenes. `gpu` is the set of scenes that hold GPU objects (a scene
 * gets them with its activation and loses them with evictGpu); `maxOnGpu` is the most it ever held.
 */
function setup({ kinds = ['arena', 'stable'], initial = 'arena', prepare } = {}) {
  const log = [];
  const gpu = new Set();
  const state = { lost: false, maxOnGpu: 0, preset: { id: 1 } };
  const builds = [];
  const buildArgs = [];
  const modules = {};
  const events = [];
  const failing = { build: new Set(), activate: new Set() };
  const mark = (kind) => {
    gpu.add(kind);
    state.maxOnGpu = Math.max(state.maxOnGpu, gpu.size);
  };
  let compileImpl = (module) => {
    mark(module.kind);
    return Promise.resolve();
  };

  const make = (kind) => ({
    kind,
    setQuality: vi.fn((preset) => {
      log.push(`${kind}.setQuality`);
      if (failing.activate.has(kind)) {
        failing.activate.delete(kind);
        state.onActivateFail?.();
        throw new Error('activation failed');
      }
      mark(kind);
      return preset;
    }),
    restoreAfterContextLoss: vi.fn(() => log.push(`${kind}.restore`)),
    syncAnisotropy: vi.fn(() => log.push(`${kind}.anisotropy`)),
    evictGpu: vi.fn(() => {
      log.push(`${kind}.evict`);
      gpu.delete(kind);
    }),
  });

  const build = vi.fn((kind, prepared) => {
    log.push(`build ${kind}`);
    buildArgs.push([kind, prepared]);
    if (failing.build.has(kind)) {
      failing.build.delete(kind);
      throw new Error('build failed');
    }
    builds.push(kind);
    modules[kind] = make(kind);
    return modules[kind];
  });
  const compile = vi.fn((module) => {
    log.push(`${module.kind}.compile`);
    return compileImpl(module);
  });
  const emit = vi.fn((type, payload) => {
    log.push(`${type} ${payload.from}>${payload.to}`);
    events.push({
      type,
      payload,
      active: slot.active?.kind ?? null,
      live: slot.live?.kind ?? null,
    });
  });
  const slot = createSceneSlot({
    kinds,
    build,
    currentPreset: () => state.preset,
    compile,
    isLost: () => state.lost,
    emit,
    initial,
    ...(prepare ? { prepare: (kind) => (log.push(`prepare ${kind}`), prepare(kind)) } : {}),
  });
  return {
    slot,
    buildArgs,
    log,
    gpu,
    state,
    builds,
    modules,
    events,
    failing,
    build,
    compile,
    emit,
    setCompile: (fn) => {
      compileImpl = fn;
    },
    mark,
    /** The browser loses the context: flag it for the slot, as the engine's handler does. */
    lose() {
      state.lost = true;
      slot.contextLost();
    },
    restore() {
      state.lost = false;
      slot.contextRestored();
    },
  };
}

/** Promise state without awaiting it. */
function track(promise) {
  const result = { state: 'pending', value: null, error: null };
  promise.then(
    (value) => Object.assign(result, { state: 'done', value }),
    (error) => Object.assign(result, { state: 'failed', error }),
  );
  return result;
}

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

describe('createSceneSlot start', () => {
  it('builds the initial scene at once and makes it active without an activation', () => {
    const t = setup();
    expect(t.builds).toEqual(['arena']);
    expect(t.slot.active).toBe(t.modules.arena);
    expect(t.slot.live).toBe(t.modules.arena);
    expect(t.slot.switching).toBe(false);
    expect(t.slot.built('arena')).toBe(t.modules.arena);
    expect(t.slot.built('stable')).toBeNull();
    expect(t.modules.arena.setQuality).not.toHaveBeenCalled();
    expect(t.compile).not.toHaveBeenCalled();
    expect(t.emit).not.toHaveBeenCalled();
  });
});

describe('createSceneSlot switching', () => {
  it('frees, announces, builds, activates and announces in this order', async () => {
    const t = setup();
    t.log.length = 0;
    const result = track(t.slot.use('stable'));
    expect(t.slot.switching).toBe(true);
    await flush();
    expect(result.state).toBe('done');
    expect(result.value).toBe(t.modules.stable);
    expect(t.log).toEqual([
      'arena.evict',
      'sceneEvicted arena>stable',
      'build stable',
      'stable.setQuality',
      'stable.restore',
      'stable.anisotropy',
      'stable.compile',
      'sceneChanged arena>stable',
    ]);
    expect(t.slot.active).toBe(t.modules.stable);
    expect(t.slot.switching).toBe(false);
  });

  it('has no active scene while it is announced as evicted', async () => {
    const t = setup();
    await t.slot.use('stable');
    const [evicted, changed] = t.events;
    expect(evicted).toMatchObject({ type: 'sceneEvicted', active: null, live: null });
    expect(changed).toMatchObject({ type: 'sceneChanged', active: 'stable', live: 'stable' });
    expect(evicted.payload).toEqual({ from: 'arena', to: 'stable' });
    expect(changed.payload).toEqual({ from: 'arena', to: 'stable' });
  });

  it('activates with setQuality(preset, { gpu: true }) and the preset it is given then', async () => {
    const t = setup();
    t.state.preset = { id: 'low' };
    await t.slot.use('stable');
    expect(t.modules.stable.setQuality).toHaveBeenCalledWith({ id: 'low' }, { gpu: true });
    expect(t.modules.stable.syncAnisotropy).toHaveBeenCalledWith({ id: 'low' });
    expect(t.compile).toHaveBeenCalledWith(t.modules.stable);
  });

  it('goes back without building the scene a second time', async () => {
    const t = setup();
    await t.slot.use('stable');
    t.log.length = 0;
    t.events.length = 0;
    const arena = t.modules.arena;
    await t.slot.use('arena');
    expect(t.builds).toEqual(['arena', 'stable']);
    expect(t.slot.active).toBe(arena);
    expect(t.log).toEqual([
      'stable.evict',
      'sceneEvicted stable>arena',
      'arena.setQuality',
      'arena.restore',
      'arena.anisotropy',
      'arena.compile',
      'sceneChanged stable>arena',
    ]);
    expect(t.events[0].active).toBeNull();
    expect(t.slot.built('stable')).toBe(t.modules.stable);
  });

  it('never lets two scenes hold GPU objects', async () => {
    const t = setup();
    await t.slot.use('stable');
    await t.slot.use('arena');
    await t.slot.use('stable');
    expect(t.state.maxOnGpu).toBe(1);
  });

  it('resolves a request for the active scene without freeing or announcing anything', async () => {
    const t = setup();
    t.log.length = 0;
    await expect(t.slot.use('arena')).resolves.toBe(t.modules.arena);
    expect(t.log).toEqual([]);
    expect(t.emit).not.toHaveBeenCalled();
  });

  it('rejects an unknown scene at once and frees nothing', async () => {
    const t = setup();
    await expect(t.slot.use('barn')).rejects.toThrow('Unknown scene "barn"');
    expect(t.modules.arena.evictGpu).not.toHaveBeenCalled();
    expect(t.slot.active).toBe(t.modules.arena);
    expect(t.slot.switching).toBe(false);
  });

  it('runs four requests made without waiting in order, one scene on the GPU at a time', async () => {
    const t = setup();
    const results = ['stable', 'arena', 'stable', 'arena'].map((kind) => track(t.slot.use(kind)));
    await flush();
    expect(results.map((r) => r.state)).toEqual(['done', 'done', 'done', 'done']);
    expect(t.events.filter((e) => e.type === 'sceneChanged').map((e) => e.payload.to)).toEqual([
      'stable',
      'arena',
      'stable',
      'arena',
    ]);
    expect(t.state.maxOnGpu).toBe(1);
    expect(t.slot.active.kind).toBe('arena');
    expect(t.slot.switching).toBe(false);
  });

  it('keeps live on the scene that can hold GPU objects in every phase', async () => {
    const t = setup();
    const phases = [];
    t.setCompile(async (module) => {
      phases.push(['compile', t.slot.active?.kind ?? null, t.slot.live?.kind ?? null]);
      t.mark(module.kind);
    });
    expect(t.slot.live.kind).toBe('arena');
    await t.slot.use('stable');
    expect(phases).toEqual([['compile', null, 'stable']]);
    expect(t.slot.live.kind).toBe('stable');
  });
});

describe('createSceneSlot prepare', () => {
  it('prepares a never built scene before it frees the old one and builds', async () => {
    const t = setup({ prepare: async () => ({ ready: true }) });
    t.log.length = 0;
    const result = t.slot.use('stable');
    await flush();
    await result;
    expect(t.log.slice(0, 4)).toEqual([
      'prepare stable',
      'arena.evict',
      'sceneEvicted arena>stable',
      'build stable',
    ]);
    expect(t.buildArgs.at(-1)).toEqual(['stable', { ready: true }]);
  });

  it('prepares each scene only once', async () => {
    const prepare = vi.fn(async () => 'x');
    const t = setup({ prepare });
    for (const kind of ['stable', 'arena', 'stable', 'arena']) {
      const p = t.slot.use(kind);
      await flush();
      await p;
    }
    expect(prepare).toHaveBeenCalledTimes(1);
    expect(prepare).toHaveBeenCalledWith('stable');
  });

  it('builds with null when the preparation fails', async () => {
    const t = setup({
      prepare: async () => {
        throw new Error('no files');
      },
    });
    const p = t.slot.use('stable');
    await flush();
    await p;
    expect(t.buildArgs.at(-1)).toEqual(['stable', null]);
    expect(t.slot.active.kind).toBe('stable');
  });

  it('builds with null when the slot has no prepare option at all', async () => {
    const t = setup();
    const p = t.slot.use('stable');
    await flush();
    await p;
    expect(t.buildArgs.at(-1)).toEqual(['stable', null]);
  });
});

describe('createSceneSlot prepared textures', () => {
  it('releases the prepared textures when the build throws', async () => {
    const a = { dispose: vi.fn() };
    const b = { dispose: vi.fn() };
    const t = setup({ prepare: async () => ({ level: 'low', textures: { a, b }, failed: [] }) });
    t.failing.build.add('stable');
    const result = track(t.slot.use('stable'));
    await flush();
    expect(result.state).toBe('failed');
    expect(a.dispose).toHaveBeenCalledTimes(1);
    expect(b.dispose).toHaveBeenCalledTimes(1);
  });

  it('does not release them when the build works (the scene owns them then)', async () => {
    const a = { dispose: vi.fn() };
    const t = setup({ prepare: async () => ({ level: 'low', textures: { a }, failed: [] }) });
    const p = t.slot.use('stable');
    await flush();
    await p;
    expect(a.dispose).not.toHaveBeenCalled();
  });
});

describe('createSceneSlot with a lost context', () => {
  it('waits for the restore before it activates and uses the preset of that moment', async () => {
    const t = setup();
    t.state.lost = true;
    const result = track(t.slot.use('stable'));
    await flush();
    expect(t.modules.stable.setQuality).not.toHaveBeenCalled();
    expect(result.state).toBe('pending');
    expect(t.slot.switching).toBe(true);
    expect(t.slot.active).toBeNull();
    t.state.preset = { id: 'after the loss' };
    t.restore();
    await flush();
    expect(result.state).toBe('done');
    expect(t.modules.stable.setQuality).toHaveBeenCalledTimes(1);
    expect(t.modules.stable.setQuality).toHaveBeenCalledWith(
      { id: 'after the loss' },
      { gpu: true },
    );
    expect(t.slot.active).toBe(t.modules.stable);
  });

  it('activates again when the context is lost while the shaders compile', async () => {
    const t = setup();
    let release;
    t.setCompile((module) => {
      t.mark(module.kind);
      return new Promise((resolve) => {
        release = resolve;
      });
    });
    const result = track(t.slot.use('stable'));
    await flush();
    t.lose();
    t.state.preset = { id: 'lower' };
    t.setCompile(() => Promise.resolve());
    release();
    await flush();
    expect(result.state).toBe('pending');
    expect(t.events.some((e) => e.type === 'sceneChanged')).toBe(false);
    t.restore();
    await flush();
    expect(result.state).toBe('done');
    expect(t.modules.stable.setQuality).toHaveBeenCalledTimes(2);
    expect(t.modules.stable.setQuality).toHaveBeenLastCalledWith({ id: 'lower' }, { gpu: true });
  });

  it('activates again when loss and restore both happen while the shaders compile', async () => {
    const t = setup();
    let release;
    t.setCompile((module) => {
      t.mark(module.kind);
      return new Promise((resolve) => {
        release = resolve;
      });
    });
    const result = track(t.slot.use('stable'));
    await flush();
    t.lose();
    t.state.preset = { id: 'lower' };
    t.restore();
    t.setCompile(() => Promise.resolve());
    release();
    await flush();
    expect(result.state).toBe('done');
    expect(t.modules.stable.setQuality).toHaveBeenCalledTimes(2);
    expect(t.modules.stable.setQuality).toHaveBeenLastCalledWith({ id: 'lower' }, { gpu: true });
  });

  it('treats a failing activation during a loss as a reason to wait, not as a failure', async () => {
    const t = setup();
    t.failing.activate.add('stable');
    t.state.onActivateFail = () => t.lose(); // the context goes away during the activation
    const result = track(t.slot.use('stable'));
    await flush();
    expect(result.state).toBe('pending');
    t.restore();
    await flush();
    expect(result.state).toBe('done');
    expect(t.slot.active).toBe(t.modules.stable);
  });

  it('keeps a request made while it waits for the restore in line', async () => {
    const t = setup();
    t.state.lost = true;
    const first = track(t.slot.use('stable'));
    const second = track(t.slot.use('arena'));
    await flush();
    expect(first.state).toBe('pending');
    expect(second.state).toBe('pending');
    t.restore();
    await flush();
    expect(first.state).toBe('done');
    expect(second.state).toBe('done');
    expect(t.slot.active.kind).toBe('arena');
    expect(t.state.maxOnGpu).toBe(1);
  });

  it('gives up after the time of the restore watchdog, and works again afterwards', async () => {
    const t = setup();
    t.state.lost = true;
    const result = track(t.slot.use('stable'));
    await vi.advanceTimersByTimeAsync(7999);
    expect(result.state).toBe('pending');
    await vi.advanceTimersByTimeAsync(1);
    expect(result.state).toBe('failed');
    expect(result.error.message).toBe('The 3D context was not restored in time');
    expect(t.slot.active).toBeNull();
    expect(t.slot.live).toBeNull();
    expect(t.slot.switching).toBe(false);
    // the context comes back later: the next request is served normally
    t.state.lost = false;
    await expect(t.slot.use('arena')).resolves.toBe(t.modules.arena);
    expect(t.slot.active).toBe(t.modules.arena);
  });

  it('starts the time at the beginning of the waiting, and not again after the restore', async () => {
    const t = setup();
    t.state.lost = true;
    const result = track(t.slot.use('stable'));
    await vi.advanceTimersByTimeAsync(5000);
    t.restore();
    await vi.advanceTimersByTimeAsync(10_000);
    expect(result.state).toBe('done');
  });
});

describe('createSceneSlot failures', () => {
  it('rejects when the build throws, and builds again with the next request', async () => {
    const t = setup();
    t.failing.build.add('stable');
    await expect(t.slot.use('stable')).rejects.toThrow('build failed');
    expect(t.slot.active).toBeNull();
    expect(t.slot.live).toBeNull();
    expect(t.slot.built('stable')).toBeNull();
    expect(t.slot.switching).toBe(false);
    await expect(t.slot.use('arena')).resolves.toBe(t.modules.arena);
    await t.slot.use('stable');
    expect(t.slot.active).toBe(t.modules.stable);
    expect(t.builds).toEqual(['arena', 'stable']);
  });

  it('frees the target and has no active scene when the activation throws without a loss', async () => {
    const t = setup();
    t.failing.activate.add('stable');
    await expect(t.slot.use('stable')).rejects.toThrow('activation failed');
    expect(t.modules.stable.evictGpu).toHaveBeenCalled();
    expect(t.slot.active).toBeNull();
    expect(t.slot.live).toBeNull();
    expect(t.gpu.size).toBe(0);
    expect(t.events.some((e) => e.type === 'sceneChanged')).toBe(false);
  });

  it('does not stop the next request when one fails', async () => {
    const t = setup();
    t.failing.build.add('stable');
    const first = track(t.slot.use('stable'));
    const second = track(t.slot.use('arena'));
    await flush();
    expect(first.state).toBe('failed');
    expect(second.state).toBe('done');
    expect(t.slot.active.kind).toBe('arena');
  });
});

describe('measuresRiding', () => {
  it('is true only while measuring, in the arena, with no switch running', () => {
    for (const measuring of [true, false]) {
      for (const kind of ['arena', 'stable', null]) {
        for (const switching of [true, false]) {
          expect(measuresRiding({ measuring, kind, switching })).toBe(
            measuring && kind === 'arena' && !switching,
          );
        }
      }
    }
  });
});

describe('measuresRiding with a visit to the stable', () => {
  const measures = (t, measuring = true) =>
    measuresRiding({ measuring, kind: t.slot.active?.kind ?? null, switching: t.slot.switching });

  it('measures the ride again once the arena is back after the stable, so the automatic can change the level', async () => {
    const t = setup();
    // in the arena the automatic measures a ride (it may change the level)
    expect(measures(t)).toBe(true);
    // in the stable, and while the switch runs, it never measures
    const toStable = t.slot.use('stable');
    expect(measures(t)).toBe(false);
    await toStable;
    await flush();
    expect(t.slot.active.kind).toBe('stable');
    expect(measures(t)).toBe(false);
    // back in the arena: not while the switch runs, but right after it
    const back = t.slot.use('arena');
    expect(measures(t)).toBe(false);
    await back;
    await flush();
    expect(t.slot.active.kind).toBe('arena');
    expect(t.slot.switching).toBe(false);
    expect(measures(t)).toBe(true);
    // a page that is not riding (menu, hidden) measures nothing
    expect(measures(t, false)).toBe(false);
  });
});

describe('gpuMemoryOf', () => {
  it('reads geometries, textures and programs and counts the programs of the shadow pass', () => {
    const info = {
      memory: { geometries: 3, textures: 2 },
      programs: [
        { type: 'MeshStandardMaterial' },
        { type: 'MeshDepthMaterial' },
        { type: 'MeshDistanceMaterial' },
        { type: 'MeshLambertMaterial' },
      ],
    };
    expect(gpuMemoryOf(info)).toEqual({
      geometries: 3,
      textures: 2,
      programs: 4,
      shadowPrograms: 2,
    });
  });

  it('copes with missing parts', () => {
    const zero = { geometries: 0, textures: 0, programs: 0, shadowPrograms: 0 };
    expect(gpuMemoryOf({})).toEqual(zero);
    expect(gpuMemoryOf({ memory: {}, programs: null })).toEqual(zero);
    expect(gpuMemoryOf(null)).toEqual(zero);
  });
});

describe('SCENES', () => {
  it('registers the arena and the stable, in this order', () => {
    expect(Object.keys(SCENES)).toEqual(['arena', 'stable']);
  });

  it('prepares only the stable, with the textures of the level it is given', async () => {
    expect(Object.keys(PREPARE)).toEqual(['stable']);
    for (const level of ['low', 'medium', 'high']) {
      const answer = await PREPARE.stable(level);
      expect(loadStableTier).toHaveBeenLastCalledWith(level);
      expect(answer.level).toBe(level);
    }
  });
});

describe('stable entry of the scene table', () => {
  const renderer = { shadowMap: { enabled: false }, capabilities: { getMaxAnisotropy: () => 8 } };
  const build = (release) => SCENES.stable(renderer, { quality: QUALITY_PRESETS.low, release });
  const signature = (scene) => {
    const parts = [];
    scene.scene.traverse((o) => {
      if (!o.isMesh) return;
      parts.push([
        o.name,
        o.isInstancedMesh ? o.count : 1,
        Array.from(o.geometry.attributes.position.array.slice(0, 12)),
        o.isInstancedMesh ? Array.from(o.instanceMatrix.array) : [],
      ]);
    });
    return JSON.stringify(parts);
  };

  beforeAll(() => installFakeCanvas());

  it('fills every member of the scene module interface', () => {
    const scene = build();
    expect(scene.kind).toBe('stable');
    expect(scene.scene.isScene).toBe(true);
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
      expect(typeof scene[name], name).toBe('function');
    }
    expect(() => {
      scene.setQuality(QUALITY_PRESETS.low, { gpu: true });
      scene.applyQualityStage('density', QUALITY_PRESETS.low);
      scene.syncAnisotropy(QUALITY_PRESETS.low);
      scene.restoreAfterContextLoss();
      scene.update(0.016, new THREE.PerspectiveCamera());
    }).not.toThrow();
    scene.dispose();
  });

  it('puts geometries and textures on the GPU and gives all of them back', () => {
    const epoch = createGpuEpoch();
    const scene = build(epoch.release);
    const tracker = createGpuTracker({ scene: scene.scene, renderer });
    tracker.compile(scene.compileRoot);
    expect(tracker.snapshot().geometries).toBeGreaterThan(0);
    const textures = scene.gpuObjects().filter((o) => o.isTexture);
    expect(textures.length).toBeGreaterThan(0);
    textures.forEach((t) => vi.spyOn(t, 'dispose'));
    scene.evictGpu();
    expect(tracker.snapshot()).toEqual({ programs: 0, materials: 0, geometries: 0, instanced: 0 });
    for (const t of textures) expect(t.dispose).toHaveBeenCalled();
    scene.dispose();
  });

  it('builds the same stable twice', () => {
    const a = build();
    const b = build();
    expect(signature(a)).toBe(signature(b));
    a.dispose();
    b.dispose();
  });
});

describe('frameInfoOf (STA-024)', () => {
  it('reads the draw calls and triangles of the last frame from renderer.info.render', () => {
    const info = { render: { calls: 21, triangles: 40123, points: 9, lines: 1, frame: 7 } };
    expect(frameInfoOf(info)).toEqual({ calls: 21, triangles: 40123 });
  });

  it('copes with missing parts and fills a given object instead of allocating', () => {
    expect(frameInfoOf({})).toEqual({ calls: 0, triangles: 0 });
    expect(frameInfoOf(null)).toEqual({ calls: 0, triangles: 0 });
    const out = { calls: 1, triangles: 2 };
    expect(frameInfoOf({ render: { calls: 3, triangles: 4 } }, out)).toBe(out);
    expect(out).toEqual({ calls: 3, triangles: 4 });
  });
});
