// Pure helper of the stable screen (STA-016a): which question the screen puts to the scene for a
// pointer event and which event for the flow (application/stable-flow.js) the answer becomes. No
// DOM, no three.js. STA-016b adds the hits at the horse for the close view.

/** The `pick` filter of the scene for the current view, or `null` when the view does not pick. */
export function pickFilterFor(state) {
  return state?.view === 'aisle' ? 'box' : null;
}

/**
 * The flow event for a pointer event with its hit: `{ type: 'tapBox', box }` for a tap on a box
 * in the aisle (the flow decides: occupied → close view, free → only the camera), otherwise
 * `null`. Only a tap counts (rule 23).
 */
export function pointerAction(state, event, hit) {
  if (!state || event?.type !== 'tap') return null;
  if (state.view === 'aisle' && hit?.kind === 'box' && Number.isInteger(hit.box)) {
    return { type: 'tapBox', box: hit.box };
  }
  return null;
}
