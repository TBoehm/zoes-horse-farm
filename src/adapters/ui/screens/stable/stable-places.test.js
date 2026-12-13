import { describe, expect, it, vi } from 'vitest';
import { createPlaces } from './stable-places.js';

function setup() {
  const calls = [];
  const log = (name) =>
    vi.fn((...args) => {
      calls.push([name, ...args.map((a) => a?.name ?? a)]);
    });
  const slots = {
    help: { name: 'help' },
    strip: { name: 'strip' },
    editor: { name: 'editor' },
    tips: { name: 'tips', clear: log('tips.clear') },
  };
  const files = {
    editor: { open: log('editor.open'), close: log('editor.close') },
    rideChoice: { open: log('rideChoice.open'), close: log('rideChoice.close') },
    pasture: { open: log('pasture.open'), close: log('pasture.close') },
    help: {
      mountButton: log('help.mountButton'),
      open: log('help.open'),
      close: log('help.close'),
    },
  };
  return { slots, files, calls };
}

describe('createPlaces', () => {
  it('gives the kept place of the "?" button to the help file once', () => {
    const { slots, files, calls } = setup();
    const places = createPlaces({ slots, files });
    places.show('aisle');
    places.show('close');
    expect(calls).toEqual([['help.mountButton', 'help']]);
  });

  it('opens the tips in the tips place in the view help and clears it when the view is left', () => {
    const { slots, files, calls } = setup();
    const places = createPlaces({ slots, files });
    calls.length = 0;
    places.show('help');
    expect(calls).toEqual([['help.open', 'tips']]);
    expect(places.shown).toBe('help');
    calls.length = 0;
    places.show('close');
    expect(calls).toEqual([['help.close'], ['tips.clear']]);
    expect(places.shown).toBeNull();
  });

  it('puts the editor and the ride choice in their places and swaps between views', () => {
    const { slots, files, calls } = setup();
    const places = createPlaces({ slots, files });
    calls.length = 0;
    places.show('editor');
    places.show('editor');
    places.show('rideChoice');
    expect(calls).toEqual([
      ['editor.open', 'editor'],
      ['editor.close'],
      ['rideChoice.open', 'strip'],
    ]);
  });

  it('puts the pasture buttons in the strip place', () => {
    const { slots, files, calls } = setup();
    const places = createPlaces({ slots, files });
    calls.length = 0;
    places.show('pasture');
    expect(calls).toEqual([['pasture.open', 'strip']]);
  });

  it('opens the current view anew on reopen and does nothing without one', () => {
    const { slots, files, calls } = setup();
    const places = createPlaces({ slots, files });
    places.reopen();
    calls.length = 0;
    places.show('editor');
    calls.length = 0;
    places.reopen();
    expect(calls).toEqual([['editor.close'], ['editor.open', 'editor']]);
  });
});
