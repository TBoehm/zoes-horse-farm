// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  TOOL_SPOTS,
  TOOLS,
  suggestedTool,
  toolDone,
} from '../../../../../domain/stable/grooming.js';
import { freshGrooming } from '../../../../../domain/stable/horse-record.js';
import { TUNING } from '../../../../../domain/sim/tuning.js';
import { createEmitter } from '../../../../../shared/events.js';
import strings from '../../../i18n/stable.js';
import { registerAllStrings } from '../../../i18n/index.js';
import { setLang, t } from '../../../i18n.js';
import { strokeTotalS } from '../drag-ghost.js';
import { createButtonRegistry, createButtonSlot } from '../stable-hud.js';
import { createSelection, hoofAfter, tapStrokes, toolStates } from './groom.js';

const HOOVES = TOOL_SPOTS.hoofPick;
const STROKES = TUNING.stable.strokesPerSpot;

/** The read model of a horse like `service.horseView` makes it (only the fields the file reads). */
function viewOf(grooming) {
  return {
    grooming,
    toolsDone: Object.fromEntries(TOOLS.map((tool) => [tool, toolDone(grooming, tool)])),
    suggestedTool: suggestedTool(grooming),
  };
}

describe('toolStates', () => {
  it('lists the six tools in order; open horse: first tool suggested, none done', () => {
    const states = toolStates(viewOf(freshGrooming()), 'hand');
    expect(states.map((s) => s.tool)).toEqual(TOOLS);
    expect(states.map((s) => s.suggested)).toEqual([true, false, false, false, false, false]);
    expect(states.every((s) => !s.done && !s.chosen)).toBe(true);
  });

  it('a half-done horse: the finished tool is done, the suggestion moves on', () => {
    const grooming = freshGrooming();
    for (const spot of TOOL_SPOTS.curry) grooming.curry[spot] = STROKES;
    const states = toolStates(viewOf(grooming), 'comb');
    expect(states.find((s) => s.tool === 'curry')).toMatchObject({ done: true, suggested: false });
    expect(states.find((s) => s.tool === 'dandy').suggested).toBe(true);
    expect(states.filter((s) => s.suggested)).toHaveLength(1);
    expect(states.find((s) => s.tool === 'comb').chosen).toBe(true);
    expect(states.filter((s) => s.chosen)).toHaveLength(1);
  });

  it('a chosen tool does not take the suggestion: dandy chosen, curry stays the only suggested', () => {
    const states = toolStates(viewOf(freshGrooming()), 'dandy');
    expect(states.filter((s) => s.chosen).map((s) => s.tool)).toEqual(['dandy']);
    expect(states.filter((s) => s.suggested).map((s) => s.tool)).toEqual(['curry']);
  });

  it('a tool with all but one spot done is not done, and stays suggested', () => {
    const grooming = freshGrooming();
    const [last, ...rest] = [...TOOL_SPOTS.curry].reverse();
    for (const spot of rest) grooming.curry[spot] = STROKES;
    expect(grooming.curry[last]).toBe(0);
    const curry = toolStates(viewOf(grooming), 'curry').find((s) => s.tool === 'curry');
    expect(curry).toMatchObject({ done: false, suggested: true });
  });

  it('a clean horse: all tools done, no suggestion', () => {
    const states = toolStates(viewOf(null), 'hand');
    expect(states.every((s) => s.done && !s.suggested && !s.chosen)).toBe(true);
  });

  it('no view (null): nothing done, nothing suggested', () => {
    const states = toolStates(null, 'dandy');
    expect(states.map((s) => s.tool)).toEqual(TOOLS);
    expect(states.every((s) => !s.done && !s.suggested)).toBe(true);
    expect(states.find((s) => s.tool === 'dandy').chosen).toBe(true);
  });
});

describe('tapStrokes', () => {
  it('a fresh spot needs all strokes, a started one the rest, a done or unknown one 1', () => {
    const grooming = freshGrooming();
    expect(tapStrokes(grooming, 'curry', 'croup')).toBe(STROKES);
    grooming.curry.croup = 1;
    expect(tapStrokes(grooming, 'curry', 'croup')).toBe(STROKES - 1);
    grooming.curry.croup = STROKES;
    expect(tapStrokes(grooming, 'curry', 'croup')).toBe(1);
    grooming.curry.croup = STROKES + 4;
    expect(tapStrokes(grooming, 'curry', 'croup')).toBe(1);
    expect(tapStrokes(grooming, 'curry', 'head')).toBe(STROKES);
  });

  it('a clean horse (null) gets one stroke for the answer "already clean"', () => {
    expect(tapStrokes(null, 'sponge', 'head')).toBe(1);
  });

  it('ignores invalid counts', () => {
    expect(tapStrokes({ curry: { croup: 'x' } }, 'curry', 'croup')).toBe(STROKES);
    expect(tapStrokes({}, 'dandy', 'legFL')).toBe(STROKES);
  });
});

describe('hoofAfter', () => {
  it('a hit of the hoof pick on a hoof lifts that hoof (also when another one is raised)', () => {
    for (const spot of HOOVES) {
      expect(hoofAfter(null, { type: 'hit', tool: 'hoofPick', spot })).toBe(spot);
      expect(hoofAfter('hoofHR', { type: 'hit', tool: 'hoofPick', spot })).toBe(spot);
    }
  });

  it('a hit of another tool or on a spot that is no hoof changes nothing', () => {
    expect(hoofAfter('hoofFL', { type: 'hit', tool: 'dandy', spot: 'legFL' })).toBe('hoofFL');
    expect(hoofAfter(null, { type: 'hit', tool: 'hoofPick', spot: 'legFL' })).toBe(null);
    expect(hoofAfter('hoofFL', { type: 'hit', tool: 'hoofPick', spot: 'head' })).toBe('hoofFL');
  });

  it('another tool and closing the selection put the hoof down', () => {
    expect(hoofAfter('hoofFL', { type: 'tool', held: 'dandy' })).toBe(null);
    expect(hoofAfter('hoofFL', { type: 'tool', held: 'hand' })).toBe(null);
    expect(hoofAfter('hoofFL', { type: 'tool', held: 'hoofPick' })).toBe('hoofFL');
    expect(hoofAfter('hoofFL', { type: 'close' })).toBe(null);
    expect(hoofAfter(null, { type: 'close' })).toBe(null);
  });

  it('other events (down, drop, cancel, unknown) keep the hoof', () => {
    for (const type of ['down', 'drop', 'cancel', 'other']) {
      expect(hoofAfter('hoofHL', { type })).toBe('hoofHL');
    }
    expect(hoofAfter('hoofHL', null)).toBe('hoofHL');
    expect(hoofAfter('hoofHL', undefined)).toBe('hoofHL');
  });
});

// The duration of the whole grooming (R19): the assumptions are named, the numbers are the rule.
describe('duration of the grooming', () => {
  const DRAG_STROKE_S = 2; // one stroke by dragging with the finger over a spot
  const TOOL_CHANGE_S = 2; // choosing the next tool
  const TAP_S = 1; // aiming and tapping one spot
  const PAIRS = TOOLS.flatMap((tool) => TOOL_SPOTS[tool].map((spot) => ({ tool, spot })));

  it('has 17 tool-spot pairs', () => {
    expect(PAIRS).toHaveLength(17);
  });

  it('dragging takes at most 120 seconds', () => {
    const total = PAIRS.length * STROKES * DRAG_STROKE_S + TOOLS.length * TOOL_CHANGE_S;
    expect(total).toBeLessThanOrEqual(120);
  });

  it('tapping takes at most 60 seconds, the strokes of the game included', () => {
    const grooming = freshGrooming();
    const game = (pair) =>
      strokeTotalS({
        legS: TUNING.stable.autoStrokeS,
        strokes: tapStrokes(grooming, pair.tool, pair.spot),
      });
    const total =
      PAIRS.reduce((sum, pair) => sum + TAP_S + game(pair), 0) + TOOLS.length * TOOL_CHANGE_S;
    expect(total).toBeLessThanOrEqual(60);
  });
});

describe('texts', () => {
  it('has a name of each tool in German and English, different and without "!"', () => {
    for (const tool of TOOLS) {
      const key = `stable.item.${tool}`;
      const de = strings.de[key];
      const en = strings.en[key];
      expect(typeof de, key).toBe('string');
      expect(typeof en, key).toBe('string');
      expect(de).not.toBe('');
      expect(en).not.toBe('');
      expect(de).not.toBe(en);
      expect(de).not.toContain('!');
      expect(en).not.toContain('!');
    }
  });
});

// --- the file with a stand-in for the screen ------------------------------------------------------

/** A stable horse of the scene: remembers the fields of setCare (like stable-horses.js does). */
function fakeStableHorse() {
  const horse = {
    kept: { head: null, eating: false, hoof: null },
    calls: [],
    setCare(care = {}) {
      horse.calls.push({ ...care });
      for (const key of ['head', 'eating', 'hoof']) {
        if (care[key] !== undefined) horse.kept[key] = care[key];
      }
    },
    /** The reconcile of the screen sets head and eating only. */
    reconcile() {
      horse.kept.head = null;
      horse.kept.eating = false;
    },
  };
  return horse;
}

function makeEnv({ box = 1, grooming = freshGrooming(), held = 'hand' } = {}) {
  const env = { box, held, view: viewOf(grooming) };
  env.state = { view: 'close', box, selection: 'groom', held, run: null };
  env.stableHorse = fakeStableHorse();
  env.pointerEmitter = createEmitter();
  env.gestureEmitter = createEmitter();
  env.dragStarts = new Map();
  env.dragOffs = [];
  env.care = { run: vi.fn(), cancel: vi.fn() };
  env.ghost = { stroke: vi.fn(), cancel: vi.fn() };
  env.flow = {
    state: () => env.state,
    send: vi.fn((event) => {
      if (event.type === 'pick') env.state = { ...env.state, held: event.item };
    }),
  };
  env.scene = {
    horse: vi.fn((b) => (b === env.box() ? env.stableHorse : null)),
    project: vi.fn((point) => ({ x: point.x, y: point.y, visible: true })),
  };
  env.box = () => box;
  env.horse = () => env.view;
  env.pointer = {
    on: (type, fn) => env.pointerEmitter.on(type, fn),
    registerDragStart: vi.fn((el, item) => {
      env.dragStarts.set(item, el);
      const off = vi.fn();
      env.dragOffs.push(off);
      return off;
    }),
  };
  env.gesture = { on: (type, fn) => env.gestureEmitter.on(type, fn) };
  env.t = (key) => key;
  return env;
}

describe('createSelection', () => {
  let env;
  let selection;
  let slot;
  let registry;
  let container;

  const depsOf = (e) => ({
    box: e.box,
    horse: e.horse,
    flow: e.flow,
    scene: e.scene,
    care: e.care,
    pointer: e.pointer,
    gesture: e.gesture,
    ghost: e.ghost,
    t: e.t,
  });
  const button = (tool) => container.querySelector(`[data-stable-button="${tool}"]`);
  const hit = (spot, extra = {}) => ({ kind: 'spot', spot, point: { x: 3, y: 4, z: 5 }, ...extra });
  const choose = (tool) => {
    env.state = { ...env.state, held: tool };
    env.gestureEmitter.emit('cancel', { strokes: 0 });
  };

  beforeEach(() => {
    registerAllStrings();
    setLang('de');
    container = document.createElement('div');
    registry = createButtonRegistry();
    slot = createButtonSlot(container, registry);
    env = makeEnv();
    selection = createSelection(depsOf(env));
  });

  it('has the fixed interface and reports content', () => {
    expect(selection.available).toBe(true);
    for (const method of ['open', 'close', 'notify', 'dispose']) {
      expect(typeof selection[method], method).toBe('function');
    }
  });

  it('open: six buttons in the order of the tools with symbol, label and attributes', () => {
    selection.open(slot);
    const buttons = [...container.querySelectorAll('[data-stable-button]')];
    expect(buttons.map((b) => b.dataset.stableButton)).toEqual(TOOLS);
    for (const tool of TOOLS) {
      const el = button(tool);
      expect(el.querySelector('.stable-icon'), tool).not.toBeNull();
      expect(el.textContent).toBe(t(`stable.item.${tool}`));
      expect(el.textContent).not.toBe('');
      expect(el.getAttribute('aria-pressed')).toBe('false');
      expect(el.getAttribute('aria-disabled')).toBe('false');
      expect(el.classList.contains('stable-btn-plain')).toBe(true);
      expect(env.dragStarts.get(tool)).toBe(el);
    }
    expect(button('curry').dataset.suggested).toBe('true');
    expect(button('dandy').dataset.suggested).toBe('false');
    expect(buttons.every((b) => b.dataset.done === 'false')).toBe(true);
  });

  it('open chooses nothing', () => {
    selection.open(slot);
    expect(env.flow.send).not.toHaveBeenCalled();
    expect(container.querySelector('[aria-pressed="true"]')).toBeNull();
  });

  it('a tap on a button sends pick, ends a stroke of the game and marks the tool', () => {
    selection.open(slot);
    button('sponge').click();
    expect(env.flow.send).toHaveBeenCalledWith({ type: 'pick', item: 'sponge' });
    expect(env.ghost.cancel).toHaveBeenCalled();
    expect(button('sponge').getAttribute('aria-pressed')).toBe('true');
    expect(container.querySelectorAll('[aria-pressed="true"]')).toHaveLength(1);
  });

  it('the label stays the same whatever the state (WAI-ARIA toggle)', () => {
    selection.open(slot);
    const before = button('sponge').textContent;
    button('sponge').click();
    expect(button('sponge').textContent).toBe(before);
  });

  it('close ends the registrations, a stroke of the game and the gestures', () => {
    selection.open(slot);
    env.ghost.cancel.mockClear();
    selection.close();
    expect(env.dragOffs).toHaveLength(6);
    for (const off of env.dragOffs) expect(off).toHaveBeenCalledTimes(1);
    expect(env.ghost.cancel).toHaveBeenCalled();
    choose('curry');
    env.gestureEmitter.emit('stroke', { target: hit('croup') });
    expect(env.care.run).not.toHaveBeenCalled();
  });

  it('reconciled refreshes the marks from the read model', () => {
    selection.open(slot);
    const grooming = freshGrooming();
    for (const spot of TOOL_SPOTS.curry) grooming.curry[spot] = STROKES;
    env.view = viewOf(grooming);
    selection.notify({ type: 'reconciled' });
    expect(button('curry').dataset.done).toBe('true');
    expect(button('curry').dataset.suggested).toBe('false');
    expect(button('dandy').dataset.suggested).toBe('true');
  });

  it('a press on a button of a tool in the picture surface ends a stroke of the game', () => {
    selection.open(slot);
    env.ghost.cancel.mockClear();
    env.pointerEmitter.emit('down', { x: 1, y: 1 });
    expect(env.ghost.cancel).not.toHaveBeenCalled();
    env.pointerEmitter.emit('down', { button: 'comb', x: 1, y: 1 });
    expect(env.ghost.cancel).toHaveBeenCalledTimes(1);
  });

  it('a pick that the screen has made (down with a button) updates the marks', () => {
    selection.open(slot);
    env.state = { ...env.state, held: 'body' };
    env.pointerEmitter.emit('down', { button: 'body', x: 1, y: 1 });
    expect(button('body').getAttribute('aria-pressed')).toBe('true');
  });

  it('a change of the held tool ends a stroke of the game, also without a button press', () => {
    selection.open(slot);
    env.ghost.cancel.mockClear();
    choose('dandy');
    expect(env.ghost.cancel).toHaveBeenCalledTimes(1);
    env.gestureEmitter.emit('cancel', { strokes: 0 });
    expect(env.ghost.cancel).toHaveBeenCalledTimes(1);
  });

  describe('strokes and taps', () => {
    beforeEach(() => {
      selection.open(slot);
      choose('curry');
    });

    it('a stroke on a spot is one care action at the point of the hit', () => {
      env.gestureEmitter.emit('stroke', { target: hit('croup') });
      expect(env.care.run).toHaveBeenCalledTimes(1);
      expect(env.care.run).toHaveBeenCalledWith(
        { type: 'groomStroke', tool: 'curry', spot: 'croup' },
        1,
        { x: 3, y: 4, z: 5 },
      );
      expect(env.ghost.stroke).not.toHaveBeenCalled();
    });

    it('a stroke counts although the care is busy (it is not asked)', () => {
      env.care.busy = true;
      env.gestureEmitter.emit('stroke', { target: hit('croup') });
      env.gestureEmitter.emit('stroke', { target: hit('croup') });
      expect(env.care.run).toHaveBeenCalledTimes(2);
    });

    it('a tap lets the symbol stroke the open strokes and does the spot at once', () => {
      const grooming = freshGrooming();
      grooming.curry.croup = 1;
      env.view = viewOf(grooming);
      env.gestureEmitter.emit('tap', { target: hit('croup') });
      expect(env.ghost.stroke).toHaveBeenCalledTimes(1);
      const [point, options] = env.ghost.stroke.mock.calls[0];
      expect(options).toEqual({ strokes: STROKES - 1 });
      expect(point()).toEqual({ x: 3, y: 4, visible: true });
      expect(env.scene.project).toHaveBeenCalledWith({ x: 3, y: 4, z: 5 });
      expect(env.care.run).toHaveBeenCalledWith(
        { type: 'groomSpot', tool: 'curry', spot: 'croup' },
        1,
        { x: 3, y: 4, z: 5 },
      );
    });

    it('a tap or a stroke does not pick: the tool stays chosen, no event goes to the flow', () => {
      env.gestureEmitter.emit('tap', { target: hit('croup') });
      env.gestureEmitter.emit('stroke', { target: hit('croup') });
      expect(env.flow.send).not.toHaveBeenCalled();
      expect(env.state.held).toBe('curry');
    });

    it('a second tap while the symbol still strokes does the second spot at once and restarts the symbol there', () => {
      env.care.busy = true;
      env.ghost.busy = true;
      const second = { x: 9, y: 8, z: 7 };
      env.gestureEmitter.emit('tap', { target: hit('croup') });
      env.gestureEmitter.emit('tap', { target: hit('neckShoulder', { point: second }) });
      expect(env.care.run).toHaveBeenCalledTimes(2);
      expect(env.care.run.mock.calls.map(([action]) => action.spot)).toEqual([
        'croup',
        'neckShoulder',
      ]);
      expect(env.ghost.stroke).toHaveBeenCalledTimes(2);
      expect(env.ghost.stroke.mock.calls[1][0]()).toEqual({ x: 9, y: 8, visible: true });
    });

    it('the strokes are read before the care changes the read model', () => {
      env.care.run.mockImplementation(() => {
        const next = freshGrooming();
        next.curry.croup = STROKES;
        env.view = viewOf(next);
      });
      env.gestureEmitter.emit('tap', { target: hit('croup') });
      expect(env.ghost.stroke.mock.calls[0][1]).toEqual({ strokes: STROKES });
    });

    it('a tap on a clean horse strokes once', () => {
      env.view = viewOf(null);
      env.gestureEmitter.emit('tap', { target: hit('croup') });
      expect(env.ghost.stroke.mock.calls[0][1]).toEqual({ strokes: 1 });
      expect(env.care.run).toHaveBeenCalledTimes(1);
    });

    it('no target, another kind of target or no point does nothing', () => {
      for (const type of ['stroke', 'tap']) {
        env.gestureEmitter.emit(type, { target: null });
        env.gestureEmitter.emit(type, {});
        env.gestureEmitter.emit(type, { target: { kind: 'horse', point: { x: 1, y: 1, z: 1 } } });
        env.gestureEmitter.emit(type, { target: { kind: 'spot', spot: 'croup' } });
        env.gestureEmitter.emit(type, { target: { kind: 'spot', point: { x: 1, y: 1, z: 1 } } });
      }
      expect(env.care.run).not.toHaveBeenCalled();
      expect(env.ghost.stroke).not.toHaveBeenCalled();
    });

    it('a drop and a cancel do nothing', () => {
      env.gestureEmitter.emit('drop', { target: hit('croup'), strokes: 3 });
      env.gestureEmitter.emit('cancel', { strokes: 1 });
      expect(env.care.run).not.toHaveBeenCalled();
      expect(env.ghost.stroke).not.toHaveBeenCalled();
    });

    it('without a tool (the hand is held) nothing is done', () => {
      choose('hand');
      env.gestureEmitter.emit('stroke', { target: hit('croup') });
      env.gestureEmitter.emit('tap', { target: hit('croup') });
      expect(env.care.run).not.toHaveBeenCalled();
    });

    it('the marks follow the result of the care after a tap', () => {
      env.care.run.mockImplementation(() => {
        const next = freshGrooming();
        for (const spot of TOOL_SPOTS.curry) next.curry[spot] = STROKES;
        env.view = viewOf(next);
      });
      env.gestureEmitter.emit('tap', { target: hit('croup') });
      expect(button('curry').dataset.done).toBe('true');
      expect(button('dandy').dataset.suggested).toBe('true');
    });

    it('a spot that does not move keeps the world point of the hit', () => {
      env.gestureEmitter.emit('tap', { target: hit('croup') });
      const [point] = env.ghost.stroke.mock.calls[0];
      env.scene.project.mockClear();
      point();
      expect(env.scene.project).toHaveBeenCalledWith({ x: 3, y: 4, z: 5 });
    });

    it('the symbol on a hoof follows the spot of the hoof, the world point is the fallback', () => {
      choose('hoofPick');
      env.scene.spotPoints = vi.fn(() => ({ hoofFL: { x: 9, y: 8, z: 7 } }));
      env.gestureEmitter.emit('tap', { target: hit('hoofFL') });
      const [point] = env.ghost.stroke.mock.calls[0];
      env.scene.project.mockClear();
      point();
      expect(env.scene.spotPoints).toHaveBeenCalledWith(1);
      expect(env.scene.project).toHaveBeenCalledWith({ x: 9, y: 8, z: 7 });
      env.scene.spotPoints = vi.fn(() => ({ hoofFL: null }));
      env.scene.project.mockClear();
      for (let i = 0; i < 4; i++) point(); // the hoof is searched again only every few calls
      expect(env.scene.project).toHaveBeenLastCalledWith({ x: 3, y: 4, z: 5 });
    });

    it('does not search the points of all spots on every call of the getter', () => {
      choose('hoofPick');
      env.scene.spotPoints = vi.fn(() => ({ hoofFL: { x: 9, y: 8, z: 7 } }));
      env.gestureEmitter.emit('tap', { target: hit('hoofFL') });
      const [point] = env.ghost.stroke.mock.calls[0];
      for (let i = 0; i < 8; i++) point();
      expect(env.scene.spotPoints.mock.calls.length).toBeLessThanOrEqual(3);
    });
  });

  describe('one wipe on a hoof', () => {
    const hoofCalls = () => env.stableHorse.calls.filter((c) => 'hoof' in c);
    const wipeOn = (spot) => env.gestureEmitter.emit('stroke', { target: hit(spot) });
    const drop = () => env.gestureEmitter.emit('drop', { strokes: 2 });

    beforeEach(() => {
      selection.open(slot);
      choose('hoofPick');
    });

    it('does not lift the hoof under the finger while the wipe runs, it lifts at the drop', () => {
      wipeOn('hoofFL');
      wipeOn('hoofFL');
      expect(env.care.run).toHaveBeenCalledTimes(2);
      expect(hoofCalls()).toEqual([]);
      drop();
      expect(hoofCalls()).toEqual([{ hoof: 'hoofFL' }]);
    });

    it('lifts the hoof of the last stroke, and a cancel lifts nothing', () => {
      wipeOn('hoofFL');
      wipeOn('hoofHR');
      drop();
      expect(env.stableHorse.kept.hoof).toBe('hoofHR');
      env.gestureEmitter.emit('stroke', { target: hit('hoofFR') });
      env.gestureEmitter.emit('cancel', { strokes: 1 });
      env.gestureEmitter.emit('drop', { strokes: 0 });
      expect(env.stableHorse.kept.hoof).toBe('hoofHR');
    });

    it('a wipe whose drop never arrives lifts nothing in a later wipe (lost, run, new press)', () => {
      for (const end of [
        () => selection.notify({ type: 'lost' }),
        () => selection.notify({ type: 'cancelRun' }),
        () => env.pointerEmitter.emit('down', { x: 1, y: 1 }),
      ]) {
        env.stableHorse.calls.length = 0;
        wipeOn('hoofFL');
        end();
        wipeOn('croup');
        drop();
        expect(hoofCalls()).toEqual([]);
      }
    });

    it('a stroke on another spot lifts no hoof, a tap on a hoof lifts it at once', () => {
      wipeOn('croup');
      drop();
      expect(hoofCalls()).toEqual([]);
      env.gestureEmitter.emit('tap', { target: hit('hoofFL') });
      expect(env.stableHorse.kept.hoof).toBe('hoofFL');
    });
  });

  describe('the hoof', () => {
    const raisedCalls = () => env.stableHorse.calls.filter((c) => 'hoof' in c);

    beforeEach(() => {
      selection.open(slot);
      choose('hoofPick');
    });

    it('a wipe on a hoof raises it when it ends, only the field hoof is set', () => {
      env.gestureEmitter.emit('stroke', { target: hit('hoofFL') });
      env.gestureEmitter.emit('drop', { strokes: 1 });
      expect(env.stableHorse.calls).toEqual([{ hoof: 'hoofFL' }]);
      expect(env.stableHorse.kept.hoof).toBe('hoofFL');
    });

    it('a tap on a hoof raises it', () => {
      env.gestureEmitter.emit('tap', { target: hit('hoofHR') });
      expect(env.stableHorse.kept.hoof).toBe('hoofHR');
    });

    it('sets the value only when it changes', () => {
      env.gestureEmitter.emit('stroke', { target: hit('hoofFL') });
      env.gestureEmitter.emit('stroke', { target: hit('hoofFL') });
      env.gestureEmitter.emit('tap', { target: hit('hoofFL') });
      expect(raisedCalls()).toHaveLength(1);
    });

    it('keeps the hoof over strokes, a drop and reconciled (the reconcile sets other fields)', () => {
      env.gestureEmitter.emit('stroke', { target: hit('hoofFL') });
      env.gestureEmitter.emit('drop', { target: hit('hoofFL'), strokes: 3 });
      env.stableHorse.reconcile();
      selection.notify({ type: 'reconciled' });
      selection.notify({ type: 'lost' });
      selection.notify({ type: 'restored' });
      expect(env.stableHorse.kept.hoof).toBe('hoofFL');
      expect(raisedCalls()).toHaveLength(1);
    });

    it('another hoof replaces the raised one', () => {
      env.gestureEmitter.emit('tap', { target: hit('hoofFL') });
      env.gestureEmitter.emit('tap', { target: hit('hoofHR') });
      expect(env.stableHorse.kept.hoof).toBe('hoofHR');
      expect(raisedCalls().map((c) => c.hoof)).toEqual(['hoofFL', 'hoofHR']);
    });

    it('another tool puts the hoof down', () => {
      env.gestureEmitter.emit('tap', { target: hit('hoofFL') });
      choose('dandy');
      expect(env.stableHorse.kept.hoof).toBe(null);
    });

    it('a tool button tap puts the hoof down', () => {
      env.gestureEmitter.emit('tap', { target: hit('hoofFL') });
      button('comb').click();
      expect(env.stableHorse.kept.hoof).toBe(null);
    });

    it('choosing the hoof pick again keeps the hoof', () => {
      env.gestureEmitter.emit('tap', { target: hit('hoofFL') });
      button('hoofPick').click();
      expect(env.stableHorse.kept.hoof).toBe('hoofFL');
    });

    it('close puts the hoof down, a second close does nothing more', () => {
      env.gestureEmitter.emit('tap', { target: hit('hoofFL') });
      expect(env.stableHorse.kept.hoof, 'raised first').toBe('hoofFL');
      selection.close();
      expect(env.stableHorse.kept.hoof).toBe(null);
      const before = raisedCalls().length;
      selection.close();
      selection.dispose();
      expect(raisedCalls()).toHaveLength(before);
    });

    it('dispose of an open selection puts the hoof down', () => {
      env.gestureEmitter.emit('tap', { target: hit('hoofFL') });
      expect(env.stableHorse.kept.hoof, 'raised first').toBe('hoofFL');
      selection.dispose();
      expect(env.stableHorse.kept.hoof).toBe(null);
    });

    it('a horse that is not there (null) does not break', () => {
      env.scene.horse.mockReturnValue(null);
      expect(() => env.gestureEmitter.emit('stroke', { target: hit('hoofFL') })).not.toThrow();
      expect(() => selection.close()).not.toThrow();
    });

    it('another tool on a hoof spot never raises it', () => {
      choose('dandy');
      env.gestureEmitter.emit('stroke', { target: hit('hoofFL') });
      expect(raisedCalls()).toHaveLength(0);
    });
  });

  describe('the hint after "this spot is already clean" (STA-031)', () => {
    const CENTRE = { x: 0, z: -2.35 };
    const clean = () => ({ reaction: 'spotClean', cared: false });
    const setup = ({ open, points, spots }) => {
      env.hint = { show: vi.fn(), clear: vi.fn() };
      env.view = { ...viewOf(freshGrooming()), openSpots: { curry: open } };
      env.scene.orbitYaw = vi.fn(() => 0);
      env.scene.orbitSpots = vi.fn(() => ({ centre: CENTRE, spots }));
      env.scene.spotPoints = vi.fn(() => points);
      env.care.run.mockReturnValue(clean());
      selection.close();
      slot.clear();
      selection = createSelection({ ...depsOf(env), hint: env.hint });
      selection.open(slot);
      choose('curry');
    };
    const stroke = () => env.gestureEmitter.emit('stroke', { target: hit('croup') });

    it('shows the open spot that is in view, the nearest one to the spot just worked on', () => {
      setup({
        open: ['legHR', 'barrel'],
        points: { legHR: { x: 80, y: 90, z: 0 }, barrel: { x: 10, y: 10, z: 0 } },
        spots: { legHR: { x: 1, y: 0.5, z: -2.0 }, barrel: { x: 0, y: 1, z: -2.0 } },
      });
      stroke();
      expect(env.hint.show).toHaveBeenCalledWith({ spot: 'barrel', point: { x: 10, y: 10, z: 0 } });
    });

    it('points at the left button when the open spot is behind the horse to the left', () => {
      setup({
        open: ['legFL'],
        points: { legFL: null },
        spots: { legFL: { x: 1.2, y: 0.5, z: -2.35 } }, // the tail side: yaw about pi / 2
      });
      stroke();
      expect(env.hint.show).toHaveBeenCalledWith({ dir: -1 });
    });

    it('points at the right button when the open spot is on the other side the other way', () => {
      setup({
        open: ['legFR'],
        points: { legFR: null },
        spots: { legFR: { x: -1.2, y: 0.5, z: -2.35 } }, // the head side: yaw about -pi / 2
      });
      stroke();
      expect(env.hint.show).toHaveBeenCalledWith({ dir: 1 });
    });

    it('gives no hint for any other answer, and none when the tool has no open spot', () => {
      setup({ open: ['legFR'], points: { legFR: null }, spots: { legFR: { x: 1, y: 1, z: -3 } } });
      env.care.run.mockReturnValue({ reaction: 'groomed', cared: false });
      stroke();
      env.care.run.mockReturnValue({ reaction: 'toolClean', cared: false });
      stroke();
      env.care.run.mockReturnValue(undefined);
      stroke();
      expect(env.hint.show).not.toHaveBeenCalled();
      setup({ open: [], points: {}, spots: {} });
      stroke();
      expect(env.hint.show).not.toHaveBeenCalled();
    });

    it('takes a hint that still shows away at every other reaction, for a stroke and for a tap', () => {
      setup({ open: ['legFR'], points: { legFR: null }, spots: { legFR: { x: 1, y: 1, z: -3 } } });
      stroke();
      expect(env.hint.clear).not.toHaveBeenCalled();
      for (const reaction of ['groomed', 'toolClean', 'alreadyClean']) {
        env.hint.clear.mockClear();
        env.care.run.mockReturnValue({ reaction, cared: false });
        stroke();
        expect(env.hint.clear, `stroke ${reaction}`).toHaveBeenCalledTimes(1);
        env.hint.clear.mockClear();
        env.gestureEmitter.emit('tap', { target: hit('croup') });
        expect(env.hint.clear, `tap ${reaction}`).toHaveBeenCalledTimes(1);
      }
    });

    it('works without a hint place (the stand-in screens of other tests)', () => {
      selection.close();
      slot.clear();
      selection = createSelection(depsOf(env));
      selection.open(slot);
      choose('curry');
      env.care.run.mockReturnValue(clean());
      expect(() => stroke()).not.toThrow();
    });

    it('closing the selection takes the hint away', () => {
      setup({ open: ['legFR'], points: { legFR: null }, spots: { legFR: { x: 1, y: 1, z: -3 } } });
      selection.close();
      expect(env.hint.clear).toHaveBeenCalled();
    });
  });

  it('notify while closed and unknown messages do not throw', () => {
    for (const type of ['lost', 'restored', 'reconciled', 'cancelRun', 'other']) {
      expect(() => selection.notify({ type })).not.toThrow();
    }
  });
});
