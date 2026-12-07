// The choice after "Ride": fixed file (STA-016a) with an empty content, filled by STA-021. The
// screen opens and closes it with the view `rideChoice`, hands it the effect `select` (choose the
// horse) and the effect `leave` with the targets free mode and course selection, and the messages
// of the screen ({ type: 'lost' | 'restored' | 'reconciled' | 'cancelRun' }, also while closed).
// Empty content: no buttons (the screen shows only "Back"), `select` and `leave` do nothing.

/** @param {object} _deps box(), horse(), stableView(), scene, flow, service, leaveStable(to), app, t, h */
export function createRideChoice(_deps) {
  return {
    open(_slot) {},
    close() {},
    select(_box) {},
    leave(_to) {},
    notify(_msg) {},
    dispose() {},
  };
}
