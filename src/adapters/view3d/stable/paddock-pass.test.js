// The passes through the paddock door (STA-033b): the order of the steps with fakes for the horses,
// the pasture and the door (the scene and the real horses are checked in stable-scene.test.js).
import { beforeAll, describe, expect, it } from 'vitest';
import { installFakeCanvas } from '../../../../tests/support/fake-canvas.js';
import { TUNING } from '../../../domain/sim/tuning.js';
import { DOOR_LINGER_S, JUMP_COVER_S, createPaddockPasses } from './paddock-pass.js';
import { bringInPlan, bringInStart, turnOutPlan } from './walk-path.js';

beforeAll(() => installFakeCanvas());

const LOOK = { appearance: { size: 'horse', coat: 'bay', marking: 'star' }, blanket: true };

function fakes({ inBox = [], onPasture = [], seen = true } = {}) {
  const log = [];
  const box = new Map(inBox.map((b) => [b, { ...LOOK }]));
  const field = new Map(onPasture.map((b) => [b, { ...LOOK }]));
  const called = new Set();
  const state = { seen, led: new Map(), doors: new Map() };
  const horses = {
    lookOf: (b) => box.get(b) ?? null,
    lead: (b, walk, options) => {
      log.push(['lead', b, walk ? 'walk' : null, options?.pass ?? false]);
      if (walk) state.led.set(b, walk);
      else state.led.delete(b);
    },
    drop: (b) => {
      log.push(['drop', b]);
      box.delete(b);
    },
    admit: (b, appearance, { blanket }) => {
      log.push(['admit', b, blanket]);
      box.set(b, { appearance, blanket });
    },
  };
  const pasture = {
    seen: () => state.seen,
    look: (b) => field.get(b) ?? null,
    putAt: (entry, pose, walkTo) => {
      log.push([
        'putAt',
        entry.box,
        entry.blanket,
        Math.round(pose.z * 10) / 10,
        walkTo.z < pose.z,
      ]);
      field.set(entry.box, entry);
      return true;
    },
    take: (b) => {
      const look = field.get(b) ?? null;
      field.delete(b);
      called.delete(b);
      log.push(['take', b]);
      return look;
    },
    call: (b, point) => log.push(['call', b, Math.round(point.z * 10) / 10]),
    called: (b) => called.has(b),
    jump: (b, point) => {
      log.push(['jump', b, Math.round(point.z * 10) / 10]);
      called.add(b);
    },
  };
  const door = (b, open) => {
    log.push(['door', b, open]);
    state.doors.set(b, open);
  };
  const jumps = [];
  const passes = createPaddockPasses({ horses, pasture, door, onJump: (b) => jumps.push(b) });
  return { passes, log, state, called, field, box, jumps };
}

const run = (passes, seconds, dt = 0.05) => {
  for (let t = 0; t < seconds; t += dt) passes.update(dt);
};

describe('a horse that goes out', () => {
  it('opens the door, leads the horse out and hands it over to the pasture at the end of the walk', async () => {
    const f = fakes({ inBox: [3] });
    const plan = turnOutPlan(3, 'horse');
    const handle = f.passes.start('out', 3);
    expect([...f.passes.boxes()]).toEqual([3]);
    let finished = false;
    handle.done.then(() => {
      finished = true;
    });
    run(f.passes, plan.handover.from - 0.2);
    await Promise.resolve();
    expect(finished).toBe(false);
    expect(
      f.log.filter((e) => e[0] === 'lead').every((e) => e[3] === true && e[2] === 'walk'),
    ).toBe(true);
    expect(f.state.doors.get(3)).toBe(true);
    run(f.passes, 0.4);
    await expect(handle.done).resolves.toEqual({ done: true });
    expect(f.passes.boxes().size).toBe(0);
    const names = f.log.map((e) => e[0]);
    expect(names.indexOf('door')).toBeLessThan(names.indexOf('lead'));
    expect(names.indexOf('drop')).toBeLessThan(names.indexOf('putAt'));
    expect(f.log.find((e) => e[0] === 'putAt')).toEqual(['putAt', 3, true, -5.9, true]);
    expect(f.field.has(3)).toBe(true);
    expect(f.box.has(3)).toBe(false);
  });

  it('closes the door after the linger time, not before', () => {
    const f = fakes({ inBox: [3] });
    f.passes.start('out', 3);
    run(f.passes, turnOutPlan(3, 'horse').handover.from + 0.2);
    expect(f.state.doors.get(3)).toBe(true);
    run(f.passes, DOOR_LINGER_S - 0.4);
    expect(f.state.doors.get(3)).toBe(true);
    run(f.passes, 0.6);
    expect(f.state.doors.get(3)).toBe(false);
  });

  it('is done: false when the box has no horse', async () => {
    const f = fakes();
    await expect(f.passes.start('out', 2).done).resolves.toEqual({ done: false });
    expect(f.passes.boxes().size).toBe(0);
  });

  it('lets two passes run at once in different boxes', async () => {
    const f = fakes({ inBox: [2, 6] });
    const a = f.passes.start('out', 2);
    run(f.passes, 1);
    const b = f.passes.start('out', 6);
    expect([...f.passes.boxes()].sort()).toEqual([2, 6]);
    run(f.passes, 8);
    await expect(Promise.all([a.done, b.done])).resolves.toEqual([{ done: true }, { done: true }]);
  });
});

describe('a horse that is brought in', () => {
  it('is called to its door, then walks in through the open door and stands at its place', async () => {
    const f = fakes({ onPasture: [5] });
    const handle = f.passes.start('in', 5);
    run(f.passes, 0.1);
    expect(f.log).toContainEqual(['call', 5, expect.any(Number)]);
    f.called.add(5); // it has arrived
    run(f.passes, 0.1);
    expect(f.field.has(5)).toBe(false);
    expect(f.log).toContainEqual(['admit', 5, true]);
    expect(f.state.doors.get(5)).toBe(true);
    const plan = bringInPlan(5, 'horse');
    run(f.passes, plan.duration - 0.3);
    expect(f.passes.boxes().has(5)).toBe(true);
    run(f.passes, 0.6);
    await expect(handle.done).resolves.toEqual({ done: true });
    expect(f.state.doors.get(5)).toBe(false);
    expect(f.state.led.has(5)).toBe(false);
    expect(f.box.get(5).blanket).toBe(true);
  });

  it('puts a horse that is too far at its door after the walking time, under a veil', async () => {
    const f = fakes({ onPasture: [5] });
    const handle = f.passes.start('in', 5);
    run(f.passes, TUNING.stable.pasture.bringIn.walkS - 0.2);
    expect(f.jumps).toEqual([]);
    run(f.passes, 0.4);
    expect(f.jumps).toEqual([5]);
    // the horse is put at its door when the veil is closed, not before
    expect(f.log.some((e) => e[0] === 'jump')).toBe(false);
    run(f.passes, JUMP_COVER_S + 0.1);
    expect(f.log).toContainEqual(['jump', 5, expect.any(Number)]);
    run(f.passes, bringInPlan(5, 'horse').duration + 0.2);
    await expect(handle.done).resolves.toEqual({ done: true });
  });

  it('puts the horse at its door at once when the pasture is not seen, without a veil', () => {
    const f = fakes({ onPasture: [5], seen: false });
    f.passes.start('in', 5);
    run(f.passes, 0.1);
    expect(f.log).toContainEqual(['jump', 5, expect.any(Number)]);
    expect(f.log.some((e) => e[0] === 'call')).toBe(false);
    expect(f.jumps).toEqual([]);
    expect(f.state.doors.get(5)).toBe(true);
  });

  it('waits at a point outside the rear wall with the nose clear of it', () => {
    const f = fakes({ onPasture: [5] });
    f.passes.start('in', 5);
    run(f.passes, 0.1);
    const start = bringInStart(5, 'horse');
    expect(start.z).toBeLessThan(-3.6);
  });

  it('is done: false when the horse is not on the pasture', async () => {
    const f = fakes();
    await expect(f.passes.start('in', 5).done).resolves.toEqual({ done: false });
  });
});

describe('settleAll', () => {
  it('brings every pass to its end at once and closes the doors', async () => {
    const f = fakes({ inBox: [2], onPasture: [5] });
    const out = f.passes.start('out', 2);
    const into = f.passes.start('in', 5);
    run(f.passes, 0.5);
    f.passes.settleAll();
    await expect(Promise.all([out.done, into.done])).resolves.toEqual([
      { done: true },
      { done: true },
    ]);
    expect(f.passes.boxes().size).toBe(0);
    expect(f.field.has(2)).toBe(true);
    expect(f.box.has(5)).toBe(true);
    expect(f.state.doors.get(2)).toBe(false);
    expect(f.state.doors.get(5)).toBe(false);
    expect(f.state.led.size).toBe(0);
  });

  it('settles an older pass of the same box before a new one starts', async () => {
    const f = fakes({ inBox: [2] });
    const first = f.passes.start('out', 2);
    run(f.passes, 0.5);
    f.passes.start('in', 2);
    await expect(first.done).resolves.toEqual({ done: true });
    expect(f.field.has(2)).toBe(true);
  });
});
