import { describe, expect, it, vi } from 'vitest';
import { createCareRunner } from './care-runner.js';

const POINT = { x: 1, y: 2, z: 3 };

function setup({ outcome = { reaction: 'enjoysPet' }, duration = 0.9, horse = true } = {}) {
  const calls = [];
  const emote = vi.fn((kind) => {
    calls.push(`emote:${kind}`);
    return duration;
  });
  const runner = createCareRunner({
    careFor: vi.fn((box, action) => {
      calls.push(`careFor:${box}:${action.type}`);
      return outcome;
    }),
    reconcile: () => calls.push('reconcile'),
    horse: (box) => (horse ? { emote, box } : null),
    playSfx: (name) => calls.push(`sfx:${name}`),
    showBubble: (bubble) => calls.push(`bubble:${bubble.key}:${bubble.box}`),
  });
  return { runner, calls, emote };
}

describe('createCareRunner (petting)', () => {
  it('calls the care exactly once, then refreshes, then shows the reaction', () => {
    const { runner, calls } = setup();
    runner.run({ type: 'pet' }, 3, POINT);
    expect(calls).toEqual([
      'careFor:3:pet',
      'reconcile',
      'emote:nudge',
      'sfx:snort',
      'bubble:stable.bubble.enjoysPet:3',
    ]);
  });

  it('returns the outcome of the care', () => {
    const { runner } = setup({ outcome: { reaction: 'enjoysPet', cared: false } });
    expect(runner.run({ type: 'pet' }, 1, POINT)).toEqual({ reaction: 'enjoysPet', cared: false });
  });

  it('passes the point to the bubble', () => {
    const shown = [];
    const runner = createCareRunner({
      careFor: () => ({ reaction: 'enjoysPet' }),
      reconcile() {},
      horse: () => ({ emote: () => 0 }),
      playSfx() {},
      showBubble: (bubble) => shown.push(bubble),
    });
    runner.run({ type: 'pet' }, 2, POINT);
    expect(shown).toEqual([{ key: 'stable.bubble.enjoysPet', box: 2, point: POINT }]);
  });

  it('is busy exactly as long as the movement of the reaction lasts', () => {
    const { runner } = setup({ duration: 0.9 });
    expect(runner.busy).toBe(false);
    runner.run({ type: 'pet' }, 1, POINT);
    expect(runner.busy).toBe(true);
    runner.update(0.5);
    expect(runner.busy).toBe(true);
    runner.update(0.39);
    expect(runner.busy).toBe(true);
    runner.update(0.02);
    expect(runner.busy).toBe(false);
    runner.update(5);
    expect(runner.busy).toBe(false);
  });

  it('a duration of 0 (no movement yet) is never busy', () => {
    const { runner } = setup({ duration: 0 });
    runner.run({ type: 'pet' }, 1, POINT);
    expect(runner.busy).toBe(false);
  });

  it('a new call while busy starts the time again', () => {
    const { runner } = setup({ duration: 1 });
    runner.run({ type: 'pet' }, 1, POINT);
    runner.update(0.8);
    runner.run({ type: 'pet' }, 1, POINT);
    runner.update(0.8);
    expect(runner.busy).toBe(true);
    runner.update(0.3);
    expect(runner.busy).toBe(false);
  });

  it('an unknown reaction only refreshes the picture', () => {
    const { runner, calls, emote } = setup({ outcome: { reaction: 'somethingNew' } });
    runner.run({ type: 'pet' }, 1, POINT);
    expect(calls).toEqual(['careFor:1:pet', 'reconcile']);
    expect(emote).not.toHaveBeenCalled();
    expect(runner.busy).toBe(false);
  });

  it('no reaction at all (invalid action) only refreshes the picture', () => {
    const { runner, calls } = setup({ outcome: { reaction: null } });
    runner.run({ type: 'nonsense' }, 1, POINT);
    expect(calls).toEqual(['careFor:1:nonsense', 'reconcile']);
  });

  it('a box without a horse shows no movement but still plays the sound and the text', () => {
    const { runner, calls } = setup({ horse: false });
    runner.run({ type: 'pet' }, 1, POINT);
    expect(calls).toEqual([
      'careFor:1:pet',
      'reconcile',
      'sfx:snort',
      'bubble:stable.bubble.enjoysPet:1',
    ]);
    expect(runner.busy).toBe(false);
  });

  it('cancel ends the busy state', () => {
    const { runner } = setup({ duration: 2 });
    runner.run({ type: 'pet' }, 1, POINT);
    runner.cancel();
    expect(runner.busy).toBe(false);
  });
});
