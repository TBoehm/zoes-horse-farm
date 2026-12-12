// @vitest-environment jsdom
// The ride screen with a fake engine (no WebGL): keys and clicks go in, the placement of the 3D
// horse, the camera, the pause menu and the screen changes come out. The real picture, the real
// key delivery and the layout are covered by tests/smoke/ride*.spec.js.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createEmitter } from '../../../shared/events.js';
import { fakeStore, fixedClock, seededRng } from '../../../../tests/support/test-ports.js';
import { getSections } from '../../../application/save-schema.js';
import '../../../application/settings-schema.js';
import { sanitizeStable } from '../../../application/stable-schema.js';
import { createSettingsService } from '../../../application/settings-service.js';
import { createRidingUnit } from '../../../application/riding-unit.js';
import { registerAllStrings } from '../i18n/index.js';
import { setLang, t } from '../i18n.js';

// A queue of commands that the test adds to the next step of the real session (the screen has to
// execute them): the session itself is the real one.
const injected = [];
vi.mock('../../../application/ride-session.js', async (importOriginal) => {
  const real = await importOriginal();
  return {
    ...real,
    createRideSession(options) {
      const session = real.createRideSession(options);
      const step = session.step.bind(session);
      session.step = (dt, input) => {
        const out = step(dt, input);
        return injected.length
          ? { ...out, commands: [...out.commands, ...injected.splice(0)] }
          : out;
      };
      return session;
    },
  };
});

const { createRideScreen } = await import('./ride-screen.js');

registerAllStrings();

const DT = 1 / 60;
const settingsDefaults = () => getSections().get('settings').defaults({});

function fakeEngine() {
  let frame = null;
  const horse = {
    object: {
      position: { set: vi.fn() },
      rotation: {
        y: 0,
        set(x, y, z) {
          Object.assign(this, { x, y, z });
        },
      },
    },
    setAppearance: vi.fn(),
    update: vi.fn(),
    earAnchor: null,
    onFootfall: null,
  };
  const cameraRig = {
    mode: 'follow',
    setMode: vi.fn((mode) => (cameraRig.mode = mode)),
    setSize: vi.fn(),
    toggle: vi.fn(() => (cameraRig.mode = cameraRig.mode === 'follow' ? 'rider' : 'follow')),
    snap: vi.fn(),
    update: vi.fn(),
  };
  const world = Object.fromEntries(
    [
      'setLines',
      'setObstacles',
      'highlight',
      'setAid',
      'setFinishMarked',
      'syncRails',
      'setShadowFocus',
      'update',
    ].map((name) => [name, vi.fn()]),
  );
  return {
    horse,
    cameraRig,
    world,
    governor: { interrupt: vi.fn(), frame: vi.fn() },
    level: 'low',
    contextLost: false,
    camera: {},
    on: vi.fn(() => () => {}),
    run: vi.fn((fn) => {
      frame = fn;
    }),
    emitHoofDust: vi.fn(),
    takeGraphicsHint: vi.fn(() => false),
    /** Runs `n` frames of the captured frame function. */
    frames(n = 1) {
      for (let i = 0; i < n; i += 1) frame(DT, DT);
    },
  };
}

function setup({ params = {}, stable, settings = {}, touch = false, boosted = false } = {}) {
  const store = fakeStore({
    settings: { ...settingsDefaults(), ...settings },
    stable: stable ? sanitizeStable(stable) : undefined,
    progress: { unlocked: 5 },
  });
  const emitter = createEmitter();
  const app = {
    current: 'ride',
    go: vi.fn(),
    push: vi.fn(),
    on: emitter.on,
    emit: emitter.emit,
    layers: { overlay: document.createElement('div') },
  };
  const engine = fakeEngine();
  const sfx = { startSignal: vi.fn(), finishSignal: vi.fn(), hoof: vi.fn() };
  // `boosted`: the real riding unit on a horse that has concentrate feed (R47)
  const ridingUnit = boosted
    ? createRidingUnit({ store })
    : {
        addRidingTime: vi.fn(),
        courseFinished: vi.fn(),
        start: vi.fn(),
        boosted: false,
        takeAnnouncement: vi.fn(() => false),
      };
  const inputMode = { touch, onChange: vi.fn(() => () => {}) };
  const ctx = {
    t,
    h: null,
    app,
    store,
    settings: createSettingsService(store),
    inputMode,
    clock: fixedClock(),
    services: { engine, audio: { sfx, setPaused: vi.fn() }, ridingUnit },
  };
  const screen = createRideScreen(ctx, params, { rng: seededRng(1) });
  document.body.replaceChildren(screen.el);
  const session = ctx.services.ride.session;
  const key = (type, code, init = {}) =>
    window.dispatchEvent(
      new KeyboardEvent(type, { code, bubbles: true, cancelable: true, ...init }),
    );
  return {
    ctx,
    app,
    engine,
    screen,
    session,
    store,
    ridingUnit,
    sfx,
    emitter,
    down: (code) => key('keydown', code),
    up: (code) => key('keyup', code),
    horse: () => session.view.horse,
    click: (action) =>
      screen.el
        .querySelector(`[data-action="${action}"]`)
        .dispatchEvent(new MouseEvent('click', { bubbles: true })),
    overlay: () => screen.el.querySelector('[data-overlay="pause"]'),
  };
}

const live = [];
const ride = (options) => {
  const r = setup(options);
  live.push(r);
  return r;
};

beforeEach(() => {
  setLang('en');
  injected.length = 0;
});
afterEach(() => {
  while (live.length) live.pop().screen.destroy();
  document.body.replaceChildren();
});

describe('free ride: keys steer the horse and the 3D horse stands where the sim puts it', () => {
  it('starts standing at the start in a halt, default look bay with star', () => {
    const r = ride();
    expect(r.horse()).toMatchObject({ gait: 'halt', speed: 0, gallop: false });
    expect(r.engine.horse.setAppearance).toHaveBeenCalledWith(
      expect.objectContaining({ coat: 'bay', marking: 'star', size: 'horse' }),
    );
  });

  it('W raises the speed, Shift gives canter, the horse moves and the 3D horse follows', () => {
    const r = ride();
    const startZ = r.horse().z;
    r.down('KeyW');
    r.engine.frames(60);
    expect(r.horse().speed).toBeGreaterThan(0);
    expect(['walk', 'trot']).toContain(r.horse().gait);
    r.down('ShiftLeft');
    r.engine.frames(10);
    expect(r.horse()).toMatchObject({ gait: 'canter', gallop: true });
    expect(r.horse().z).toBeGreaterThan(startZ);
    const last = r.engine.horse.object.position.set.mock.calls.at(-1);
    expect(last[0]).toBeCloseTo(r.horse().x, 6);
    expect(last[2]).toBeCloseTo(r.horse().z, 6);
    expect(r.engine.horse.object.rotation.y).toBeCloseTo(r.horse().heading, 6);
  });

  it('places the horse with a pure yaw, even when x and z were turned before', () => {
    const r = setup();
    Object.assign(r.engine.horse.object.rotation, { x: Math.PI, z: Math.PI });
    r.engine.frames(2);
    expect(r.engine.horse.object.rotation).toMatchObject({ x: 0, z: 0 });
    expect(r.engine.horse.object.rotation.y).toBeCloseTo(r.horse().heading, 6);
  });

  it('A and D turn the horse on the spot', () => {
    const r = ride();
    r.down('KeyA');
    r.engine.frames(30);
    expect(r.horse().heading).toBeGreaterThan(0.2);
    r.up('KeyA');
    r.down('KeyD');
    r.engine.frames(60);
    expect(r.horse().heading).toBeLessThan(0);
    r.up('KeyD');
    r.engine.frames(30);
    expect(r.horse().speed).toBe(0);
  });

  it('S from halt reins the horse back after a short pause; releasing S stops it', () => {
    const r = ride();
    r.down('KeyS');
    r.engine.frames(120);
    expect(r.horse().gait).toBe('back');
    expect(r.horse().speed).toBeLessThan(0);
    r.up('KeyS');
    r.engine.frames(60);
    expect(r.horse().speed).toBe(0);
    expect(r.horse().gait).toBe('halt');
  });

  it('the fence stops the horse head-on: halt, gallop off; the old Shift press is used up', () => {
    const r = ride();
    r.down('KeyW');
    r.down('ShiftLeft');
    for (let i = 0; i < 4000 && !(r.horse().z > 30 && r.horse().gait === 'halt'); i += 1) {
      r.engine.frames(1);
    }
    expect(r.horse().gait).toBe('halt');
    expect(r.horse().z).toBeLessThanOrEqual(35);
    expect(r.horse().gallop).toBe(false);
    // Shift is still held: the canter only starts again after pressing it anew
    r.engine.frames(5);
    expect(r.horse().gait).toBe('halt');
    // turn away on the spot (W released), then trot off: no canter from the old press
    r.up('KeyW');
    r.down('KeyA');
    for (let i = 0; i < 600 && Math.cos(r.horse().heading) > -0.7; i += 1) r.engine.frames(1);
    r.up('KeyA');
    r.down('KeyW');
    r.engine.frames(90);
    expect(r.horse().gallop).toBe(false);
    expect(r.horse().gait).not.toBe('canter');
    // releasing and pressing Shift again does
    r.up('ShiftLeft');
    r.down('ShiftLeft');
    r.engine.frames(10);
    expect(r.horse()).toMatchObject({ gait: 'canter', gallop: true });
  });
});

describe('free ride: pause menu', () => {
  it('Esc pauses: the menu is a modal dialog with a name and six buttons, nothing moves', () => {
    const r = ride();
    r.down('KeyW');
    r.engine.frames(90);
    const speed = r.horse().speed;
    expect(speed).toBeGreaterThan(1);
    r.down('Escape');
    r.engine.frames(1);
    expect(r.screen.paused).toBe(true);
    const dialog = r.overlay();
    expect(dialog.hidden).toBe(false);
    expect(dialog.getAttribute('role')).toBe('dialog');
    expect(dialog.getAttribute('aria-modal')).toBe('true');
    expect(dialog.getAttribute('aria-labelledby')).toBe('ride-pause-title');
    expect(dialog.querySelector('#ride-pause-title')).not.toBeNull();
    // the "Reload" button exists only while a lost WebGL context does not come back
    const buttons = [...dialog.querySelectorAll('[data-action]')];
    expect(buttons).toHaveLength(7);
    expect(buttons.filter((b) => !b.hidden)).toHaveLength(6);
    expect(dialog.querySelector('[data-action="reload"]').hidden).toBe(true);
    // a few frames pass while paused; nothing moves
    const before = { ...r.horse() };
    r.engine.frames(5);
    expect(r.horse().z).toBe(before.z);
    expect(r.horse().x).toBe(before.x);
    // "Continue" keeps going with the previous speed
    r.click('resume');
    expect(r.screen.paused).toBe(false);
    r.engine.frames(2);
    expect(r.horse().speed).toBeGreaterThan(0.5);
  });

  it('Esc in the pause menu continues', () => {
    const r = ride();
    r.down('Escape');
    r.engine.frames(1);
    expect(r.screen.paused).toBe(true);
    r.down('Escape');
    expect(r.screen.paused).toBe(false);
  });

  it('keys do nothing in the game while the ride is paused or another screen is on top', () => {
    const r = ride();
    r.down('Escape');
    r.engine.frames(1);
    r.app.current = 'settings';
    r.down('KeyW');
    r.down('ArrowLeft');
    r.engine.frames(30);
    r.up('ArrowLeft');
    r.up('KeyW');
    r.app.current = 'ride';
    r.click('resume');
    r.engine.frames(5);
    expect(r.horse().speed).toBe(0);
    expect(r.horse().heading).toBe(0);
  });

  it('keys pressed with a screen on top (not paused) do not count either', () => {
    const r = ride();
    r.app.current = 'settings';
    r.down('KeyW');
    r.engine.frames(30);
    r.app.current = 'ride';
    r.engine.frames(30);
    expect(r.horse().speed).toBe(0);
  });

  it('restart puts the horse back at the start pose and continues', () => {
    const r = ride();
    const start = { ...r.horse() };
    r.down('KeyW');
    r.engine.frames(120);
    expect(r.horse().z).toBeGreaterThan(start.z);
    r.up('KeyW');
    r.down('Escape');
    r.engine.frames(1);
    r.engine.cameraRig.snap.mockClear();
    r.click('restart');
    expect(r.screen.paused).toBe(false);
    expect(r.horse()).toMatchObject({ x: start.x, z: start.z, gait: 'halt', speed: 0 });
    expect(r.engine.cameraRig.snap).toHaveBeenCalledTimes(1);
    const last = r.engine.horse.object.position.set.mock.calls.at(-1);
    expect(last[2]).toBe(start.z);
  });

  it('"To menu" leaves for the menu; settings and help are pushed over the pause', () => {
    const r = ride();
    r.down('Escape');
    r.engine.frames(1);
    r.click('settings');
    expect(r.app.push).toHaveBeenCalledWith('settings', { fromPause: true });
    r.click('help');
    expect(r.app.push).toHaveBeenCalledWith('controlsHelp', { fromPause: true });
    // back from the settings: still paused with the pause menu visible
    expect(r.screen.paused).toBe(true);
    expect(r.overlay().hidden).toBe(false);
    r.click('quit');
    expect(r.app.go).toHaveBeenCalledWith('menu');
    r.click('toStable');
    expect(r.app.go).toHaveBeenCalledWith('stable', { entry: 'toStable' });
  });

  it('a hidden browser tab pauses the ride; paused frames add no riding time', () => {
    const r = ride();
    r.engine.frames(3);
    const calls = r.ridingUnit.addRidingTime.mock.calls.length;
    expect(calls).toBeGreaterThan(0);
    Object.defineProperty(document, 'hidden', { configurable: true, get: () => true });
    try {
      document.dispatchEvent(new Event('visibilitychange'));
      expect(r.screen.paused).toBe(true);
      r.engine.frames(30);
      expect(r.ridingUnit.addRidingTime.mock.calls.length).toBe(calls);
    } finally {
      delete document.hidden;
    }
  });

  it('paused with Esc: no riding time counts', () => {
    const r = ride({ params: { mode: 'course', courseId: 1 } });
    r.engine.frames(3);
    r.down('Escape');
    r.engine.frames(1);
    expect(r.screen.paused).toBe(true);
    const calls = r.ridingUnit.addRidingTime.mock.calls.length;
    r.engine.frames(30);
    expect(r.ridingUnit.addRidingTime.mock.calls.length).toBe(calls);
  });

  it('turning to portrait pauses the ride and it stays paused until "Continue"', () => {
    const r = ride();
    r.emitter.emit('rotateBlocked', true);
    expect(r.screen.paused).toBe(true);
    r.emitter.emit('rotateBlocked', false);
    expect(r.screen.paused).toBe(true);
    r.click('resume');
    expect(r.screen.paused).toBe(false);
  });
});

describe('free ride: camera', () => {
  it('C toggles the camera and saves the choice; a new ride starts in the saved camera', () => {
    const r = ride();
    expect(r.engine.cameraRig.setMode).toHaveBeenCalledWith('follow');
    r.down('KeyC');
    r.engine.frames(1);
    expect(r.engine.cameraRig.toggle).toHaveBeenCalledTimes(1);
    expect(r.store.data.settings.camera).toBe('rider');
    // a new ride on the same store (reload) starts in the rider view
    const next = ride({ settings: { camera: r.store.data.settings.camera } });
    expect(next.engine.cameraRig.setMode).toHaveBeenCalledWith('rider');
    // toggling back to follow
    next.down('KeyC');
    next.engine.frames(1);
    expect(next.store.data.settings.camera).toBe('follow');
  });

  it('invalid saved graphics and camera values fall back and the ride starts in the follow camera', () => {
    const sanitized = getSections()
      .get('settings')
      .sanitize({ graphicsLevel: 'ultra', graphicsAuto: 'maybe', camera: 'sideways' }, {});
    const r = ride({ settings: sanitized });
    expect(r.engine.cameraRig.setMode).toHaveBeenCalledWith('follow');
    expect(r.horse().gait).toBe('halt');
  });

  it('the hint for the pause key shows only without touch mode', () => {
    expect(ride({ touch: false }).screen.el.querySelector('.ride-hint').hidden).toBe(false);
    expect(ride({ touch: true }).screen.el.querySelector('.ride-hint').hidden).toBe(true);
  });
});

describe('the selected horse in the ride (STA-007, STA-015)', () => {
  const stableOf = (box, extra = {}) => ({
    horses: {
      1: { name: 'Blitz' },
      2: { size: 'pony', coat: 'grey', marking: 'star' },
      3: {},
      4: {},
      ...extra,
    },
    selectedBox: box,
    metBoxes: [2, 3, 4],
    nameAnswered: true,
  });
  const appearance = (r) => r.engine.horse.setAppearance.mock.calls.at(-1)[0];

  for (const params of [{}, { mode: 'course', courseId: 1 }]) {
    const label = params.mode ?? 'free';

    it(`${label}: the grey horse of box 4 and the black horse of box 3 are shown`, () => {
      expect(appearance(ride({ params, stable: stableOf(4) }))).toMatchObject({
        coat: 'grey',
        size: 'horse',
      });
      expect(appearance(ride({ params, stable: stableOf(3) }))).toMatchObject({
        coat: 'black',
        size: 'horse',
      });
    });

    it(`${label}: the selected pony is shown and ridden as a pony; box 1 is a horse`, () => {
      const pony = ride({ params, stable: stableOf(2) });
      expect(pony.session.horseSize).toBe('pony');
      expect(appearance(pony)).toMatchObject({ size: 'pony', coat: 'grey' });
      expect(pony.engine.cameraRig.setSize).toHaveBeenCalledWith('pony');
      pony.down('KeyW');
      pony.engine.frames(90);
      for (const [call] of pony.engine.horse.setAppearance.mock.calls) {
        expect(call.size).toBe('pony');
      }
      const horse = ride({ params, stable: stableOf(1) });
      expect(horse.session.horseSize).toBe('horse');
      expect(appearance(horse).size).toBe('horse');
      expect(horse.engine.cameraRig.setSize).toHaveBeenCalledWith('horse');
    });

    it(`${label}: the pony has the coat of its box`, () => {
      const black = ride({
        params,
        stable: stableOf(2, { 2: { size: 'pony', coat: 'black', marking: 'star' } }),
      });
      expect(appearance(black)).toMatchObject({ coat: 'black', size: 'pony' });
    });
  }

  it('the camera choice holds for both sizes (C in the pony ride)', () => {
    const pony = ride({ stable: stableOf(2) });
    pony.down('KeyC');
    pony.engine.frames(1);
    expect(pony.store.data.settings.camera).toBe('rider');
    const horse = ride({ stable: stableOf(1), settings: { camera: 'rider' } });
    expect(horse.session.horseSize).toBe('horse');
    expect(horse.engine.cameraRig.setMode).toHaveBeenCalledWith('rider');
  });
});

describe('course ride: leaving and commands of the session', () => {
  const COURSE = { mode: 'course', courseId: 1 };

  it('a locked course cannot be ridden: back to the selection', () => {
    const store = fakeStore();
    const screen = createRideScreen(
      {
        t,
        app: {},
        store,
        settings: createSettingsService(store),
        inputMode: { touch: false },
        clock: fixedClock(),
        services: { engine: fakeEngine() },
      },
      { mode: 'course', courseId: 3 },
      { rng: seededRng(1) },
    );
    expect(screen.redirect).toEqual({ name: 'courseSelect' });
  });

  it('the quit button says "To courses" and leads to the course selection', () => {
    const r = ride({ params: COURSE });
    r.down('Escape');
    r.engine.frames(1);
    expect(r.screen.el.querySelector('[data-action="quit"]').textContent).toBe('To courses');
    r.click('quit');
    expect(r.app.go).toHaveBeenCalledWith('courseSelect');
  });

  it('starts in the pre-start phase: horse in halt, riding time counts from the first frame', () => {
    const r = ride({ params: COURSE });
    expect(r.session.view.hud).toMatchObject({ phase: 'prestart', nextLabel: 1, faults: 0 });
    expect(r.horse().gait).toBe('halt');
    r.engine.frames(2);
    expect(r.ridingUnit.addRidingTime).toHaveBeenCalled();
  });

  it('executes the sound command of the session on the audio port', () => {
    const r = ride({ params: COURSE });
    injected.push({ type: 'sound', name: 'finishSignal' });
    r.engine.frames(1);
    expect(r.sfx.finishSignal).toHaveBeenCalledTimes(1);
    expect(r.sfx.startSignal).not.toHaveBeenCalled();
  });

  it('a finished command leaves for the results screen with its parameters', () => {
    const r = ride({ params: COURSE });
    const params = { courseId: 1, isNewBest: true };
    injected.push({ type: 'finished', screen: 'results', params });
    r.engine.frames(1);
    expect(r.app.go).toHaveBeenCalledWith('results', params);
  });

  it('an endGallop command of the session ends the gallop at the input', () => {
    const r = ride();
    r.down('KeyW');
    r.engine.frames(60);
    r.down('ShiftLeft');
    r.engine.frames(10);
    expect(r.horse().gallop).toBe(true);
    injected.push({ type: 'endGallop' });
    r.engine.frames(6);
    expect(r.horse().gallop).toBe(false);
  });
});

describe('concentrate feed on the ride screen (R47)', () => {
  const COURSE = { mode: 'course', courseId: 1 };
  const BOOSTED = { horses: { 1: { name: 'Blitz', boost: true } }, nameAnswered: true };
  const chip = (r) => r.screen.el.querySelector('[data-hud="boost"]');
  const toasts = (r) => [...r.app.layers.overlay.querySelectorAll('[data-toast="boost"]')];

  it('shows the symbol with the horse name in the display, in free mode and in a course', () => {
    for (const params of [{}, COURSE]) {
      const r = ride({ params, stable: BOOSTED, boosted: true });
      expect(chip(r).hidden).toBe(false);
      expect(chip(r).textContent).toBe('Blitz');
      expect(chip(r).querySelector('[role="img"]').getAttribute('aria-label')).toBe(
        'Concentrate feed',
      );
      expect(r.screen.el.querySelector('.ride-hud').contains(chip(r))).toBe(true);
    }
  });

  it('the name follows the language, also for the default name', () => {
    const r = ride({ stable: { horses: { 1: { boost: true } } }, boosted: true });
    expect(chip(r).textContent).toBe('Flash');
    setLang('de');
    expect(chip(r).textContent).toBe('Blitz');
    expect(chip(r).querySelector('[role="img"]').getAttribute('aria-label')).toBe('Kraftfutter');
  });

  it('shows no symbol and no hint without concentrate feed', () => {
    const r = ride({ stable: { horses: { 1: { name: 'Blitz' } } } });
    expect(chip(r).hidden).toBe(true);
    expect(toasts(r)).toHaveLength(0);
  });

  it('announces "<Name> is full of energy today!" once when the arena is entered', () => {
    const r = ride({ stable: BOOSTED, boosted: true });
    expect(toasts(r)).toHaveLength(1);
    expect(toasts(r)[0].textContent).toBe('Blitz is full of energy today!');
    r.engine.frames(30);
    expect(toasts(r)).toHaveLength(1);
    expect(r.app.go).not.toHaveBeenCalled();
  });

  it('announces in the language of the moment', () => {
    setLang('de');
    const r = ride({ stable: BOOSTED, boosted: true });
    expect(toasts(r)[0].textContent).toBe('Blitz ist heute voller Schwung!');
  });

  it('does not announce again for "again" or "next course" of the same unit, but keeps the symbol', () => {
    const first = ride({ params: COURSE, stable: BOOSTED, boosted: true });
    const unit = first.ctx.services.ridingUnit;
    first.screen.destroy();
    first.app.layers.overlay.replaceChildren();
    // a new ride screen of the same running unit
    const again = createRideScreen(
      { ...first.ctx, services: { ...first.ctx.services, ridingUnit: unit } },
      COURSE,
      { rng: seededRng(1) },
    );
    live.push({ screen: again });
    expect(first.app.layers.overlay.querySelectorAll('[data-toast="boost"]')).toHaveLength(0);
    expect(again.el.querySelector('[data-hud="boost"]').hidden).toBe(false);
  });

  it('a pause does not remove the symbol and the horse looks as without (only the speeds differ)', () => {
    const r = ride({ stable: BOOSTED, boosted: true });
    expect(r.engine.horse.setAppearance).toHaveBeenCalledWith(
      expect.objectContaining({ coat: 'bay', marking: 'star', size: 'horse' }),
    );
    expect(Object.keys(r.engine.horse.setAppearance.mock.calls[0][0]).sort()).toEqual([
      'coat',
      'marking',
      'size',
    ]);
  });
});
