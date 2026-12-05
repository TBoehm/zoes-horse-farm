import { describe, expect, it } from 'vitest';
import { layers, levelAt, makeRecorder } from '../../../tests/support/audio-recorder.js';
import * as sfx from './sfx.js';

// Filtered noise bursts: { type, freq, peak, length } with the envelope of the gain behind the
// filter
function noiseBursts(nodes) {
  return nodes
    .filter((n) => n.kind === 'filter')
    .map((f) => {
      const env = f.next.gain.calls;
      const start = env[0].t;
      return {
        type: f.type,
        freq: f.frequency.calls[0].v,
        peak: Math.max(...env.map((c) => c.v)),
        length: env[env.length - 1].t - start,
      };
    });
}

function render(play, ...args) {
  const { voice, out, nodes } = makeRecorder();
  play(voice, out, 0, ...args);
  return noiseBursts(nodes);
}

// Small speakers (phones, tablets) hardly play anything below 350 Hz: every footfall and landing
// needs a short mid-range "clop" on top of the dull thud.
const isClop = (b) =>
  b.type === 'bandpass' &&
  b.freq >= 1000 &&
  b.freq <= 2500 &&
  b.length >= 0.015 &&
  b.length <= 0.03;

describe('mid-range clop for small speakers', () => {
  for (const gait of ['back', 'walk', 'trot', 'canter']) {
    it(`hoof (${gait}) has a clop between 1 and 2.5 kHz that is clearly audible`, () => {
      const clop = render(sfx.hoof, gait).filter(isClop);
      expect(clop.length).toBeGreaterThanOrEqual(1);
      expect(Math.max(...clop.map((b) => b.peak))).toBeGreaterThanOrEqual(0.7);
    });
  }

  it('landing has a clop for each of its two hoof impacts', () => {
    const clop = render(sfx.landing).filter(isClop);
    expect(clop.length).toBeGreaterThanOrEqual(2);
    expect(Math.max(...clop.map((b) => b.peak))).toBeGreaterThanOrEqual(1.5);
  });

  it('the louder gaits are not quieter in the mid-range', () => {
    const peak = (gait) =>
      Math.max(
        ...render(sfx.hoof, gait)
          .filter(isClop)
          .map((b) => b.peak),
      );
    expect(peak('canter')).toBeGreaterThanOrEqual(peak('trot'));
    expect(peak('trot')).toBeGreaterThanOrEqual(peak('walk'));
    expect(peak('walk')).toBeGreaterThanOrEqual(peak('back'));
  });
});

const STABLE_VOICES = ['chew', 'brush', 'dirtFall', 'water', 'snort', 'whinny', 'straw'];

// Measured signature of one stable sound, taken from the recorded graph
function measure(name) {
  const { voice, out, nodes } = makeRecorder();
  sfx[name](voice, out, 0);
  const all = layers(nodes);
  const tones = all.filter((l) => l.kind === 'osc');
  const bursts = all.filter((l) => l.kind === 'filter');
  const hz = bursts.map((b) => b.freq).sort((a, b) => a - b);
  return {
    all,
    tones,
    bursts,
    burstHz: hz.length ? hz[Math.floor(hz.length / 2)] : 0,
    length: Math.max(...all.map((l) => l.end)),
    peak: Math.max(...all.map((l) => l.peak)),
  };
}

const duration = (l) => l.end - l.start;

describe('stable sounds are recognisable (A1)', () => {
  it('chew: three bites of noise below 1.6 kHz, 0.6 to 0.9 s apart', () => {
    const m = measure('chew');
    expect(m.tones).toHaveLength(0);
    expect(m.bursts.length).toBeGreaterThanOrEqual(9);
    expect(m.burstHz).toBeLessThan(1600);
    expect(m.length).toBeGreaterThanOrEqual(1.2);
    expect(m.length).toBeLessThanOrEqual(2.2);
    const loud = m.bursts
      .filter((b) => b.peak >= 0.6)
      .map((b) => b.start)
      .sort((a, b) => a - b);
    expect(loud).toHaveLength(3);
    expect(loud[1] - loud[0]).toBeGreaterThanOrEqual(0.6);
    expect(loud[1] - loud[0]).toBeLessThanOrEqual(0.9);
    expect(loud[2] - loud[1]).toBeGreaterThanOrEqual(0.6);
    expect(loud[2] - loud[1]).toBeLessThanOrEqual(0.9);
  });

  it('brush: one short, high noise stroke with a soft attack', () => {
    const m = measure('brush');
    expect(m.tones).toHaveLength(0);
    expect(m.bursts.length).toBeLessThanOrEqual(3);
    expect(m.burstHz).toBeGreaterThanOrEqual(1600);
    expect(m.length).toBeGreaterThanOrEqual(0.25);
    expect(m.length).toBeLessThanOrEqual(0.45);
    expect(m.bursts.some((b) => b.attack >= 0.08)).toBe(true);
  });

  it('dirtFall: at least five short grains spread out, the last one quieter than the first', () => {
    const m = measure('dirtFall');
    expect(m.tones).toHaveLength(0);
    expect(m.bursts.length).toBeGreaterThanOrEqual(5);
    expect(m.burstHz).toBeLessThan(1600);
    expect(m.length).toBeGreaterThanOrEqual(0.2);
    expect(m.length).toBeLessThanOrEqual(0.45);
    const grains = m.bursts.filter((b) => duration(b) <= 0.05).sort((a, b) => a.start - b.start);
    expect(grains.length).toBeGreaterThanOrEqual(5);
    expect(grains.at(-1).start - grains[0].start).toBeGreaterThanOrEqual(0.12);
    expect(grains.at(-1).peak).toBeLessThan(grains[0].peak);
  });

  it('water: noise beds plus at least three rising bubbles', () => {
    const m = measure('water');
    expect(m.tones.length).toBeGreaterThanOrEqual(3);
    expect(m.tones.every((t) => t.freqEnd > t.freq)).toBe(true);
    expect(m.bursts.length).toBeLessThanOrEqual(3);
    expect(m.length).toBeGreaterThanOrEqual(0.5);
    expect(m.length).toBeLessThanOrEqual(0.9);
    // the noise layers are beds (long fade), not bursts
    expect(m.bursts.every((b) => duration(b) >= 0.5)).toBe(true);
  });

  it('snort: at least eight pulses 25 to 50 ms apart, noise below 1.6 kHz', () => {
    const m = measure('snort');
    expect(m.tones).toHaveLength(0);
    expect(m.bursts.length).toBeGreaterThanOrEqual(8);
    expect(m.burstHz).toBeLessThan(1600);
    expect(m.length).toBeGreaterThanOrEqual(0.5);
    expect(m.length).toBeLessThanOrEqual(0.9);
    const pulses = m.bursts.filter((b) => duration(b) <= 0.05).sort((a, b) => a.start - b.start);
    expect(pulses.length).toBeGreaterThanOrEqual(8);
    for (let i = 1; i < pulses.length; i++) {
      const gap = pulses[i].start - pulses[i - 1].start;
      expect(gap).toBeGreaterThanOrEqual(0.025);
      expect(gap).toBeLessThanOrEqual(0.05);
    }
  });

  it('whinny: two unrelated voices over 14 syllables, high one rises and then falls', () => {
    const m = measure('whinny');
    expect(m.tones.length).toBeGreaterThanOrEqual(16);
    expect(m.bursts.length).toBeLessThanOrEqual(2);
    expect(m.length).toBeGreaterThanOrEqual(1);
    expect(m.length).toBeLessThanOrEqual(2);
    const high = m.tones.filter((t) => t.freq >= 1000).sort((a, b) => a.start - b.start);
    const low = m.tones.filter((t) => t.freq < 1000).sort((a, b) => a.start - b.start);
    expect(high.length).toBe(low.length);
    low.forEach((l, i) => {
      expect(l.freq).toBeGreaterThanOrEqual(120);
      expect(l.freq).toBeLessThanOrEqual(350);
      const ratio = high[i].freq / l.freq;
      expect(Math.abs(ratio - Math.round(ratio))).toBeGreaterThanOrEqual(0.2);
    });
    const top = high.reduce((a, b) => (b.freq > a.freq ? b : a));
    expect(top.start).toBeLessThanOrEqual(m.length / 3);
    expect(high.at(-1).freq).toBeLessThanOrEqual(0.6 * top.freq);
  });

  it('straw: a soft sweep and at least eight sharp crackles above 2.5 kHz', () => {
    const m = measure('straw');
    expect(m.tones).toHaveLength(0);
    expect(m.bursts.length).toBeGreaterThanOrEqual(8);
    expect(m.burstHz).toBeGreaterThanOrEqual(1600);
    expect(m.length).toBeGreaterThanOrEqual(0.5);
    expect(m.length).toBeLessThanOrEqual(0.9);
    const crackles = m.bursts.filter((b) => b.freq >= 2500 && duration(b) <= 0.04);
    expect(crackles.length).toBeGreaterThanOrEqual(8);
  });

  it('every voice has a peak between 0.3 and 1.5', () => {
    for (const name of STABLE_VOICES) {
      const { peak } = measure(name);
      expect(peak, name).toBeGreaterThanOrEqual(0.3);
      expect(peak, name).toBeLessThanOrEqual(1.5);
    }
  });

  it('the signatures of the seven voices are pairwise different', () => {
    const signature = (name) => {
      const m = measure(name);
      const size = m.length < 0.5 ? 'short' : m.length <= 1 ? 'medium' : 'long';
      return [m.tones.length > 0, m.bursts.length >= 5, m.burstHz >= 1600, size].join('/');
    };
    const signatures = STABLE_VOICES.map(signature);
    expect(new Set(signatures).size).toBe(STABLE_VOICES.length);
  });

  it('every layer of every voice starts and ends silent and its source stops after its envelope', () => {
    for (const name of STABLE_VOICES) {
      for (const l of measure(name).all) {
        const calls = l.gainNode.gain.calls;
        const firstValue = calls[0].kind === 'curve' ? calls[0].values[0] : calls[0].v;
        const last = calls.at(-1);
        expect(firstValue, name).toBeLessThanOrEqual(0.0001);
        expect(last.v, name).toBeLessThanOrEqual(0.0001);
        expect(l.source.started.t, name).toBeCloseTo(l.start, 9);
        expect(l.source.stopped, name).toBeGreaterThanOrEqual(l.end);
      }
    }
  });

  it('voices that use randomness are reproducible with the same seed', () => {
    for (const name of STABLE_VOICES) {
      const a = measure(name);
      const b = measure(name);
      expect(
        a.all.map((l) => l.freq),
        name,
      ).toEqual(b.all.map((l) => l.freq));
    }
  });
});

describe('water repeats without a gap (A2, A3)', () => {
  const fade = 0.2;

  // Plays `water` `count` times `spacing` apart; returns the two noise beds of every play
  function playRepeated(spacing, count = 8) {
    const { voice, out, nodes } = makeRecorder();
    const plays = [];
    for (let i = 0; i < count; i++) {
      const before = nodes.length;
      sfx.water(voice, out, i * spacing);
      plays.push(layers(nodes.slice(before)).filter((l) => l.kind === 'filter'));
    }
    return plays;
  }

  const sumOfSquares = (plays, bed, t) =>
    plays.reduce((sum, play) => sum + levelAt(play[bed].gainNode.gain.calls, t) ** 2, 0);

  function powerRange(plays, bed, spacing) {
    const peak2 = plays[0][bed].peak ** 2;
    const ratios = [];
    for (let t = fade; t <= 7 * spacing + 1e-9; t += 0.005) {
      ratios.push(sumOfSquares(plays, bed, t) / peak2);
    }
    return [Math.min(...ratios), Math.max(...ratios)];
  }

  it('exports a repeat interval of 0.4 s', () => {
    expect(sfx.WATER_REPEAT_S).toBe(0.4);
  });

  it('a single play is audible for at least 0.5 s and over by 0.9 s', () => {
    const { voice, out, nodes } = makeRecorder();
    sfx.water(voice, out, 0);
    const bed = layers(nodes).filter((l) => l.kind === 'filter')[0];
    let audible = 0;
    for (let t = 0; t < 1; t += 0.005) {
      if (levelAt(bed.gainNode.gain.calls, t) > 0.1 * bed.peak) audible += 0.005;
    }
    expect(audible).toBeGreaterThanOrEqual(0.5);
    expect(Math.max(...layers(nodes).map((l) => l.end))).toBeLessThanOrEqual(0.9);
  });

  it('at 0.4 s spacing the power of each noise bed stays within 5 % of its peak', () => {
    const plays = playRepeated(sfx.WATER_REPEAT_S);
    for (const bed of [0, 1]) {
      const [min, max] = powerRange(plays, bed, sfx.WATER_REPEAT_S);
      expect(min, `bed ${bed}`).toBeGreaterThanOrEqual(0.95);
      expect(max, `bed ${bed}`).toBeLessThanOrEqual(1.05);
    }
  });

  it('a call 0.05 s too early or too late still leaves water audible without a gap', () => {
    for (const spacing of [0.35, 0.45]) {
      const plays = playRepeated(spacing);
      for (const bed of [0, 1]) {
        const [min, max] = powerRange(plays, bed, spacing);
        expect(min, `${spacing} bed ${bed}`).toBeGreaterThanOrEqual(0.55);
        expect(max, `${spacing} bed ${bed}`).toBeLessThanOrEqual(1.4);
      }
    }
  });

  it('is silent 0.6 s after the last play', () => {
    const plays = playRepeated(sfx.WATER_REPEAT_S);
    for (let t = 7 * 0.4 + 0.6 + 1e-6; t < 7 * 0.4 + 1.6; t += 0.01) {
      for (const bed of [0, 1]) expect(sumOfSquares(plays, bed, t)).toBe(0);
    }
  });
});

describe('effect names', () => {
  it('exports only the voices that are used, plus the water repeat interval', () => {
    expect(Object.keys(sfx).sort()).toEqual(
      [
        'finishSignal',
        'hoof',
        'landing',
        'railDown',
        'startSignal',
        'takeoff',
        ...STABLE_VOICES,
        'WATER_REPEAT_S',
      ].sort(),
    );
  });
});
