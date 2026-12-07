import { describe, expect, it, vi } from 'vitest';
import strings from '../../i18n/stable.js';
import { createRideChoice } from './ride-choice.js';

const MESSAGES = ['lost', 'restored', 'reconciled', 'cancelRun'].map((type) => ({ type }));

function setup({ playThrows = false, withOrigin = true } = {}) {
  const calls = [];
  const log =
    (name) =>
    (...args) =>
      calls.push([name, ...args]);
  const handle = { done: new Promise(() => {}), cancel: vi.fn(log('cancel')) };
  const horse = { setTack: vi.fn(log('setTack')), setBlanket: vi.fn() };
  const scene = {
    play: vi.fn((...args) => {
      calls.push(['play', ...args]);
      if (playThrows) throw new Error('boom');
      return handle;
    }),
    horse: vi.fn(() => horse),
  };
  const service = { selectHorse: vi.fn(log('selectHorse')) };
  const flow = { send: vi.fn(log('send')) };
  const rideOrigin = { leftStable: vi.fn(log('leftStable')) };
  const leaveStable = vi.fn(log('leaveStable'));
  const added = [];
  const slot = {
    el: {
      attrs: {},
      setAttribute(k, v) {
        this.attrs[k] = v;
      },
      removeAttribute(k) {
        delete this.attrs[k];
      },
    },
    add: vi.fn((spec) => {
      added.push(spec);
      return { el: {}, remove() {} };
    }),
    clear: vi.fn(log('clear')),
  };
  const deps = {
    scene,
    service,
    flow,
    leaveStable,
    app: { services: withOrigin ? { rideOrigin } : {} },
    t: (key) => `T:${key}`,
  };
  return {
    choice: createRideChoice(deps),
    deps,
    calls,
    handle,
    horse,
    scene,
    service,
    flow,
    rideOrigin,
    leaveStable,
    slot,
    added,
  };
}

const names = (calls) => calls.map((c) => c[0]);

describe('ride choice interface', () => {
  it('has the fixed interface', () => {
    const { choice } = setup();
    for (const method of ['open', 'close', 'select', 'leave', 'notify', 'dispose']) {
      expect(typeof choice[method], method).toBe('function');
    }
  });

  it('accepts every message while closed', () => {
    const { choice, horse } = setup();
    for (const msg of MESSAGES) expect(() => choice.notify(msg)).not.toThrow();
    expect(horse.setTack).not.toHaveBeenCalled();
  });
});

describe('open', () => {
  it('adds exactly the two ride buttons and labels the group', () => {
    const { choice, slot, added } = setup();
    choice.open(slot);
    expect(added.map((s) => s.id)).toEqual(['rideFree', 'rideCourse']);
    expect(added.map((s) => s.icon)).toEqual(['rideFree', 'rideCourse']);
    expect(added.map((s) => s.labelKey)).toEqual(['stable.ride.free', 'stable.ride.course']);
    expect(added.every((s) => s.variant === 'ride')).toBe(true);
    expect(slot.el.attrs).toEqual({ role: 'group', 'aria-label': 'T:stable.ride.title' });
  });
});

describe('select', () => {
  it('chooses the horse before it starts saddling', () => {
    const { choice, calls } = setup();
    choice.select(3);
    expect(calls).toEqual([
      ['selectHorse', 3],
      ['play', 'saddleUp', 3],
    ]);
  });

  it('logs the error and shows the saddle at once when play throws', () => {
    const { choice, horse } = setup({ playThrows: true });
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    expect(() => choice.select(2)).not.toThrow();
    expect(error).toHaveBeenCalled();
    expect(horse.setTack).toHaveBeenCalledWith(1);
    error.mockRestore();
  });
});

describe('choice works while saddling still runs', () => {
  it('sends the ride event at the first tap on each button', () => {
    const { choice, slot, added, flow } = setup();
    choice.open(slot);
    choice.select(2);
    added[0].onTap();
    added[1].onTap();
    expect(flow.send).toHaveBeenNthCalledWith(1, { type: 'ride', mode: 'free' });
    expect(flow.send).toHaveBeenNthCalledWith(2, { type: 'ride', mode: 'course' });
  });

  it('ignores taps between lost and restored', () => {
    const { choice, slot, added, flow } = setup();
    choice.open(slot);
    choice.select(2);
    choice.notify({ type: 'lost' });
    added[0].onTap();
    expect(flow.send).not.toHaveBeenCalled();
    choice.notify({ type: 'restored' });
    added[1].onTap();
    expect(flow.send).toHaveBeenCalledWith({ type: 'ride', mode: 'course' });
  });
});

describe('close (Back while saddling runs)', () => {
  it('cancels saddling, takes the saddle off and clears the place', () => {
    const { choice, slot, handle, horse, scene } = setup();
    choice.open(slot);
    choice.select(2);
    choice.close();
    expect(handle.cancel).toHaveBeenCalledTimes(1);
    expect(scene.horse).toHaveBeenCalledWith(2);
    expect(horse.setTack).toHaveBeenCalledWith(0);
    expect(slot.clear).toHaveBeenCalledTimes(1);
    expect(slot.el.attrs).toEqual({});
    expect(horse.setBlanket).not.toHaveBeenCalled();
  });

  it('does nothing when it was not open', () => {
    const { choice, handle, slot } = setup();
    choice.close();
    expect(handle.cancel).not.toHaveBeenCalled();
    expect(slot.clear).not.toHaveBeenCalled();
  });

  it('dispose while open behaves like close, once', () => {
    const { choice, slot, handle, horse } = setup();
    choice.open(slot);
    choice.select(2);
    choice.dispose();
    choice.dispose();
    expect(handle.cancel).toHaveBeenCalledTimes(1);
    expect(horse.setTack).toHaveBeenCalledWith(0);
    expect(slot.clear).toHaveBeenCalledTimes(1);
  });
});

describe('leave', () => {
  it.each(['free', 'course'])('resets the saddle, remembers the origin, then leaves (%s)', (to) => {
    const { choice, slot, calls } = setup();
    choice.open(slot);
    choice.select(2);
    calls.length = 0;
    choice.leave(to);
    expect(calls).toEqual([['cancel'], ['setTack', 0], ['leftStable'], ['leaveStable', to]]);
  });

  it('works without a ride origin service', () => {
    const { choice, slot, leaveStable } = setup({ withOrigin: false });
    choice.open(slot);
    choice.select(2);
    expect(() => choice.leave('free')).not.toThrow();
    expect(leaveStable).toHaveBeenCalledWith('free');
  });

  it('works when saddling never started', () => {
    const { choice, leaveStable, calls } = setup();
    choice.leave('course');
    expect(names(calls)).toEqual(['leftStable', 'leaveStable']);
    expect(leaveStable).toHaveBeenCalledWith('course');
  });
});

describe('notify', () => {
  it('restored while open puts the saddle on again', () => {
    const { choice, slot, horse } = setup();
    choice.open(slot);
    choice.select(2);
    choice.notify({ type: 'restored' });
    expect(horse.setTack).toHaveBeenCalledWith(1);
  });

  it('restored while closed and the other messages have no effect', () => {
    const { choice, slot, horse } = setup();
    choice.notify({ type: 'restored' });
    choice.open(slot);
    choice.select(2);
    horse.setTack.mockClear();
    for (const type of ['reconciled', 'cancelRun']) choice.notify({ type });
    expect(horse.setTack).not.toHaveBeenCalled();
  });
});

describe('texts', () => {
  const KEYS = [
    'stable.ride.title',
    'stable.ride.free',
    'stable.ride.course',
    'results.toStable',
    'pause.toStable',
    'courses.bestHorse',
  ];
  it.each(['de', 'en'])('has the six keys in %s', (lang) => {
    for (const key of KEYS) expect(strings[lang][key], key).toMatch(/\S/);
  });
});
