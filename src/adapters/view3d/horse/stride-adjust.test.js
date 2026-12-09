// Stride adjustment before a fence (rule 23, SRT-018): while a take-off nearby would still be
// clean, a foreleg does not touch down closer to the next standing pole than the keep-off
// distance, whatever the stride phase is when the horse comes up to it. Real horses shorten the
// last strides before a fence; a forefoot planted under the pole cannot come up through it.
import { describe, expect, it } from 'vitest';
import { TUNING } from '../../../domain/sim/tuning.js';
import { FRAME } from '../../../../tests/support/sequence-helper.js';
import { createMotion, keepOffDistance, stepMotion } from './motion.js';

const STRIDE = TUNING.jump.stride;
const POLE_TOP = 0.7;

/**
 * Rides a horse at `speed` towards a pole `start` m ahead of its reference point (announced like
 * the sim does: `along` ahead of the horse). Returns the forefoot touch-downs ({ leg, gap: how far
 * before the pole the hoof is, ahead: the pole's distance from the reference point then }).
 */
function approach(speed, start, { seconds = 6, withPole = true, keepClear = true } = {}) {
  const m = createMotion();
  const state = { gait: 'canter', speed, turnRate: 0, jump: null, hop: null, refusal: null };
  for (let i = 0; i < 240; i++) stepMotion(m, FRAME, state);
  let x = 0;
  const pole = start;
  const touchdowns = [];
  const prev = m.legs.map((L) => L.y > 0);
  for (let i = 0; i < seconds / FRAME; i++) {
    const along = pole - x;
    state.poles =
      withPole && along > 0 ? [{ along, top: POLE_TOP, rail: 0, falls: false, keepClear }] : [];
    stepMotion(m, FRAME, state);
    x += speed * FRAME;
    m.legs.forEach((L, k) => {
      if (prev[k] && L.y === 0 && k < 2)
        touchdowns.push({ leg: k, gap: pole - (x + L.dz), ahead: pole - x });
      prev[k] = L.y > 0;
    });
  }
  return { touchdowns, m };
}

describe('keep-off distance', () => {
  it('is the minimum at slow speed and grows with the speed', () => {
    expect(keepOffDistance(3, STRIDE)).toBeCloseTo(STRIDE.keepOffMin, 6);
    expect(keepOffDistance(5.8, STRIDE)).toBeCloseTo(5.8 * STRIDE.keepOffTime, 6);
    expect(keepOffDistance(8, STRIDE)).toBeGreaterThan(keepOffDistance(5.8, STRIDE));
    expect(keepOffDistance(-5.8, STRIDE)).toBeCloseTo(keepOffDistance(5.8, STRIDE), 6);
  });
});

describe('stride adjustment before a fence', () => {
  const starts = Array.from({ length: 12 }, (_, i) => 24 + i * 0.31); // different stride phases

  it.each([5.5, 6.5, 8])(
    'canter at %f m/s: no forefoot touches down closer than the keep-off distance',
    (v) => {
      let checked = 0;
      for (const start of starts) {
        for (const t of approach(v, start).touchdowns) {
          if (t.ahead <= 0) continue; // only while the pole is still ahead of the chest
          expect(
            t.gap,
            `start ${start} leg ${t.leg} chest ${t.ahead.toFixed(2)} m before`,
            // the limit comes from the pole as announced at the start of the frame: one frame of
            // travel older than the position at which the touch-down is measured
          ).toBeGreaterThanOrEqual(keepOffDistance(v, STRIDE) - v * FRAME - 0.02);
          checked++;
        }
      }
      expect(checked).toBeGreaterThan(20);
    },
  );

  it('a pole that a take-off would knock (keepClear false) leaves the natural stride', () => {
    for (const start of starts) {
      const knock = approach(6.5, start, { keepClear: false }).touchdowns;
      const free = approach(6.5, start, { withPole: false }).touchdowns;
      expect(knock).toEqual(free);
    }
  });

  it('a pole that is still far away changes nothing', () => {
    const free = approach(6.5, 30, { withPole: false }).touchdowns;
    const far = approach(6.5, 30, { seconds: 1 }).touchdowns;
    expect(far.length).toBeGreaterThan(0);
    far.forEach((t, i) => expect(t.gap).toBeCloseTo(free[i].gap, 6));
  });

  it('the stride is shortened by the fence, never stretched', () => {
    for (const start of starts) {
      const withPole = approach(6.5, start).touchdowns;
      const free = approach(6.5, start, { withPole: false }).touchdowns;
      for (const t of withPole) {
        const same = free.find((f) => f.leg === t.leg && Math.abs(f.ahead - t.ahead) < 0.4);
        if (same) expect(t.gap).toBeGreaterThanOrEqual(same.gap - 0.02);
      }
    }
  });

  it('is released at the tuned speed once the pole is gone, never at a stroke', () => {
    const m = createMotion();
    const state = { gait: 'canter', speed: 6.5, turnRate: 0, jump: null, hop: null, refusal: null };
    for (let i = 0; i < 240; i++) stepMotion(m, FRAME, state);
    state.poles = [{ along: 0.4, top: POLE_TOP, rail: 0, falls: false, keepClear: true }];
    stepMotion(m, FRAME, state);
    const held = m.model.frontLimit;
    expect(Number.isFinite(held)).toBe(true);
    state.poles = [];
    let last = held;
    for (let i = 0; i < 20; i++) {
      stepMotion(m, FRAME, state);
      expect(m.model.frontLimit - last).toBeLessThanOrEqual(STRIDE.release * FRAME + 1e-9);
      last = m.model.frontLimit;
    }
    expect(last).toBeGreaterThan(held + 0.2);
  });

  it('a nearer pole takes the limit at once; the jump itself lifts it (released, not snapped)', () => {
    const m = createMotion();
    const state = { gait: 'canter', speed: 6.5, turnRate: 0, jump: null, hop: null, refusal: null };
    for (let i = 0; i < 240; i++) stepMotion(m, FRAME, state);
    state.poles = [{ along: 3, top: POLE_TOP, rail: 0, falls: false, keepClear: true }];
    stepMotion(m, FRAME, state);
    const far = m.model.frontLimit;
    state.poles = [{ along: 2, top: POLE_TOP, rail: 0, falls: false, keepClear: true }];
    stepMotion(m, FRAME, state);
    expect(m.model.frontLimit).toBeLessThan(far - 0.9);
    state.jump = { phase: 'takeoff', progress: 0.1, contact: null };
    const before = m.model.frontLimit;
    stepMotion(m, FRAME, state);
    expect(m.model.frontLimit - before).toBeLessThanOrEqual(STRIDE.release * FRAME + 1e-9);
  });
});
