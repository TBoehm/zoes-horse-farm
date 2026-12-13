import { describe, expect, it } from 'vitest';
import { enterStable, reduceStable, SELECTION_ITEMS } from './stable-flow.js';
import { TOOLS } from '../domain/stable/grooming.js';
import { seededRng } from '../../tests/support/test-ports.js';

const deepFreeze = (value) => {
  if (value && typeof value === 'object' && !Object.isFrozen(value)) {
    Object.freeze(value);
    Object.values(value).forEach(deepFreeze);
  }
  return value;
};
const facts = (over = {}) =>
  deepFreeze({ occupied: [1, 3, 7], selectedBox: 3, pending: [], helpSeen: true, ...over });
const ev = (type, extra = {}) => deepFreeze({ type, ...extra });

/** Applies events one after another and collects every effect (including the start effects). */
function play(start, f, ...events) {
  let current = start;
  const all = [...start.effects];
  for (const event of events) {
    current = reduceStable(deepFreeze(current.state), event, f);
    all.push(...current.effects);
  }
  return { ...current, all };
}
const enter = (entry, f, ...events) => play(enterStable({ entry }, f), f, ...events);
const shape = (s) => ({
  view: s.view,
  box: s.box,
  selection: s.selection,
  held: s.held,
  run: s.run,
});
const at = (view, box, extra = {}) => ({
  view,
  box,
  selection: null,
  held: 'hand',
  run: null,
  ...extra,
});
const normal = (view, box, extra = {}) => ({
  view,
  box,
  queue: [],
  selection: null,
  held: 'hand',
  run: null,
  feed: null,
  mode: null,
  tack: null,
  editorMode: 'edit',
  helpReturn: null,
  bring: null,
  ...extra,
});
const expectInert = (result, f, events, label = '') => {
  for (const event of events) {
    const next = reduceStable(result.state, event, f);
    expect(next.state, `${label} ${JSON.stringify(event)} keeps the state`).toBe(result.state);
    expect(next.effects, `${label} ${JSON.stringify(event)} has no effects`).toEqual([]);
  }
};
const inClose = (f, ...events) => enter('toStable', f, ...events);
const inSelection = (selection, f = facts(), ...more) =>
  inClose(f, ev('open', { selection }), ...more);

describe('SELECTION_ITEMS', () => {
  it('lists the items of the four selections', () => {
    expect(SELECTION_ITEMS.feed).toEqual(['hay', 'water', 'treat', 'carrot', 'apple']);
    expect(SELECTION_ITEMS.box).toEqual(['fork', 'straw']);
    expect(SELECTION_ITEMS.afterRide).toEqual(['dryWalk', 'wash', 'blanket']);
    expect(SELECTION_ITEMS.groom).toBe(TOOLS);
  });

  it('is frozen, including its lists', () => {
    expect(Object.isFrozen(SELECTION_ITEMS)).toBe(true);
    for (const list of Object.values(SELECTION_ITEMS)) expect(Object.isFrozen(list)).toBe(true);
  });
});

describe('enterStable target', () => {
  it('menu leads to the aisle in front of the selected horse', () => {
    expect(enterStable({ entry: 'menu' }, facts())).toEqual({
      state: normal('aisle', 3),
      effects: [],
    });
  });

  it('toStable and courseBack lead to the close view of the selected horse', () => {
    for (const entry of ['toStable', 'courseBack']) {
      expect(enterStable({ entry }, facts({ selectedBox: 7 }))).toEqual({
        state: normal('close', 7),
        effects: [],
      });
    }
  });

  it('a missing or unknown entry counts as menu', () => {
    for (const arg of [undefined, {}, { entry: 'bogus' }, { entry: null }]) {
      expect(enterStable(arg, facts()).state).toEqual(normal('aisle', 3));
    }
  });

  it('does not modify its input and gives a fresh effects array per call', () => {
    const f = facts({ helpSeen: false, pending: [5, 2] });
    const a = enterStable(deepFreeze({ entry: 'menu' }), f);
    const b = enterStable({ entry: 'menu' }, f);
    expect(a).toEqual(b);
    expect(a.effects).not.toBe(b.effects);
    expect(f.pending).toEqual([5, 2]);
  });
});

describe('entry sequence', () => {
  it('help comes first for every entry, also with pending move-ins', () => {
    for (const entry of ['menu', 'toStable', 'courseBack']) {
      const r = enter(entry, facts({ helpSeen: false, pending: [2] }));
      expect(r.state.view).toBe('help');
      expect(r.state.box).toBe(3);
      expect(r.effects).toEqual([]);
    }
  });

  it('helpDone marks the help as seen and continues with the next step', () => {
    const r = enter('menu', facts({ helpSeen: false }), ev('helpDone'));
    expect(r.effects).toEqual([{ type: 'markHelpSeen' }]);
    expect(shape(r.state)).toEqual(at('aisle', 3));
  });

  it('helpDone before a move-in yields markHelpSeen then moveIn', () => {
    const r = enter('toStable', facts({ helpSeen: false, pending: [2] }), ev('helpDone'));
    expect(r.effects).toEqual([{ type: 'markHelpSeen' }, { type: 'moveIn', box: 2 }]);
  });

  it('move-ins run in ascending order, each followed by the editor', () => {
    const f = facts({ helpSeen: false, pending: [5, 2] });
    const r1 = enter('menu', f, ev('helpDone'));
    expect([r1.state.view, r1.state.box]).toEqual(['moveIn', 2]);
    const r2 = play(r1, f, ev('moveInDone'));
    expect([r2.state.view, r2.state.box, r2.state.editorMode]).toEqual([
      'editor',
      2,
      'afterMoveIn',
    ]);
    expect(r2.effects).toEqual([]);
    const r3 = play(r2, f, ev('editorDone'));
    expect([r3.state.view, r3.state.box]).toEqual(['moveIn', 5]);
  });

  it('the moveIn effect is created on entering the step, at all three entries', () => {
    for (const entry of ['menu', 'toStable', 'courseBack']) {
      expect(enterStable({ entry }, facts({ pending: [4] })).effects).toEqual([
        { type: 'moveIn', box: 4 },
      ]);
    }
  });

  it('all effects of two move-ins are moveIn(2) and moveIn(5), the second after editorDone', () => {
    const f = facts({ pending: [2, 5] });
    const start = enterStable({ entry: 'menu' }, f);
    const afterFirst = play(start, f, ev('moveInDone'));
    expect(afterFirst.all).toEqual([{ type: 'moveIn', box: 2 }]);
    const done = play(afterFirst, f, ev('editorDone'));
    expect([...afterFirst.all, ...done.all]).toEqual([
      { type: 'moveIn', box: 2 },
      { type: 'moveIn', box: 5 },
    ]);
  });

  it('graphics loss during a move-in arrives as moveInDone and counts as finished', () => {
    const f = facts({ pending: [4] });
    const r = enter('menu', f, ev('moveInDone'));
    expect(r.state.view).toBe('editor');
    expect(r.state.editorMode).toBe('afterMoveIn');
    expect(r.effects).toEqual([]);
  });

  it('back in the editor after a move-in works like editorDone', () => {
    const f = facts({ pending: [2, 5] });
    const viaBack = enter('menu', f, ev('moveInDone'), ev('back'));
    const viaDone = enter('menu', f, ev('moveInDone'), ev('editorDone'));
    expect(viaBack.state).toEqual(viaDone.state);
    expect(viaBack.all).toEqual(viaDone.all);
  });

  it('the goal after the move-ins is the entry target, never the move-in box', () => {
    const f = facts({ pending: [5], selectedBox: 3 });
    expect(shape(enter('menu', f, ev('moveInDone'), ev('editorDone')).state)).toEqual(
      at('aisle', 3),
    );
    expect(shape(enter('toStable', f, ev('moveInDone'), ev('editorDone')).state)).toEqual(
      at('close', 3),
    );
    expect(shape(enter('courseBack', f, ev('moveInDone'), ev('back')).state)).toEqual(
      at('close', 3),
    );
  });

  it('plays the whole sequence help, moveIn 2, editor 2, moveIn 5, editor 5, aisle', () => {
    const f = facts({ helpSeen: false, pending: [5, 2] });
    const r = enter(
      'menu',
      f,
      ev('helpDone'),
      ev('moveInDone'),
      ev('editorDone'),
      ev('moveInDone'),
      ev('editorDone'),
    );
    expect(r.state).toEqual(normal('aisle', 3));
    expect(r.all).toEqual([
      { type: 'markHelpSeen' },
      { type: 'moveIn', box: 2 },
      { type: 'moveIn', box: 5 },
    ]);
  });

  it('a started sequence stays fixed when the facts change later', () => {
    const f = facts({ pending: [2] });
    const start = enterStable({ entry: 'menu' }, f);
    const r = play(start, facts({ pending: [2, 6] }), ev('moveInDone'), ev('editorDone'));
    expect(r.state).toEqual(normal('aisle', 3));
    expect(r.all).toEqual([{ type: 'moveIn', box: 2 }]);
  });
});

describe('aisle', () => {
  const aisle = (box = 3, f = facts()) => ({ state: normal('aisle', box), f });

  it('arrow moves to the neighbour box in both directions, also to free boxes', () => {
    const f = facts();
    for (let box = 1; box <= 8; box += 1) {
      for (const dir of [-1, 1]) {
        const r = reduceStable(normal('aisle', box), ev('arrow', { dir }), f);
        const target = box + dir;
        if (target < 1 || target > 8) {
          expect(r.state).toEqual(normal('aisle', box));
        } else {
          expect(r.state).toEqual(normal('aisle', target));
        }
        expect(r.effects).toEqual([]);
      }
    }
  });

  it('arrow at the edges keeps the very same state', () => {
    const f = facts();
    const first = normal('aisle', 1);
    expect(reduceStable(first, ev('arrow', { dir: -1 }), f).state).toBe(first);
    const last = normal('aisle', 8);
    expect(reduceStable(last, ev('arrow', { dir: 1 }), f).state).toBe(last);
  });

  it('enter opens the close view only for an occupied box', () => {
    const f = facts();
    expect(reduceStable(normal('aisle', 3), ev('enter'), f).state).toEqual(normal('close', 3));
    const free = normal('aisle', 4);
    const r = reduceStable(free, ev('enter'), f);
    expect(r.state).toBe(free);
    expect(r.effects).toEqual([]);
  });

  it('tapBox on an occupied other box opens its close view', () => {
    const r = reduceStable(normal('aisle', 3), ev('tapBox', { box: 7 }), facts());
    expect(r.state).toEqual(normal('close', 7));
  });

  it('tapBox on a free box moves the aisle view there', () => {
    const r = reduceStable(normal('aisle', 3), ev('tapBox', { box: 5 }), facts());
    expect(r.state).toEqual(normal('aisle', 5));
  });

  it('tapBox on the own free box and on an invalid box changes nothing', () => {
    const own = normal('aisle', 4);
    expect(reduceStable(own, ev('tapBox', { box: 4 }), facts()).state).toBe(own);
    for (const box of [0, 9, 2.5, '3', null, undefined, NaN]) {
      expectInert(aisle(), facts(), [ev('tapBox', { box })], 'invalid box');
    }
  });

  it('back leaves to the menu and keeps the state', () => {
    const s = normal('aisle', 3);
    const r = reduceStable(s, ev('back'), facts());
    expect(r.state).toBe(s);
    expect(r.effects).toEqual([{ type: 'leave', to: 'menu' }]);
  });
});

describe('close view', () => {
  it('back without pending move-ins returns to the aisle of the same box', () => {
    const r = inClose(facts(), ev('back'));
    expect(r.state).toEqual(normal('aisle', 3));
    expect(r.effects).toEqual([]);
  });

  it('arrow jumps to the next occupied horse in the direction', () => {
    const f = facts();
    expect(inClose(f, ev('arrow', { dir: 1 })).state).toEqual(normal('close', 7));
    expect(inClose(f, ev('arrow', { dir: -1 })).state).toEqual(normal('close', 1));
  });

  it('arrow at the edge and with only one horse changes nothing', () => {
    const f = facts({ selectedBox: 7 });
    const r = inClose(f);
    expect(reduceStable(r.state, ev('arrow', { dir: 1 }), f).state).toBe(r.state);
    const lone = facts({ occupied: [1], selectedBox: 1 });
    const l = inClose(lone);
    expectInert(l, lone, [ev('arrow', { dir: 1 }), ev('arrow', { dir: -1 })], 'lone horse');
  });

  it('every way into the close view ends in the normal form', () => {
    const f = facts();
    const viaTap = enter('menu', f, ev('tapBox', { box: 7 }));
    expect(viaTap.state).toEqual(normal('close', 7));
    const viaBackFromSelection = inSelection('box', f, ev('pick', { item: 'fork' }), ev('back'));
    expect(viaBackFromSelection.state).toEqual(normal('close', 3));
    const viaEditor = inClose(f, ev('openEditor'), ev('back'));
    expect(viaEditor.state).toEqual(normal('close', 3));
    const viaRide = inClose(f, ev('openRide'), ev('back'));
    expect(viaRide.state).toEqual(normal('close', 3));
  });
});

describe('selections', () => {
  it('open opens each selection with the hand held', () => {
    for (const selection of Object.keys(SELECTION_ITEMS)) {
      const r = inSelection(selection);
      expect(r.state).toEqual(normal('close', 3, { selection }));
      expect(r.effects).toEqual([]);
    }
  });

  it('pick selects every item of feed, groom and box', () => {
    for (const selection of ['feed', 'groom', 'box']) {
      for (const item of SELECTION_ITEMS[selection]) {
        const r = inSelection(selection, facts(), ev('pick', { item }));
        expect(r.state.held).toBe(item);
        expect(r.state.selection).toBe(selection);
        expect(r.effects).toEqual([]);
      }
    }
  });

  it('picking another item switches, picking the same again changes nothing', () => {
    const f = facts();
    const r = inSelection('feed', f, ev('pick', { item: 'hay' }), ev('pick', { item: 'treat' }));
    expect(r.state.held).toBe('treat');
    expectInert(r, f, [ev('pick', { item: 'treat' })], 'same item');
  });

  it('a foreign or invalid item changes nothing', () => {
    const f = facts();
    const r = inSelection('feed', f);
    expectInert(
      r,
      f,
      [
        ev('pick', { item: 'fork' }),
        ev('pick', { item: 'bogus' }),
        ev('pick'),
        ev('pick', { item: null }),
      ],
      'foreign item',
    );
  });

  it('back closes the selection and puts the hand back', () => {
    const r = inSelection('groom', facts(), ev('pick', { item: 'comb' }), ev('back'));
    expect(r.state).toEqual(normal('close', 3));
    expect(r.effects).toEqual([]);
  });

  it('open with an unknown selection changes nothing', () => {
    const f = facts();
    const r = inClose(f);
    expectInert(
      r,
      f,
      [ev('open', { selection: 'bogus' }), ev('open', { selection: 'toString' }), ev('open')],
      'unknown selection',
    );
  });
});

describe('aftercare run', () => {
  it('pick of the three items changes nothing, also blanket', () => {
    const f = facts();
    const r = inSelection('afterRide', f);
    expectInert(
      r,
      f,
      SELECTION_ITEMS.afterRide.map((item) => ev('pick', { item })),
      'afterRide',
    );
    expect(r.state.held).toBe('hand');
  });

  it('runStart sets the run for both kinds and leaves the hand', () => {
    for (const kind of ['dryWalk', 'wash']) {
      const r = inSelection('afterRide', facts(), ev('runStart', { kind }));
      expect(r.state).toEqual(normal('close', 3, { selection: 'afterRide', run: kind }));
      expect(r.effects).toEqual([]);
    }
  });

  it('runStart with another kind or while running changes nothing', () => {
    const f = facts();
    const idle = inSelection('afterRide', f);
    expectInert(idle, f, [ev('runStart', { kind: 'blanket' }), ev('runStart')], 'bad kind');
    const running = inSelection('afterRide', f, ev('runStart', { kind: 'wash' }));
    expectInert(running, f, [ev('runStart', { kind: 'dryWalk' })], 'while running');
  });

  it('back during a run cancels it and closes the selection', () => {
    const r = inSelection('afterRide', facts(), ev('runStart', { kind: 'wash' }), ev('back'));
    expect(r.state).toEqual(normal('close', 3));
    expect(r.effects).toEqual([{ type: 'cancelRun' }]);
  });

  it('runEnd closes the selection without an effect', () => {
    const r = inSelection('afterRide', facts(), ev('runStart', { kind: 'wash' }), ev('runEnd'));
    expect(r.state).toEqual(normal('close', 3));
    expect(r.effects).toEqual([]);
  });

  it('a late runEnd after cancelRun changes nothing', () => {
    const f = facts();
    const r = inSelection('afterRide', f, ev('runStart', { kind: 'wash' }), ev('back'));
    expectInert(r, f, [ev('runEnd')], 'late runEnd');
  });

  it('graphics loss during a run arrives as back and ends the run like back', () => {
    const r = inSelection('afterRide', facts(), ev('runStart', { kind: 'dryWalk' }), ev('back'));
    expect(r.state.run).toBe(null);
    expect(r.state.selection).toBe(null);
    expect(r.effects).toEqual([{ type: 'cancelRun' }]);
  });
});

describe('appearance editor', () => {
  it('openEditor opens the editor in edit mode in front of the same box', () => {
    const r = inClose(facts(), ev('openEditor'));
    expect(r.state).toEqual(normal('editor', 3));
    expect(r.effects).toEqual([]);
  });

  it('back returns to the close view without a move-in', () => {
    const f = facts({ pending: [5] });
    const start = { state: normal('editor', 3), effects: [] };
    const r = play(start, f, ev('back'));
    expect(r.state).toEqual(normal('close', 3));
    expect(r.effects).toEqual([]);
  });

  it('editorDone in edit mode changes nothing', () => {
    const f = facts();
    expectInert({ state: normal('editor', 3) }, f, [ev('editorDone')], 'edit mode');
  });
});

describe('ride choice', () => {
  it('openRide selects the box and opens the choice', () => {
    const f = facts({ selectedBox: 3 });
    const r = enter('toStable', f, ev('arrow', { dir: 1 }), ev('openRide'));
    expect(r.state).toEqual(normal('rideChoice', 7));
    expect(r.effects).toEqual([{ type: 'select', box: 7 }]);
  });

  it('ride goes to getting ready with the mode, nothing put on, the hand held, and does not leave', () => {
    const f = facts();
    const start = inClose(f, ev('openRide'));
    for (const mode of ['free', 'course']) {
      const r = reduceStable(start.state, ev('ride', { mode }), f);
      expect(r.state).toEqual(
        normal('tackUp', 3, { mode, tack: { halter: false, saddle: false } }),
      );
      expect(r.effects).toEqual([]);
    }
  });

  it('ride with another mode does nothing', () => {
    const f = facts();
    const start = inClose(f, ev('openRide'));
    expectInert(start, f, [ev('ride', { mode: 'bogus' }), ev('ride')], 'ride choice');
  });

  it('back returns to the close view without effects (no untack: nothing was put on)', () => {
    const r = inClose(facts(), ev('openRide'), ev('back'));
    expect(r.state).toEqual(normal('close', 3));
    expect(r.effects).toEqual([]);
  });

  it('back with helpSeen false and pending move-ins triggers nothing', () => {
    const f = facts({ helpSeen: false, pending: [2] });
    const start = { state: normal('rideChoice', 3), effects: [] };
    const r = play(start, f, ev('back'));
    expect(r.state).toEqual(normal('close', 3));
    expect(r.effects).toEqual([]);
  });
});

describe('getting ready (tackUp, rule 39)', () => {
  const f = facts();
  const ready = (mode = 'free', ...events) =>
    inClose(f, ev('openRide'), ev('ride', { mode }), ...events);
  const tackUp = (tack, over = {}) =>
    normal('tackUp', 3, { mode: 'free', tack: { halter: false, saddle: false, ...tack }, ...over });

  it('starts with nothing put on and the hand held', () => {
    expect(ready().state).toEqual(tackUp({}));
  });

  it('pick chooses halter or saddle; the same item again changes nothing', () => {
    expect(ready('free', ev('pick', { item: 'halter' })).state).toEqual(
      tackUp({}, { held: 'halter' }),
    );
    expect(ready('free', ev('pick', { item: 'saddle' })).state).toEqual(
      tackUp({}, { held: 'saddle' }),
    );
    const again = ready('free', ev('pick', { item: 'saddle' }));
    expectInert(again, f, [ev('pick', { item: 'saddle' })], 'same item');
  });

  it('pick of something else does nothing', () => {
    expectInert(
      ready(),
      f,
      [ev('pick', { item: 'hay' }), ev('pick', { item: 'hand' }), ev('pick', { item: 'bridle' })],
      'tackUp',
    );
  });

  it('place of the chosen item puts it on, takes the hand again and asks for the tack effect', () => {
    const r = ready('course', ev('pick', { item: 'halter' }), ev('place', { item: 'halter' }));
    expect(r.state).toEqual(tackUp({ halter: true }, { mode: 'course' }));
    expect(r.effects).toEqual([{ type: 'tack', item: 'halter' }]);
  });

  it('place names the item itself when it was dragged (nothing was chosen before)', () => {
    const r = ready('free', ev('place', { item: 'saddle' }));
    expect(r.state).toEqual(tackUp({ saddle: true }));
    expect(r.effects).toEqual([{ type: 'tack', item: 'saddle' }]);
  });

  it('place without an item takes the chosen one; with the hand it does nothing', () => {
    const chosen = ready('free', ev('pick', { item: 'saddle' }), ev('place'));
    expect(chosen.state).toEqual(tackUp({ saddle: true }));
    expectInert(ready(), f, [ev('place'), ev('place', { item: 'hand' })], 'hand');
  });

  it('a piece that is on can be neither chosen nor put on again', () => {
    const r = ready('free', ev('place', { item: 'halter' }));
    expectInert(
      r,
      f,
      [ev('pick', { item: 'halter' }), ev('place', { item: 'halter' })],
      'halter on',
    );
  });

  it('both pieces in either order lead to the same state: the wait before leading', () => {
    const a = ready('free', ev('place', { item: 'halter' }), ev('place', { item: 'saddle' }));
    const b = ready(
      'free',
      ev('pick', { item: 'saddle' }),
      ev('place'),
      ev('pick', { item: 'halter' }),
      ev('place'),
    );
    const expected = normal('leadOut', 3, { mode: 'free', tack: { halter: true, saddle: true } });
    expect(a.state).toEqual(expected);
    expect(b.state).toEqual(expected);
    expect(a.effects).toEqual([{ type: 'tack', item: 'saddle' }]);
  });

  it('changes no care state and asks for nothing but the tack effect', () => {
    const r = ready('free', ev('place', { item: 'halter' }), ev('place', { item: 'saddle' }));
    expect(r.all.filter((e) => e.type !== 'tack' && e.type !== 'select')).toEqual([]);
  });

  it('back takes everything off at once and returns to the close view of the same box', () => {
    const r = ready('free', ev('place', { item: 'halter' }), ev('back'));
    expect(r.state).toEqual(normal('close', 3));
    expect(r.effects).toEqual([{ type: 'untack' }]);
  });

  it('arrows, care, help, move-in and the editor do nothing', () => {
    expectInert(
      ready(),
      f,
      [
        ev('arrow', { dir: 1 }),
        ev('enter'),
        ev('tapBox', { box: 1 }),
        ev('open', { selection: 'feed' }),
        ev('openEditor'),
        ev('openRide'),
        ev('helpOpen'),
        ev('runStart', { kind: 'wash' }),
        ev('skip'),
        ev('leadStart'),
        ev('ride', { mode: 'course' }),
      ],
      'tackUp',
    );
  });

  it('pending move-ins and an unseen help do not start anything while getting ready', () => {
    const g = facts({ helpSeen: false, pending: [2] });
    const start = { state: tackUp({}), effects: [] };
    expectInert(start, g, [ev('helpOpen'), ev('arrow', { dir: 1 }), ev('moveInDone')], 'tackUp');
  });
});

describe('leading to the arena (leadOut, rule 39)', () => {
  const f = facts();
  const waiting = (mode = 'free') =>
    inClose(
      f,
      ev('openRide'),
      ev('ride', { mode }),
      ev('place', { item: 'halter' }),
      ev('place', { item: 'saddle' }),
    );
  const out = (mode, run = null) =>
    normal('leadOut', 3, { mode, tack: { halter: true, saddle: true }, run });

  it('the wait before the start belongs to leading: the state is leadOut without a run', () => {
    expect(waiting('course').state).toEqual(out('course'));
  });

  it('leadStart starts the run rideLead', () => {
    const r = reduceStable(waiting().state, ev('leadStart'), f);
    expect(r.state).toEqual(out('free', 'rideLead'));
    expect(r.effects).toEqual([]);
  });

  it('skip leaves for the chosen mode, in the wait and during the run', () => {
    for (const mode of ['free', 'course']) {
      const waited = reduceStable(waiting(mode).state, ev('skip'), f);
      expect(waited.effects).toEqual([{ type: 'leave', to: mode }]);
      const started = reduceStable(out(mode, 'rideLead'), ev('skip'), f);
      expect(started.effects).toEqual([{ type: 'leave', to: mode }]);
    }
  });

  it('enter acts like skip (the PC key for "Next")', () => {
    for (const state of [out('free'), out('free', 'rideLead')]) {
      expect(reduceStable(state, ev('enter'), f).effects).toEqual([{ type: 'leave', to: 'free' }]);
    }
  });

  it('runEnd (the horse stands at the gate) leaves for the chosen mode', () => {
    const r = reduceStable(out('course', 'rideLead'), ev('runEnd'), f);
    expect(r.effects).toEqual([{ type: 'leave', to: 'course' }]);
  });

  it('runEnd without a running lead does nothing', () => {
    expectInert({ state: out('free') }, f, [ev('runEnd')], 'wait');
  });

  it('back in the wait takes everything off and returns to the close view', () => {
    const r = reduceStable(out('free'), ev('back'), f);
    expect(r.state).toEqual(normal('close', 3));
    expect(r.effects).toEqual([{ type: 'untack' }]);
  });

  it('back during the run stops the run, then takes everything off, and returns to the close view', () => {
    const r = reduceStable(out('free', 'rideLead'), ev('back'), f);
    expect(r.state).toEqual(normal('close', 3));
    expect(r.effects).toEqual([{ type: 'cancelRun' }, { type: 'untack' }]);
  });

  it('nothing else acts: no move-in, no care, no second place, no help', () => {
    for (const run of [null, 'rideLead']) {
      expectInert(
        { state: out('free', run) },
        f,
        [
          ev('arrow', { dir: 1 }),
          ev('tapBox', { box: 1 }),
          ev('open', { selection: 'feed' }),
          ev('pick', { item: 'halter' }),
          ev('place', { item: 'halter' }),
          ev('openRide'),
          ev('helpOpen'),
          ev('moveInDone'),
          ev('ride', { mode: 'course' }),
          ev('runStart', { kind: 'wash' }),
        ],
        `leadOut ${run}`,
      );
    }
  });

  it('a lead started before both pieces are on does nothing', () => {
    const half = inClose(
      f,
      ev('openRide'),
      ev('ride', { mode: 'free' }),
      ev('place', { item: 'halter' }),
    );
    expectInert(half, f, [ev('leadStart'), ev('skip')], 'half');
  });
});

describe('help button', () => {
  it('helpOpen in the aisle and in the close view opens the help with the way back', () => {
    const f = facts();
    for (const [start, view] of [
      [enter('menu', f), 'aisle'],
      [inClose(f), 'close'],
    ]) {
      const r = reduceStable(start.state, ev('helpOpen'), f);
      expect(r.state.view).toBe('help');
      expect(r.state.box).toBe(3);
      expect(r.state.helpReturn).toEqual(start.state);
      expect(r.state.helpReturn.view).toBe(view);
      expect(r.effects).toEqual([]);
    }
  });

  it('helpDone returns to the previous state and marks the help as seen', () => {
    const f = facts();
    for (const start of [enter('menu', f), inClose(f)]) {
      const r = play(start, f, ev('helpOpen'), ev('helpDone'));
      expect(r.state).toEqual(start.state);
      expect(r.effects).toEqual([{ type: 'markHelpSeen' }]);
    }
  });

  it('helpDone also marks the help when it is already seen', () => {
    const r = enter('menu', facts({ helpSeen: true }), ev('helpOpen'), ev('helpDone'));
    expect(r.effects).toEqual([{ type: 'markHelpSeen' }]);
  });
});

describe('move-in during a visit', () => {
  // The visit starts without pending horses; a horse arrives (pending) while the child is in the stable.
  const visit = (laterFacts, ...events) => {
    const start = enterStable({ entry: 'toStable' }, facts());
    return play(start, laterFacts, ...events);
  };

  it('back from the close view with pending [5] moves that horse in, then the aisle at 5', () => {
    const f = facts({ pending: [5] });
    const r = visit(f, ev('back'));
    expect(r.state.view).toBe('moveIn');
    expect(r.state.box).toBe(5);
    expect(r.effects).toEqual([{ type: 'moveIn', box: 5 }]);
    const done = play(r, f, ev('moveInDone'), ev('editorDone'));
    expect(done.state).toEqual(normal('aisle', 5));
  });

  it('pending [8, 2] moves in ascending order and ends in the aisle at 8', () => {
    const f = facts({ pending: [8, 2] });
    const r = visit(
      f,
      ev('back'),
      ev('moveInDone'),
      ev('editorDone'),
      ev('moveInDone'),
      ev('editorDone'),
    );
    expect(r.all).toEqual([
      { type: 'moveIn', box: 2 },
      { type: 'moveIn', box: 8 },
    ]);
    expect(r.state).toEqual(normal('aisle', 8));
  });

  it('switching horses, the editor and the ride choice trigger no move-in', () => {
    const f = facts({ pending: [5] });
    const r = visit(
      f,
      ev('arrow', { dir: 1 }),
      ev('openEditor'),
      ev('back'),
      ev('openRide'),
      ev('back'),
      ev('open', { selection: 'feed' }),
      ev('back'),
      ev('helpOpen'),
      ev('helpDone'),
    );
    expect(r.state.view).toBe('close');
    expect(r.state.box).toBe(7);
    expect(r.state.selection).toBeNull();
    expect(r.all.filter((e) => e.type === 'moveIn')).toEqual([]);
    expect(r.all).toEqual([{ type: 'select', box: 7 }, { type: 'markHelpSeen' }]);
  });

  it('help from the aisle with a pending move-in returns to the aisle', () => {
    const start = enterStable({ entry: 'toStable' }, facts());
    const inAisle = play(start, facts(), ev('back'));
    expect(inAisle.state.view).toBe('aisle');
    const f = facts({ pending: [5] });
    const r = play(inAisle, f, ev('helpOpen'), ev('helpDone'));
    expect(r.all).toEqual([{ type: 'markHelpSeen' }]);
    expect(r.state).toEqual(inAisle.state);
  });

  it('after leaving, enterStable with the same pending shows the move-in', () => {
    const f = facts({ pending: [5] });
    const away = visit(
      f,
      ev('openRide'),
      ev('ride', { mode: 'free' }),
      ev('place', { item: 'halter' }),
      ev('place', { item: 'saddle' }),
      ev('skip'),
    );
    expect(away.effects).toEqual([{ type: 'leave', to: 'free' }]);
    const back = enterStable({ entry: 'courseBack' }, f);
    expect(back.effects).toEqual([{ type: 'moveIn', box: 5 }]);
  });
});

// ---------------------------------------------------------------------------------------------
// The way to the feeding place (STA-032b, rule 46).

describe('the way to the feeding place', () => {
  const f = facts();
  const inFeed = (...events) =>
    play(
      play(enterStable({ entry: 'toStable' }, f), f, ev('enter')),
      f,
      ev('open', { selection: 'feed' }),
      ...events,
    );

  it('starts the walk with the horse as the chosen one', () => {
    const r = inFeed(ev('feedStand'));
    expect(r.state).toMatchObject({
      view: 'close',
      selection: 'feed',
      run: 'feedWalk',
      feed: 'out',
    });
    expect(r.effects).toEqual([{ type: 'select', box: r.state.box }]);
  });

  it('only shows a reaction while a portion is unused: no walk, nothing changes', () => {
    const boosted = facts({ boosted: true });
    const start = play(
      play(enterStable({ entry: 'toStable' }, boosted), boosted, ev('enter')),
      boosted,
      ev('open', { selection: 'feed' }),
    );
    const r = reduceStable(deepFreeze(start.state), ev('feedStand'), boosted);
    expect(r.state).toBe(start.state);
    expect(r.effects).toEqual([{ type: 'feedHas' }]);
  });

  it('leads out, to the choice, to eating and back in this order only', () => {
    const r = inFeed(ev('feedStand'), ev('feedArrived'));
    expect(r.state.feed).toBe('choice');
    const eat = reduceStable(deepFreeze(r.state), ev('feedPick', { kind: 'muesli' }), f);
    expect(eat.state.feed).toBe('eat');
    expect(eat.effects).toEqual([{ type: 'concentrate', kind: 'muesli' }]);
    const back = reduceStable(deepFreeze(eat.state), ev('feedEaten'), f);
    expect(back.state.feed).toBe('back');
    const end = reduceStable(deepFreeze(back.state), ev('runEnd'), f);
    expect(end.state).toMatchObject({ view: 'close', selection: null, run: null, feed: null });
  });

  it('gives the concentrate only for the three kinds and only at the trough', () => {
    const out = inFeed(ev('feedStand')).state;
    expect(reduceStable(deepFreeze(out), ev('feedPick', { kind: 'oats' }), f).effects).toEqual([]);
    const choice = reduceStable(deepFreeze(out), ev('feedArrived'), f).state;
    for (const kind of ['bogus', undefined, 5, 'hay']) {
      const r = reduceStable(deepFreeze(choice), ev('feedPick', { kind }), f);
      expect(r.state).toBe(choice);
      expect(r.effects).toEqual([]);
    }
    for (const kind of ['oats', 'muesli', 'pellets']) {
      expect(reduceStable(deepFreeze(choice), ev('feedPick', { kind }), f).effects).toEqual([
        { type: 'concentrate', kind },
      ]);
    }
  });

  it('a second pick does not give a second portion', () => {
    const eat = inFeed(ev('feedStand'), ev('feedArrived'), ev('feedPick', { kind: 'oats' }));
    const r = reduceStable(deepFreeze(eat.state), ev('feedPick', { kind: 'muesli' }), f);
    expect(r.effects).toEqual([]);
  });

  it('back ends the walk in every phase: selection closed, run cancelled', () => {
    const phases = [
      [],
      [ev('feedArrived')],
      [ev('feedArrived'), ev('feedPick', { kind: 'pellets' })],
      [ev('feedArrived'), ev('feedPick', { kind: 'pellets' }), ev('feedEaten')],
    ];
    for (const more of phases) {
      const r = inFeed(ev('feedStand'), ...more, ev('back'));
      expect(r.state).toMatchObject({ view: 'close', selection: null, run: null, feed: null });
      expect(r.effects).toEqual([{ type: 'cancelRun' }]);
    }
  });

  it('events of the other buttons do nothing during the walk', () => {
    const state = inFeed(ev('feedStand')).state;
    for (const event of [
      ev('pick', { item: 'hay' }),
      ev('open', { selection: 'groom' }),
      ev('feedStand'),
      ev('runStart', { kind: 'wash' }),
      ev('arrow', { dir: 1 }),
    ]) {
      const r = reduceStable(deepFreeze(state), event, f);
      expect(r.state).toBe(state);
      expect(r.effects).toEqual([]);
    }
  });

  it('the feeding place is only in the feed selection', () => {
    for (const selection of ['groom', 'box']) {
      const start = play(
        play(enterStable({ entry: 'toStable' }, f), f, ev('enter')),
        f,
        ev('open', { selection }),
      );
      const r = reduceStable(deepFreeze(start.state), ev('feedStand'), f);
      expect(r.state).toBe(start.state);
      expect(r.effects).toEqual([]);
    }
  });
});

// ---------------------------------------------------------------------------------------------
// Guard: every no-op cell of the transition table.

const EVENT_TYPES = [
  'back',
  'arrow',
  'enter',
  'tapBox',
  'open',
  'pick',
  'openEditor',
  'openRide',
  'ride',
  'helpOpen',
  'helpDone',
  'moveInDone',
  'editorDone',
  'runStart',
  'runEnd',
  'place',
  'leadStart',
  'skip',
  'feedStand',
  'feedArrived',
  'feedPick',
  'feedEaten',
  'toPasture',
  'openPasture',
  'bringIn',
  'bringInDone',
  'turnOutDone',
  'settle',
];

const exampleEvents = (f, ownBox) => {
  const occupied = f.occupied.find((b) => b !== ownBox);
  const free = [1, 2, 3, 4, 5, 6, 7, 8].find((b) => !f.occupied.includes(b) && b !== ownBox);
  return [
    ev('back'),
    ev('arrow', { dir: -1 }),
    ev('arrow', { dir: 1 }),
    ev('enter'),
    ev('tapBox', { box: ownBox }),
    ev('tapBox', { box: occupied }),
    ev('tapBox', { box: free }),
    ...Object.keys(SELECTION_ITEMS).map((selection) => ev('open', { selection })),
    ev('pick', { item: 'hay' }),
    ev('pick', { item: 'fork' }),
    ev('pick', { item: 'blanket' }),
    ev('pick', { item: 'wash' }),
    ev('openEditor'),
    ev('openRide'),
    ev('ride', { mode: 'free' }),
    ev('ride', { mode: 'course' }),
    ev('helpOpen'),
    ev('helpDone'),
    ev('moveInDone'),
    ev('editorDone'),
    ev('runStart', { kind: 'wash' }),
    ev('runStart', { kind: 'dryWalk' }),
    ev('runEnd'),
    ev('place', { item: 'halter' }),
    ev('place', { item: 'saddle' }),
    ev('pick', { item: 'halter' }),
    ev('pick', { item: 'saddle' }),
    ev('leadStart'),
    ev('skip'),
    ev('feedStand'),
    ev('feedArrived'),
    ev('feedPick', { kind: 'oats' }),
    ev('feedPick', { kind: 'bogus' }),
    ev('feedEaten'),
    ev('toPasture'),
    ev('openPasture'),
    ev('bringIn', { box: ownBox }),
    ev('bringInDone', { box: ownBox }),
    ev('turnOutDone'),
    ev('settle'),
    ev('nonsense'),
    deepFreeze({}),
  ];
};

describe('inert cells', () => {
  const f = facts();
  // Each position: state to test, the event types that may act (all others must be inert).
  const positions = {
    'help at entry': [
      enterStable({ entry: 'menu' }, facts({ helpSeen: false })).state,
      ['helpDone'],
    ],
    'help via ? button from the aisle': [
      reduceStable(normal('aisle', 3), ev('helpOpen'), f).state,
      ['helpDone'],
    ],
    'help via ? button from the close view': [
      reduceStable(normal('close', 3), ev('helpOpen'), f).state,
      ['helpDone'],
    ],
    moveIn: [enterStable({ entry: 'menu' }, facts({ pending: [4] })).state, ['moveInDone']],
    'editor after move-in': [
      reduceStable(
        enterStable({ entry: 'menu' }, facts({ pending: [4] })).state,
        ev('moveInDone'),
        f,
      ).state,
      ['back', 'editorDone'],
    ],
    'editor edit': [normal('editor', 3), ['back']],
    aisle: [normal('aisle', 3), ['back', 'arrow', 'enter', 'tapBox', 'helpOpen', 'openPasture']],
    'close without selection': [
      normal('close', 3),
      ['back', 'arrow', 'open', 'openEditor', 'openRide', 'helpOpen', 'toPasture'],
    ],
    'close with feed': [normal('close', 3, { selection: 'feed' }), ['back', 'pick', 'feedStand']],
    'close with groom': [normal('close', 3, { selection: 'groom' }), ['back', 'pick']],
    'close with box': [normal('close', 3, { selection: 'box', held: 'fork' }), ['back', 'pick']],
    'close with afterRide': [normal('close', 3, { selection: 'afterRide' }), ['back', 'runStart']],
    'close with run': [
      normal('close', 3, { selection: 'afterRide', run: 'wash' }),
      ['back', 'runEnd'],
    ],
    'feed walk out': [
      normal('close', 3, { selection: 'feed', run: 'feedWalk', feed: 'out' }),
      ['back', 'runEnd', 'feedArrived'],
    ],
    'feed walk choice': [
      normal('close', 3, { selection: 'feed', run: 'feedWalk', feed: 'choice' }),
      ['back', 'runEnd', 'feedPick'],
    ],
    'feed walk eat': [
      normal('close', 3, { selection: 'feed', run: 'feedWalk', feed: 'eat' }),
      ['back', 'runEnd', 'feedEaten'],
    ],
    'feed walk back': [
      normal('close', 3, { selection: 'feed', run: 'feedWalk', feed: 'back' }),
      ['back', 'runEnd'],
    ],
    rideChoice: [normal('rideChoice', 3), ['back', 'ride']],
    tackUp: [
      normal('tackUp', 3, { mode: 'free', tack: { halter: false, saddle: false } }),
      ['back', 'pick', 'place'],
    ],
    'leadOut wait': [
      normal('leadOut', 3, { mode: 'free', tack: { halter: true, saddle: true } }),
      ['back', 'enter', 'leadStart', 'skip'],
    ],
    'leadOut run': [
      normal('leadOut', 3, { mode: 'free', tack: { halter: true, saddle: true }, run: 'rideLead' }),
      ['back', 'enter', 'skip', 'runEnd'],
    ],
  };

  for (const [name, [state, active]] of Object.entries(positions)) {
    it(`${name}: all other event types are inert`, () => {
      deepFreeze(state);
      for (const event of exampleEvents(f, state.box)) {
        if (active.includes(event.type)) continue;
        const r = reduceStable(state, event, f);
        expect(r.state, `${name} ${JSON.stringify(event)}`).toBe(state);
        expect(r.effects, `${name} ${JSON.stringify(event)}`).toEqual([]);
      }
    });
  }

  it('covers all event types', () => {
    const covered = new Set(
      exampleEvents(f, 3)
        .map((e) => e.type)
        .filter(Boolean),
    );
    for (const type of EVENT_TYPES) expect(covered.has(type)).toBe(true);
  });

  it('missing or malformed events are inert', () => {
    const s = normal('close', 3);
    for (const event of [undefined, null, {}, { type: 5 }, 'back']) {
      const r = reduceStable(s, event, f);
      expect(r.state).toBe(s);
      expect(r.effects).toEqual([]);
    }
  });
});

// ---------------------------------------------------------------------------------------------
// The pasture (STA-033b, R43, R44)

describe('the pasture (R43, R44)', () => {
  // boxes 1, 3 and 7 hold a horse in the box, the horses of boxes 2 and 5 are on the pasture
  const pf = (over = {}) => facts({ outside: [2, 5, 6], occupied: [1, 3, 7], ...over });
  const idle = { current: null, queue: [] };
  const pastureAt = (box, bring = idle) => normal('pasture', box, { bring });
  const inPasture = (f = pf(), ...events) => enter('menu', f, ev('openPasture'), ...events);

  it('a box whose horse walks in by itself (in no list yet) shows no close view and no call (R43)', () => {
    const f = pf({ outside: [2], occupied: [1, 3] });
    const aisle = normal('aisle', 5);
    expect(reduceStable(aisle, ev('enter'), f).state).toBe(aisle);
    expect(reduceStable(aisle, ev('tapBox', { box: 6 }), f).state).toEqual(normal('aisle', 6));
  });

  describe('entering the stable with the chosen horse on the pasture (R8)', () => {
    it('toStable and courseBack lead to the aisle in front of its empty box', () => {
      for (const entry of ['toStable', 'courseBack']) {
        expect(enterStable({ entry }, pf({ selectedBox: 5 })).state).toEqual(normal('aisle', 5));
      }
    });

    it('the menu leads to the aisle in front of the empty box, and a horse in its box still to the close view', () => {
      expect(enterStable({ entry: 'menu' }, pf({ selectedBox: 5 })).state).toEqual(
        normal('aisle', 5),
      );
      expect(enterStable({ entry: 'toStable' }, pf()).state).toEqual(normal('close', 3));
    });

    it('the way between the aisle and the pasture view is no entry: no move-in starts (R8)', () => {
      const f = pf({ pending: [4] });
      const aisle = reduceStable(normal('aisle', 3), ev('openPasture'), f);
      expect(aisle.effects).toEqual([]);
      expect(aisle.state).toEqual(pastureAt(3));
      const back = reduceStable(aisle.state, ev('back'), f);
      expect(back.state).toEqual(normal('aisle', 3));
      expect(back.effects.filter((e) => e.type === 'moveIn')).toEqual([]);
    });

    it('a move-in goes in through the aisle although other horses are outside (R27)', () => {
      const start = enterStable({ entry: 'menu' }, pf({ pending: [4] }));
      expect(start.effects).toEqual([{ type: 'moveIn', box: 4 }]);
      expect(start.state.view).toBe('moveIn');
    });
  });

  describe('the aisle in front of an empty box with the horse outside', () => {
    it('a tap on such a box only lets the camera glide there (no close view)', () => {
      const r = reduceStable(normal('aisle', 3), ev('tapBox', { box: 5 }), pf());
      expect(r.state).toEqual(normal('aisle', 5));
      expect(r.effects).toEqual([]);
    });

    it('"bring in" at the box calls the horse in: the walk runs, then the close view opens (R43)', () => {
      const f = pf();
      const r = reduceStable(normal('aisle', 5), ev('bringIn'), f);
      expect(r.state).toEqual(normal('aisle', 5, { run: 'bringIn' }));
      expect(r.effects).toEqual([{ type: 'bringIn', box: 5, from: 'aisle' }]);
      const done = reduceStable(r.state, ev('bringInDone', { box: 5 }), f);
      expect(done.state).toEqual(normal('close', 5));
      expect(done.effects).toEqual([]);
    });

    it('Enter before the box acts like "bring in"; before a horse in its box it opens the close view', () => {
      const f = pf();
      expect(reduceStable(normal('aisle', 5), ev('enter'), f)).toEqual({
        state: normal('aisle', 5, { run: 'bringIn' }),
        effects: [{ type: 'bringIn', box: 5, from: 'aisle' }],
      });
      expect(reduceStable(normal('aisle', 3), ev('enter'), f).state).toEqual(normal('close', 3));
      // a free box: nothing
      const free = normal('aisle', 4);
      expect(reduceStable(free, ev('enter'), f).state).toBe(free);
    });

    it('"bring in" at a box whose horse is not outside does nothing', () => {
      const f = pf();
      for (const box of [1, 3, 4, 8]) {
        const s = normal('aisle', box);
        expect(reduceStable(s, ev('bringIn'), f).state).toBe(s);
      }
    });

    it('"Back" during the walk puts the horse in its box and stays in the aisle (R43)', () => {
      const f = pf();
      const running = normal('aisle', 5, { run: 'bringIn' });
      const r = reduceStable(running, ev('back'), f);
      expect(r.state).toEqual(normal('aisle', 5));
      expect(r.effects).toEqual([{ type: 'settlePasses', in: [5], out: [] }]);
    });

    it('a loss of the picture ends the walk at its goal, in the close view (R10)', () => {
      const r = reduceStable(normal('aisle', 5, { run: 'bringIn' }), ev('settle'), pf());
      expect(r.state).toEqual(normal('close', 5));
      expect(r.effects).toEqual([{ type: 'settlePasses', in: [5], out: [] }]);
    });

    it('during the walk nothing else acts', () => {
      const f = pf();
      const running = deepFreeze(normal('aisle', 5, { run: 'bringIn' }));
      expectInert(
        { state: running },
        f,
        [
          ev('arrow', { dir: 1 }),
          ev('enter'),
          ev('tapBox', { box: 3 }),
          ev('openPasture'),
          ev('bringIn'),
          ev('helpOpen'),
          ev('toPasture'),
        ],
        'bring in walk',
      );
    });

    it('the arrows of the close view skip the horses outside (R6)', () => {
      const f = pf();
      const close3 = normal('close', 3);
      expect(reduceStable(close3, ev('arrow', { dir: 1 }), f).state).toEqual(normal('close', 7));
      expect(reduceStable(close3, ev('arrow', { dir: -1 }), f).state).toEqual(normal('close', 1));
    });
  });

  describe('"to the pasture" in the close view', () => {
    it('starts the way out: the horse goes through its door (R43)', () => {
      const r = reduceStable(normal('close', 3), ev('toPasture'), pf());
      expect(r.state).toEqual(normal('close', 3, { run: 'turnOut' }));
      expect(r.effects).toEqual([{ type: 'turnOut', box: 3 }]);
    });

    it('when the horse is through the door, the pasture view shows (R43)', () => {
      const r = reduceStable(normal('close', 3, { run: 'turnOut' }), ev('turnOutDone'), pf());
      expect(r.state).toEqual(pastureAt(3));
      expect(r.effects).toEqual([]);
    });

    it('"Back" while it still goes out puts it on the pasture at once and leads to the aisle in front of its box (R43)', () => {
      const r = reduceStable(normal('close', 3, { run: 'turnOut' }), ev('back'), pf());
      expect(r.state).toEqual(normal('aisle', 3));
      expect(r.effects).toEqual([{ type: 'settlePasses', in: [], out: [3] }]);
    });

    it('a loss of the picture ends the way out at its goal and shows the pasture view (R10)', () => {
      const r = reduceStable(normal('close', 3, { run: 'turnOut' }), ev('settle'), pf());
      expect(r.state).toEqual(pastureAt(3));
      expect(r.effects).toEqual([{ type: 'settlePasses', in: [], out: [3] }]);
    });

    it('nothing but "Back", the end and the loss acts during the way out', () => {
      const running = deepFreeze(normal('close', 3, { run: 'turnOut' }));
      expectInert(
        { state: running },
        pf(),
        [
          ev('arrow', { dir: 1 }),
          ev('open', { selection: 'feed' }),
          ev('openEditor'),
          ev('openRide'),
          ev('helpOpen'),
          ev('toPasture'),
          ev('runEnd'),
          ev('bringIn', { box: 5 }),
        ],
        'turn out',
      );
    });

    it('is not offered in a selection or in a run of another kind', () => {
      const state = normal('close', 3, { selection: 'afterRide' });
      expectInert({ state }, pf(), [ev('toPasture')], 'selection');
    });
  });

  describe('the pasture view', () => {
    it('opens from the aisle with the box that "Back" returns to (R44)', () => {
      const r = reduceStable(normal('aisle', 4), ev('openPasture'), pf());
      expect(r.state).toEqual(pastureAt(4));
      expect(r.effects).toEqual([]);
    });

    it('a loss of the picture while the tips cover the pasture view settles the queue and keeps the tips (R10)', () => {
      const f = pf();
      const r = inPasture(
        f,
        ev('bringIn', { box: 6 }),
        ev('bringIn', { box: 2 }),
        ev('helpOpen'),
        ev('settle'),
      );
      expect(r.state.view).toBe('help');
      expect(r.state.helpReturn).toEqual(pastureAt(3));
      expect(r.effects).toEqual([{ type: 'settlePasses', in: [6, 2], out: [] }]);
      // after the tips the pasture view shows nothing that walks or waits
      const back = play(r, f, ev('helpDone'));
      expect(back.state).toEqual(pastureAt(3));
    });

    it('"Back" leads to the aisle in front of the box of before, and settles what walks', () => {
      const r = inPasture(pf(), ev('back'));
      expect(r.state).toEqual(normal('aisle', 3));
      expect(r.effects).toEqual([{ type: 'settlePasses', in: [], out: [] }]);
    });

    it('a tap on a name calls that horse in; the view stays (R43)', () => {
      const r = inPasture(pf(), ev('bringIn', { box: 5 }));
      expect(r.state).toEqual(pastureAt(3, { current: 5, queue: [] }));
      expect(r.effects).toEqual([{ type: 'bringIn', box: 5, from: 'pasture' }]);
    });

    it('more taps queue the horses in the order of the taps; one walks at a time', () => {
      const f = pf();
      const r = inPasture(
        f,
        ev('bringIn', { box: 6 }),
        ev('bringIn', { box: 2 }),
        ev('bringIn', { box: 5 }),
      );
      expect(r.state.bring).toEqual({ current: 6, queue: [2, 5] });
      expect(r.all.filter((e) => e.type === 'bringIn')).toEqual([
        { type: 'bringIn', box: 6, from: 'pasture' },
      ]);
    });

    it('when one has arrived the next walks, in the order of the taps; the view stays on the pasture', () => {
      const f = pf();
      let r = inPasture(
        f,
        ev('bringIn', { box: 6 }),
        ev('bringIn', { box: 2 }),
        ev('bringIn', { box: 5 }),
      );
      r = play(r, f, ev('bringInDone', { box: 6 }));
      expect(r.state).toEqual(pastureAt(3, { current: 2, queue: [5] }));
      expect(r.effects).toEqual([{ type: 'bringIn', box: 2, from: 'pasture' }]);
      r = play(r, f, ev('bringInDone', { box: 2 }), ev('bringInDone', { box: 5 }));
      expect(r.state).toEqual(pastureAt(3));
      expect(r.state.view).toBe('pasture');
    });

    it('a second tap on a horse that walks or waits changes nothing (R43)', () => {
      const f = pf();
      const r = inPasture(f, ev('bringIn', { box: 6 }), ev('bringIn', { box: 2 }));
      for (const box of [6, 2]) {
        const again = reduceStable(r.state, ev('bringIn', { box }), f);
        expect(again.state).toBe(r.state);
        expect(again.effects).toEqual([]);
      }
    });

    it('a tap on a name of a horse that is not outside and the end of another horse change nothing', () => {
      const f = pf();
      const r = inPasture(f, ev('bringIn', { box: 6 }));
      for (const event of [
        ev('bringIn', { box: 3 }),
        ev('bringIn', { box: 4 }),
        ev('bringIn', { box: 0 }),
        ev('bringIn', { box: 'x' }),
        ev('bringInDone', { box: 2 }),
        ev('turnOutDone'),
      ]) {
        const next = reduceStable(r.state, event, f);
        expect(next.state, JSON.stringify(event)).toBe(r.state);
        expect(next.effects).toEqual([]);
      }
    });

    it('"Back" during the walk puts all that walk or wait in their boxes and leads to the aisle (R43)', () => {
      const f = pf();
      const r = inPasture(f, ev('bringIn', { box: 6 }), ev('bringIn', { box: 2 }), ev('back'));
      expect(r.state).toEqual(normal('aisle', 3));
      expect(r.effects).toEqual([{ type: 'settlePasses', in: [6, 2], out: [] }]);
    });

    it('a loss of the picture ends the walks at their goals and the view stays (R10)', () => {
      const f = pf();
      const r = inPasture(f, ev('bringIn', { box: 6 }), ev('bringIn', { box: 2 }), ev('settle'));
      expect(r.state).toEqual(pastureAt(3));
      expect(r.effects).toEqual([{ type: 'settlePasses', in: [6, 2], out: [] }]);
      // nothing walks: a loss changes nothing
      const quiet = reduceStable(pastureAt(3), ev('settle'), f);
      expect(quiet.effects).toEqual([]);
    });

    it('the tips open from here and return to the same view; a walk that ends meanwhile goes on (R37, R43)', () => {
      const f = pf();
      const walking = inPasture(f, ev('bringIn', { box: 6 }), ev('bringIn', { box: 2 }));
      const help = play(walking, f, ev('helpOpen'));
      expect(help.state.view).toBe('help');
      const ended = play(help, f, ev('bringInDone', { box: 6 }));
      expect(ended.effects).toEqual([{ type: 'bringIn', box: 2, from: 'pasture' }]);
      const back = play(ended, f, ev('helpDone'));
      expect(back.state).toEqual(pastureAt(3, { current: 2, queue: [] }));
    });

    it('has no way to a horse in a box, a ride, the editor or the close view', () => {
      const state = deepFreeze(pastureAt(3));
      expectInert(
        { state },
        pf(),
        [
          ev('arrow', { dir: 1 }),
          ev('enter'),
          ev('tapBox', { box: 7 }),
          ev('open', { selection: 'feed' }),
          ev('openEditor'),
          ev('openRide'),
          ev('toPasture'),
          ev('openPasture'),
        ],
        'pasture',
      );
    });
  });

  describe('random walk over the pasture events', () => {
    const TYPES = [
      'back',
      'openPasture',
      'toPasture',
      'bringIn',
      'bringInDone',
      'turnOutDone',
      'settle',
      'enter',
      'tapBox',
      'arrow',
      'helpOpen',
      'helpDone',
    ];

    it('keeps the queue free of duplicates and of horses that are not outside, over 150 seeds', () => {
      for (let seed = 1; seed <= 150; seed += 1) {
        const rng = seededRng(seed);
        const f = pf();
        let current = enterStable({ entry: seed % 2 ? 'menu' : 'toStable' }, f);
        const walking = new Set();
        for (let step = 0; step < 80; step += 1) {
          const type = TYPES[Math.floor(rng() * TYPES.length)];
          const box = [2, 5, 6, 3, 7, 4][Math.floor(rng() * 6)];
          const event = { type, box, dir: rng() < 0.5 ? -1 : 1 };
          const next = reduceStable(deepFreeze(current.state), event, f);
          for (const e of next.effects) if (e.type === 'bringIn') walking.add(e.box);
          if (next.effects.some((e) => e.type === 'settlePasses')) walking.clear();
          const { bring } = next.state;
          if (bring) {
            const all = bring.current === null ? bring.queue : [bring.current, ...bring.queue];
            expect(new Set(all).size).toBe(all.length);
            for (const b of all) expect(f.outside).toContain(b);
            if (bring.current === null) expect(bring.queue).toEqual([]);
          }
          if (next.state.view !== 'pasture' && next.state.view !== 'help') {
            expect(next.state.bring).toBeNull();
          }
          current = next;
        }
      }
    });
  });
});

// ---------------------------------------------------------------------------------------------
// Guard: seeded random walk with invariants.

describe('random walk', () => {
  const VIEWS = ['help', 'moveIn', 'editor', 'aisle', 'close', 'rideChoice', 'tackUp', 'leadOut'];
  const ALL_VIEWS = [...VIEWS, 'pasture'];
  const FIELDS = [
    'view',
    'box',
    'queue',
    'selection',
    'held',
    'run',
    'mode',
    'tack',
    'editorMode',
    'helpReturn',
    'feed',
    'bring',
  ].sort();

  function randomEvent(rng, view) {
    const pickOf = (list) => list[Math.floor(rng() * list.length)];
    // the way to the ride has few events that act: favour them there, so every state is reached
    const near = { rideChoice: 'ride', tackUp: 'place', leadOut: 'leadStart' }[view];
    const type = near && rng() < 0.4 ? near : pickOf([...EVENT_TYPES, 'bogus']);
    switch (type) {
      case 'arrow':
        return { type, dir: pickOf([-1, 1, 0, 2]) };
      case 'tapBox':
        return { type, box: pickOf([0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 2.5, 'x']) };
      case 'open':
        return { type, selection: pickOf(['feed', 'groom', 'box', 'afterRide', 'bogus']) };
      case 'pick':
        return {
          type,
          item: pickOf([
            'hay',
            'water',
            'fork',
            'straw',
            'comb',
            'blanket',
            'wash',
            'halter',
            'saddle',
            'bogus',
          ]),
        };
      case 'place':
        return { type, item: pickOf(['halter', 'saddle', 'saddle', 'halter', undefined, 'bogus']) };
      case 'ride':
        return { type, mode: pickOf(['free', 'course', 'bogus']) };
      case 'runStart':
        return { type, kind: pickOf(['dryWalk', 'wash', 'blanket', 'bogus']) };
      case 'feedPick':
        return { type, kind: pickOf(['oats', 'muesli', 'pellets', 'bogus', undefined]) };
      default:
        return { type };
    }
  }

  it('keeps all invariants over 200 seeds of 60 events', () => {
    const seen = {
      views: new Set(),
      run: false,
      held: false,
      helpButton: false,
      visitMoveIn: false,
      tackHeld: false,
      tackUp: false,
      lead: false,
    };
    for (let seed = 1; seed <= 200; seed += 1) {
      const rng = seededRng(seed);
      const world = {
        occupied: [1, 3, 7],
        selectedBox: 3,
        pending: [],
        helpSeen: seed % 2 === 0,
      };
      const entry = ['menu', 'toStable', 'courseBack'][seed % 3];
      if (seed % 5 === 0) world.pending = [2, 5];
      const apply = (result, event) => {
        const { state, effects } = result;
        // I1
        expect(Object.keys(state).sort()).toEqual(FIELDS);
        expect(ALL_VIEWS).toContain(state.view);
        expect(state.box).toBeGreaterThanOrEqual(1);
        expect(state.box).toBeLessThanOrEqual(8);
        // I2
        if (state.held !== 'hand' && state.view === 'tackUp') {
          expect(['halter', 'saddle']).toContain(state.held);
          expect(state.tack[state.held]).toBe(false);
          seen.tackHeld = true;
        } else if (state.held !== 'hand') {
          expect(state.view).toBe('close');
          expect(['feed', 'groom', 'box']).toContain(state.selection);
          expect(SELECTION_ITEMS[state.selection]).toContain(state.held);
          seen.held = true;
        }
        // I3
        if (state.selection !== null) expect(state.view).toBe('close');
        if (state.view === 'leadOut') {
          expect(state.tack).toEqual({ halter: true, saddle: true });
          expect([null, 'rideLead']).toContain(state.run);
          if (state.run !== null) seen.lead = true;
        } else if (state.run === 'turnOut') {
          expect(state.view).toBe('close');
          expect(state.selection).toBeNull();
        } else if (state.run === 'bringIn') {
          expect(state.view).toBe('aisle');
        } else if (state.run !== null) {
          expect(state.selection).toBe(state.run === 'feedWalk' ? 'feed' : 'afterRide');
          seen.run = true;
        }
        // the feeding place phase exists exactly during its walk
        expect(state.feed !== null).toBe(state.run === 'feedWalk');
        // I3b: mode and tack only while getting ready or leading out
        if (state.view === 'tackUp' || state.view === 'leadOut') {
          expect(['free', 'course']).toContain(state.mode);
          expect(state.tack).not.toBeNull();
          seen.tackUp = true;
        } else {
          expect(state.mode).toBeNull();
          expect(state.tack).toBeNull();
        }
        // I4
        const sequence =
          state.view === 'moveIn' ||
          (state.view === 'editor' && state.editorMode === 'afterMoveIn') ||
          (state.view === 'help' && state.helpReturn === null);
        if (sequence) {
          expect(state.queue.length).toBeGreaterThan(0);
          expect(['aisle', 'close']).toContain(state.queue[state.queue.length - 1].view);
        } else {
          expect(state.queue).toEqual([]);
        }
        // I5
        const moves = effects.filter((e) => e.type === 'moveIn');
        if (moves.length > 0) {
          expect(state.view).toBe('moveIn');
          expect(moves.map((m) => m.box)).toEqual([state.box]);
          expect(world.pending).toContain(state.box);
        }
        // I6
        if (event && result.state === result.prev) {
          expect(effects.every((e) => e.type === 'leave')).toBe(true);
        }
        seen.views.add(state.view);
        if (state.view === 'help' && state.helpReturn) seen.helpButton = true;
        for (const effect of effects) {
          if (effect.type === 'moveIn') {
            world.pending = world.pending.filter((b) => b !== effect.box);
            world.occupied = [...world.occupied, effect.box];
          }
          if (effect.type === 'select') world.selectedBox = effect.box;
          if (effect.type === 'markHelpSeen') world.helpSeen = true;
        }
      };
      const snapshot = () => deepFreeze(structuredClone(world));
      let current = enterStable({ entry }, snapshot());
      apply({ ...current, prev: null }, null);
      for (let step = 0; step < 60; step += 1) {
        if (current.state.view === 'close' && current.state.selection === null && rng() < 0.05) {
          const free = [1, 2, 4, 5, 6, 8].find((b) => !world.occupied.includes(b));
          if (free && !world.pending.includes(free)) world.pending = [...world.pending, free];
        }
        const event = randomEvent(rng, current.state.view);
        const before = current.state;
        const inputBefore = structuredClone(before);
        const next = reduceStable(before, deepFreeze(event), snapshot());
        expect(before).toEqual(inputBefore);
        if (current.state.view === 'close' && next.effects.some((e) => e.type === 'moveIn')) {
          seen.visitMoveIn = true;
        }
        apply({ ...next, prev: before }, event);
        current = next;
        if (next.effects.some((e) => e.type === 'leave')) break;
      }
    }
    for (const view of VIEWS) expect(seen.views.has(view)).toBe(true);
    expect(seen.run).toBe(true);
    expect(seen.held).toBe(true);
    expect(seen.helpButton).toBe(true);
    expect(seen.visitMoveIn).toBe(true);
    expect(seen.tackHeld).toBe(true);
    expect(seen.tackUp).toBe(true);
    expect(seen.lead).toBe(true);
  });
});
