// Pure state machine of the stable screen: entry sequence, aisle, close view, selections, aftercare
// run, appearance editor and the ride choice. Every function returns { state, effects } and never
// mutates its input; the screen executes the effects (see docs/specs/pferdestall/architecture.md).
import { BOX_COUNT, neighbourBox } from '../domain/stable/boxes.js';
import { TOOLS } from '../domain/stable/grooming.js';

/** Items that can be picked per selection (rule 36). */
export const SELECTION_ITEMS = Object.freeze({
  feed: Object.freeze(['hay', 'water', 'oats', 'carrot', 'apple']),
  groom: TOOLS,
  box: Object.freeze(['fork', 'straw']),
  afterRide: Object.freeze(['dryWalk', 'wash', 'blanket']),
});

/**
 * @typedef {{ view: 'help' } | { view: 'moveIn', box: number } | { view: 'aisle' | 'close', box: number }} Step
 * @typedef {{
 *   view: 'help'|'moveIn'|'editor'|'aisle'|'close'|'rideChoice',
 *   box: number,
 *   queue: Step[],
 *   selection: null|'feed'|'groom'|'box'|'afterRide',
 *   held: string,
 *   run: null|'dryWalk'|'wash',
 *   editorMode: 'edit'|'afterMoveIn',
 *   helpReturn: null|FlowState,
 * }} FlowState
 * @typedef {{ type: string, [key: string]: unknown }} Event
 * @typedef {{ type: 'markHelpSeen' } | { type: 'moveIn', box: number } | { type: 'select', box: number }
 *   | { type: 'leave', to: 'menu'|'free'|'course' } | { type: 'cancelRun' }} Effect
 * @typedef {{ occupied: number[], selectedBox: number, pending: number[], helpSeen: boolean }} Facts
 */

const RUN_KINDS = ['dryWalk', 'wash'];
const LEAVE_TARGETS = { free: 'free', course: 'course' };

const flowState = (view, box, extra = {}) => ({
  view,
  box,
  queue: [],
  selection: null,
  held: 'hand',
  run: null,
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

function reduceRun(state, event) {
  if (event.type === 'back') {
    return { state: flowState('close', state.box), effects: [{ type: 'cancelRun' }] };
  }
  if (event.type === 'runEnd') return same(flowState('close', state.box));
  return same(state);
}

function reduceSelection(state, event) {
  if (event.type === 'back') return same(flowState('close', state.box));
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
  if (state.selection !== null) return reduceSelection(state, event);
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
  if (event.type === 'ride' && Object.hasOwn(LEAVE_TARGETS, event.mode)) {
    return { state, effects: [{ type: 'leave', to: LEAVE_TARGETS[event.mode] }] };
  }
  return same(state);
}

const REDUCERS = {
  help: reduceHelp,
  moveIn: reduceMoveIn,
  editor: reduceEditor,
  aisle: reduceAisle,
  close: reduceClose,
  rideChoice: reduceRideChoice,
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
