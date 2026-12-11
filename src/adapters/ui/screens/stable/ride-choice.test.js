import { describe, expect, it, vi } from 'vitest';
import strings from '../../i18n/stable.js';
import { createRideChoice } from './ride-choice.js';

const MESSAGES = ['lost', 'restored', 'reconciled', 'cancelRun'].map((type) => ({ type }));

function setup() {
  const service = { selectHorse: vi.fn() };
  const flow = { send: vi.fn() };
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
    clear: vi.fn(),
  };
  // no scene, no leave and no ride origin: the file puts nothing on and leaves nothing (STA-030)
  const deps = { service, flow, t: (key) => `T:${key}` };
  return { choice: createRideChoice(deps), service, flow, slot, added };
}

describe('ride choice interface', () => {
  it('has the fixed interface, without a way to leave: the lead to the gate leaves', () => {
    const { choice } = setup();
    for (const method of ['open', 'close', 'select', 'notify', 'dispose']) {
      expect(typeof choice[method], method).toBe('function');
    }
    expect(choice.leave).toBeUndefined();
  });

  it('accepts every message while closed', () => {
    const { choice } = setup();
    for (const msg of MESSAGES) expect(() => choice.notify(msg)).not.toThrow();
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
  it('chooses the horse and does nothing else (it stays without saddle, rule 28)', () => {
    const { choice, service } = setup();
    choice.select(3);
    expect(service.selectHorse).toHaveBeenCalledTimes(1);
    expect(service.selectHorse).toHaveBeenCalledWith(3);
  });
});

describe('the buttons', () => {
  it('send the ride event with the mode at the first tap', () => {
    const { choice, slot, added, flow } = setup();
    choice.open(slot);
    added[0].onTap();
    added[1].onTap();
    expect(flow.send).toHaveBeenNthCalledWith(1, { type: 'ride', mode: 'free' });
    expect(flow.send).toHaveBeenNthCalledWith(2, { type: 'ride', mode: 'course' });
  });

  it('ignore taps between lost and restored', () => {
    const { choice, slot, added, flow } = setup();
    choice.open(slot);
    choice.notify({ type: 'lost' });
    added[0].onTap();
    expect(flow.send).not.toHaveBeenCalled();
    choice.notify({ type: 'restored' });
    added[1].onTap();
    expect(flow.send).toHaveBeenCalledWith({ type: 'ride', mode: 'course' });
  });
});

describe('close', () => {
  it('clears the place and the labels, once', () => {
    const { choice, slot } = setup();
    choice.open(slot);
    choice.close();
    choice.close();
    expect(slot.clear).toHaveBeenCalledTimes(1);
    expect(slot.el.attrs).toEqual({});
  });

  it('does nothing when it was not open; dispose while open behaves like close', () => {
    const { choice, slot } = setup();
    choice.close();
    expect(slot.clear).not.toHaveBeenCalled();
    choice.open(slot);
    choice.dispose();
    expect(slot.clear).toHaveBeenCalledTimes(1);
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
