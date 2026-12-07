// Selection "after the ride (walking dry, washing, blanket)" of the close view: fixed file
// (STA-016a) with an empty content, filled by STA-020. The interface is fixed:
// `createSelection(deps)` is called once per opened stable screen. `available` tells whether there
// is content; without it the button of the close view is greyed out and opens nothing. `deps`
// carries the place for buttons, the read model of the horse, the scene, the flow, the care path,
// the pointer surface, the symbol at the pointer and the messages of the screen (see
// docs/specs/pferdestall/architecture.md, "Feste Schnittstellen"). `notify(msg)` gets { type: 'lost'
// | 'restored' | 'reconciled' | 'cancelRun' }, also while closed.

/** @param {object} _deps see the header */
export function createSelection(_deps) {
  return {
    available: false,
    open(_slot) {},
    close() {},
    notify(_msg) {},
    dispose() {},
  };
}
