import { describe, expect, it } from 'vitest';
import { createRideSession } from './ride-session.js';
import { createFreeMode } from './modes/free-mode.js';
import { createCourseMode } from './modes/course-mode.js';
import { FREE_LAYOUT, courseById } from '../domain/course/courses.js';
import { approachInfo } from '../domain/sim/geometry.js';
import { zoneForElement } from '../domain/sim/jump.js';
import { COMBI_DISTANCE, TUNING } from '../domain/sim/tuning.js';
import { PROGRESS_DEFAULTS } from '../domain/progress/progress.js';
import { createCourseRider } from '../../tests/support/autopilot.js';
import { fakeHost } from '../../tests/support/test-host.js';
import { fakeStore, fixedClock, seededRng } from '../../tests/support/test-ports.js';
import { createRidingUnit } from './riding-unit.js';
import { careFor, pendingMoveIns, selectHorse } from './stable-service.js';
import { createMoveInHorse, freshGrooming } from '../domain/stable/horse-record.js';

const DT = 1 / 60;
const NOW = '2026-01-02T03:04:05.000Z';

/** One cross in the middle of the arena; the horse starts at the given distance in front of it. */
const cross = { id: 'c', kind: 'cross', height: 0.45, spread: 0, x: 0, z: 0, rot: 0 };
const crossObstacles = [{ number: null, elements: [cross], directed: false }];

function crossMode({ distance, speed = 0, gallop = false, ...override } = {}) {
  return {
    ...createFreeMode(),
    obstacles: crossObstacles,
    startPose: () => ({ x: 0, z: -distance, heading: 0, speed, gallop }),
    ...override,
  };
}

function setup({ mode = createFreeMode(), settings, progress, rng = seededRng(1) } = {}) {
  const store = fakeStore({ settings, progress });
  const session = createRideSession({ mode, store, clock: fixedClock(NOW), rng });
  return { store, session, mode };
}

/** Steps until `done(out)` or the time is up; returns all commands and events collected. */
function run(session, input, { maxT = 8, done = () => false } = {}) {
  const all = { events: [], commands: [] };
  for (let t = 0; t < maxT; t += DT) {
    const out = session.step(DT, typeof input === 'function' ? input(session.view) : input);
    all.events.push(...out.events);
    all.commands.push(...out.commands);
    if (done(out)) break;
  }
  return all;
}

const ofType = (list, type) => list.filter((x) => x.type === type);

/** Presses Space once, in the first step, and then rides on until the stop condition. */
function pressOnce(session, done) {
  let pressed = false;
  return run(
    session,
    () => {
      const press = !pressed;
      pressed = true;
      return { jump: press };
    },
    { done },
  );
}

const landedIn = (out) => ofType(out.events, 'landed').length > 0;
const railDownIn = (out) => ofType(out.events, 'railDown').length > 0;

/** Trot at the cross and press Space in the takeoff zone so it is jumped. */
function jumpTheCross({ settings, progress, rng } = {}) {
  const z = zoneForElement(cross, TUNING.speeds.trotMax, TUNING);
  const mode = crossMode({ distance: z.near + 0.3, speed: TUNING.speeds.trotMax });
  const ctx = setup({ mode, settings, progress, rng });
  return { ...ctx, out: pressOnce(ctx.session, landedIn) };
}

describe('view', () => {
  it('starts at the mode start pose with all rails up and nothing highlighted (free mode)', () => {
    const { session } = setup();
    const { horse, rails, aid, highlight, finishMarked, lines, hud } = session.view;
    expect(horse).toMatchObject({
      x: FREE_LAYOUT.startPose.x,
      z: FREE_LAYOUT.startPose.z,
      heading: FREE_LAYOUT.startPose.heading,
      speed: 0,
      gait: 'halt',
      gallop: false,
    });
    expect(rails.get('f1')).toEqual([true]);
    expect(aid).toBeNull();
    expect(highlight).toBeNull();
    expect(finishMarked).toBe(false);
    expect(lines).toBeNull();
    expect(hud).toBeNull();
  });

  it('tells while a jump is in progress: from take-off through flight to landing (rule 4)', () => {
    const z = zoneForElement(cross, TUNING.speeds.trotMax, TUNING);
    const mode = crossMode({ distance: z.near + 0.3, speed: TUNING.speeds.trotMax });
    const { session } = setup({ mode });
    expect(session.view.jumping).toBe(false);
    const phases = new Set();
    let pressed = false;
    let sawJumping = false;
    run(
      session,
      () => {
        const press = !pressed;
        pressed = true;
        return { jump: press };
      },
      {
        done: () => {
          const { horse, jumping } = session.view;
          // the flag is exactly "a jump phase is set"
          expect(jumping).toBe(Boolean(horse.jump));
          if (horse.jump) phases.add(horse.jump.phase);
          sawJumping ||= jumping;
          return sawJumping && !jumping;
        },
      },
    );
    expect([...phases].sort()).toEqual(['flight', 'landing', 'takeoff']);
    expect(session.view.jumping).toBe(false);
  });

  it('tells while an obstacle is being approached, also without a jump (rule 4)', () => {
    const far = setup({ mode: crossMode({ distance: TUNING.approachDistance + 5 }) });
    expect(far.session.view.approaching).toBe(false);

    const near = setup({ mode: crossMode({ distance: TUNING.approachDistance - 2 }) });
    expect(near.session.view.approaching).toBe(true);
    expect(near.session.view.jumping).toBe(false);

    // walking away turns the horse round and ends the approach
    const away = setup({
      mode: {
        ...crossMode({ distance: TUNING.approachDistance - 2 }),
        startPose: () => ({ x: 0, z: -(TUNING.approachDistance - 2), heading: Math.PI, speed: 0 }),
      },
    });
    expect(away.session.view.approaching).toBe(false);
  });

  it('is approaching right up to take-off and no longer during the jump itself', () => {
    const z = zoneForElement(cross, TUNING.speeds.trotMax, TUNING);
    const mode = crossMode({ distance: z.near + 0.3, speed: TUNING.speeds.trotMax });
    const { session } = setup({ mode });
    expect(session.view.approaching).toBe(true);
    expect(session.view.jumping).toBe(false);
    let pressed = false;
    run(
      session,
      () => {
        const press = !pressed;
        pressed = true;
        return { jump: press };
      },
      { done: () => session.view.jumping },
    );
    // busy for the ride screen is jumping || approaching: there is no gap between the two
    expect(session.view.jumping).toBe(true);
  });

  it('describes the mode for the screen: obstacles, flags, quit target', () => {
    const { session } = setup({ mode: createCourseMode({ courseId: 2 }) });
    expect(session.modeId).toBe('course');
    expect(session.flags).toBe(true);
    expect(session.quitScreen).toBe('courseSelect');
    expect(session.quitLabelKey).toBe('pause.toSelect');
    expect(session.obstacles.length).toBeGreaterThan(0);
  });

  it('exposes mode data of a course: lines with label keys, highlight and HUD model', () => {
    const { session } = setup({ mode: createCourseMode({ courseId: 1 }) });
    const { lines, highlight, hud, finishMarked } = session.view;
    expect(lines.labelKeys).toEqual({
      start: 'prestart.legendStart',
      finish: 'prestart.legendFinish',
    });
    expect(highlight.number).toBe(1);
    expect(hud).toMatchObject({ phase: 'prestart', faults: 0 });
    expect(finishMarked).toBe(false);
  });
});

describe('view reuse (no per-frame allocation)', () => {
  it('returns the same view object on every read, with fresh content', () => {
    const { session } = setup();
    const first = session.view;
    session.step(DT, { throttle: 1 });
    expect(session.view).toBe(first);
    expect(session.view.horse.speed).toBeGreaterThan(0);
  });

  it('reuses one aid object while the aid is shown and drops it with null when not', () => {
    const aidOn = { current: true };
    const mode = crossMode({
      distance: 10,
      aidTarget: () => (aidOn.current ? { elementId: 'c', dir: 1 } : null),
    });
    const { session } = setup({ mode });
    const aid = session.view.aid;
    expect(aid).not.toBeNull();
    session.step(DT, { throttle: 1 });
    expect(session.view.aid).toBe(aid);
    aidOn.current = false;
    expect(session.view.aid).toBeNull();
    aidOn.current = true;
    expect(session.view.aid).toMatchObject({ elementId: 'c', dir: 1 });
  });

  it('returns shared empty lists for steps without commands', () => {
    const { session } = setup();
    const a = session.step(DT, {});
    const b = session.step(DT, {});
    expect(a.commands).toHaveLength(0);
    expect(a.commands).toBe(b.commands);
  });
});

describe('step', () => {
  it('moves the horse with the input and returns sim events', () => {
    const { session } = setup();
    const z0 = session.view.horse.z;
    const out = session.step(DT, { throttle: 1 });
    expect(out).toEqual({ events: [], commands: [] });
    run(session, { throttle: 1 }, { maxT: 1 });
    expect(session.view.horse.z).toBeGreaterThan(z0);
  });

  it('ignores a step with dt 0 (nothing moves, no events)', () => {
    const { session } = setup();
    const snapshot = { ...session.view.horse };
    expect(session.step(0, { throttle: 1 })).toEqual({ events: [], commands: [] });
    expect(session.view.horse).toEqual(snapshot);
  });
});

describe('jump counting and instant badges (rules 40, 45, 49)', () => {
  it('counts a jump at once, saves it and announces the first-jump badge', () => {
    const { store, out } = jumpTheCross();
    expect(store.data.progress.jumps).toBe(1);
    expect(store.data.progress.badges.firstJump).toBe(NOW);
    expect(ofType(out.commands, 'badges')).toEqual([{ type: 'badges', ids: ['firstJump'] }]);
  });

  it('announces a badge only once and counts every further jump', () => {
    const { store, session } = jumpTheCross();
    session.restart();
    const second = pressOnce(session, landedIn);
    expect(store.data.progress.jumps).toBe(2);
    expect(ofType(second.commands, 'badges')).toEqual([]);
  });

  it('announces the jump mouse with the 100th jump', () => {
    const { out } = jumpTheCross({ progress: { jumps: 99, badges: { firstJump: NOW } } });
    expect(ofType(out.commands, 'badges')).toEqual([{ type: 'badges', ids: ['jumpMouse'] }]);
  });

  it('asks for takeoff and landing sounds', () => {
    const { out } = jumpTheCross();
    const sounds = ofType(out.commands, 'sound').map((c) => c.name);
    expect(sounds).toContain('takeoff');
    expect(sounds).toContain('landing');
  });
});

describe('knockdown, feedback and rebuild timers', () => {
  /** Jumps the cross very close to the takeoff limit with a rng that always knocks the rail. */
  const knockSetup = () => {
    const z = zoneForElement(cross, TUNING.speeds.trotMax, TUNING);
    const mode = crossMode({ distance: z.reach - 0.05, speed: TUNING.speeds.trotMax });
    return setup({ mode, rng: () => 0 });
  };

  it('plays the rail-down sound and gives knockdown feedback', () => {
    const { session } = knockSetup();
    const out = pressOnce(session, landedIn);
    expect(ofType(out.commands, 'sound').map((c) => c.name)).toContain('railDown');
    expect(ofType(out.commands, 'feedback')).toEqual([
      { type: 'feedback', key: 'feedback.knockdown' },
    ]);
  });

  it('rebuilds the rails after the delay the mode asked for', () => {
    const { session } = knockSetup();
    pressOnce(session, railDownIn);
    expect(session.view.rails.get('c')).toEqual([false]);
    run(session, {}, { maxT: TUNING.rebuildDelayS - 0.5 });
    expect(session.view.rails.get('c')).toEqual([false]);
    run(session, {}, { maxT: 1 });
    expect(session.view.rails.get('c')).toEqual([true]);
  });

  it('forgets pending rebuilds on restart and puts all rails up', () => {
    const { session } = knockSetup();
    pressOnce(session, railDownIn);
    session.restart();
    expect(session.view.rails.get('c')).toEqual([true]);
  });
});

describe('mode-requested immediate rebuild', () => {
  it('rebuilds at once and cancels a pending delayed rebuild of the same element', () => {
    const z = zoneForElement(cross, TUNING.speeds.trotMax, TUNING);
    let requested = false;
    const base = crossMode({ distance: z.reach - 0.05, speed: TUNING.speeds.trotMax });
    const mode = {
      ...base,
      onEvents(events, host) {
        for (const e of events) {
          if (e.type === 'railDown') host.rebuildIn(e.elementId, 100);
          if (e.type === 'landed') {
            requested = true;
            host.rebuildNow(e.elementId);
          }
        }
      },
    };
    const { session } = setup({ mode, rng: () => 0 });
    pressOnce(session, () => requested);
    expect(session.view.rails.get('c')).toEqual([true]);
  });
});

describe('mode-requested cancel of a pending rebuild', () => {
  it('keeps the rails down when the mode cancels the delayed rebuild of an element', () => {
    const z = zoneForElement(cross, TUNING.speeds.trotMax, TUNING);
    const base = crossMode({ distance: z.reach - 0.05, speed: TUNING.speeds.trotMax });
    const mode = {
      ...base,
      onEvents(events, host) {
        for (const e of events) {
          if (e.type === 'railDown') host.rebuildIn(e.elementId, 1);
          if (e.type === 'landed') host.cancelRebuild(e.elementId);
        }
      },
    };
    const { session } = setup({ mode, rng: () => 0 });
    pressOnce(session, railDownIn);
    run(session, {}, { maxT: 3 });
    expect(session.view.rails.get('c')).toEqual([false]);
  });

  it('ignores a cancel for an element without a pending rebuild', () => {
    const base = crossMode({ distance: 10 });
    const mode = { ...base, onEvents: (_e, host) => host.cancelRebuild('unknown') };
    const { session } = setup({ mode });
    expect(() => session.step(DT, { throttle: 1 })).not.toThrow();
  });
});

describe('end of a gallop', () => {
  it('asks the input to end the gallop when the horse is stopped at the fence', () => {
    const z = zoneForElement(cross, TUNING.speeds.canterMin, TUNING);
    const mode = crossMode({ distance: z.far + 2, speed: TUNING.speeds.canterMin, gallop: true });
    const { session } = setup({ mode });
    const out = run(
      session,
      { gallop: true, throttle: 1 },
      {
        maxT: 20,
        done: (o) => ofType(o.commands, 'endGallop').length > 0,
      },
    );
    expect(ofType(out.events, 'gallopEnded').length).toBeGreaterThan(0);
    expect(ofType(out.commands, 'endGallop')).toEqual([{ type: 'endGallop' }]);
  });
});

describe('end of a gallop by a refusal at speed', () => {
  it('refuses a canter that is too slow for the oxer: endGallop command and no gallop', () => {
    const oxer = { id: 'o', kind: 'oxer', height: 0.85, spread: 0.7, x: 0, z: 0, rot: 0 };
    const mode = crossMode({
      distance: 9,
      speed: TUNING.speeds.canterMin,
      gallop: true,
      obstacles: [{ number: null, elements: [oxer], directed: false }],
    });
    const { session } = setup({ mode });
    // Shift stays held and the throttle is released: the canter stays at its minimum speed
    const out = run(
      session,
      { gallop: true, throttle: 0 },
      { maxT: 8, done: (o) => ofType(o.events, 'refusal').length > 0 },
    );
    expect(ofType(out.events, 'refusal')).toEqual([
      expect.objectContaining({ elementId: 'o', reason: 'speed' }),
    ]);
    expect(ofType(out.commands, 'endGallop')).toEqual([{ type: 'endGallop' }]);
    expect(session.view.horse.gallop).toBe(false);
  });
});

describe('refusal feedback', () => {
  it('gives feedback when the horse refuses (walking at the cross, free mode)', () => {
    const mode = crossMode({ distance: 4, speed: 1.2 });
    const { session } = setup({ mode });
    const out = run(
      session,
      { throttle: 0 },
      { maxT: 8, done: (o) => ofType(o.events, 'refusal').length > 0 },
    );
    expect(ofType(out.events, 'refusal').length).toBeGreaterThan(0);
    expect(ofType(out.commands, 'feedback')).toEqual([
      { type: 'feedback', key: 'feedback.refusal' },
    ]);
  });
});

describe('rein-back at session level (rule 9)', () => {
  it('shows the back gait in the view and plays no sound for it', () => {
    const { session } = setup({ mode: crossMode({ distance: 8 }) });
    const out = run(session, { throttle: -1 }, { maxT: 2 });
    expect(session.view.horse.gait).toBe('back');
    expect(session.view.horse.speed).toBeLessThan(0);
    expect(ofType(out.commands, 'sound')).toEqual([]);
    expect(session.view.aid).toBeNull();
  });

  it('Space does not jump a backing horse and no jump is counted', () => {
    const { session, store } = setup({ mode: crossMode({ distance: 1.5 }) });
    const out = run(session, { throttle: -1, jump: true }, { maxT: 3 });
    expect(ofType(out.events, 'takeoff')).toEqual([]);
    expect(store.data.progress.jumps).toBe(0);
  });

  it('backing over the start line does not start a course ride', () => {
    const course = courseById(1);
    const { session } = setup({ mode: createCourseMode({ courseId: 1 }) });
    const horse = session.view.horse;
    const [dx, dz] = course.start.dir;
    const faces = () => Math.sin(horse.heading) * dx + Math.cos(horse.heading) * dz;
    // turn around on the spot (facing away from the line), then back toward and over it
    run(session, { steer: 1 }, { maxT: 10, done: () => faces() < -0.99 });
    expect(faces()).toBeLessThan(-0.9);
    const lineA = course.start.a;
    const along = () => (horse.x - lineA[0]) * dx + (horse.z - lineA[1]) * dz;
    expect(along()).toBeLessThan(0);
    run(session, { throttle: -1 }, { maxT: 60, done: () => along() > 0.5 });
    expect(along()).toBeGreaterThan(0.5);
    expect(session.view.hud.phase).toBe('prestart');
  });
});

describe('jump aid', () => {
  it('is null when the mode shows none', () => {
    const { session } = setup({ mode: crossMode({ distance: 10, aidTarget: () => null }) });
    expect(session.view.aid).toBeNull();
  });

  it('combines the mode target with the sim zone (also at a halt)', () => {
    const mode = crossMode({ distance: 10, aidTarget: () => ({ elementId: 'c', dir: 1 }) });
    const { session } = setup({ mode });
    const zone = zoneForElement(cross, 0, TUNING);
    expect(session.view.aid).toEqual({
      elementId: 'c',
      dir: 1,
      zone: { far: zone.far, near: zone.near, lastPoint: zone.lastPoint, reach: zone.reach },
    });
  });

  it('uses the current speed for the zone', () => {
    const speed = TUNING.speeds.trotMax;
    const mode = crossMode({ distance: 10, speed, aidTarget: () => ({ elementId: 'c', dir: 1 }) });
    const { session } = setup({ mode });
    expect(session.view.aid.zone.far).toBe(zoneForElement(cross, speed, TUNING).far);
  });

  it('hands the approached element and the saved settings to the mode (free mode, rule 42)', () => {
    const mode = {
      ...createFreeMode(),
      obstacles: crossObstacles,
      startPose: () => ({ x: 0, z: -10, heading: 0 }),
    };
    const on = setup({ mode, settings: { aidFree: true } });
    expect(on.session.view.aid).toMatchObject({ elementId: 'c', dir: 1 });
    const off = setup({ mode: { ...mode }, settings: { aidFree: false } });
    expect(off.session.view.aid).toBeNull();
  });

  it('follows a settings change without a restart', () => {
    const mode = {
      ...createFreeMode(),
      obstacles: crossObstacles,
      startPose: () => ({ x: 0, z: -10, heading: 0 }),
    };
    const { session, store } = setup({ mode, settings: { aidFree: false } });
    expect(session.view.aid).toBeNull();
    store.update('settings', (s) => ({ ...s, aidFree: true }));
    expect(session.view.aid).not.toBeNull();
  });
});

describe('restart', () => {
  it('puts the horse back, resets the mode and asks to reset the touch gallop', () => {
    let restarts = 0;
    const mode = { ...createFreeMode(), onRestart: () => (restarts += 1) };
    const { session } = setup({ mode });
    const start = { ...session.view.horse };
    run(session, { throttle: 1 }, { maxT: 2 });
    expect(session.view.horse.z).not.toBe(start.z);
    const before = restarts;
    const out = session.restart();
    expect(out.commands).toEqual([{ type: 'resetTouchGallop' }]);
    expect(restarts).toBe(before + 1);
    expect(session.view.horse).toMatchObject({ x: start.x, z: start.z, speed: 0 });
  });

  it('never asks for the start signal: it belongs to "Go" on the pre-start card', () => {
    const { session } = setup({ mode: createCourseMode({ courseId: 1 }) });
    const all = run(session, { throttle: 1 }, { maxT: 3 });
    all.commands.push(...session.restart().commands);
    all.commands.push(...run(session, { throttle: 1 }, { maxT: 1 }).commands);
    const sounds = ofType(all.commands, 'sound').map((c) => c.name);
    expect(sounds).not.toContain('startSignal');
  });

  it('starts a fresh course run', () => {
    const { session } = setup({ mode: createCourseMode({ courseId: 1 }) });
    run(session, { throttle: 1 }, { maxT: 3 });
    session.restart();
    expect(session.view.hud).toMatchObject({ phase: 'prestart', timeCs: 0 });
  });
});

describe('finishing a course ride', () => {
  const result = {
    courseId: 1,
    timeCs: 5000,
    faults: { knockdowns: 0, refusals: 0, timeFaults: 0, total: 0 },
    stars: 3,
    cleanOxer: false,
    cleanCombination: false,
  };
  const finishingMode = () => ({
    ...createFreeMode(),
    update: () => ({ finished: { screen: 'results', result, params: { courseId: 1 } } }),
  });

  it('saves the ride and emits a finished command with the results params', () => {
    const { session, store } = setup({ mode: finishingMode() });
    const out = session.step(DT, {});
    expect(store.data.progress.finishedRides).toBe(1);
    expect(store.data.progress.unlocked).toBe(2);
    const finished = ofType(out.commands, 'finished');
    expect(finished).toHaveLength(1);
    expect(finished[0].screen).toBe('results');
    expect(finished[0].params).toMatchObject({
      courseId: 1,
      result,
      isNewBest: true,
      unlockedCourse: 2,
    });
    expect(finished[0].params.awarded).toContain('clean');
    expect(store.data.progress.badges.clean).toBe(NOW);
  });

  it('finishes only once, further steps do nothing', () => {
    const { session, store } = setup({ mode: finishingMode() });
    session.step(DT, {});
    expect(session.step(DT, {})).toEqual({ events: [], commands: [] });
    expect(store.data.progress.finishedRides).toBe(1);
  });

  it('can ride again after a restart', () => {
    const { session, store } = setup({ mode: finishingMode() });
    session.step(DT, {});
    session.restart();
    expect(ofType(session.step(DT, {}).commands, 'finished')).toHaveLength(1);
    expect(store.data.progress.finishedRides).toBe(2);
  });
});

describe('course ride with the real course mode', () => {
  it('does not finish or save anything on the way', () => {
    const { session, store } = setup({ mode: createCourseMode({ courseId: 1 }) });
    const out = run(session, { throttle: 1 }, { maxT: 3 });
    expect(ofType(out.commands, 'finished')).toEqual([]);
    expect(store.data.progress.finishedRides).toBe(0);
  });
});

describe('jump counting at session level (rule 40)', () => {
  const a = { id: 'a', kind: 'vertical', height: 0.7, spread: 0, x: 0, z: 0, rot: 0 };
  const b = { ...a, id: 'b', z: COMBI_DISTANCE };
  const comboMode = () => ({
    ...createFreeMode(),
    obstacles: [{ number: null, elements: [a, b], directed: false }],
    startPose: () => ({
      x: 0,
      z: -14,
      heading: 0,
      speed: TUNING.speeds.canterMedium,
      gallop: true,
    }),
  });

  /** Canter input: Space for each element in turn once its distance is below `aim(zone)`. */
  function pressInTurn(elements, aim = (zone) => (zone.near + zone.far) / 2) {
    const pressed = new Set();
    return (view) => {
      const horse = view.horse;
      const el = elements.find((e) => !pressed.has(e.id));
      const info = el && approachInfo(el, horse, TUNING.approachDistance);
      if (el && !horse.jump && info?.approaching) {
        if (info.distance <= aim(zoneForElement(el, horse.speed, TUNING))) {
          pressed.add(el.id);
          return { gallop: true, jump: true };
        }
      }
      return { gallop: true };
    };
  }

  it('counts a knocked jump too', () => {
    const z = zoneForElement(cross, TUNING.speeds.trotMax, TUNING);
    const mode = crossMode({ distance: z.reach - 0.05, speed: TUNING.speeds.trotMax });
    const { session, store } = setup({ mode, rng: () => 0 });
    const out = pressOnce(session, landedIn);
    expect(ofType(out.events, 'landed')[0].knocked).toBe(true);
    expect(store.data.progress.jumps).toBe(1);
  });

  it('does not count a refusal', () => {
    const { session, store } = setup({ mode: crossMode({ distance: 4, speed: 1.2 }) });
    const out = run(
      session,
      { throttle: 0 },
      { maxT: 8, done: (o) => ofType(o.events, 'refusal').length > 0 },
    );
    expect(ofType(out.events, 'refusal')).toHaveLength(1);
    run(session, { throttle: 0 }, { maxT: 2 });
    expect(store.data.progress.jumps).toBe(0);
  });

  it('asks for the end of the gallop after a refusal while walking', () => {
    // walking at the cross: refuse at the last point (the canter variant is above)
    const mode = crossMode({ distance: 4, speed: 1.2 });
    const { session } = setup({ mode });
    const out = run(
      session,
      { throttle: 0 },
      { maxT: 8, done: (o) => ofType(o.events, 'refusal').length > 0 },
    );
    expect(ofType(out.events, 'gallopEnded')).toEqual([{ type: 'gallopEnded', reason: 'refusal' }]);
    expect(ofType(out.commands, 'endGallop')).toEqual([{ type: 'endGallop' }]);
  });

  it('does not count a hop', () => {
    const mode = crossMode({ distance: 25, speed: TUNING.speeds.trotMedium });
    const { session, store } = setup({ mode });
    const out = pressOnce(session, (o) => ofType(o.events, 'hop').length > 0);
    expect(ofType(out.events, 'hop')).toHaveLength(1);
    run(session, {}, { maxT: 1 });
    expect(store.data.progress.jumps).toBe(0);
  });

  it('counts both parts of a combination: two jumps', () => {
    const { session, store } = setup({ mode: comboMode() });
    const out = run(session, pressInTurn([a, b]), {
      maxT: 8,
      done: () => store.data.progress.jumps >= 2,
    });
    expect(ofType(out.events, 'landed').map((e) => e.elementId)).toEqual(['a', 'b']);
    expect(store.data.progress.jumps).toBe(2);
  });

  it('part a can be knocked while part b stays clean (and both count)', () => {
    // only the first knockdown draw falls: a is taken beyond the far end of its zone (risk > 0)
    let draws = 0;
    const rng = () => (draws++ === 0 ? 0 : 0.99);
    const { session, store } = setup({ mode: comboMode(), rng });
    const out = run(
      session,
      pressInTurn([a, b], (zone) => zone.far + 0.4),
      {
        maxT: 8,
        done: () => store.data.progress.jumps >= 2,
      },
    );
    const landed = ofType(out.events, 'landed');
    expect(landed.map((e) => [e.elementId, e.knocked])).toEqual([
      ['a', true],
      ['b', false],
    ]);
    expect(ofType(out.events, 'railDown').map((e) => e.elementId)).toEqual(['a']);
    expect(session.view.rails.get('a')).toEqual([false]);
    expect(session.view.rails.get('b')).toEqual([true]);
    expect(store.data.progress.jumps).toBe(2);
  });
});

describe('fall direction for the 3D view', () => {
  const knockFrom = (dir) => {
    const z = zoneForElement(cross, TUNING.speeds.trotMax, TUNING);
    const mode = crossMode({
      distance: z.reach - 0.05,
      speed: TUNING.speeds.trotMax,
      startPose: () => ({
        x: 0,
        z: -dir * (z.reach - 0.05),
        heading: dir > 0 ? 0 : Math.PI,
        speed: TUNING.speeds.trotMax,
      }),
    });
    const { session } = setup({ mode, rng: () => 0 });
    pressOnce(session, railDownIn);
    return session;
  };

  it('is empty at the start', () => {
    const { session } = setup({ mode: crossMode({ distance: 10 }) });
    expect(session.view.fallDirs).toBeInstanceOf(Map);
    expect(session.view.fallDirs.size).toBe(0);
  });

  it('remembers the jump direction of the last fall per element', () => {
    expect(knockFrom(1).view.fallDirs.get('c')).toBe(1);
    expect(knockFrom(-1).view.fallDirs.get('c')).toBe(-1);
  });

  it('forgets the fall directions on restart', () => {
    const session = knockFrom(1);
    session.restart();
    expect(session.view.fallDirs.size).toBe(0);
  });

  it('keeps the same Map object, so the view can hold on to it', () => {
    const session = knockFrom(1);
    expect(session.view.fallDirs).toBe(session.view.fallDirs);
  });
});

describe('settings are cached, not read every frame', () => {
  const countingStore = (settings) => {
    const store = fakeStore({ settings });
    const calls = { get: 0, listeners: 0 };
    const get = store.get;
    return {
      ...store,
      calls,
      get(section) {
        if (section === 'settings') calls.get += 1;
        return get(section);
      },
      onChange(section, fn) {
        calls.listeners += 1;
        const off = store.onChange(section, fn);
        return () => {
          calls.listeners -= 1;
          off();
        };
      },
    };
  };
  const freeNearCross = () => ({
    ...createFreeMode(),
    obstacles: crossObstacles,
    startPose: () => ({ x: 0, z: -10, heading: 0 }),
  });

  it('does not read the settings (a deep copy) on every view access', () => {
    const store = countingStore({ aidFree: true });
    const session = createRideSession({
      mode: freeNearCross(),
      store,
      clock: fixedClock(NOW),
      rng: seededRng(1),
    });
    const before = store.calls.get;
    for (let i = 0; i < 100; i++) session.view;
    expect(store.calls.get).toBe(before);
  });

  it('follows a change through the store notification', () => {
    const store = countingStore({ aidFree: false });
    const session = createRideSession({
      mode: freeNearCross(),
      store,
      clock: fixedClock(NOW),
      rng: seededRng(1),
    });
    expect(session.view.aid).toBeNull();
    store.update('settings', (s) => ({ ...s, aidFree: true }));
    expect(session.view.aid).not.toBeNull();
  });

  it('dispose() stops listening', () => {
    const store = countingStore({ aidFree: false });
    const session = createRideSession({
      mode: freeNearCross(),
      store,
      clock: fixedClock(NOW),
      rng: seededRng(1),
    });
    expect(store.calls.listeners).toBe(1);
    session.dispose();
    expect(store.calls.listeners).toBe(0);
  });
});

describe('finish signal sound', () => {
  const result = {
    courseId: 1,
    timeCs: 5000,
    faults: { knockdowns: 0, refusals: 0, timeFaults: 0, total: 0 },
    stars: 3,
    cleanOxer: false,
    cleanCombination: false,
  };

  it('is commanded right before the finished command on a real finish', () => {
    const mode = {
      ...createFreeMode(),
      update: () => ({ finished: { screen: 'results', result, params: { courseId: 1 } } }),
    };
    const { session } = setup({ mode });
    const { commands } = session.step(DT, {});
    const types = commands.map((c) => c.type);
    expect(types.at(-1)).toBe('finished');
    expect(commands.at(-2)).toEqual({ type: 'sound', name: 'finishSignal' });
    expect(commands.filter((c) => c.name === 'finishSignal')).toHaveLength(1);
  });

  it('is not commanded when the finish line is crossed too early (obstacles missing)', () => {
    const mode = createCourseMode({ courseId: 1 });
    const { finish, start } = courseById(1);
    const [dx, dz] = finish.dir;
    const mid = [(finish.a[0] + finish.b[0]) / 2, (finish.a[1] + finish.b[1]) / 2];
    mode.startPose = () => ({
      x: mid[0] - dx * 2,
      z: mid[1] - dz * 2,
      heading: Math.atan2(dx, dz),
      speed: TUNING.speeds.trotMedium,
    });
    const { session } = setup({ mode });
    // the ride is on, but no obstacle was jumped yet
    const sm = [(start.a[0] + start.b[0]) / 2, (start.a[1] + start.b[1]) / 2];
    mode.update(
      0,
      {
        prev: { x: sm[0] - start.dir[0], z: sm[1] - start.dir[1] },
        horse: { x: sm[0] + start.dir[0], z: sm[1] + start.dir[1] },
      },
      fakeHost(),
    );
    expect(session.view.hud.phase).toBe('riding');
    const out = run(session, { throttle: 0 }, { maxT: 2 });
    expect(session.view.hud.missingHint).toBe(1);
    expect(ofType(out.commands, 'finished')).toEqual([]);
    expect(out.commands.filter((c) => c.name === 'finishSignal')).toEqual([]);
  });
});

describe('abort without credit (rules 40, 49)', () => {
  /** Rides course 1 with the autopilot until the start line is crossed and a jump counted. */
  function rideUntilFirstJump(store) {
    const rider = createCourseRider(1, { store });
    const commands = [];
    let started = false;
    for (let t = 0; t < 120 && store.data.progress.jumps < 1; t += DT) {
      commands.push(...rider.step().commands);
      started ||= rider.session.view.hud.phase === 'riding';
    }
    expect(started).toBe(true);
    expect(store.data.progress.jumps).toBeGreaterThanOrEqual(1);
    return { rider, commands };
  }

  it('gives no credit for a ride that was left after the start and a jump', () => {
    const store = fakeStore();
    const { rider, commands } = rideUntilFirstJump(store);
    const jumps = store.data.progress.jumps;
    rider.session.restart();
    expect(ofType(commands, 'finished')).toEqual([]);
    expect(store.data.progress).toMatchObject({
      unlocked: 1,
      courses: {},
      finishedRides: 0,
      jumps,
    });
    expect(jumps).toBeGreaterThan(0);
    expect(rider.session.view.hud.phase).toBe('prestart');
  });

  it('awards no ride-end badges on abort, even when every condition would hold', () => {
    const allThreeStars = Object.fromEntries(
      [1, 2, 3, 4, 5].map((id) => [String(id), { faults: 0, timeCs: 5000, stars: 3 }]),
    );
    const store = fakeStore({
      progress: { ...PROGRESS_DEFAULTS, finishedRides: 10, unlocked: 5, courses: allThreeStars },
    });
    const { rider, commands } = rideUntilFirstJump(store);
    const more = rider.session.restart().commands;
    expect(ofType([...commands, ...more], 'finished')).toEqual([]);
    expect(store.data.progress.finishedRides).toBe(10);
    const rideEnd = ['clean', 'oxerPro', 'comboPro', 'allOpen', 'starRider', 'busy'];
    for (const id of rideEnd) expect(store.data.progress.badges).not.toHaveProperty(id);
    // only instant badges may come up during an aborted ride
    const announced = ofType([...commands, ...more], 'badges').flatMap((c) => c.ids);
    for (const id of announced) expect(['firstJump', 'jumpMouse']).toContain(id);
  });
});

// --- riding unit, horse of the ride and new horses (STA-008) ---

/** Stand-in for the riding unit that records what the session reports. */
function spyUnit() {
  const calls = [];
  return {
    calls,
    addRidingTime: (dt) => calls.push(['time', dt]),
    courseFinished: () => calls.push(['courseFinished']),
    start: () => {},
    boosted: false,
  };
}

const cleanResult = {
  courseId: 1,
  timeCs: 5000,
  faults: { knockdowns: 0, refusals: 0, timeFaults: 0, total: 0 },
  stars: 3,
  cleanOxer: false,
  cleanCombination: false,
};

/** A mode that ends the ride in its first step. */
const finishingNow = (result = cleanResult) => ({
  ...createFreeMode(),
  update: () => ({
    finished: { screen: 'results', result, params: { courseId: result.courseId } },
  }),
});

const stableWithHorse3 = (extra = {}) => ({
  horses: { 1: fakeStore().data.stable.horses[1], 3: createMoveInHorse(3) },
  metBoxes: [2, 3],
  ...extra,
});

const badgeStamps = (...ids) => Object.fromEntries(ids.map((id) => [id, NOW]));

function sessionWith({ mode = createFreeMode(), store = fakeStore(), ridingUnit } = {}) {
  const session = createRideSession({
    mode,
    store,
    clock: fixedClock(NOW),
    rng: seededRng(1),
    ridingUnit,
  });
  return { session, store };
}

/** Steps for `seconds` of sim time without input (free mode). */
function idle(session, seconds) {
  for (let t = 0; t < seconds - 1e-9; t += DT) session.step(DT, {});
}

/** Rides course 1 to the end with the autopilot; returns the commands. */
function rideToEnd(rider) {
  const commands = [];
  for (let t = 0; t < 400 && !commands.some((c) => c.type === 'finished'); t += DT) {
    commands.push(...rider.step().commands);
  }
  return commands;
}

const finishedOf = (commands) => ofType(commands, 'finished')[0];

describe('pure riding time reported to the riding unit (R14)', () => {
  it('reports every step of a free ride', () => {
    const ridingUnit = spyUnit();
    const { session } = sessionWith({ ridingUnit });
    session.step(0.02, {});
    session.step(0.05, {});
    expect(ridingUnit.calls).toEqual([
      ['time', 0.02],
      ['time', 0.05],
    ]);
  });

  it('reports the steps of a course ride from the pre-start phase on', () => {
    const ridingUnit = spyUnit();
    const { session } = sessionWith({ mode: createCourseMode({ courseId: 1 }), ridingUnit });
    expect(session.view.hud.phase).toBe('prestart');
    session.step(DT, {});
    expect(ridingUnit.calls).toEqual([['time', DT]]);
  });

  it('reports nothing after the end of the ride (results screen)', () => {
    const ridingUnit = spyUnit();
    const { session } = sessionWith({ mode: finishingNow(), ridingUnit });
    session.step(DT, {});
    const before = ridingUnit.calls.length;
    session.step(DT, {});
    session.step(DT, {});
    expect(ridingUnit.calls).toHaveLength(before);
  });

  it('reports a finished ride once, after its last step, and aborted rides never', () => {
    const ridingUnit = spyUnit();
    const { session } = sessionWith({ mode: finishingNow(), ridingUnit });
    session.step(DT, {});
    expect(ridingUnit.calls).toEqual([['time', DT], ['courseFinished']]);
    session.step(DT, {});
    expect(ridingUnit.calls.filter(([kind]) => kind === 'courseFinished')).toHaveLength(1);

    const aborted = spyUnit();
    const rider = createCourseRider(1, { ridingUnit: aborted });
    for (let i = 0; i < 600; i++) rider.step();
    rider.session.restart();
    expect(aborted.calls.some(([kind]) => kind === 'courseFinished')).toBe(false);
  });

  it('works without a riding unit', () => {
    const { session } = sessionWith({ mode: finishingNow() });
    expect(() => session.step(DT, {})).not.toThrow();
  });
});

describe('riding unit with the real service', () => {
  const openCount = (store, box = 1) => {
    const { needs } = store.data.stable.horses[box];
    return [needs.hunger, needs.thirst, needs.sweaty, needs.grooming !== null].filter(Boolean)
      .length;
  };
  const rideScreen = (unit) => unit.onScreen('ride');

  it('a finished course ride opens the needs of the horse', () => {
    const store = fakeStore();
    const ridingUnit = createRidingUnit({ store });
    rideScreen(ridingUnit);
    const rider = createCourseRider(1, { store, ridingUnit });
    const finished = finishedOf(rideToEnd(rider));
    expect(finished).toBeDefined();
    expect(store.data.stable.horses[1].needs).toMatchObject({
      hunger: true,
      thirst: true,
      sweaty: true,
    });
    expect(store.data.stable.horses[1].needs.grooming).toEqual(freshGrooming());
    expect(store.data.stable.horses[1].boxState).toBe('dirty');
    expect(store.data.stable.horses[1].extrasGiven).toBe(0);
  });

  it('free riding opens the needs only with the minimum riding time', () => {
    const store = fakeStore();
    const ridingUnit = createRidingUnit({ store });
    rideScreen(ridingUnit);
    const { session } = sessionWith({ store, ridingUnit });
    idle(session, 44);
    expect(openCount(store)).toBe(0);
    idle(session, 2);
    expect(openCount(store)).toBe(4);
  });

  it('an aborted course ride under the minimum leaves the horse as it was', () => {
    const store = fakeStore();
    const before = structuredClone(store.data.stable);
    const ridingUnit = createRidingUnit({ store });
    rideScreen(ridingUnit);
    const rider = createCourseRider(1, { store, ridingUnit });
    for (let t = 0; t < 30; t += DT) rider.step();
    rider.session.restart();
    expect(store.data.stable.horses).toEqual(before.horses);
    expect(openCount(store)).toBe(0);
  });

  it('continuing the same unit after an abort reaches the minimum', () => {
    const store = fakeStore();
    const ridingUnit = createRidingUnit({ store });
    rideScreen(ridingUnit);
    const rider = createCourseRider(1, { store, ridingUnit });
    for (let t = 0; t < 30; t += DT) rider.step();
    rider.session.restart();
    expect(openCount(store)).toBe(0);
    for (let t = 0; t < 16; t += DT) rider.step();
    expect(openCount(store)).toBe(4);
  });

  it('two aborted course rides in new sessions add up in one unit', () => {
    const store = fakeStore();
    const ridingUnit = createRidingUnit({ store });
    rideScreen(ridingUnit);
    const first = createCourseRider(1, { store, ridingUnit });
    for (let t = 0; t < 30; t += DT) first.step();
    first.session.restart();
    for (const name of ['results', 'courseSelect', 'prestart', 'ride']) ridingUnit.onScreen(name);
    expect(openCount(store)).toBe(0);
    const second = createCourseRider(1, { store, ridingUnit });
    for (let t = 0; t < 16; t += DT) second.step();
    expect(openCount(store)).toBe(4);
  });

  it('restarting the session keeps the unit and its time', () => {
    const store = fakeStore();
    const ridingUnit = createRidingUnit({ store });
    rideScreen(ridingUnit);
    const { session } = sessionWith({ store, ridingUnit });
    idle(session, 30);
    session.restart();
    expect(openCount(store)).toBe(0);
    idle(session, 16);
    expect(openCount(store)).toBe(4);
  });

  it('care given after the first finished ride stays given in the second one of the unit', () => {
    const store = fakeStore();
    const ridingUnit = createRidingUnit({ store });
    rideScreen(ridingUnit);
    expect(finishedOf(rideToEnd(createCourseRider(1, { store, ridingUnit })))).toBeDefined();
    for (const name of ['results', 'prestart', 'ride']) ridingUnit.onScreen(name);
    careFor(store, 1, { type: 'feed', food: 'hay' });
    expect(finishedOf(rideToEnd(createCourseRider(1, { store, ridingUnit })))).toBeDefined();
    expect(store.data.stable.horses[1].needs.hunger).toBe(false);
  });

  it('a horse with open needs rides exactly like a cared-for one', () => {
    const open = fakeStore();
    const base = fakeStore();
    const unit = createRidingUnit({ store: open });
    unit.onScreen('ride');
    unit.courseFinished();
    expect(openCount(open)).toBe(4);
    const z = zoneForElement(cross, TUNING.speeds.trotMax, TUNING);
    const rideOnce = (store) => {
      const mode = crossMode({ distance: z.near + 0.3, speed: TUNING.speeds.trotMax });
      const { session } = sessionWith({ mode, store });
      return pressOnce(session, landedIn).events.concat({ end: { ...session.view.horse } });
    };
    expect(rideOnce(open)).toEqual(rideOnce(base));
  });
});

describe('the horse of the ride (R31)', () => {
  it('saves the box of the selected horse with a new best and reports it', () => {
    const store = fakeStore({ stable: stableWithHorse3({ selectedBox: 3 }) });
    const { session } = sessionWith({ mode: finishingNow(), store });
    const finished = finishedOf(session.step(DT, {}).commands);
    expect(store.data.progress.courses['1'].horseBox).toBe(3);
    expect(finished.params.horseBox).toBe(3);
  });

  it('reads the horse once when the session is created', () => {
    const store = fakeStore({ stable: stableWithHorse3({ selectedBox: 3 }) });
    const { session } = sessionWith({ mode: finishingNow(), store });
    selectHorse(store, 1);
    const finished = finishedOf(session.step(DT, {}).commands);
    expect(finished.params.horseBox).toBe(3);
    expect(store.data.progress.courses['1'].horseBox).toBe(3);
  });

  it('does not change unlock, stars and counters', () => {
    const asBox = (selectedBox) => {
      const store = fakeStore({ stable: stableWithHorse3({ selectedBox }) });
      sessionWith({ mode: finishingNow(), store }).session.step(DT, {});
      const { courses, ...rest } = store.data.progress;
      return { rest, stars: courses['1'].stars };
    };
    expect(asBox(3)).toEqual(asBox(1));
  });
});

describe('new horses noted at once (R25, R26)', () => {
  const metBoxes = (store) => store.data.stable.metBoxes;

  /** Rides course 1 with the autopilot until the start line is crossed and a jump counted. */
  function rideUntilFirstJump(store) {
    const rider = createCourseRider(1, { store });
    const commands = [];
    for (let t = 0; t < 120 && store.data.progress.jumps < 1; t += DT) {
      commands.push(...rider.step().commands);
    }
    expect(store.data.progress.jumps).toBeGreaterThanOrEqual(1);
    return { rider, commands };
  }

  /** Jumps the cross once; returns all commands of the ride. */
  function jumpOnce(store) {
    const z = zoneForElement(cross, TUNING.speeds.trotMax, TUNING);
    const mode = crossMode({ distance: z.near + 0.3, speed: TUNING.speeds.trotMax });
    const { session } = sessionWith({ mode, store });
    return pressOnce(session, landedIn).commands;
  }

  it('a first course 1 ride notes box 2 and reports it with the ride, not as a command', () => {
    const store = fakeStore();
    const commands = rideToEnd(createCourseRider(1, { store }));
    expect(metBoxes(store)).toContain(2);
    expect(pendingMoveIns(store)).toContain(2);
    expect(finishedOf(commands).params.newHorses).toContain(2);
    expect(ofType(commands, 'newHorses')).toEqual([]);
  });

  it('a second finished ride of course 1 reports nothing new', () => {
    const store = fakeStore();
    rideToEnd(createCourseRider(1, { store }));
    const commands = rideToEnd(createCourseRider(1, { store }));
    expect(finishedOf(commands).params.newHorses).toEqual([]);
    expect(ofType(commands, 'newHorses')).toEqual([]);
  });

  it('the third badge by the first jump notes box 5 and commands it right after the badges', () => {
    const store = fakeStore({ progress: { badges: badgeStamps('clean', 'oxerPro') } });
    const commands = jumpOnce(store);
    const at = commands.findIndex((c) => c.type === 'badges');
    expect(commands[at].ids).toEqual(['firstJump']);
    expect(commands[at + 1]).toEqual({ type: 'newHorses', boxes: [5] });
    expect(metBoxes(store)).toContain(5);
  });

  it('a jump in the pre-start phase notes box 5 at once, right after the badges', () => {
    const store = fakeStore({ progress: { badges: badgeStamps('clean', 'oxerPro') } });
    const first = courseById(1).obstacles[0].elements[0];
    const zone = zoneForElement(first, TUNING.speeds.trotMax, TUNING);
    const dist = zone.near + 0.3;
    const mode = createCourseMode({ courseId: 1 });
    mode.startPose = () => ({
      x: first.x - Math.sin(first.rot) * dist,
      z: first.z - Math.cos(first.rot) * dist,
      heading: first.rot,
      speed: TUNING.speeds.trotMax,
      gallop: false,
    });
    const { session } = sessionWith({ mode, store });
    expect(session.view.hud.phase).toBe('prestart');
    const out = pressOnce(session, landedIn);
    expect(ofType(out.events, 'landed')).toHaveLength(1);
    expect(session.view.hud.phase).toBe('prestart');
    const at = out.commands.findIndex((c) => c.type === 'badges');
    expect(out.commands[at].ids).toEqual(['firstJump']);
    expect(out.commands[at + 1]).toEqual({ type: 'newHorses', boxes: [5] });
    expect(metBoxes(store)).toContain(5);
  });

  it('a box noted mid-ride stays noted when the ride is aborted afterwards', () => {
    const store = fakeStore({ progress: { badges: badgeStamps('clean', 'oxerPro') } });
    const { rider, commands } = rideUntilFirstJump(store);
    const at = commands.findIndex((c) => c.type === 'badges');
    expect(commands[at + 1]).toEqual({ type: 'newHorses', boxes: [5] });
    const more = rider.session.restart().commands;
    expect(ofType([...commands, ...more], 'finished')).toEqual([]);
    expect(metBoxes(store)).toContain(5);
    expect(pendingMoveIns(store)).toContain(5);
    expect(metBoxes(store)).not.toContain(2);
  });

  it('one mid-ride box and one ride-end box in the same ride are each reported once', () => {
    const store = fakeStore({ progress: { badges: badgeStamps('clean', 'oxerPro') } });
    const commands = rideToEnd(createCourseRider(1, { store }));
    expect(ofType(commands, 'newHorses')).toEqual([{ type: 'newHorses', boxes: [5] }]);
    expect(finishedOf(commands).params.newHorses).toEqual([2]);
  });

  it('a box noted mid-ride is not reported again at the end of the ride', () => {
    const store = fakeStore({
      progress: { unlocked: 1, badges: badgeStamps('clean', 'oxerPro') },
    });
    jumpOnce(store);
    const commands = rideToEnd(createCourseRider(1, { store }));
    expect(finishedOf(commands).params.newHorses).toEqual([2]);
  });

  it('ride-end badges and the course together are reported in one list', () => {
    const store = fakeStore({ progress: { badges: badgeStamps('firstJump', 'jumpMouse') } });
    const { session } = sessionWith({ mode: finishingNow(), store });
    const finished = finishedOf(session.step(DT, {}).commands);
    expect(finished.params.newHorses).toEqual([2, 5]);
    expect(ofType(session.step(DT, {}).commands, 'newHorses')).toEqual([]);
  });

  it('two met conditions at the same moment mid-ride come as one ascending command', () => {
    const store = fakeStore({
      progress: {
        badges: badgeStamps('clean', 'oxerPro'),
        courses: { 1: { faults: 0, timeCs: 5000, stars: 3 } },
        unlocked: 2,
      },
    });
    const commands = jumpOnce(store);
    expect(ofType(commands, 'newHorses')).toEqual([{ type: 'newHorses', boxes: [2, 5] }]);
  });

  it('keeps the order of the pending move-ins ascending, whichever is noted first', () => {
    const store = fakeStore({ progress: { badges: badgeStamps('clean', 'oxerPro') } });
    jumpOnce(store);
    rideToEnd(createCourseRider(1, { store }));
    expect(pendingMoveIns(store)).toEqual([2, 5]);
  });

  it('an aborted ride after the first jump does not note box 2', () => {
    const store = fakeStore();
    const rider = createCourseRider(1, { store });
    for (let t = 0; t < 120 && store.data.progress.jumps < 1; t += DT) rider.step();
    expect(store.data.progress.jumps).toBeGreaterThanOrEqual(1);
    rider.session.restart();
    expect(metBoxes(store)).not.toContain(2);
  });

  it('three badges without course 3 note box 5 but not box 3', () => {
    const store = fakeStore({ progress: { badges: badgeStamps('clean', 'oxerPro') } });
    jumpOnce(store);
    expect(metBoxes(store)).toContain(5);
    expect(metBoxes(store)).not.toContain(3);
  });

  it('the notes are in the store at once (saved, not only in memory)', () => {
    const store = fakeStore({ progress: { badges: badgeStamps('clean', 'oxerPro') } });
    jumpOnce(store);
    expect(store.data.stable.metBoxes).toEqual([5]);
  });
});

describe('the size of the selected horse (STA-015, R12, R13)', () => {
  const ponyStable = () =>
    stableWithHorse3({
      horses: { 1: fakeStore().data.stable.horses[1], 2: createMoveInHorse(2) },
      metBoxes: [2],
      selectedBox: 2,
    });
  const storeFor = (size) => (size === 'pony' ? fakeStore({ stable: ponyStable() }) : fakeStore());

  it('createMoveInHorse(2) is a pony, the start horse is a horse', () => {
    expect(createMoveInHorse(2).size).toBe('pony');
    expect(fakeStore().data.stable.horses[1].size).toBe('horse');
  });

  it('reports the size of the horse selected when the session starts', () => {
    expect(sessionWith({ store: storeFor('horse') }).session.horseSize).toBe('horse');
    expect(sessionWith({ store: storeFor('pony') }).session.horseSize).toBe('pony');
  });

  it('keeps the size of the start of the ride when the selection changes later', () => {
    const store = storeFor('pony');
    const { session } = sessionWith({ store });
    selectHorse(store, 1);
    expect(session.horseSize).toBe('pony');
  });

  it('the free ride stops frontally at the fence at the radius of the size', () => {
    const stop = (size) => {
      const { session } = sessionWith({ store: storeFor(size) });
      const ride = (input, maxT) => run(session, input, { maxT });
      ride({ throttle: 1, gallop: true }, 40);
      ride({}, 3);
      return session.view.horse.z;
    };
    expect(stop('horse')).toBeCloseTo(35 - TUNING.sizes.horse.radius, 2);
    expect(stop('pony')).toBeCloseTo(35 - TUNING.sizes.pony.radius, 2);
  });

  it('courses 1 to 5 give the pony the same events, faults, time and stars as the horse', () => {
    // paces: the default one with press jitter (knockdowns) and a slow trot (refusals at the
    // jumps, a ride that goes on past the allowed time: time faults)
    const paces = [
      { jitterS: 0.25 },
      { speed: TUNING.speeds.trotMin + 0.1, canter: false, jitterS: 0.25 },
    ];
    const MAX_RIDE_S = 240;
    const seen = { rail: 0, refusal: 0, overTime: 0 };
    for (const courseId of [1, 2, 3, 4, 5]) {
      for (const seed of [1, 2, 3]) {
        for (const pace of paces) {
          const rides = ['horse', 'pony'].map((size) => {
            const rider = createCourseRider(courseId, { store: storeFor(size), seed, ...pace });
            const events = [];
            let finished = null;
            for (let t = 0; t < MAX_RIDE_S && !finished; t += DT) {
              const out = rider.step();
              events.push(...out.events);
              finished = out.commands.find((c) => c.type === 'finished') ?? null;
            }
            return {
              events,
              result: finished?.params.result ?? null,
              hud: { ...rider.session.view.hud },
              size: rider.session.horseSize,
            };
          });
          expect(rides[0].size).toBe('horse');
          expect(rides[1].size).toBe('pony');
          expect(rides[1].events).toEqual(rides[0].events);
          expect(rides[1].result).toEqual(rides[0].result);
          expect(rides[1].hud).toEqual(rides[0].hud);
          seen.rail += rides[0].events.filter((e) => e.type === 'railDown').length;
          seen.refusal += rides[0].events.filter((e) => e.type === 'refusal').length;
          seen.overTime += rides[0].hud.overTime ? 1 : 0;
        }
      }
    }
    // the comparison only means something when knockdowns, refusals and time faults occurred
    for (const key of Object.keys(seen)) expect(seen[key]).toBeGreaterThan(0);
  }, 120_000);
});

describe('care does not change the ride (R16)', () => {
  /** Rides course 1 once with the autopilot on a store whose horse 1 is as given. */
  function rideWith(horseState) {
    const store = fakeStore();
    store.data.stable.horses[1] = { ...store.data.stable.horses[1], ...horseState };
    const rider = createCourseRider(1, { store, seed: 7 });
    const events = [];
    const commands = [];
    for (let t = 0; t < 400 && !commands.some((c) => c.type === 'finished'); t += DT) {
      const out = rider.step();
      events.push(...out.events);
      commands.push(...out.commands);
    }
    const finished = finishedOf(commands);
    expect(finished).toBeDefined();
    return { events, commands, finished, store };
  }

  const open = {
    needs: { hunger: true, thirst: true, sweaty: true, grooming: freshGrooming() },
    boxState: 'dirty',
    extrasGiven: 0,
  };
  const cared = {
    needs: { hunger: false, thirst: false, sweaty: false, grooming: null },
    boxState: 'clean',
    extrasGiven: 3,
  };

  it('gives the same jumps, time, faults and results with four open needs as fully cared for', () => {
    const withNeeds = rideWith(open);
    const withoutNeeds = rideWith(cared);
    const { newHorses: openNew, ...openParams } = withNeeds.finished.params;
    const { newHorses: caredNew, ...caredParams } = withoutNeeds.finished.params;
    expect(openParams.result.timeCs).toBe(caredParams.result.timeCs);
    expect(openParams.result.faults).toEqual(caredParams.result.faults);
    expect(openParams).toEqual(caredParams);
    expect(openNew).toEqual(caredNew);
    expect(withNeeds.events).toEqual(withoutNeeds.events);
    expect(withNeeds.commands.filter((c) => c.type !== 'finished')).toEqual(
      withoutNeeds.commands.filter((c) => c.type !== 'finished'),
    );
    expect(withNeeds.store.data.progress).toEqual(withoutNeeds.store.data.progress);
  });
});

describe('concentrate feed in the ride session (R47, R48)', () => {
  const boostedStore = () => {
    const store = fakeStore();
    store.data.stable.horses[1].boost = true;
    return store;
  };
  const boostedUnit = (store = boostedStore()) => ({ store, unit: createRidingUnit({ store }) });
  const topSpeed = (session, input) => {
    let max = 0;
    for (let t = 0; t < 8; t += DT) {
      session.step(DT, input);
      max = Math.max(max, session.view.horse.speed);
    }
    return max;
  };

  it('starts the unit itself, so the feed is used up before the first step', () => {
    const { store, unit } = boostedUnit();
    createRideSession({
      mode: createFreeMode(),
      store,
      clock: fixedClock(NOW),
      rng: seededRng(1),
      ridingUnit: unit,
    });
    expect(unit.active).toBe(true);
    expect(store.data.stable.horses[1].boost).toBe(false);
  });

  it('a unit with the feed rides faster in free mode and in a course', () => {
    const plainSession = sessionWith({ ridingUnit: createRidingUnit({ store: fakeStore() }) });
    const { store, unit } = boostedUnit();
    const boostedSession = sessionWith({ store, ridingUnit: unit });
    const input = { throttle: 1 };
    expect(topSpeed(boostedSession.session, input)).toBeCloseTo(
      topSpeed(plainSession.session, input) * TUNING.boost.speedFactor,
      6,
    );
    const course = sessionWith({
      mode: createCourseMode({ courseId: 3 }),
      store: boostedStore(),
      ridingUnit: createRidingUnit({ store: boostedStore() }),
    });
    expect(course.session.boosted).toBe(true);
  });

  it('a session without the feed, or without a unit, uses the plain values', () => {
    const { session } = sessionWith({ ridingUnit: createRidingUnit({ store: fakeStore() }) });
    expect(session.boosted).toBe(false);
    expect(topSpeed(session, { throttle: 1 })).toBeCloseTo(TUNING.speeds.trotMax, 6);
    expect(sessionWith().session.boosted).toBe(false);
  });

  it('the pony gets the raised values on top of its own distances', () => {
    const store = boostedStore();
    store.data.stable.horses[1].size = 'pony';
    const { session } = sessionWith({ store, ridingUnit: createRidingUnit({ store }) });
    expect(session.horseSize).toBe('pony');
    expect(topSpeed(session, { throttle: 1 })).toBeCloseTo(
      TUNING.speeds.trotMax * TUNING.boost.speedFactor,
      6,
    );
  });

  it('the next session of the same unit ("again", "next course") is still boosted, the save is not', () => {
    const { store, unit } = boostedUnit();
    const first = sessionWith({ store, ridingUnit: unit });
    const second = sessionWith({ store, ridingUnit: unit });
    expect(first.session.boosted).toBe(true);
    expect(second.session.boosted).toBe(true);
    expect(store.data.stable.horses[1].boost).toBe(false);
  });

  it('a session after the unit ended has none and starts a new unit', () => {
    const { store, unit } = boostedUnit();
    sessionWith({ store, ridingUnit: unit });
    unit.onScreen('menu');
    const next = sessionWith({ store, ridingUnit: unit });
    expect(next.session.boosted).toBe(false);
  });

  it('the finished command carries boosted; the ride counts and the mark is saved with the best result', () => {
    const { store, unit } = boostedUnit();
    const rider = createCourseRider(1, { store, ridingUnit: unit });
    const finished = finishedOf(rideToEnd(rider));
    expect(finished.params.boosted).toBe(true);
    expect(store.data.progress.courses['1'].boosted).toBe(true);
    expect(store.data.progress.finishedRides).toBe(1);
    expect(store.data.progress.unlocked).toBeGreaterThanOrEqual(2);
  });

  it('a ride without the feed carries boosted false and no mark', () => {
    const store = fakeStore();
    const rider = createCourseRider(1, { store, ridingUnit: createRidingUnit({ store }) });
    const finished = finishedOf(rideToEnd(rider));
    expect(finished.params.boosted).toBe(false);
    expect(store.data.progress.courses['1']).not.toHaveProperty('boosted');
  });

  it('the allowed time of a course is the same with the feed', () => {
    const { store, unit } = boostedUnit();
    const { session } = sessionWith({
      mode: createCourseMode({ courseId: 2 }),
      store,
      ridingUnit: unit,
    });
    expect(session.view.hud.allowedS).toBe(courseById(2).allowedTimeS);
  });
});
