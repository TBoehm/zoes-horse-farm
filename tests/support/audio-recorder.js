// Test helper: recording fake of the WebAudio graph. It remembers the filter type, the frequency
// and the envelope of the gain node behind each filter or oscillator, so that tests can see which
// sounds a voice schedules (test support, not production).
import { createNoiseBuffer } from '../../src/adapters/audio/dsp.js';
import { mulberry32 } from '../../src/adapters/audio/logic.js';

function param() {
  return {
    value: 0,
    calls: [],
    setValueAtTime(v, t) {
      this.calls.push({ kind: 'set', v, t });
    },
    exponentialRampToValueAtTime(v, t) {
      this.calls.push({ kind: 'ramp', v, t });
    },
    setValueCurveAtTime(values, t, duration) {
      this.calls.push({ kind: 'curve', values: Array.from(values), t, duration });
    },
    setTargetAtTime(v, t, timeConstant) {
      this.calls.push({ kind: 'target', v, t, timeConstant });
    },
    cancelScheduledValues(t) {
      this.calls.push({ kind: 'cancel', t });
    },
  };
}

export function makeRecorder(seed = 1) {
  const nodes = [];
  const node = (kind) => {
    const n = {
      kind,
      next: null,
      targets: [],
      gain: param(),
      frequency: param(),
      Q: param(),
      detune: param(),
      started: null,
      stopped: null,
      disconnected: false,
      connect(to) {
        this.next = to;
        this.targets.push(to);
        return to;
      },
      disconnect() {
        this.disconnected = true;
      },
      start(t, offset) {
        this.started = { t, offset };
      },
      stop(t) {
        this.stopped = t;
      },
    };
    nodes.push(n);
    return n;
  };
  const ctx = {
    sampleRate: 8000,
    currentTime: 0,
    createGain: () => node('gain'),
    createOscillator: () => node('osc'),
    createBufferSource: () => node('source'),
    createBiquadFilter: () => node('filter'),
    createBuffer: (channels, length, rate) => ({
      duration: length / rate,
      getChannelData: () => new Float32Array(length),
    }),
  };
  const voice = { ctx, rng: mulberry32(seed), state: {} };
  voice.noise = createNoiseBuffer(ctx);
  const out = node('out');
  nodes.length = 0;
  return { voice, out, nodes };
}

// Envelope calls as points { t, v, mode }: `mode` is how the value is reached from the previous
// point ('step' = hold, then jump; 'exp' = exponential ramp; 'lin' = straight line).
function envelopePoints(calls) {
  const points = [];
  for (const c of calls) {
    if (c.kind === 'set') points.push({ t: c.t, v: c.v, mode: 'step' });
    else if (c.kind === 'ramp') points.push({ t: c.t, v: c.v, mode: 'exp' });
    else if (c.kind === 'curve') {
      const n = c.values.length;
      c.values.forEach((v, i) =>
        points.push({ t: c.t + (c.duration * i) / (n - 1), v, mode: i === 0 ? 'step' : 'lin' }),
      );
    }
  }
  return points;
}

/** Level of an envelope (calls of one gain parameter) at time `t`. */
export function levelAt(calls, t, initial = 0) {
  const points = envelopePoints(calls);
  let prev = { t: -Infinity, v: initial };
  for (const p of points) {
    if (t < p.t) {
      if (p.mode === 'step' || prev.t === -Infinity) return prev.v;
      const x = (t - prev.t) / (p.t - prev.t);
      if (p.mode === 'lin') return prev.v + (p.v - prev.v) * x;
      return prev.v > 0 ? prev.v * (p.v / prev.v) ** x : p.v;
    }
    prev = p;
  }
  return prev.v;
}

/**
 * One entry per filter (noise layer) and per oscillator (tone):
 * { type, freq, freqEnd, start, end, peak, attack, gainNode }.
 * `type` is the filter type or the oscillator waveform.
 */
export function layers(nodes) {
  return nodes
    .filter((n) => n.kind === 'filter' || n.kind === 'osc')
    .map((n) => {
      const env = n.next;
      const points = envelopePoints(env.gain.calls);
      const peak = Math.max(...points.map((p) => p.v));
      const start = points[0].t;
      const risen = points.find((p) => p.v >= peak * 0.999);
      const ramp = n.frequency.calls.find((c) => c.kind === 'ramp');
      return {
        kind: n.kind,
        type: n.type,
        freq: n.frequency.calls[0].v,
        freqEnd: ramp ? ramp.v : null,
        q: n.Q.calls[0]?.v ?? null,
        start,
        end: points[points.length - 1].t,
        peak,
        attack: risen.t - start,
        gainNode: env,
        // the node that is started and stopped: the oscillator, or the noise source before a filter
        source: n.kind === 'osc' ? n : nodes.find((x) => x.next === n),
      };
    });
}
