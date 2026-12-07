import { describe, expect, it, vi } from 'vitest';
import { createMoveIn } from './move-in.js';

const MESSAGES = ['lost', 'restored', 'reconciled', 'cancelRun'].map((type) => ({ type }));

describe('move-in (release 2: instant, no text)', () => {
  it('returns the pending move-ins of the stable view and reads them fresh on every call', () => {
    let pending = [2, 5];
    const stableView = vi.fn(() => ({ pending }));
    const moveIn = createMoveIn({ stableView });
    expect(moveIn.pendingMoveIns()).toEqual([2, 5]);
    pending = [5];
    expect(moveIn.pendingMoveIns()).toEqual([5]);
    pending = [];
    expect(moveIn.pendingMoveIns()).toEqual([]);
    expect(stableView).toHaveBeenCalledTimes(3);
  });

  it('ends the step once and synchronously without writing any text', () => {
    const stableView = vi.fn(() => ({ pending: [4] }));
    const moveIn = createMoveIn({ stableView });
    const textSlot = { el: {}, add: vi.fn(), clear: vi.fn() };
    const done = vi.fn();
    moveIn.run(4, { textSlot, done });
    expect(done).toHaveBeenCalledTimes(1);
    expect(textSlot.add).not.toHaveBeenCalled();
    expect(textSlot.clear).not.toHaveBeenCalled();
    expect(stableView).not.toHaveBeenCalled();
  });

  it('accepts every message and dispose without effect', () => {
    const moveIn = createMoveIn({ stableView: () => ({ pending: [] }) });
    for (const msg of MESSAGES) expect(() => moveIn.notify(msg)).not.toThrow();
    expect(() => moveIn.dispose()).not.toThrow();
  });
});
