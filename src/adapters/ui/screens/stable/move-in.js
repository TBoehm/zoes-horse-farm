// The move-in step: fixed file (STA-016a) with an empty content, filled by STA-022a and STA-022b.
// The screen asks it for the pending move-ins (facts of the flow) and calls `run(box, { textSlot,
// done })` in the view `moveIn`; the file reports the end of the step with `done()`. Empty content:
// no pending move-ins, `run` ends the step at once without an animation and without a text.
// `notify(msg)` gets { type: 'lost' | 'restored' | 'reconciled' | 'cancelRun' }.

/** @param {object} _deps scene, flow, stableView(), reconcile(), care, app, t, h */
export function createMoveIn(_deps) {
  return {
    /** Boxes with a met condition and no horse yet (the screen sorts them). */
    pendingMoveIns: () => [],
    run(_box, { done }) {
      done();
    },
    notify(_msg) {},
    dispose() {},
  };
}
