import { describe, expect, it, vi } from 'vitest';
import { createEmitter } from '../../shared/events.js';
import { getLang, onLangChange } from '../ui/i18n.js';
import {
  gpuBudgetOverride,
  installTestHooks,
  snapshotStable,
  testHooksRequested,
} from './test-hooks.js';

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

  it('switches the stable time off unless the URL asks for it (STA-033b)', () => {
    const store = { get: () => ({}) };
    const off = fakeApp();
    installTestHooks({
      app: off,
      store,
      inputMode: { touch: false },
      target: {},
      search: '?testhooks',
    });
    expect(off.services.stableTime).toEqual({ off: true });
    const on = fakeApp();
    installTestHooks({
      app: on,
      store,
      inputMode: { touch: false },
      target: {},
      search: '?testhooks&stabletime',
    });
    expect(on.services.stableTime).toBeUndefined();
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

describe('appUpdate hook (SRT-019)', () => {
  const hookFor = (services) => {
    const target = {};
    installTestHooks({ app: fakeApp(services), store: { get: () => ({}) }, inputMode: {}, target });
    return target.__zhfTest.appUpdate;
  };

  it('reports the state of the app update, null without one', () => {
    const state = { waiting: true, applied: false };
    expect(hookFor({ appUpdate: { state: () => state } })()).toEqual(state);
    expect(hookFor({})()).toBeNull();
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

describe('snapshotStable (STA-016a)', () => {
  const info = (over = {}) => ({
    state: { view: 'aisle', box: 1, selection: null, held: null, run: null },
    veil: false,
    switching: false,
    lost: false,
    level: 'medium',
    careBusy: false,
    ghostBusy: false,
    moveInRunning: false,
    boxes: [
      { box: 1, condition: null, horse: { size: 'pony', open: ['hunger'] } },
      { box: 2, condition: { n: 3 }, horse: null },
    ],
    names: ['Bella', null],
    shown: [[], null],
    fronts: [1, 0],
    anchors: null,
    buttons: [{ id: 'ride', rect: { x: 1, y: 2, width: 3, height: 4 }, disabled: false }],
    ...over,
  });
  const debug = (over = {}) => ({
    cameraMoving: false,
    runPlaying: false,
    horses: { 1: { saddled: false, blanketVisible: false, wet: false, hoof: false } },
    boxes: { 1: { state: 'clean', hay: 1, water: 1 }, 2: { state: 'empty', hay: 0, water: 0 } },
    assets: { requested: [], loaded: [], failed: [], pending: 0 },
    ...over,
  });

  it('reports the pasture: who is outside, the queue, the passes and the name buttons (STA-033b)', () => {
    const snap = snapshotStable(
      info({
        outside: [2],
        passQueue: [3],
        pastureButtons: [{ box: 2, status: 'waiting' }],
        state: { view: 'pasture', box: 1, bring: { current: 4, queue: [2] } },
      }),
      debug({ pasture: { view: true, shown: true, passes: [4], horses: [] } }),
    );
    expect(snap).toMatchObject({
      view: 'pasture',
      outside: [2],
      waiting: [3],
      passes: [4],
      bring: { current: 4, queue: [2] },
      pastureButtons: [{ box: 2, status: 'waiting' }],
      settled: false,
    });
  });

  it('is settled again when the passes are over and reports an empty pasture by default', () => {
    const snap = snapshotStable(info(), debug({ pasture: { passes: [] } }));
    expect(snap).toMatchObject({
      outside: [],
      bring: null,
      passes: [],
      waiting: [],
      settled: true,
    });
  });

  it('reports the walk to the feeding place: the phase of the flow, of the scene and the portion (STA-032b)', () => {
    const snap = snapshotStable(
      info({
        state: {
          view: 'close',
          box: 1,
          selection: 'feed',
          held: null,
          run: 'feedWalk',
          feed: 'choice',
        },
      }),
      debug({
        runPlaying: true,
        run: { kind: 'feedWalk', box: 1, s: 9, seconds: 24, phase: 'choice', jet: null },
        portion: 'pellets',
      }),
    );
    expect(snap.feed).toBe('choice');
    expect(snap.runPhase).toBe('choice');
    expect(snap.portion).toBe('pellets');
    const idle = snapshotStable(info(), debug());
    expect([idle.feed, idle.runPhase, idle.portion]).toEqual([null, null, null]);
  });

  it('names the unused concentrate feed of every horse (STA-032a, R47)', () => {
    const snap = snapshotStable(
      info({
        boxes: [
          { box: 1, condition: null, horse: { size: 'horse', open: [], boost: true } },
          { box: 2, condition: null, horse: { size: 'pony', open: [] } },
        ],
        names: ['Bella', 'Sunny'],
        shown: [[], []],
        fronts: [1, 0],
      }),
      debug({ boxes: { 1: { state: 'clean', hay: 1, water: 1 } } }),
    );
    expect(snap.horses.map((h) => h.boost)).toEqual([true, false]);
  });

  it('reports the mode and the gear of the ride preparation (STA-030), copied', () => {
    const tack = { halter: true, saddle: false };
    const snap = snapshotStable(
      { ...info(), state: { ...info().state, mode: 'free', tack } },
      debug(),
    );
    expect(snap.mode).toBe('free');
    expect(snap.tack).toEqual(tack);
    expect(snap.tack).not.toBe(tack);
    expect(snapshotStable(info(), debug()).tack).toBeNull();
  });

  it('reports the play time of the running sequence, null without one', () => {
    expect(snapshotStable(info(), debug()).runTime).toBeNull();
    expect(snapshotStable(info(), debug({ run: null })).runTime).toBeNull();
    const snap = snapshotStable(
      info(),
      debug({ runPlaying: true, run: { kind: 'wash', box: 1, s: 4.5, seconds: 15, jet: null } }),
    );
    expect(snap.runTime).toEqual({ kind: 'wash', at: 4.5, of: 15 });
  });

  it('reports the fields of the screen and the scene', () => {
    const snap = snapshotStable(info(), debug());
    expect(snap).toMatchObject({ view: 'aisle', box: 1, settled: true, level: 'medium' });
    expect(snap.horses).toEqual([
      {
        box: 1,
        name: 'Bella',
        size: 'pony',
        open: ['hunger'],
        shown: [],
        boost: false,
        saddled: false,
        blanketVisible: false,
        wet: false,
        hoof: false,
      },
    ]);
    expect(snap.boxes).toEqual([
      { box: 1, state: 'clean', hay: 1, water: 1, front: 1 },
      { box: 2, state: 'empty', hay: 0, water: 0, front: 0 },
    ]);
    expect(snap.buttons[0].id).toBe('ride');
  });

  it.each([
    ['a veil', info({ veil: true }), debug()],
    ['a scene switch', info({ switching: true }), debug()],
    ['a camera glide', info(), debug({ cameraMoving: true })],
    [
      'a turn round the horse',
      info(),
      debug({ orbit: { yaw: 1, cut: false, hiddenHorses: [], turning: true } }),
    ],
    ['a run', info(), debug({ runPlaying: true })],
    ['care in progress', info({ careBusy: true }), debug()],
    ['a hand in motion', info({ ghostBusy: true }), debug()],
    ['a move-in', info({ moveInRunning: true }), debug()],
    ['no scene state', info(), null],
  ])('is not settled with %s', (_name, i, d) => {
    expect(snapshotStable(i, d).settled).toBe(false);
  });

  it('reports the walk round the horse and the hint (STA-031)', () => {
    const orbit = { yaw: 3, cut: true, hiddenHorses: [3], turning: false };
    const snap = snapshotStable(info({ hint: true }), debug({ orbit }));
    expect(snap.orbit).toEqual(orbit);
    expect(snap.orbit).not.toBe(orbit);
    expect(snap.hint).toBe(true);
    expect(snapshotStable(info(), debug({ orbit })).settled).toBe(true);
    expect(snapshotStable(info(), debug()).orbit).toBeNull();
    expect(snapshotStable(info(), debug()).hint).toBe(false);
  });

  it('reports whether the symbol at the pointer performs a stroke', () => {
    expect(snapshotStable(info(), debug()).ghostBusy).toBe(false);
    expect(snapshotStable(info({ ghostBusy: true }), debug()).ghostBusy).toBe(true);
  });

  it('stays settled with a raised hoof, a wet coat and an idle horse', () => {
    const d = debug({
      horses: { 1: { saddled: false, blanketVisible: false, wet: true, hoof: true } },
    });
    const snap = snapshotStable(info(), d);
    expect(snap.settled).toBe(true);
    expect(snap.horses[0]).toMatchObject({ wet: true, hoof: true });
  });

  it('reports the stored open needs and the needs the screen shows (R38 of release 2)', () => {
    const shown = snapshotStable(info({ shown: [['hunger'], null] }), debug()).horses[0];
    expect(shown).toMatchObject({ open: ['hunger'], shown: ['hunger'] });
    const hidden = snapshotStable(info(), debug()).horses[0];
    expect(hidden).toMatchObject({ open: ['hunger'], shown: [] });
    // a screen without the list shows what is stored
    expect(snapshotStable(info({ shown: undefined }), debug()).horses[0].shown).toEqual(['hunger']);
  });

  it('is settled false and has no assets without a scene state', () => {
    const snap = snapshotStable(info(), null);
    expect(snap.assets).toBeNull();
    expect(snap.boxes[0].state).toBeNull();
  });
});

describe('stable hook with an open screen (STA-016a)', () => {
  it('extends stable() and offers stableEnter and stableUnavailable', () => {
    const calls = [];
    const screenInfo = {
      state: null,
      veil: false,
      switching: false,
      lost: false,
      level: 'low',
      careBusy: false,
      ghostBusy: false,
      moveInRunning: false,
      boxes: [],
      names: [],
      fronts: [],
      anchors: null,
      buttons: [],
      restart: (entry, facts) => (calls.push(['restart', entry, facts]), true),
      unavailable: (name) => calls.push(['unavailable', name]),
    };
    const target = {};
    installTestHooks({
      app: {
        ...fakeApp({ stableScreen: { info: () => screenInfo } }),
      },
      store: { get: () => ({}) },
      inputMode: {},
      target,
    });
    const hooks = target.__zhfTest;
    expect(hooks.stable().settled).toBe(false);
    expect(hooks.stableEnter('menu', { a: 1 })).toBe(true);
    expect(hooks.stableUnavailable('feed')).toBe(true);
    expect(calls).toEqual([
      ['restart', 'menu', { a: 1 }],
      ['unavailable', 'feed'],
    ]);
  });

  it('returns false without an open screen', () => {
    const target = {};
    installTestHooks({ app: fakeApp({}), store: { get: () => ({}) }, inputMode: {}, target });
    expect(target.__zhfTest.stableEnter('menu')).toBe(false);
    expect(target.__zhfTest.stableUnavailable('feed')).toBe(false);
  });
});

describe('stablePasture hook (STA-033a)', () => {
  const entry = {
    box: 1,
    appearance: { size: 'horse', coat: 'bay', marking: 'none' },
    blanket: false,
  };

  it('puts the horses on the pasture and sets the view, or takes them off', () => {
    const calls = [];
    const stable = {
      setPastureHorses: (entries) => calls.push(['horses', entries]),
      setPastureView: (on, options) => calls.push(['view', on, options]),
    };
    const target = {};
    installTestHooks({
      app: fakeApp({ engine: { stable } }),
      store: { get: () => ({}) },
      inputMode: {},
      target,
    });
    expect(target.__zhfTest.stablePasture([entry], true)).toBe(true);
    expect(target.__zhfTest.stablePasture([])).toBe(true);
    expect(calls).toEqual([
      ['horses', [entry]],
      ['view', true, { immediate: true }],
      ['horses', []],
      ['view', false, { immediate: true }],
    ]);
  });

  it('returns false without a stable scene', () => {
    const target = {};
    installTestHooks({ app: fakeApp({}), store: { get: () => ({}) }, inputMode: {}, target });
    expect(target.__zhfTest.stablePasture([entry], true)).toBe(false);
  });
});

describe('spots and test selections of the stable (STA-016b)', () => {
  const baseInfo = (over = {}) => ({
    state: { view: 'close', box: 1, selection: null, held: 'hand', run: null },
    veil: false,
    switching: false,
    lost: false,
    level: 'low',
    careBusy: false,
    ghostBusy: false,
    moveInRunning: false,
    boxes: [],
    names: [],
    fronts: [],
    anchors: null,
    buttons: [],
    ...over,
  });
  const debug = { cameraMoving: false, runPlaying: false, horses: {}, boxes: {}, assets: null };

  it('snapshotStable passes the projected spots through and has null without them', () => {
    const spots = { neck: { x: 1, y: 2, visible: true }, tail: null };
    const snap = snapshotStable(baseInfo({ spots }), debug);
    expect(snap.spots).toEqual(spots);
    expect(snap.spots).not.toBe(spots);
    expect(snapshotStable(baseInfo({ spots: null }), debug).spots).toBeNull();
    expect(snapshotStable(baseInfo(), debug).spots).toBeNull();
  });

  function hooksWith(screenInfo) {
    const target = {};
    installTestHooks({
      app: fakeApp({ stableScreen: screenInfo ? { info: () => screenInfo } : undefined }),
      store: { get: () => ({}) },
      inputMode: {},
      target,
    });
    return target.__zhfTest;
  }

  it('stableTestSelection sets the content from a make function that builds the test file', () => {
    const calls = [];
    const hooks = hooksWith({
      ...baseInfo(),
      testSelection: (name, make) => calls.push([name, make]),
      testSelectionLog: (name) => ({ asked: name }),
    });
    const content = { buttons: [{ id: 'one' }] };
    expect(hooks.stableTestSelection('feed', content)).toBe(true);
    const [name, make] = calls[0];
    expect(name).toBe('feed');
    const file = make({});
    expect(file.available).toBe(true);
    expect(typeof file.open).toBe('function');
  });

  it('stableTestSelection without content returns the log of that selection', () => {
    const hooks = hooksWith({
      ...baseInfo(),
      testSelection: () => {},
      testSelectionLog: (name) => ({ asked: name }),
    });
    expect(hooks.stableTestSelection('groom')).toEqual({ asked: 'groom' });
  });

  it('stableTestSelection rejects broken content before anything is replaced', () => {
    const testSelection = vi.fn();
    const hooks = hooksWith({ ...baseInfo(), testSelection, testSelectionLog: () => null });
    expect(() => hooks.stableTestSelection('feed', { buttons: [{}] })).toThrow(/id/);
    expect(testSelection).not.toHaveBeenCalled();
  });

  it('stableTestSelection is false/null without an open screen', () => {
    const hooks = hooksWith(null);
    expect(hooks.stableTestSelection('feed', { buttons: [] })).toBe(false);
    expect(hooks.stableTestSelection('feed')).toBeNull();
  });
});

describe('setLanguage hook (STA-016a)', () => {
  it('switches the language of the app', () => {
    const target = {};
    installTestHooks({ app: fakeApp({}), store: { get: () => ({}) }, inputMode: {}, target });
    const before = getLang();
    const seen = [];
    const off = onLangChange((lang) => seen.push(lang));
    const other = before === 'de' ? 'en' : 'de';
    target.__zhfTest.setLanguage(other);
    expect(getLang()).toBe(other);
    expect(seen).toEqual([other]);
    off();
    target.__zhfTest.setLanguage(before);
  });
});

describe('the riding unit hook (STA-008, STA-032a)', () => {
  const hooks = (ridingUnit) => {
    const target = {};
    installTestHooks({
      app: fakeApp({ ridingUnit }),
      store: { get: () => ({}) },
      inputMode: { touch: false },
      target,
      search: '?testhooks',
    });
    return target.__zhfTest;
  };

  it('names whether the running unit has concentrate feed', () => {
    const unit = { active: true, box: 2, ridingTimeS: 3, boosted: true };
    expect(hooks(unit).ridingUnit()).toEqual({
      active: true,
      box: 2,
      ridingTimeS: 3,
      boosted: true,
    });
    expect(hooks({ ...unit, boosted: false }).ridingUnit().boosted).toBe(false);
  });

  it('is null without a riding unit', () => {
    expect(hooks(undefined).ridingUnit()).toBeNull();
  });
});
