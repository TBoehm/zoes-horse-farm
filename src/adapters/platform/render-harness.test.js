// The test page of the stable (STA-013a): fixed roster, fixed tour, level from the URL.
import { describe, expect, it } from 'vitest';
import { COATS } from '../../domain/horse/appearance.js';
import { TOOLS } from '../../domain/stable/grooming.js';
import { boxLayout } from '../view3d/stable/layout.js';
import {
  GROOM_TOOL_S,
  boxInner,
  HARNESS_SCREEN,
  HARNESS_STEPS,
  SHOTS,
  SHOT_NAMES,
  createShotPhases,
  createStateGate,
  createStepMetrics,
  createTour,
  formatNumber,
  groomPlan,
  groomedBoxes,
  harnessBoxes,
  harnessRequested,
  harnessSearch,
  shotBoxes,
  stepEstimateMB,
  stepPlan,
} from './render-harness.js';

describe('harnessRequested and harnessSearch', () => {
  it('asks for the stable page only with the test hooks and harness=stable', () => {
    expect(harnessRequested('?testhooks&harness=stable')).toBe(true);
    expect(harnessRequested('?testhooks&harness=stable&level=high')).toBe(true);
    expect(harnessRequested('?harness=stable')).toBe(false);
    expect(harnessRequested('?testhooks')).toBe(false);
    expect(harnessRequested('?testhooks&harness=other')).toBe(false);
    expect(HARNESS_SCREEN).toBe('stableHarness');
  });

  it('reads level and stepwise; an unknown level is low', () => {
    expect(harnessSearch('?testhooks&harness=stable&level=high')).toEqual({
      level: 'high',
      stepwise: false,
      shot: null,
      startStep: null,
    });
    expect(harnessSearch('?testhooks&harness=stable&level=medium&stepwise')).toEqual({
      level: 'medium',
      stepwise: true,
      shot: null,
      startStep: null,
    });
    expect(harnessSearch('?testhooks&harness=stable&level=ultra').level).toBe('low');
    expect(harnessSearch('?testhooks&harness=stable').level).toBe('low');
  });
});

describe('the step of the test route outdoors (STA-028)', () => {
  it('leads the horse of the box over the yard, is not part of the tour and can be asked for', () => {
    expect(stepPlan('leadyard-6')).toEqual({
      box: 6,
      saddle: null,
      mode: 'aisle',
      run: 'leadYard',
      roster: null,
    });
    expect(HARNESS_STEPS).not.toContain('leadyard-6');
    expect(harnessSearch('?testhooks&harness=stable&step=leadyard-6').startStep).toBe('leadyard-6');
    expect(harnessSearch('?testhooks&harness=stable&step=leadyard-9').startStep).toBeNull();
  });
});

describe('the start step (STA-028)', () => {
  it('reads step=<name> of the tour and drops an unknown name', () => {
    expect(harnessSearch('?testhooks&harness=stable&step=movein-8').startStep).toBe('movein-8');
    expect(harnessSearch('?testhooks&harness=stable&step=wash-6&stepwise').startStep).toBe(
      'wash-6',
    );
    expect(harnessSearch('?testhooks&harness=stable&step=nonsense').startStep).toBeNull();
    expect(harnessSearch('?testhooks&harness=stable').startStep).toBeNull();
  });

  it('starts the tour at that step and goes on from there', () => {
    const tour = createTour({ steps: ['a', 'b', 'c'], stepwise: true });
    expect(tour.start('b')).toBe('b');
    expect(tour.current).toBe('b');
    expect(tour.next()).toBe('c');
    expect(createTour({ steps: ['a', 'b'] }).start('zzz')).toBe('a');
  });
});

describe('the example roster', () => {
  const boxes = harnessBoxes();

  it('has eight horses in eight boxes, horses and ponies, all seven coats', () => {
    expect(boxes).toHaveLength(8);
    expect(boxes.map((b) => b.box)).toEqual([1, 2, 3, 4, 5, 6, 7, 8]);
    expect(boxes.every((b) => b.horse !== null)).toBe(true);
    const sizes = new Set(boxes.map((b) => b.horse.size));
    expect([...sizes].sort()).toEqual(['horse', 'pony']);
    expect(new Set(boxes.map((b) => b.horse.coat))).toEqual(new Set(COATS));
    expect(new Set(boxes.map((b) => b.horse.marking)).size).toBeGreaterThanOrEqual(3);
  });

  it('shows the needs of box 2, a blanket on box 3 and the box states', () => {
    const two = boxes[1].horse;
    expect(two.open).toEqual(expect.arrayContaining(['hunger', 'thirst', 'sweaty', 'grooming']));
    expect(two.boxState).toBe('dirty');
    expect(Object.values(two.spotDirt).every((d) => d > 0)).toBe(true);
    expect(boxes[2].horse.blanket).toBe(true);
    expect(boxes[2].horse.size).toBe('pony');
    expect(boxes[3].horse.boxState).toBe('mucked');
    expect(boxes.filter((b) => b.horse.blanket)).toHaveLength(1);
    expect(boxes[0].horse.open).toEqual([]);
    expect(boxes[0].horse.size).toBe('horse');
  });

  it('gives the dirty and sweaty horse of box 2 a light coat, so that dirt and sweat can be seen', () => {
    expect(boxes[1].horse.coat).toBe('palomino');
    expect(boxes[6].horse.coat).toBe('chestnut');
  });

  it('is the same every time and does not share objects', () => {
    expect(harnessBoxes()).toEqual(boxes);
    expect(harnessBoxes()[1]).not.toBe(boxes[1]);
  });
});

describe('the tour', () => {
  it('goes through the aisle 1 to 8, the close view of a horse and a pony, then saddling', () => {
    expect(HARNESS_STEPS).toEqual([
      'aisle-1',
      'aisle-2',
      'aisle-3',
      'aisle-4',
      'aisle-5',
      'aisle-6',
      'aisle-7',
      'aisle-8',
      'close-2',
      'close-3',
      'saddle-3',
      'unsaddle-3',
      'close-4',
      'groom-2',
      'groom-orbit',
      'groom-orbit-tail',
      'drywalk-2',
      'wash-6',
      'dry-6',
      'free-8',
      'movein-8',
      'roster-8',
    ]);
    const boxes = harnessBoxes();
    expect(boxes[1].horse.size).toBe('horse');
    expect(boxes[2].horse.size).toBe('pony');
  });

  it('tells what each step does', () => {
    expect(stepPlan('aisle-5')).toEqual({ box: 5, mode: 'aisle', saddle: null });
    expect(stepPlan('close-2')).toEqual({ box: 2, mode: 'close', saddle: null });
    expect(stepPlan('saddle-3')).toEqual({ box: 3, mode: 'close', saddle: 'on' });
    expect(stepPlan('unsaddle-3')).toEqual({ box: 3, mode: 'close', saddle: 'off' });
    expect(stepPlan('drywalk-2')).toEqual({
      box: 2,
      mode: 'close',
      saddle: null,
      run: 'dryWalk',
      roster: null,
    });
    expect(stepPlan('wash-6')).toEqual({
      box: 6,
      mode: 'close',
      saddle: null,
      run: 'wash',
      roster: null,
    });
    expect(stepPlan('dry-6')).toEqual({
      box: 6,
      mode: 'close',
      saddle: null,
      run: null,
      roster: null,
    });
    expect(stepPlan('free-8')).toEqual({
      box: 8,
      mode: 'aisle',
      saddle: null,
      run: null,
      roster: 'free',
    });
    expect(stepPlan('movein-8')).toEqual({
      box: 8,
      mode: 'aisle',
      saddle: null,
      run: 'moveIn',
      roster: null,
    });
    expect(stepPlan('roster-8')).toEqual({
      box: 8,
      mode: 'aisle',
      saddle: null,
      run: null,
      roster: 'full',
    });
    expect(stepPlan('groom-2')).toEqual({
      box: 2,
      mode: 'close',
      saddle: null,
      run: null,
      roster: null,
      groom: true,
    });
    // STA-031: box 2 in the close view, walked round to the wall side and to the tail
    expect(stepPlan('groom-orbit')).toEqual({
      box: 2,
      mode: 'close',
      saddle: null,
      run: null,
      roster: null,
      orbit: Math.PI,
    });
    expect(stepPlan('groom-orbit-tail')).toMatchObject({
      box: 2,
      mode: 'close',
      orbit: Math.PI / 2,
    });
    expect(() => stepPlan('nonsense')).toThrow();
    expect(() => stepPlan('wash-9')).toThrow();
  });

  it('goes on 1.5 s after the arrival and starts again after the last step', () => {
    const tour = createTour({ steps: ['a', 'b'], holdS: 1.5 });
    expect(tour.start()).toBe('a');
    expect(tour.tick(1, false)).toBeNull();
    expect(tour.tick(1, true)).toBeNull();
    expect(tour.tick(0.4, true)).toBeNull();
    expect(tour.tick(0.2, true)).toBe('b');
    expect(tour.current).toBe('b');
    // the wait starts anew after a step that is not settled
    expect(tour.tick(1, true)).toBeNull();
    expect(tour.tick(0.1, false)).toBeNull();
    expect(tour.tick(1, true)).toBeNull();
    expect(tour.tick(0.6, true)).toBe('a');
  });

  it('waits for next() when stepwise', () => {
    const tour = createTour({ steps: ['a', 'b', 'c'], holdS: 1.5, stepwise: true });
    tour.start();
    expect(tour.tick(10, true)).toBeNull();
    expect(tour.next()).toBe('b');
    expect(tour.next()).toBe('c');
    expect(tour.next()).toBe('a');
  });
});

describe('createStateGate', () => {
  it('is due once per period of scene time at any frame rate up to the 0.1 s frame cap', () => {
    // the game clamps a frame to 0.1 s: a slow device sees fewer frames per second of scene time.
    // The gate keeps the time that is left over, so the count follows the scene time (11 s / 0.15 s
    // = 73 states): a gate that dropped the rest would give only 55 with frames of 0.1 s.
    for (const dt of [1 / 60, 0.067, 0.1]) {
      const gate = createStateGate(0.15);
      let due = 0;
      for (let t = 0; t < 11; t += dt) if (gate.due(dt)) due += 1;
      expect(due, `dt ${dt}`).toBeGreaterThanOrEqual(72);
      expect(due, `dt ${dt}`).toBeLessThanOrEqual(75);
    }
  });

  it('is not due again before a period has passed, and keeps the rest of the time', () => {
    const gate = createStateGate(0.15);
    expect(gate.due(0.1)).toBe(false); // 0.10
    expect(gate.due(0.1)).toBe(true); // 0.20, 0.05 is left
    expect(gate.due(0.1)).toBe(true); // 0.15 with the rest (a gate that drops it says false)
    expect(gate.due(0.1)).toBe(false); // 0.10
  });
});

describe('the grooming step (STA-024)', () => {
  it('goes through the six tools, GROOM_TOOL_S of play time each, then it is finished', () => {
    expect(GROOM_TOOL_S).toBe(0.8);
    expect(groomPlan(0)).toEqual({ toolsDone: 0, tool: TOOLS[0], finished: false });
    expect(groomPlan(0.79)).toMatchObject({ toolsDone: 0, tool: TOOLS[0] });
    expect(groomPlan(0.8)).toMatchObject({ toolsDone: 1, tool: TOOLS[1] });
    expect(groomPlan(2.5)).toMatchObject({ toolsDone: 3, tool: TOOLS[3] });
    expect(groomPlan(0.8 * 5 + 0.1)).toMatchObject({ toolsDone: 5, tool: TOOLS[5] });
    expect(groomPlan(0.8 * 6)).toEqual({ toolsDone: 6, tool: null, finished: true });
    expect(groomPlan(100)).toEqual({ toolsDone: 6, tool: null, finished: true });
    expect(groomPlan(-1).toolsDone).toBe(0);
  });

  it('shows the progress of grooming.js in the roster: the first tools are done, the rest not', () => {
    const none = groomedBoxes(0).find((b) => b.box === 2).horse;
    const some = groomedBoxes(2).find((b) => b.box === 2).horse;
    const all = groomedBoxes(TOOLS.length).find((b) => b.box === 2).horse;
    expect(Object.values(none.spotDirt).every((d) => d > 0)).toBe(true);
    // curry and dandy are done: the body spots and the legs have only the other tools left
    expect(some.spotDirt.neckShoulder).toBeLessThan(none.spotDirt.neckShoulder);
    expect(some.spotDirt.legFL).toBeLessThan(none.spotDirt.legFL);
    expect(some.spotDirt.head).toBe(none.spotDirt.head);
    expect(some.open).toContain('grooming');
    expect(Object.values(all.spotDirt).every((d) => d === 0)).toBe(true);
    // the other boxes stay as in the example roster
    expect(groomedBoxes(3).filter((b) => b.box !== 2)).toEqual(
      harnessBoxes().filter((b) => b.box !== 2),
    );
  });
});

describe('the measured values of a step (STA-024)', () => {
  it('takes the mean frame rate and frame time over the frames and the maximum of the counts', () => {
    const metrics = createStepMetrics();
    expect(metrics.read()).toEqual({ fps: 0, frameMs: 0, calls: 0, triangles: 0 });
    metrics.add(0.02, { calls: 10, triangles: 1000 });
    metrics.add(0.02, { calls: 14, triangles: 900 });
    metrics.add(0.04, { calls: 12, triangles: 1200 });
    // 3 frames in 0.08 s: 37.5 fps, 26.7 ms per frame
    expect(metrics.read()).toEqual({ fps: 37.5, frameMs: 26.7, calls: 14, triangles: 1200 });
  });

  it('starts anew with reset, for each step', () => {
    const metrics = createStepMetrics();
    metrics.add(0.1, { calls: 30, triangles: 5000 });
    metrics.reset();
    expect(metrics.read()).toEqual({ fps: 0, frameMs: 0, calls: 0, triangles: 0 });
    metrics.add(0.016, { calls: 5, triangles: 50 });
    expect(metrics.read()).toEqual({ fps: 62.5, frameMs: 16, calls: 5, triangles: 50 });
  });

  it('ignores frames of zero, negative or absurd length', () => {
    const metrics = createStepMetrics();
    metrics.add(0, { calls: 99, triangles: 99 });
    metrics.add(-1, { calls: 99, triangles: 99 });
    metrics.add(Number.NaN, { calls: 99, triangles: 99 });
    expect(metrics.read().calls).toBe(0);
  });

  it('estimates the memory with estimateStableMB for the shown horses, per level', () => {
    const ctx = {
      cssWidth: 1024,
      cssHeight: 768,
      devicePixelRatio: 2,
      pixelRatio: 2,
      antialias: true,
    };
    const boxes = harnessBoxes();
    for (const level of ['low', 'medium', 'high']) {
      const mb = stepEstimateMB({ level, ctx, boxes, focusBox: 2 });
      expect(mb).toBeGreaterThan(0);
      // without the ponies the geometry of the pony size is gone
      const horsesOnly = boxes.filter((b) => b.horse.size === 'horse');
      expect(stepEstimateMB({ level, ctx, boxes: horsesOnly, focusBox: 2 })).toBeLessThan(mb);
    }
    // a bigger drawing buffer costs more
    const big = { ...ctx, cssWidth: 2048, cssHeight: 1536 };
    expect(stepEstimateMB({ level: 'low', ctx: big, boxes, focusBox: 2 })).toBeGreaterThan(
      stepEstimateMB({ level: 'low', ctx, boxes, focusBox: 2 }),
    );
  });
});

describe('the fixed cameras (shot, STA-024)', () => {
  it('knows the seven cameras of STA-025a and reads shot from the URL', () => {
    expect(SHOT_NAMES).toEqual([
      'aisle',
      'boxes',
      'wash',
      'entrance',
      'close-2',
      'close-3',
      'close-6',
    ]);
    for (const name of SHOT_NAMES) {
      expect(harnessSearch(`?testhooks&harness=stable&shot=${name}`).shot).toBe(name);
    }
    expect(harnessSearch('?testhooks&harness=stable&shot=nonsense').shot).toBeNull();
    expect(harnessSearch('?testhooks&harness=stable').shot).toBeNull();
  });

  it('holds eye, target and angle of the table of STA-025a', () => {
    expect(SHOTS.aisle).toMatchObject({ eye: [0.5, 1.7, 3.3], target: [11, 1.3, -0.3], fov: 78 });
    expect(SHOTS.wash).toMatchObject({ eye: [26.8, 1.8, 3.4], target: [31, 0.9, 1.8], fov: 75 });
    expect(SHOTS.entrance).toMatchObject({ eye: [6, 1.6, 2.2], target: [-3, 1, 2.4], fov: 70 });
    const x4 = boxLayout(4).x0 + 3.55;
    expect(SHOTS.boxes).toMatchObject({
      eye: [x4, 1.45, 3.7],
      target: [x4, 1.25, -2],
      fov: 80,
      hide: [4, 5],
    });
    expect(SHOTS.aisle.hide).toEqual([]);
    expect(SHOTS.wash.water).toBe(true);
    expect(SHOTS.aisle.water).toBe(false);
  });

  it('uses the close view of the stable for the close cameras, with the front of that box away', () => {
    for (const [name, box] of [
      ['close-2', 2],
      ['close-3', 3],
      ['close-6', 6],
    ]) {
      expect(SHOTS[name].close).toBe(box);
      expect(SHOTS[name].eye).toBeUndefined();
      expect(SHOTS[name].hide).toEqual([]);
    }
    expect(SHOTS.aisle.close).toBeNull();
  });

  it('has its own roster: six horses, box 7 and 8 free, supplies in 2, 3 and 5, door of box 4 open', () => {
    const boxes = shotBoxes();
    expect(boxes.map((b) => b.box)).toEqual([1, 2, 3, 4, 5, 6, 7, 8]);
    const horse = (box) => boxes[box - 1].horse;
    expect([1, 2, 3, 4, 5, 6].map((box) => horse(box).coat)).toEqual([
      'bay',
      'chestnut',
      'grey',
      'palomino',
      'pinto',
      'black',
    ]);
    expect([1, 2, 3, 4, 5, 6].map((box) => horse(box).size)).toEqual([
      'horse',
      'horse',
      'horse',
      'pony',
      'pony',
      'horse',
    ]);
    expect(horse(7)).toBeNull();
    expect(horse(8)).toBeNull();
    // manger and trough are full in 2, 3 and 5 only: the others are hungry and thirsty
    const hungry = (box) =>
      horse(box).open.includes('hunger') && horse(box).open.includes('thirst');
    expect([1, 2, 3, 4, 5, 6].map(hungry)).toEqual([true, false, false, true, false, true]);
    expect(shotBoxes()).toEqual(boxes);
  });

  it('runs bare, effects, programs and roster in this order, each after at least 2 frames', () => {
    const phases = createShotPhases();
    expect(phases.start()).toBe('bare');
    // 3 s of play time, but no frame drawn yet: it waits
    expect(phases.tick(3.5, 0)).toBeNull();
    expect(phases.tick(0, 1)).toBeNull();
    expect(phases.tick(0, 2)).toEqual({ finished: 'bare', next: 'effects' });
    // 0.2 s of effects; the frames are counted from the start of the phase
    expect(phases.tick(0.3, 3)).toBeNull();
    expect(phases.tick(0, 4)).toEqual({ finished: 'effects', next: 'programs' });
    expect(phases.tick(0, 5)).toBeNull();
    expect(phases.tick(0, 6)).toEqual({ finished: 'programs', next: 'roster' });
    expect(phases.tick(1.2, 7)).toBeNull();
    expect(phases.tick(0, 8)).toEqual({ finished: 'roster', next: null });
    expect(phases.done).toBe(true);
    expect(phases.tick(5, 20)).toBeNull();
  });
});

describe('the inner space of a box (STA-024)', () => {
  it('is the inner width and depth of layout.js and its height, one box after the other', () => {
    expect(boxInner(1)).toEqual({ min: [0, 0, -3.5], max: [3.5, 3.6, 0] });
    const eight = boxInner(8);
    expect(eight.min[0]).toBeCloseTo(3.6 * 7, 6);
    expect(eight.max[0] - eight.min[0]).toBeCloseTo(3.5, 6);
    expect(() => boxInner(9)).toThrow();
  });
});

describe('formatNumber', () => {
  it('uses the decimal point in English and the decimal comma in German', () => {
    expect(formatNumber(12.5, 'en')).toBe('12.5');
    expect(formatNumber(12.5, 'de')).toBe('12,5');
    expect(formatNumber(0.25, 'de')).toBe('0,25');
  });

  it('writes whole numbers and large numbers without a group separator', () => {
    expect(formatNumber(60, 'de')).toBe('60');
    expect(formatNumber(123456, 'de')).toBe('123456');
  });

  it('keeps a value that is not a number as text', () => {
    expect(formatNumber('–', 'de')).toBe('–');
  });
});

describe('the step of the lead to the gate (STA-030)', () => {
  it('leads the horse of the box to the gate of the arena, is not part of the tour and can be asked for', () => {
    expect(stepPlan('leadgate-3')).toEqual({
      box: 3,
      saddle: null,
      mode: 'aisle',
      run: 'rideLead',
      roster: null,
    });
    expect(HARNESS_STEPS).not.toContain('leadgate-3');
    expect(harnessSearch('?testhooks&harness=stable&step=leadgate-3').startStep).toBe('leadgate-3');
    expect(harnessSearch('?testhooks&harness=stable&step=leadgate-0').startStep).toBeNull();
  });
});

describe('the step of the walk to the feeding place (STA-032b)', () => {
  it('walks the horse of the box to the feeding place, is not part of the tour and can be asked for', () => {
    expect(stepPlan('feedstand-4')).toEqual({
      box: 4,
      saddle: null,
      mode: 'aisle',
      run: 'feedWalk',
      roster: null,
    });
    expect(HARNESS_STEPS).not.toContain('feedstand-4');
    expect(harnessSearch('?testhooks&harness=stable&step=feedstand-4').startStep).toBe(
      'feedstand-4',
    );
    expect(harnessSearch('?testhooks&harness=stable&step=feedstand-0').startStep).toBeNull();
  });
});

describe('the rolling step (STA-033c)', () => {
  it('is the pasture view with one horse that rolls soon, not part of the tour, and can be asked for', () => {
    expect(stepPlan('pasture-roll')).toEqual({
      box: 8,
      mode: 'aisle',
      saddle: null,
      run: null,
      roster: null,
      pasture: true,
      roll: 3,
    });
    expect(HARNESS_STEPS).not.toContain('pasture-roll');
    expect(harnessSearch('?testhooks&harness=stable&step=pasture-roll').startStep).toBe(
      'pasture-roll',
    );
    expect(harnessSearch('?testhooks&harness=stable&step=pasture-rolls').startStep).toBeNull();
  });
});

describe('the pasture step (STA-033a)', () => {
  it('shows the pasture with all eight horses out, is not part of the tour and can be asked for', () => {
    expect(stepPlan('pasture-8')).toEqual({
      box: 8,
      mode: 'aisle',
      saddle: null,
      run: null,
      roster: null,
      pasture: true,
    });
    expect(HARNESS_STEPS).not.toContain('pasture-8');
    expect(harnessSearch('?testhooks&harness=stable&step=pasture-8').startStep).toBe('pasture-8');
    expect(harnessSearch('?testhooks&harness=stable&step=pasture-3').startStep).toBeNull();
  });

  it('estimates the memory with the horses of the pasture, per level', () => {
    const ctx = {
      cssWidth: 1024,
      cssHeight: 768,
      devicePixelRatio: 2,
      pixelRatio: 2,
      antialias: true,
    };
    const boxes = harnessBoxes();
    for (const level of ['low', 'medium', 'high']) {
      const pasture = stepEstimateMB({ level, ctx, boxes, focusBox: 8, pasture: true });
      expect(pasture).toBeGreaterThan(0);
      const horsesOnly = boxes.filter((b) => b.horse.size === 'horse');
      expect(
        stepEstimateMB({ level, ctx, boxes: horsesOnly, focusBox: 8, pasture: true }),
      ).toBeLessThan(pasture);
    }
  });
});
