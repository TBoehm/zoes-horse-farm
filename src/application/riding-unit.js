// Riding unit (stable concept terms "riding unit" and "pure riding time"): everything from entering
// the riding arena until the main menu or the stable is entered again (or the page is reloaded).
// It adds up the pure riding time and opens the needs of the ridden horse once per unit: at the
// end of a finished course ride or when the pure riding time reaches the minimum (R14). The blanket
// comes off when the unit starts (R22). Time arrives only as frame steps (dt); no time source is injected.
// All writes to the stable go through stable-service.
import { TUNING } from '../domain/sim/tuning.js';
import { applyRideNeeds, selectedHorse, takeOffBlanket } from './stable-service.js';

/**
 * @param {object} deps
 * @param {object} deps.store store port
 * @param {object} [deps.tuning] game values (only `stable.minRidingTimeS` is read)
 */
export function createRidingUnit({ store, tuning = TUNING }) {
  let active = false;
  let box = null;
  let ridingTimeS = 0;
  let opened = false;

  function reset() {
    active = false;
    box = null;
    ridingTimeS = 0;
    opened = false;
  }

  function open() {
    opened = true;
    applyRideNeeds(store, box);
  }

  return {
    get active() {
      return active;
    },
    /** Box of the horse of the running unit, `null` without one. */
    get box() {
      return box;
    },
    /** Pure riding time of the running unit in seconds. */
    get ridingTimeS() {
      return ridingTimeS;
    },
    /**
     * A screen was entered: the riding screen starts a unit (unless one runs), the main menu and
     * the stable end it, every other screen (or `null`) changes nothing.
     */
    onScreen(name) {
      if (name === 'ride') {
        if (active) return;
        active = true;
        box = selectedHorse(store).box;
        ridingTimeS = 0;
        opened = false;
        takeOffBlanket(store, box);
      } else if (name === 'menu' || name === 'stable') {
        reset();
      }
    },
    /** Pure riding time of one simulation step (seconds); only finite values above 0 count. */
    addRidingTime(dt) {
      if (!active || !Number.isFinite(dt) || dt <= 0) return;
      ridingTimeS += dt;
      if (!opened && ridingTimeS >= tuning.stable.minRidingTimeS) open();
    },
    /** A course ride was finished (not aborted). */
    courseFinished() {
      if (active && !opened) open();
    },
  };
}
