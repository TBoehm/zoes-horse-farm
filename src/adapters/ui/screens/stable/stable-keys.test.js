import { describe, expect, it } from 'vitest';
import { stableKeyEvent } from './stable-keys.js';

const key = (k, opts = {}) => stableKeyEvent(k, opts);

describe('stableKeyEvent', () => {
  it('Escape closes (back), also while typing', () => {
    expect(key('Escape')).toEqual({ type: 'back' });
    expect(key('Escape', { typing: true })).toEqual({ type: 'back' });
    expect(key('Escape', { onButton: true })).toEqual({ type: 'back' });
  });

  it('the arrows move to the next horse: left -1, right +1', () => {
    expect(key('ArrowLeft')).toEqual({ type: 'arrow', dir: -1 });
    expect(key('ArrowRight')).toEqual({ type: 'arrow', dir: 1 });
  });

  it('with the walk round the horse open the arrows turn the view: left -1, right +1', () => {
    expect(key('ArrowLeft', { orbit: true })).toEqual({ type: 'orbit', dir: -1 });
    expect(key('ArrowRight', { orbit: true })).toEqual({ type: 'orbit', dir: 1 });
    expect(key('ArrowLeft', { orbit: true, onButton: true })).toEqual({ type: 'orbit', dir: -1 });
    expect(key('ArrowLeft', { orbit: true, typing: true })).toBeNull();
    expect(key('ArrowLeft', { orbit: true, repeat: true })).toBeNull();
    expect(key('Enter', { orbit: true })).toEqual({ type: 'enter' });
    expect(key('Escape', { orbit: true })).toEqual({ type: 'back' });
  });

  it('Enter opens the close view', () => {
    expect(key('Enter')).toEqual({ type: 'enter' });
  });

  it('arrows and Enter belong to a field while typing', () => {
    for (const k of ['ArrowLeft', 'ArrowRight', 'Enter']) {
      expect(key(k, { typing: true }), k).toBeNull();
    }
  });

  it('Enter on a button presses the button and sends nothing a second time', () => {
    expect(key('Enter', { onButton: true })).toBeNull();
    expect(key('ArrowLeft', { onButton: true })).toEqual({ type: 'arrow', dir: -1 });
  });

  it('a repeated key and any other key give nothing', () => {
    for (const k of ['Escape', 'ArrowLeft', 'Enter']) {
      expect(key(k, { repeat: true }), k).toBeNull();
    }
    expect(key('a')).toBeNull();
    expect(key(' ')).toBeNull();
  });
});
