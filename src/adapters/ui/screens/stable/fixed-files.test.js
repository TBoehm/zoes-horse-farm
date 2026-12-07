import { describe, expect, it, vi } from 'vitest';
import { createSelection as createAfterRide } from './selections/after-ride.js';
import { createSelection as createBox } from './selections/box.js';
import { createSelection as createFeed } from './selections/feed.js';
import { createSelection as createGroom } from './selections/groom.js';
import { createMoveIn } from './move-in.js';
import { createRideChoice } from './ride-choice.js';
import { createStableHelp } from './stable-help.js';

const MESSAGES = ['lost', 'restored', 'reconciled', 'cancelRun'].map((type) => ({ type }));
const slot = { el: {}, add: vi.fn(), clear: vi.fn() };

describe.each([
  ['feed', createFeed],
  ['groom', createGroom],
  ['box', createBox],
  ['after-ride', createAfterRide],
])('selection %s (empty content)', (_name, create) => {
  it('has the fixed interface and reports that it is not available', () => {
    const selection = create({});
    expect(selection.available).toBe(false);
    for (const method of ['open', 'close', 'notify', 'dispose']) {
      expect(typeof selection[method], method).toBe('function');
    }
  });

  it('puts nothing into the place and accepts every message', () => {
    const selection = create({});
    selection.open(slot);
    for (const msg of MESSAGES) expect(() => selection.notify(msg)).not.toThrow();
    selection.close();
    selection.dispose();
    expect(slot.add).not.toHaveBeenCalled();
  });
});

describe('ride choice (empty content)', () => {
  it('has the fixed interface and does nothing', () => {
    const choice = createRideChoice({});
    for (const method of ['open', 'close', 'select', 'leave', 'notify', 'dispose']) {
      expect(typeof choice[method], method).toBe('function');
    }
    choice.open(slot);
    choice.select(2);
    choice.leave('free');
    choice.leave('course');
    for (const msg of MESSAGES) choice.notify(msg);
    choice.close();
    choice.dispose();
    expect(slot.add).not.toHaveBeenCalled();
  });
});

describe('move-in (empty content)', () => {
  it('has no pending move-ins and ends the step at once', () => {
    const moveIn = createMoveIn({});
    expect(moveIn.pendingMoveIns()).toEqual([]);
    const done = vi.fn();
    moveIn.run(4, { textSlot: slot, done });
    expect(done).toHaveBeenCalledTimes(1);
    expect(slot.add).not.toHaveBeenCalled();
    for (const msg of MESSAGES) moveIn.notify(msg);
    moveIn.dispose();
  });
});

describe('stable help (empty content)', () => {
  it('counts the tips as seen and has no "?" button', () => {
    const help = createStableHelp({});
    expect(help.helpSeen()).toBe(true);
    help.mountButton(slot);
    help.open(slot);
    help.close();
    help.markHelpSeen();
    help.dispose();
    expect(slot.add).not.toHaveBeenCalled();
    expect(help.helpSeen()).toBe(true);
  });
});
