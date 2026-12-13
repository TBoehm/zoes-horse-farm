// @vitest-environment jsdom
// The test page of the stable (STA-013a/b) run through its whole tour in jsdom: the REAL page, the real
// stable scene on a fake renderer (tests/support/fake-engine.js) and the game clock stepped by the
// test. The browser smoke test (tests/smoke/stable-harness.spec.js) keeps only what needs real
// WebGL frames; the state of every step of the tour is proven here.
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { installFakeCanvas } from '../../../tests/support/fake-canvas.js';
import { createFakeEngine } from '../../../tests/support/fake-engine.js';
import { sceneStats } from '../../../tests/support/scene-stats.js';
import { fakeStore } from '../../../tests/support/test-ports.js';
import { STABLE_LIMITS } from '../view3d/stable/stable-budget.js';
import { createSettingsService } from '../../application/settings-service.js';
import { registerAllStrings } from '../ui/i18n/index.js';
import { setLang, t } from '../ui/i18n.js';
import { HARNESS_SCREEN, HARNESS_STEPS, createStableHarnessScreen } from './render-harness.js';

beforeAll(() => {
  installFakeCanvas();
  registerAllStrings();
  setLang('en');
  window.innerWidth = 640;
  window.innerHeight = 400;
});

let screen;
let engine;
afterEach(() => {
  screen?.destroy();
  screen = null;
});

const tick = () => new Promise((resolve) => setTimeout(resolve, 0));

let settings;

async function openHarness({ level = 'low', saved = {}, step = null } = {}) {
  const at = step ? `&step=${step}` : '';
  window.history.replaceState({}, '', `/?testhooks&harness=stable&level=${level}&stepwise${at}`);
  const store = fakeStore({ settings: saved });
  settings = createSettingsService(store);
  engine = createFakeEngine({ level });
  const ctx = { settings, t, services: { engine } };
  document.body.replaceChildren();
  screen = createStableHarnessScreen(ctx);
  document.body.append(screen.el);
  await tick();
  return screen.el;
}

const readState = (el) => JSON.parse(el.dataset.state);
const visible = (anchor) => Boolean(anchor?.visible);

/**
 * Runs frames until the page reports `step` as settled; every state the page writes on the way is
 * collected (one per 0.15 s of scene time), like the observer of the smoke test did.
 */
async function arrive(el, step, until = () => true) {
  const samples = [];
  let last = null;
  for (let i = 0; i < 4000; i += 1) {
    engine.step(1, 0.05);
    if (i % 20 === 0) await tick();
    if (el.dataset.state !== last) {
      last = el.dataset.state;
      samples.push(JSON.parse(last));
    }
    const state = readState(el);
    if (el.dataset.step === step && el.dataset.settled === 'true' && state.step === step) {
      if (until(state)) return { state, samples };
    }
  }
  throw new Error(`step ${step} did not settle`);
}

const next = () => document.dispatchEvent(new Event('zhf-harness-next'));

describe('the test page of the stable', () => {
  it('shows the page for the screen name and the level, with the frame-rate text only', async () => {
    for (const level of ['low', 'medium', 'high']) {
      const el = await openHarness({ level });
      expect(HARNESS_SCREEN).toBe('stableHarness');
      expect(el.dataset.level).toBe(level);
      await arrive(el, 'aisle-1');
      expect(readState(el).level).toBe(level);
      screen.destroy();
      screen = null;
    }
  });

  it('goes through the aisle, the close views and the saddle with the roster in its boxes', async () => {
    const el = await openHarness();
    for (const [index, step] of HARNESS_STEPS.slice(0, 13).entries()) {
      if (index > 0) next();
      const { state } = await arrive(el, step);
      expect(Object.keys(state.scene.horses), step).toHaveLength(8);
      expect(Object.keys(state.scene.boxes)).toHaveLength(8);
      expect(state.scene.cameraMoving).toBe(false);
      const { anchors } = state;
      if (step.startsWith('aisle-')) {
        for (const key of ['mouth', 'door', 'sign']) {
          expect(visible(anchors[key]), `${step} ${key}`).toBe(true);
        }
      }
      if (step.startsWith('close-') || step.endsWith('saddle-3')) {
        for (const key of ['mouth', 'pet', 'manger', 'trough', 'bedding']) {
          expect(visible(anchors[key]), `${step} ${key}`).toBe(true);
        }
      }
      if (step === 'aisle-1') {
        expect(state.scene.boxes[1]).toEqual({ state: 'clean', hay: true, water: true });
      }
      if (step === 'aisle-2' || step === 'close-2') {
        // box 2 is hungry and thirsty: empty manger, little water, dirty bedding
        expect(state.scene.boxes[2]).toEqual({ state: 'dirty', hay: false, water: false });
      }
      if (step === 'aisle-4' || step === 'close-4')
        expect(state.scene.boxes[4].state).toBe('mucked');
      if (step === 'close-3') expect(state.scene.boxes[3].state).toBe('clean');
      if (step === 'aisle-3') expect(state.scene.horses[3].blanketVisible).toBe(true);
      if (step === 'saddle-3') {
        expect(state.scene.horses[3]).toMatchObject({ saddled: true, blanketVisible: false });
        expect(state.scene.runPlaying).toBe(false);
      }
      if (step === 'unsaddle-3') {
        expect(state.scene.horses[3]).toMatchObject({ saddled: false, blanketVisible: true });
      }
      if (step === 'close-2') {
        // the horse with all needs open has blended its head to the feed before the picture
        await arrive(el, step, (st) => st.settledS >= 1.5);
      }
    }
  }, 120_000);

  it('grooms the horse in box 2 with the six tools, one after the other', async () => {
    const el = await openHarness();
    for (const [index, step] of HARNESS_STEPS.slice(0, 13).entries()) {
      if (index > 0) next();
      await arrive(el, step);
    }
    expect(HARNESS_STEPS[13]).toBe('groom-2');
    next();
    // the dirt of the horse sinks to nothing and the horse is content when the last tool is done
    const { state, samples } = await arrive(el, 'groom-2', (st) => st.scene.horses[2].dirt < 0.05);
    const grooming = samples.filter((st) => st.step === 'groom-2');
    expect(grooming.length).toBeGreaterThan(5);
    const dirt = grooming.map((st) => st.scene.horses[2].dirt);
    expect(Math.max(...dirt)).toBeGreaterThan(0.5);
    expect(dirt[dirt.length - 1]).toBeLessThan(dirt[0]);
    const shown = grooming.map((st) => st.groom.toolsDone);
    expect(shown).toEqual([...shown].sort((a, b) => a - b));
    expect(state.groom.toolsDone).toBe(6);
    expect(state.groom.emoteS).toBeGreaterThan(0);
  }, 120_000);

  it('walks round the horse of box 2: the wall side and the tail, with the cut in effect (STA-031)', async () => {
    const el = await openHarness();
    for (const [index, step] of HARNESS_STEPS.slice(0, 14).entries()) {
      if (index > 0) next();
      await arrive(el, step);
    }
    expect(HARNESS_STEPS.slice(14, 16)).toEqual(['groom-orbit', 'groom-orbit-tail']);
    next();
    let { state } = await arrive(el, 'groom-orbit');
    expect(state.scene.orbit.yaw).toBeCloseTo(Math.PI, 6);
    expect(state.scene.orbit.cut).toBe(true);
    next();
    ({ state } = await arrive(el, 'groom-orbit-tail'));
    expect(state.scene.orbit.yaw).toBeCloseTo(Math.PI / 2, 6);
    expect(state.scene.orbit.cut).toBe(true);
    next();
    ({ state } = await arrive(el, 'drywalk-2'));
    expect(state.scene.orbit.cut).toBe(false);
  }, 120_000);
});

describe('the page as a whole', () => {
  it('shows a dash in the frame-rate display before the first rate is measured', async () => {
    const el = await openHarness();
    expect(el.querySelector('[data-hud="fps"]').textContent).toBe(t('debug.none'));
  });

  it('restores the graphics setting from before when the page is left (automatic on)', async () => {
    const el = await openHarness({
      level: 'high',
      saved: { graphicsAuto: true, graphicsLevel: 'medium' },
    });
    expect(settings.get()).toMatchObject({ graphicsAuto: false, graphicsLevel: 'high' });
    expect(el.dataset.level).toBe('high');
    screen.destroy();
    screen = null;
    expect(settings.get()).toMatchObject({ graphicsAuto: true, graphicsLevel: 'medium' });
  });

  it('restores the graphics setting from before when the page is left (manual level)', async () => {
    await openHarness({ level: 'high', saved: { graphicsAuto: false, graphicsLevel: 'low' } });
    screen.destroy();
    screen = null;
    expect(settings.get()).toMatchObject({ graphicsAuto: false, graphicsLevel: 'low' });
  });

  it('writes its state on a beat and reads the world boxes of the horses once per step', async () => {
    const el = await openHarness();
    await arrive(el, 'aisle-1');
    const spy = vi.spyOn(engine.stable, 'debugState');
    // 40 frames of 0.05 s: 2 s of scene time, more than 10 written states
    const states = new Set();
    for (let i = 0; i < 40; i += 1) {
      engine.step(1, 0.05);
      states.add(el.dataset.state);
    }
    const withBounds = spy.mock.calls.filter(([options]) => options?.bounds === true);
    // once per 0.15 s (about 13 times), not once per frame (40 times) after the arrival
    expect(states.size).toBeGreaterThan(5);
    expect(states.size).toBeLessThan(20);
    expect(withBounds).toHaveLength(0);
    // the written state still carries the world boxes (kept from the arrival of the step)
    expect(readState(el).scene.horses[1].bounds.max[1]).toBeGreaterThan(0);
    next();
    await arrive(el, 'aisle-2');
    expect(spy.mock.calls.filter(([options]) => options?.bounds === true)).toHaveLength(1);
    expect(readState(el).scene.horses[2].bounds.max[1]).toBeGreaterThan(0);
  }, 60_000);

  it('keeps the list of a round inside the window and below the line above it', async () => {
    const el = await openHarness();
    await arrive(el, 'aisle-1');
    const column = el.querySelector('[data-hud="harness-metrics"]').parentElement;
    expect(column.style.maxHeight).toBe('calc(100vh - 42px)');
    expect(column.style.flexDirection).toBe('column');
    const summary = el.querySelector('[data-hud="harness-summary"]');
    expect(summary.parentElement).toBe(column);
    expect(summary.style.overflowY).toBe('auto');
  });
});

describe('the runs of the tour (STA-013b)', () => {
  it('dry walk, wash, the drying horse, the free box, the move-in and the whole roster again', async () => {
    const el = await openHarness();
    // the tour up to the runs: step through the first steps without checking them again
    for (const [index, step] of HARNESS_STEPS.slice(0, 16).entries()) {
      if (index > 0) next();
      await arrive(el, step);
    }
    const { runs } = { runs: HARNESS_STEPS.slice(16) };
    expect(runs).toEqual(['drywalk-2', 'wash-6', 'dry-6', 'free-8', 'movein-8', 'roster-8']);

    // dry walk (STA-029): the follow shot holds in the aisle, the camera goes out to the yard for the
    // round and the two veils hide the jumps of the pair; the mouth is in the picture indoors
    next();
    let { state, samples } = await arrive(el, 'drywalk-2');
    const walking = samples.filter(
      (st) =>
        st.step === 'drywalk-2' &&
        st.scene.run?.kind === 'dryWalk' &&
        st.scene.run.s >= 1 &&
        st.scene.run.s <= st.scene.run.seconds - 1,
    );
    expect(walking.length).toBeGreaterThan(20);
    const indoors = walking.filter((st) => !st.scene.camera.outdoors && st.scene.run.veil < 0.5);
    expect(indoors.length).toBeGreaterThan(5);
    for (const st of indoors) {
      expect(visible(st.anchors.mouth), `mouth at ${st.scene.run.s}`).toBe(true);
    }
    expect(walking.some((st) => st.scene.camera.outdoors)).toBe(true);
    expect(walking.some((st) => st.scene.run.veil > 0.5)).toBe(true);
    expect(state.scene.run).toBeNull();

    // wash: the jet is seen, the veil closes for a moment, the horse is wet in the end
    next();
    ({ state, samples } = await arrive(el, 'wash-6'));
    const washing = samples.filter((st) => st.step === 'wash-6' && st.scene.run?.kind === 'wash');
    expect(washing.some((st) => st.scene.run.jet)).toBe(true);
    expect(washing.some((st) => st.scene.run.veil > 0)).toBe(true);
    // the run reports its draw calls and its shader programs (the smoke test of the led runs reads them)
    expect(washing.every((st) => Number.isFinite(st.metrics.run.programs))).toBe(true);
    expect(washing.some((st) => st.scene.run?.jet && st.scene.horses[6].wet > 0.3)).toBe(true);
    expect(state.scene.horses[6].wet).toBeGreaterThan(0.9);

    // the drying horse
    next();
    ({ state } = await arrive(el, 'dry-6', (st) => st.scene.horses[6].wet <= 0.6));
    expect(state.scene.horses[6].wet).toBeLessThanOrEqual(0.6);
    expect(Object.keys(state.scene.horses)).toHaveLength(8);

    // the box without its horse
    next();
    ({ state } = await arrive(el, 'free-8'));
    expect(Object.keys(state.scene.horses)).toHaveLength(7);
    expect(state.scene.horses[8]).toBeUndefined();
    expect(visible(state.anchors.mouth)).toBe(false);

    // the move-in: the mouth is in the picture in most of the states (or the veil is closed)
    next();
    ({ state, samples } = await arrive(el, 'movein-8'));
    const moving = samples.filter(
      (st) => st.step === 'movein-8' && st.scene.run?.kind === 'moveIn',
    );
    expect(moving.length).toBeGreaterThan(20);
    const following = moving.filter(
      (st) => st.scene.run.s >= 1 && st.scene.run.s <= st.scene.run.seconds - 1,
    );
    const shown = following.filter((st) => st.scene.run.veil > 0.5 || visible(st.anchors.mouth));
    expect(shown.length / following.length).toBeGreaterThan(0.7);
    expect(state.scene.horses[8]).toBeDefined();

    // the whole roster again
    next();
    ({ state } = await arrive(el, 'roster-8'));
    expect(Object.keys(state.scene.horses)).toHaveLength(8);
  }, 300_000);
});

/** Runs frames until the state that the page wrote satisfies `until`. */
async function playUntil(el, until) {
  for (let i = 0; i < 4000; i += 1) {
    engine.step(1, 0.05);
    if (i % 20 === 0) await tick();
    if (until(readState(el))) return;
  }
  throw new Error('the state never matched');
}

describe('the state on demand', () => {
  it('writes the state of the frame that was just drawn when the document event arrives', async () => {
    const el = await openHarness({ step: 'movein-8' });
    await playUntil(el, (st) => st.scene?.run?.s > 2);
    // the page writes on its beat of 0.15 s: within a few frames of 0.05 s one is not written yet
    let live = 0;
    let written = 0;
    for (let i = 0; i < 6 && live === written; i += 1) {
      engine.step(1, 0.05);
      live = engine.stable.debugState({ bounds: false }).run.s;
      written = readState(el).scene.run.s;
    }
    expect(live).toBeGreaterThan(written);
    document.dispatchEvent(new Event('zhf-harness-state'));
    expect(readState(el).scene.run.s).toBe(live);
  }, 120_000);

  it('stops listening when the page is left', async () => {
    const el = await openHarness({ step: 'movein-8' });
    await playUntil(el, (st) => st.scene?.run?.s > 2);
    const before = el.dataset.state;
    engine.step(1, 0.05);
    screen.destroy();
    screen = null;
    el.dataset.state = before;
    document.dispatchEvent(new Event('zhf-harness-state'));
    expect(el.dataset.state).toBe(before);
  }, 120_000);
});

describe('the fixed cameras and the yard (STA-028)', () => {
  it('measures picture A without the yard and the pictures with horses and effects with it', async () => {
    window.history.replaceState({}, '', '/?testhooks&harness=stable&level=low&shot=aisle');
    settings = createSettingsService(fakeStore({ settings: {} }));
    engine = createFakeEngine({ level: 'low' });
    // the triangles and calls of the visible scene, as the renderer would count them
    engine.frameInfo = () => sceneStats(engine.stable.scene);
    screen = createStableHarnessScreen({ settings, t, services: { engine } });
    document.body.replaceChildren();
    document.body.append(screen.el);
    await tick();
    const yard = () => engine.stable.scene.getObjectByName('stable-outdoor');
    expect(yard().visible).toBe(false); // picture A: the stable inside only
    for (let i = 0; i < 4000 && screen.el.dataset.shot === ''; i += 1) {
      engine.step(1, 0.1);
      if (i % 20 === 0) await tick();
    }
    const shot = JSON.parse(screen.el.dataset.shot);
    expect(yard().visible).toBe(true); // shown for the effects, the programs and the roster
    expect(shot.a).toBeGreaterThan(0);
    expect(shot.a).toBeLessThanOrEqual(STABLE_LIMITS.low.staticTriangles);
    expect(shot.b).toBeGreaterThan(0);
    expect(shot.b).toBeLessThanOrEqual(STABLE_LIMITS.low.drawCalls);
  }, 60_000);
});

describe('the rolling step (STA-033c)', () => {
  it('lets the horse of box 3 lie down and get up again, with the others standing out on the pasture', async () => {
    const el = await openHarness({ level: 'low', step: 'pasture-roll' });
    const { state } = await arrive(el, 'pasture-roll');
    expect(state.scene.pasture.horses).toHaveLength(8);
    expect(state.scene.pasture.horses.filter((h) => h.lying)).toEqual([]);
    const seen = new Set();
    const lyingBoxes = new Set();
    for (let i = 0; i < 40 * 90 && !lyingBoxes.size; i += 1) {
      engine.step(1, 0.025);
      for (const h of engine.stable.debugState().pasture.horses) {
        seen.add(h.activity);
        if (h.lying) lyingBoxes.add(h.box);
      }
    }
    expect(seen.has('roll')).toBe(true);
    expect([...lyingBoxes]).toEqual([3]);
  }, 120000);
});

describe('the pasture step (STA-033a)', () => {
  it.each(['low', 'medium', 'high'])(
    'puts all eight horses on the pasture, in view, within the budget on %s',
    async (level) => {
      const el = await openHarness({ level, step: 'pasture-8' });
      const { state } = await arrive(el, 'pasture-8');
      const pasture = state.scene.pasture;
      expect(pasture.view).toBe(true);
      expect(pasture.shown).toBe(true);
      expect(pasture.horses).toHaveLength(8);
      // a horse that is out is not in its box: the page holds eight horses, not sixteen
      expect(Object.keys(state.scene.horses)).toEqual([]);
      expect(state.scene.cameraMoving).toBe(false);
      expect(state.metrics.estimateMB).toBeGreaterThan(0);
      const stats = sceneStats(engine.stable.scene);
      expect(stats.triangles).toBeLessThanOrEqual(STABLE_LIMITS[level].pastureTriangles);
    },
    120000,
  );
});
