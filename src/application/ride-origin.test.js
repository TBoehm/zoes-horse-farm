import { describe, expect, it } from 'vitest';
import { createRideOrigin } from './ride-origin.js';
import { enterStable } from './stable-flow.js';

const BACK_TO_STABLE = { screen: 'stable', params: { entry: 'courseBack' } };
const BACK_TO_MENU = { screen: 'menu' };

describe('createRideOrigin', () => {
  it('a fresh origin leads back to the menu without params', () => {
    const origin = createRideOrigin();
    expect(origin.courseSelectBack()).toEqual(BACK_TO_MENU);
    expect(origin.courseSelectBack()).not.toHaveProperty('params');
  });

  it('after leftStable the course selection leads back to the stable', () => {
    const origin = createRideOrigin();
    origin.leftStable();
    expect(origin.courseSelectBack()).toEqual(BACK_TO_STABLE);
  });

  it('enterStable with the params of the way back shows the close view of the selected horse', () => {
    const origin = createRideOrigin();
    origin.leftStable();
    const facts = { occupied: [1, 3, 7], selectedBox: 7, pending: [], helpSeen: true };
    const { state } = enterStable(origin.courseSelectBack().params, facts);
    expect(state.view).toBe('close');
    expect(state.box).toBe(7);
  });

  it('courseSelectBack only asks and does not clear the marker', () => {
    const origin = createRideOrigin();
    origin.leftStable();
    origin.courseSelectBack();
    expect(origin.courseSelectBack()).toEqual(BACK_TO_STABLE);
  });

  it('screens of the ride path keep the marker, also null in between', () => {
    const origin = createRideOrigin();
    origin.leftStable();
    for (const name of [
      'courseSelect',
      'prestart',
      'ride',
      'settings',
      'controlsHelp',
      'results',
      'courseSelect',
      null,
      undefined,
      'unknown',
    ]) {
      origin.onScreen(name);
      expect(origin.courseSelectBack()).toEqual(BACK_TO_STABLE);
    }
  });

  it('reporting the menu or the stable clears the marker', () => {
    for (const name of ['menu', 'stable']) {
      const origin = createRideOrigin();
      origin.leftStable();
      origin.onScreen(name);
      expect(origin.courseSelectBack()).toEqual(BACK_TO_MENU);
    }
  });

  it('without leftStable the course selection leads back to the menu', () => {
    const origin = createRideOrigin();
    origin.onScreen('courseSelect');
    expect(origin.courseSelectBack()).toEqual(BACK_TO_MENU);
  });

  it('calling leftStable repeatedly acts like once', () => {
    const origin = createRideOrigin();
    origin.leftStable();
    origin.leftStable();
    expect(origin.courseSelectBack()).toEqual(BACK_TO_STABLE);
    origin.onScreen('menu');
    expect(origin.courseSelectBack()).toEqual(BACK_TO_MENU);
  });

  it('every instance has its own marker', () => {
    const a = createRideOrigin();
    const b = createRideOrigin();
    a.leftStable();
    expect(a.courseSelectBack()).toEqual(BACK_TO_STABLE);
    expect(b.courseSelectBack()).toEqual(BACK_TO_MENU);
  });
});
