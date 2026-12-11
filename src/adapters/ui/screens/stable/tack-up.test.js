import { describe, expect, it, vi } from 'vitest';
import { TUNING } from '../../../../domain/sim/tuning.js';
import { createTackUp, suggestedItem, tackAction } from './tack-up.js';

const T = TUNING.stable;

function setup(view = 'tackUp', over = {}) {
  let state = {
    view,
    held: 'none',
    tack: { halter: false, saddle: false },
    run: null,
    ...over,
  };
  const sent = [];
  const flow = {
    state: () => state,
    send: vi.fn((event) => sent.push(event)),
  };
  const els = [];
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
      const el = { dataset: {}, attrs: {}, setAttribute: (k, v) => (el.attrs[k] = v) };
      els.push({ spec, el });
      return { el, remove() {} };
    }),
    clear: vi.fn(),
  };
  const listeners = {};
  const gesture = {
    on: (type, fn) => {
      listeners[type] = fn;
      return () => delete listeners[type];
    },
  };
  const dragOff = vi.fn();
  const pointer = {
    on: () => () => {},
    registerDragStart: vi.fn(() => dragOff),
  };
  const lead = { cancel: vi.fn(), skip: vi.fn(), done: new Promise(() => {}) };
  const horse = { setTack: vi.fn(), setHalter: vi.fn(), emote: vi.fn() };
  const scene = {
    horse: () => horse,
    play: vi.fn((kind) =>
      kind === 'rideLead' ? lead : { cancel: vi.fn(), done: Promise.resolve() },
    ),
  };
  const deps = {
    box: () => 1,
    flow,
    scene,
    gesture,
    pointer,
    app: { services: { rideOrigin: { leftStable: vi.fn() } } },
    leaveStable: vi.fn(),
    sfx: vi.fn(),
    t: (key) => `T:${key}`,
  };
  const ui = createTackUp(deps);
  return {
    ui,
    slot,
    els,
    sent,
    flow,
    deps,
    horse,
    lead,
    listeners,
    dragOff,
    pointer,
    set: (next) => (state = { ...state, ...next }),
  };
}

describe('tackAction', () => {
  const state = { view: 'tackUp', held: 'halter', tack: { halter: false, saddle: false } };
  it('puts on the chosen piece with a tap or a drop at the horse', () => {
    expect(tackAction(state, 'tap', { kind: 'horse' })).toBe('halter');
    expect(tackAction(state, 'drop', { kind: 'horse' })).toBe('halter');
  });
  it('does nothing for the hand, a stroke, other targets, no choice or a piece that is on', () => {
    expect(tackAction(state, 'stroke', { kind: 'horse' })).toBeNull();
    expect(tackAction(state, 'tap', { kind: 'ground' })).toBeNull();
    expect(tackAction(state, 'tap', null)).toBeNull();
    expect(tackAction({ ...state, held: 'hand' }, 'tap', { kind: 'horse' })).toBeNull();
    expect(
      tackAction({ ...state, tack: { halter: true, saddle: false } }, 'tap', { kind: 'horse' }),
    ).toBeNull();
    expect(tackAction({ ...state, view: 'leadOut' }, 'tap', { kind: 'horse' })).toBeNull();
  });
});

describe('suggestedItem', () => {
  it('is the halter first, then the saddle, then nothing', () => {
    expect(suggestedItem({ halter: false, saddle: false })).toBe('halter');
    expect(suggestedItem({ halter: true, saddle: false })).toBe('saddle');
    expect(suggestedItem({ halter: true, saddle: true })).toBeNull();
    expect(suggestedItem(null)).toBeNull();
  });
});

describe('tackUp view', () => {
  it('shows the two pieces as buttons of the tack variant and labels the group', () => {
    const { ui, slot, els, pointer } = setup();
    ui.open(slot);
    expect(els.map((e) => e.spec.id)).toEqual(['halter', 'saddle']);
    expect(els.every((e) => e.spec.variant === 'tack')).toBe(true);
    expect(els.map((e) => e.spec.labelKey)).toEqual(['stable.item.halter', 'stable.item.saddle']);
    expect(slot.el.attrs['aria-label']).toBe('T:stable.tackUp.hint');
    expect(pointer.registerDragStart).toHaveBeenCalledTimes(2);
  });

  it('suggests the halter first and marks a piece that is on as done', () => {
    const { ui, slot, els, set } = setup();
    ui.open(slot);
    expect(els[0].el.dataset.suggested).toBe('true');
    expect(els[1].el.dataset.suggested).toBe('false');
    set({ tack: { halter: true, saddle: false } });
    ui.sync();
    expect(els[0].el.dataset.done).toBe('true');
    expect(els[0].el.attrs['aria-disabled']).toBe('true');
    expect(els[1].el.dataset.suggested).toBe('true');
  });

  it('a tap on a button picks the piece; the mark follows the state', () => {
    const { ui, slot, els, sent, set } = setup();
    ui.open(slot);
    els[1].spec.onTap();
    expect(sent).toEqual([{ type: 'pick', item: 'saddle' }]);
    set({ held: 'saddle' });
    ui.sync();
    expect(els[1].el.attrs['aria-pressed']).toBe('true');
    expect(els[0].el.attrs['aria-pressed']).toBe('false');
  });

  it('a tap or drop at the horse with a piece chosen sends place', () => {
    const { ui, slot, sent, listeners, set } = setup();
    ui.open(slot);
    set({ held: 'halter' });
    listeners.tap({ target: { kind: 'horse' } });
    listeners.drop({ target: { kind: 'horse' } });
    expect(sent).toEqual([
      { type: 'place', item: 'halter' },
      { type: 'place', item: 'halter' },
    ]);
  });

  it('the hand does nothing and a piece that is on is inert', () => {
    const { ui, slot, sent, listeners, set } = setup();
    ui.open(slot);
    set({ held: 'hand' });
    listeners.tap({ target: { kind: 'horse' } });
    set({ held: 'halter', tack: { halter: true, saddle: false } });
    listeners.tap({ target: { kind: 'horse' } });
    expect(sent).toEqual([]);
  });

  it('a done piece gives up its drag start', () => {
    const { ui, slot, dragOff, set } = setup();
    ui.open(slot);
    set({ tack: { halter: true, saddle: false } });
    ui.sync();
    expect(dragOff).toHaveBeenCalledTimes(1);
  });

  it('ignores input between lost and restored', () => {
    const { ui, slot, els, sent, listeners, set } = setup();
    ui.open(slot);
    ui.notify({ type: 'lost' });
    els[0].spec.onTap();
    set({ held: 'halter' });
    listeners.tap({ target: { kind: 'horse' } });
    expect(sent).toEqual([]);
  });

  it('close removes the listeners and clears the slot', () => {
    const { ui, slot, listeners } = setup();
    ui.open(slot);
    ui.close();
    expect(slot.clear).toHaveBeenCalled();
    expect(Object.keys(listeners)).toEqual([]);
  });
});

describe('effects', () => {
  it('tack plays the halter and the saddle (without bridle) and the horse reacts', () => {
    const { ui, deps, horse } = setup();
    ui.effect({ type: 'tack', item: 'halter' });
    ui.effect({ type: 'tack', item: 'saddle' });
    expect(deps.scene.play).toHaveBeenNthCalledWith(1, 'halterOn', 1);
    expect(deps.scene.play).toHaveBeenNthCalledWith(2, 'saddleUp', 1, { bridle: false });
    expect(horse.emote).toHaveBeenCalledWith('snort');
    expect(deps.sfx).toHaveBeenCalledWith('snort');
  });

  it('untack cancels the runs and takes the gear off', () => {
    const { ui, horse } = setup();
    ui.effect({ type: 'tack', item: 'halter' });
    ui.effect({ type: 'untack' });
    expect(horse.setTack).toHaveBeenCalledWith(0);
    expect(horse.setHalter).toHaveBeenCalledWith(0);
  });

  it('a failing play puts the gear on at once instead of throwing', () => {
    const { ui, deps, horse, set } = setup();
    vi.spyOn(console, 'error').mockImplementation(() => {});
    set({ tack: { halter: true, saddle: true } });
    deps.scene.play.mockImplementation(() => {
      throw new Error('busy');
    });
    expect(() => ui.effect({ type: 'tack', item: 'saddle' })).not.toThrow();
    expect(horse.setHalter).toHaveBeenCalledWith(1);
    expect(horse.setTack).toHaveBeenCalledWith(1, { bridle: false });
  });

  it('restored re-applies the gear that is on', () => {
    const { ui, horse, set } = setup('tackUp', { tack: { halter: true, saddle: true } });
    set({});
    ui.notify({ type: 'lost' });
    ui.notify({ type: 'restored' });
    expect(horse.setHalter).toHaveBeenCalledWith(1);
    expect(horse.setTack).toHaveBeenCalledWith(1, { bridle: false });
  });
});

describe('leadOut view', () => {
  const lead = () => setup('leadOut', { tack: { halter: true, saddle: true } });

  it('shows one button, Next', () => {
    const { ui, slot, els, sent } = lead();
    ui.open(slot);
    expect(els.map((e) => [e.spec.id, e.spec.labelKey])).toEqual([['skip', 'stable.lead.skip']]);
    els[0].spec.onTap();
    expect(sent).toEqual([{ type: 'skip' }]);
  });

  it('waits leadStartDelayS and then starts the lead once', () => {
    const { ui, deps, sent } = lead();
    ui.update(T.leadStartDelayS - 0.1);
    expect(deps.scene.play).not.toHaveBeenCalled();
    ui.update(0.2);
    expect(deps.scene.play).toHaveBeenCalledWith('rideLead', 1);
    expect(sent).toEqual([{ type: 'leadStart' }]);
  });

  it('a press into the picture skips only after leadSkipLockS of the lead', () => {
    const { ui, sent, set } = lead();
    ui.update(T.leadStartDelayS);
    set({ run: 'rideLead' });
    ui.pictureDown();
    ui.update(T.leadSkipLockS - 0.1);
    ui.pictureDown();
    expect(sent.filter((e) => e.type === 'skip')).toEqual([]);
    ui.update(0.2);
    ui.pictureDown();
    expect(sent.filter((e) => e.type === 'skip')).toEqual([{ type: 'skip' }]);
  });

  it('does not count time while the picture is lost', () => {
    const { ui, deps } = lead();
    ui.notify({ type: 'lost' });
    ui.update(T.leadStartDelayS * 3);
    expect(deps.scene.play).not.toHaveBeenCalled();
  });

  it('a lead that fails to start goes on as Next', () => {
    const { ui, deps, sent } = lead();
    vi.spyOn(console, 'error').mockImplementation(() => {});
    deps.scene.play.mockImplementation(() => {
      throw new Error('no scene');
    });
    ui.update(T.leadStartDelayS);
    expect(sent.at(-1)).toEqual({ type: 'skip' });
  });

  it('loss and restore during the lead count as Next', () => {
    const { ui, sent } = lead();
    ui.notify({ type: 'lost' });
    ui.notify({ type: 'restored' });
    expect(sent).toEqual([{ type: 'skip' }]);
  });

  it('leave skips the lead, raises the veil first and only then takes the gear off behind it', () => {
    const { ui, deps, lead: handle, horse } = lead();
    const order = [];
    deps.leaveStable.mockImplementation(() => order.push('leaveStable'));
    deps.app.services.rideOrigin.leftStable.mockImplementation(() => order.push('leftStable'));
    handle.cancel.mockImplementation(() => order.push('cancel'));
    horse.setTack.mockImplementation(() => order.push('setTack'));
    ui.update(T.leadStartDelayS);
    ui.leave('free');
    expect(handle.skip).toHaveBeenCalled();
    expect(deps.app.services.rideOrigin.leftStable).toHaveBeenCalled();
    expect(deps.leaveStable).toHaveBeenCalledWith('free');
    // the horse stays at the gate until the veil covers the picture, then it is ungeared (rule 28)
    expect(order).toEqual(['leftStable', 'leaveStable', 'cancel', 'setTack']);
    expect(horse.setTack).toHaveBeenCalledWith(0);
    expect(horse.setHalter).toHaveBeenCalledWith(0);
  });

  it('a loss and restore while the veil waits for the arena puts nothing back on (rule 28)', () => {
    const { ui, deps, horse, sent } = lead();
    ui.update(T.leadStartDelayS);
    ui.leave('free');
    ui.notify({ type: 'lost' });
    ui.notify({ type: 'restored' });
    expect(horse.setTack).not.toHaveBeenCalledWith(1, expect.anything());
    expect(horse.setTack).not.toHaveBeenCalledWith(1);
    expect(horse.setHalter).not.toHaveBeenCalledWith(1);
    expect(horse.setTack).toHaveBeenLastCalledWith(0);
    expect(horse.setHalter).toHaveBeenLastCalledWith(0);
    expect(sent.filter((e) => e.type === 'skip')).toEqual([]);
    expect(deps.app.services.rideOrigin.leftStable).toHaveBeenCalledTimes(1);
    expect(deps.leaveStable).toHaveBeenCalledTimes(1);
  });

  it('dispose always leaves the gear off, also after leave, and twice is harmless', () => {
    const { ui, horse } = lead();
    ui.update(T.leadStartDelayS);
    ui.leave('free');
    horse.setTack.mockClear();
    horse.setHalter.mockClear();
    ui.dispose();
    ui.dispose();
    expect(horse.setTack).toHaveBeenLastCalledWith(0);
    expect(horse.setHalter).toHaveBeenLastCalledWith(0);
    expect(horse.setTack).not.toHaveBeenCalledWith(1, expect.anything());
  });

  it('dispose while getting ready or leading (the stable is left another way) takes the gear off', () => {
    const { ui, slot, horse, lead: handle } = lead();
    ui.open(slot);
    ui.update(T.leadStartDelayS);
    ui.dispose();
    expect(handle.cancel).toHaveBeenCalled();
    expect(horse.setTack).toHaveBeenCalledWith(0);
    expect(horse.setHalter).toHaveBeenCalledWith(0);
  });

  it('cancelRun cancels the lead', () => {
    const { ui, lead: handle } = lead();
    ui.update(T.leadStartDelayS);
    ui.effect({ type: 'cancelRun' });
    expect(handle.cancel).toHaveBeenCalled();
  });
});
