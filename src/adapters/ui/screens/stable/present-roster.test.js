import { describe, expect, it } from 'vitest';
import {
  insideBoxes,
  NEED_SELECTION,
  outsideBoxes,
  pastureEntries,
  presentBoxes,
  presentHorse,
} from './present-roster.js';

const ALL_ON = { feed: true, groom: true, box: true, afterRide: true };
const ALL_OFF = { feed: false, groom: false, box: false, afterRide: false };

/** A horse view right after a ride: all four needs open, dirty coat, dirty box. */
function needyView() {
  return {
    box: 1,
    name: 'Blitz',
    nameKey: 'stable.box1.name',
    size: 'horse',
    coat: 'bay',
    marking: 'star',
    open: ['hunger', 'thirst', 'grooming', 'sweaty'],
    grooming: { curry: { neck: 0 }, hoofPick: { hoofFL: 2 } },
    toolsDone: { curry: false, hoofPick: false },
    openSpots: { curry: ['neck'], hoofPick: ['hoofFL'] },
    suggestedTool: 'curry',
    spotDirt: { neck: 1, hoofFL: 0.5 },
    extrasLeft: 3,
    boxState: 'dirty',
    canBedDown: false,
    blanket: false,
  };
}

/** A deep, frozen copy: any write into it throws. */
function deepFreeze(value) {
  if (value && typeof value === 'object') {
    for (const inner of Object.values(value)) deepFreeze(inner);
    Object.freeze(value);
  }
  return value;
}

describe('NEED_SELECTION', () => {
  it('names the selection that fulfils each need', () => {
    expect(NEED_SELECTION).toEqual({
      hunger: 'feed',
      thirst: 'feed',
      grooming: 'groom',
      sweaty: 'afterRide',
    });
  });
});

describe('presentHorse', () => {
  it('shows the stored view unchanged while every selection is available', () => {
    const view = needyView();
    expect(presentHorse(view, ALL_ON)).toEqual(needyView());
  });

  it('shows a cared-for horse while every selection is greyed out', () => {
    const shown = presentHorse(needyView(), ALL_OFF);
    expect(shown.open).toEqual([]);
    expect(shown.spotDirt).toEqual({ neck: 0, hoofFL: 0 });
    expect(shown.grooming).toBeNull();
    expect(shown.suggestedTool).toBeNull();
    expect(shown.toolsDone).toEqual({ curry: true, hoofPick: true });
    expect(shown.openSpots).toEqual({ curry: [], hoofPick: [] });
    expect(shown.boxState).toBe('clean');
    expect(shown.canBedDown).toBe(true);
    // name, looks, extras and blanket are no need: they stay
    expect(shown).toMatchObject({ name: 'Blitz', coat: 'bay', extrasLeft: 3, blanket: false });
  });

  it('"Feed" greyed out hides hunger and thirst only', () => {
    const shown = presentHorse(needyView(), { ...ALL_ON, feed: false });
    expect(shown.open).toEqual(['grooming', 'sweaty']);
    expect(shown.spotDirt).toEqual({ neck: 1, hoofFL: 0.5 });
    expect(shown.boxState).toBe('dirty');
  });

  it('"Groom" greyed out hides the dirt on the coat only', () => {
    const shown = presentHorse(needyView(), { ...ALL_ON, groom: false });
    expect(shown.open).toEqual(['hunger', 'thirst', 'sweaty']);
    expect(shown.spotDirt).toEqual({ neck: 0, hoofFL: 0 });
    expect(shown.grooming).toBeNull();
    expect(shown.toolsDone).toEqual({ curry: true, hoofPick: true });
    expect(shown.suggestedTool).toBeNull();
    expect(shown.boxState).toBe('dirty');
  });

  it('"After the ride" greyed out hides the sweat only', () => {
    const shown = presentHorse(needyView(), { ...ALL_ON, afterRide: false });
    expect(shown.open).toEqual(['hunger', 'thirst', 'grooming']);
    expect(shown.boxState).toBe('dirty');
  });

  it('"Box" greyed out shows a clean box only', () => {
    const shown = presentHorse(needyView(), { ...ALL_ON, box: false });
    expect(shown.open).toEqual(['hunger', 'thirst', 'grooming', 'sweaty']);
    expect(shown.boxState).toBe('clean');
    expect(shown.canBedDown).toBe(true);
    expect(presentHorse({ ...needyView(), boxState: 'mucked' }, { box: false }).boxState).toBe(
      'clean',
    );
  });

  it('treats a missing availability as greyed out', () => {
    expect(presentHorse(needyView(), {}).open).toEqual([]);
    expect(presentHorse(needyView(), undefined).open).toEqual([]);
  });

  it('never changes the stored view object', () => {
    const view = deepFreeze(needyView());
    expect(() => presentHorse(view, ALL_OFF)).not.toThrow();
    expect(view).toEqual(needyView());
  });

  it('gives the same object back when nothing is hidden', () => {
    const view = needyView();
    expect(presentHorse(view, ALL_ON)).toBe(view);
    const cared = {
      ...view,
      open: [],
      grooming: null,
      toolsDone: { curry: true, hoofPick: true },
      openSpots: { curry: [], hoofPick: [] },
      suggestedTool: null,
      spotDirt: { neck: 0, hoofFL: 0 },
      boxState: 'clean',
      canBedDown: true,
    };
    expect(presentHorse(cared, ALL_OFF)).toBe(cared);
  });

  it('passes a free box (null) through', () => {
    expect(presentHorse(null, ALL_OFF)).toBeNull();
  });
});

describe('presentBoxes', () => {
  it('presents every horse of StableView.boxes and keeps the boxes themselves', () => {
    const boxes = deepFreeze([
      { box: 1, condition: null, horse: needyView() },
      { box: 2, condition: { type: 'course', n: 1 }, horse: null },
    ]);
    const shown = presentBoxes(boxes, { ...ALL_OFF, feed: true });
    expect(shown).toHaveLength(2);
    expect(shown[0]).toMatchObject({ box: 1, condition: null });
    expect(shown[0].horse.open).toEqual(['hunger', 'thirst']);
    expect(shown[0].horse.boxState).toBe('clean');
    expect(shown[1]).toEqual({ box: 2, condition: { type: 'course', n: 1 }, horse: null });
    expect(boxes[0].horse.open).toEqual(['hunger', 'thirst', 'grooming', 'sweaty']);
  });

  it('copes with a missing list', () => {
    expect(presentBoxes(undefined, ALL_OFF)).toEqual([]);
  });
});

describe('the places of the horses (STA-033b)', () => {
  const boxes = [
    { box: 1, horse: { size: 'horse', coat: 'bay', marking: 'star', blanket: true, place: 'box' } },
    { box: 2, horse: null },
    {
      box: 3,
      horse: { size: 'pony', coat: 'black', marking: 'none', blanket: false, place: 'pasture' },
    },
    {
      box: 4,
      horse: { size: 'horse', coat: 'bay', marking: 'none', blanket: false, place: 'pasture' },
    },
  ];

  it('lists the boxes with a horse inside and outside', () => {
    expect(insideBoxes(boxes)).toEqual([1]);
    expect(outsideBoxes(boxes)).toEqual([3, 4]);
    expect(outsideBoxes(undefined)).toEqual([]);
  });

  it('gives the scene the look and the blanket of the horses on the pasture', () => {
    expect(pastureEntries(boxes)).toEqual([
      { box: 3, appearance: { size: 'pony', coat: 'black', marking: 'none' }, blanket: false },
      { box: 4, appearance: { size: 'horse', coat: 'bay', marking: 'none' }, blanket: false },
    ]);
  });
});
