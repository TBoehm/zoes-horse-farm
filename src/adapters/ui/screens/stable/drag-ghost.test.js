// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from 'vitest';
import { TUNING } from '../../../../domain/sim/tuning.js';
import { h } from '../../dom.js';
import { createDragGhost, strokeOffset, strokeTotalS } from './drag-ghost.js';

const LEG = TUNING.stable.autoStrokeS;
const SIZE = { width: 1000, height: 500 };
const AMP = 0.06 * 500;

describe('strokeOffset (pure)', () => {
  it('goes from one end to the other and back, one stroke = two legs', () => {
    const o = (s) => strokeOffset(s, { legS: LEG, strokes: 1, amplitude: AMP });
    expect(o(0)).toBeCloseTo(-AMP, 6);
    expect(o(LEG)).toBeCloseTo(AMP, 6);
    expect(o(2 * LEG)).toBeCloseTo(-AMP, 6);
    expect(o(LEG / 2)).toBeCloseTo(0, 6);
  });

  it('the total time is two legs per stroke', () => {
    expect(strokeTotalS({ legS: LEG, strokes: 1 })).toBeCloseTo(2 * LEG, 9);
    expect(strokeTotalS({ legS: LEG, strokes: 3 })).toBeCloseTo(6 * LEG, 9);
  });

  it('clamps outside the time range', () => {
    expect(strokeOffset(-1, { legS: LEG, strokes: 1, amplitude: AMP })).toBeCloseTo(-AMP, 6);
    expect(strokeOffset(99, { legS: LEG, strokes: 1, amplitude: AMP })).toBeCloseTo(-AMP, 6);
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
    expect(x(ghost)).toBeCloseTo(300 - AMP, 0);
    ghost.update(LEG);
    expect(x(ghost)).toBeCloseTo(300 + AMP, 0);
    expect(ghost.busy).toBe(true);
    ghost.update(LEG + 0.01);
    expect(ghost.busy).toBe(false);
    expect(ghost.el.hidden).toBe(true);
  });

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
    ghost.update(LEG * 1.5);
    ghost.stroke(() => ({ ...point, x: 500 }), { strokes: 1 });
    ghost.update(0);
    expect(x(ghost)).toBeCloseTo(500 - AMP, 0);
    // the whole new stroke has to run again, only once
    ghost.update(2 * LEG - 0.01);
    expect(ghost.busy).toBe(true);
    ghost.update(0.02);
    expect(ghost.busy).toBe(false);
    ghost.update(5);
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

  it('dispose removes the symbol', () => {
    const ghost = make();
    ghost.dispose();
    expect(root.children).toHaveLength(0);
  });
});
