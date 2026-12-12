// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from 'vitest';
import { TUNING } from '../../../../domain/sim/tuning.js';
import { h } from '../../dom.js';
import { createDragGhost, strokeOffset, strokeTotalS } from './drag-ghost.js';

const LEG = TUNING.stable.autoStrokeS;
const SIZE = { width: 1000, height: 500 };
const AMP = 0.06 * 500;

describe('strokeOffset (pure)', () => {
  const o = (strokes) => (s) => strokeOffset(s, { legS: LEG, strokes, amplitude: AMP });

  it.each([1, 2, 3, 4])('%i strokes: starts and ends at the point (no jump)', (strokes) => {
    const offset = o(strokes);
    expect(offset(0)).toBeCloseTo(0, 6);
    expect(offset(strokes * LEG)).toBeCloseTo(0, 6);
  });

  it('goes out to one side, across to the other side and back: the stroke itself is a full leg', () => {
    const offset = o(2);
    expect(offset(LEG / 2)).toBeCloseTo(-AMP, 6);
    expect(offset(LEG)).toBeCloseTo(0, 6); // across, the middle of the leg
    expect(offset(1.5 * LEG)).toBeCloseTo(AMP, 6);
    expect(offset(2 * LEG)).toBeCloseTo(0, 6);
  });

  it('is continuous: no step between two frames, over the whole time', () => {
    for (const strokes of [1, 2, 3]) {
      const offset = o(strokes);
      const total = strokeTotalS({ legS: LEG, strokes });
      const steps = 400;
      // the largest slope of a smooth leg is 1.5 times its mean slope; a jump would be far above
      const limit = ((2 * AMP) / (LEG / 2)) * 1.5 * (total / steps) * 1.1;
      let last = offset(0);
      for (let i = 1; i <= steps; i++) {
        const now = offset((total * i) / steps);
        expect(Math.abs(now - last)).toBeLessThanOrEqual(limit);
        last = now;
      }
    }
  });

  it('stays inside the amplitude', () => {
    const offset = o(3);
    for (let i = 0; i <= 100; i++) {
      expect(Math.abs(offset((3 * LEG * i) / 100))).toBeLessThanOrEqual(AMP + 1e-9);
    }
  });

  it('the total time is one leg per stroke', () => {
    expect(strokeTotalS({ legS: LEG, strokes: 1 })).toBeCloseTo(LEG, 9);
    expect(strokeTotalS({ legS: LEG, strokes: 3 })).toBeCloseTo(3 * LEG, 9);
  });

  it('clamps outside the time range', () => {
    expect(o(1)(-1)).toBeCloseTo(0, 6);
    expect(o(1)(99)).toBeCloseTo(0, 6);
  });
});

describe('createDragGhost', () => {
  let root;
  beforeEach(() => {
    document.body.replaceChildren();
    root = h('div');
    document.body.append(root);
  });
  const point = { x: 300, y: 200, visible: true };
  const make = () => createDragGhost({ root, size: () => SIZE });
  const x = (ghost) => parseFloat(ghost.el.style.left);

  it('shows the hand over the point while a stroke runs and is busy until the end', () => {
    const ghost = make();
    expect(ghost.busy).toBe(false);
    ghost.stroke(() => point, { strokes: 1 });
    expect(ghost.busy).toBe(true);
    expect(ghost.el.hidden).toBe(false);
    expect(ghost.el.querySelector('svg')).not.toBeNull();
    ghost.update(0);
    expect(x(ghost)).toBeCloseTo(300, 0); // begins at the point
    ghost.update(LEG / 2);
    expect(x(ghost)).toBeCloseTo(300 - AMP, 0);
    ghost.update(LEG / 2 - 0.02);
    expect(Math.abs(x(ghost) - 300)).toBeLessThan(2); // ends at the point (0.02 s before the end)
    expect(ghost.busy).toBe(true);
    ghost.update(0.03);
    expect(ghost.busy).toBe(false);
    expect(ghost.el.hidden).toBe(true);
  });

  it('three strokes turn around three times (out, across, across, back) and last three legs', () => {
    const ghost = make();
    ghost.stroke(() => point, { strokes: 3 });
    const xs = [];
    for (let i = 0; i < 3 * Math.round(LEG * 60) - 2; i++) {
      ghost.update(1 / 60);
      xs.push(x(ghost));
    }
    let changes = 0;
    let last = 0;
    for (let i = 1; i < xs.length; i++) {
      const dir = Math.sign(xs[i] - xs[i - 1]);
      if (dir === 0) continue;
      if (last !== 0 && dir !== last) changes += 1;
      last = dir;
    }
    expect(changes).toBe(3);
    expect(ghost.busy).toBe(true);
    ghost.update(0.1);
    expect(ghost.busy).toBe(false);
  }, 10_000);

  it('follows a moving point (the camera may still glide)', () => {
    const ghost = make();
    let px = 300;
    ghost.stroke(() => ({ x: px, y: 200, visible: true }), { strokes: 1 });
    ghost.update(0);
    px = 400;
    ghost.update(0.01);
    expect(x(ghost)).toBeGreaterThan(300);
  });

  it('a new call starts over at once, nothing is queued', () => {
    const ghost = make();
    ghost.stroke(() => point, { strokes: 1 });
    ghost.update(LEG * 0.5);
    ghost.stroke(() => ({ ...point, x: 500 }), { strokes: 1 });
    ghost.update(0);
    expect(x(ghost)).toBeCloseTo(500, 0);
    // the whole new stroke has to run again, only once
    ghost.update(LEG - 0.01);
    expect(ghost.busy).toBe(true);
    ghost.update(0.02);
    expect(ghost.busy).toBe(false);
    ghost.update(5);
    expect(ghost.busy).toBe(false);
  });

  it('a second call 0.5 s into three strokes reaches the new point within 0.3 s and lasts three legs again (G3)', () => {
    const ghost = make();
    const second = { ...point, x: 600 };
    ghost.stroke(() => point, { strokes: 3 });
    // 0.5 s into the first stroke, on frames of 1/60 s
    for (let s = 0; s < 0.5 - 1e-9; s += 1 / 60) ghost.update(1 / 60);
    // more of the old stroke is left than the bound of the jump
    expect(3 * LEG - 0.5).toBeGreaterThan(0.3);
    expect(ghost.busy).toBe(true);
    ghost.stroke(() => second, { strokes: 3 });
    let arrivedAt = null;
    let elapsed = 0;
    while (elapsed < 3 * LEG - 0.03) {
      ghost.update(0.01);
      elapsed += 0.01;
      if (arrivedAt === null && Math.abs(x(ghost) - second.x) <= AMP + 1) arrivedAt = elapsed;
    }
    // the symbol strokes at the new place within a few frames: nothing is queued behind the old one
    expect(arrivedAt).not.toBeNull();
    expect(arrivedAt).toBeLessThanOrEqual(0.3);
    // and it lasts three legs again from the second call
    expect(ghost.busy).toBe(true);
    ghost.update(0.06);
    expect(ghost.busy).toBe(false);
  });

  it('is hidden when the point is not in view', () => {
    const ghost = make();
    ghost.stroke(() => ({ x: 0, y: 0, visible: false }), { strokes: 1 });
    ghost.update(0.1);
    expect(ghost.el.hidden).toBe(true);
    expect(ghost.busy).toBe(true);
  });

  it('cancel ends the stroke', () => {
    const ghost = make();
    ghost.stroke(() => point, { strokes: 1 });
    ghost.cancel();
    expect(ghost.busy).toBe(false);
    expect(ghost.el.hidden).toBe(true);
  });

  it('the symbol takes no pointer events and has no listeners of its own', () => {
    const ghost = make();
    expect(ghost.el.style.pointerEvents).toBe('none');
    expect(ghost.el.getAttribute('aria-hidden')).toBe('true');
  });

  it('shows the hand first and the held item after hold, with its icon and data-item', () => {
    const ghost = make();
    expect(ghost.el.dataset.item).toBe('hand');
    expect(ghost.el.querySelector('.stable-icon-hand')).not.toBeNull();
    for (const item of ['hay', 'water', 'treat', 'carrot', 'apple', 'curry', 'dandy', 'body']) {
      ghost.hold(item);
      expect(ghost.el.dataset.item).toBe(item);
      expect(ghost.el.querySelector(`.stable-icon-${item}`), item).not.toBeNull();
      expect(ghost.el.querySelectorAll('.stable-icon')).toHaveLength(1);
    }
    for (const item of ['sponge', 'comb', 'hoofPick', 'fork', 'straw', 'hand']) {
      ghost.hold(item);
      expect(ghost.el.querySelector(`.stable-icon-${item}`), item).not.toBeNull();
    }
  });

  it('an unknown item shows the hand', () => {
    const ghost = make();
    ghost.hold('nope');
    expect(ghost.el.dataset.item).toBe('hand');
    ghost.hold(undefined);
    expect(ghost.el.dataset.item).toBe('hand');
  });

  it('follows the pointer: follow shows it at the point, unfollow hides it', () => {
    const ghost = make();
    expect(ghost.el.hidden).toBe(true);
    ghost.follow(120, 80);
    expect(ghost.el.hidden).toBe(false);
    expect([x(ghost), parseFloat(ghost.el.style.top)]).toEqual([120, 80]);
    ghost.follow(130, 90);
    expect([x(ghost), parseFloat(ghost.el.style.top)]).toEqual([130, 90]);
    ghost.unfollow();
    expect(ghost.el.hidden).toBe(true);
    expect(ghost.busy).toBe(false);
  });

  it('following does not make the ghost busy', () => {
    const ghost = make();
    ghost.follow(10, 10);
    ghost.update(1);
    expect(ghost.busy).toBe(false);
    expect(ghost.el.hidden).toBe(false);
  });

  it('the stroke has priority over following; afterwards the symbol goes back to the pointer', () => {
    const ghost = make();
    ghost.follow(50, 60);
    ghost.stroke(() => point, { strokes: 1 });
    ghost.update(LEG / 2);
    ghost.follow(55, 65);
    expect(x(ghost)).toBeCloseTo(300 - AMP, 0);
    ghost.update(LEG + 0.01);
    expect(ghost.busy).toBe(false);
    expect(ghost.el.hidden).toBe(false);
    expect([x(ghost), parseFloat(ghost.el.style.top)]).toEqual([55, 65]);
  });

  it('unfollow during a stroke lets the stroke finish and then hides', () => {
    const ghost = make();
    ghost.follow(50, 60);
    ghost.stroke(() => point, { strokes: 1 });
    ghost.unfollow();
    expect(ghost.el.hidden).toBe(false);
    ghost.update(LEG + 0.01);
    expect(ghost.el.hidden).toBe(true);
  });

  it('cancel ends the stroke but keeps following', () => {
    const ghost = make();
    ghost.follow(50, 60);
    ghost.stroke(() => point, { strokes: 2 });
    ghost.cancel();
    expect(ghost.busy).toBe(false);
    expect(ghost.el.hidden).toBe(false);
    expect(x(ghost)).toBe(50);
  });

  it('dispose removes the symbol', () => {
    const ghost = make();
    ghost.dispose();
    expect(root.children).toHaveLength(0);
  });
});
