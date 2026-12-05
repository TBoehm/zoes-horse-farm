import { describe, expect, it } from 'vitest';
import {
  JUMP_KEYS,
  LEG_OFFSET,
  POSE_KEYS,
  POSE_SIZE,
  addKnockDelta,
  jumpParam,
  knockEnvelope,
  samplePoses,
} from './poses.js';

describe('jump poses', () => {
  it('Phase + progress → J ∈ [0, 3]', () => {
    expect(jumpParam(null)).toBe(0);
    expect(jumpParam({ phase: 'takeoff', progress: 0.5 })).toBe(0.5);
    expect(jumpParam({ phase: 'flight', progress: 0.25 })).toBe(1.25);
    expect(jumpParam({ phase: 'landing', progress: 1 })).toBe(3);
    expect(jumpParam({ phase: 'landing', progress: 7 })).toBe(3);
  });

  it('hits the key poses at the knots', () => {
    JUMP_KEYS.forEach((k, i) => {
      const p = samplePoses(JUMP_KEYS, i * 0.5);
      for (let j = 0; j < POSE_SIZE; j++) expect(p[j]).toBeCloseTo(k[j], 6);
    });
  });

  it('take-off nose up, flight bascule, landing nose down', () => {
    const pitch = POSE_KEYS.indexOf('pitch');
    const bend = POSE_KEYS.indexOf('bend');
    expect(samplePoses(JUMP_KEYS, 0.9)[pitch]).toBeLessThan(-0.2);
    expect(samplePoses(JUMP_KEYS, 1.5)[bend]).toBeGreaterThan(0.1);
    expect(samplePoses(JUMP_KEYS, 2.0)[pitch]).toBeGreaterThan(0.2);
  });
});

describe('knocked jump poses (rule 23)', () => {
  const zero = () => new Array(POSE_SIZE).fill(0);

  it('envelope is 0 outside the window, 1 at the peak and continuous', () => {
    for (const c of ['front', 'hind']) {
      expect(knockEnvelope(c, 0)).toBe(0);
      expect(knockEnvelope(c, 3)).toBe(0);
      let prev = 0;
      let max = 0;
      for (let J = 0; J <= 3; J += 0.01) {
        const e = knockEnvelope(c, J);
        expect(Math.abs(e - prev)).toBeLessThan(0.1);
        prev = e;
        max = Math.max(max, e);
      }
      expect(max).toBeGreaterThan(0.99);
    }
    expect(knockEnvelope(null, 1.5)).toBe(0);
  });

  it('front contact lowers only the forelegs, hind contact only the hind legs', () => {
    const front = addKnockDelta(zero(), 'front', 1.35);
    const hind = addKnockDelta(zero(), 'hind', 1.85);
    const dy = (v, leg) => v[LEG_OFFSET + leg * 4 + 1];
    expect(dy(front, 0)).toBeLessThan(0);
    expect(dy(front, 1)).toBeLessThan(0);
    expect(dy(front, 2)).toBe(0);
    expect(dy(hind, 2)).toBeLessThan(0);
    expect(dy(hind, 3)).toBeLessThan(0);
    expect(dy(hind, 0)).toBe(0);
  });

  it('hind legs brush later than the forelegs', () => {
    expect(knockEnvelope('front', 1.35)).toBeGreaterThan(knockEnvelope('hind', 1.35));
    expect(knockEnvelope('hind', 1.85)).toBeGreaterThan(knockEnvelope('front', 1.85));
  });

  it('does nothing without a contact or with zero weight', () => {
    expect(addKnockDelta(zero(), null, 1.5)).toEqual(zero());
    expect(addKnockDelta(zero(), 'front', 1.35, 0)).toEqual(zero());
  });
});
