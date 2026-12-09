// @vitest-environment jsdom
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { h } from '../../../dom.js';
import { registerAllStrings } from '../../../i18n/index.js';
import strings from '../../../i18n/stable.js';
import { setLang } from '../../../i18n.js';
import { createButtonRegistry, createButtonSlot } from '../stable-hud.js';
import { afterRideButtons, createSelection } from './after-ride.js';

/** The deps of the file: fakes that record; `play` hands out a handle that the test finishes. */
function fakeDeps({ blanket = false, playThrows = false } = {}) {
  const calls = [];
  const horse = { blanket };
  const state = { view: 'close', selection: 'afterRide', held: 'hand', run: null, box: 2 };
  const jetListeners = [];
  const handles = [];
  const play = vi.fn((kind, box) => {
    calls.push(`play:${kind}:${box}`);
    if (playThrows) throw new Error('no scene');
    const handle = {
      cancel: vi.fn(() => handle.finish(true)),
      onJet: (fn) => jetListeners.push(fn),
    };
    handle.done = new Promise((resolve) => {
      handle.finish = (cancelled = false) => resolve({ cancelled });
    });
    handles.push(handle);
    return handle;
  });
  const deps = {
    box: () => 2,
    horse: () => horse,
    flow: {
      state: () => state,
      send: vi.fn((event) => {
        calls.push(`flow:${event.type}`);
        if (event.type === 'runStart') state.run = event.kind;
        if (event.type === 'runEnd') state.run = null;
        if (event.type === 'back') {
          state.run = null;
          state.selection = null;
        }
      }),
    },
    scene: { play },
    care: {
      run: vi.fn((action) => {
        calls.push(`care:${action.type}`);
        if (action.type === 'blanket') horse.blanket = action.on;
      }),
      runEnded: vi.fn(() => calls.push('runEnded')),
      waterOn: vi.fn(() => calls.push('waterOn')),
      waterOff: vi.fn(() => calls.push('waterOff')),
    },
  };
  return { deps, horse, state, calls, jetListeners, handles, play };
}

function setup(options) {
  document.body.replaceChildren();
  const container = h('div');
  document.body.append(container);
  const slot = createButtonSlot(container, createButtonRegistry());
  const fake = fakeDeps(options);
  const selection = createSelection(fake.deps);
  selection.open(slot);
  const button = (id) => container.querySelector(`[data-stable-button="${id}"]`);
  const flush = () => new Promise((resolve) => setTimeout(resolve, 0));
  return { ...fake, selection, container, button, flush };
}

beforeAll(() => {
  registerAllStrings();
  setLang('de');
});

describe('afterRideButtons', () => {
  it('lists the dry walk, the wash and the blanket', () => {
    const buttons = afterRideButtons({ blanket: false }, null);
    expect(buttons.map((b) => [b.id, b.icon, b.labelKey])).toEqual([
      ['dryWalk', 'dryWalk', 'stable.item.dryWalk'],
      ['wash', 'wash', 'stable.item.wash'],
      ['blanket', 'blanketOn', 'stable.item.blanketOn'],
    ]);
  });

  it('shows what the tap on the blanket does', () => {
    const blanket = afterRideButtons({ blanket: true }, null)[2];
    expect([blanket.icon, blanket.labelKey]).toEqual(['blanketOff', 'stable.item.blanketOff']);
  });

  it('greys out all three during a run only', () => {
    expect(afterRideButtons({ blanket: false }, null).map((b) => b.disabled)).toEqual([
      false,
      false,
      false,
    ]);
    expect(afterRideButtons({ blanket: false }, 'wash').map((b) => b.disabled)).toEqual([
      true,
      true,
      true,
    ]);
  });
});

describe('texts', () => {
  it.each(['de', 'en'])('has friendly %s texts for the four items', (lang) => {
    for (const id of ['dryWalk', 'wash', 'blanketOn', 'blanketOff']) {
      const text = strings[lang][`stable.item.${id}`];
      expect(text).toBeTruthy();
      expect(text).not.toMatch(/!|nicht|kein|schade|\bnot\b|\bno\b|sorry/i);
    }
  });
});

describe('createSelection (after the ride)', () => {
  let ctx;
  beforeEach(() => {
    ctx = setup();
  });

  it('is available and puts exactly three buttons into the place', () => {
    expect(ctx.selection.available).toBe(true);
    expect(
      [...ctx.container.querySelectorAll('button')].map((b) => b.dataset.stableButton),
    ).toEqual(['dryWalk', 'wash', 'blanket']);
  });

  it('starts a run: care, then the flow, then the scene', () => {
    ctx.button('dryWalk').click();
    expect(ctx.calls).toEqual(['care:dryWalk', 'flow:runStart', 'play:dryWalk:2']);
    expect(ctx.deps.care.run).toHaveBeenCalledWith({ type: 'dryWalk' }, 2, null);
    expect(ctx.deps.flow.send).toHaveBeenCalledWith({ type: 'runStart', kind: 'dryWalk' });
  });

  it('ignores a second start while a run goes and greys the buttons out', () => {
    ctx.button('wash').click();
    ctx.button('dryWalk').click();
    ctx.button('blanket').click();
    expect(ctx.play).toHaveBeenCalledTimes(1);
    expect(ctx.deps.care.run).toHaveBeenCalledTimes(1);
    for (const id of ['dryWalk', 'wash', 'blanket']) {
      expect(ctx.button(id).getAttribute('aria-disabled')).toBe('true');
    }
  });

  it('ignores a start while the flow already has a run', () => {
    ctx.state.run = 'wash';
    ctx.selection.notify({ type: 'reconciled' });
    ctx.button('dryWalk').click();
    expect(ctx.play).not.toHaveBeenCalled();
  });

  it('ends the flow run and tells the care when the run is done', async () => {
    ctx.button('dryWalk').click();
    ctx.handles[0].finish();
    await ctx.flush();
    expect(ctx.calls.slice(-2)).toEqual(['flow:runEnd', 'runEnded']);
    expect(ctx.deps.care.runEnded).toHaveBeenCalledTimes(1);
  });

  it('does not send runEnd when the flow has already left the run', async () => {
    ctx.button('dryWalk').click();
    ctx.state.run = null;
    ctx.handles[0].finish();
    await ctx.flush();
    expect(ctx.calls).not.toContain('flow:runEnd');
    expect(ctx.deps.care.runEnded).toHaveBeenCalledTimes(1);
  });

  it('logs and ends the run at once when the scene cannot play it', () => {
    const broken = setup({ playThrows: true });
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    broken.button('wash').click();
    expect(error).toHaveBeenCalled();
    expect(broken.calls).toEqual([
      'care:wash',
      'flow:runStart',
      'play:wash:2',
      'flow:runEnd',
      'runEnded',
    ]);
    error.mockRestore();
  });

  it('the water follows the jet of the wash', () => {
    ctx.button('wash').click();
    expect(ctx.deps.care.waterOn).not.toHaveBeenCalled();
    ctx.jetListeners[0]('start');
    expect(ctx.deps.care.waterOn).toHaveBeenCalledTimes(1);
    ctx.jetListeners[0]('end');
    expect(ctx.deps.care.waterOff).toHaveBeenCalledTimes(1);
  });

  it('the dry walk has no jet', () => {
    ctx.button('dryWalk').click();
    expect(ctx.jetListeners).toEqual([]);
  });

  it('a cancel before the jet starts never turns the water on', async () => {
    ctx.button('wash').click();
    ctx.selection.notify({ type: 'cancelRun' });
    await ctx.flush();
    expect(ctx.handles[0].cancel).toHaveBeenCalledTimes(1);
    expect(ctx.deps.care.waterOn).not.toHaveBeenCalled();
    expect(ctx.deps.care.runEnded).toHaveBeenCalledTimes(1);
  });

  it('cancelRun without a run does nothing', () => {
    expect(() => ctx.selection.notify({ type: 'cancelRun' })).not.toThrow();
  });

  it('close leaves a run going', async () => {
    ctx.button('wash').click();
    ctx.selection.close();
    await ctx.flush();
    expect(ctx.handles[0].cancel).not.toHaveBeenCalled();
    ctx.selection.notify({ type: 'cancelRun' });
    expect(ctx.handles[0].cancel).toHaveBeenCalledTimes(1);
  });

  it('a lost picture ends a run with back and the care hears of it after the restoration', async () => {
    ctx.button('wash').click();
    ctx.selection.notify({ type: 'lost' });
    expect(ctx.deps.flow.send).toHaveBeenLastCalledWith({ type: 'back' });
    ctx.selection.notify({ type: 'cancelRun' });
    await ctx.flush();
    expect(ctx.deps.care.runEnded).not.toHaveBeenCalled();
    ctx.selection.notify({ type: 'restored' });
    expect(ctx.deps.care.runEnded).toHaveBeenCalledTimes(1);
  });

  it('a lost picture without a run sends nothing', () => {
    ctx.selection.notify({ type: 'lost' });
    expect(ctx.deps.flow.send).not.toHaveBeenCalled();
  });

  it('a lost picture does not end a run that another file started (no own run)', () => {
    ctx.state.run = 'wash'; // a run of the flow that this file did not start
    ctx.selection.notify({ type: 'lost' });
    expect(ctx.deps.flow.send).not.toHaveBeenCalled();
  });

  it('does nothing between the loss and the restoration', () => {
    ctx.selection.notify({ type: 'lost' });
    ctx.button('dryWalk').click();
    ctx.button('blanket').click();
    expect(ctx.deps.care.run).not.toHaveBeenCalled();
    ctx.selection.notify({ type: 'restored' });
    ctx.button('dryWalk').click();
    expect(ctx.deps.care.run).toHaveBeenCalledTimes(1);
  });

  it('dispose cancels the run and turns the water off', () => {
    ctx.button('wash').click();
    ctx.selection.dispose();
    expect(ctx.handles[0].cancel).toHaveBeenCalledTimes(1);
    expect(ctx.deps.care.waterOff).toHaveBeenCalled();
  });

  it('a run that finishes after dispose sends nothing to the flow or the care', async () => {
    ctx.button('wash').click();
    ctx.selection.dispose();
    await ctx.flush();
    expect(ctx.calls.filter((c) => c === 'flow:runEnd' || c === 'runEnded')).toEqual([]);
  });

  it('dispose without a run turns the water off and cancels nothing', () => {
    ctx.selection.dispose();
    expect(ctx.deps.care.waterOff).toHaveBeenCalledTimes(1);
    expect(ctx.handles).toEqual([]);
    expect(ctx.calls.filter((c) => c.startsWith('flow:'))).toEqual([]);
  });
});

describe('the blanket button', () => {
  it('switches the blanket on and off and swaps symbol and text without new buttons', () => {
    const ctx = setup();
    const before = [...ctx.container.querySelectorAll('button')];
    const iconOf = () => ctx.button('blanket').querySelector('.stable-icon');
    const first = iconOf();
    ctx.button('blanket').click();
    expect(ctx.deps.care.run).toHaveBeenLastCalledWith({ type: 'blanket', on: true }, 2, null);
    expect(ctx.button('blanket').textContent).toBe(strings.de['stable.item.blanketOff']);
    expect(iconOf()).not.toBe(first);
    ctx.button('blanket').click();
    expect(ctx.deps.care.run).toHaveBeenLastCalledWith({ type: 'blanket', on: false }, 2, null);
    expect(ctx.button('blanket').textContent).toBe(strings.de['stable.item.blanketOn']);
    expect([...ctx.container.querySelectorAll('button')]).toEqual(before);
  });

  it('follows a change of the blanket that the care made on its own (reconciled)', () => {
    const ctx = setup({ blanket: true });
    expect(ctx.button('blanket').textContent).toContain(strings.de['stable.item.blanketOff']);
    ctx.horse.blanket = false;
    ctx.selection.notify({ type: 'reconciled' });
    expect(ctx.button('blanket').textContent).toContain(strings.de['stable.item.blanketOn']);
  });
});
