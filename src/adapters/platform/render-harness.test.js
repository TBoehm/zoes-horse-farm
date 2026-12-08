// The test page of the stable (STA-013a): fixed roster, fixed tour, level from the URL.
import { describe, expect, it } from 'vitest';
import { COATS } from '../../domain/horse/appearance.js';
import {
  HARNESS_SCREEN,
  HARNESS_STEPS,
  createStateGate,
  createTour,
  harnessBoxes,
  harnessRequested,
  harnessSearch,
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
    });
    expect(harnessSearch('?testhooks&harness=stable&level=medium&stepwise')).toEqual({
      level: 'medium',
      stepwise: true,
    });
    expect(harnessSearch('?testhooks&harness=stable&level=ultra').level).toBe('low');
    expect(harnessSearch('?testhooks&harness=stable').level).toBe('low');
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
