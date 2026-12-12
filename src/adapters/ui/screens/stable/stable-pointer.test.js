import { describe, expect, it } from 'vitest';
import { SELECTION_ITEMS } from '../../../../application/stable-flow.js';
import { TOOLS } from '../../../../domain/stable/grooming.js';
import { gestureRoute, isFoodPress, pickQuery, pointerAction } from './stable-pointer.js';

const state = (view, extra = {}) => ({
  view,
  box: 3,
  selection: null,
  held: 'hand',
  run: null,
  ...extra,
});
const close = (held, extra = {}) => state('close', { selection: 'feed', held, ...extra });
const TAP = { type: 'tap' };
const STROKE = { type: 'stroke' };
const BOX_HIT = { kind: 'box', box: 5 };
const PET_HIT = { kind: 'pet', spot: 'neckShoulder', box: 3, point: { x: 1, y: 2, z: 3 } };

describe('pickQuery', () => {
  it('the aisle asks for box hits', () => {
    expect(pickQuery(state('aisle'), { dragged: false })).toEqual({ filter: 'box' });
  });

  it.each(['editor', 'rideChoice', 'moveIn', 'help'])('%s does not pick', (view) => {
    expect(pickQuery(state(view), { dragged: false })).toBeNull();
  });

  it('tackUp asks for the horse only (STA-030)', () => {
    expect(pickQuery(state('tackUp'), { dragged: false })).toEqual({ filter: 'horse' });
    expect(pickQuery(state('tackUp'), { dragged: true })).toEqual({ filter: 'horse' });
  });

  it('leadOut does not pick', () => {
    expect(pickQuery(state('leadOut'), { dragged: false })).toBeNull();
  });

  it('is null without a state', () => {
    expect(pickQuery(null, { dragged: false })).toBeNull();
  });

  it('the close view with the hand asks for the petting place', () => {
    expect(pickQuery(state('close'), { dragged: false })).toEqual({ filter: 'pet' });
    expect(pickQuery(state('close'), { dragged: true })).toEqual({ filter: 'pet' });
  });

  it.each(TOOLS)('tool %s asks for a spot of that tool', (tool) => {
    for (const dragged of [false, true]) {
      expect(pickQuery(close(tool), { dragged })).toEqual({ filter: 'spot', tool });
    }
  });

  it('a tool passes the open spots of the horse on (the far leg behind a clean near one)', () => {
    const horse = { openSpots: { dandy: ['legFR'], hoofPick: [] } };
    expect(pickQuery(close('dandy'), { dragged: true, horse })).toEqual({
      filter: 'spot',
      tool: 'dandy',
      open: ['legFR'],
    });
    expect(pickQuery(close('hoofPick'), { horse })).toEqual({
      filter: 'spot',
      tool: 'hoofPick',
      open: [],
    });
    expect(pickQuery(close('curry'), { horse })).toEqual({ filter: 'spot', tool: 'curry' });
    expect(pickQuery(close('hand'), { horse })).toEqual({ filter: 'pet' });
  });

  it.each(['hay', 'treat', 'carrot', 'apple'])('food %s: dragged mouth, tapped horse', (item) => {
    expect(pickQuery(close(item), { dragged: true })).toEqual({ filter: 'mouth' });
    expect(pickQuery(close(item), { dragged: false })).toEqual({ filter: 'horse' });
  });

  it('water asks for the trough', () => {
    for (const dragged of [false, true]) {
      expect(pickQuery(close('water'), { dragged })).toEqual({ filter: 'trough' });
    }
  });

  it.each(['fork', 'straw'])('%s asks for the bedding', (item) => {
    for (const dragged of [false, true]) {
      expect(pickQuery(close(item), { dragged })).toEqual({ filter: 'bedding' });
    }
  });

  it.each(['dryWalk', 'wash', 'blanket'])('the item %s of the after-ride picks nothing', (item) => {
    expect(pickQuery(close(item, { selection: 'afterRide' }), { dragged: false })).toBeNull();
  });

  it('a run picks nothing', () => {
    expect(pickQuery(close('hand', { run: 'wash' }), { dragged: false })).toBeNull();
    expect(pickQuery(state('close', { run: 'dryWalk' }), { dragged: true })).toBeNull();
  });

  it('every item of every selection has a query or is an after-ride item', () => {
    for (const [selection, items] of Object.entries(SELECTION_ITEMS)) {
      for (const item of items) {
        const query = pickQuery(close(item, { selection }), { dragged: false });
        if (selection === 'afterRide') expect(query).toBeNull();
        else expect(query, item).not.toBeNull();
      }
    }
  });
});

describe('isFoodPress', () => {
  it.each(SELECTION_ITEMS.feed)('%s counts as food', (item) => {
    expect(isFoodPress(close(item))).toBe(true);
  });
  it.each(['hand', 'fork', 'curry', 'wash'])('%s does not', (item) => {
    expect(isFoodPress(close(item))).toBe(false);
  });
  it('is false without a state or in another view', () => {
    expect(isFoodPress(null)).toBe(false);
    expect(isFoodPress(state('aisle', { held: 'hay' }))).toBe(false);
  });
});

describe('pointerAction', () => {
  it('a tap on a box in the aisle is tapBox with that box', () => {
    expect(pointerAction(state('aisle'), TAP, BOX_HIT)).toEqual({ type: 'tapBox', box: 5 });
  });

  it('works from another box than the shown one (a tap is enough)', () => {
    expect(pointerAction({ ...state('aisle'), box: 1 }, TAP, { kind: 'box', box: 8 })).toEqual({
      type: 'tapBox',
      box: 8,
    });
  });

  it('a tap that hits nothing does nothing', () => {
    expect(pointerAction(state('aisle'), TAP, null)).toBeNull();
    expect(pointerAction(state('aisle'), TAP, undefined)).toBeNull();
    expect(pointerAction(state('close'), TAP, null)).toBeNull();
  });

  it('a hit of another kind does nothing in the aisle', () => {
    expect(pointerAction(state('aisle'), TAP, { kind: 'horse', box: 5 })).toBeNull();
  });

  it.each(['down', 'move', 'up', 'cancel', 'stroke'])(
    '%s is not a tap and does nothing in the aisle',
    (type) => {
      expect(pointerAction(state('aisle'), { type }, BOX_HIT)).toBeNull();
    },
  );

  it.each(['editor', 'rideChoice', 'moveIn', 'help'])('the %s view does nothing', (view) => {
    expect(pointerAction(state(view), TAP, BOX_HIT)).toBeNull();
    expect(pointerAction(state(view), TAP, PET_HIT)).toBeNull();
  });

  it('does nothing for a broken hit or without a state', () => {
    expect(pointerAction(state('aisle'), TAP, { kind: 'box' })).toBeNull();
    expect(pointerAction(state('aisle'), TAP, { kind: 'box', box: 'x' })).toBeNull();
    expect(pointerAction(null, TAP, BOX_HIT)).toBeNull();
    expect(pointerAction(state('aisle'), null, BOX_HIT)).toBeNull();
  });

  describe('petting with the hand', () => {
    it('a tap on the petting place pets with two strokes at the point', () => {
      expect(pointerAction(state('close'), TAP, PET_HIT)).toEqual({
        type: 'pet',
        point: PET_HIT.point,
        strokes: 2,
      });
    });

    it('a tap acts even while the game is busy (a new tap jumps at once)', () => {
      expect(pointerAction(state('close'), TAP, PET_HIT, { busy: true })).toEqual({
        type: 'pet',
        point: PET_HIT.point,
        strokes: 2,
      });
    });

    it('a stroke pets without a stroke of the symbol (the symbol follows the finger)', () => {
      expect(pointerAction(state('close'), STROKE, PET_HIT, { busy: false })).toEqual({
        type: 'pet',
        point: PET_HIT.point,
        strokes: 0,
      });
      expect(pointerAction(state('close'), STROKE, PET_HIT)).toEqual({
        type: 'pet',
        point: PET_HIT.point,
        strokes: 0,
      });
    });

    it('a stroke while busy does nothing (no snort at every way)', () => {
      expect(pointerAction(state('close'), STROKE, PET_HIT, { busy: true })).toBeNull();
    });

    it('works with a selection open as long as the hand is held', () => {
      expect(pointerAction(close('hand'), TAP, PET_HIT)).toMatchObject({ type: 'pet' });
    });

    it('does nothing for other hits, no hit, a held item or a run', () => {
      expect(pointerAction(state('close'), TAP, { kind: 'spot', spot: 'neck', box: 3 })).toBeNull();
      expect(pointerAction(state('close'), TAP, { kind: 'horse', box: 3 })).toBeNull();
      expect(pointerAction(state('close'), TAP, null)).toBeNull();
      expect(pointerAction(close('hay'), TAP, PET_HIT)).toBeNull();
      expect(pointerAction(state('close', { run: 'wash' }), TAP, PET_HIT)).toBeNull();
    });

    it('does nothing for a pet hit without a point or for other event types', () => {
      expect(pointerAction(state('close'), TAP, { kind: 'pet', box: 3 })).toBeNull();
      for (const type of ['down', 'move', 'up', 'cancel', 'drop']) {
        expect(pointerAction(state('close'), { type }, PET_HIT)).toBeNull();
      }
    });
  });
});

describe('gestureRoute', () => {
  it('sends a gesture with the hand to the pet', () => {
    expect(gestureRoute(state('close'))).toBe('hand');
    expect(gestureRoute(close('hand'))).toBe('hand');
  });

  it.each(['hay', 'fork', 'straw', 'water', ...TOOLS])(
    'sends a gesture with %s to the open selection',
    (held) => {
      expect(gestureRoute(close(held))).toBe('selection');
    },
  );

  it('does not hold the gesture of a selection back while a reaction plays (no busy input)', () => {
    // the state carries no busy flag: the route is the same at any moment of a reaction
    expect(gestureRoute({ ...close('fork'), busy: true })).toBe('selection');
  });

  it('gives nothing during a run, outside the close view or without a state', () => {
    expect(gestureRoute(close('fork', { run: 'wash' }))).toBeNull();
    expect(gestureRoute(state('close', { run: 'dryWalk' }))).toBeNull();
    for (const view of ['aisle', 'editor', 'rideChoice', 'moveIn', 'help']) {
      expect(gestureRoute(state(view)), view).toBeNull();
    }
    expect(gestureRoute(null)).toBeNull();
  });

  it('gives nothing for an item held without an open selection', () => {
    expect(gestureRoute(state('close', { held: 'fork', selection: null }))).toBeNull();
  });
});
