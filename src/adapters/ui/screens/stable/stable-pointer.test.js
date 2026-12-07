import { describe, expect, it } from 'vitest';
import { pickFilterFor, pointerAction } from './stable-pointer.js';

const state = (view) => ({ view, box: 3, selection: null, run: null });
const TAP = { type: 'tap' };
const BOX_HIT = { kind: 'box', box: 5 };

describe('pickFilterFor', () => {
  it('only the aisle asks for box hits', () => {
    expect(pickFilterFor(state('aisle'))).toBe('box');
  });
  it.each(['close', 'editor', 'rideChoice', 'moveIn', 'help'])('%s does not pick', (view) => {
    expect(pickFilterFor(state(view))).toBeNull();
  });
  it('is null without a state', () => {
    expect(pickFilterFor(null)).toBeNull();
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
  });

  it('a hit of another kind does nothing in the aisle', () => {
    expect(pointerAction(state('aisle'), TAP, { kind: 'horse', box: 5 })).toBeNull();
  });

  it.each(['down', 'move', 'up', 'cancel', 'stroke'])(
    '%s is not a tap and does nothing',
    (type) => {
      expect(pointerAction(state('aisle'), { type }, BOX_HIT)).toBeNull();
    },
  );

  it.each(['close', 'editor', 'rideChoice', 'moveIn', 'help'])(
    'the %s view does nothing for a tap (hits at the horse come with STA-016b)',
    (view) => {
      expect(pointerAction(state(view), TAP, BOX_HIT)).toBeNull();
    },
  );

  it('does nothing for a broken hit or without a state', () => {
    expect(pointerAction(state('aisle'), TAP, { kind: 'box' })).toBeNull();
    expect(pointerAction(state('aisle'), TAP, { kind: 'box', box: 'x' })).toBeNull();
    expect(pointerAction(null, TAP, BOX_HIT)).toBeNull();
    expect(pointerAction(state('aisle'), null, BOX_HIT)).toBeNull();
  });
});
