// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest';
import { h } from '../../dom.js';
import { bringStatus, createPastureView } from './pasture-view.js';

const STRIP = { x: 100, y: 500, width: 400, height: 140 };
const CELLS = [0, 1, 2].map((i) => ({ x: 100 + i * 100, y: 500, width: 90, height: 70 }));
const layout = { strip: STRIP, cells: CELLS };

function setup() {
  const el = document.createElement('div');
  const registered = {};
  const slot = {
    el,
    // like the real slot: it forgets the registered buttons but leaves their elements in place
    clear: vi.fn(),
    register: (id, node) => {
      registered[id] = node;
    },
  };
  const flow = { send: vi.fn() };
  const view = createPastureView({ flow, t: (k) => `T:${k}`, h });
  view.open(slot);
  return { view, slot, el, flow, registered };
}

describe('bringStatus', () => {
  it('tells the horse that walks in, the waiting ones and the others', () => {
    const bring = { current: 2, queue: [5, 1] };
    expect(bringStatus(bring, 2)).toBe('coming');
    expect(bringStatus(bring, 1)).toBe('waiting');
    expect(bringStatus(bring, 7)).toBe('idle');
    expect(bringStatus(null, 2)).toBe('idle');
  });
});

describe('pasture view buttons', () => {
  it('shows one button per horse outside, in the cells, and sends bringIn on a tap', () => {
    const { view, el, flow, registered } = setup();
    view.sync({
      horses: [
        { box: 1, name: 'Anna' },
        { box: 4, name: 'Bo' },
      ],
      bring: null,
      layout,
    });
    const buttons = [...el.querySelectorAll('button')];
    expect(buttons.map((b) => b.textContent)).toEqual(['Anna', 'Bo']);
    expect(buttons[1].style.left).toBe('100px');
    expect(buttons[0].style.width).toBe('90px');
    expect(Object.keys(registered)).toEqual(['pastureHorse1', 'pastureHorse4']);
    buttons[1].click();
    expect(flow.send).toHaveBeenCalledWith({ type: 'bringIn', box: 4 });
  });

  it('marks the waiting horse with the symbol and the coming one in its name', () => {
    const { view, el } = setup();
    view.sync({
      horses: [
        { box: 1, name: 'Anna' },
        { box: 4, name: 'Bo' },
        { box: 6, name: 'Cy' },
      ],
      bring: { current: 1, queue: [4] },
      layout,
    });
    const [a, b, c] = [...el.querySelectorAll('button')];
    expect(a.dataset.status).toBe('coming');
    expect(a.getAttribute('aria-label')).toBe('Anna, T:stable.pasture.coming');
    expect(b.dataset.status).toBe('waiting');
    expect(b.querySelector('svg, [data-icon]')).not.toBeNull();
    expect(b.getAttribute('aria-label')).toBe('Bo, T:stable.pasture.waiting');
    expect(c.dataset.status).toBe('idle');
    expect(c.querySelector('svg, [data-icon]')).toBeNull();
  });

  it('does not rebuild when nothing changed and shows the note without a horse outside', () => {
    const { view, el } = setup();
    view.sync({ horses: [{ box: 1, name: 'Anna' }], bring: null, layout });
    const first = el.querySelector('button');
    view.sync({ horses: [{ box: 1, name: 'Anna' }], bring: null, layout });
    expect(el.querySelector('button')).toBe(first);
    view.sync({ horses: [], bring: null, layout });
    expect(el.querySelectorAll('button')).toHaveLength(0);
    view.sync({ horses: [{ box: 2, name: 'Cy' }], bring: null, layout });
    view.sync({
      horses: [
        { box: 2, name: 'Cy' },
        { box: 3, name: 'Di' },
      ],
      bring: null,
      layout,
    });
    expect(el.querySelectorAll('button')).toHaveLength(2);
    view.sync({ horses: [], bring: null, layout });
    expect(el.querySelector('.pasture-note').textContent).toBe('T:stable.pasture.empty');
    expect(view.buttons()).toEqual([]);
  });

  it('ignores taps while the picture is lost and cleans up on close', () => {
    const { view, el, flow, slot } = setup();
    view.sync({ horses: [{ box: 1, name: 'Anna' }], bring: null, layout });
    view.notify({ type: 'lost' });
    el.querySelector('button').click();
    expect(flow.send).not.toHaveBeenCalled();
    view.notify({ type: 'restored' });
    el.querySelector('button').click();
    expect(flow.send).toHaveBeenCalledTimes(1);
    view.close();
    expect(slot.clear).toHaveBeenCalled();
    expect(el.dataset.selection).toBeUndefined();
  });
});
