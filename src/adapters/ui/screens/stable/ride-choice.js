// The choice after "Ride" (STA-021; the fixed interface comes from STA-016a). The screen opens and
// closes it with the view `rideChoice`, hands it the effect `select` (choose the horse and start
// saddling) and the effect `leave` with the targets free mode and course selection, and the
// messages of the screen ({ type: 'lost' | 'restored' | 'reconciled' | 'cancelRun' }, also while
// closed). The two buttons work at the first tap, also while saddling still runs. "Back" stays
// with the HUD of the screen.

const GROUP_LABEL_KEY = 'stable.ride.title';
const BUTTONS = [
  { id: 'rideFree', labelKey: 'stable.ride.free', mode: 'free' },
  { id: 'rideCourse', labelKey: 'stable.ride.course', mode: 'course' },
];

/** @param {object} deps scene, service, flow, leaveStable(to), app, t (the rest is not used) */
export function createRideChoice(deps) {
  let slot = null; // the place while the choice is open
  let box = null; // the horse that is being saddled
  let run = null; // the saddling sequence
  let lost = false; // between the messages `lost` and `restored` the buttons do nothing

  function resetSaddle() {
    run?.cancel();
    run = null;
    if (box !== null) deps.scene.horse(box)?.setTack(0);
    box = null;
  }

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
      resetSaddle();
      slot.clear();
      slot.el.removeAttribute('role');
      slot.el.removeAttribute('aria-label');
      slot = null;
    },
    select(horseBox) {
      deps.service.selectHorse(horseBox);
      box = horseBox;
      try {
        run = deps.scene.play('saddleUp', horseBox);
      } catch (error) {
        console.error('Saddling could not start', error);
        run = null;
        deps.scene.horse(horseBox)?.setTack(1);
      }
    },
    leave(to) {
      resetSaddle();
      deps.app.services?.rideOrigin?.leftStable();
      deps.leaveStable(to);
    },
    notify(msg) {
      if (msg.type === 'lost') lost = true;
      else if (msg.type === 'restored') {
        lost = false;
        if (slot !== null && box !== null) deps.scene.horse(box)?.setTack(1);
      }
    },
    dispose() {
      this.close();
    },
  };
}
