// The stroke evaluation (STA-014b): strokes per target, tap, drop and cancel from the messages of
// the pointer surface. Event sequences with a fixed test assignment of rectangles to targets.
import { describe, expect, it, vi } from 'vitest';
import { SLOP_PX, createStrokeGesture } from './stroke-gesture.js';

const THRESHOLD = 25.6; // 0.08 x 320
const LEG_FL = { kind: 'spot', spot: 'legFL', box: 3 };
const LEG_HL = { kind: 'spot', spot: 'legHL', box: 3 };
const MOUTH = { kind: 'mouth', spot: null, box: 3 };
const TROUGH = { kind: 'trough', spot: null, box: 3 };

/** x in [0, 100) legFL, [100, 200) legHL, [200, 260) mouth, [260, 320) trough, else nothing. */
function targetAt(x, y) {
  if (y < 0 || y > 100) return null;
  if (x >= 0 && x < 100) return LEG_FL;
  if (x >= 100 && x < 200) return LEG_HL;
  if (x >= 200 && x < 260) return MOUTH;
  if (x >= 260 && x < 320) return TROUGH;
  return null;
}

function setup({ isFoodPress } = {}) {
  const calls = [];
  const gesture = createStrokeGesture({
    resolve: (x, y, options) => {
      calls.push({ x, y, ...options });
      return targetAt(x, y);
    },
    isFoodPress,
  });
  const log = [];
  for (const type of ['stroke', 'tap', 'drop', 'cancel']) {
    gesture.on(type, (m) => log.push({ type, ...m }));
  }
  const send = (type, x, y = 50, extra = {}) =>
    gesture.handle(type, {
      x,
      y,
      travel: 0,
      threshold: THRESHOLD,
      pointerType: 'touch',
      ...(type === 'down' ? {} : { inside: true }),
      ...extra,
    });
  return { gesture, log, calls, send };
}
const types = (log) => log.map((m) => m.type);

describe('createStrokeGesture: tap (S1)', () => {
  it('reports a tap at the point of release, resolved with dragged: false', () => {
    const { log, calls, send } = setup();
    send('down', 10);
    send('up', 10);
    expect(log).toEqual([
      { type: 'tap', target: LEG_FL, x: 10, y: 50, pointerType: 'touch', button: null },
    ]);
    expect(calls.at(-1)).toEqual({ x: 10, y: 50, dragged: false });
  });

  it('takes the target under the release point after 60 px over three targets, no stroke', () => {
    const { log, send } = setup();
    send('down', 195);
    send('move', 203);
    send('move', 262);
    send('up', 262);
    expect(types(log)).toEqual(['tap']);
    expect(log[0].target).toBe(TROUGH);
  });

  it('is a tap with the target null over nothing', () => {
    const { log, send } = setup();
    send('down', 400);
    send('up', 400);
    expect(log).toHaveLength(1);
    expect(log[0]).toMatchObject({ type: 'tap', target: null });
  });

  it('gives nothing for a release that is not inside', () => {
    const { log, send } = setup();
    send('down', 10);
    send('up', 10, 50, { inside: false });
    expect(log).toEqual([]);
  });
});

describe('createStrokeGesture: strokes (S2, S3, S4)', () => {
  it('counts no stroke below the threshold and one when it is passed, at that move', () => {
    const a = setup();
    a.send('down', 10);
    a.send('move', 35);
    a.send('up', 35);
    expect(types(a.log)).toEqual(['tap']);
    const b = setup();
    b.send('down', 10);
    b.send('move', 36);
    expect(b.log).toEqual([
      { type: 'stroke', target: LEG_FL, x: 36, y: 50, pointerType: 'touch', button: null },
    ]);
    b.send('up', 36);
    expect(types(b.log)).toEqual(['stroke', 'drop']);
    expect(b.log[1]).toMatchObject({ target: LEG_FL, strokes: 1 });
  });

  it('reports the stroke in the handle call that completes the way', () => {
    const { log, send } = setup();
    send('down', 0);
    send('move', 10);
    send('move', 20);
    expect(log).toEqual([]);
    send('move', 27);
    expect(types(log)).toEqual(['stroke']);
  });

  it('does not count a trembling of 2 px around a point', () => {
    const { log, send } = setup();
    send('down', 50);
    for (let i = 0; i < 200; i += 1) send('move', 50 + (i % 2 ? 2 : -2));
    send('up', 50);
    expect(types(log)).toEqual(['tap']);
  });

  it('adds up the way to and fro on the same spot: three strokes of 26 px', () => {
    const { log, send } = setup();
    send('down', 30);
    send('move', 56);
    send('move', 30);
    send('move', 56);
    expect(types(log)).toEqual(['stroke', 'stroke', 'stroke']);
  });

  it('keeps the rest: 13 + 13 + 26 px give two strokes', () => {
    const { log, send } = setup();
    send('down', 10);
    send('move', 23);
    send('move', 36);
    expect(types(log)).toEqual(['stroke']);
    send('move', 62);
    expect(types(log)).toEqual(['stroke', 'stroke']);
  });

  it('starts the way anew on another spot and names the spot of every stroke', () => {
    const { log, send } = setup();
    send('down', 40);
    send('move', 60); // 20 px on legFL
    send('move', 110); // into legHL: the border segment counts for none
    send('move', 130); // 20 px on legHL
    expect(log).toEqual([]);
    send('move', 136); // 26 px
    expect(types(log)).toEqual(['stroke']);
    expect(log[0].target).toBe(LEG_HL);
    send('move', 166);
    send('move', 190);
    send('move', 160);
    expect(log.map((m) => m.target.spot)).toEqual(['legHL', 'legHL', 'legHL', 'legHL']);
  });

  it('counts no stroke over nothing', () => {
    const { log, send } = setup();
    send('down', 400);
    send('move', 460);
    send('move', 520);
    expect(log).toEqual([]);
  });

  it('uses the threshold of the press', () => {
    const { log, gesture } = setup();
    gesture.handle('down', { x: 0, y: 50, travel: 0, threshold: 50, pointerType: 'touch' });
    gesture.handle('move', { x: 40, y: 50, travel: 40, inside: true, pointerType: 'touch' });
    gesture.handle('move', { x: 60, y: 50, travel: 60, inside: true, pointerType: 'touch' });
    expect(types(log)).toEqual(['stroke']);
  });

  it('knows the slop as an input constant', () => {
    expect(SLOP_PX).toBe(6);
  });
});

describe('createStrokeGesture: drop (S5)', () => {
  it('names the target of the release and the strokes, resolved with dragged: true', () => {
    const { log, calls, send } = setup();
    send('down', 10);
    send('move', 40);
    send('move', 270);
    send('up', 270);
    expect(types(log)).toEqual(['stroke', 'drop']);
    expect(log[1]).toEqual({
      type: 'drop',
      target: TROUGH,
      x: 270,
      y: 50,
      strokes: 1,
      pointerType: 'touch',
      button: null,
    });
    expect(calls.at(-1)).toEqual({ x: 270, y: 50, dragged: true });
  });

  it('gives the target null for a release over nothing or not inside', () => {
    const a = setup();
    a.send('down', 10);
    a.send('move', 40);
    a.send('up', 400);
    expect(a.log.at(-1)).toMatchObject({ type: 'drop', target: null, strokes: 1 });
    const b = setup();
    b.send('down', 10);
    b.send('move', 40);
    b.send('up', 270, 50, { inside: false });
    expect(b.log.at(-1)).toMatchObject({ type: 'drop', target: null });
  });
});

describe('createStrokeGesture: food (S6)', () => {
  const food = () => setup({ isFoodPress: () => true });

  it('is dragged from a food button, dropped on the mouth, with no stroke', () => {
    const { log, calls, send } = food();
    send('down', -50, 50, { button: 'hay' });
    send('move', -20, 50, { inside: false });
    send('move', 100);
    send('move', 230);
    send('up', 230);
    expect(types(log)).toEqual(['drop']);
    expect(log[0]).toMatchObject({ target: MOUTH, strokes: 0, button: 'hay' });
    expect(calls.at(-1).dragged).toBe(true);
  });

  it('is dragged after 26 px in the picture, and a tap after 25 px', () => {
    const a = food();
    a.send('down', 10);
    a.send('move', 36);
    a.send('up', 36);
    expect(types(a.log)).toEqual(['drop']);
    expect(a.calls.at(-1).dragged).toBe(true);
    const b = food();
    b.send('down', 10);
    b.send('move', 35);
    b.send('up', 35);
    expect(types(b.log)).toEqual(['tap']);
    expect(b.calls.at(-1).dragged).toBe(false);
  });

  it('counts only the way in the picture, not the way from the button', () => {
    const { log, send } = food();
    send('down', -300, 50, { button: 'hay' });
    send('move', -200, 50, { inside: false });
    send('up', 10);
    expect(types(log)).toEqual(['drop']);
    const tapOnButton = setup({ isFoodPress: () => true });
    tapOnButton.send('down', -300, 50, { button: 'hay' });
    tapOnButton.send('up', -300, 50, { inside: false });
    expect(tapOnButton.log).toEqual([]);
  });

  it('asks the caller once, with the press', () => {
    const isFoodPress = vi.fn(() => true);
    const { send } = setup({ isFoodPress });
    send('down', 10, 50, { button: 'hay' });
    send('move', 40);
    send('up', 40);
    expect(isFoodPress).toHaveBeenCalledTimes(1);
    expect(isFoodPress.mock.calls[0][0]).toMatchObject({ button: 'hay', x: 10 });
  });
});

describe('createStrokeGesture: drag from a button (S7, S8)', () => {
  const same = (button) => {
    const { log, send } = setup();
    if (button) send('down', -40, 50, { button: 'brush', inside: false });
    else send('down', 10);
    if (button) send('move', -10, 50, { inside: false });
    send('move', 30);
    send('move', 120);
    send('move', 160);
    send('move', 190);
    send('up', 190);
    return log;
  };

  it('counts strokes and drops like the same sequence in the picture, with the button', () => {
    const fromButton = same(true);
    expect(types(fromButton)).toEqual(['stroke', 'stroke', 'drop']);
    expect(fromButton[0]).toMatchObject({ target: LEG_HL, button: 'brush' });
    expect(fromButton[2]).toMatchObject({ target: LEG_HL, strokes: 2, button: 'brush' });
    const inPicture = same(false);
    expect(types(inPicture)).toEqual(['stroke', 'stroke', 'drop']);
    expect(inPicture[2]).toMatchObject({ target: LEG_HL, strokes: 2, button: null });
  });

  it('gives nothing for a tap on the button that never reaches the picture', () => {
    const { log, send } = setup();
    send('down', -40, 50, { button: 'brush', inside: false });
    send('move', -30, 50, { inside: false });
    send('up', -30, 50, { inside: false });
    expect(log).toEqual([]);
  });

  it('is a drop with the target null when released outside after the picture was reached', () => {
    const { log, send } = setup();
    send('down', -40, 50, { button: 'brush', inside: false });
    send('move', 30);
    send('move', 90);
    send('up', -40, 50, { inside: false });
    expect(log.at(-1)).toMatchObject({ type: 'drop', target: null, button: 'brush' });
  });

  it('is a tap at the release point when a drag from a button ends inside without strokes', () => {
    const { log, send } = setup();
    send('down', -40, 50, { button: 'brush', inside: false });
    send('move', 5);
    send('up', 5);
    expect(types(log)).toEqual(['tap']);
    expect(log[0]).toMatchObject({ target: LEG_FL, button: 'brush' });
  });
});

describe('createStrokeGesture: at once and cancel (S9, S10, S11)', () => {
  it('reports the stroke before handle returns, with no timer, in order', () => {
    vi.useFakeTimers();
    try {
      const { log, send } = setup();
      send('down', 0);
      for (let i = 1; i <= 10; i += 1) {
        send('move', (i % 2) * 26);
        expect(log).toHaveLength(i);
      }
      expect(log.map((m) => m.x)).toEqual([26, 0, 26, 0, 26, 0, 26, 0, 26, 0]);
      expect(vi.getTimerCount()).toBe(0);
    } finally {
      vi.useRealTimers();
    }
  });

  it('reports a cancel with the strokes and no tap and no drop, and ignores a later up', () => {
    const { log, send } = setup();
    send('down', 0);
    send('move', 30);
    send('move', 0);
    send('cancel', 0);
    expect(log.map((m) => m.type)).toEqual(['stroke', 'stroke', 'cancel']);
    expect(log[2]).toEqual({
      type: 'cancel',
      strokes: 2,
      pointerType: 'touch',
      button: null,
    });
    send('up', 0);
    send('move', 40);
    expect(log).toHaveLength(3);
  });

  it('gives the same messages for mouse, touch and pen, except the pointer type', () => {
    const run = (pointerType) => {
      const { log, send } = setup();
      send('down', 10, 50, { pointerType });
      send('move', 40, 50, { pointerType });
      send('move', 70, 50, { pointerType });
      send('up', 250, 50, { pointerType });
      return log;
    };
    const strip = (log) => log.map((m) => ({ ...m, pointerType: null }));
    const touch = run('touch');
    expect(touch.length).toBeGreaterThan(2);
    expect(strip(run('mouse'))).toEqual(strip(touch));
    expect(strip(run('pen'))).toEqual(strip(touch));
    expect(run('pen').every((m) => m.pointerType === 'pen')).toBe(true);
  });

  it('forgets a press on reset and lets a handler be removed', () => {
    const { gesture, log, send } = setup();
    const seen = [];
    const off = gesture.on('tap', () => seen.push(1));
    off();
    send('down', 10);
    gesture.reset();
    send('up', 10);
    expect(log).toEqual([]);
    send('down', 10);
    send('up', 10);
    expect(seen).toEqual([]);
    expect(types(log)).toEqual(['tap']);
  });

  it('gives nothing for a move or up without a press', () => {
    const { log, send } = setup();
    send('move', 10);
    send('up', 10);
    send('cancel', 10);
    expect(log).toEqual([]);
  });
});
