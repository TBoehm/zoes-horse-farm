import { describe, expect, it } from 'vitest';
import { TUNING } from '../../../domain/sim/tuning.js';
import {
  GAITS,
  MAX_STANCE_TRAVEL,
  legPhase,
  bodySample,
  legSample,
  offsetsFor,
  swingEnds,
  swingTravel,
} from './gaits.js';
import { REST } from './anatomy.js';

describe('gaits: cadence and stride length (riding-theory values)', () => {
  it('walk ≈ 55/min, trot ≈ 80/min, canter ≈ 100/min at typical speed', () => {
    expect(GAITS.walk.freq(1.6) * 60).toBeCloseTo(55, -1);
    expect(GAITS.trot.freq(3.2) * 60).toBeCloseTo(80, -1);
    expect(GAITS.canter.freq(6) * 60).toBeCloseTo(100, -1);
  });

  it('canter stride ≈ 3.7 m at 6 m/s; speed rises mainly through stride length', () => {
    const stride = (v) => v / GAITS.canter.freq(v);
    expect(stride(6)).toBeGreaterThan(3.4);
    expect(stride(6)).toBeLessThan(3.9);
    const fRatio = GAITS.canter.freq(8) / GAITS.canter.freq(5);
    const sRatio = stride(8) / stride(5);
    expect(sRatio).toBeGreaterThan(fRatio);
  });

  it('duty factor: walk ≈ 0.6 (no suspension), trot 0.35–0.45, canter 0.3–0.4', () => {
    expect(GAITS.walk.duty(1.6)).toBeGreaterThan(0.5);
    for (const v of [2, 3, 4]) {
      expect(GAITS.trot.duty(v)).toBeGreaterThanOrEqual(0.35);
      expect(GAITS.trot.duty(v)).toBeLessThanOrEqual(0.45);
    }
    for (const v of [4.5, 6, 8]) {
      expect(GAITS.canter.duty(v)).toBeGreaterThanOrEqual(0.3);
      expect(GAITS.canter.duty(v)).toBeLessThanOrEqual(0.4);
    }
  });

  it('rein-back: slow two-beat diagonal gait, same diagonal pairs as the trot', () => {
    const o = offsetsFor('back', 1);
    // LF+RH together, RF+LH together, half a cycle apart
    expect(o[0]).toBe(o[3]);
    expect(o[1]).toBe(o[2]);
    expect(Math.abs(o[0] - o[1])).toBeCloseTo(0.5, 9);
    // calm cadence: well below the trot at the full backing speed
    const v = TUNING.reinBack.maxSpeed;
    expect(GAITS.back.freq(v)).toBeLessThan(GAITS.trot.freq(3.2));
    expect(GAITS.back.freq(v)).toBeGreaterThan(0.5);
    expect(GAITS.back.freq(0.05)).toBeGreaterThan(0.3);
    // no suspension phase
    expect(GAITS.back.duty(v)).toBeGreaterThanOrEqual(0.5);
  });

  it('rein-back: the stance hoof travels forward relative to the body (reverse of the trot)', () => {
    const v = TUNING.reinBack.maxSpeed;
    const f = GAITS.back.freq(v);
    const d = GAITS.back.duty(v);
    const early = legSample('back', 0, 0.05, v, f);
    const late = legSample('back', 0, d - 0.05, v, f);
    expect(early.stance && late.stance).toBe(true);
    expect(late.dz).toBeGreaterThan(early.dz);
    const tf = GAITS.trot.freq(3);
    const td = GAITS.trot.duty(3);
    expect(legSample('trot', 0, td - 0.02, 3, tf).dz).toBeLessThan(
      legSample('trot', 0, 0.02, 3, tf).dz,
    );
  });

  it('rein-back: the swing hoof is lifted and the path is continuous at the phase boundaries', () => {
    const v = TUNING.reinBack.maxSpeed;
    const f = GAITS.back.freq(v);
    const d = GAITS.back.duty(v);
    const off = offsetsFor('back', 1)[0];
    expect(legSample('back', 0, (off + d + (1 - d) / 2) % 1, v, f).y).toBeGreaterThan(0.05);
    for (const p of [d, 1]) {
      const a = legSample('back', 0, (off + p - 1e-6) % 1, v, f);
      const b = legSample('back', 0, (off + p + 1e-6) % 1, v, f);
      expect(a.dz).toBeCloseTo(b.dz, 3);
    }
  });

  it('right lead is the mirrored left lead', () => {
    const l = offsetsFor('canter', 1);
    const r = offsetsFor('canter', -1);
    expect([r[0], r[1], r[2], r[3]]).toEqual([l[1], l[0], l[3], l[2]]);
  });
});

describe('hoof path', () => {
  it('stance on the ground, swing lifted', () => {
    const f = GAITS.trot.freq(3);
    const d = GAITS.trot.duty(3);
    const stance = legSample('trot', 0, d / 2, 3, f);
    expect(stance.stance).toBe(true);
    expect(stance.y).toBe(0);
    const swing = legSample('trot', 0, d + (1 - d) / 2, 3, f);
    expect(swing.stance).toBe(false);
    expect(swing.y).toBeGreaterThan(0.1);
    expect(swing.flex).toBeGreaterThan(0.5);
  });

  it('path is continuous at the phase boundaries', () => {
    const v = 6;
    const f = GAITS.canter.freq(v);
    const d = GAITS.canter.duty(v);
    const off = offsetsFor('canter', 1)[0];
    for (const p of [d, 1]) {
      const a = legSample('canter', 0, (off + p - 1e-6) % 1, v, f);
      const b = legSample('canter', 0, (off + p + 1e-6) % 1, v, f);
      expect(a.dz).toBeCloseTo(b.dz, 3);
      expect(a.y).toBeCloseTo(b.y, 3);
    }
  });

  it('hoof travel per stance is limited (no overextension)', () => {
    const f = GAITS.canter.freq(8);
    const d = GAITS.canter.duty(8);
    const a = legSample('canter', 3, 0, 8, f);
    const b = legSample('canter', 3, d - 1e-6, 8, f);
    expect(a.dz - b.dz).toBeLessThanOrEqual(MAX_STANCE_TRAVEL + 1e-6);
  });

  it('legPhase stays in [0, 1)', () => {
    expect(legPhase(0.1, 0.75)).toBeCloseTo(0.35);
    expect(legPhase(0.9, 0.25)).toBeCloseTo(0.65);
  });
});

describe('swingEnds (hoof speed at lift-off and touch-down)', () => {
  const slope = (u) => (swingEnds(u + 1e-6) - swingEnds(u - 1e-6)) / 2e-6;

  it('is zero at both ends and has the slope 1 there', () => {
    expect(swingEnds(0)).toBe(0);
    expect(swingEnds(1)).toBe(0);
    expect(slope(1e-5)).toBeCloseTo(1, 3);
    expect(slope(1 - 1e-5)).toBeCloseTo(1, 3);
  });

  it('hardly moves the hoof in the middle of the swing', () => {
    for (let u = 0.3; u <= 0.7; u += 0.05) expect(Math.abs(swingEnds(u))).toBeLessThan(0.04);
  });

  it('moves the hoof back only a little behind the lift-off point', () => {
    // a unit stride with the hoof speed of a canter (−2.4 per unit of u): the dip is a few percent
    let min = 0;
    for (let u = 0; u <= 1; u += 0.01)
      min = Math.min(min, swingTravel(u) - 2.4 * 0.3 * swingEnds(u));
    expect(min).toBeGreaterThan(-0.2);
  });
});

describe('pelvis motion (rule 24)', () => {
  const sweep = (gait, v, lead = 1) => {
    const out = { roll: [], pitch: [], bob: [] };
    for (let i = 0; i < 200; i++) {
      const b = bodySample(gait, i / 200, v, lead, {});
      out.roll.push(b.pelvisRoll);
      out.pitch.push(b.pelvisPitch);
      out.bob.push(b.bob);
    }
    return out;
  };
  const peak = (a) => Math.max(...a.map(Math.abs));
  const deg = (r) => (r * 180) / Math.PI;
  // tail root (the croup behind the pelvis pivot): body bob plus the tilt of the pelvis over the
  // distance from the pivot (spineRear) to the tail root, taken from the rig
  const LEVER = REST.spineRear[2] - REST.tail[0][2];
  const croupRange = (s) => {
    const y = s.bob.map((b, i) => b + LEVER * s.pitch[i]);
    return Math.max(...y) - Math.min(...y);
  };

  it('stands still at the halt (no gait weight, no pelvis motion)', () => {
    const b = bodySample('halt', 0.3, 0, 1, {});
    expect(b.pelvisRoll ?? 0).toBe(0);
    expect(b.pelvisPitch ?? 0).toBe(0);
  });

  it('walk: the pelvis rolls about ±4–6°', () => {
    const s = sweep('walk', 1.6);
    expect(deg(peak(s.roll))).toBeGreaterThanOrEqual(4);
    expect(deg(peak(s.roll))).toBeLessThanOrEqual(6);
  });

  it('trot: the pelvis rolls about ±2–4° and the tail root rises and falls 5–8 cm', () => {
    const s = sweep('trot', TUNING.speeds.trotMedium);
    expect(deg(peak(s.roll))).toBeGreaterThanOrEqual(2);
    expect(deg(peak(s.roll))).toBeLessThanOrEqual(4);
    expect(croupRange(s)).toBeGreaterThanOrEqual(0.05);
    expect(croupRange(s)).toBeLessThanOrEqual(0.08);
  });

  it('canter: the croup visibly lowers when the hind legs reach under, and rolls with the lead', () => {
    const s = sweep('canter', 6);
    expect(Math.max(...s.pitch) - Math.min(...s.pitch)).toBeGreaterThan(0.1);
    expect(deg(peak(s.roll))).toBeGreaterThanOrEqual(1.5);
    const r = sweep('canter', 6, -1);
    expect(r.roll.every((v, i) => Math.abs(v + s.roll[i]) < 1e-9)).toBe(true);
  });

  it('canter: the croup is lowest while a hind leg is on the ground (mid hind support)', () => {
    for (const lead of [1, -1]) {
      const s = sweep('canter', 6, lead);
      const low = s.pitch.indexOf(Math.min(...s.pitch)) / s.pitch.length;
      const hindStance = (phi) =>
        [2, 3].filter((k) => legSample('canter', k, phi, 6, 1.7, lead, {}).stance).length;
      expect(hindStance(low), `lead ${lead}, lowest at phase ${low}`).toBeGreaterThanOrEqual(1);
      // and it is the middle of the support, not an edge of it
      expect(hindStance(low - 0.1) + hindStance(low + 0.1)).toBeGreaterThanOrEqual(1);
    }
  });

  it('walk: the hip of the swinging hind leg rises (left hind swings → left hip up)', () => {
    // left hind leg (offset 0): swing is the second part of its cycle, around phase 0.8
    const swing = bodySample('walk', 0.8, 1.6, 1, {});
    const stance = bodySample('walk', 0.3, 1.6, 1, {});
    expect(swing.pelvisRoll).toBeGreaterThan(0.05);
    expect(stance.pelvisRoll).toBeLessThan(-0.05);
  });

  it('is continuous over the stride (no jump between phase 0 and 1)', () => {
    for (const [gait, v] of [
      ['walk', 1.6],
      ['trot', 3.2],
      ['canter', 6],
    ]) {
      const a = bodySample(gait, 0, v, 1, {});
      const b = bodySample(gait, 1, v, 1, {});
      expect(Math.abs(a.pelvisRoll - b.pelvisRoll)).toBeLessThan(1e-9);
      expect(Math.abs(a.pelvisPitch - b.pelvisPitch)).toBeLessThan(1e-9);
    }
  });
});
