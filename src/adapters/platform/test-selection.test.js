// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createEmitter } from '../../shared/events.js';
import { h } from '../ui/dom.js';
import { createButtonRegistry, createButtonSlot } from '../ui/screens/stable/stable-hud.js';
import { createTestSelection } from './test-selection.js';

const POINT = { x: 1, y: 2, z: 3 };

/** The deps of a selection file, all of them fakes that only record. */
function fakeDeps({ run = null, held = 'hand' } = {}) {
  const sent = [];
  const state = { view: 'close', selection: 'feed', held, run, box: 2 };
  const gestures = createEmitter();
  const jetListeners = [];
  const play = vi.fn(() => {
    const handle = { cancel: vi.fn(), onJet: (fn) => jetListeners.push(fn) };
    handle.done = new Promise((resolve) => {
      handle.finish = (cancelled = false) => resolve({ cancelled });
    });
    play.handle = handle;
    return handle;
  });
  const deps = {
    box: () => 2,
    flow: {
      state: () => state,
      send: vi.fn((event) => {
        sent.push(event);
        if (event.type === 'pick') state.held = event.item;
        if (event.type === 'runStart') state.run = event.kind;
        if (event.type === 'runEnd') state.run = null;
        if (event.type === 'back') {
          state.run = null;
          state.selection = null;
        }
      }),
    },
    scene: { play, project: vi.fn((p) => ({ x: p.x * 10, y: p.y * 10, visible: true })) },
    care: {
      run: vi.fn(),
      content: vi.fn(),
      runEnded: vi.fn(),
      waterOn: vi.fn(),
      waterOff: vi.fn(),
    },
    ghost: { stroke: vi.fn() },
    pointer: { registerDragStart: vi.fn(() => vi.fn()) },
    gesture: { on: (type, fn) => gestures.on(type, fn) },
  };
  return { deps, state, sent, gestures, play, jetListeners };
}

describe('createTestSelection', () => {
  let slot;
  let registry;
  beforeEach(() => {
    document.body.replaceChildren();
    const container = h('div');
    document.body.append(container);
    registry = createButtonRegistry();
    slot = createButtonSlot(container, registry);
  });
  const ids = () => registry.list().map((b) => b.id);
  const click = (id) =>
    registry
      .list()
      .find((b) => b.id === id)
      .el.click();
  const tick = () => new Promise((resolve) => setTimeout(resolve, 0));

  it('is available, lists its buttons by id and counts the openings', () => {
    const { deps } = fakeDeps();
    const file = createTestSelection(deps, {
      buttons: [{ id: 'one' }, { id: 'two', disabled: true }],
    });
    expect(file.available).toBe(true);
    file.open(slot);
    expect(ids()).toEqual(['one', 'two']);
    expect(registry.list()[1].el.getAttribute('aria-disabled')).toBe('true');
    expect(file.log().open).toBe(1);
    file.close();
    slot.clear();
    file.open(slot);
    expect(file.log().open).toBe(2);
  });

  it('rejects broken content', () => {
    const { deps } = fakeDeps();
    expect(() => createTestSelection(deps, { buttons: [{}] })).toThrow(/id/);
    expect(() =>
      createTestSelection(deps, {
        buttons: Array.from({ length: 7 }, (_, i) => ({ id: `b${i}` })),
      }),
    ).toThrow(/six|6/i);
    expect(() => createTestSelection(deps, null)).toThrow();
  });

  it('a button with an item picks it and starts the drag from it', () => {
    const { deps, sent } = fakeDeps();
    const file = createTestSelection(deps, { buttons: [{ id: 'hay', item: 'hay' }] });
    file.open(slot);
    expect(deps.pointer.registerDragStart).toHaveBeenCalledWith(registry.list()[0].el, 'hay');
    expect(registry.list()[0].el.querySelector('.stable-icon-hay')).not.toBeNull();
    click('hay');
    expect(sent).toEqual([{ type: 'pick', item: 'hay' }]);
  });

  it('stops the drag registration and the gestures on close', () => {
    const { deps, gestures } = fakeDeps({ held: 'hay' });
    const off = vi.fn();
    deps.pointer.registerDragStart = vi.fn(() => off);
    const file = createTestSelection(deps, {
      buttons: [{ id: 'hay', item: 'hay', action: { type: 'feed' } }],
    });
    file.open(slot);
    file.close();
    expect(off).toHaveBeenCalledTimes(1);
    gestures.emit('tap', { target: { kind: 'horse', point: POINT } });
    expect(deps.care.run).not.toHaveBeenCalled();
  });

  it('a tap at a target with the chosen item strokes and cares with the answer', () => {
    const { deps, gestures } = fakeDeps({ held: 'curry' });
    const action = { type: 'groom', tool: 'curry', spot: 'neck' };
    const answer = { reaction: 'toolDone', cared: false, newHorses: [] };
    const file = createTestSelection(deps, {
      buttons: [{ id: 'curry', item: 'curry', action, answer, strokes: 3 }],
    });
    file.open(slot);
    gestures.emit('tap', { target: { kind: 'spot', spot: 'neck', point: POINT } });
    expect(deps.ghost.stroke).toHaveBeenCalledTimes(1);
    const [pointFn, options] = deps.ghost.stroke.mock.calls[0];
    expect(pointFn()).toEqual({ x: 10, y: 20, visible: true });
    expect(options).toEqual({ strokes: 3 });
    expect(deps.care.run).toHaveBeenCalledWith(action, 2, POINT, { outcome: answer });
    expect(file.log().gestures).toEqual([{ type: 'tap', kind: 'spot', spot: 'neck' }]);
  });

  it('a tap defaults to one stroke; a tap without a target only goes into the log', () => {
    const { deps, gestures } = fakeDeps({ held: 'hay' });
    const file = createTestSelection(deps, {
      buttons: [{ id: 'hay', item: 'hay', action: { type: 'feed', item: 'hay' } }],
    });
    file.open(slot);
    gestures.emit('tap', { target: null });
    expect(deps.care.run).not.toHaveBeenCalled();
    expect(deps.ghost.stroke).not.toHaveBeenCalled();
    expect(file.log().gestures).toEqual([{ type: 'tap', kind: null, spot: null }]);
    gestures.emit('tap', { target: { kind: 'horse', point: POINT } });
    expect(deps.ghost.stroke.mock.calls[0][1]).toEqual({ strokes: 1 });
  });

  it('a stroke and a drop only care (no symbol stroke of their own)', () => {
    const { deps, gestures } = fakeDeps({ held: 'hay' });
    const file = createTestSelection(deps, {
      buttons: [{ id: 'hay', item: 'hay', action: { type: 'feed' } }],
    });
    file.open(slot);
    gestures.emit('stroke', { target: { kind: 'spot', spot: 'neck', point: POINT } });
    gestures.emit('drop', { target: { kind: 'mouth', point: POINT }, strokes: 0 });
    gestures.emit('cancel', { strokes: 1 });
    expect(deps.ghost.stroke).not.toHaveBeenCalled();
    expect(deps.care.run).toHaveBeenCalledTimes(2);
    expect(file.log().gestures.map((g) => g.type)).toEqual(['stroke', 'drop', 'cancel']);
  });

  it('without an action or with another item chosen it only logs', () => {
    const { deps, gestures, state } = fakeDeps({ held: 'curry' });
    const file = createTestSelection(deps, {
      buttons: [
        { id: 'curry', item: 'curry' },
        { id: 'dandy', item: 'dandy', action: { type: 'groom' } },
      ],
    });
    file.open(slot);
    gestures.emit('tap', { target: { kind: 'spot', spot: 'neck', point: POINT } });
    state.held = 'hand';
    gestures.emit('tap', { target: { kind: 'spot', spot: 'neck', point: POINT } });
    expect(deps.care.run).not.toHaveBeenCalled();
    expect(file.log().gestures).toHaveLength(2);
  });

  it('a content button shows the satisfied reaction and counts its end', () => {
    const { deps } = fakeDeps();
    const file = createTestSelection(deps, { buttons: [{ id: 'content', content: true }] });
    file.open(slot);
    click('content');
    expect(deps.care.content).toHaveBeenCalledTimes(1);
    const [box, { done }] = deps.care.content.mock.calls[0];
    expect(box).toBe(2);
    expect(file.log().contentDone).toBe(0);
    done();
    expect(file.log().contentDone).toBe(1);
  });

  it('a button with an action and no item cares at once', () => {
    const { deps } = fakeDeps();
    const answer = { reaction: 'eats', cared: true, newHorses: [7] };
    const file = createTestSelection(deps, {
      buttons: [{ id: 'give', action: { type: 'feed' }, answer }],
    });
    file.open(slot);
    click('give');
    expect(deps.care.run).toHaveBeenCalledWith({ type: 'feed' }, 2, null, { outcome: answer });
  });

  describe('a run', () => {
    const wash = { id: 'wash', run: 'wash', answer: { reaction: 'washStart', cared: true } };

    it('cares, starts the run and the scene, joins the jet to the water', async () => {
      const { deps, sent, play, jetListeners } = fakeDeps();
      const file = createTestSelection(deps, { buttons: [wash] });
      file.open(slot);
      click('wash');
      expect(deps.care.run).toHaveBeenCalledWith({ type: 'wash' }, 2, null, {
        outcome: wash.answer,
      });
      expect(sent).toEqual([{ type: 'runStart', kind: 'wash' }]);
      expect(play).toHaveBeenCalledWith('wash', 2);
      jetListeners[0]('start');
      jetListeners[0]('end');
      expect(deps.care.waterOn).toHaveBeenCalledTimes(1);
      expect(deps.care.waterOff).toHaveBeenCalledTimes(1);
      play.handle.finish(false);
      await tick();
      expect(sent.at(-1)).toEqual({ type: 'runEnd' });
      expect(deps.care.runEnded).toHaveBeenCalledTimes(1);
      expect(file.log().runs).toEqual([{ kind: 'wash', cancelled: false }]);
    });

    it('a dry walk has no jet', () => {
      const { deps, jetListeners, play } = fakeDeps();
      const file = createTestSelection(deps, { buttons: [{ id: 'walk', run: 'dryWalk' }] });
      file.open(slot);
      click('walk');
      expect(play).toHaveBeenCalledWith('dryWalk', 2);
      expect(jetListeners).toHaveLength(0);
    });

    it('does not send runEnd when the run is already over (back) but still ends it for the care', async () => {
      const { deps, sent, play, state } = fakeDeps();
      const file = createTestSelection(deps, { buttons: [wash] });
      file.open(slot);
      click('wash');
      state.run = null; // "Back" ended the run in the flow
      file.notify({ type: 'cancelRun' });
      expect(play.handle.cancel).toHaveBeenCalledTimes(1);
      play.handle.finish(true);
      await tick();
      expect(sent.filter((e) => e.type === 'runEnd')).toHaveLength(0);
      expect(deps.care.runEnded).toHaveBeenCalledTimes(1);
      expect(file.log().runs).toEqual([{ kind: 'wash', cancelled: true }]);
    });

    it('does not start a second run while one runs; a failing play ends the run again', () => {
      const { deps, sent, play } = fakeDeps();
      const file = createTestSelection(deps, { buttons: [wash] });
      file.open(slot);
      click('wash');
      click('wash');
      expect(play).toHaveBeenCalledTimes(1);
      const failing = fakeDeps();
      failing.play.mockImplementation(() => {
        throw new Error('no horse');
      });
      const error = vi.spyOn(console, 'error').mockImplementation(() => {});
      const other = createTestSelection(failing.deps, { buttons: [wash] });
      const container = h('div');
      document.body.append(container);
      other.open(createButtonSlot(container, createButtonRegistry()));
      container.querySelector('button').click();
      expect(failing.sent.map((e) => e.type)).toEqual(['runStart', 'runEnd']);
      error.mockRestore();
      expect(sent).toHaveLength(1);
    });

    it('endRunOnLost sends back at the loss and tells the care only after the restore', async () => {
      const { deps, sent, play, state } = fakeDeps();
      const file = createTestSelection(deps, { buttons: [wash], endRunOnLost: true });
      file.open(slot);
      click('wash');
      file.notify({ type: 'lost' });
      expect(sent.at(-1)).toEqual({ type: 'back' });
      expect(state.selection).toBeNull();
      file.notify({ type: 'cancelRun' });
      play.handle.finish(true);
      await tick();
      expect(deps.care.runEnded).not.toHaveBeenCalled();
      file.notify({ type: 'restored' });
      expect(deps.care.runEnded).toHaveBeenCalledTimes(1);
      expect(file.log().messages).toEqual(['lost', 'cancelRun', 'restored']);
    });

    it('without endRunOnLost the loss changes nothing', async () => {
      const { deps, sent, play } = fakeDeps();
      const file = createTestSelection(deps, { buttons: [wash], endRunOnLost: false });
      file.open(slot);
      click('wash');
      file.notify({ type: 'lost' });
      expect(sent.filter((e) => e.type === 'back')).toHaveLength(0);
      play.handle.finish(true);
      await tick();
      expect(sent.at(-1)).toEqual({ type: 'runEnd' });
      expect(deps.care.runEnded).not.toHaveBeenCalled();
      file.notify({ type: 'restored' });
      expect(deps.care.runEnded).toHaveBeenCalledTimes(1);
    });
  });

  it('logs every message and returns copies of the log', () => {
    const { deps } = fakeDeps();
    const file = createTestSelection(deps, { buttons: [] });
    for (const type of ['reconciled', 'lost', 'restored']) file.notify({ type });
    const log = file.log();
    expect(log.messages).toEqual(['reconciled', 'lost', 'restored']);
    log.messages.push('x');
    expect(file.log().messages).toHaveLength(3);
  });

  it('dispose cancels a running run and stops everything', () => {
    const { deps, play, gestures } = fakeDeps({ held: 'hay' });
    const file = createTestSelection(deps, {
      buttons: [
        { id: 'wash', run: 'wash' },
        { id: 'hay', item: 'hay', action: { type: 'feed' } },
      ],
    });
    file.open(slot);
    click('wash');
    file.dispose();
    expect(play.handle.cancel).toHaveBeenCalled();
    gestures.emit('tap', { target: { kind: 'horse', point: POINT } });
    expect(deps.care.run).toHaveBeenCalledTimes(1); // only the one of the wash button
  });
});
