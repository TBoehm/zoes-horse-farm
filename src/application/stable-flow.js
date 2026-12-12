// Pure state machine of the stable screen: entry sequence, aisle, close view, selections, aftercare
// run, appearance editor, the ride choice and the way to the ride (getting ready, leading out). Every function returns { state, effects } and never
// mutates its input; the screen executes the effects (see docs/specs/pferdestall/architecture.md).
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
 *   view: 'help'|'moveIn'|'editor'|'aisle'|'close'|'rideChoice'|'tackUp'|'leadOut',
 *   box: number,
 *   queue: Step[],
 *   selection: null|'feed'|'groom'|'box'|'afterRide',
 *   held: string,
 *   run: null|'dryWalk'|'wash'|'feedWalk'|'rideLead',
 *   feed: null|'out'|'choice'|'eat'|'back',
 *   mode: null|'free'|'course',
 *   tack: null|{ halter: boolean, saddle: boolean },
 *   editorMode: 'edit'|'afterMoveIn',
 *   helpReturn: null|FlowState,
 * }} FlowState
 * @typedef {{ type: string, [key: string]: unknown }} Event
 * @typedef {{ type: 'markHelpSeen' } | { type: 'moveIn', box: number } | { type: 'select', box: number }
 *   | { type: 'leave', to: 'menu'|'free'|'course' } | { type: 'cancelRun' }
 *   | { type: 'tack', item: 'halter'|'saddle' } | { type: 'untack' }
 *   | { type: 'concentrate', kind: string } | { type: 'feedHas' }} Effect
 * @typedef {{ occupied: number[], selectedBox: number, pending: number[], helpSeen: boolean,
 *   boosted?: boolean }} Facts `boosted`: the horse of the box has concentrate feed that is not used up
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
  ...extra,
});

const same = (state) => ({ state, effects: [] });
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
  const target = entry === 'toStable' || entry === 'courseBack' ? 'close' : 'aisle';
  const steps = [
    ...(facts.helpSeen ? [] : [{ view: 'help' }]),
    ...moveInSteps(facts.pending),
    { view: target, box: facts.selectedBox },
  ];
  return advance(facts.selectedBox, steps);
}

function reduceHelp(state, event) {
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

function reduceAisle(state, event, facts) {
  switch (event.type) {
    case 'back':
      return { state, effects: [{ type: 'leave', to: 'menu' }] };
    case 'arrow': {
      const box = neighbourBox(facts.occupied, state.box, event.dir);
      return box === null ? same(state) : same(flowState('aisle', box));
    }
    case 'enter':
      return facts.occupied.includes(state.box) ? same(flowState('close', state.box)) : same(state);
    case 'tapBox':
      if (!isBox(event.box)) return same(state);
      if (facts.occupied.includes(event.box)) return same(flowState('close', event.box));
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

function reduceClose(state, event, facts) {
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
