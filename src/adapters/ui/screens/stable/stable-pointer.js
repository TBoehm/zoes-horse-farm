// Pure helper of the stable screen (STA-016a, extended by STA-016b): which question the screen puts
// to the scene for a pointer event and which event for the flow (application/stable-flow.js) the
// answer becomes. No DOM, no three.js. All filters of the later selections are here, so that
// STA-018 to STA-020 do not change this file.
import { SELECTION_ITEMS } from '../../../../application/stable-flow.js';
import { TOOLS } from '../../../../domain/stable/grooming.js';

const FOOD = SELECTION_ITEMS.feed.filter((item) => item !== 'water');
const BEDDING = SELECTION_ITEMS.box;
/** Strokes the symbol performs on a tap with the hand (one way there and one back). */
const TAP_STROKES = 2;

const isCloseFree = (state) => state?.view === 'close' && !state.run;

/**
 * The question for `scene.pick(ray, filter, { tool, open })` in the current state:
 * `{ filter, tool?, open? }`, or `null` when nothing is picked (editor, run, items of the
 * after-ride, ...). `dragged` says whether the pointer was dragged (food then aims at the mouth, a
 * tap at any place of the horse). `horse` is the read model of the horse in the close view: a tool
 * passes its open spots on (`horse.openSpots[tool]`), so a wipe over a clean near leg reaches the
 * open far leg behind it (2026-12-10).
 */
export function pickQuery(state, { dragged = false, horse = null } = {}) {
  if (state?.view === 'aisle') return { filter: 'box' };
  // getting ready (rule 39): every place of the horse counts, for a tap and for a drop
  if (state?.view === 'tackUp') return { filter: 'horse' };
  if (!isCloseFree(state)) return null;
  const { held } = state;
  if (held === 'hand') return { filter: 'pet' };
  if (TOOLS.includes(held)) {
    const open = horse?.openSpots?.[held];
    return Array.isArray(open)
      ? { filter: 'spot', tool: held, open }
      : { filter: 'spot', tool: held };
  }
  if (FOOD.includes(held)) return { filter: dragged ? 'mouth' : 'horse' };
  if (held === 'water') return { filter: 'trough' };
  if (BEDDING.includes(held)) return { filter: 'bedding' };
  return null;
}

/**
 * Where a gesture (tap, stroke, drop, cancel) of the stage goes: `'hand'` (the pet), `'selection'`
 * (the open selection hears it) or `null` (outside the close view, during a run, or with the hand
 * and no selection). Whether the game is busy never matters here: a new tap always acts at once.
 */
export function gestureRoute(state) {
  // getting ready: the file of the view hears the gestures (the hand does nothing there)
  if (state?.view === 'tackUp') return 'selection';
  if (state?.view !== 'close' || state.run !== null) return null;
  if (state.held === 'hand') return 'hand';
  return state.selection !== null ? 'selection' : null;
}

/** Is a food or the water chosen (a press then counts no strokes; see stroke-gesture.js)? */
export const isFoodPress = (state) =>
  isCloseFree(state) && SELECTION_ITEMS.feed.includes(state.held);

/**
 * The flow event for a pointer event with its hit: `{ type: 'tapBox', box }` for a tap on a box
 * in the aisle (the flow decides: occupied → close view, free → only the camera);
 * `{ type: 'pet', point, strokes }` for the hand at the petting place of the horse (`tap`: the
 * symbol strokes twice at the point; `stroke`: the symbol follows the finger, and the pet only
 * counts when the game is not `busy`); otherwise `null`. Only taps and strokes count (rule 23).
 */
export function pointerAction(state, event, hit, { busy = false } = {}) {
  if (!state || !event) return null;
  if (state.view === 'aisle' && event.type === 'tap') {
    if (hit?.kind === 'box' && Number.isInteger(hit.box)) return { type: 'tapBox', box: hit.box };
    return null;
  }
  if (!isCloseFree(state) || state.held !== 'hand' || hit?.kind !== 'pet' || !hit.point) {
    return null;
  }
  if (event.type === 'tap') return { type: 'pet', point: hit.point, strokes: TAP_STROKES };
  if (event.type === 'stroke' && !busy) return { type: 'pet', point: hit.point, strokes: 0 };
  return null;
}
