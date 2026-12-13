// Pure state machine of the stable screen: entry sequence, aisle, close view, selections, aftercare
// run, appearance editor, the ride choice and the way to the ride (getting ready, leading out), and
// the pasture (STA-033b, R43, R44): going out, the pasture view, bringing in with its queue. Every
// function returns { state, effects } and never mutates its input; the screen executes the effects
// (see docs/specs/pferdestall/architecture.md).
import { BOX_COUNT, neighbourBox } from '../domain/stable/boxes.js';
import { CONCENTRATES } from '../domain/stable/feed.js';
import { TOOLS } from '../domain/stable/grooming.js';

/** Items that can be picked per selection (rules 6, 18, 19, 21, 22). */
export const SELECTION_ITEMS = Object.freeze({
  feed: Object.freeze(['hay', 'water', 'treat', 'carrot', 'apple']),
  groom: TOOLS,
  box: Object.freeze(['fork', 'straw']),
  afterRide: Object.freeze(['dryWalk', 'wash', 'blanket']),
});

/** The pieces of getting ready for a ride, in the order that is suggested (rule 39). */
export const TACK_ITEMS = Object.freeze(['halter', 'saddle']);

/**
 * @typedef {{ view: 'help' } | { view: 'moveIn', box: number } | { view: 'aisle' | 'close', box: number }} Step
 * @typedef {{
 *   view: 'help'|'moveIn'|'editor'|'aisle'|'close'|'pasture'|'rideChoice'|'tackUp'|'leadOut',
 *   box: number,
 *   queue: Step[],
 *   selection: null|'feed'|'groom'|'box'|'afterRide',
 *   held: string,
 *   run: null|'dryWalk'|'wash'|'feedWalk'|'rideLead'|'turnOut'|'bringIn',
 *   feed: null|'out'|'choice'|'eat'|'back',
 *   mode: null|'free'|'course',
 *   tack: null|{ halter: boolean, saddle: boolean },
 *   editorMode: 'edit'|'afterMoveIn',
 *   helpReturn: null|FlowState,
 *   bring: null|{ current: number|null, queue: number[] },
 * }} FlowState
 * In the pasture view `box` is the box that "Back" returns to (R44); `bring` is the horse that is walked
 * in now and the horses that wait for it, one after the other in the order of the taps (R43). In the
 * aisle `run: 'bringIn'` is a horse that is called in from the box sign, in the close view
 * `run: 'turnOut'` is the horse that goes out.
 * @typedef {{ type: string, [key: string]: unknown }} Event
 * @typedef {{ type: 'markHelpSeen' } | { type: 'moveIn', box: number } | { type: 'select', box: number }
 *   | { type: 'leave', to: 'menu'|'free'|'course' } | { type: 'cancelRun' }
 *   | { type: 'tack', item: 'halter'|'saddle' } | { type: 'untack' }
 *   | { type: 'concentrate', kind: string } | { type: 'feedHas' }
 *   | { type: 'turnOut', box: number } | { type: 'bringIn', box: number, from: 'aisle'|'pasture' }
 *   | { type: 'settlePasses', in: number[], out: number[] }} Effect `settlePasses`: every horse that is on its way through a paddock
 *   door is at its goal at once (and every waiting horse is in its box)
 * @typedef {{ occupied: number[], selectedBox: number, pending: number[], helpSeen: boolean,
 *   boosted?: boolean, outside?: number[] }} Facts `boosted`: the horse of the box has concentrate feed
 *   that is not used up; `occupied`: the boxes with a horse IN the box, `outside`: the boxes of the horses
 *   on the pasture (R43)
 */

const RUN_KINDS = ['dryWalk', 'wash'];
const RIDE_MODES = ['free', 'course'];

const flowState = (view, box, extra = {}) => ({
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

const same = (state) => ({ state, effects: [] });
const outsideOf = (facts) => facts.outside ?? [];
const idleBring = () => ({ current: null, queue: [] });
const isBox = (value) => Number.isInteger(value) && value >= 1 && value <= BOX_COUNT;

/** Takes the first step of a sequence; entering a move-in step creates the moveIn effect. */
function advance(box, steps) {
  const [step, ...queue] = steps;
  const state = flowState(step.view, step.box ?? box, { queue });
  const effects = step.view === 'moveIn' ? [{ type: 'moveIn', box: step.box }] : [];
  return { state, effects };
}

const moveInSteps = (pending) =>
  [...pending].sort((a, b) => a - b).map((box) => ({ view: 'moveIn', box }));

/**
 * @param {{ entry?: 'menu'|'toStable'|'courseBack' }} [options]
 * @param {Facts} facts
 * @returns {{ state: FlowState, effects: Effect[] }}
 */
export function enterStable({ entry } = {}, facts) {
  // the close view of a horse that stands on the pasture does not exist: the aisle in front of its empty box
  const close =
    (entry === 'toStable' || entry === 'courseBack') &&
    !outsideOf(facts).includes(facts.selectedBox);
  const target = close ? 'close' : 'aisle';
  const steps = [
    ...(facts.helpSeen ? [] : [{ view: 'help' }]),
    ...moveInSteps(facts.pending),
    { view: target, box: facts.selectedBox },
  ];
  return advance(facts.selectedBox, steps);
}

function reduceHelp(state, event, facts) {
  // a horse that was called in before the tips opened goes on in the background (R43)
  if (event.type === 'bringInDone' && state.helpReturn) {
    const inner = reduceStable(state.helpReturn, event, facts);
    if (inner.state === state.helpReturn) return same(state);
    return { state: { ...state, helpReturn: inner.state }, effects: inner.effects };
  }
  // a lost picture settles the horses of the view that the tips cover (R43)
  if (event.type === 'settle' && state.helpReturn) {
    const inner = reduceStable(state.helpReturn, event, facts);
    if (inner.state === state.helpReturn) return same(state);
    return { state: { ...state, helpReturn: inner.state }, effects: inner.effects };
  }
  if (event.type !== 'helpDone') return same(state);
  const next = state.helpReturn ? same(state.helpReturn) : advance(state.box, state.queue);
  return { state: next.state, effects: [{ type: 'markHelpSeen' }, ...next.effects] };
}

function reduceMoveIn(state, event) {
  if (event.type !== 'moveInDone') return same(state);
  return same({ ...state, view: 'editor', editorMode: 'afterMoveIn' });
}

function reduceEditor(state, event) {
  if (state.editorMode === 'afterMoveIn') {
    if (event.type === 'back' || event.type === 'editorDone') {
      return advance(state.box, state.queue);
    }
    return same(state);
  }
  if (event.type === 'back') return same(flowState('close', state.box));
  return same(state);
}

/** The horse of `box` is called in from its empty box (R43): it walks in, then its close view opens. */
function callIn(state, box, facts) {
  if (!outsideOf(facts).includes(box)) return same(state);
  return {
    state: flowState('aisle', box, { run: 'bringIn' }),
    effects: [{ type: 'bringIn', box, from: 'aisle' }],
  };
}

/** A horse is on its way in from the aisle (R43): "Back" stops it at its box, the walk ends in the close view. */
function reduceAisleBringIn(state, event) {
  switch (event.type) {
    case 'back':
      return {
        state: flowState('aisle', state.box),
        effects: [{ type: 'settlePasses', in: [state.box], out: [] }],
      };
    case 'bringInDone':
      return same(flowState('close', state.box));
    case 'settle':
      return {
        state: flowState('close', state.box),
        effects: [{ type: 'settlePasses', in: [state.box], out: [] }],
      };
    default:
      return same(state);
  }
}

function reduceAisle(state, event, facts) {
  if (state.run === 'bringIn') return reduceAisleBringIn(state, event);
  switch (event.type) {
    case 'back':
      return { state, effects: [{ type: 'leave', to: 'menu' }] };
    case 'openPasture':
      return same(flowState('pasture', state.box, { bring: idleBring() }));
    case 'bringIn':
      return callIn(state, state.box, facts);
    case 'arrow': {
      const box = neighbourBox(facts.occupied, state.box, event.dir);
      return box === null ? same(state) : same(flowState('aisle', box));
    }
    case 'enter':
      if (outsideOf(facts).includes(state.box)) return callIn(state, state.box, facts);
      return facts.occupied.includes(state.box) ? same(flowState('close', state.box)) : same(state);
    case 'tapBox':
      if (!isBox(event.box)) return same(state);
      // a box whose horse is on the pasture only lets the camera glide there (R43)
      if (facts.occupied.includes(event.box) && !outsideOf(facts).includes(event.box)) {
        return same(flowState('close', event.box));
      }
      return event.box === state.box ? same(state) : same(flowState('aisle', event.box));
    case 'helpOpen':
      return same(flowState('help', state.box, { helpReturn: state }));
    default:
      return same(state);
  }
}

/**
 * The walk to the feeding place (rule 46): out → the choice of the feed at the trough → eating → back;
 * "Back" ends it at any moment. The concentrate feed is given with the tap on a kind (effect
 * `concentrate`), not before.
 */
function reduceFeedWalk(state, event) {
  switch (event.type) {
    case 'feedArrived':
      return state.feed === 'out' ? same({ ...state, feed: 'choice' }) : same(state);
    case 'feedPick':
      if (state.feed !== 'choice' || !CONCENTRATES.includes(event.kind)) return same(state);
      return {
        state: { ...state, feed: 'eat' },
        effects: [{ type: 'concentrate', kind: event.kind }],
      };
    case 'feedEaten':
      return state.feed === 'eat' ? same({ ...state, feed: 'back' }) : same(state);
    default:
      return same(state);
  }
}

function reduceRun(state, event) {
  if (event.type === 'back') {
    return { state: flowState('close', state.box), effects: [{ type: 'cancelRun' }] };
  }
  if (event.type === 'runEnd') return same(flowState('close', state.box));
  if (state.run === 'feedWalk') return reduceFeedWalk(state, event);
  return same(state);
}

/**
 * "To the feeding place" (rule 46): the horse becomes the chosen one and the walk starts; a horse
 * with concentrate feed left only shows that it has had its portion (no walk, nothing changes).
 */
function startFeedWalk(state, facts) {
  if (facts.boosted === true) return { state, effects: [{ type: 'feedHas' }] };
  return {
    state: { ...state, run: 'feedWalk', feed: 'out' },
    effects: [{ type: 'select', box: state.box }],
  };
}

function reduceSelection(state, event, facts) {
  if (event.type === 'back') return same(flowState('close', state.box));
  if (state.selection === 'feed' && event.type === 'feedStand') return startFeedWalk(state, facts);
  if (state.selection === 'afterRide') {
    if (event.type === 'runStart' && RUN_KINDS.includes(event.kind)) {
      return same({ ...state, run: event.kind });
    }
    return same(state);
  }
  if (
    event.type === 'pick' &&
    SELECTION_ITEMS[state.selection].includes(event.item) &&
    event.item !== state.held
  ) {
    return same({ ...state, held: event.item });
  }
  return same(state);
}

/** The horse goes out through its paddock door (R43): "Back" puts it on the pasture and leads to the aisle. */
function reduceTurnOut(state, event) {
  switch (event.type) {
    case 'back':
      return {
        state: flowState('aisle', state.box),
        effects: [{ type: 'settlePasses', in: [], out: [state.box] }],
      };
    case 'turnOutDone':
      return same(flowState('pasture', state.box, { bring: idleBring() }));
    case 'settle':
      return {
        state: flowState('pasture', state.box, { bring: idleBring() }),
        effects: [{ type: 'settlePasses', in: [], out: [state.box] }],
      };
    default:
      return same(state);
  }
}

function reduceClose(state, event, facts) {
  if (state.run === 'turnOut') return reduceTurnOut(state, event);
  if (state.run !== null) return reduceRun(state, event);
  if (state.selection !== null) return reduceSelection(state, event, facts);
  switch (event.type) {
    case 'back': {
      if (facts.pending.length === 0) return same(flowState('aisle', state.box));
      const steps = moveInSteps(facts.pending);
      return advance(state.box, [...steps, { view: 'aisle', box: steps[steps.length - 1].box }]);
    }
    case 'arrow': {
      const box = neighbourBox(facts.occupied, state.box, event.dir, { occupiedOnly: true });
      return box === null ? same(state) : same(flowState('close', box));
    }
    case 'open':
      return Object.hasOwn(SELECTION_ITEMS, event.selection)
        ? same(flowState('close', state.box, { selection: event.selection }))
        : same(state);
    case 'openEditor':
      return same(flowState('editor', state.box));
    case 'toPasture':
      return {
        state: flowState('close', state.box, { run: 'turnOut' }),
        effects: [{ type: 'turnOut', box: state.box }],
      };
    case 'openRide':
      return {
        state: flowState('rideChoice', state.box),
        effects: [{ type: 'select', box: state.box }],
      };
    case 'helpOpen':
      return same(flowState('help', state.box, { helpReturn: state }));
    default:
      return same(state);
  }
}

/** The boxes of the horse that walks in and of those that wait (R43). */
const broughtBoxes = (bring) => [
  ...(bring.current === null ? [] : [bring.current]),
  ...bring.queue,
];

/** The next horse of the queue starts walking in when the one before it has arrived (R43). */
function nextInQueue(state, bring) {
  const [next, ...rest] = bring.queue;
  if (next === undefined) return same({ ...state, bring: idleBring() });
  return {
    state: { ...state, bring: { current: next, queue: rest } },
    effects: [{ type: 'bringIn', box: next, from: 'pasture' }],
  };
}

/**
 * The pasture view (R44): the name buttons call horses in, one after the other in the order of the taps; a
 * second tap on a horse that walks or waits changes nothing; "Back" puts all of them in their boxes and leads
 * to the aisle in front of the box of the way here.
 */
function reducePasture(state, event, facts) {
  const { bring } = state;
  switch (event.type) {
    case 'back':
      return {
        state: flowState('aisle', state.box),
        effects: [{ type: 'settlePasses', in: broughtBoxes(bring), out: [] }],
      };
    case 'helpOpen':
      return same(flowState('help', state.box, { helpReturn: state }));
    case 'bringIn': {
      if (!isBox(event.box) || !outsideOf(facts).includes(event.box)) return same(state);
      if (bring.current === event.box || bring.queue.includes(event.box)) return same(state);
      if (bring.current === null) {
        return {
          state: { ...state, bring: { current: event.box, queue: [] } },
          effects: [{ type: 'bringIn', box: event.box, from: 'pasture' }],
        };
      }
      return same({ ...state, bring: { ...bring, queue: [...bring.queue, event.box] } });
    }
    case 'bringInDone':
      if (bring.current === null || event.box !== bring.current) return same(state);
      return nextInQueue(state, bring);
    case 'settle':
      if (bring.current === null) return same(state);
      return {
        state: { ...state, bring: idleBring() },
        effects: [{ type: 'settlePasses', in: broughtBoxes(bring), out: [] }],
      };
    default:
      return same(state);
  }
}

function reduceRideChoice(state, event) {
  if (event.type === 'back') return same(flowState('close', state.box));
  if (event.type === 'ride' && RIDE_MODES.includes(event.mode)) {
    // getting ready (rule 39): the horse is only chosen and stands without gear; the hand is held
    return same(
      flowState('tackUp', state.box, { mode: event.mode, tack: { halter: false, saddle: false } }),
    );
  }
  return same(state);
}

/** Getting ready (rule 39): halter and saddle in either order; with both on the lead begins (the wait is part of it). */
function reduceTackUp(state, event) {
  if (event.type === 'back') {
    return { state: flowState('close', state.box), effects: [{ type: 'untack' }] };
  }
  const free = (item) => TACK_ITEMS.includes(item) && state.tack[item] === false;
  if (event.type === 'pick') {
    return free(event.item) && event.item !== state.held
      ? same({ ...state, held: event.item })
      : same(state);
  }
  if (event.type === 'place') {
    const item = event.item ?? state.held;
    if (!free(item)) return same(state);
    const tack = { ...state.tack, [item]: true };
    const effects = [{ type: 'tack', item }];
    if (tack.halter && tack.saddle) {
      return { state: { ...state, view: 'leadOut', held: 'hand', run: null, tack }, effects };
    }
    return { state: { ...state, held: 'hand', tack }, effects };
  }
  return same(state);
}

/** Leading the saddled horse to the gate (rule 39): the wait before the start and the run are one view. */
function reduceLeadOut(state, event) {
  const leave = { state, effects: [{ type: 'leave', to: state.mode }] };
  switch (event.type) {
    case 'back':
      return {
        state: flowState('close', state.box),
        effects: [...(state.run === null ? [] : [{ type: 'cancelRun' }]), { type: 'untack' }],
      };
    case 'skip':
    case 'enter':
      return leave;
    case 'leadStart':
      return state.run === null ? same({ ...state, run: 'rideLead' }) : same(state);
    case 'runEnd':
      return state.run === 'rideLead' ? leave : same(state);
    default:
      return same(state);
  }
}

const REDUCERS = {
  help: reduceHelp,
  moveIn: reduceMoveIn,
  editor: reduceEditor,
  aisle: reduceAisle,
  close: reduceClose,
  pasture: reducePasture,
  rideChoice: reduceRideChoice,
  tackUp: reduceTackUp,
  leadOut: reduceLeadOut,
};

/**
 * @param {FlowState} state
 * @param {Event} event
 * @param {Facts} facts
 * @returns {{ state: FlowState, effects: Effect[] }}
 */
export function reduceStable(state, event, facts) {
  if (!event || typeof event.type !== 'string') return same(state);
  return REDUCERS[state.view](state, event, facts);
}
