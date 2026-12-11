// The choice after "Ride" (STA-021; the fixed interface comes from STA-016a, changed by STA-030). The
// screen opens and closes it with the view `rideChoice` and hands it the effect `select` (choose the
// horse: it stands in its box without gear, rule 28) and the messages of the screen
// ({ type: 'lost' | 'restored' | 'reconciled' | 'cancelRun' }, also while closed). A button sends the
// event `ride` with its mode; getting ready (tack-up.js) follows, nothing is put on here. "Back" stays
// with the HUD of the screen.

const GROUP_LABEL_KEY = 'stable.ride.title';
const BUTTONS = [
  { id: 'rideFree', labelKey: 'stable.ride.free', mode: 'free' },
  { id: 'rideCourse', labelKey: 'stable.ride.course', mode: 'course' },
];

/** @param {object} deps service, flow, t (the rest is not used) */
export function createRideChoice(deps) {
  let slot = null; // the place while the choice is open
  let lost = false; // between the messages `lost` and `restored` the buttons do nothing

  function tap(mode) {
    if (!lost) deps.flow.send({ type: 'ride', mode });
  }

  return {
    open(place) {
      slot = place;
      slot.el.setAttribute('role', 'group');
      slot.el.setAttribute('aria-label', deps.t(GROUP_LABEL_KEY));
      for (const { id, labelKey, mode } of BUTTONS) {
        slot.add({ id, icon: id, labelKey, variant: 'ride', onTap: () => tap(mode) });
      }
    },
    close() {
      if (slot === null) return;
      slot.clear();
      slot.el.removeAttribute('role');
      slot.el.removeAttribute('aria-label');
      slot = null;
    },
    /** The effect `select`: the horse of the box becomes the chosen one (it stays without gear). */
    select(horseBox) {
      deps.service.selectHorse(horseBox);
    },
    notify(msg) {
      if (msg.type === 'lost') lost = true;
      else if (msg.type === 'restored') lost = false;
    },
    dispose() {
      this.close();
    },
  };
}
