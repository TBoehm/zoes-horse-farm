// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createEmitter } from '../../../../../shared/events.js';
import { h } from '../../../dom.js';
import strings from '../../../i18n/stable.js';
import { createButtonRegistry, createButtonSlot } from '../stable-hud.js';
import { BEDDING_TAP_STROKES, boxButtons, createSelection } from './box.js';

const POINT = { x: 1, y: 2, z: 3 };
const HIT = { kind: 'bedding', spot: null, box: 2, point: POINT };

function fakeDeps({ canBedDown = true, held = 'hand' } = {}) {
  const horse = { canBedDown, blanket: false };
  const state = { view: 'close', selection: 'box', held, run: null, box: 2 };
  const gestures = createEmitter();
  const offs = [];
  const deps = {
    box: () => 2,
    horse: () => horse,
    flow: {
      state: () => state,
      send: vi.fn((event) => {
        if (event.type === 'pick') state.held = event.item;
      }),
    },
    scene: { project: vi.fn((p) => ({ x: p.x, y: p.y, visible: true })) },
    care: { run: vi.fn() },
    ghost: { stroke: vi.fn() },
    pointer: {
      registerDragStart: vi.fn((el, id) => {
        // like the pointer surface: the press on a registered button picks it at once
        el.addEventListener('pointerdown', () => deps.flow.send({ type: 'pick', item: id }));
        const off = vi.fn();
        offs.push({ id, off });
        return off;
      }),
    },
    gesture: { on: (type, fn) => gestures.on(type, fn) },
  };
  return { deps, horse, state, gestures, offs };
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
  return { ...fake, selection, slot, container, button };
}

describe('boxButtons', () => {
  it('lists fork and straw with their texts and symbols', () => {
    const buttons = boxButtons({ canBedDown: true }, 'hand');
    expect(buttons.map((b) => [b.id, b.icon, b.labelKey])).toEqual([
      ['fork', 'fork', 'stable.item.fork'],
      ['straw', 'straw', 'stable.item.straw'],
    ]);
  });

  it('greys out the straw only while the box cannot be bedded down', () => {
    expect(boxButtons({ canBedDown: false }, 'hand').map((b) => b.disabled)).toEqual([false, true]);
    expect(boxButtons({ canBedDown: true }, 'hand').map((b) => b.disabled)).toEqual([false, false]);
    expect(boxButtons(null, 'hand').map((b) => b.disabled)).toEqual([false, true]);
  });

  it('marks the held item as pressed', () => {
    expect(boxButtons({ canBedDown: true }, 'straw').map((b) => b.pressed)).toEqual([false, true]);
    expect(boxButtons({ canBedDown: true }, 'hand').map((b) => b.pressed)).toEqual([false, false]);
  });
});

describe('texts', () => {
  it.each(['de', 'en'])('has friendly %s texts for fork and straw', (lang) => {
    for (const id of ['fork', 'straw']) {
      const text = strings[lang][`stable.item.${id}`];
      expect(text).toBeTruthy();
      expect(text).not.toMatch(/!|nicht|kein|schade|\bnot\b|\bno\b|sorry/i);
    }
  });
});

describe('createSelection (box)', () => {
  let ctx;
  beforeEach(() => {
    ctx = setup();
  });

  it('is available and puts exactly two buttons into the place', () => {
    expect(ctx.selection.available).toBe(true);
    expect(
      [...ctx.container.querySelectorAll('button')].map((b) => b.dataset.stableButton),
    ).toEqual(['fork', 'straw']);
  });

  it('chooses the item with a tap and marks it', () => {
    ctx.button('fork').click();
    expect(ctx.deps.flow.send).toHaveBeenCalledWith({ type: 'pick', item: 'fork' });
    expect(ctx.button('fork').getAttribute('aria-pressed')).toBe('true');
    expect(ctx.button('straw').getAttribute('aria-pressed')).toBe('false');
    ctx.button('straw').click();
    expect(ctx.button('fork').getAttribute('aria-pressed')).toBe('false');
    expect(ctx.button('straw').getAttribute('aria-pressed')).toBe('true');
  });

  it('marks the choice a drag from the button made, after the pick of the pointer surface', () => {
    ctx.button('fork').dispatchEvent(new Event('pointerdown', { bubbles: true }));
    expect(ctx.button('fork').getAttribute('aria-pressed')).toBe('true');
    ctx.button('straw').dispatchEvent(new Event('pointerdown', { bubbles: true }));
    expect(ctx.button('fork').getAttribute('aria-pressed')).toBe('false');
    expect(ctx.button('straw').getAttribute('aria-pressed')).toBe('true');
  });

  it('registers the drag from both buttons when the box can be bedded down', () => {
    expect(ctx.deps.pointer.registerDragStart.mock.calls.map((c) => c[1])).toEqual([
      'fork',
      'straw',
    ]);
  });

  it('greys out the straw and takes back its drag while the box is dirty', () => {
    const dirty = setup({ canBedDown: false });
    expect(dirty.button('straw').getAttribute('aria-disabled')).toBe('true');
    expect(dirty.deps.pointer.registerDragStart.mock.calls.map((c) => c[1])).toEqual(['fork']);
    dirty.button('straw').click();
    expect(dirty.deps.flow.send).not.toHaveBeenCalled();
    expect(dirty.state.held).toBe('hand');

    dirty.horse.canBedDown = true;
    dirty.selection.notify({ type: 'reconciled' });
    expect(dirty.button('straw').getAttribute('aria-disabled')).toBe('false');
    expect(dirty.deps.pointer.registerDragStart.mock.calls.map((c) => c[1])).toEqual([
      'fork',
      'straw',
    ]);

    dirty.horse.canBedDown = false;
    dirty.selection.notify({ type: 'reconciled' });
    expect(dirty.button('straw').getAttribute('aria-disabled')).toBe('true');
    expect(dirty.offs.find((o) => o.id === 'straw').off).toHaveBeenCalledTimes(1);
  });

  it('never removes or adds buttons when it syncs', () => {
    const before = [...ctx.container.querySelectorAll('button')];
    ctx.horse.canBedDown = false;
    ctx.selection.notify({ type: 'reconciled' });
    expect([...ctx.container.querySelectorAll('button')]).toEqual(before);
  });

  it('takes everything back on close', () => {
    ctx.selection.close();
    expect(ctx.offs.every((o) => o.off.mock.calls.length === 1)).toBe(true);
    ctx.gestures.emit('tap', { target: HIT });
    expect(ctx.deps.care.run).not.toHaveBeenCalled();
  });
});

describe('gestures (box)', () => {
  it('a tap with the fork strokes twice and mucks out at the point', () => {
    const ctx = setup({ held: 'fork' });
    ctx.gestures.emit('tap', { target: HIT });
    expect(ctx.deps.ghost.stroke).toHaveBeenCalledTimes(1);
    const [point, options] = ctx.deps.ghost.stroke.mock.calls[0];
    expect(options).toEqual({ strokes: BEDDING_TAP_STROKES });
    expect(point()).toEqual({ x: 1, y: 2, visible: true });
    expect(ctx.deps.care.run).toHaveBeenCalledWith({ type: 'muckOut' }, 2, POINT);
  });

  it('a tap with the straw beds down', () => {
    const ctx = setup({ held: 'straw' });
    ctx.gestures.emit('tap', { target: HIT });
    expect(ctx.deps.care.run).toHaveBeenCalledWith({ type: 'bedDown' }, 2, POINT);
  });

  it('a drag acts once per press, on its first stroke, and the tap animation is not started', () => {
    const ctx = setup({ held: 'fork' });
    ctx.gestures.emit('stroke', { target: HIT });
    ctx.gestures.emit('stroke', { target: HIT });
    ctx.gestures.emit('drop', { target: HIT, strokes: 2 });
    expect(ctx.deps.care.run).toHaveBeenCalledTimes(1);
    expect(ctx.deps.ghost.stroke).not.toHaveBeenCalled();
    ctx.gestures.emit('stroke', { target: HIT });
    expect(ctx.deps.care.run).toHaveBeenCalledTimes(2);
    ctx.gestures.emit('cancel', {});
    ctx.gestures.emit('stroke', { target: HIT });
    expect(ctx.deps.care.run).toHaveBeenCalledTimes(3);
  });

  it('a tap ends the press, so the next stroke acts again', () => {
    const ctx = setup({ held: 'fork' });
    ctx.gestures.emit('stroke', { target: HIT });
    ctx.gestures.emit('tap', { target: HIT });
    ctx.gestures.emit('stroke', { target: HIT });
    expect(ctx.deps.care.run).toHaveBeenCalledTimes(3);
  });

  it('ignores other targets, other boxes, missing points and the hand', () => {
    const ctx = setup({ held: 'fork' });
    ctx.gestures.emit('tap', { target: { ...HIT, kind: 'pet' } });
    ctx.gestures.emit('tap', { target: { ...HIT, box: 3 } });
    ctx.gestures.emit('tap', { target: { ...HIT, point: undefined } });
    ctx.gestures.emit('tap', { target: null });
    ctx.deps.flow.send({ type: 'pick', item: 'hand' });
    ctx.gestures.emit('tap', { target: HIT });
    expect(ctx.deps.care.run).not.toHaveBeenCalled();
    expect(ctx.deps.ghost.stroke).not.toHaveBeenCalled();
  });

  it('does nothing between the loss and the restoration of the picture', () => {
    const ctx = setup({ held: 'fork' });
    ctx.selection.notify({ type: 'lost' });
    ctx.gestures.emit('tap', { target: HIT });
    ctx.button('straw').click();
    expect(ctx.deps.care.run).not.toHaveBeenCalled();
    expect(ctx.deps.flow.send).not.toHaveBeenCalled();
    ctx.selection.notify({ type: 'restored' });
    ctx.gestures.emit('tap', { target: HIT });
    expect(ctx.deps.care.run).toHaveBeenCalledTimes(1);
  });
});
