// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { h } from '../../dom.js';
import { getLang, registerStrings, setLang } from '../../i18n.js';
import strings from '../../i18n/stable.js';
import { createMoveIn, toastArea } from './move-in.js';
import { stableLayout } from './stable-layout.js';

registerStrings(strings);

const t = (key) => strings[getLang()][key] ?? key;
const APPEARANCE = { size: 'pony', coat: 'palomino', marking: 'star' };
const flush = () => new Promise((resolve) => setTimeout(resolve, 0));

/** A handle like the one of `scene.play`: `done` resolves from the test or by `cancel()`. */
function fakeHandle() {
  let resolve;
  const done = new Promise((r) => {
    resolve = r;
  });
  return {
    done,
    cancel: vi.fn(() => resolve({ cancelled: true })),
    finish: () => resolve({ cancelled: false }),
  };
}

function setup({ pending = [4], horse = APPEARANCE, view = 'moveIn', playThrows = false } = {}) {
  const calls = [];
  const handle = fakeHandle();
  const overlay = h('div');
  document.body.append(overlay);
  const care = {
    content: vi.fn((box, { done }) => {
      calls.push('content');
      care.finishContent = done;
    }),
    onNewHorses: vi.fn((fn) => {
      care.fire = fn;
      return () => {
        care.fire = null;
      };
    }),
    finishContent: null,
    fire: null,
  };
  const deps = {
    stableView: vi.fn(() => ({
      pending,
      boxes: Array.from({ length: 8 }, (_, i) => ({
        box: i + 1,
        horse: i + 1 === 4 && horse ? { ...horse } : null,
      })),
    })),
    scene: {
      play: vi.fn((kind, box, opts) => {
        calls.push('play');
        if (playThrows) throw new Error('play failed');
        deps.scene.opts = { kind, box, opts };
        return handle;
      }),
    },
    reconcile: vi.fn(() => calls.push('reconcile')),
    care,
    flow: { state: () => ({ view, box: 4, selection: null }) },
    app: { layers: { overlay } },
    t,
    h,
  };
  const slotEl = h('div');
  const textSlot = { el: slotEl, add: vi.fn(), clear: vi.fn() };
  const done = vi.fn(() => calls.push('done'));
  return { deps, handle, care, overlay, textSlot, slotEl, done, calls };
}

beforeEach(() => {
  setLang('de');
  document.body.replaceChildren();
});
const SIZE = ['innerWidth', 'innerHeight'].map((key) => [
  key,
  Object.getOwnPropertyDescriptor(window, key),
]);
afterEach(() => {
  vi.restoreAllMocks();
  for (const [key, descriptor] of SIZE) Object.defineProperty(window, key, descriptor);
});

describe('move-in: pending move-ins', () => {
  it('returns the pending move-ins of the stable view and reads them fresh on every call', () => {
    let pending = [2, 5];
    const stableView = vi.fn(() => ({ pending }));
    const moveIn = createMoveIn({
      ...setup().deps,
      stableView,
    });
    expect(moveIn.pendingMoveIns()).toEqual([2, 5]);
    pending = [5];
    expect(moveIn.pendingMoveIns()).toEqual([5]);
    pending = [];
    expect(moveIn.pendingMoveIns()).toEqual([]);
    expect(stableView).toHaveBeenCalledTimes(3);
    moveIn.dispose();
  });
});

describe('move-in: the sequence (release 3)', () => {
  it('shows the welcome text, plays the move-in with the look of the box and does not reconcile before', () => {
    const s = setup();
    const moveIn = createMoveIn(s.deps);
    moveIn.run(4, { textSlot: s.textSlot, done: s.done });
    const text = s.slotEl.querySelector('p.stable-move-in-text');
    expect(text.getAttribute('role')).toBe('status');
    expect(text.textContent).toBe('Willkommen, dein neues Pferd zieht ein.');
    expect(s.deps.scene.play).toHaveBeenCalledWith('moveIn', 4, { appearance: APPEARANCE });
    expect(s.calls).toEqual(['play']);
    expect(s.done).not.toHaveBeenCalled();
    moveIn.dispose();
  });

  it('passes only size, coat and marking as the look', () => {
    const s = setup({ horse: { ...APPEARANCE, name: 'Secret', needs: {} } });
    const moveIn = createMoveIn(s.deps);
    moveIn.run(4, { textSlot: s.textSlot, done: s.done });
    expect(s.deps.scene.opts.opts.appearance).toEqual(APPEARANCE);
    moveIn.dispose();
  });

  it('after the walk: reconcile, then the satisfied reaction; done only after its end, once', async () => {
    const s = setup();
    const moveIn = createMoveIn(s.deps);
    moveIn.run(4, { textSlot: s.textSlot, done: s.done });
    s.handle.finish();
    await flush();
    expect(s.calls).toEqual(['play', 'reconcile', 'content']);
    expect(s.care.content).toHaveBeenCalledWith(4, { done: expect.any(Function) });
    expect(s.done).not.toHaveBeenCalled();
    s.care.finishContent();
    s.care.finishContent();
    expect(s.done).toHaveBeenCalledTimes(1);
    expect(s.slotEl.querySelector('.stable-move-in-text')).toBeNull();
    moveIn.dispose();
  });

  it('the welcome text goes only after `done` ran: no frame of the view without it', () => {
    const s = setup();
    const textAtDone = [];
    s.done.mockImplementation(() => {
      textAtDone.push(s.slotEl.querySelector('.stable-move-in-text') !== null);
    });
    const moveIn = createMoveIn(s.deps);
    moveIn.run(4, { textSlot: s.textSlot, done: s.done });
    s.handle.finish();
    return flush().then(() => {
      s.care.finishContent();
      expect(textAtDone).toEqual([true]);
      expect(s.slotEl.querySelector('.stable-move-in-text')).toBeNull();
      moveIn.dispose();
    });
  });

  it('never calls done inside run', () => {
    const s = setup();
    const moveIn = createMoveIn(s.deps);
    moveIn.run(4, { textSlot: s.textSlot, done: s.done });
    expect(s.done).not.toHaveBeenCalled();
    moveIn.dispose();
  });

  it('the text follows a language change', async () => {
    const s = setup();
    const moveIn = createMoveIn(s.deps);
    moveIn.run(4, { textSlot: s.textSlot, done: s.done });
    setLang('en');
    expect(s.slotEl.querySelector('.stable-move-in-text').textContent).toBe(
      'Welcome, your new horse is moving in.',
    );
    moveIn.dispose();
  });

  it('a box without a horse in the view: console.error, no play, the step ends', () => {
    const s = setup({ horse: null });
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    const moveIn = createMoveIn(s.deps);
    moveIn.run(4, { textSlot: s.textSlot, done: s.done });
    expect(error).toHaveBeenCalled();
    expect(s.deps.scene.play).not.toHaveBeenCalled();
    expect(s.done).toHaveBeenCalledTimes(1);
    expect(s.slotEl.querySelector('.stable-move-in-text')).toBeNull();
    moveIn.dispose();
  });

  it('play throws: console.error, reconcile, the step ends without a reaction', () => {
    const s = setup({ playThrows: true });
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    const moveIn = createMoveIn(s.deps);
    moveIn.run(4, { textSlot: s.textSlot, done: s.done });
    expect(error).toHaveBeenCalled();
    expect(s.care.content).not.toHaveBeenCalled();
    expect(s.calls).toEqual(['play', 'reconcile', 'done']);
    moveIn.dispose();
  });

  it('cancelled without a loss: reconcile and the end, no reaction', async () => {
    const s = setup();
    const moveIn = createMoveIn(s.deps);
    moveIn.run(4, { textSlot: s.textSlot, done: s.done });
    s.handle.cancel();
    await flush();
    expect(s.care.content).not.toHaveBeenCalled();
    expect(s.calls).toEqual(['play', 'reconcile', 'done']);
    moveIn.dispose();
  });

  it('a new run drops the running one without its done', async () => {
    const s = setup();
    const moveIn = createMoveIn(s.deps);
    moveIn.run(4, { textSlot: s.textSlot, done: s.done });
    const second = setup();
    const done2 = vi.fn();
    s.deps.scene.play.mockImplementation(() => second.handle);
    moveIn.run(4, { textSlot: s.textSlot, done: done2 });
    await flush();
    expect(s.handle.cancel).toHaveBeenCalled();
    expect(s.done).not.toHaveBeenCalled();
    expect(s.slotEl.querySelectorAll('.stable-move-in-text')).toHaveLength(1);
    second.handle.finish();
    await flush();
    s.care.finishContent();
    expect(done2).toHaveBeenCalledTimes(1);
    moveIn.dispose();
  });
});

describe('move-in: loss of the 3D picture (rule 10)', () => {
  it('in the walk: cancel, reconcile, the end at once', async () => {
    const s = setup();
    const moveIn = createMoveIn(s.deps);
    moveIn.run(4, { textSlot: s.textSlot, done: s.done });
    moveIn.notify({ type: 'lost' });
    expect(s.handle.cancel).toHaveBeenCalled();
    expect(s.calls).toEqual(['play', 'reconcile', 'done']);
    await flush();
    expect(s.done).toHaveBeenCalledTimes(1);
    expect(s.care.content).not.toHaveBeenCalled();
    moveIn.dispose();
  });

  it('in the reaction: the end at once, later calls of the reaction do nothing', async () => {
    const s = setup();
    const moveIn = createMoveIn(s.deps);
    moveIn.run(4, { textSlot: s.textSlot, done: s.done });
    s.handle.finish();
    await flush();
    moveIn.notify({ type: 'lost' });
    expect(s.done).toHaveBeenCalledTimes(1);
    s.care.finishContent();
    expect(s.done).toHaveBeenCalledTimes(1);
    moveIn.dispose();
  });

  it('a run while the picture is lost: no play, reconcile, the end', () => {
    const s = setup();
    const moveIn = createMoveIn(s.deps);
    moveIn.notify({ type: 'lost' });
    moveIn.run(4, { textSlot: s.textSlot, done: s.done });
    expect(s.deps.scene.play).not.toHaveBeenCalled();
    expect(s.calls).toEqual(['reconcile', 'done']);
    moveIn.dispose();
  });

  it('after "restored" a run plays again', () => {
    const s = setup();
    const moveIn = createMoveIn(s.deps);
    moveIn.notify({ type: 'lost' });
    moveIn.notify({ type: 'restored' });
    moveIn.run(4, { textSlot: s.textSlot, done: s.done });
    expect(s.deps.scene.play).toHaveBeenCalledTimes(1);
    moveIn.dispose();
  });

  it('the other messages change nothing', () => {
    const s = setup();
    const moveIn = createMoveIn(s.deps);
    moveIn.run(4, { textSlot: s.textSlot, done: s.done });
    for (const type of ['reconciled', 'cancelRun']) moveIn.notify({ type });
    expect(s.done).not.toHaveBeenCalled();
    moveIn.dispose();
  });
});

describe('move-in: dispose', () => {
  it('cancels the walk without done, removes the text and unregisters everything', async () => {
    const s = setup();
    const moveIn = createMoveIn(s.deps);
    moveIn.run(4, { textSlot: s.textSlot, done: s.done });
    moveIn.dispose();
    await flush();
    expect(s.handle.cancel).toHaveBeenCalled();
    expect(s.done).not.toHaveBeenCalled();
    expect(s.slotEl.querySelector('.stable-move-in-text')).toBeNull();
    expect(s.care.fire).toBeNull();
  });

  it('is safe without a run and twice', () => {
    const moveIn = createMoveIn(setup().deps);
    expect(() => {
      moveIn.dispose();
      moveIn.dispose();
    }).not.toThrow();
  });
});

describe('move-in: announcement in the stable (rule 24)', () => {
  it('shows one toast per new box from the care registry', () => {
    const s = setup({ view: 'close' });
    const moveIn = createMoveIn(s.deps);
    s.care.fire([2]);
    const toasts = s.overlay.querySelectorAll('.badge-toast[data-toast="newHorse"]');
    expect(toasts).toHaveLength(1);
    expect(toasts[0].textContent).toContain('Ein neues Pferd zieht in deinen Stall ein!');
    s.care.fire([3, 6]);
    expect(s.overlay.querySelectorAll('[data-toast="newHorse"]')).toHaveLength(3);
    moveIn.dispose();
  });

  it('places the toast in the free area of the current view', () => {
    const s = setup({ view: 'close' });
    Object.defineProperty(window, 'innerWidth', { value: 640, configurable: true });
    Object.defineProperty(window, 'innerHeight', { value: 400, configurable: true });
    const moveIn = createMoveIn(s.deps);
    s.care.fire([2]);
    const el = s.overlay.querySelector('[data-toast="newHorse"]');
    const area = toastArea(stableLayout({ width: 640, height: 400, view: 'close' }));
    expect(el.style.getPropertyValue('--toast-x')).toBe(`${area.x}px`);
    expect(el.style.getPropertyValue('--toast-bottom')).toBe(`${area.bottom}px`);
    moveIn.dispose();
  });

  it('places a toast that is still shown again when the move-in starts', () => {
    const s = setup({ view: 'close' });
    let view = 'close';
    s.deps.flow.state = () => ({ view, box: 4, selection: null });
    Object.defineProperty(window, 'innerWidth', { value: 640, configurable: true });
    Object.defineProperty(window, 'innerHeight', { value: 400, configurable: true });
    const moveIn = createMoveIn(s.deps);
    s.care.fire([2]);
    const el = s.overlay.querySelector('[data-toast="newHorse"]');
    view = 'moveIn';
    moveIn.run(4, { textSlot: s.textSlot, done: s.done });
    const area = toastArea(stableLayout({ width: 640, height: 400, view: 'moveIn' }));
    expect(el.style.getPropertyValue('--toast-x')).toBe(`${area.x}px`);
    expect(el.style.getPropertyValue('--toast-bottom')).toBe(`${area.bottom}px`);
    moveIn.dispose();
  });

  it('dispose unregisters the care listener: no toast afterwards', () => {
    const s = setup({ view: 'close' });
    const moveIn = createMoveIn(s.deps);
    moveIn.dispose();
    s.care.fire?.([2]);
    expect(s.overlay.querySelector('[data-toast="newHorse"]')).toBeNull();
  });
});

describe('toastArea', () => {
  it('lies in the middle of the free area above the strip at the bottom', () => {
    const layout = stableLayout({ width: 400, height: 700, view: 'close' });
    expect(layout.orientation).toBe('rows');
    const area = toastArea(layout);
    expect(area.x).toBe(layout.free.x + layout.free.width / 2);
    expect(area.maxWidth).toBe(layout.free.width - 16);
    expect(area.bottom).toBe(layout.height - (layout.free.y + layout.free.height));
    expect(area.bottom).toBeGreaterThan(0);
  });

  it('lies left of the strip at the right', () => {
    const layout = stableLayout({ width: 640, height: 400, view: 'close' });
    expect(layout.orientation).toBe('columns');
    const area = toastArea(layout);
    expect(area.x).toBeLessThan(layout.strip.x);
    expect(area.x + area.maxWidth / 2).toBeLessThanOrEqual(layout.free.x + layout.free.width);
    expect(area.bottom).toBe(0);
  });

  it('lies right of the panel in the editor', () => {
    const layout = stableLayout({ width: 640, height: 400, view: 'editor' });
    const area = toastArea(layout);
    expect(area.x - area.maxWidth / 2).toBeGreaterThanOrEqual(layout.slot.x + layout.slot.width);
  });

  it('stays above the text slot of the move-in', () => {
    for (const [width, height] of [
      [1024, 768],
      [568, 320],
    ]) {
      const layout = stableLayout({ width, height, view: 'moveIn' });
      const area = toastArea(layout);
      const toastBottomY = layout.height - area.bottom;
      expect(toastBottomY).toBeLessThanOrEqual(layout.slot.y);
    }
  });

  it('never has a negative width', () => {
    const area = toastArea({ height: 100, free: { x: 0, y: 0, width: 10, height: 100 } });
    expect(area.maxWidth).toBeGreaterThanOrEqual(0);
  });
});
