import { describe, expect, it } from 'vitest';
import { makeRecorder } from '../../../tests/support/audio-recorder.js';
import { fadeCurve, holdParam, noiseBed } from './dsp.js';

describe('fadeCurve', () => {
  it('has 33 values by default with exact edges', () => {
    const rising = fadeCurve(0.5, true);
    expect(rising).toBeInstanceOf(Float32Array);
    expect(rising).toHaveLength(33);
    expect(rising[0]).toBe(0);
    expect(rising[32]).toBeCloseTo(0.5, 6);
    const falling = fadeCurve(0.5, false);
    expect(falling[0]).toBeCloseTo(0.5, 6);
    expect(falling[32]).toBe(0);
  });

  it('rising and falling are equal-power: squares add up to peak squared at every index', () => {
    const peak = 0.34;
    const up = fadeCurve(peak, true);
    const down = fadeCurve(peak, false);
    for (let i = 0; i < up.length; i++) {
      expect(up[i] ** 2 + down[i] ** 2).toBeCloseTo(peak ** 2, 5);
    }
  });

  it('takes the number of points as a parameter and rises monotonically', () => {
    const c = fadeCurve(1, true, 9);
    expect(c).toHaveLength(9);
    for (let i = 1; i < c.length; i++) expect(c[i]).toBeGreaterThan(c[i - 1]);
  });
});

describe('noiseBed', () => {
  const opts = { filter: 'bandpass', freq: 1500, q: 0.6, fade: 0.2, hold: 0.2, peak: 0.34 };

  it('schedules fade in, hold and fade out of the gain, silent at both ends', () => {
    const { voice, out, nodes } = makeRecorder();
    const end = noiseBed(voice, out, 1, opts);
    expect(end).toBeCloseTo(1.6, 9);
    const gain = nodes.find((n) => n.kind === 'gain');
    expect(gain.gain.value).toBe(0);
    const [up, hold, down, zero] = gain.gain.calls;
    expect(up).toMatchObject({ kind: 'curve', t: 1, duration: 0.2 });
    expect(up.values[0]).toBe(0);
    expect(up.values.at(-1)).toBeCloseTo(0.34, 6);
    expect(hold).toMatchObject({ kind: 'set', v: 0.34 });
    expect(hold.t).toBeCloseTo(1.2, 9);
    expect(down.kind).toBe('curve');
    expect(down.t).toBeCloseTo(1.4, 9);
    expect(down.duration).toBe(0.2);
    expect(down.values.at(-1)).toBe(0);
    expect(zero).toMatchObject({ kind: 'set', v: 0 });
    expect(zero.t).toBeCloseTo(1.6, 9);
    expect(gain.gain.calls).toHaveLength(4);
  });

  it('ends exactly where the fade-out curve ends (a browser rejects events inside a curve)', () => {
    for (const t of [0.1, 2.25, 3.3, 7.77]) {
      const { voice, out, nodes } = makeRecorder();
      noiseBed(voice, out, t, opts);
      const [, hold, down, zero] = nodes.find((n) => n.kind === 'gain').gain.calls;
      expect(zero.t).toBe(down.t + down.duration);
      expect(hold.t).toBe(t + opts.fade);
    }
  });

  it('uses the filter type, frequency and q, and starts and stops the source', () => {
    const { voice, out, nodes } = makeRecorder();
    noiseBed(voice, out, 1, opts);
    const filter = nodes.find((n) => n.kind === 'filter');
    expect(filter.type).toBe('bandpass');
    expect(filter.frequency.calls[0]).toMatchObject({ v: 1500, t: 1 });
    expect(filter.Q.calls[0]).toMatchObject({ v: 0.6, t: 1 });
    const source = nodes.find((n) => n.kind === 'source');
    expect(source.loop).toBe(true);
    expect(source.started.t).toBe(1);
    expect(source.started.offset).toBeGreaterThanOrEqual(0);
    expect(source.started.offset).toBeLessThanOrEqual(voice.noise.duration - 0.1);
    expect(source.stopped).toBeCloseTo(1.63, 9);
    expect(filter.next).toBe(nodes.find((n) => n.kind === 'gain'));
    expect(nodes.find((n) => n.kind === 'gain').next).toBe(out);
  });

  it('defaults to a bandpass filter with q 1', () => {
    const { voice, out, nodes } = makeRecorder();
    noiseBed(voice, out, 0, { freq: 900, fade: 0.1, hold: 0.1, peak: 0.2 });
    const filter = nodes.find((n) => n.kind === 'filter');
    expect(filter.type).toBe('bandpass');
    expect(filter.Q.calls[0].v).toBe(1);
  });
});

describe('holdParam', () => {
  it('freezes the value with cancelAndHoldAtTime when available', () => {
    const calls = [];
    holdParam({ cancelAndHoldAtTime: (t) => calls.push(['hold', t]) }, 2);
    expect(calls).toEqual([['hold', 2]]);
  });

  it('falls back to cancelScheduledValues', () => {
    const calls = [];
    holdParam({ cancelScheduledValues: (t) => calls.push(['cancel', t]) }, 3);
    expect(calls).toEqual([['cancel', 3]]);
  });
});
