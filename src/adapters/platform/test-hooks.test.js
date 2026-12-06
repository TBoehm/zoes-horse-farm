import { describe, expect, it, vi } from 'vitest';
import { createEmitter } from '../../shared/events.js';
import { gpuBudgetOverride, installTestHooks, testHooksRequested } from './test-hooks.js';

const fakeApp = (services = {}) => ({
  current: 'menu',
  stack: ['menu'],
  services,
  go: () => {},
});

describe('testHooksRequested', () => {
  it('is only true with the testhooks query parameter', () => {
    expect(testHooksRequested('?testhooks')).toBe(true);
    expect(testHooksRequested('?a=1&testhooks')).toBe(true);
    expect(testHooksRequested('')).toBe(false);
    expect(testHooksRequested('?testhook')).toBe(false);
  });
});

describe('gpuBudgetOverride', () => {
  it('reads the budget only together with the test hooks', () => {
    expect(gpuBudgetOverride('?testhooks&gpubudget=70')).toBe(70);
    expect(gpuBudgetOverride('?gpubudget=70')).toBeNull();
  });

  it('ignores missing or invalid values', () => {
    for (const search of ['?testhooks', '?testhooks&gpubudget=', '?testhooks&gpubudget=abc']) {
      expect(gpuBudgetOverride(search)).toBeNull();
    }
    expect(gpuBudgetOverride('?testhooks&gpubudget=0')).toBeNull();
    expect(gpuBudgetOverride('?testhooks&gpubudget=-5')).toBeNull();
  });
});

describe('installTestHooks', () => {
  it('exposes read-only helpers on the target object', () => {
    const target = {};
    const store = { get: (section) => ({ section }) };
    installTestHooks({ app: fakeApp(), store, inputMode: { touch: true }, target });
    const hooks = target.__zhfTest;
    expect(hooks.screen()).toBe('menu');
    expect(hooks.stack()).toEqual(['menu']);
    expect(hooks.store('progress')).toEqual({ section: 'progress' });
    expect(hooks.touchMode()).toBe(true);
    expect(hooks.ride()).toBeNull();
    expect(hooks.audio()).toBeNull();
  });

  it('reports the audio state when the audio service offers one', () => {
    const target = {};
    const app = fakeApp({ audio: { getState: () => ({ unlocked: false }) } });
    installTestHooks({ app, store: { get: () => ({}) }, inputMode: { touch: false }, target });
    expect(target.__zhfTest.audio()).toEqual({ unlocked: false });
  });

  it('copies the ride state instead of exposing live objects', () => {
    const horse = { x: 1, z: 2, y: 0, heading: 0, speed: 3, gait: 'trot', gallop: false };
    const session = {
      modeId: 'free',
      horseSize: 'pony',
      obstacles: [],
      view: { horse, rails: new Map([['f1', [true]]]), aid: null, highlight: null, hud: null },
    };
    const ride = {
      session,
      screen: { paused: false },
      engine: {
        level: 'low',
        settling: true,
        cameraRig: { mode: 'follow' },
        camera: { position: { toArray: () => [0.12345, 3.3456, -7] } },
        horse: { object: { position: { toArray: () => [1, 0, 2] } } },
      },
    };
    const target = {};
    installTestHooks({
      app: fakeApp({ ride }),
      store: { get: () => ({}) },
      inputMode: { touch: false },
      target,
    });
    const snapshot = target.__zhfTest.ride();
    expect(snapshot.horse).toMatchObject({ x: 1, z: 2, speed: 3, gait: 'trot', jump: null });
    expect(snapshot.graphicsSettling).toBe(true);
    expect(snapshot.rails).toEqual({ f1: [true] });
    // size of the horse and rounded camera position (STA-015)
    expect(snapshot.horseSize).toBe('pony');
    expect(snapshot.camera).toEqual([0.123, 3.346, -7]);
    horse.x = 99;
    expect(snapshot.horse.x).toBe(1);
  });
});

describe('horseSize hook (STA-015)', () => {
  const sizeOf = (services) => {
    const target = {};
    installTestHooks({ app: fakeApp(services), store: { get: () => ({}) }, inputMode: {}, target });
    return target.__zhfTest.horseSize();
  };

  it('is the size of the horse shown in the arena', () => {
    expect(sizeOf({ engine: { horse: { size: 'pony' } } })).toBe('pony');
    expect(sizeOf({ engine: { horse: { size: 'horse' } } })).toBe('horse');
  });

  it('is null without an engine', () => {
    expect(sizeOf({})).toBeNull();
  });
});

describe('context loss hooks', () => {
  const engineWith = (extension) => ({
    renderer: { getContext: () => ({ getExtension: () => extension }) },
  });
  const install = (services) => {
    const target = {};
    installTestHooks({ app: fakeApp(services), store: { get: () => ({}) }, inputMode: {}, target });
    return target.__zhfTest;
  };

  it('calls WEBGL_lose_context of the engine context', () => {
    const calls = [];
    const hooks = install({
      engine: engineWith({
        loseContext: () => calls.push('lose'),
        restoreContext: () => calls.push('restore'),
      }),
    });
    expect(hooks.loseContext()).toBe(true);
    expect(hooks.restoreContext()).toBe(true);
    expect(calls).toEqual(['lose', 'restore']);
  });

  it('can restore although the lost context no longer hands out the extension', () => {
    const calls = [];
    const extension = {
      loseContext: () => calls.push('lose'),
      restoreContext: () => calls.push('restore'),
    };
    let lost = false;
    const engine = {
      renderer: { getContext: () => ({ getExtension: () => (lost ? null : extension) }) },
    };
    const hooks = install({ engine });
    hooks.loseContext();
    lost = true;
    expect(hooks.restoreContext()).toBe(true);
    expect(calls).toEqual(['lose', 'restore']);
  });

  it('returns false without an engine or without the extension', () => {
    expect(install({}).loseContext()).toBe(false);
    expect(install({ engine: engineWith(null) }).restoreContext()).toBe(false);
  });
});

describe('frame feed hook (graphics automatic)', () => {
  const install = (services) => {
    const target = {};
    installTestHooks({ app: fakeApp(services), store: { get: () => ({}) }, inputMode: {}, target });
    return target.__zhfTest;
  };

  it('replaces the frame times the graphics automatic measures, and clears them again', () => {
    const services = {};
    const hooks = install(services);
    expect(hooks.frameFeed()).toBeNull();
    hooks.setFrameFeed({ dt: 1 / 60, repeat: 30 });
    expect(services.frameFeed).toEqual({ dt: 1 / 60, repeat: 30, fedSeconds: 0 });
    services.frameFeed.fedSeconds = 12.5; // the engine counts what it measured
    expect(hooks.frameFeed()).toEqual({ dt: 1 / 60, repeat: 30, fedSeconds: 12.5 });
    hooks.setFrameFeed(null);
    expect(services.frameFeed).toBeNull();
    expect(hooks.frameFeed()).toBeNull();
  });

  it('one frame counts as one measured frame unless told otherwise', () => {
    const services = {};
    install(services).setFrameFeed({ dt: 0.02 });
    expect(services.frameFeed).toMatchObject({ dt: 0.02, repeat: 1 });
  });

  it('ignores an invalid feed', () => {
    const services = {};
    const hooks = install(services);
    for (const feed of [{ dt: 0 }, { dt: -1 }, { dt: 'x' }, { dt: 0.02, repeat: 0 }, {}]) {
      hooks.setFrameFeed(feed);
      expect(services.frameFeed).toBeNull();
    }
  });
});

describe('scene switch hooks (STA-004)', () => {
  /** An engine double: useScene hands out promises the test settles itself. */
  function fakeEngine() {
    const emitter = createEmitter();
    const calls = [];
    const extension = { loseContext: vi.fn(), restoreContext: vi.fn() };
    let memory = { geometries: 5, textures: 2, programs: 7, shadowPrograms: 1 };
    const engine = {
      calls,
      extension,
      emitter,
      renderer: { getContext: () => ({ getExtension: () => extension }) },
      on: emitter.on,
      useScene: vi.fn((kind) => {
        return new Promise((resolve, reject) => calls.push({ kind, resolve, reject }));
      }),
      gpuMemory: () => ({ ...memory }),
      setMemory(next) {
        memory = next;
      },
      sceneState: () => ({ kind: 'arena', switching: calls.length > 0, frames: 4 }),
    };
    return engine;
  }
  const install = (services) => {
    const target = {};
    installTestHooks({ app: fakeApp(services), store: { get: () => ({}) }, inputMode: {}, target });
    return target.__zhfTest;
  };
  const settle = () => new Promise((resolve) => setTimeout(resolve, 0));

  it('answers false and null without an engine', () => {
    const hooks = install({});
    expect(hooks.useScene('stable')).toBe(false);
    expect(hooks.scene()).toBeNull();
    expect(hooks.gpuMemory()).toBeNull();
  });

  it('reads the GPU memory of the engine anew at every call', () => {
    const engine = fakeEngine();
    const hooks = install({ engine });
    expect(hooks.gpuMemory()).toEqual({
      geometries: 5,
      textures: 2,
      programs: 7,
      shadowPrograms: 1,
    });
    engine.setMemory({ geometries: 0, textures: 1, programs: 1, shadowPrograms: 1 });
    expect(hooks.gpuMemory().geometries).toBe(0);
  });

  it('numbers the requests and follows their state from pending to done or failed', async () => {
    const engine = fakeEngine();
    const hooks = install({ engine });
    expect(hooks.useScene('stable')).toBe(1);
    expect(hooks.useScene('arena')).toBe(2);
    expect(hooks.scene().requests).toEqual([
      { n: 1, kind: 'stable', state: 'pending', error: null },
      { n: 2, kind: 'arena', state: 'pending', error: null },
    ]);
    engine.calls[0].resolve({});
    engine.calls[1].reject(new Error('build failed'));
    await settle();
    expect(hooks.scene().requests).toEqual([
      { n: 1, kind: 'stable', state: 'done', error: null },
      { n: 2, kind: 'arena', state: 'failed', error: 'build failed' },
    ]);
  });

  it('reports the scene state of the engine next to the requests', () => {
    const hooks = install({ engine: fakeEngine() });
    expect(hooks.scene()).toMatchObject({ kind: 'arena', switching: false, frames: 4 });
  });

  it('records the memory at the moment of every sceneEvicted event', () => {
    const engine = fakeEngine();
    const hooks = install({ engine });
    hooks.useScene('stable');
    engine.setMemory({ geometries: 0, textures: 1, programs: 1, shadowPrograms: 1 });
    engine.emitter.emit('sceneEvicted', { from: 'arena', to: 'stable' });
    engine.setMemory({ geometries: 9, textures: 9, programs: 9, shadowPrograms: 9 });
    engine.emitter.emit('sceneEvicted', { from: 'stable', to: 'arena' });
    expect(hooks.scene().switches).toEqual([
      {
        from: 'arena',
        to: 'stable',
        between: { geometries: 0, textures: 1, programs: 1, shadowPrograms: 1 },
      },
      {
        from: 'stable',
        to: 'arena',
        between: { geometries: 9, textures: 9, programs: 9, shadowPrograms: 9 },
      },
    ]);
  });

  it('subscribes to the engine once, however many scenes are requested', () => {
    const engine = fakeEngine();
    const on = vi.spyOn(engine, 'on');
    const hooks = install({ engine });
    hooks.useScene('stable');
    hooks.useScene('arena');
    expect(on).toHaveBeenCalledTimes(1);
    expect(on).toHaveBeenCalledWith('sceneEvicted', expect.any(Function));
  });

  it('loses the context once, after the snapshot, and only for the marked target', () => {
    const engine = fakeEngine();
    const hooks = install({ engine });
    const order = [];
    engine.extension.loseContext.mockImplementation(() => order.push('lose'));
    const original = engine.gpuMemory;
    engine.gpuMemory = () => {
      order.push('snapshot');
      return original();
    };
    hooks.useScene('stable', { loseContextAt: 'evicted' });
    engine.emitter.emit('sceneEvicted', { from: 'stable', to: 'arena' }); // another target
    expect(engine.extension.loseContext).not.toHaveBeenCalled();
    order.length = 0;
    engine.emitter.emit('sceneEvicted', { from: 'arena', to: 'stable' });
    expect(engine.extension.loseContext).toHaveBeenCalledTimes(1);
    expect(order).toEqual(['snapshot', 'lose']);
    engine.emitter.emit('sceneEvicted', { from: 'arena', to: 'stable' }); // used up
    expect(engine.extension.loseContext).toHaveBeenCalledTimes(1);
  });

  it('hands out copies of its records', () => {
    const hooks = install({ engine: fakeEngine() });
    hooks.useScene('stable');
    hooks.scene().requests[0].state = 'changed';
    hooks.scene().switches.push({});
    expect(hooks.scene().requests[0].state).toBe('pending');
    expect(hooks.scene().switches).toEqual([]);
  });

  it('marks a request as failed when useScene throws at once', () => {
    const engine = fakeEngine();
    engine.useScene = () => {
      throw new Error('no slot');
    };
    const hooks = install({ engine });
    expect(hooks.useScene('stable')).toBe(1);
    expect(hooks.scene().requests[0]).toEqual({
      n: 1,
      kind: 'stable',
      state: 'failed',
      error: 'no slot',
    });
  });
});

describe('stable hook (STA-025a)', () => {
  const install = (services) => {
    const target = {};
    installTestHooks({ app: fakeApp(services), store: { get: () => ({}) }, inputMode: {}, target });
    return target.__zhfTest;
  };
  const assets = { requested: ['a'], loaded: ['a'], failed: [], pending: 0 };

  it('is null without an engine and before the stable was built', () => {
    expect(install({}).stable()).toBeNull();
    expect(install({ engine: { stable: null } }).stable()).toBeNull();
  });

  it('reads the state of the assets of the stable scene anew at every call', () => {
    let state = assets;
    const hooks = install({ engine: { stable: { debugState: () => ({ assets: state }) } } });
    expect(hooks.stable()).toEqual({ assets });
    state = { ...assets, pending: 2 };
    expect(hooks.stable().assets.pending).toBe(2);
  });

  it('has exactly the key assets (later tickets add their own)', () => {
    const hooks = install({
      engine: { stable: { debugState: () => ({ assets, other: 1 }) } },
    });
    expect(Object.keys(hooks.stable())).toEqual(['assets']);
  });
});

describe('the entry of the stable test page (STA-013a)', () => {
  const install = (search) => {
    const calls = [];
    const registered = [];
    const app = {
      ...fakeApp(),
      register: (name, factory) => registered.push([name, factory]),
      go: (name, params) => calls.push(['original', name, params]),
    };
    installTestHooks({
      app,
      store: { get: () => ({}) },
      inputMode: { touch: false },
      target: {},
      search,
    });
    return { app, calls, registered };
  };

  it('registers the page and sends exactly the first go to it', () => {
    const { app, calls, registered } = install('?testhooks&harness=stable&level=high');
    expect(registered.map(([name]) => name)).toEqual(['stableHarness']);
    expect(typeof registered[0][1]).toBe('function');
    app.go('menu');
    app.go('settings');
    app.go('ride', { mode: 'free' });
    expect(calls).toEqual([
      ['original', 'stableHarness', undefined],
      ['original', 'settings', undefined],
      ['original', 'ride', { mode: 'free' }],
    ]);
  });

  it('does nothing without the parameter, without the hooks or with another value', () => {
    for (const search of ['?testhooks', '?harness=stable', '?testhooks&harness=other', '']) {
      const { app, calls, registered } = install(search);
      expect(registered).toEqual([]);
      app.go('menu');
      expect(calls).toEqual([['original', 'menu', undefined]]);
    }
  });
});
