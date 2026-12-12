// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { h } from '../../dom.js';
import { createSelectionsFrame } from './selections.js';
import { stableLayout } from './stable-layout.js';
import { createButtonRegistry, createButtonSlot } from './stable-hud.js';

const NAMES = ['feed', 'groom', 'box', 'afterRide'];

/** A selection file that records what it is told and puts `buttons` buttons into its place. */
function fakeFile({ available = true, buttons = 2 } = {}) {
  const file = {
    available,
    events: [],
    slot: null,
    entries: [],
    open: vi.fn((slot) => {
      file.slot = slot;
      file.events.push('open');
      file.entries = Array.from({ length: buttons }, (_, i) =>
        slot.add({ id: `b${i}`, labelKey: 'common.back', onTap() {} }),
      );
    }),
    close: vi.fn(() => file.events.push('close')),
    notify: vi.fn((msg) => file.events.push(`notify:${msg.type}`)),
    dispose: vi.fn(() => file.events.push('dispose')),
  };
  return file;
}

const state = (extra = {}) => ({
  view: 'close',
  box: 1,
  selection: null,
  held: 'hand',
  run: null,
  ...extra,
});
const layoutFor = (width, height) => stableLayout({ width, height, view: 'selection' });

describe('createSelectionsFrame', () => {
  let container;
  let registry;
  let slot;
  let files;
  let factories;
  const deps = { marker: 'deps' };

  const make = (options = {}) => {
    files = Object.fromEntries(NAMES.map((name) => [name, fakeFile(options[name])]));
    factories = Object.fromEntries(NAMES.map((name) => [name, vi.fn(() => files[name])]));
    return createSelectionsFrame({ factories, deps, slot });
  };

  beforeEach(() => {
    document.body.replaceChildren();
    container = h('div', { class: 'stable-slot stable-slot-strip' });
    document.body.append(container);
    registry = createButtonRegistry();
    slot = createButtonSlot(container, registry);
  });

  it('creates every file once with the deps and opens none', () => {
    const frame = make();
    for (const name of NAMES) {
      expect(factories[name]).toHaveBeenCalledTimes(1);
      expect(factories[name]).toHaveBeenCalledWith(deps);
      expect(files[name].open).not.toHaveBeenCalled();
    }
    expect(frame).toBeTruthy();
  });

  it('says whether a selection has content', () => {
    const frame = make({ groom: { available: false } });
    expect(frame.available('feed')).toBe(true);
    expect(frame.available('groom')).toBe(false);
    expect(frame.available('unknown')).toBe(false);
  });

  it('opens exactly the selection of the state with a place, shows it on the strip', () => {
    const frame = make();
    frame.show(state({ selection: 'feed' }), layoutFor(1024, 768));
    expect(files.feed.open).toHaveBeenCalledTimes(1);
    for (const name of ['groom', 'box', 'afterRide'])
      expect(files[name].open).not.toHaveBeenCalled();
    expect(container.dataset.selection).toBe('feed');
    expect(registry.list().map((b) => b.id)).toEqual(['b0', 'b1']);
  });

  it('does not open again for the same state, and keeps the buttons', () => {
    const frame = make();
    const layout = layoutFor(1024, 768);
    frame.show(state({ selection: 'feed' }), layout);
    frame.show(state({ selection: 'feed', held: 'hay' }), layout);
    expect(files.feed.open).toHaveBeenCalledTimes(1);
    expect(files.feed.close).not.toHaveBeenCalled();
    expect(registry.list()).toHaveLength(2);
  });

  it('closes the file, then clears the place when the selection ends', () => {
    const frame = make();
    frame.show(state({ selection: 'box' }), layoutFor(1024, 768));
    frame.show(state(), layoutFor(1024, 768));
    expect(files.box.events).toEqual(['open', 'close']);
    expect(registry.list()).toHaveLength(0);
    expect(container.children).toHaveLength(0);
    expect(container.dataset.selection).toBeUndefined();
  });

  it.each(['aisle', 'editor', 'rideChoice', 'help', 'moveIn'])(
    'opens nothing in the view %s',
    (view) => {
      const frame = make();
      frame.show({ ...state({ selection: 'feed' }), view }, layoutFor(1024, 768));
      expect(files.feed.open).not.toHaveBeenCalled();
    },
  );

  it('at most one file is open: a change of the selection closes the old one first', () => {
    const frame = make();
    frame.show(state({ selection: 'feed' }), layoutFor(1024, 768));
    frame.show(state({ selection: 'groom' }), layoutFor(1024, 768));
    expect(files.feed.events).toEqual(['open', 'close']);
    expect(files.groom.events).toEqual(['open']);
    expect(registry.list().map((b) => b.id)).toEqual(['b0', 'b1']);
    expect(container.dataset.selection).toBe('groom');
  });

  it('the n-th button stands in the n-th cell of the layout (relative to the strip)', () => {
    const frame = make({ feed: { buttons: 6 } });
    const layout = layoutFor(1024, 768);
    frame.show(state({ selection: 'feed' }), layout);
    const els = [...container.querySelectorAll('.stable-btn')];
    expect(els).toHaveLength(6);
    els.forEach((el, i) => {
      const cell = layout.cells[i];
      expect(parseFloat(el.style.left)).toBe(Math.round(cell.x - layout.strip.x));
      expect(parseFloat(el.style.top)).toBe(Math.round(cell.y - layout.strip.y));
      expect(parseFloat(el.style.width)).toBe(Math.round(cell.width));
      expect(parseFloat(el.style.height)).toBe(Math.round(cell.height));
    });
  });

  it('moves the buttons to the cells of a new layout', () => {
    const frame = make();
    frame.show(state({ selection: 'feed' }), layoutFor(1024, 768));
    const small = layoutFor(568, 320);
    frame.show(state({ selection: 'feed' }), small);
    const el = container.querySelector('.stable-btn');
    expect(parseFloat(el.style.left)).toBe(Math.round(small.cells[0].x - small.strip.x));
    expect(parseFloat(el.style.top)).toBe(Math.round(small.cells[0].y - small.strip.y));
  });

  it('tells the open file every state (sync), a closed one nothing', () => {
    const frame = make();
    files.feed.sync = vi.fn();
    files.groom.sync = vi.fn();
    const layout = layoutFor(1024, 768);
    const open = state({ selection: 'feed' });
    frame.show(open, layout);
    expect(files.feed.sync).toHaveBeenCalledWith(open);
    const walking = state({ selection: 'feed', run: 'feedWalk', feed: 'choice' });
    frame.show(walking, layout);
    expect(files.feed.sync).toHaveBeenLastCalledWith(walking);
    expect(files.groom.sync).not.toHaveBeenCalled();
    frame.show(state(), layout);
    expect(files.feed.sync).toHaveBeenCalledTimes(2);
  });

  it('a seventh button throws', () => {
    const frame = make({ feed: { buttons: 7 } });
    expect(() => frame.show(state({ selection: 'feed' }), layoutFor(1024, 768))).toThrow(/six|6/i);
  });

  it('a button without an id throws (the test hook lists buttons by id)', () => {
    const frame = make();
    files.feed.open = vi.fn((place) => place.add({ labelKey: 'common.back' }));
    expect(() => frame.show(state({ selection: 'feed' }), layoutFor(1024, 768))).toThrow(/id/);
  });

  it('notify reaches all four files, open or not', () => {
    const frame = make();
    frame.show(state({ selection: 'feed' }), layoutFor(1024, 768));
    frame.notify({ type: 'lost' });
    for (const name of NAMES) expect(files[name].notify).toHaveBeenCalledWith({ type: 'lost' });
  });

  it('cancelRun reaches only the file of that selection', () => {
    const frame = make();
    frame.cancelRun('afterRide');
    expect(files.afterRide.notify).toHaveBeenCalledWith({ type: 'cancelRun' });
    for (const name of ['feed', 'groom', 'box']) expect(files[name].notify).not.toHaveBeenCalled();
    expect(() => frame.cancelRun('nothing')).not.toThrow();
  });

  it('replace swaps the file; an open one is closed and opened again', () => {
    const frame = make();
    frame.show(state({ selection: 'groom' }), layoutFor(1024, 768));
    const next = fakeFile({ buttons: 3 });
    const makeNext = vi.fn(() => next);
    frame.replace('groom', makeNext);
    expect(makeNext).toHaveBeenCalledWith(deps);
    expect(files.groom.events).toEqual(['open', 'close', 'dispose']);
    expect(next.events).toEqual(['open']);
    expect(registry.list()).toHaveLength(3);
    expect(frame.available('groom')).toBe(true);
    next.available = false;
    expect(frame.available('groom')).toBe(false);
  });

  it('replace of a closed selection opens nothing', () => {
    const frame = make();
    const next = fakeFile();
    frame.replace('feed', () => next);
    expect(next.open).not.toHaveBeenCalled();
    expect(files.feed.dispose).toHaveBeenCalled();
  });

  it('replace throws for an unknown name', () => {
    const frame = make();
    expect(() => frame.replace('nothing', () => fakeFile())).toThrow();
  });

  it('dispose closes an open file and disposes all four', () => {
    const frame = make();
    frame.show(state({ selection: 'box' }), layoutFor(1024, 768));
    frame.dispose();
    expect(files.box.events).toEqual(['open', 'close', 'dispose']);
    for (const name of ['feed', 'groom', 'afterRide'])
      expect(files[name].dispose).toHaveBeenCalled();
    expect(registry.list()).toHaveLength(0);
  });
});
