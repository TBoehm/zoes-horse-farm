// @vitest-environment jsdom
// The stable screen as a whole (STA-016a) with a fake engine and a fake stable scene: the veil, the
// views and their keys, the back paths, petting, the language, the loss of the 3D picture and the
// failing scene switches. The real picture, the real layout and the real input devices stay in the
// browser test tests/smoke/stable.spec.js.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { TOOLS } from '../../../../domain/stable/grooming.js';
import {
  createMoveInHorse,
  createStartHorse,
  freshGrooming,
} from '../../../../domain/stable/horse-record.js';
import { createEmitter } from '../../../../shared/events.js';
import { fakeStore } from '../../../../../tests/support/test-ports.js';
import { registerAllStrings } from '../../i18n/index.js';
import { setLang } from '../../i18n.js';
import { createStableScreen } from './stable-screen.js';

/** Box 1 "Blitz" (hungry and thirsty), boxes 3 and 4 moved in, box 3 selected. */
const stableSave = ({ selectedBox = 3 } = {}) => ({
  horses: {
    1: {
      ...createStartHorse({ name: 'Blitz', coat: 'bay', marking: 'star' }),
      needs: { hunger: true, thirst: true, sweaty: false, grooming: null },
    },
    3: { ...createMoveInHorse(3), name: 'Sturm', size: 'pony' },
    4: { ...createMoveInHorse(4), name: null },
  },
  selectedBox,
  caredCount: 0,
  metBoxes: [3, 4],
  nameAnswered: true,
});

/** Only box 1, no needs. */
const singleSave = () => ({
  horses: { 1: createStartHorse({ name: 'Blitz' }) },
  selectedBox: 1,
  caredCount: 0,
  metBoxes: [],
  nameAnswered: true,
});

/** A horse in each of the eight boxes. */
const fullSave = () => ({
  horses: Object.fromEntries(
    Array.from({ length: 8 }, (_, i) => [
      i + 1,
      i === 0 ? createStartHorse({ name: 'Blitz' }) : { ...createMoveInHorse(i + 1), name: null },
    ]),
  ),
  selectedBox: 1,
  caredCount: 0,
  metBoxes: [2, 3, 4, 5, 6, 7, 8],
  nameAnswered: true,
});

const flush = () => new Promise((resolve) => setTimeout(resolve, 0));

function fakeScene() {
  const point = (x = 0) => ({ x, y: 0, z: 0 });
  /** The passes through the paddock door that run: [{ kind, box, finish }] */
  const passes = [];
  const horseHandle = { setCare: vi.fn(), setTack: vi.fn(), emote: vi.fn(() => 1) };
  return {
    anchors: (box) => ({
      sign: point(box),
      door: point(box),
      manger: point(box),
      trough: point(box),
      bedding: point(box),
      mouth: point(box),
      pet: point(box),
    }),
    project: (p) => ({ x: 100 + (p?.x ?? 0) * 10, y: 200, visible: true }),
    rayAt: vi.fn(() => null),
    pick: vi.fn(() => null),
    setRoster: vi.fn(),
    setPastureHorses: vi.fn(),
    setPastureView: vi.fn(),
    passes,
    paddockPass: vi.fn((kind, box) => {
      let finish;
      const done = new Promise((resolve) => {
        finish = () => {
          const at = passes.findIndex((p) => p.box === box);
          if (at >= 0) passes.splice(at, 1);
          resolve({ done: true });
        };
      });
      passes.push({ kind, box, finish });
      return { done };
    }),
    passBoxes: vi.fn(() => passes.map((p) => p.box)),
    settlePasses: vi.fn(() => {
      for (const p of passes.splice(0)) p.finish();
    }),
    setFocus: vi.fn(),
    setOrbit: vi.fn(() => true),
    orbitYaw: vi.fn(() => 0),
    boxInfo: () => ({ front: true }),
    spotPoints: () => ({}),
    horse: () => horseHandle,
    burst: vi.fn(),
    update: vi.fn(),
    play: vi.fn(() => {
      let finish;
      const done = new Promise((resolve) => {
        finish = () => resolve({ cancelled: false });
      });
      return { done, finish, cancel: vi.fn() };
    }),
  };
}

function fakeEngine() {
  const emitter = createEmitter();
  const calls = [];
  let frameFn = null;
  const engine = {
    level: 'medium',
    contextLost: false,
    scene: null,
    camera: {},
    frames: 0,
    calls,
    sceneState() {
      return { frames: engine.frames, switching: false };
    },
    useScene: vi.fn(
      (name) =>
        new Promise((resolve, reject) => {
          calls.push({ name, resolve, reject, done: false });
        }),
    ),
    on: (type, fn) => emitter.on(type, fn),
    emit: (type) => emitter.emit(type),
    run: vi.fn((fn) => {
      frameFn = fn;
    }),
    takeGraphicsHint: vi.fn(() => false),
    /** The loop runs, but the engine has drawn nothing of the scene yet. */
    tick(dt = 0.05) {
      frameFn?.(dt, dt);
    },
    /** One frame of the loop. */
    frame(dt = 0.05) {
      engine.frames += 1;
      frameFn?.(dt, dt);
    },
    loseContext() {
      engine.contextLost = true;
      emitter.emit('contextLost');
    },
    restoreContext() {
      engine.contextLost = false;
      emitter.emit('contextRestored');
    },
    /** Settles the last open switch to `name`. */
    settle(name, how = 'resolve', value) {
      const call = [...calls].reverse().find((c) => c.name === name && !c.done);
      call.done = true;
      call[how](value);
    },
    pending: (name) => calls.some((c) => c.name === name && !c.done),
  };
  return engine;
}

function setup({
  stable = stableSave(),
  lang = 'en',
  services = {},
  params = {},
  rng = null,
} = {}) {
  registerAllStrings();
  setLang(lang);
  const store = fakeStore({ stable });
  const engine = fakeEngine();
  const scene = fakeScene();
  const overlay = document.createElement('div');
  const app = { current: 'stable', go: vi.fn(), layers: { overlay } };
  const settings = {
    get: () => ({ showFps: false, graphicsAuto: true, stableHelpSeen: true }),
    onChange: () => () => {},
    markHelpSectionSeen: vi.fn(),
  };
  const audio = { sfx: { snort: vi.fn() } };
  const ctx = {
    app,
    store,
    settings,
    services: { engine, audio, ...services },
    inputMode: { touch: false },
  };
  const screen = createStableScreen(ctx, params, { rng });
  document.body.append(screen.el, overlay);
  const root = screen.el;
  const api = {
    ctx,
    app,
    store,
    engine,
    scene,
    screen,
    audio,
    settings,
    root,
    info: () => ctx.services.stableScreen.info(),
    q: (selector) => root.querySelector(selector),
    qa: (selector) => [...root.querySelectorAll(selector)],
    btn: (id) => root.querySelector(`[data-stable-button="${id}"]`),
    click: (id) => api.btn(id).click(),
    veil: () => root.querySelector('[data-overlay="veil"]'),
    lostOverlay: () => root.querySelector('[data-overlay="stable-lost"]'),
    reload: () => root.querySelector('[data-action="reload"]'),
    key(name, target = document.body) {
      target.dispatchEvent(
        new KeyboardEvent('keydown', { key: name, bubbles: true, cancelable: true }),
      );
    },
    /** The scene arrives, one frame is drawn: the stable shows. */
    async boot() {
      engine.scene = scene;
      engine.settle('stable', 'resolve', scene);
      await flush();
      engine.frame();
    },
    state: () => api.info().state,
  };
  return api;
}

const mounted = [];
beforeEach(() => {
  document.body.replaceChildren();
});
afterEach(() => {
  while (mounted.length) mounted.pop()();
  vi.useRealTimers();
  vi.restoreAllMocks();
});

/** `setup` plus the cleanup of the screen. */
function open(options) {
  const s = setup(options);
  mounted.push(() => s.screen.destroy());
  return s;
}

describe('createStableScreen: declarations', () => {
  it('declares the stable ambience and no music, once for all views', () => {
    const s = open();
    expect(s.screen.music).toBe(false);
    expect(s.screen.ambience).toBe('stable');
  });
});

describe('the veil', () => {
  it('covers at once and goes only after the first frame of the ready stable', async () => {
    const s = open();
    // the switch to the stable is pending: the veil is up in the first moment
    expect(s.engine.useScene).toHaveBeenCalledWith('stable');
    expect(s.veil().hidden).toBe(false);
    s.engine.settle('stable', 'resolve', s.scene);
    await flush();
    // ready, the loop runs, but no picture of the stable was drawn yet
    s.engine.scene = s.scene;
    s.engine.tick();
    expect(s.veil().hidden).toBe(false);
    s.engine.frame();
    expect(s.veil().hidden).toBe(true);
    expect(s.info().veil).toBe(false);
  });
});

describe('the aisle', () => {
  it('opens in front of the selected box and shows the horses', async () => {
    const s = open({ stable: stableSave({ selectedBox: 3 }) });
    await s.boot();
    const info = s.info();
    expect(info.state).toMatchObject({ view: 'aisle', box: 3 });
    expect(info.veil).toBe(false);
    expect(info.lost).toBe(false);
    const horses = info.boxes.filter((b) => b.horse);
    expect(horses.map((b) => b.box)).toEqual([1, 3, 4]);
    expect(info.names.filter(Boolean)).toEqual(['Blitz', 'Sturm', 'Cloud']);
    expect(horses.find((b) => b.box === 1).horse.size).toBe('horse');
    expect(horses.find((b) => b.box === 3).horse.size).toBe('pony');
    expect(info.boxes).toHaveLength(8);
    expect(info.fronts.every((front) => front === true)).toBe(true);
    expect(s.scene.setFocus).toHaveBeenCalledWith(3, 'aisle', expect.anything());
  });

  it('has the anchors of the scene and its own buttons back, prev and next', async () => {
    const s = open({ stable: singleSave() });
    await s.boot();
    const info = s.info();
    for (const key of ['sign', 'door', 'manger', 'trough', 'bedding', 'mouth', 'pet', 'board']) {
      expect(info.anchors, key).toHaveProperty(key);
    }
    expect(
      info.buttons.map((b) => b.id).filter((id) => ['back', 'prev', 'next'].includes(id)),
    ).toEqual(['back', 'prev', 'next']);
    for (const b of info.buttons) expect(typeof b.disabled).toBe('boolean');
  });

  it('ArrowLeft/ArrowRight on the page and the arrow buttons move box by box', async () => {
    const s = open({ stable: singleSave() });
    await s.boot();
    expect(s.state().box).toBe(1);
    expect(s.btn('prev').getAttribute('aria-disabled')).toBe('true');
    expect(s.btn('next').getAttribute('aria-disabled')).not.toBe('true');
    s.key('ArrowLeft'); // does nothing on box 1
    expect(s.state().box).toBe(1);
    s.click('next');
    expect(s.state().box).toBe(2);
    for (let box = 3; box <= 8; box++) {
      s.key('ArrowRight');
      expect(s.state().box).toBe(box);
    }
    expect(s.btn('next').getAttribute('aria-disabled')).toBe('true');
    expect(s.btn('prev').getAttribute('aria-disabled')).not.toBe('true');
    s.key('ArrowRight');
    expect(s.state().box).toBe(8);
    s.key('ArrowLeft');
    expect(s.state().box).toBe(7);
  });

  it('Enter on the page opens an occupied box, not a free one', async () => {
    const s = open({ stable: stableSave({ selectedBox: 1 }) });
    await s.boot();
    s.click('next'); // box 2 is free
    s.key('Enter');
    expect(s.state()).toMatchObject({ view: 'aisle', box: 2 });
    s.click('prev');
    s.key('Enter');
    expect(s.state()).toMatchObject({ view: 'close', box: 1 });
  });

  it('Enter whose target is a button is left to the button (no second press of it)', async () => {
    const s = open({ stable: stableSave({ selectedBox: 1 }) });
    await s.boot();
    s.key('Enter', s.btn('prev'));
    expect(s.state().view).toBe('aisle');
    s.key('Enter', s.btn('next'));
    expect(s.state().view).toBe('aisle');
  });

  it('a language change updates the signs and the buttons', async () => {
    const s = open({ stable: fullSave() });
    await s.boot();
    expect(s.q('[data-box-sign="4"]').textContent).toBe('Cloud');
    expect(s.q('[data-box-sign="8"]').textContent).toBe('Luna');
    expect(s.btn('back').textContent).toContain('Back');
    setLang('de');
    expect(s.q('[data-box-sign="4"]').textContent).toBe('Wolke');
    expect(s.q('[data-box-sign="1"]').textContent).toBe('Blitz');
    expect(s.btn('back').textContent).toContain('Zurück');
  });

  it('German labels from the start: back in the aisle, ride and pet in the close view, title in the editor', async () => {
    const s = open({ stable: singleSave(), lang: 'de' });
    await s.boot();
    expect(s.btn('back').textContent).toContain('Zurück');
    s.key('Enter');
    expect(s.btn('ride').textContent).toContain('Reiten');
    expect(s.btn('pet').textContent).toContain('Streicheln');
    s.click('looks');
    expect(s.q('.editor-title').textContent).toMatch(/Aussehen|Name/);
  });
});

describe('the close view', () => {
  it('shows the name and the needs it shows, and has the front off in the scene call', async () => {
    const s = open({ stable: stableSave({ selectedBox: 1 }) });
    await s.boot();
    s.key('Enter');
    expect(s.state().view).toBe('close');
    expect(s.q('[data-field="stableName"]').textContent).toBe('Blitz');
    expect(s.qa('.stable-needs [data-need]')).toHaveLength(s.info().shown[0].length);
    expect(s.scene.setFocus).toHaveBeenLastCalledWith(1, 'close', expect.anything());
    s.click('back');
    expect(s.state().view).toBe('aisle');
    expect(s.scene.setFocus).toHaveBeenLastCalledWith(1, 'aisle', expect.anything());
  });

  it('no symbol for a horse without needs', async () => {
    const s = open({ stable: singleSave() });
    await s.boot();
    s.key('Enter');
    expect(s.qa('.stable-needs [data-need]')).toHaveLength(0);
  });

  it('the arrows go to the next horse and the name follows', async () => {
    const s = open({ stable: stableSave({ selectedBox: 1 }) });
    await s.boot();
    s.key('Enter');
    expect(s.btn('prev').getAttribute('aria-disabled')).toBe('true');
    s.click('next');
    expect(s.state()).toMatchObject({ view: 'close', box: 3 });
    expect(s.q('[data-field="stableName"]').textContent).toBe('Sturm');
    s.key('ArrowRight');
    expect(s.state().box).toBe(4);
    expect(s.btn('next').getAttribute('aria-disabled')).toBe('true');
    s.key('ArrowLeft');
    expect(s.state().box).toBe(3);
  });

  it('with a single horse both arrows are greyed out', async () => {
    const s = open({ stable: singleSave() });
    await s.boot();
    s.key('Enter');
    expect(s.btn('prev').getAttribute('aria-disabled')).toBe('true');
    expect(s.btn('next').getAttribute('aria-disabled')).toBe('true');
  });

  it('the hand is held after changing the horse', async () => {
    const s = open({ stable: stableSave({ selectedBox: 1 }) });
    await s.boot();
    s.key('Enter');
    s.click('next');
    expect(s.state()).toMatchObject({ box: 3, held: 'hand' });
  });

  it('an unavailable selection is greyed out and opens nothing', async () => {
    const s = open({ stable: singleSave() });
    await s.boot();
    s.key('Enter');
    for (const name of ['feed', 'groom', 'box', 'afterRide']) {
      s.info().unavailable(name);
      expect(s.btn(name).getAttribute('aria-disabled'), name).toBe('true');
      s.click(name);
      expect(s.state(), name).toMatchObject({ view: 'close', selection: null, run: null });
    }
  });
});

describe('petting', () => {
  it('every press pets once at once, and the bubble is placed before it shows', async () => {
    const s = open({ stable: singleSave() });
    await s.boot();
    s.key('Enter');
    expect(s.state().held).toBe('hand');
    expect(s.q('.stable-bubble').hidden).toBe(true);
    s.click('pet');
    // no frame has run: the hand and the sound start with the press, the bubble has its place
    expect(s.audio.sfx.snort).toHaveBeenCalledTimes(1);
    expect(s.info().ghostBusy).toBe(true);
    const bubble = s.q('.stable-bubble');
    expect(bubble.hidden).toBe(false);
    expect(bubble.style.left).not.toBe('');
    expect(bubble.style.top).not.toBe('');
    s.click('pet');
    s.click('pet');
    expect(s.audio.sfx.snort).toHaveBeenCalledTimes(3);
  });
});

describe('grooming: what the stage asks the scene', () => {
  it('passes the open spots of the held tool on (the far front leg behind the clean near one)', async () => {
    const grooming = freshGrooming();
    for (const tool of TOOLS) {
      for (const spot of Object.keys(grooming[tool])) grooming[tool][spot] = 3;
    }
    grooming.dandy.legFR = 1;
    const save = singleSave();
    save.horses[1] = { ...save.horses[1], needs: { ...save.horses[1].needs, grooming } };
    const s = open({ stable: save });
    await s.boot();
    s.key('Enter');
    s.click('groom');
    s.click('dandy');
    expect(s.state().held).toBe('dandy');
    const ray = { origin: { x: 0, y: 1, z: 3 }, direction: { x: 0, y: 0, z: -1 } };
    s.scene.rayAt.mockReturnValue(ray);
    // the press is on the horse (a press on free space would turn the view instead)
    s.scene.pick.mockImplementation((_ray, filter) =>
      filter === 'horse' ? { kind: 'horse', box: 1 } : null,
    );
    const stage = s.q('.stable-stage');
    stage.getBoundingClientRect = () => ({
      left: 0,
      top: 0,
      width: 568,
      height: 320,
      right: 568,
      bottom: 320,
      x: 0,
      y: 0,
    });
    stage.setPointerCapture = () => {};
    stage.dispatchEvent(
      new PointerEvent('pointerdown', {
        bubbles: true,
        cancelable: true,
        pointerId: 1,
        pointerType: 'touch',
        isPrimary: true,
        button: 0,
        clientX: 100,
        clientY: 100,
      }),
    );
    expect(s.scene.pick).toHaveBeenCalledWith(ray, 'spot', { tool: 'dandy', open: ['legFR'] });
  });
});

describe('walking round the horse while grooming (STA-031)', () => {
  const RAY = { origin: { x: 0, y: 1, z: 3 }, direction: { x: 0, y: 0, z: -1 } };
  async function inGroom({ onHorse = false } = {}) {
    const s = open({ stable: singleSave() });
    await s.boot();
    s.key('Enter');
    s.click('groom');
    s.scene.rayAt.mockReturnValue(RAY);
    s.scene.pick.mockImplementation((_ray, filter) =>
      onHorse && filter === 'horse' ? { kind: 'horse', box: 1 } : null,
    );
    const stage = s.q('.stable-stage');
    stage.getBoundingClientRect = () => ({
      left: 0,
      top: 0,
      width: 1024,
      height: 768,
      right: 1024,
      bottom: 768,
      x: 0,
      y: 0,
    });
    stage.setPointerCapture = () => {};
    const send = (type, x, y) =>
      stage.dispatchEvent(
        new PointerEvent(type, {
          bubbles: true,
          cancelable: true,
          pointerId: 1,
          pointerType: 'touch',
          isPrimary: true,
          button: 0,
          clientX: x,
          clientY: y,
        }),
      );
    s.scene.setOrbit.mockClear();
    return { s, send };
  }

  it('opening the groom selection starts on the aisle side, and the turn buttons show', async () => {
    const { s } = await inGroom();
    expect(s.scene.setOrbit).not.toHaveBeenCalledWith(expect.anything(), { animate: true });
    expect(s.btn('orbitLeft').hidden).toBe(false);
    expect(s.btn('orbitRight').hidden).toBe(false);
    expect(s.btn('prev').hidden).toBe(true);
  });

  it('the turn buttons go to the next view direction from where the camera is now', async () => {
    const { s } = await inGroom();
    s.click('orbitLeft');
    expect(s.scene.setOrbit).toHaveBeenLastCalledWith(Math.PI / 2, { animate: true });
    s.scene.orbitYaw.mockReturnValue(Math.PI / 2);
    s.click('orbitLeft');
    expect(s.scene.setOrbit).toHaveBeenLastCalledWith(Math.PI, { animate: true });
    s.scene.orbitYaw.mockReturnValue(0);
    s.click('orbitRight');
    expect(s.scene.setOrbit).toHaveBeenLastCalledWith(-Math.PI / 2, { animate: true });
  });

  it('the arrow keys turn the view while grooming and do not change the horse', async () => {
    const { s } = await inGroom();
    s.key('ArrowLeft');
    expect(s.scene.setOrbit).toHaveBeenLastCalledWith(Math.PI / 2, { animate: true });
    s.key('ArrowRight');
    expect(s.scene.setOrbit).toHaveBeenLastCalledWith(-Math.PI / 2, { animate: true });
    expect(s.state()).toMatchObject({ view: 'close', box: 1, selection: 'groom' });
  });

  it('a swipe on free space turns the view with the finger, a swipe to the left makes yaw grow', async () => {
    const { s, send } = await inGroom();
    send('pointerdown', 500, 300);
    send('pointermove', 400, 302); // past the minimum travel: the swipe is decided
    s.scene.setOrbit.mockClear();
    send('pointermove', 300, 304);
    const [yaw, options] = s.scene.setOrbit.mock.lastCall;
    expect(yaw).toBeGreaterThan(0);
    expect(options).toBeUndefined();
    send('pointerup', 300, 304);
    s.scene.setOrbit.mockClear();
    send('pointerdown', 300, 300);
    send('pointermove', 400, 301);
    send('pointermove', 520, 302);
    expect(s.scene.setOrbit.mock.lastCall[0]).toBeLessThan(0);
  });

  it('a swipe that the scene refuses (the camera glides) goes on from where it is when it takes it again', async () => {
    const { s, send } = await inGroom();
    send('pointerdown', 500, 300);
    send('pointermove', 400, 302); // the swipe is decided
    s.scene.setOrbit.mockReturnValue(false);
    send('pointermove', 300, 304); // refused: the finger has moved on without the view
    s.scene.setOrbit.mockReturnValue(true);
    s.scene.setOrbit.mockClear();
    send('pointermove', 290, 304);
    const resumed = s.scene.setOrbit.mock.lastCall[0];
    send('pointerup', 290, 304);
    // the same ten pixels of a swipe that was never refused
    send('pointerdown', 500, 300);
    send('pointermove', 400, 302);
    s.scene.setOrbit.mockClear();
    send('pointermove', 390, 304);
    expect(resumed).toBeCloseTo(s.scene.setOrbit.mock.lastCall[0], 9);
  });

  it('keeps the hint when the scene refuses the turn, and clears it when the turn is taken', async () => {
    const grooming = freshGrooming();
    for (const tool of TOOLS) {
      for (const spot of Object.keys(grooming[tool])) grooming[tool][spot] = 3;
    }
    // every spot is done but one on the far side: a tap on a done spot says "already clean" and shows the way on
    grooming.dandy.legFR = 1;
    const save = singleSave();
    save.horses[1] = { ...save.horses[1], needs: { ...save.horses[1].needs, grooming } };
    const s = open({ stable: save });
    await s.boot();
    s.key('Enter');
    s.click('groom');
    s.click('dandy');
    s.scene.orbitSpots = () => ({
      centre: { x: 0, z: 0 },
      spots: { legFL: { x: 0, y: 0.5, z: 1 }, legFR: { x: 0, y: 0.5, z: -1 } },
    });
    s.scene.spotPoints = () => ({ legFL: { x: 0, y: 0.5, z: 1 } });
    s.scene.rayAt.mockReturnValue(RAY);
    s.scene.pick.mockImplementation((_ray, filter) => {
      if (filter === 'horse') return { kind: 'horse', box: 1 };
      return { kind: 'spot', box: 1, spot: 'legFL', point: { x: 0, y: 0.5, z: 1 } };
    });
    const stage = s.q('.stable-stage');
    stage.getBoundingClientRect = () => ({
      left: 0,
      top: 0,
      width: 1024,
      height: 768,
      right: 1024,
      bottom: 768,
      x: 0,
      y: 0,
    });
    stage.setPointerCapture = () => {};
    const send = (type, x, y) =>
      stage.dispatchEvent(
        new PointerEvent(type, {
          bubbles: true,
          cancelable: true,
          pointerId: 1,
          pointerType: 'touch',
          isPrimary: true,
          button: 0,
          clientX: x,
          clientY: y,
        }),
      );
    send('pointerdown', 500, 300);
    send('pointerup', 500, 300);
    expect(s.info().hint).toBe(true);
    s.scene.setOrbit.mockReturnValue(false);
    s.click('orbitLeft');
    expect(s.info().hint).toBe(true);
    s.scene.setOrbit.mockReturnValue(true);
    s.click('orbitLeft');
    expect(s.info().hint).toBe(false);
  });

  it('a vertical swipe on free space turns nothing', async () => {
    const { s, send } = await inGroom();
    send('pointerdown', 500, 300);
    send('pointermove', 502, 400);
    send('pointermove', 504, 500);
    send('pointerup', 504, 500);
    expect(s.scene.setOrbit).not.toHaveBeenCalled();
  });

  it('a second finger during a swipe that turns the view does nothing (rule 40)', async () => {
    const { s, send } = await inGroom();
    const stage = s.q('.stable-stage');
    const second = (type, x, y) =>
      stage.dispatchEvent(
        new PointerEvent(type, {
          bubbles: true,
          cancelable: true,
          pointerId: 2,
          pointerType: 'touch',
          isPrimary: false,
          button: 0,
          clientX: x,
          clientY: y,
        }),
      );
    send('pointerdown', 500, 300);
    send('pointermove', 400, 302); // the swipe of the first finger is decided
    s.scene.setOrbit.mockClear();
    second('pointerdown', 200, 300);
    second('pointermove', 100, 302);
    second('pointermove', 20, 304);
    second('pointerup', 20, 304);
    expect(s.scene.setOrbit).not.toHaveBeenCalled();
    // the first finger goes on turning from where it was, as if the second had not been there
    send('pointermove', 300, 304);
    expect(s.scene.setOrbit).toHaveBeenCalledTimes(1);
    expect(s.scene.setOrbit.mock.lastCall[0]).toBeGreaterThan(0);
  });

  it('a press on the horse never turns the view (rule 40): it strokes', async () => {
    const { s, send } = await inGroom({ onHorse: true });
    send('pointerdown', 500, 300);
    send('pointermove', 400, 302);
    send('pointermove', 300, 304);
    send('pointerup', 300, 304);
    expect(s.scene.setOrbit).not.toHaveBeenCalled();
  });

  it('a swipe on free space makes no stroke, also when it ends over the horse', async () => {
    const { s, send } = await inGroom();
    send('pointerdown', 700, 300);
    send('pointermove', 600, 302);
    s.scene.pick.mockImplementation((_ray, filter) =>
      filter === 'horse' ? { kind: 'horse', box: 1 } : null,
    );
    send('pointermove', 400, 304);
    send('pointerup', 400, 304);
    const filters = s.scene.pick.mock.calls.map(([, filter]) => filter);
    expect(filters).not.toContain('spot');
    expect(s.scene.setOrbit).toHaveBeenCalled();
  });

  it('a press that stays under the minimum travel and a tap on free space turn nothing', async () => {
    const { s, send } = await inGroom();
    send('pointerdown', 500, 300);
    send('pointermove', 520, 301);
    send('pointerup', 520, 301);
    send('pointerdown', 500, 300);
    send('pointerup', 500, 300);
    expect(s.scene.setOrbit).not.toHaveBeenCalled();
  });

  it('a drag that begins on a tool button stays the drag of the tool, never a turn', async () => {
    const { s, send } = await inGroom();
    const tool = s.btn('dandy');
    tool.setPointerCapture = () => {};
    tool.dispatchEvent(
      new PointerEvent('pointerdown', {
        bubbles: true,
        cancelable: true,
        pointerId: 1,
        pointerType: 'touch',
        isPrimary: true,
        button: 0,
        clientX: 900,
        clientY: 700,
      }),
    );
    expect(s.state().held).toBe('dandy');
    send('pointermove', 700, 600);
    send('pointermove', 400, 590);
    send('pointerup', 400, 590);
    expect(s.scene.setOrbit).not.toHaveBeenCalled();
  });

  it('the arrow keys do nothing to the view in the other selections', async () => {
    const s = open({ stable: singleSave() });
    await s.boot();
    s.key('Enter');
    s.click('feed');
    s.scene.setOrbit.mockClear();
    s.key('ArrowLeft');
    s.key('ArrowRight');
    expect(s.scene.setOrbit).not.toHaveBeenCalled();
    expect(s.state()).toMatchObject({ view: 'close', selection: 'feed' });
  });

  it('outside the groom selection a swipe on free space turns nothing', async () => {
    const { s, send } = await inGroom();
    s.click('back');
    s.scene.setOrbit.mockClear();
    send('pointerdown', 500, 300);
    send('pointermove', 400, 302);
    send('pointermove', 300, 304);
    expect(s.scene.setOrbit).not.toHaveBeenCalled();
  });

  it('closing the selection glides the view back to the aisle side', async () => {
    const { s } = await inGroom();
    s.click('back');
    expect(s.scene.setOrbit).toHaveBeenLastCalledWith(0, { animate: true });
  });
});

describe('the appearance editor in the screen', () => {
  async function inEditor(options) {
    const s = open(options);
    await s.boot();
    s.key('Enter');
    s.click('looks');
    return s;
  }

  it('a language change reopens it in the new language, Escape leads back to the close view', async () => {
    const s = await inEditor({ stable: singleSave() });
    expect(s.state().view).toBe('editor');
    expect(s.q('.editor-title').textContent).toContain('Look');
    setLang('de');
    expect(s.q('.editor-title').textContent).toContain('Aussehen');
    s.key('Escape');
    expect(s.state().view).toBe('close');
    expect(s.btn('pet').textContent).toContain('Streicheln');
    expect(s.btn('back').textContent).toContain('Zurück');
  });

  it('name rules: 1 to 16 characters, trimmed; an invalid name keeps the last valid one', async () => {
    const s = await inEditor({ stable: singleSave() });
    const field = s.q('[data-field="horseName"]');
    const typeName = (value) => {
      field.value = value;
      field.dispatchEvent(new Event('input', { bubbles: true }));
    };
    const stored = () => s.store.get('stable').horses[1].name;
    typeName('  Donner ');
    expect(stored()).toBe('Donner');
    typeName('   ');
    typeName('X'.repeat(17));
    expect(stored()).toBe('Donner');
    typeName('Y'.repeat(16));
    expect(stored()).toBe('Y'.repeat(16));
  });

  it('the editor frames the animal from the distance of a horse, the close view by its own size (D2)', async () => {
    const s = open({ stable: stableSave({ selectedBox: 1 }) });
    await s.boot();
    s.key('Enter');
    expect(s.scene.setFocus.mock.lastCall[2].cameraSize).toBeUndefined();
    s.click('looks');
    expect(s.state().view).toBe('editor');
    expect(s.scene.setFocus.mock.lastCall[2].cameraSize).toBe('horse');
  });

  it('a rename in the editor shows on the box sign after going back to the aisle', async () => {
    const s = await inEditor({ stable: singleSave() });
    const before = s.q('[data-box-sign="1"]').textContent;
    const field = s.q('[data-field="horseName"]');
    field.value = 'Donner';
    field.dispatchEvent(new Event('input', { bubbles: true }));
    s.key('Escape');
    s.key('Escape');
    expect(s.state().view).toBe('aisle');
    expect(before).not.toBe('Donner');
    expect(s.q('[data-box-sign="1"]').textContent).toBe('Donner');
  });

  it('arrows and Enter in the name field stay in the field, Escape leaves the editor', async () => {
    const s = await inEditor({ stable: singleSave() });
    const field = s.q('[data-field="horseName"]');
    s.key('ArrowLeft', field);
    s.key('ArrowRight', field);
    s.key('Enter', field);
    expect(s.state()).toMatchObject({ view: 'editor', box: 1 });
    s.key('Escape', field);
    expect(s.state().view).toBe('close');
  });
});

describe('the ways back', () => {
  it('by the buttons: editor, close view, aisle, then the riding ground and the menu', async () => {
    const s = open({ stable: singleSave() });
    await s.boot();
    s.key('Enter');
    s.click('looks');
    expect(s.state().view).toBe('editor');
    s.click('editorBack');
    expect(s.state().view).toBe('close');
    s.click('back');
    expect(s.state().view).toBe('aisle');
    s.click('back');
    expect(s.engine.useScene).toHaveBeenLastCalledWith('arena');
    expect(s.veil().hidden).toBe(false);
    expect(s.app.go).not.toHaveBeenCalled();
    s.engine.settle('arena');
    await flush();
    expect(s.app.go).toHaveBeenCalledWith('menu');
  });

  it('by Escape on the page, the same way', async () => {
    const s = open({ stable: singleSave() });
    await s.boot();
    s.key('Enter');
    s.click('looks');
    s.key('Escape');
    expect(s.state().view).toBe('close');
    s.key('Escape');
    expect(s.state().view).toBe('aisle');
    s.key('Escape');
    expect(s.engine.useScene).toHaveBeenLastCalledWith('arena');
    s.engine.settle('arena');
    await flush();
    expect(s.app.go).toHaveBeenCalledWith('menu');
  });

  it('back from the aisle raises the veil before the arena is requested and goes after it', async () => {
    const s = open({ stable: singleSave() });
    await s.boot();
    expect(s.veil().hidden).toBe(true);
    s.click('back');
    expect(s.veil().hidden).toBe(false);
    expect(s.app.go).not.toHaveBeenCalled();
    s.engine.settle('arena');
    await flush();
    expect(s.app.go).toHaveBeenCalledWith('menu');
  });

  it('destroy without leaving requests the riding ground', async () => {
    const s = setup({ stable: singleSave() });
    await s.boot();
    s.engine.useScene.mockClear();
    s.screen.destroy();
    expect(s.engine.useScene).toHaveBeenCalledWith('arena');
  });

  it('the ride choice opens with only Back; Back and Escape return to the same horse', async () => {
    const s = open({ stable: stableSave({ selectedBox: 3 }) });
    await s.boot();
    s.key('Enter');
    expect(s.state()).toMatchObject({ view: 'close', box: 3 });
    s.click('ride');
    expect(s.state().view).toBe('rideChoice');
    const own = [
      'back',
      'prev',
      'next',
      'feed',
      'groom',
      'pet',
      'box',
      'afterRide',
      'looks',
      'ride',
    ];
    expect(
      s
        .info()
        .buttons.map((b) => b.id)
        .filter((id) => own.includes(id)),
    ).toEqual(['back']);
    s.click('back');
    expect(s.state()).toMatchObject({ view: 'close', box: 3 });
    s.click('ride');
    s.key('Escape');
    expect(s.state()).toMatchObject({ view: 'close', box: 3 });
  });
});

describe('getting ready and the gate of the arena (STA-030)', () => {
  /** A tap on the horse at the stage (the scene hits the horse). */
  function tapHorse(s) {
    s.scene.rayAt.mockReturnValue({
      origin: { x: 0, y: 1, z: 3 },
      direction: { x: 0, y: 0, z: -1 },
    });
    s.scene.pick.mockReturnValue({ kind: 'horse', box: 1, point: { x: 0, y: 1, z: 0 } });
    const stage = s.q('.stable-stage');
    stage.getBoundingClientRect = () => ({
      left: 0,
      top: 0,
      width: 568,
      height: 320,
      right: 568,
      bottom: 320,
      x: 0,
      y: 0,
    });
    stage.setPointerCapture = () => {};
    stage.releasePointerCapture = () => {};
    const init = {
      bubbles: true,
      cancelable: true,
      pointerId: 1,
      pointerType: 'mouse',
      isPrimary: true,
      button: 0,
      clientX: 100,
      clientY: 100,
    };
    stage.dispatchEvent(new PointerEvent('pointerdown', init));
    stage.dispatchEvent(new PointerEvent('pointerup', init));
  }

  async function atTheLead(services = {}) {
    const s = open({ stable: singleSave(), services });
    await s.boot();
    s.key('Enter');
    s.click('ride');
    s.click('rideFree');
    expect(s.state()).toMatchObject({ view: 'tackUp', mode: 'free' });
    s.click('halter');
    tapHorse(s);
    expect(s.state().tack).toEqual({ halter: true, saddle: false });
    s.click('saddle');
    tapHorse(s);
    expect(s.state()).toMatchObject({ view: 'leadOut', tack: { halter: true, saddle: true } });
    return s;
  }

  it('the choice only opens getting ready; each piece goes on by a tap on its button and a tap on the horse', async () => {
    const s = await atTheLead();
    expect(s.scene.play).toHaveBeenCalledWith('halterOn', 1);
    expect(s.scene.play).toHaveBeenCalledWith('saddleUp', 1, { bridle: false });
    expect(s.info().buttons.map((b) => b.id)).toContain('skip');
  });

  it('"Next" raises the veil at the gate, requests the arena and then leaves; Back and Escape no longer act', async () => {
    const s = await atTheLead();
    s.engine.useScene.mockClear();
    s.click('skip');
    expect(s.veil().hidden).toBe(false);
    expect(s.engine.useScene).toHaveBeenCalledWith('arena');
    expect(s.app.go).not.toHaveBeenCalled();
    s.key('Escape');
    s.click('back');
    expect(s.state().view).toBe('leadOut');
    s.engine.settle('arena');
    await flush();
    expect(s.app.go).toHaveBeenCalledTimes(1);
  });

  it('a loss and restore while the veil waits for the arena: the chosen mode starts, nothing is put back on', async () => {
    const rideOrigin = { leftStable: vi.fn() };
    const s = await atTheLead();
    s.app.services = { rideOrigin };
    const horse = s.scene.horse();
    s.engine.useScene.mockClear();
    s.click('skip');
    expect(s.engine.useScene).toHaveBeenCalledTimes(1);
    s.engine.loseContext();
    s.engine.restoreContext();
    s.engine.settle('arena');
    await flush();
    expect(s.app.go).toHaveBeenCalledTimes(1);
    expect(s.app.go).toHaveBeenCalledWith('ride', { mode: 'free' });
    expect(horse.setTack).not.toHaveBeenCalledWith(1);
    expect(horse.setTack).not.toHaveBeenCalledWith(1, expect.anything());
    expect(horse.setTack).toHaveBeenLastCalledWith(0);
    expect(rideOrigin.leftStable).toHaveBeenCalledTimes(1);
    expect(s.engine.useScene).toHaveBeenCalledTimes(1);
  });

  it('Back while getting ready returns to the close view of the same horse with everything off', async () => {
    const s = open({ stable: singleSave() });
    await s.boot();
    s.key('Enter');
    s.click('ride');
    s.click('rideCourse');
    s.click('halter');
    tapHorse(s);
    s.click('back');
    expect(s.state()).toMatchObject({ view: 'close', box: 1 });
    expect(s.scene.horse().setTack).toHaveBeenLastCalledWith(0);
    expect(s.scene.horse().setHalter).toBeUndefined();
  });
});

describe('the tips opened from the close view', () => {
  it('keep the close camera: no change to the aisle camera behind the veil and back', async () => {
    const s = open({ stable: singleSave() });
    await s.boot();
    s.key('Enter');
    expect(s.state().view).toBe('close');
    s.scene.setFocus.mockClear();
    s.click('help');
    expect(s.state().view).toBe('help');
    expect(s.scene.setFocus.mock.calls.map((call) => call[1])).not.toContain('aisle');
    expect(s.scene.setFocus).toHaveBeenLastCalledWith(1, 'close', expect.anything());
    s.q('[data-action="help-done"]').click();
    expect(s.state().view).toBe('close');
    expect(s.scene.setFocus.mock.calls.map((call) => call[1])).not.toContain('aisle');
  });

  it('from the aisle they keep the aisle camera', async () => {
    const s = open({ stable: singleSave() });
    await s.boot();
    s.scene.setFocus.mockClear();
    s.click('help');
    expect(s.state().view).toBe('help');
    expect(s.scene.setFocus.mock.calls.map((call) => call[1])).not.toContain('close');
  });
});

describe('the facts of an entry (test hook)', () => {
  it('stay in force until the next entry, not only for the first step', async () => {
    const s = open({ stable: stableSave({ selectedBox: 1 }) });
    await s.boot();
    expect(s.info().restart('menu', { selectedBox: 1, occupied: [1] })).toBe(true);
    s.key('Enter');
    expect(s.state()).toMatchObject({ view: 'close', box: 1 });
    // the stored horses are in boxes 1, 3 and 4, the entry said only box 1
    s.key('ArrowRight');
    expect(s.state()).toMatchObject({ view: 'close', box: 1 });
    // a new entry without facts goes back to the stored ones
    expect(s.info().restart('menu')).toBe(true);
    s.key('Enter');
    s.key('ArrowRight');
    expect(s.state()).toMatchObject({ view: 'close', box: 3 });
  });
});

describe('the move-in', () => {
  it('a met condition with a free box moves a horse in with the defaults and opens the editor', async () => {
    const save = { ...singleSave(), metBoxes: [2] };
    const s = open({ stable: save });
    await s.boot();
    expect(s.info().restart('menu', { pending: [2] })).toBe(true);
    expect(s.state().view).toBe('moveIn');
    expect(s.scene.play).toHaveBeenCalledWith('moveIn', 2, expect.anything());
    // the walk ends, then the satisfied reaction runs through its movement (frames)
    s.scene.play.mock.results.at(-1).value.finish();
    await flush();
    for (let i = 0; i < 5; i++) s.engine.frame(1);
    expect(s.state().view).toBe('editor');
    const boxes = s
      .info()
      .boxes.filter((b) => b.horse)
      .map((b) => b.box);
    expect(boxes).toEqual([1, 2]);
    const stored = s.store.get('stable').horses[2];
    expect(stored).toMatchObject({ size: 'pony', coat: 'palomino', marking: 'blaze' });
    expect(s.q('[data-field="horseName"]').value).toBe('Sunny');
  });
});

describe('a move-in that becomes pending while the stable is open', () => {
  it('is not lost: it starts when the player leaves the close view (also after a forced entry)', async () => {
    const s = open({ stable: singleSave() });
    await s.boot();
    // the entry forces facts; `pending` is for the entry only, later events read the save again
    expect(s.info().restart('menu', { selectedBox: 1, occupied: [1], pending: [] })).toBe(true);
    s.key('Enter');
    expect(s.state()).toMatchObject({ view: 'close', box: 1 });
    s.store.update('stable', (stable) => ({ ...stable, metBoxes: [2] }));
    s.click('back');
    expect(s.state()).toMatchObject({ view: 'moveIn', box: 2 });
    expect(s.scene.play).toHaveBeenCalledWith('moveIn', 2, expect.anything());
  });
});

describe('the sound of the frame and the graphics level', () => {
  it('shows the level of the engine and never writes the settings', async () => {
    const s = open({ stable: singleSave() });
    const before = s.store.get('settings');
    await s.boot();
    expect(s.info().level).toBe('medium');
    s.engine.level = 'low';
    s.engine.loseContext();
    s.engine.restoreContext();
    expect(s.info().level).toBe('low');
    expect(s.store.get('settings')).toEqual(before);
  });

  it('marks rendering when the stable is ready and releases it on destroy', async () => {
    const lease = { frame: vi.fn(), release: vi.fn() };
    const crashGuard = { markRendering: vi.fn(() => lease) };
    const s = setup({ stable: singleSave(), services: { crashGuard } });
    expect(crashGuard.markRendering).not.toHaveBeenCalled();
    await s.boot();
    expect(crashGuard.markRendering).toHaveBeenCalledWith({ level: 'medium', auto: true });
    expect(lease.frame).toHaveBeenCalled();
    s.screen.destroy();
    expect(lease.release).toHaveBeenCalledTimes(1);
  });
});

describe('a lost 3D picture', () => {
  it('shows the note, hides the veil, and the restore keeps view and box', async () => {
    const s = open({ stable: stableSave({ selectedBox: 3 }) });
    await s.boot();
    s.key('Enter');
    expect(s.state()).toMatchObject({ view: 'close', box: 3 });
    s.engine.loseContext();
    expect(s.lostOverlay().hidden).toBe(false);
    expect(s.q('[data-note="graphics-lost"]').hidden).toBe(false);
    expect(s.info().lost).toBe(true);
    expect(s.veil().hidden).toBe(true);
    // keys and buttons do nothing while the picture is gone
    s.key('Escape');
    s.click('back');
    s.key('ArrowRight');
    expect(s.state()).toMatchObject({ view: 'close', box: 3 });
    s.engine.restoreContext();
    expect(s.lostOverlay().hidden).toBe(true);
    expect(s.state()).toMatchObject({ view: 'close', box: 3 });
    expect(s.info().lost).toBe(false);
  });

  it('the buttons of the fixed files (editor back) do nothing under the veil or after a loss', async () => {
    const s = open({ stable: singleSave() });
    await s.boot();
    s.key('Enter');
    s.click('looks');
    expect(s.state().view).toBe('editor');
    const hudLocked = () => s.q('.stable-hud').hasAttribute('inert');
    expect(hudLocked()).toBe(false);
    s.engine.loseContext();
    expect(hudLocked()).toBe(true);
    s.click('editorBack');
    s.btn('editorBack').dispatchEvent(
      new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }),
    );
    expect(s.state().view).toBe('editor');
    s.engine.restoreContext();
    expect(hudLocked()).toBe(false);
    s.click('editorBack');
    expect(s.state().view).toBe('close');
  });

  it('without a return the reload button shows after 8 seconds and the veil does not hang', async () => {
    const s = open({ stable: singleSave() });
    await s.boot();
    vi.useFakeTimers();
    s.engine.loseContext();
    expect(s.reload().hidden).toBe(true);
    vi.advanceTimersByTime(7000);
    expect(s.reload().hidden).toBe(true);
    vi.advanceTimersByTime(1500);
    expect(s.reload().hidden).toBe(false);
    expect(s.veil().hidden).toBe(true);
  });

  it('adds the hint to lower the graphics only when the engine hands it out', async () => {
    const withHint = open({ stable: singleSave() });
    await withHint.boot();
    withHint.engine.takeGraphicsHint.mockReturnValue(true);
    const before = withHint.store.get('settings');
    withHint.engine.loseContext();
    expect(withHint.q('[data-note="graphics-hint"]').hidden).toBe(false);
    expect(withHint.store.get('settings')).toEqual(before);
    document.body.replaceChildren();
    const without = open({ stable: singleSave() });
    await without.boot();
    without.engine.loseContext();
    expect(without.q('[data-note="graphics-hint"]').hidden).toBe(true);
  });

  it('a loss while the stable loads shows the note, not the veil; after the return the aisle shows', async () => {
    const s = open({ stable: singleSave() });
    expect(s.veil().hidden).toBe(false);
    s.engine.loseContext();
    expect(s.lostOverlay().hidden).toBe(false);
    expect(s.veil().hidden).toBe(true);
    s.engine.restoreContext();
    expect(s.veil().hidden).toBe(false); // loading goes on
    await s.boot();
    expect(s.state().view).toBe('aisle');
    expect(s.veil().hidden).toBe(true);
    expect(s.info().veil).toBe(false);
  });

  it('the stable fails to load: reload note, and a late restore keeps it', async () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    const s = open({ stable: singleSave() });
    s.engine.settle('stable', 'reject', new Error('gone'));
    await flush();
    expect(error).toHaveBeenCalledWith('The stable could not be loaded', expect.any(Error));
    expect(s.reload().hidden).toBe(false);
    expect(s.veil().hidden).toBe(true);
    s.engine.loseContext();
    s.engine.restoreContext();
    expect(s.reload().hidden).toBe(false);
    expect(s.veil().hidden).toBe(true);
    expect(s.app.go).not.toHaveBeenCalled();
  });

  it('a loss while leaving shows the note, and after the restore the menu comes', async () => {
    const s = open({ stable: singleSave() });
    await s.boot();
    s.click('back');
    expect(s.engine.pending('arena')).toBe(true);
    s.engine.loseContext();
    expect(s.lostOverlay().hidden).toBe(false);
    expect(s.veil().hidden).toBe(true);
    s.engine.restoreContext();
    s.engine.settle('arena');
    await flush();
    expect(s.app.go).toHaveBeenCalledWith('menu');
    expect(s.reload().hidden).toBe(true);
  });

  it('the riding ground fails while leaving: reload note, a late restore keeps it', async () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    const s = open({ stable: singleSave() });
    await s.boot();
    s.click('back');
    s.engine.settle('arena', 'reject', new Error('gone'));
    await flush();
    expect(error).toHaveBeenCalledWith('The riding ground could not be loaded', expect.any(Error));
    expect(s.reload().hidden).toBe(false);
    expect(s.veil().hidden).toBe(true);
    s.engine.loseContext();
    s.engine.restoreContext();
    expect(s.reload().hidden).toBe(false);
    expect(s.app.go).not.toHaveBeenCalled();
  });
});

describe('the pasture (STA-033b)', () => {
  /** Boxes 1 (Blitz), 3 (Sturm) and 4 stand in their boxes; `outside` lists the boxes that are on the pasture. */
  const pastureSave = ({ outside = [], selectedBox = 3 } = {}) => {
    const save = stableSave({ selectedBox });
    for (const box of outside) save.horses[box] = { ...save.horses[box], place: 'pasture' };
    return save;
  };
  const placeOf = (s, box) => s.store.get('stable').horses[box].place;

  it('leads a horse out from the close view: save at the start, then the pasture view behind a blink', async () => {
    const s = open({ stable: pastureSave() });
    await s.boot();
    s.key('Enter');
    s.click('toPasture');
    expect(s.state()).toMatchObject({ view: 'close', run: 'turnOut' });
    expect(s.scene.paddockPass).toHaveBeenCalledWith('out', 3);
    expect(placeOf(s, 3)).toBe('pasture');
    expect(s.info().outside).toEqual([3]);
    // no second pass and no auto change while it runs
    s.scene.passes[0].finish();
    await flush();
    expect(s.state()).toMatchObject({ view: 'pasture', run: null, box: 3 });
    expect(s.scene.setPastureView).toHaveBeenLastCalledWith(
      true,
      expect.objectContaining({ veil: true }),
    );
    expect(s.info().pastureButtons).toEqual([{ box: 3, status: 'idle' }]);
  });

  it('settles a horse that goes out when "Back" comes: the aisle in front of the empty box', async () => {
    const s = open({ stable: pastureSave() });
    await s.boot();
    s.key('Enter');
    s.click('toPasture');
    s.click('back');
    expect(s.state()).toMatchObject({ view: 'aisle', box: 3, run: null });
    expect(s.scene.settlePasses).toHaveBeenCalled();
    expect(placeOf(s, 3)).toBe('pasture');
    expect(s.info().passes).toEqual([]);
    // the horse is outside: "Bring in" is there, the close view does not open
    expect(s.btn('bringIn')).not.toBeNull();
    s.key('Enter');
    expect(s.state()).toMatchObject({ view: 'aisle', run: 'bringIn' });
  });

  it('brings a horse in at the empty box and opens the close view afterwards', async () => {
    const s = open({ stable: pastureSave({ outside: [3] }) });
    await s.boot();
    expect(s.state()).toMatchObject({ view: 'aisle', box: 3 });
    s.click('bringIn');
    expect(s.scene.paddockPass).toHaveBeenCalledWith('in', 3);
    expect(placeOf(s, 3)).toBe('box');
    expect(s.state()).toMatchObject({ view: 'aisle', run: 'bringIn' });
    s.scene.passes[0].finish();
    await flush();
    expect(s.state()).toMatchObject({ view: 'close', box: 3, run: null });
  });

  it('shows the pasture view from the aisle and leaves it back to the aisle in front of the box', async () => {
    const s = open({ stable: pastureSave({ outside: [4] }) });
    await s.boot();
    s.click('pastureOpen');
    expect(s.state()).toMatchObject({ view: 'pasture', box: 3 });
    expect(s.scene.setPastureView).toHaveBeenLastCalledWith(
      true,
      expect.objectContaining({ veil: false }),
    );
    expect(s.info().pastureButtons).toEqual([{ box: 4, status: 'idle' }]);
    s.key('Escape');
    expect(s.state()).toMatchObject({ view: 'aisle', box: 3 });
    expect(s.scene.setPastureView).toHaveBeenLastCalledWith(false);
  });

  it('brings horses in one after the other in the order of the taps; a second tap does nothing', async () => {
    const s = open({ stable: pastureSave({ outside: [1, 3, 4], selectedBox: 4 }) });
    await s.boot();
    s.click('pastureOpen');
    s.click('pastureHorse3');
    s.click('pastureHorse1');
    s.click('pastureHorse3');
    s.click('pastureHorse1');
    expect(s.info().pastureButtons).toEqual([
      { box: 1, status: 'waiting' },
      { box: 3, status: 'coming' },
      { box: 4, status: 'idle' },
    ]);
    expect(s.scene.paddockPass).toHaveBeenCalledTimes(1);
    expect(s.state().bring).toEqual({ current: 3, queue: [1] });
    s.scene.passes[0].finish();
    await flush();
    expect(s.scene.paddockPass).toHaveBeenLastCalledWith('in', 1);
    expect(s.state()).toMatchObject({ view: 'pasture' });
    expect(s.info().pastureButtons.map((b) => b.status)).toEqual(['coming', 'idle']);
    s.scene.passes[0].finish();
    await flush();
    expect(s.state()).toMatchObject({ view: 'pasture', bring: { current: null, queue: [] } });
    expect(s.info().pastureButtons).toEqual([{ box: 4, status: 'idle' }]);
  });

  it('puts all horses in their boxes on "Back" during the bringing in and leads to the aisle', async () => {
    const s = open({ stable: pastureSave({ outside: [1, 3, 4], selectedBox: 4 }) });
    await s.boot();
    s.click('pastureOpen');
    s.click('pastureHorse3');
    s.click('pastureHorse1');
    s.click('back');
    expect(s.state()).toMatchObject({ view: 'aisle', box: 4, bring: null });
    expect([1, 3, 4].map((box) => placeOf(s, box))).toEqual(['box', 'box', 'pasture']);
    expect(s.info().passes).toEqual([]);
    await flush();
    // the settled passes end nothing more in the flow
    expect(s.state()).toMatchObject({ view: 'aisle', run: null });
    expect(s.scene.paddockPass).toHaveBeenCalledTimes(1);
  });

  it('settles the horses when the picture is lost in the pasture view and keeps the view', async () => {
    const s = open({ stable: pastureSave({ outside: [1, 3], selectedBox: 4 }) });
    await s.boot();
    s.click('pastureOpen');
    s.click('pastureHorse3');
    s.click('pastureHorse1');
    s.engine.loseContext();
    expect(s.state()).toMatchObject({ view: 'pasture', bring: { current: null, queue: [] } });
    expect([1, 3].map((box) => placeOf(s, box))).toEqual(['box', 'box']);
    s.engine.restoreContext();
    expect(s.state().view).toBe('pasture');
  });

  it('settles the queue when the picture is lost while the tips cover the pasture view', async () => {
    const s = open({ stable: pastureSave({ outside: [1, 3], selectedBox: 4 }) });
    await s.boot();
    s.click('pastureOpen');
    s.click('pastureHorse3');
    s.click('pastureHorse1');
    s.click('help');
    expect(s.state().view).toBe('help');
    s.engine.loseContext();
    expect([1, 3].map((box) => placeOf(s, box))).toEqual(['box', 'box']);
    s.engine.restoreContext();
    s.q('[data-action="help-done"]').click();
    expect(s.state()).toMatchObject({ view: 'pasture', bring: { current: null, queue: [] } });
    expect(s.info().pastureButtons).toEqual([]);
  });

  it('skips the horses that are outside with the arrows of the close view', async () => {
    const save = fullSave();
    save.horses[3] = { ...save.horses[3], place: 'pasture' };
    save.selectedBox = 2;
    const s = open({ stable: save });
    await s.boot();
    s.key('Enter');
    expect(s.state()).toMatchObject({ view: 'close', box: 2 });
    s.key('ArrowRight');
    expect(s.state()).toMatchObject({ view: 'close', box: 4 });
  });

  describe('the stable time', () => {
    const FRAME = 0.25;
    const run = (s, seconds) => {
      for (let i = 0; i < Math.round(seconds / FRAME); i += 1) s.engine.frame(FRAME);
    };

    it('lets a horse out by itself after the beat, never the horse of the focus, and saves at once', async () => {
      const s = open({ stable: pastureSave({ selectedBox: 3 }), rng: () => 0 });
      await s.boot();
      run(s, 14);
      expect(s.scene.paddockPass).not.toHaveBeenCalled();
      run(s, 2);
      expect(s.scene.paddockPass).toHaveBeenCalledTimes(1);
      const [kind, box] = s.scene.paddockPass.mock.calls[0];
      expect(kind).toBe('out');
      expect([1, 4]).toContain(box);
      expect(placeOf(s, box)).toBe('pasture');
      expect(placeOf(s, 3)).toBe('box');
      // the state of the flow does not change: it is not a run of the child
      expect(s.state()).toMatchObject({ view: 'aisle', run: null });
    });

    it('stands while a pass runs and in a run of the child', async () => {
      const s = open({ stable: pastureSave({ selectedBox: 3 }), rng: () => 0 });
      await s.boot();
      s.key('Enter');
      s.click('toPasture');
      run(s, 40);
      // only the pass of the child; nobody else was sent out meanwhile
      expect(s.scene.paddockPass).toHaveBeenCalledTimes(1);
    });

    it('stands while the tips are open', async () => {
      const s = open({ stable: pastureSave({ selectedBox: 3 }), rng: () => 0 });
      await s.boot();
      s.click('help');
      expect(s.state().view).toBe('help');
      run(s, 40);
      expect(s.scene.paddockPass).not.toHaveBeenCalled();
    });

    it('stands when the test hook switches it off', async () => {
      const s = open({
        stable: pastureSave({ selectedBox: 3 }),
        rng: () => 0,
        services: { stableTime: { off: true } },
      });
      await s.boot();
      run(s, 40);
      expect(s.scene.paddockPass).not.toHaveBeenCalled();
    });

    it('stands while the app is in the background', async () => {
      const s = open({ stable: pastureSave({ selectedBox: 3 }), rng: () => 0 });
      await s.boot();
      const hidden = vi.spyOn(document, 'visibilityState', 'get').mockReturnValue('hidden');
      run(s, 40);
      expect(s.scene.paddockPass).not.toHaveBeenCalled();
      hidden.mockReturnValue('visible');
      run(s, 16);
      expect(s.scene.paddockPass).toHaveBeenCalledTimes(1);
    });

    it('does not send out a horse that the child brought in during this visit', async () => {
      const s = open({ stable: pastureSave({ outside: [4], selectedBox: 4 }), rng: () => 0 });
      await s.boot();
      s.click('bringIn');
      s.scene.passes[0].finish();
      await flush();
      expect(s.state()).toMatchObject({ view: 'close', box: 4 });
      s.click('back');
      // the camera leaves box 4: only the pin protects the horse now (box 1 has open needs, box 3 is in focus)
      s.key('ArrowLeft');
      expect(s.state()).toMatchObject({ view: 'aisle', box: 3 });
      run(s, 40);
      expect(s.scene.paddockPass).toHaveBeenCalledTimes(1);
    });

    it('does not send out a horse that "Back" put into its box from the queue', async () => {
      const s = open({ stable: pastureSave({ outside: [3, 4], selectedBox: 1 }), rng: () => 0 });
      await s.boot();
      s.click('pastureOpen');
      s.click('pastureHorse4');
      s.click('pastureHorse3');
      s.click('back');
      expect(placeOf(s, 3)).toBe('box');
      run(s, 40);
      // box 1 is in focus with open needs: nobody is left for the stable time
      expect(s.scene.paddockPass).toHaveBeenCalledTimes(1);
    });

    it('starts the pass of the child only when the pass of the stable time has ended', async () => {
      const s = open({ stable: pastureSave({ outside: [1, 4], selectedBox: 3 }), rng: () => 0 });
      await s.boot();
      run(s, 16);
      expect(s.scene.paddockPass).toHaveBeenCalledTimes(1);
      expect(s.scene.paddockPass).toHaveBeenLastCalledWith('in', 1);
      s.click('pastureOpen');
      s.click('pastureHorse4');
      expect(s.scene.paddockPass).toHaveBeenCalledTimes(1);
      expect(s.info().passQueue).toEqual([4]);
      s.scene.passes[0].finish();
      await flush();
      expect(s.scene.paddockPass).toHaveBeenCalledTimes(2);
      expect(s.scene.paddockPass).toHaveBeenLastCalledWith('in', 4);
    });

    it('shows no close view and skips a box while its horse walks in by itself', async () => {
      const s = open({ stable: pastureSave({ outside: [1, 4], selectedBox: 3 }), rng: () => 0 });
      await s.boot();
      run(s, 16);
      expect(s.scene.paddockPass).toHaveBeenLastCalledWith('in', 1);
      s.key('ArrowLeft');
      s.key('ArrowLeft');
      expect(s.state()).toMatchObject({ view: 'aisle', box: 1 });
      s.key('Enter');
      expect(s.state().view).toBe('aisle');
      s.scene.passes[0].finish();
      await flush();
      s.key('Enter');
      expect(s.state()).toMatchObject({ view: 'close', box: 1 });
    });
  });
});
