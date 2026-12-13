import { describe, expect, it } from 'vitest';
import { createRidingUnit } from './riding-unit.js';
import { careFor, selectHorse, sendOut, stableView } from './stable-service.js';
import { TUNING } from '../domain/sim/tuning.js';
import { createMoveInHorse, freshGrooming } from '../domain/stable/horse-record.js';
import { fakeStore } from '../../tests/support/test-ports.js';

const MIN = TUNING.stable.minRidingTimeS;
const OPEN_NEEDS = { hunger: true, thirst: true, sweaty: true };

const horseOf = (store, box = 1) => store.data.stable.horses[box];
const snapshot = (store) => structuredClone(store.data.stable);
const openCount = (store, box = 1) => {
  const { needs } = horseOf(store, box);
  return [needs.hunger, needs.thirst, needs.sweaty, needs.grooming !== null].filter(Boolean).length;
};

function ride(store, unit = createRidingUnit({ store })) {
  unit.onScreen('ride');
  return unit;
}

/** Adds riding time in steps of 0.5 s. */
function rideFor(unit, seconds, dt = 0.5) {
  for (let t = 0; t < seconds - 1e-9; t += dt) unit.addRidingTime(dt);
}

const twoHorses = (extra = {}) =>
  fakeStore({
    stable: {
      horses: { 1: fakeStore().data.stable.horses[1], 3: createMoveInHorse(3) },
      metBoxes: [2, 3],
      ...extra,
    },
  });

describe('begin and end of a riding unit', () => {
  it('starts when the riding screen is entered, with the selected horse and no time', () => {
    const store = twoHorses({ selectedBox: 3 });
    const unit = createRidingUnit({ store });
    expect(unit).toMatchObject({ active: false, box: null, ridingTimeS: 0 });
    unit.onScreen('ride');
    expect(unit).toMatchObject({ active: true, box: 3, ridingTimeS: 0 });
  });

  it.each(['menu', 'stable'])('ends at the screen "%s" and forgets everything', (name) => {
    const unit = ride(fakeStore());
    rideFor(unit, 10);
    unit.onScreen(name);
    expect(unit).toMatchObject({ active: false, box: null, ridingTimeS: 0 });
  });

  it('a second riding screen while one runs does not start a new unit', () => {
    const store = twoHorses();
    const unit = ride(store);
    rideFor(unit, 10);
    selectHorse(store, 3);
    unit.onScreen('ride');
    expect(unit).toMatchObject({ active: true, box: 1, ridingTimeS: 10 });
  });

  it.each(['prestart', 'courseSelect', 'results', 'settings', 'controlsHelp', null, 'other'])(
    'screen %s changes nothing, neither before nor during a unit',
    (name) => {
      const unit = createRidingUnit({ store: fakeStore() });
      unit.onScreen(name);
      expect(unit.active).toBe(false);
      ride(fakeStore(), unit);
      rideFor(unit, 5);
      unit.onScreen(name);
      expect(unit).toMatchObject({ active: true, box: 1, ridingTimeS: 5 });
    },
  );

  it('the unit survives course select, pre-start, riding again and the results screen', () => {
    const unit = ride(fakeStore());
    rideFor(unit, 12);
    for (const name of ['results', 'courseSelect', 'prestart', 'ride', 'ride']) {
      unit.onScreen(name);
    }
    expect(unit).toMatchObject({ active: true, ridingTimeS: 12 });
  });

  it('reloading (a new unit on the same store) starts without time or unit', () => {
    const store = fakeStore();
    const unit = ride(store);
    rideFor(unit, 30);
    const reloaded = createRidingUnit({ store });
    expect(reloaded).toMatchObject({ active: false, ridingTimeS: 0 });
    expect(snapshot(store)).toEqual(fakeStore().data.stable);
  });
});

describe('opening the needs (R14)', () => {
  it('a finished course ride opens the four needs and dirties the box', () => {
    const store = fakeStore();
    const unit = ride(store);
    unit.courseFinished();
    expect(horseOf(store).needs).toMatchObject(OPEN_NEEDS);
    expect(horseOf(store).needs.grooming).toEqual(freshGrooming());
    expect(horseOf(store)).toMatchObject({ boxState: 'dirty', extrasGiven: 0 });
  });

  it('riding time counts: below the limit nothing opens, at the limit it does', () => {
    const store = fakeStore();
    const unit = ride(store);
    const before = snapshot(store);
    rideFor(unit, MIN - 0.5);
    expect(unit.ridingTimeS).toBe(MIN - 0.5);
    expect(snapshot(store)).toEqual(before);
    unit.addRidingTime(0.5);
    expect(openCount(store)).toBe(4);
  });

  it('time without a finished course opens the needs too (free riding)', () => {
    const store = fakeStore();
    rideFor(ride(store), MIN + 5);
    expect(openCount(store)).toBe(4);
  });

  it('the needs are saved at once and a reload does not change them back', () => {
    const store = fakeStore();
    ride(store).courseFinished();
    const saved = snapshot(store);
    createRidingUnit({ store }).onScreen('menu');
    expect(snapshot(store)).toEqual(saved);
    expect(openCount(store)).toBe(4);
  });

  it('a horse with partly done care is opened afresh', () => {
    const store = fakeStore();
    const unit = ride(store);
    unit.courseFinished();
    careFor(store, 1, { type: 'feed', food: 'hay' });
    careFor(store, 1, { type: 'groomStroke', tool: 'curry', spot: 'neck' });
    unit.onScreen('menu');
    ride(store).courseFinished();
    expect(horseOf(store).needs).toMatchObject(OPEN_NEEDS);
    expect(horseOf(store).needs.grooming).toEqual(freshGrooming());
    expect(horseOf(store).extrasGiven).toBe(0);
  });

  it('only the ridden horse changes', () => {
    const store = twoHorses({ selectedBox: 3 });
    const box1 = structuredClone(horseOf(store, 1));
    ride(store).courseFinished();
    expect(openCount(store, 3)).toBe(4);
    expect(horseOf(store, 1)).toEqual(box1);
  });

  it('opens only once per unit, so care given in between stays given', () => {
    const store = fakeStore();
    const unit = ride(store);
    unit.courseFinished();
    careFor(store, 1, { type: 'feed', food: 'hay' });
    rideFor(unit, MIN + 60);
    unit.courseFinished();
    unit.courseFinished();
    expect(horseOf(store).needs.hunger).toBe(false);
  });

  it('a second unit opens the needs again, also when two needs were met meanwhile', () => {
    const store = fakeStore();
    const unit = ride(store);
    unit.courseFinished();
    careFor(store, 1, { type: 'feed', food: 'hay' });
    careFor(store, 1, { type: 'water' });
    unit.onScreen('stable');
    ride(store).courseFinished();
    expect(openCount(store)).toBe(4);
  });

  it('two finished units open the same as one', () => {
    const one = fakeStore();
    ride(one).courseFinished();
    const two = fakeStore();
    const unit = ride(two);
    unit.courseFinished();
    unit.onScreen('menu');
    ride(two).courseFinished();
    expect(snapshot(two)).toEqual(snapshot(one));
  });

  it('does not touch the cared-for counter', () => {
    const store = fakeStore({ stable: { caredCount: 4 } });
    const unit = ride(store);
    unit.courseFinished();
    unit.onScreen('menu');
    expect(stableView(store).caredCount).toBe(4);
  });

  it('a finished course outside a unit does nothing', () => {
    const store = fakeStore();
    const before = snapshot(store);
    createRidingUnit({ store }).courseFinished();
    expect(snapshot(store)).toEqual(before);
  });

  it('time that is not a positive finite number is ignored', () => {
    const store = fakeStore();
    const unit = ride(store);
    for (const dt of [0, -1, NaN, Infinity, undefined, '5']) unit.addRidingTime(dt);
    expect(unit.ridingTimeS).toBe(0);
  });

  it('time outside a unit is not counted', () => {
    const unit = createRidingUnit({ store: fakeStore() });
    unit.addRidingTime(100);
    expect(unit.ridingTimeS).toBe(0);
  });

  it('keeps counting after the needs are open', () => {
    const unit = ride(fakeStore());
    rideFor(unit, MIN + 10);
    expect(unit.ridingTimeS).toBe(MIN + 10);
  });
});

describe('a ride that is not long enough', () => {
  it('leaving to the menu after less than the minimum time changes nothing', () => {
    const store = fakeStore();
    const before = snapshot(store);
    const unit = ride(store);
    rideFor(unit, MIN - 0.5);
    unit.onScreen('menu');
    expect(snapshot(store)).toEqual(before);
  });

  it('short rides over several screens add up', () => {
    const store = fakeStore();
    const unit = ride(store);
    rideFor(unit, 30);
    for (const name of ['results', 'courseSelect', 'prestart', 'ride']) unit.onScreen(name);
    expect(openCount(store)).toBe(0);
    rideFor(unit, 15);
    expect(openCount(store)).toBe(4);
  });

  it('time before the menu does not count for a later unit', () => {
    const store = fakeStore();
    const unit = ride(store);
    rideFor(unit, 30);
    unit.onScreen('menu');
    ride(store, unit);
    rideFor(unit, 30);
    expect(openCount(store)).toBe(0);
  });

  it('the stable ends the unit as well', () => {
    const store = fakeStore();
    const unit = ride(store);
    rideFor(unit, 30);
    unit.onScreen('stable');
    ride(store, unit);
    rideFor(unit, 30);
    expect(openCount(store)).toBe(0);
  });

  it('a reload mid-ride forgets the time but keeps what was opened', () => {
    const store = fakeStore();
    rideFor(ride(store), MIN);
    const reloaded = createRidingUnit({ store });
    expect(reloaded.ridingTimeS).toBe(0);
    expect(openCount(store)).toBe(4);
  });
});

describe('riding after care (R24)', () => {
  it('a need met after the opening stays met until the next unit', () => {
    const store = fakeStore();
    const unit = ride(store);
    rideFor(unit, MIN);
    careFor(store, 1, { type: 'feed', food: 'hay' });
    rideFor(unit, 60);
    unit.courseFinished();
    expect(horseOf(store).needs.hunger).toBe(false);
  });

  it('care given between two finished rides of one unit stays', () => {
    const store = fakeStore();
    const unit = ride(store);
    unit.courseFinished();
    for (const name of ['results', 'prestart', 'ride']) unit.onScreen(name);
    careFor(store, 1, { type: 'feed', food: 'hay' });
    unit.courseFinished();
    expect(horseOf(store).needs.hunger).toBe(false);
  });
});

describe('the blanket (R22)', () => {
  const blanketed = () => {
    const store = fakeStore();
    store.data.stable.horses[1].blanket = true;
    return store;
  };

  it('comes off when the unit starts', () => {
    const store = blanketed();
    ride(store);
    expect(horseOf(store).blanket).toBe(false);
  });

  it('stays off after a reload', () => {
    const store = blanketed();
    ride(store);
    createRidingUnit({ store });
    expect(horseOf(store).blanket).toBe(false);
  });

  it('stays on when the unit does not start (menu, course select, pre-start, results)', () => {
    const store = blanketed();
    const unit = createRidingUnit({ store });
    for (const name of ['courseSelect', 'menu', 'prestart', 'results', 'stable']) {
      unit.onScreen(name);
    }
    expect(horseOf(store).blanket).toBe(true);
  });

  it('comes off only for the ridden horse', () => {
    const store = twoHorses({ selectedBox: 3 });
    store.data.stable.horses[1].blanket = true;
    store.data.stable.horses[3].blanket = true;
    ride(store);
    expect(horseOf(store, 3).blanket).toBe(false);
    expect(horseOf(store, 1).blanket).toBe(true);
  });
});

describe('without a ride', () => {
  it('screens without riding change nothing in the stable', () => {
    const store = fakeStore();
    const before = snapshot(store);
    const unit = createRidingUnit({ store });
    for (const name of [
      'menu',
      'courseSelect',
      'prestart',
      'settings',
      'controlsHelp',
      'results',
    ]) {
      unit.onScreen(name);
    }
    unit.onScreen(null);
    expect(snapshot(store)).toEqual(before);
  });

  it('has no clock: it needs only a store', () => {
    expect(() => createRidingUnit({ store: fakeStore() })).not.toThrow();
  });
});

describe('concentrate feed (R46, R47)', () => {
  const boostedStore = (extra = {}) => {
    const store = twoHorses(extra);
    store.data.stable.horses[1].boost = true;
    return store;
  };

  it('is used up and saved when the unit starts, and the unit reports it until its end', () => {
    const store = boostedStore();
    const unit = createRidingUnit({ store });
    expect(unit.boosted).toBe(false);
    unit.onScreen('ride');
    expect(unit.boosted).toBe(true);
    expect(horseOf(store).boost).toBe(false);
    rideFor(unit, MIN + 5);
    unit.courseFinished();
    expect(unit.boosted).toBe(true);
  });

  it.each(['courseSelect', 'prestart', 'results', 'ride'])(
    'stays through the screen "%s" inside the unit ("again", "next course", "to the selection")',
    (name) => {
      const store = boostedStore();
      const unit = ride(store);
      unit.onScreen(name);
      expect(unit.boosted).toBe(true);
      expect(unit.active).toBe(true);
    },
  );

  it.each(['menu', 'stable'])('ends with the screen "%s": the next unit has none', (name) => {
    const store = boostedStore();
    const unit = ride(store);
    unit.onScreen(name);
    expect(unit.boosted).toBe(false);
    unit.onScreen('ride');
    expect(unit.boosted).toBe(false);
  });

  it('start() begins the unit like the riding screen and a later screen event changes nothing', () => {
    const store = boostedStore();
    const unit = createRidingUnit({ store });
    unit.start();
    expect(unit).toMatchObject({ active: true, box: 1, boosted: true });
    unit.onScreen('ride');
    unit.start();
    expect(unit).toMatchObject({ active: true, box: 1, boosted: true });
    expect(horseOf(store).boost).toBe(false);
  });

  it('works the same when the ride starts from the main menu (parcours or free mode)', () => {
    const store = boostedStore();
    const unit = createRidingUnit({ store });
    for (const name of ['menu', 'courseSelect', 'prestart']) unit.onScreen(name);
    expect(horseOf(store).boost).toBe(true);
    unit.start();
    expect(unit.boosted).toBe(true);
    expect(horseOf(store).boost).toBe(false);
  });

  it('nothing is used up without riding: menu, stable and course screens leave it', () => {
    const store = boostedStore();
    const unit = createRidingUnit({ store });
    for (const name of ['menu', 'courseSelect', 'prestart', 'results', 'stable', null]) {
      unit.onScreen(name);
    }
    expect(horseOf(store).boost).toBe(true);
    expect(unit.boosted).toBe(false);
  });

  it('stays unused through any amount of time without a unit', () => {
    const store = boostedStore();
    const unit = createRidingUnit({ store });
    rideFor(unit, 3600);
    expect(horseOf(store).boost).toBe(true);
  });

  it('closing the app in the unit: it is used up at the next opening; closing before: still there', () => {
    const store = boostedStore();
    ride(store);
    // a new service on the saved state, like after a reload
    const reopened = createRidingUnit({ store });
    expect(horseOf(store).boost).toBe(false);
    expect(reopened.boosted).toBe(false);
    reopened.onScreen('ride');
    expect(reopened.boosted).toBe(false);

    const other = boostedStore();
    createRidingUnit({ store: other });
    expect(horseOf(other).boost).toBe(true);
    const unit = ride(other);
    expect(unit.boosted).toBe(true);
  });

  it('riding another horse does not use up the feed of the horse that stays in its box', () => {
    const store = twoHorses({ selectedBox: 3 });
    store.data.stable.horses[1].boost = true;
    const unit = ride(store);
    expect(unit.boosted).toBe(false);
    expect(horseOf(store, 1).boost).toBe(true);
  });

  it('a horse without the feed rides without it and nothing else changes', () => {
    const store = twoHorses();
    const unit = ride(store);
    expect(unit.boosted).toBe(false);
    expect(horseOf(store).boost).toBe(false);
  });

  it('announces it once per unit', () => {
    const store = boostedStore();
    const unit = ride(store);
    expect(unit.takeAnnouncement()).toBe(true);
    expect(unit.takeAnnouncement()).toBe(false);
    unit.onScreen('results');
    unit.onScreen('ride');
    expect(unit.takeAnnouncement()).toBe(false);
  });

  it('announces nothing without the feed or without a unit', () => {
    expect(createRidingUnit({ store: boostedStore() }).takeAnnouncement()).toBe(false);
    expect(ride(twoHorses()).takeAnnouncement()).toBe(false);
  });

  it('the next unit with a new portion announces again', () => {
    const store = boostedStore();
    const unit = ride(store);
    unit.takeAnnouncement();
    unit.onScreen('menu');
    store.data.stable.horses[1].boost = true;
    unit.onScreen('ride');
    expect(unit.takeAnnouncement()).toBe(true);
  });
});

describe('the place of the ridden horse (R30, R43)', () => {
  it('a horse on the pasture stands in its box once the unit starts, without a step of its own', () => {
    const store = twoHorses({ selectedBox: 3 });
    sendOut(store, 3);
    expect(horseOf(store, 3).place).toBe('pasture');
    const unit = createRidingUnit({ store });
    unit.onScreen('ride');
    expect(horseOf(store, 3).place).toBe('box');
  });

  it('only the ridden horse comes back; the others stay where they are', () => {
    const store = twoHorses({ selectedBox: 3 });
    sendOut(store, 1);
    sendOut(store, 3);
    ride(store);
    expect(horseOf(store, 1).place).toBe('pasture');
    expect(horseOf(store, 3).place).toBe('box');
  });

  it('a horse in its box stays in it and nothing is saved for it', () => {
    const store = twoHorses();
    const seen = [];
    store.onChange('stable', (v) => seen.push(v));
    ride(store);
    expect(horseOf(store, 1).place).toBe('box');
    expect(seen).toHaveLength(0);
  });

  it('starting through the ride session (start) does the same', () => {
    const store = twoHorses({ selectedBox: 3 });
    sendOut(store, 3);
    createRidingUnit({ store }).start();
    expect(horseOf(store, 3).place).toBe('box');
  });
});
