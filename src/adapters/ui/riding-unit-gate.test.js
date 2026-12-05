import { describe, expect, it } from 'vitest';
import { installRidingUnitGate } from './riding-unit-gate.js';
import { createEmitter } from '../../shared/events.js';

function setup() {
  const emitter = createEmitter();
  const app = { on: emitter.on, emit: emitter.emit };
  const names = [];
  const ridingUnit = { onScreen: (name) => names.push(name) };
  const off = installRidingUnitGate(app, ridingUnit);
  return { app, names, off };
}

describe('riding unit gate', () => {
  it('hands the name of every screen to the riding unit, nothing else', () => {
    const { app, names } = setup();
    app.emit('screen', { name: 'menu', music: true, stack: ['menu'] });
    app.emit('screen', { name: 'ride', stack: ['ride'] });
    app.emit('screen', { name: 'results', stack: ['results'] });
    app.emit('screen', { name: null, stack: [] });
    expect(names).toEqual(['menu', 'ride', 'results', null]);
  });

  it('ignores other app events', () => {
    const { app, names } = setup();
    app.emit('rotateBlocked', true);
    expect(names).toEqual([]);
  });

  it('returns a function that removes the listener', () => {
    const { app, names, off } = setup();
    off();
    app.emit('screen', { name: 'ride' });
    expect(names).toEqual([]);
  });
});
