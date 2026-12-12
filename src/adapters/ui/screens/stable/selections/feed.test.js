// @vitest-environment jsdom
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { SELECTION_ITEMS } from '../../../../../application/stable-flow.js';
import { EXTRAS } from '../../../../../domain/stable/care.js';
import { createEmitter } from '../../../../../shared/events.js';
import { registerAllStrings } from '../../../i18n/index.js';
import strings from '../../../i18n/stable.js';
import { setLang } from '../../../i18n.js';
import { h } from '../../../dom.js';
import { createButtonRegistry, createButtonSlot } from '../stable-hud.js';
import { createSelection, feedAction } from './feed.js';

const ITEMS = SELECTION_ITEMS.feed;
const POINT = { x: 1, y: 2, z: 3 };
const MOUTH = { x: 40, y: 50, z: 60 };
const TYPES = ['tap', 'drop', 'stroke', 'cancel'];
const KINDS = ['horse', 'mouth', 'trough', 'spot', 'pet'];

describe('feedAction', () => {
  it('feeds hay and every extra on a tap at the horse', () => {
    for (const food of ['hay', ...EXTRAS]) {
      expect(feedAction(food, 'tap', { kind: 'horse', point: POINT })).toEqual({
        type: 'feed',
        food,
      });
    }
  });

  it('feeds hay and every extra on a drop at the mouth', () => {
    for (const food of ['hay', ...EXTRAS]) {
      expect(feedAction(food, 'drop', { kind: 'mouth', point: POINT })).toEqual({
        type: 'feed',
        food,
      });
    }
  });

  it('waters on a tap or a drop at the trough', () => {
    for (const type of ['tap', 'drop']) {
      expect(feedAction('water', type, { kind: 'trough', point: POINT })).toEqual({
        type: 'water',
      });
    }
  });

  it('does nothing for every other combination', () => {
    const wanted = (item, type, kind) =>
      (item === 'water' && ['tap', 'drop'].includes(type) && kind === 'trough') ||
      (item !== 'water' &&
        ((type === 'tap' && kind === 'horse') || (type === 'drop' && kind === 'mouth')));
    for (const item of ITEMS) {
      for (const type of TYPES) {
        for (const kind of KINDS) {
          if (wanted(item, type, kind)) continue;
          expect(feedAction(item, type, { kind, point: POINT }), `${item} ${type} ${kind}`).toBe(
            null,
          );
        }
      }
    }
  });

  it('does nothing without a target, without a point or for an item of another selection', () => {
    expect(feedAction('hay', 'tap', null)).toBe(null);
    expect(feedAction('hay', 'tap', undefined)).toBe(null);
    expect(feedAction('hay', 'tap', { kind: 'horse' })).toBe(null);
    expect(feedAction('water', 'drop', { kind: 'trough' })).toBe(null);
    for (const held of ['hand', 'brush', 'fork', null, undefined]) {
      expect(feedAction(held, 'tap', { kind: 'horse', point: POINT })).toBe(null);
    }
  });
});

function setup({ held = 'hand', run = null, selection = 'feed' } = {}) {
  document.body.replaceChildren();
  const container = h('div', { class: 'stable-slot stable-slot-strip' });
  document.body.append(container);
  const slot = createButtonSlot(container, createButtonRegistry());
  const state = { view: 'close', box: 1, selection, held, run };
  const gestureBus = createEmitter();
  const pointerBus = createEmitter();
  const dragOffs = [];
  const deps = {
    box: vi.fn(() => 1),
    flow: {
      state: () => state,
      send: vi.fn((event) => {
        if (event.type === 'pick') state.held = event.item;
      }),
    },
    scene: {
      project: vi.fn((point) => ({ x: point.x, y: point.y })),
      anchors: vi.fn(() => ({ mouth: MOUTH, trough: POINT })),
    },
    care: { run: vi.fn() },
    ghost: { stroke: vi.fn() },
    gesture: { on: vi.fn((type, fn) => gestureBus.on(type, fn)) },
    pointer: {
      registerDragStart: vi.fn(() => {
        const off = vi.fn();
        dragOffs.push(off);
        return off;
      }),
      on: vi.fn((type, fn) => pointerBus.on(type, fn)),
    },
  };
  const file = createSelection(deps);
  return { file, deps, state, slot, container, gestureBus, pointerBus, dragOffs };
}

const allButtons = (container) => [...container.querySelectorAll('.stable-btn')];
// the five items (the sixth button, the feeding place, has no pressed state)
const buttons = (container) => allButtons(container).slice(0, ITEMS.length);
const pressed = (container) =>
  buttons(container)
    .filter((el) => el.getAttribute('aria-pressed') === 'true')
    .map((el) => el.dataset.id ?? el.id);

describe('feed selection', () => {
  let ctx;
  beforeEach(() => {
    ctx = setup();
  });

  it('reports content and has the fixed interface', () => {
    expect(ctx.file.available).toBe(true);
    for (const method of ['open', 'close', 'notify', 'dispose']) {
      expect(typeof ctx.file[method], method).toBe('function');
    }
  });

  it('makes one button per item in order with icon, label key and a drag start', () => {
    const add = vi.spyOn(ctx.slot, 'add');
    ctx.file.open(ctx.slot);
    expect(add.mock.calls.map(([spec]) => spec.id)).toEqual([...ITEMS, 'feedStand']);
    for (const [spec] of add.mock.calls) {
      expect(spec.icon).toBe(spec.id);
      expect(spec.labelKey).toBe(`stable.item.${spec.id}`);
    }
    expect(ctx.deps.pointer.registerDragStart).toHaveBeenCalledTimes(ITEMS.length);
    ITEMS.forEach((item, i) => {
      expect(ctx.deps.pointer.registerDragStart.mock.calls[i][1]).toBe(item);
    });
  });

  it('sends a pick when a button is tapped', () => {
    ctx.file.open(ctx.slot);
    buttons(ctx.container)[3].click();
    expect(ctx.deps.flow.send).toHaveBeenCalledWith({ type: 'pick', item: 'carrot' });
  });

  it('marks no button while the hand is held and exactly the held item otherwise', () => {
    ctx.file.open(ctx.slot);
    expect(buttons(ctx.container)).toHaveLength(5);
    expect(buttons(ctx.container).every((el) => el.getAttribute('aria-pressed') === 'false')).toBe(
      true,
    );
    buttons(ctx.container)[3].click();
    expect(buttons(ctx.container).map((el) => el.getAttribute('aria-pressed'))).toEqual([
      'false',
      'false',
      'false',
      'true',
      'false',
    ]);
    buttons(ctx.container)[0].click();
    expect(buttons(ctx.container).map((el) => el.getAttribute('aria-pressed'))).toEqual([
      'true',
      'false',
      'false',
      'false',
      'false',
    ]);
    expect(pressed(ctx.container)).toHaveLength(1);
  });

  it('marks the held item on opening', () => {
    ctx = setup({ held: 'apple' });
    ctx.file.open(ctx.slot);
    expect(buttons(ctx.container).map((el) => el.getAttribute('aria-pressed'))).toEqual([
      'false',
      'false',
      'false',
      'false',
      'true',
    ]);
  });

  it('follows the state after a press in the picture, after a gesture and on messages', () => {
    ctx.file.open(ctx.slot);
    const marks = () => buttons(ctx.container).map((el) => el.getAttribute('aria-pressed'));
    ctx.state.held = 'treat';
    ctx.pointerBus.emit('down', { x: 1, y: 1 });
    expect(marks()).toEqual(['false', 'false', 'true', 'false', 'false']);
    ctx.state.held = 'water';
    ctx.gestureBus.emit('cancel', { target: null });
    expect(marks()).toEqual(['false', 'true', 'false', 'false', 'false']);
    ctx.state.held = 'hand';
    ctx.file.notify({ type: 'reconciled' });
    expect(marks().every((m) => m === 'false')).toBe(true);
    ctx.state.held = 'hay';
    ctx.file.notify({ type: 'restored' });
    expect(marks()[0]).toBe('true');
  });

  describe('gestures', () => {
    beforeEach(() => {
      ctx.file.open(ctx.slot);
    });

    it.each(['hay', 'carrot', 'treat', 'apple'])(
      'a tap at the neck or the croup with %s strokes twice at the MOUTH and feeds there (D3)',
      (food) => {
        ctx.state.held = food;
        ctx.gestureBus.emit('tap', { target: { kind: 'horse', point: POINT } });
        expect(ctx.deps.ghost.stroke).toHaveBeenCalledTimes(1);
        const [fn, options] = ctx.deps.ghost.stroke.mock.calls[0];
        expect(options).toEqual({ strokes: 2 });
        expect(fn()).toEqual({ x: MOUTH.x, y: MOUTH.y });
        expect(ctx.deps.scene.project).toHaveBeenCalledWith(MOUTH);
        expect(ctx.deps.care.run).toHaveBeenCalledWith({ type: 'feed', food }, 1, MOUTH);
      },
    );

    it('a tap at the horse without a mouth anchor falls back to the tapped point', () => {
      ctx.state.held = 'hay';
      ctx.deps.scene.anchors.mockReturnValue({ mouth: null });
      ctx.gestureBus.emit('tap', { target: { kind: 'horse', point: POINT } });
      ctx.deps.ghost.stroke.mock.calls[0][0]();
      expect(ctx.deps.scene.project).toHaveBeenCalledWith(POINT);
      expect(ctx.deps.care.run).toHaveBeenCalledWith({ type: 'feed', food: 'hay' }, 1, POINT);
    });

    it('a tap at the trough with water strokes and waters', () => {
      ctx.state.held = 'water';
      ctx.gestureBus.emit('tap', { target: { kind: 'trough', point: POINT } });
      expect(ctx.deps.ghost.stroke).toHaveBeenCalledTimes(1);
      ctx.deps.ghost.stroke.mock.calls[0][0]();
      expect(ctx.deps.scene.project).toHaveBeenCalledWith(POINT);
      expect(ctx.deps.care.run).toHaveBeenCalledWith({ type: 'water' }, 1, POINT);
    });

    it('a drop at the mouth only calls the care path', () => {
      ctx.state.held = 'carrot';
      ctx.gestureBus.emit('drop', { target: { kind: 'mouth', point: POINT } });
      expect(ctx.deps.ghost.stroke).not.toHaveBeenCalled();
      expect(ctx.deps.care.run).toHaveBeenCalledWith({ type: 'feed', food: 'carrot' }, 1, POINT);
    });

    it('a miss does nothing and keeps the item', () => {
      ctx.state.held = 'hay';
      for (const type of TYPES) {
        ctx.gestureBus.emit(type, { target: null });
        ctx.gestureBus.emit(type, { target: { kind: 'spot', point: POINT } });
      }
      ctx.gestureBus.emit('stroke', { target: { kind: 'horse', point: POINT } });
      expect(ctx.deps.ghost.stroke).not.toHaveBeenCalled();
      expect(ctx.deps.care.run).not.toHaveBeenCalled();
      expect(ctx.state.held).toBe('hay');
    });

    it('does nothing during a run or while another selection is open', () => {
      ctx.state.held = 'hay';
      ctx.state.run = { kind: 'wash' };
      ctx.gestureBus.emit('tap', { target: { kind: 'horse', point: POINT } });
      ctx.state.run = null;
      ctx.state.selection = 'groom';
      ctx.gestureBus.emit('tap', { target: { kind: 'horse', point: POINT } });
      expect(ctx.deps.care.run).not.toHaveBeenCalled();
      expect(ctx.deps.ghost.stroke).not.toHaveBeenCalled();
    });

    it('two taps restart the stroke and the care at once', () => {
      ctx.state.held = 'carrot';
      ctx.gestureBus.emit('tap', { target: { kind: 'horse', point: POINT } });
      ctx.gestureBus.emit('tap', { target: { kind: 'horse', point: { x: 5, y: 5, z: 5 } } });
      expect(ctx.deps.ghost.stroke).toHaveBeenCalledTimes(2);
      expect(ctx.deps.care.run).toHaveBeenCalledTimes(2);
    });
  });

  describe('closing', () => {
    it('releases gestures, the press listener and the drag starts', () => {
      ctx.file.open(ctx.slot);
      ctx.file.close();
      expect(ctx.dragOffs).toHaveLength(ITEMS.length);
      for (const off of ctx.dragOffs) expect(off).toHaveBeenCalledTimes(1);
      ctx.state.held = 'hay';
      ctx.gestureBus.emit('tap', { target: { kind: 'horse', point: POINT } });
      ctx.pointerBus.emit('down', { x: 1, y: 1 });
      expect(ctx.deps.care.run).not.toHaveBeenCalled();
    });

    it('dispose closes, and a second close does no harm', () => {
      ctx.file.open(ctx.slot);
      ctx.file.dispose();
      ctx.file.close();
      for (const off of ctx.dragOffs) expect(off).toHaveBeenCalledTimes(1);
    });

    it('accepts every message, open or closed', () => {
      for (const type of ['lost', 'restored', 'reconciled', 'cancelRun']) {
        expect(() => ctx.file.notify({ type })).not.toThrow();
      }
      ctx.file.open(ctx.slot);
      for (const type of ['lost', 'restored', 'reconciled', 'cancelRun']) {
        expect(() => ctx.file.notify({ type })).not.toThrow();
      }
      expect(ctx.deps.care.run).not.toHaveBeenCalled();
    });
  });
});

describe('feed texts', () => {
  const EXPECTED = {
    de: ['Heu', 'Wasser', 'Leckerli', 'Karotte', 'Apfel'],
    en: ['Hay', 'Water', 'Treat', 'Carrot', 'Apple'],
  };

  it.each(['de', 'en'])('has a friendly label for each item in %s', (lang) => {
    ITEMS.forEach((item, i) => {
      const text = strings[lang][`stable.item.${item}`];
      expect(text, item).toBe(EXPECTED[lang][i]);
      expect(text).not.toContain('!');
      expect(text).not.toMatch(/nicht|kein|schade|traurig|\bnot\b|\bno\b|sad|sorry/i);
    });
  });
});

describe('the feeding place (STA-032b)', () => {
  beforeAll(() => {
    registerAllStrings();
    setLang('de');
  });

  function stand({ boost = false } = {}) {
    const ctx = setup();
    const horse = { boost };
    ctx.deps.horse = () => horse;
    const handlers = {};
    let finish;
    const handle = {
      done: new Promise((resolve) => (finish = resolve)),
      onArrive: vi.fn((fn) => (handlers.arrive = fn)),
      onEaten: vi.fn((fn) => (handlers.eaten = fn)),
      cancel: vi.fn(),
      choose: vi.fn(),
    };
    ctx.deps.scene.play = vi.fn(() => handle);
    // the flow of the screen: the start tap makes the walk of a horse without a portion
    ctx.deps.flow.send = vi.fn((event) => {
      if (event.type === 'feedStand' && !horse.boost) {
        ctx.state.run = 'feedWalk';
        ctx.state.feed = 'out';
      }
      if (event.type === 'runEnd') ctx.state.run = null;
      if (event.type === 'back') ctx.state.run = null;
    });
    ctx.file.open(ctx.slot);
    const standButton = () =>
      ctx.container.querySelector('[data-id="feedStand"], #feedStand') ??
      allButtons(ctx.container)[5];
    return { ...ctx, horse, handlers, handle, finish, standButton };
  }

  it('has the sixth button with the trough symbol, ticked while a portion is unused', () => {
    const c = stand();
    expect(allButtons(c.container)).toHaveLength(6);
    expect(c.standButton().dataset.done).toBe('false');
    expect(c.standButton().hasAttribute('aria-description')).toBe(false);
    c.horse.boost = true;
    c.file.notify({ type: 'reconciled' });
    expect(c.standButton().dataset.done).toBe('true');
    // the tick is drawn, so it needs a text for assistive tech as well
    expect(c.standButton().getAttribute('aria-description')).toBe(
      strings.de['stable.feedStand.done'],
    );
    c.horse.boost = false;
    c.file.notify({ type: 'reconciled' });
    expect(c.standButton().hasAttribute('aria-description')).toBe(false);
  });

  it('a tap starts the walk of the scene for the box and listens for arrival and end', () => {
    const c = stand();
    c.standButton().click();
    expect(c.deps.flow.send).toHaveBeenCalledWith({ type: 'feedStand' });
    expect(c.deps.scene.play).toHaveBeenCalledWith('feedWalk', 1);
    c.handlers.arrive();
    expect(c.deps.flow.send).toHaveBeenCalledWith({ type: 'feedArrived' });
    c.handlers.eaten();
    expect(c.deps.flow.send).toHaveBeenCalledWith({ type: 'feedEaten' });
  });

  it('a tap with an unused portion starts no walk and the reaction comes by the effect', () => {
    const c = stand({ boost: true });
    c.standButton().click();
    expect(c.deps.scene.play).not.toHaveBeenCalled();
    c.file.notify({ type: 'feedEffect', effect: { type: 'feedHas' } });
    // only the reaction is shown: the care rule is not called, so nothing can be written
    expect(c.deps.care.run).toHaveBeenCalledTimes(1);
    expect(c.deps.care.run).toHaveBeenCalledWith({ type: 'feedHas' }, 1, null, {
      outcome: { reaction: 'alreadyBoosted' },
    });
  });

  it('a second tap during the walk does nothing', () => {
    const c = stand();
    c.standButton().click();
    c.standButton().click();
    expect(c.deps.scene.play).toHaveBeenCalledTimes(1);
  });

  it('shows the three kinds and a sentence only at the trough, and sends the pick', () => {
    const c = stand();
    c.standButton().click();
    c.file.sync({ ...c.state, feed: 'out' });
    expect(allButtons(c.container)).toHaveLength(6);
    expect(c.container.querySelector('.stable-feed-hint')).toBeNull();
    c.state.feed = 'choice';
    c.file.sync(c.state);
    const shown = allButtons(c.container);
    expect(shown).toHaveLength(3);
    for (const el of shown) {
      expect(el.querySelector('.stable-icon')).not.toBeNull();
      expect(el.textContent.length).toBeGreaterThan(0);
    }
    expect(shown.map((el) => el.textContent.replace(/\u00AD/g, ''))).toEqual([
      strings.de['stable.concentrate.oats'],
      strings.de['stable.concentrate.muesli'],
      strings.de['stable.concentrate.pellets'],
    ]);
    expect(c.container.querySelector('.stable-feed-hint').textContent).toBe(
      strings.de['stable.feedChoice.hint'],
    );
    shown[1].click();
    expect(c.deps.flow.send).toHaveBeenCalledWith({ type: 'feedPick', kind: 'muesli' });
    c.state.feed = 'eat';
    c.file.sync(c.state);
    expect(c.container.querySelector('.stable-feed-hint')).toBeNull();
  });

  it('the effect gives the portion by the care path and shows it in the scene', () => {
    const c = stand();
    c.standButton().click();
    c.file.notify({ type: 'feedEffect', effect: { type: 'concentrate', kind: 'pellets' } });
    expect(c.deps.care.run).toHaveBeenCalledWith({ type: 'concentrate', kind: 'pellets' }, 1, null);
    expect(c.handle.choose).toHaveBeenCalledWith('pellets');
  });

  it('leaves no group role or label on the strip when the choice goes away or the file closes', () => {
    const c = stand();
    c.standButton().click();
    c.state.feed = 'choice';
    c.file.sync(c.state);
    expect(c.container.getAttribute('role')).toBe('group');
    c.state.feed = 'eat';
    c.file.sync(c.state);
    expect(c.container.hasAttribute('role')).toBe(false);
    expect(c.container.hasAttribute('aria-label')).toBe(false);
    c.state.feed = 'choice';
    c.file.sync(c.state);
    c.file.close();
    expect(c.container.hasAttribute('role')).toBe(false);
    expect(c.container.hasAttribute('aria-label')).toBe(false);
  });

  it('cancelRun ends the walk of the scene', () => {
    const c = stand();
    c.standButton().click();
    c.file.notify({ type: 'cancelRun' });
    expect(c.handle.cancel).toHaveBeenCalledTimes(1);
  });

  it('the end of the walk tells the flow once; a lost picture sends back', async () => {
    const c = stand();
    c.standButton().click();
    c.file.notify({ type: 'lost' });
    expect(c.deps.flow.send).toHaveBeenCalledWith({ type: 'back' });
    const d = stand();
    d.standButton().click();
    d.finish();
    await Promise.resolve();
    await Promise.resolve();
    expect(d.deps.flow.send).toHaveBeenCalledWith({ type: 'runEnd' });
  });

  it('a walk that cannot start ends the run again', () => {
    const c = stand();
    c.deps.scene.play = vi.fn(() => {
      throw new Error('no scene');
    });
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    c.standButton().click();
    expect(c.deps.flow.send).toHaveBeenCalledWith({ type: 'runEnd' });
    error.mockRestore();
  });

  it('dispose ends a walk that still runs', () => {
    const c = stand();
    c.standButton().click();
    c.file.dispose();
    expect(c.handle.cancel).toHaveBeenCalled();
  });
});
