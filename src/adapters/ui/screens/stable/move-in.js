// The move-in step (fixed file from STA-016a, content of STA-022a, extended by STA-022b).
// Release 2: the screen asks it for the pending move-ins (facts of the flow) and calls
// `run(box, { textSlot, done })` in the view `moveIn`. The step has no animation, no text and no
// joy: `run` ends it at once with `done()`. Saving the move-in, `setRoster` and `moveInDone` stay
// with the screen (architecture "Einzug und setRoster").
// `notify(msg)` gets { type: 'lost' | 'restored' | 'reconciled' | 'cancelRun' } and ignores it.

/** @param {object} deps needs `stableView()`; the rest of the screen deps is not used here */
export function createMoveIn(deps) {
  return {
    /** Boxes with a met condition and no horse yet, ascending; read fresh on every call. */
    pendingMoveIns: () => deps.stableView().pending,
    run(_box, { done }) {
      done();
    },
    notify(_msg) {},
    dispose() {},
  };
}
