// Riding unit (stable concept terms "riding unit" and "pure riding time"): everything from entering
// the riding arena until the main menu or the stable is entered again (or the page is reloaded).
// It adds up the pure riding time and opens the needs of the ridden horse once per unit: at the
// end of a finished course ride or when the pure riding time reaches the minimum (R14). The blanket
// comes off when the unit starts (R22). Time arrives only as frame steps (dt); no time source is injected.
// The ridden horse stands in its box afterwards (R43, also when it was on the pasture).
// The horse's concentrate feed is used up (and saved) when the unit starts and works until the unit
// ends (R47), also when the ride was started from the main menu. All writes to the stable go through
// stable-service.
import { TUNING } from '../domain/sim/tuning.js';
import {
  applyRideNeeds,
  bringIn,
  consumeConcentrate,
  selectedHorse,
  takeOffBlanket,
} from './stable-service.js';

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
  let boosted = false;
  let announced = false;

  function reset() {
    active = false;
    box = null;
    ridingTimeS = 0;
    opened = false;
    boosted = false;
    announced = false;
  }

  // Begins the unit with the selected horse (unless one runs): blanket off, concentrate feed used up.
  function start() {
    if (active) return;
    active = true;
    box = selectedHorse(store).box;
    ridingTimeS = 0;
    opened = false;
    announced = false;
    takeOffBlanket(store, box);
    // a horse that stands on the pasture is in its box afterwards, without a step of its own (R43)
    bringIn(store, box);
    boosted = consumeConcentrate(store, box);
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
    /** The running unit has concentrate feed (R47): it works until the unit ends. */
    get boosted() {
      return boosted;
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
        start();
      } else if (name === 'menu' || name === 'stable') {
        reset();
      }
    },
    /**
     * Begins the unit like entering the riding screen does. The ride session calls it when it is
     * built: the screen is created before its "screen" event, and the session needs `boosted` then.
     */
    start,
    /** Whether the hint "full of energy" is due: once per unit with concentrate feed (R47). */
    takeAnnouncement() {
      if (!active || !boosted || announced) return false;
      announced = true;
      return true;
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
