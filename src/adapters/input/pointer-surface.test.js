// @vitest-environment jsdom
// The pointer surface (STA-014a): tap, drag messages, cancel, second pointer, release outside, mouse
// = finger = pen, no scrolling, zooming or selecting. Event sequences on a jsdom element; the
// layout (getBoundingClientRect), elementFromPoint and pointer capture are stubbed.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { TUNING } from '../../domain/sim/tuning.js';
import { createPointerSurface } from './pointer-surface.js';

const MIN_TRAVEL = 0.08;
const SIZE = { width: 568, height: 320 };
const ORIGIN = { left: 100, top: 50 };

let element;
let surface;
let log;
let captured;
let released;
let underPoint;

function rectOf() {
  return {
    left: ORIGIN.left,
    top: ORIGIN.top,
    width: SIZE.width,
    height: SIZE.height,
    right: ORIGIN.left + SIZE.width,
    bottom: ORIGIN.top + SIZE.height,
    x: ORIGIN.left,
    y: ORIGIN.top,
  };
}

beforeEach(() => {
  document.body.innerHTML =
    '<div id="hud"><button id="btn">B</button></div><div id="stage"><canvas id="c"></canvas></div>';
  element = document.getElementById('stage');
  element.getBoundingClientRect = () => rectOf();
  captured = [];
  released = [];
  element.setPointerCapture = (id) => captured.push(id);
  element.releasePointerCapture = (id) => released.push(id);
  underPoint = () => element;
  document.elementFromPoint = (x, y) => underPoint(x, y);
  log = [];
  surface = createPointerSurface(element, { minTravel: MIN_TRAVEL });
  for (const type of ['down', 'move', 'up', 'tap', 'cancel']) {
    surface.on(type, (m) => log.push({ type, ...m }));
  }
});

afterEach(() => {
  surface.dispose();
  vi.useRealTimers();
  document.body.innerHTML = '';
});

/** A pointer event at local coordinates (x, y) of the element. */
const ev = (type, local, extra = {}) =>
  new PointerEvent(type, {
    bubbles: true,
    cancelable: true,
    pointerId: 1,
    pointerType: 'touch',
    isPrimary: true,
    button: 0,
    clientX: ORIGIN.left + local[0],
    clientY: ORIGIN.top + local[1],
    ...extra,
  });
const fire = (type, local, extra, target = element) => {
  const event = ev(type, local, extra);
  target.dispatchEvent(event);
  return event;
};
const types = () => log.map((m) => m.type);

describe('createPointerSurface', () => {
  it('uses the stroke minimum of the tuning by default', () => {
    surface.dispose();
    surface = createPointerSurface(element);
    surface.on('down', (m) => log.push(m));
    fire('pointerdown', [10, 10]);
    expect(log[0].threshold).toBeCloseTo(TUNING.stable.strokeMinTravel * 320, 9);
  });

  it('reports the press with the point in element pixels, the threshold and the pointer type', () => {
    fire('pointerdown', [30, 40], { pointerType: 'pen' });
    expect(log).toEqual([
      { type: 'down', x: 30, y: 40, travel: 0, threshold: MIN_TRAVEL * 320, pointerType: 'pen' },
    ]);
  });

  it('captures the pointer on a press', () => {
    fire('pointerdown', [30, 40], { pointerId: 7 });
    expect(captured).toEqual([7]);
  });

  it('works without pointer capture and when capture throws', () => {
    element.setPointerCapture = () => {
      throw new Error('InvalidStateError');
    };
    expect(() => fire('pointerdown', [1, 1])).not.toThrow();
    expect(types()).toEqual(['down']);
    delete element.setPointerCapture;
    fire('pointerup', [1, 1]);
    fire('pointerdown', [1, 1]);
    expect(types()).toEqual(['down', 'up', 'tap', 'down']);
  });

  it('takes the shorter side of the window when the element has no size', () => {
    element.getBoundingClientRect = () => ({ left: 0, top: 0, width: 0, height: 0 });
    fire('pointerdown', [5, 5]);
    expect(log[0].threshold).toBeCloseTo(
      MIN_TRAVEL * Math.min(window.innerWidth, window.innerHeight),
      9,
    );
  });

  it('measures the threshold at the press (the element may change size later)', () => {
    fire('pointerdown', [10, 10]);
    SIZE.height = 1000;
    try {
      fire('pointerup', [10, 10 + 25]);
    } finally {
      SIZE.height = 320;
    }
    expect(types()).toEqual(['down', 'up', 'tap']);
  });
});

describe('V7: tap against the minimum travel', () => {
  it('is a tap at the point of release when the travel is 25 px (below 0.08 x 320 = 25.6)', () => {
    fire('pointerdown', [100, 100]);
    fire('pointerup', [100, 125]);
    expect(types()).toEqual(['down', 'up', 'tap']);
    expect(log[1]).toMatchObject({ x: 100, y: 125, travel: 25, inside: true });
    expect(log[2]).toEqual({ type: 'tap', x: 100, y: 125, pointerType: 'touch' });
  });

  it('is no tap at 26 px, the up is still reported', () => {
    fire('pointerdown', [100, 100]);
    fire('pointerup', [100, 126]);
    expect(types()).toEqual(['down', 'up']);
    expect(log[1].travel).toBe(26);
  });

  it('adds up the way, so to and fro of 15 + 15 px is no tap', () => {
    fire('pointerdown', [100, 100]);
    fire('pointermove', [115, 100]);
    fire('pointerup', [100, 100]);
    expect(types()).toEqual(['down', 'move', 'up']);
    expect(log[1]).toMatchObject({ x: 115, y: 100, travel: 15 });
    expect(log[2]).toMatchObject({ travel: 30 });
  });

  it('reports every move with the way so far, from the press', () => {
    fire('pointerdown', [0, 0]);
    fire('pointermove', [3, 4]);
    fire('pointermove', [3, 14]);
    expect(log.slice(1).map((m) => [m.type, m.x, m.y, m.travel])).toEqual([
      ['move', 3, 4, 5],
      ['move', 3, 14, 15],
    ]);
  });

  it('is a tap without any move', () => {
    fire('pointerdown', [10, 10]);
    fire('pointerup', [10, 10]);
    expect(types()).toEqual(['down', 'up', 'tap']);
  });
});

describe('V8: at once, nothing held back', () => {
  it('has reported the tap when dispatchEvent returns, and two taps in a row give two taps', () => {
    vi.useFakeTimers();
    fire('pointerdown', [10, 10]);
    fire('pointerup', [10, 10]);
    expect(types().filter((t) => t === 'tap')).toHaveLength(1);
    fire('pointerdown', [50, 50]);
    fire('pointerup', [50, 50]);
    expect(log.filter((m) => m.type === 'tap').map((m) => [m.x, m.y])).toEqual([
      [10, 10],
      [50, 50],
    ]);
    expect(vi.getTimerCount()).toBe(0);
  });

  it('lets a new press start while a handler of the tap still runs', () => {
    const seen = [];
    surface.on('tap', () => {
      fire('pointerdown', [5, 5], { pointerId: 2 });
      seen.push(types().length);
    });
    fire('pointerdown', [10, 10]);
    fire('pointerup', [10, 10]);
    expect(seen).toHaveLength(1);
    expect(types().at(-1)).toBe('down');
  });
});

describe('V9: cancel', () => {
  it('reports a cancel for pointercancel, no up and no tap, and ignores the later release', () => {
    fire('pointerdown', [10, 10]);
    fire('pointercancel', [12, 10]);
    fire('pointerup', [12, 10]);
    expect(types()).toEqual(['down', 'cancel']);
    expect(log[1]).toMatchObject({ x: 12, y: 10, travel: 2, pointerType: 'touch' });
  });

  it('reports a cancel when the capture is lost without a release', () => {
    fire('pointerdown', [10, 10]);
    fire('lostpointercapture', [10, 10]);
    fire('pointerup', [10, 10]);
    expect(types()).toEqual(['down', 'cancel']);
  });

  it('does not cancel after a normal release (the capture is lost after pointerup)', () => {
    fire('pointerdown', [10, 10]);
    fire('pointerup', [10, 10]);
    fire('lostpointercapture', [10, 10]);
    expect(types()).toEqual(['down', 'up', 'tap']);
  });

  it('ignores the cancel of another pointer', () => {
    fire('pointerdown', [10, 10]);
    fire('pointercancel', [10, 10], { pointerId: 2 });
    expect(types()).toEqual(['down']);
    fire('pointerup', [10, 10]);
    expect(types()).toEqual(['down', 'up', 'tap']);
  });

  it('is free for a new press after a cancel', () => {
    fire('pointerdown', [10, 10]);
    fire('pointercancel', [10, 10]);
    fire('pointerdown', [20, 20]);
    fire('pointerup', [20, 20]);
    expect(types()).toEqual(['down', 'cancel', 'down', 'up', 'tap']);
  });
});

describe('V10: second pointer', () => {
  it('gives no message and no travel for a second pointer while the first is down', () => {
    fire('pointerdown', [100, 100]);
    fire('pointerdown', [200, 200], { pointerId: 2, isPrimary: false });
    fire('pointermove', [300, 300], { pointerId: 2, isPrimary: false });
    fire('pointerup', [300, 300], { pointerId: 2, isPrimary: false });
    expect(types()).toEqual(['down']);
    fire('pointermove', [100, 110]);
    fire('pointerup', [100, 110]);
    expect(log.at(-2)).toMatchObject({ type: 'up', travel: 10 });
    expect(types()).toEqual(['down', 'move', 'up', 'tap']);
  });

  it('keeps the second pointer silent after the first one has ended, until a new press', () => {
    fire('pointerdown', [100, 100]);
    fire('pointerdown', [200, 200], { pointerId: 2, isPrimary: false });
    fire('pointerup', [100, 100]);
    fire('pointermove', [210, 200], { pointerId: 2, isPrimary: false });
    fire('pointerup', [210, 200], { pointerId: 2, isPrimary: false });
    expect(types()).toEqual(['down', 'up', 'tap']);
    fire('pointerdown', [210, 200], { pointerId: 2, isPrimary: false });
    fire('pointerup', [210, 200], { pointerId: 2, isPrimary: false });
    expect(types()).toEqual(['down', 'up', 'tap', 'down', 'up', 'tap']);
  });
});

describe('V11: release outside', () => {
  it('is an up outside and no tap when released beyond the rectangle (with capture)', () => {
    fire('pointerdown', [500, 300]);
    fire('pointerup', [SIZE.width + 20, 300]);
    expect(types()).toEqual(['down', 'up']);
    expect(log[1].inside).toBe(false);
    fire('pointerdown', [5, 5]);
    fire('pointerup', [-3, 5]);
    expect(log.at(-1)).toMatchObject({ type: 'up', inside: false });
    fire('pointerdown', [5, 5]);
    fire('pointerup', [5, SIZE.height + 1]);
    expect(log.at(-1)).toMatchObject({ type: 'up', inside: false });
    expect(types().filter((t) => t === 'tap')).toHaveLength(0);
  });

  it('is outside over a foreign element such as a button, although inside the rectangle', () => {
    const button = document.getElementById('btn');
    underPoint = () => button;
    fire('pointerdown', [100, 100]);
    fire('pointerup', [100, 100]);
    expect(types()).toEqual(['down', 'up']);
    expect(log[1].inside).toBe(false);
  });

  it('is inside over the element itself and over a child', () => {
    const canvas = document.getElementById('c');
    underPoint = () => canvas;
    fire('pointerdown', [100, 100]);
    fire('pointerup', [100, 100]);
    expect(types()).toEqual(['down', 'up', 'tap']);
  });

  it('is outside when there is no element at the point', () => {
    underPoint = () => null;
    fire('pointerdown', [100, 100]);
    fire('pointerup', [100, 100]);
    expect(log.at(-1)).toMatchObject({ type: 'up', inside: false });
  });

  it('counts only the rectangle when the document cannot say what lies at a point', () => {
    delete document.elementFromPoint;
    fire('pointerdown', [100, 100]);
    fire('pointerup', [100, 100]);
    expect(types()).toEqual(['down', 'up', 'tap']);
  });

  it('gets the release at the window without capture (released over the page)', () => {
    fire('pointerdown', [100, 100]);
    fire('pointerup', [SIZE.width + 80, 100], {}, document.body);
    expect(types()).toEqual(['down', 'up']);
    expect(log[1].inside).toBe(false);
  });

  it('counts a release only once when the event reaches both the element and the window', () => {
    fire('pointerdown', [100, 100]);
    fire('pointerup', [100, 100]);
    expect(types().filter((t) => t === 'up')).toHaveLength(1);
  });

  it('follows a drag that leaves the element', () => {
    fire('pointerdown', [500, 100]);
    fire('pointermove', [SIZE.width + 40, 100], {}, document.body);
    expect(log.at(-1)).toMatchObject({ type: 'move', x: SIZE.width + 40, travel: 40 + 68 });
  });
});

describe('V12: mouse, finger and pen alike', () => {
  const run = (pointerType) => {
    log.length = 0;
    const extra = { pointerType };
    fire('pointerdown', [100, 100], extra);
    fire('pointermove', [110, 100], extra);
    fire('pointerup', [110, 100], extra);
    fire('pointerdown', [100, 100], extra);
    fire('pointerup', [100, 100], extra);
    return log.map(({ pointerType: _drop, ...rest }) => rest);
  };

  it('gives the same messages for mouse, touch and pen', () => {
    const touch = run('touch');
    expect(touch.map((m) => m.type)).toEqual(['down', 'move', 'up', 'tap', 'down', 'up', 'tap']);
    expect(run('mouse')).toEqual(touch);
    expect(run('pen')).toEqual(touch);
    for (const type of ['mouse', 'touch', 'pen']) {
      run(type);
      expect(log.every((m) => m.pointerType === type)).toBe(true);
    }
  });

  it('ignores moving the mouse without a button', () => {
    fire('pointermove', [100, 100], { pointerType: 'mouse', buttons: 0 });
    expect(log).toEqual([]);
  });

  it('ignores the right and the middle button', () => {
    fire('pointerdown', [100, 100], { pointerType: 'mouse', button: 2, buttons: 2 });
    fire('pointerup', [100, 100], { pointerType: 'mouse', button: 2 });
    fire('pointerdown', [100, 100], { pointerType: 'mouse', button: 1, buttons: 4 });
    fire('pointerup', [100, 100], { pointerType: 'mouse', button: 1 });
    expect(log).toEqual([]);
  });
});

describe('V13: no scrolling, zooming or selecting', () => {
  // (-webkit-touch-callout is set the same way, jsdom does not know that property)
  it('sets the inline styles and gives the old values back on dispose', () => {
    surface.dispose();
    element.style.touchAction = 'pan-x';
    element.style.userSelect = 'text';
    element.style.setProperty('-webkit-user-select', 'text');
    surface = createPointerSurface(element, { minTravel: MIN_TRAVEL });
    expect(element.style.touchAction).toBe('none');
    expect(element.style.userSelect).toBe('none');
    expect(element.style.getPropertyValue('-webkit-user-select')).toBe('none');
    surface.dispose();
    expect(element.style.touchAction).toBe('pan-x');
    expect(element.style.userSelect).toBe('text');
    expect(element.style.getPropertyValue('-webkit-user-select')).toBe('text');
  });

  it('removes the styles on dispose when there were none', () => {
    surface.dispose();
    expect(element.style.touchAction).toBe('');
    expect(element.style.userSelect).toBe('');
  });

  it('prevents the default of a press, a drag move, a selection start, a drag start, the menu, a gesture and a pinch', () => {
    expect(fire('pointerdown', [10, 10]).defaultPrevented).toBe(true);
    expect(fire('pointermove', [60, 10]).defaultPrevented).toBe(true);
    for (const type of [
      'selectstart',
      'dragstart',
      'contextmenu',
      'gesturestart',
      'gesturechange',
    ]) {
      const event = new Event(type, { bubbles: true, cancelable: true });
      element.dispatchEvent(event);
      expect(event.defaultPrevented, type).toBe(true);
    }
    const pinch = new WheelEvent('wheel', { bubbles: true, cancelable: true, ctrlKey: true });
    element.dispatchEvent(pinch);
    expect(pinch.defaultPrevented).toBe(true);
    const scroll = new WheelEvent('wheel', { bubbles: true, cancelable: true });
    element.dispatchEvent(scroll);
    expect(scroll.defaultPrevented).toBe(false);
  });

  it('prevents the default of the press of a second pointer too', () => {
    fire('pointerdown', [10, 10]);
    expect(fire('pointerdown', [90, 10], { pointerId: 2 }).defaultPrevented).toBe(true);
  });

  it('leaves the moves of other pointers and of a hovering mouse alone', () => {
    expect(fire('pointermove', [10, 10], { pointerType: 'mouse' }).defaultPrevented).toBe(false);
    fire('pointerdown', [10, 10]);
    expect(fire('pointermove', [20, 10], { pointerId: 2 }).defaultPrevented).toBe(false);
  });

  it('does not stop the propagation (the audio unlock and the input mode listen at the window)', () => {
    const atWindow = [];
    const listen = (type) => window.addEventListener(type, () => atWindow.push(type));
    listen('pointerdown');
    listen('pointerup');
    fire('pointerdown', [10, 10]);
    fire('pointerup', [10, 10]);
    expect(atWindow).toEqual(['pointerdown', 'pointerup']);
  });

  it('registers its listeners as not passive, so that preventDefault works', () => {
    surface.dispose();
    const spy = vi.spyOn(element, 'addEventListener');
    const win = vi.spyOn(window, 'addEventListener');
    surface = createPointerSurface(element, { minTravel: MIN_TRAVEL });
    const calls = [...spy.mock.calls, ...win.mock.calls];
    for (const type of ['pointerdown', 'pointermove', 'selectstart', 'wheel']) {
      const call = calls.find(([name]) => name === type);
      expect(call, type).toBeDefined();
      expect(call[2]).toMatchObject({ passive: false });
    }
  });

  it('reports nothing after dispose and has no listener left', () => {
    surface.dispose();
    fire('pointerdown', [10, 10]);
    fire('pointermove', [20, 10]);
    fire('pointerup', [20, 10]);
    expect(log).toEqual([]);
    const event = new Event('selectstart', { bubbles: true, cancelable: true });
    element.dispatchEvent(event);
    expect(event.defaultPrevented).toBe(false);
    expect(() => surface.dispose()).not.toThrow();
  });

  it('forgets a press that is running at dispose', () => {
    fire('pointerdown', [10, 10]);
    surface.dispose();
    surface = createPointerSurface(element, { minTravel: MIN_TRAVEL });
    surface.on('up', (m) => log.push(m));
    fire('pointerup', [10, 10]);
    expect(log.map((m) => m.type)).toEqual(['down']);
  });

  it('lets a handler be removed with the function that on() returns', () => {
    const seen = [];
    const off = surface.on('down', () => seen.push(1));
    off();
    fire('pointerdown', [10, 10]);
    expect(seen).toEqual([]);
  });
});

describe('registerDragStart (STA-014b)', () => {
  let button;
  let off;
  let buttonCaptured;

  beforeEach(() => {
    button = document.getElementById('btn');
    buttonCaptured = [];
    button.setPointerCapture = (id) => buttonCaptured.push(id);
    off = surface.registerDragStart(button, 'tool');
  });

  /** A press or move on the button; the point is in the coordinates of the stage. */
  const onButton = (type, local, extra) => fire(type, local, extra, button);

  it('sets the inline styles at the button and gives the old values back on off', () => {
    off();
    button.style.touchAction = 'pan-x';
    button.style.setProperty('-webkit-user-select', 'text');
    const again = surface.registerDragStart(button, 'tool');
    expect(button.style.touchAction).toBe('none');
    expect(button.style.userSelect).toBe('none');
    expect(button.style.getPropertyValue('-webkit-user-select')).toBe('none');
    again();
    expect(button.style.touchAction).toBe('pan-x');
    expect(button.style.getPropertyValue('-webkit-user-select')).toBe('text');
    expect(button.style.userSelect).toBe('');
  });

  it('gives the old values back on dispose, too, and works only once', () => {
    expect(button.style.touchAction).toBe('none');
    surface.dispose();
    expect(button.style.touchAction).toBe('');
    expect(() => off()).not.toThrow();
  });

  it('starts a drag at the button: down with the id of the button, the threshold of the stage', () => {
    onButton('pointerdown', [-60, 20], { pointerType: 'pen' });
    expect(log).toEqual([
      {
        type: 'down',
        x: -60,
        y: 20,
        travel: 0,
        threshold: MIN_TRAVEL * 320,
        pointerType: 'pen',
        button: 'tool',
      },
    ]);
  });

  it('captures the pointer at the button and not at the stage', () => {
    onButton('pointerdown', [-60, 20], { pointerId: 4 });
    expect(buttonCaptured).toEqual([4]);
    expect(captured).toEqual([]);
  });

  it('leaves the down of the stage without a button field', () => {
    fire('pointerdown', [10, 10]);
    expect('button' in log[0]).toBe(false);
  });

  it('reports every move with `inside`, with the rule of the release', () => {
    underPoint = () => button;
    onButton('pointerdown', [-60, 20]);
    fire('pointermove', [-40, 20], {}, button);
    underPoint = () => element;
    fire('pointermove', [20, 20], {}, button);
    const moves = log.filter((m) => m.type === 'move');
    expect(moves.map((m) => m.inside)).toEqual([false, true]);
    expect(moves[1].travel).toBeCloseTo(80, 9);
  });

  it('reports `inside` for the moves of a press on the stage, too', () => {
    fire('pointerdown', [10, 10]);
    fire('pointermove', [20, 10]);
    fire('pointermove', [SIZE.width + 20, 10]);
    expect(log.filter((m) => m.type === 'move').map((m) => m.inside)).toEqual([true, false]);
  });

  it('ends a drag from the button inside the stage with up and no tap', () => {
    underPoint = () => button;
    onButton('pointerdown', [-60, 20]);
    underPoint = () => element;
    fire('pointerup', [200, 120], {}, button);
    expect(types()).toEqual(['down', 'up']);
    expect(log[1]).toMatchObject({ inside: true, travel: expect.any(Number) });
    expect(log[1].travel).toBeGreaterThan(200);
  });

  it('gives a tap on the button an up with `inside: false` and no tap of the surface', () => {
    underPoint = () => button;
    onButton('pointerdown', [-60, 20]);
    fire('pointerup', [-60, 20], {}, button);
    expect(types()).toEqual(['down', 'up']);
    expect(log[1].inside).toBe(false);
  });

  it('keeps the click of the button and does not stop any event', () => {
    const seen = [];
    window.addEventListener('pointerdown', () => seen.push('pointerdown'), { once: true });
    button.addEventListener('click', () => seen.push('click'));
    underPoint = () => button;
    onButton('pointerdown', [-60, 20]);
    fire('pointerup', [-60, 20], {}, button);
    button.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }));
    expect(seen).toEqual(['pointerdown', 'click']);
  });

  it('prevents the default of the press, of a move, of the selection, drag, menu, gesture and pinch', () => {
    expect(onButton('pointerdown', [-60, 20]).defaultPrevented).toBe(true);
    expect(fire('pointermove', [-20, 20], {}, button).defaultPrevented).toBe(true);
    for (const type of [
      'selectstart',
      'dragstart',
      'contextmenu',
      'gesturestart',
      'gesturechange',
    ]) {
      const event = new Event(type, { bubbles: true, cancelable: true });
      button.dispatchEvent(event);
      expect(event.defaultPrevented, type).toBe(true);
    }
    const pinch = new WheelEvent('wheel', { bubbles: true, cancelable: true, ctrlKey: true });
    button.dispatchEvent(pinch);
    expect(pinch.defaultPrevented).toBe(true);
    const scroll = new WheelEvent('wheel', { bubbles: true, cancelable: true });
    button.dispatchEvent(scroll);
    expect(scroll.defaultPrevented).toBe(false);
  });

  it('takes only the first pointer and the main button of the mouse', () => {
    onButton('pointerdown', [-60, 20], { pointerType: 'mouse', button: 2 });
    expect(log).toEqual([]);
    onButton('pointerdown', [-60, 20]);
    onButton('pointerdown', [-60, 20], { pointerId: 2 });
    expect(types()).toEqual(['down']);
  });

  it('reports a cancel of a drag from the button', () => {
    onButton('pointerdown', [-60, 20]);
    fire('pointercancel', [-50, 20]);
    expect(types()).toEqual(['down', 'cancel']);
  });

  it('reports nothing for a new press at the button after off, and lets a running drag end', () => {
    onButton('pointerdown', [-60, 20]);
    off();
    fire('pointermove', [-20, 20], {}, button);
    fire('pointerup', [-20, 20], {}, button);
    expect(types()).toEqual(['down', 'move', 'up']);
    log.length = 0;
    const event = onButton('pointerdown', [-60, 20]);
    expect(log).toEqual([]);
    expect(event.defaultPrevented).toBe(false);
  });

  it('registers the listeners of the button as not passive', () => {
    off();
    const spy = vi.spyOn(button, 'addEventListener');
    surface.registerDragStart(button, 'tool');
    for (const type of ['pointerdown', 'selectstart', 'wheel']) {
      const call = spy.mock.calls.find(([name]) => name === type);
      expect(call[2]).toMatchObject({ passive: false });
    }
  });
});
