import { describe, expect, it } from 'vitest';
import {
  applyRideNeeds,
  autoMoveHorse,
  bringIn,
  careFor,
  consumeConcentrate,
  giveConcentrate,
  horseView,
  moveIn,
  pendingMoveIns,
  renameHorse,
  resetStable,
  selectedHorse,
  selectHorse,
  sendOut,
  setHorseAppearance,
  setNameAnswered,
  stableView,
  syncMoveIns,
  takeOffBlanket,
} from './stable-service.js';
import { stableDefaults } from './stable-schema.js';
import { fakeStore } from '../../tests/support/test-ports.js';
import {
  createMoveInHorse,
  createStartHorse,
  freshGrooming,
} from '../domain/stable/horse-record.js';
import { SPOTS, TOOLS } from '../domain/stable/grooming.js';
import { TUNING } from '../domain/sim/tuning.js';
import { createRng } from '../domain/sim/rng.js';

const horseWith = (box, patch = {}) => {
  const horse = createMoveInHorse(box);
  return { ...horse, ...patch, needs: { ...horse.needs, ...(patch.needs ?? {}) } };
};

/** A store whose stable area holds the given horses (box 1 is always there). */
function storeWith({ horses = {}, ...rest } = {}, progress = {}) {
  return fakeStore({
    stable: { horses: { 1: createStartHorse(), ...horses }, ...rest },
    progress,
  });
}

const changesOf = (store) => {
  const seen = [];
  store.onChange('stable', (value) => seen.push(value));
  return seen;
};

describe('stableView', () => {
  it('a new save shows eight boxes, only box 1 with a horse (A9, A10)', () => {
    const view = stableView(fakeStore());
    expect(view).toMatchObject({ selectedBox: 1, caredCount: 0, pending: [], nameAnswered: false });
    expect(view.boxes).toHaveLength(8);
    expect(view.boxes.map((b) => b.box)).toEqual([1, 2, 3, 4, 5, 6, 7, 8]);
    expect(view.boxes.map((b) => b.horse !== null)).toEqual([
      true,
      false,
      false,
      false,
      false,
      false,
      false,
      false,
    ]);
    expect(view.boxes[0].condition).toBeNull();
    expect(view.boxes[1].condition).toEqual({ kind: 'course', value: 1 });
    expect(view.boxes[6].condition).toEqual({ kind: 'cared', value: 5 });
  });

  it('lists the pending move-ins', () => {
    const view = stableView(storeWith({ metBoxes: [2, 4] }));
    expect(view.pending).toEqual([2, 4]);
  });

  it('hands out copies of the conditions', () => {
    const view = stableView(fakeStore());
    view.boxes[1].condition.value = 99;
    expect(stableView(fakeStore()).boxes[1].condition.value).toBe(1);
  });

  it('reads robustly: a broken area gives the defaults', () => {
    const store = fakeStore();
    store.data.stable = 'broken';
    expect(stableView(store).boxes[0].horse.name).toBeNull();
  });
});

describe('horseView', () => {
  it('describes the start horse in its basic state', () => {
    const view = horseView(fakeStore(), 1);
    expect(view).toMatchObject({
      box: 1,
      name: null,
      nameKey: 'horse.defaultName',
      size: 'horse',
      coat: 'bay',
      marking: 'star',
      open: [],
      grooming: null,
      suggestedTool: null,
      extrasLeft: TUNING.stable.extrasLimit,
      boxState: 'clean',
      canBedDown: true,
      blanket: false,
    });
    expect(Object.keys(view.toolsDone)).toEqual(TOOLS);
    expect(Object.values(view.toolsDone).every(Boolean)).toBe(true);
    expect(Object.keys(view.spotDirt)).toEqual([...SPOTS]);
    expect(Object.values(view.spotDirt).every((d) => d === 0)).toBe(true);
  });

  it('uses the name key of the box (A24)', () => {
    const view = horseView(storeWith({ horses: { 3: horseWith(3) } }), 3);
    expect(view).toMatchObject({
      name: null,
      nameKey: 'horse.default.box3',
      size: 'horse',
      coat: 'black',
    });
  });

  it('lists the open spots of every tool (the far front leg is the last open one of the dandy brush)', () => {
    // the saved shape of a horse whose legs look clean but whose far front leg has 1 of 3 strokes
    const grooming = freshGrooming();
    for (const tool of ['curry', 'body', 'sponge', 'comb', 'hoofPick']) {
      for (const spot of Object.keys(grooming[tool])) grooming[tool][spot] = 3;
    }
    grooming.dandy = { legFL: 3, legFR: 1, legHL: 3, legHR: 3 };
    const store = storeWith({ horses: { 1: horseWith(1, { needs: { grooming } }) } });
    const view = horseView(store, 1);
    expect(view.toolsDone.dandy).toBe(false);
    expect(view.openSpots).toEqual({
      curry: [],
      dandy: ['legFR'],
      body: [],
      sponge: [],
      comb: [],
      hoofPick: [],
    });
    expect(horseView(storeWith(), 1).openSpots.dandy).toEqual([]);
  });

  it('shows needs, grooming progress, dirty box and extras', () => {
    const store = storeWith();
    applyRideNeeds(store, 1);
    careFor(store, 1, { type: 'feed', food: 'carrot' });
    careFor(store, 1, { type: 'groomStroke', tool: 'curry', spot: 'croup' });
    const view = horseView(store, 1);
    expect(view.open).toEqual(['hunger', 'thirst', 'grooming', 'sweaty']);
    expect(view.suggestedTool).toBe('curry');
    expect(view.toolsDone.curry).toBe(false);
    expect(view.grooming.curry.croup).toBe(1);
    expect(view.spotDirt.croup).toBeGreaterThan(0);
    expect(view.spotDirt.croup).toBeLessThan(1);
    expect(view.spotDirt.head).toBe(1);
    expect(view.extrasLeft).toBe(TUNING.stable.extrasLimit - 1);
    expect(view.boxState).toBe('dirty');
    expect(view.canBedDown).toBe(false);
  });

  it('is a copy: changing the view changes nothing', () => {
    const store = storeWith();
    applyRideNeeds(store, 1);
    const view = horseView(store, 1);
    view.grooming.curry.croup = 3;
    view.open.length = 0;
    expect(horseView(store, 1).grooming.curry.croup).toBe(0);
    expect(horseView(store, 1).open).toEqual(['hunger', 'thirst', 'grooming', 'sweaty']);
  });

  it.each([2, 0, 9, 1.5, '1', null, undefined])('is null for a free or invalid box (%s)', (box) => {
    expect(horseView(fakeStore(), box)).toBeNull();
  });
});

describe('selectedHorse, selectHorse', () => {
  it('returns the horse of the selected box with its coat and marking (A30)', () => {
    const store = storeWith({ horses: { 4: horseWith(4) }, selectedBox: 4 });
    expect(selectedHorse(store)).toMatchObject({ box: 4, coat: 'grey', marking: 'none' });
  });

  it('a selected box without a horse falls back to box 1 (A21)', () => {
    const store = storeWith({ selectedBox: 5 });
    expect(selectedHorse(store).box).toBe(1);
  });

  it('selects an occupied box and saves it at once (A12)', () => {
    const store = storeWith({ horses: { 3: horseWith(3) } });
    selectHorse(store, 3);
    expect(store.data.stable.selectedBox).toBe(3);
  });

  it('ignores free and invalid boxes without saving', () => {
    const store = storeWith();
    const seen = changesOf(store);
    for (const box of [2, 0, 9, 'x', null]) selectHorse(store, box);
    expect(seen).toHaveLength(0);
    expect(store.data.stable.selectedBox).toBe(1);
  });

  it('does not save when the box is already selected', () => {
    const store = storeWith();
    const seen = changesOf(store);
    selectHorse(store, 1);
    expect(seen).toHaveLength(0);
  });
});

describe('renameHorse', () => {
  const options = { defaultName: 'Star' };

  it('saves a trimmed own name', () => {
    const store = storeWith({ horses: { 3: horseWith(3) } });
    expect(renameHorse(store, 3, '  Comet  ', options)).toBe(true);
    expect(store.data.stable.horses[3].name).toBe('Comet');
  });

  it('typing the default name means "no own name" (A25)', () => {
    const store = storeWith({ horses: { 1: createStartHorse({ name: 'Blitz' }) } });
    expect(renameHorse(store, 1, 'Star', options)).toBe(true);
    expect(store.data.stable.horses[1].name).toBeNull();
  });

  it.each([
    ['empty', ''],
    ['blank', '   '],
    ['17 characters', 'x'.repeat(17)],
    ['no text', null],
    ['a number', 5],
  ])('rejects %s and keeps the last name (A27)', (_label, input) => {
    const store = storeWith({ horses: { 1: createStartHorse({ name: 'Blitz' }) } });
    const seen = changesOf(store);
    expect(renameHorse(store, 1, input, options)).toBe(false);
    expect(store.data.stable.horses[1].name).toBe('Blitz');
    expect(seen).toHaveLength(0);
  });

  it('returns false for a free box', () => {
    const store = storeWith();
    expect(renameHorse(store, 4, 'Comet', options)).toBe(false);
    expect(store.data.stable.horses[4]).toBeUndefined();
  });

  it('does not save an unchanged name', () => {
    const store = storeWith({ horses: { 1: createStartHorse({ name: 'Blitz' }) } });
    const seen = changesOf(store);
    expect(renameHorse(store, 1, 'Blitz')).toBe(true);
    expect(seen).toHaveLength(0);
  });

  it('works without options: every valid name is an own name', () => {
    const store = storeWith();
    renameHorse(store, 1, 'Star');
    expect(store.data.stable.horses[1].name).toBe('Star');
  });
});

describe('setHorseAppearance', () => {
  it('saves size, coat and marking and returns them (A12)', () => {
    const store = storeWith({ horses: { 3: horseWith(3) } });
    expect(setHorseAppearance(store, 3, { size: 'pony', coat: 'dun', marking: 'none' })).toEqual({
      size: 'pony',
      coat: 'dun',
      marking: 'none',
    });
    expect(store.data.stable.horses[3]).toMatchObject({
      size: 'pony',
      coat: 'dun',
      marking: 'none',
    });
  });

  it('changes only the given fields and ignores unknown values', () => {
    const store = storeWith({ horses: { 3: horseWith(3) } });
    expect(
      setHorseAppearance(store, 3, { coat: 'purple', marking: 'blaze', size: 'giant' }),
    ).toEqual({
      size: 'horse',
      coat: 'black',
      marking: 'blaze',
    });
  });

  it('does not touch the other horses', () => {
    const store = storeWith({ horses: { 3: horseWith(3) } });
    setHorseAppearance(store, 3, { coat: 'grey' });
    expect(store.data.stable.horses[1]).toEqual(createStartHorse());
  });

  it('returns null for a free box and saves nothing', () => {
    const store = storeWith();
    const seen = changesOf(store);
    expect(setHorseAppearance(store, 6, { coat: 'grey' })).toBeNull();
    expect(seen).toHaveLength(0);
  });

  it('saves nothing when nothing changes', () => {
    const store = storeWith();
    const seen = changesOf(store);
    setHorseAppearance(store, 1, { coat: 'bay' });
    setHorseAppearance(store, 1);
    expect(seen).toHaveLength(0);
  });
});

describe('setNameAnswered', () => {
  it('sets the flag once and then saves nothing', () => {
    const store = fakeStore();
    const seen = changesOf(store);
    setNameAnswered(store);
    setNameAnswered(store);
    expect(store.data.stable.nameAnswered).toBe(true);
    expect(stableView(store).nameAnswered).toBe(true);
    expect(seen).toHaveLength(1);
  });
});

describe('careFor', () => {
  const needy = (box = 1, patch = {}) => {
    const store = storeWith(box === 1 ? {} : { horses: { [box]: horseWith(box) } });
    applyRideNeeds(store, box);
    if (patch.needs) {
      store.data.stable.horses[box].needs = {
        ...store.data.stable.horses[box].needs,
        ...patch.needs,
      };
    }
    return store;
  };

  it('maps every action to the care rules', () => {
    const store = needy();
    expect(careFor(store, 1, { type: 'feed', food: 'hay' })).toMatchObject({
      reaction: 'eats',
      satisfied: 'hunger',
    });
    expect(careFor(store, 1, { type: 'water' })).toMatchObject({
      reaction: 'drinks',
      satisfied: 'thirst',
    });
    expect(careFor(store, 1, { type: 'groomStroke', tool: 'sponge', spot: 'head' }).reaction).toBe(
      'dirtFalls',
    );
    expect(careFor(store, 1, { type: 'groomSpot', tool: 'comb', spot: 'mane' }).reaction).toBe(
      'spotDone',
    );
    expect(careFor(store, 1, { type: 'pet' }).reaction).toBe('enjoysPet');
    expect(careFor(store, 1, { type: 'muckOut' }).reaction).toBe('mucked');
    expect(careFor(store, 1, { type: 'bedDown' }).reaction).toBe('bedded');
    expect(careFor(store, 1, { type: 'blanket', on: true }).reaction).toBe('blanketOn');
    expect(store.data.stable.horses[1].blanket).toBe(true);
    expect(careFor(store, 1, { type: 'dryWalk' })).toMatchObject({
      reaction: 'walkStart',
      satisfied: 'sweaty',
    });
    expect(careFor(store, 1, { type: 'wash' }).reaction).toBe('washStart');
    expect(store.data.stable.horses[1].blanket).toBe(false);
  });

  it('works on any box and leaves the others alone (A34)', () => {
    const store = needy(1);
    store.data.stable.horses[3] = horseWith(3, { needs: { hunger: true } });
    careFor(store, 3, { type: 'feed', food: 'hay' });
    expect(store.data.stable.horses[3].needs.hunger).toBe(false);
    expect(store.data.stable.horses[1].needs.hunger).toBe(true);
  });

  it('grooming one horse leaves the grooming of another horse unchanged', () => {
    const store = needy(1);
    store.data.stable.horses[3] = horseWith(3, { needs: { grooming: freshGrooming() } });
    const before = structuredClone(store.data.stable.horses[3].needs.grooming);
    careFor(store, 1, { type: 'groomSpot', tool: 'curry', spot: 'neckShoulder' });
    expect(store.data.stable.horses[1].needs.grooming.curry.neckShoulder).toBeGreaterThan(0);
    expect(store.data.stable.horses[3].needs.grooming).toEqual(before);
    const view = horseView(store, 3);
    expect(Object.values(view.toolsDone).every((done) => done === false)).toBe(true);
    expect(view.suggestedTool).toBe('curry');
  });

  it('a partial grooming progress is saved (A13)', () => {
    const store = needy();
    careFor(store, 1, { type: 'groomStroke', tool: 'curry', spot: 'croup' });
    careFor(store, 1, { type: 'groomStroke', tool: 'curry', spot: 'croup' });
    expect(store.data.stable.horses[1].needs.grooming.curry.croup).toBe(2);
  });

  it('extras count against the limit (A14)', () => {
    const store = needy();
    for (let i = 0; i < 5; i++) careFor(store, 1, { type: 'feed', food: 'apple' });
    expect(store.data.stable.horses[1].extrasGiven).toBe(TUNING.stable.extrasLimit);
  });

  it('the last open need counts as "cared" and raises the counter by one (A32)', () => {
    const store = needy();
    careFor(store, 1, { type: 'feed', food: 'hay' });
    careFor(store, 1, { type: 'water' });
    careFor(store, 1, { type: 'dryWalk' });
    expect(store.data.stable.caredCount).toBe(0);
    const outcome = careFor(store, 1, { type: 'groomSpot', tool: 'curry', spot: 'croup' });
    expect(outcome.cared).toBe(false);
    for (const tool of TOOLS) {
      for (const spot of Object.keys(store.data.stable.horses[1].needs.grooming?.[tool] ?? {})) {
        careFor(store, 1, { type: 'groomSpot', tool, spot });
      }
    }
    expect(store.data.stable.horses[1].needs.grooming).toBeNull();
    expect(store.data.stable.caredCount).toBe(1);
  });

  it('reports cared exactly once, with the action that closes the last need', () => {
    const store = needy(1, { needs: { thirst: false, sweaty: false, grooming: null } });
    const outcome = careFor(store, 1, { type: 'feed', food: 'hay' });
    expect(outcome).toMatchObject({ cared: true, satisfied: 'hunger', newHorses: [] });
    expect(store.data.stable.caredCount).toBe(1);
    expect(careFor(store, 1, { type: 'feed', food: 'hay' }).cared).toBe(false);
    expect(store.data.stable.caredCount).toBe(1);
  });

  it('only "sweaty" open: dry walk and wash both count (A33)', () => {
    for (const type of ['dryWalk', 'wash']) {
      const store = needy(1, { needs: { hunger: false, thirst: false, grooming: null } });
      expect(careFor(store, 1, { type }).cared).toBe(true);
      expect(store.data.stable.caredCount).toBe(1);
    }
  });

  it('two horses cared for each once: plus two (A34)', () => {
    const store = needy(1, { needs: { thirst: false, sweaty: false, grooming: null } });
    store.data.stable.horses[3] = horseWith(3, { needs: { hunger: true } });
    careFor(store, 1, { type: 'feed', food: 'hay' });
    careFor(store, 3, { type: 'feed', food: 'hay' });
    expect(store.data.stable.caredCount).toBe(2);
  });

  it('a horse ridden three times and then cared for counts once (A35)', () => {
    const store = storeWith();
    for (let i = 0; i < 3; i++) applyRideNeeds(store, 1);
    careFor(store, 1, { type: 'feed', food: 'hay' });
    careFor(store, 1, { type: 'water' });
    careFor(store, 1, { type: 'dryWalk' });
    store.data.stable.horses[1].needs.grooming = { curry: { croup: 0 } };
    for (const tool of TOOLS) {
      for (const spot of SPOTS) careFor(store, 1, { type: 'groomSpot', tool, spot });
    }
    expect(store.data.stable.caredCount).toBe(1);
  });

  it('an action on a horse with two or more open needs does not count (A36)', () => {
    const store = needy();
    const actions = [
      { type: 'feed', food: 'hay' },
      { type: 'water' },
      { type: 'dryWalk' },
      { type: 'pet' },
      { type: 'muckOut' },
      { type: 'bedDown' },
      { type: 'blanket', on: true },
    ];
    for (const action of actions) expect(careFor(store, 1, action).cared).toBe(false);
    expect(store.data.stable.caredCount).toBe(0);
  });

  it('an action on a horse without open needs never counts (A36)', () => {
    const store = storeWith();
    const actions = [
      { type: 'feed', food: 'hay' },
      { type: 'water' },
      { type: 'groomStroke', tool: 'curry', spot: 'croup' },
      { type: 'groomSpot', tool: 'curry', spot: 'croup' },
      { type: 'pet' },
      { type: 'muckOut' },
      { type: 'bedDown' },
      { type: 'dryWalk' },
      { type: 'wash' },
      { type: 'blanket', on: true },
      { type: 'blanket', on: false },
    ];
    for (const action of actions) expect(careFor(store, 1, action).cared).toBe(false);
    expect(store.data.stable.caredCount).toBe(0);
  });

  it('blanketRemoved is true when the action took the blanket off', () => {
    const store = storeWith({ horses: { 1: { ...createStartHorse(), blanket: true } } });
    applyRideNeeds(store, 1);
    expect(
      careFor(store, 1, { type: 'groomStroke', tool: 'curry', spot: 'croup' }).blanketRemoved,
    ).toBe(true);
    expect(
      careFor(store, 1, { type: 'groomStroke', tool: 'curry', spot: 'croup' }).blanketRemoved,
    ).toBe(false);
    careFor(store, 1, { type: 'blanket', on: true });
    expect(careFor(store, 1, { type: 'blanket', on: false }).blanketRemoved).toBe(true);
    careFor(store, 1, { type: 'blanket', on: true });
    expect(careFor(store, 1, { type: 'wash' }).blanketRemoved).toBe(true);
    expect(careFor(store, 1, { type: 'pet' }).blanketRemoved).toBe(false);
  });

  it('an unknown action gives the empty outcome and saves nothing', () => {
    const store = needy();
    const seen = changesOf(store);
    const empty = {
      reaction: null,
      satisfied: null,
      cared: false,
      blanketRemoved: false,
      newHorses: [],
    };
    for (const action of [
      { type: 'dance' },
      {},
      null,
      undefined,
      'feed',
      { type: 'feed', food: 'bread' },
    ]) {
      expect(careFor(store, 1, action)).toEqual(empty);
    }
    expect(seen).toHaveLength(0);
  });

  it('a free or invalid box gives the empty outcome', () => {
    const store = storeWith();
    const empty = {
      reaction: null,
      satisfied: null,
      cared: false,
      blanketRemoved: false,
      newHorses: [],
    };
    for (const box of [2, 0, 9, null]) expect(careFor(store, box, { type: 'pet' })).toEqual(empty);
  });

  it('saves nothing when the action changes nothing', () => {
    const store = needy();
    const seen = changesOf(store);
    careFor(store, 1, { type: 'pet' });
    careFor(store, 1, { type: 'bedDown' });
    expect(seen).toHaveLength(0);
  });

  it('saves every change at once', () => {
    const store = needy();
    const seen = changesOf(store);
    careFor(store, 1, { type: 'feed', food: 'hay' });
    expect(seen).toHaveLength(1);
    expect(seen[0].horses[1].needs.hunger).toBe(false);
  });
});

describe('applyRideNeeds, takeOffBlanket', () => {
  it('opens the needs, dirties the box and renews the extras (A35)', () => {
    const store = storeWith({ horses: { 1: { ...createStartHorse(), extrasGiven: 3 } } });
    applyRideNeeds(store, 1);
    expect(horseView(store, 1)).toMatchObject({
      open: ['hunger', 'thirst', 'grooming', 'sweaty'],
      boxState: 'dirty',
      extrasLeft: TUNING.stable.extrasLimit,
    });
  });

  it('a new ride starts the grooming fresh', () => {
    const store = storeWith();
    applyRideNeeds(store, 1);
    careFor(store, 1, { type: 'groomStroke', tool: 'curry', spot: 'croup' });
    applyRideNeeds(store, 1);
    expect(store.data.stable.horses[1].needs.grooming.curry.croup).toBe(0);
  });

  it('does nothing for a free box', () => {
    const store = storeWith();
    const seen = changesOf(store);
    applyRideNeeds(store, 2);
    takeOffBlanket(store, 2);
    expect(seen).toHaveLength(0);
  });

  it('takeOffBlanket removes the blanket, only when there is one', () => {
    const store = storeWith({ horses: { 1: { ...createStartHorse(), blanket: true } } });
    const seen = changesOf(store);
    takeOffBlanket(store, 1);
    takeOffBlanket(store, 1);
    expect(store.data.stable.horses[1].blanket).toBe(false);
    expect(seen).toHaveLength(1);
  });
});

describe('syncMoveIns, pendingMoveIns, moveIn', () => {
  const finished = { faults: 0, timeCs: 1, stars: 1 };
  const badges = (n) =>
    Object.fromEntries(
      ['firstJump', 'jumpMouse', 'clean', 'oxerPro', 'comboPro', 'allOpen']
        .slice(0, n)
        .map((id) => [id, '2026-01-01T00:00:00.000Z']),
    );

  it('notes the conditions that are already met, silently (A39, A40)', () => {
    const progress = { courses: { 1: finished, 3: finished }, badges: badges(3) };
    const store = storeWith({}, progress);
    expect(syncMoveIns(store)).toEqual([2, 3, 5]);
    expect(store.data.stable.metBoxes).toEqual([2, 3, 5]);
    expect(pendingMoveIns(store)).toEqual([2, 3, 5]);
    expect(Object.keys(store.data.stable.horses)).toEqual(['1']);
  });

  it('a second call finds nothing new and saves nothing (A41)', () => {
    const store = storeWith({}, { courses: { 1: finished } });
    syncMoveIns(store);
    const seen = changesOf(store);
    expect(syncMoveIns(store)).toEqual([]);
    expect(seen).toHaveLength(0);
  });

  it('writes only metBoxes', () => {
    const store = storeWith({}, { courses: { 1: finished } });
    const before = structuredClone(store.data.stable);
    syncMoveIns(store);
    expect({ ...store.data.stable, metBoxes: [] }).toEqual({ ...before, metBoxes: [] });
  });

  it('counts a course only when it has a result entry', () => {
    const store = storeWith({}, { courses: { 2: finished, 5: 'x' } });
    expect(syncMoveIns(store)).toEqual([]);
  });

  it('keeps a box in metBoxes after the move-in (A41)', () => {
    const store = storeWith({}, { courses: { 1: finished } });
    syncMoveIns(store);
    moveIn(store, 2);
    expect(syncMoveIns(store)).toEqual([]);
    expect(store.data.stable.metBoxes).toEqual([2]);
    expect(pendingMoveIns(store)).toEqual([]);
  });

  it('moveIn gives the box its default horse in the basic state (A42)', () => {
    const store = storeWith({ metBoxes: [5] });
    const view = moveIn(store, 5);
    expect(view).toMatchObject({
      box: 5,
      size: 'pony',
      coat: 'pinto',
      marking: 'snip',
      name: null,
      open: [],
    });
    expect(store.data.stable.horses[5]).toEqual(createMoveInHorse(5));
    expect(pendingMoveIns(store)).toEqual([]);
  });

  it('moveIn without a pending move-in changes nothing and gives the view of the box', () => {
    const store = storeWith();
    const seen = changesOf(store);
    expect(moveIn(store, 5)).toBeNull();
    expect(moveIn(store, 1).box).toBe(1);
    expect(seen).toHaveLength(0);
  });

  describe('care count moves in horse 7 and 8 (A37, A38)', () => {
    const closeLastNeed = (store) => {
      store.data.stable.horses[1] = {
        ...createStartHorse(),
        needs: { ...createStartHorse().needs, hunger: true },
      };
      return careFor(store, 1, { type: 'feed', food: 'hay' });
    };

    it.each([
      [4, 7],
      [14, 8],
    ])('the action that reaches the count from %s notes box %s and reports it', (count, box) => {
      const store = storeWith({ caredCount: count });
      const outcome = closeLastNeed(store);
      expect(outcome.newHorses).toEqual([box]);
      expect(store.data.stable.metBoxes).toContain(box);
      expect(pendingMoveIns(store)).toContain(box);
      expect(closeLastNeed(store).newHorses).toEqual([]);
    });

    it('all eight boxes taken and noted: the action that reaches 16 reports no new horse', () => {
      const horses = Object.fromEntries([2, 3, 4, 5, 6, 7, 8].map((box) => [box, horseWith(box)]));
      const store = storeWith({ caredCount: 15, horses, metBoxes: [2, 3, 4, 5, 6, 7, 8] });
      const outcome = closeLastNeed(store);
      expect(outcome.newHorses).toEqual([]);
      expect(store.data.stable.caredCount).toBe(16);
      expect(pendingMoveIns(store)).toEqual([]);
    });

    it('a condition met earlier but not noted stays silent', () => {
      const store = storeWith({ caredCount: 4 }, { courses: { 1: finished } });
      const outcome = closeLastNeed(store);
      expect(outcome.newHorses).toEqual([7]);
      expect(store.data.stable.metBoxes).toEqual([2, 7]);
    });

    it('counts below the limit report nothing', () => {
      const store = storeWith({ caredCount: 2 });
      expect(closeLastNeed(store).newHorses).toEqual([]);
    });
  });
});

describe('resetStable (A43-A46, A48)', () => {
  const messy = () =>
    storeWith(
      {
        horses: {
          1: {
            ...createStartHorse({ name: 'Blitz' }),
            size: 'horse',
            coat: 'grey',
            boxState: 'dirty',
            blanket: true,
            extrasGiven: 2,
          },
          3: horseWith(3),
          7: horseWith(7),
        },
        selectedBox: 3,
        caredCount: 7,
        metBoxes: [2, 3, 7],
        nameAnswered: true,
      },
      { courses: { 1: { faults: 0, timeCs: 1, stars: 1 } } },
    );

  it('only the start horse stays, with name and looks, in the basic state', () => {
    const store = messy();
    store.data.stable.horses[1].needs.hunger = true;
    resetStable(store);
    expect(store.data.stable).toMatchObject({
      selectedBox: 1,
      caredCount: 0,
      metBoxes: [],
      nameAnswered: true,
    });
    expect(Object.keys(store.data.stable.horses)).toEqual(['1']);
    expect(store.data.stable.horses[1]).toEqual({
      ...createStartHorse({ name: 'Blitz' }),
      coat: 'grey',
    });
    expect(pendingMoveIns(store)).toEqual([]);
  });

  it('a condition that is met again is reported again (A48)', () => {
    const store = messy();
    resetStable(store);
    expect(syncMoveIns(store)).toEqual([2]);
  });

  it('works on a fresh stable too', () => {
    const store = fakeStore();
    resetStable(store);
    expect(store.data.stable).toEqual({ ...stableDefaults() });
  });
});

describe('concentrate feed (R46, R47)', () => {
  it('the care action "concentrate" gives the portion and counts nothing as cared for', () => {
    const open = { hunger: true, thirst: false, sweaty: false, grooming: freshGrooming() };
    const store = storeWith({ horses: { 2: horseWith(2, { needs: open }) }, caredCount: 1 });
    const out = careFor(store, 2, { type: 'concentrate', kind: 'pellets' });
    expect(out).toMatchObject({ reaction: 'concentrate', satisfied: null, cared: false });
    expect(store.data.stable.horses[2]).toMatchObject({ boost: true, needs: open });
    expect(store.data.stable.caredCount).toBe(1);
    expect(careFor(store, 2, { type: 'concentrate', kind: 'oats' }).reaction).toBe(
      'alreadyBoosted',
    );
  });

  it('the care action "concentrate" ignores an unknown kind and a free box', () => {
    const store = storeWith({ horses: { 2: horseWith(2) } });
    const seen = changesOf(store);
    expect(careFor(store, 2, { type: 'concentrate', kind: 'carrot' }).reaction).toBeNull();
    expect(careFor(store, 5, { type: 'concentrate', kind: 'oats' }).reaction).toBeNull();
    expect(store.data.stable.horses[2].boost).toBe(false);
    expect(seen).toHaveLength(0);
  });

  it('the view and the selected horse report the unused portion', () => {
    const store = storeWith({ horses: { 2: horseWith(2, { boost: true }) }, selectedBox: 2 });
    expect(horseView(store, 2).boost).toBe(true);
    expect(horseView(store, 1).boost).toBe(false);
    expect(selectedHorse(store).boost).toBe(true);
    expect(stableView(store).boxes[1].horse.boost).toBe(true);
  });

  it('giving it saves at once and reacts with "concentrate"', () => {
    const store = storeWith({ horses: { 2: horseWith(2) } });
    const seen = changesOf(store);
    expect(giveConcentrate(store, 2, 'muesli')).toEqual({ reaction: 'concentrate' });
    expect(store.data.stable.horses[2].boost).toBe(true);
    expect(seen).toHaveLength(1);
  });

  it('it changes no need, no extra, not the cared-for counter and no other horse', () => {
    const open = { hunger: true, thirst: true, sweaty: false, grooming: freshGrooming() };
    const store = storeWith({
      horses: { 2: horseWith(2, { needs: open, extrasGiven: 2 }), 3: horseWith(3) },
      caredCount: 4,
    });
    const before = structuredClone(store.data.stable);
    giveConcentrate(store, 2, 'pellets');
    const after = store.data.stable;
    expect(after.horses[2]).toEqual({ ...before.horses[2], boost: true });
    expect(after.horses[3]).toEqual(before.horses[3]);
    expect(after.horses[1]).toEqual(before.horses[1]);
    expect(after.caredCount).toBe(4);
  });

  it('a horse that has its portion already reacts with "alreadyBoosted" and saves nothing', () => {
    const store = storeWith({ horses: { 2: horseWith(2, { boost: true }) } });
    const seen = changesOf(store);
    expect(giveConcentrate(store, 2, 'oats')).toEqual({ reaction: 'alreadyBoosted' });
    expect(seen).toHaveLength(0);
  });

  it('a free box, an invalid box or an unknown kind saves nothing and has no reaction', () => {
    const store = storeWith();
    const seen = changesOf(store);
    expect(giveConcentrate(store, 5, 'oats')).toEqual({ reaction: null });
    expect(giveConcentrate(store, 0, 'oats')).toEqual({ reaction: null });
    expect(giveConcentrate(store, 1, 'hay')).toEqual({ reaction: null });
    expect(seen).toHaveLength(0);
    expect(store.data.stable.horses[1].boost).toBe(false);
  });

  it('consuming it saves at once and reports that there was one', () => {
    const store = storeWith({ horses: { 2: horseWith(2, { boost: true }) } });
    const seen = changesOf(store);
    expect(consumeConcentrate(store, 2)).toBe(true);
    expect(store.data.stable.horses[2].boost).toBe(false);
    expect(seen).toHaveLength(1);
    expect(consumeConcentrate(store, 2)).toBe(false);
    expect(seen).toHaveLength(1);
  });

  it('consuming touches only that horse and nothing for a free box', () => {
    const store = storeWith({
      horses: { 2: horseWith(2, { boost: true }), 3: horseWith(3, { boost: true }) },
    });
    expect(consumeConcentrate(store, 4)).toBe(false);
    expect(consumeConcentrate(store, 2)).toBe(true);
    expect(store.data.stable.horses[3].boost).toBe(true);
  });

  it('a save without the field reads as none', () => {
    const store = storeWith();
    delete store.data.stable.horses[1].boost;
    expect(selectedHorse(store).boost).toBe(false);
    expect(consumeConcentrate(store, 1)).toBe(false);
  });
});

describe('the place of a horse (R43, STA-033b)', () => {
  it('a horse view tells the place; a new horse stands in its box', () => {
    const store = storeWith({ horses: { 3: horseWith(3) } });
    expect(horseView(store, 1).place).toBe('box');
    expect(stableView(store).boxes[2].horse.place).toBe('box');
    expect(selectedHorse(store).place).toBe('box');
  });

  it('sendOut puts the horse on the pasture and saves it at once (R43)', () => {
    const store = storeWith();
    const seen = changesOf(store);
    expect(sendOut(store, 1)).toBe(true);
    expect(horseView(store, 1).place).toBe('pasture');
    expect(store.data.stable.horses[1].place).toBe('pasture');
    expect(seen).toHaveLength(1);
  });

  it('sendOut keeps everything else of the horse, also its box state and needs (R43)', () => {
    const store = storeWith({
      horses: { 2: horseWith(2, { boxState: 'dirty', blanket: true, needs: { hunger: true } }) },
    });
    const before = structuredClone(store.data.stable.horses[2]);
    expect(sendOut(store, 2)).toBe(true);
    expect(store.data.stable.horses[2]).toEqual({ ...before, place: 'pasture' });
  });

  it('bringIn puts the horse back into its box', () => {
    const store = storeWith({ horses: { 2: horseWith(2, { place: 'pasture' }) } });
    expect(bringIn(store, 2)).toBe(true);
    expect(horseView(store, 2).place).toBe('box');
  });

  it('changes nothing and saves nothing when the horse is already there or the box is free', () => {
    const store = storeWith({ horses: { 2: horseWith(2, { place: 'pasture' }) } });
    const seen = changesOf(store);
    expect(sendOut(store, 2)).toBe(false);
    expect(bringIn(store, 1)).toBe(false);
    expect(sendOut(store, 5)).toBe(false);
    expect(bringIn(store, 5)).toBe(false);
    for (const bad of [0, 9, 1.5, '1', null, undefined]) {
      expect(sendOut(store, bad)).toBe(false);
      expect(bringIn(store, bad)).toBe(false);
    }
    expect(seen).toEqual([]);
  });

  it('a horse out on the pasture stays selectable and keeps being the chosen one (R8)', () => {
    const store = storeWith({ horses: { 3: horseWith(3) }, selectedBox: 3 });
    sendOut(store, 3);
    expect(selectedHorse(store)).toMatchObject({ box: 3, place: 'pasture' });
    selectHorse(store, 3);
    expect(stableView(store).selectedBox).toBe(3);
  });

  it('the place survives a new service on the same save (R43)', () => {
    const store = storeWith({ horses: { 2: horseWith(2) } });
    sendOut(store, 2);
    expect(horseView(store, 2).place).toBe('pasture');
    // the "new service": every read goes through the store again
    expect(stableView(store).boxes[1].horse.place).toBe('pasture');
  });

  it('reset puts the start horse back in its box (R33)', () => {
    const store = storeWith();
    sendOut(store, 1);
    resetStable(store);
    expect(horseView(store, 1).place).toBe('box');
  });

  describe('autoMoveHorse', () => {
    const horses = () => ({ 2: horseWith(2), 3: horseWith(3, { place: 'pasture' }) });

    it('moves one horse by chance and saves the new place with the start of the change', () => {
      const store = storeWith({ horses: horses() });
      const move = autoMoveHorse(store, { focusBox: 1, pinned: [], busy: false }, createRng(3));
      expect(move).not.toBeNull();
      const horse = store.data.stable.horses[move.box];
      expect(horse.place).toBe(move.to);
      expect([2, 3]).toContain(move.box);
    });

    it('never moves the horse in front of the camera nor one the child brought', () => {
      for (let seed = 1; seed <= 60; seed += 1) {
        const store = storeWith({ horses: horses() });
        const move = autoMoveHorse(
          store,
          { focusBox: 2, pinned: [1], busy: false },
          createRng(seed),
        );
        expect(move).toEqual({ box: 3, to: 'box' });
      }
    });

    it('moves nobody while a change runs and when nobody may go', () => {
      const store = storeWith({ horses: horses() });
      const before = structuredClone(store.data.stable);
      expect(
        autoMoveHorse(store, { focusBox: null, pinned: [], busy: true }, createRng(1)),
      ).toBeNull();
      expect(
        autoMoveHorse(store, { focusBox: 1, pinned: [2, 3], busy: false }, createRng(1)),
      ).toBeNull();
      expect(store.data.stable).toEqual(before);
    });

    it('a horse with an open need does not go out by itself', () => {
      const store = storeWith({ horses: { 1: horseWith(1, { needs: { thirst: true } }) } });
      expect(
        autoMoveHorse(store, { focusBox: null, pinned: [], busy: false }, createRng(1)),
      ).toBeNull();
    });
  });
});
