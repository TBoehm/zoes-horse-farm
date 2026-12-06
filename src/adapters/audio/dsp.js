// Small synthesis building blocks. `v` is the voice context { ctx, noise, rng, state }.

import { generateImpulse, mulberry32 } from './logic.js';

const SILENT = 0.0001;

export function createNoiseBuffer(ctx, rng = mulberry32(1337), seconds = 2) {
  const length = Math.floor(ctx.sampleRate * seconds);
  const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < length; i++) data[i] = rng() * 2 - 1;
  return buffer;
}

export function createImpulseBuffer(ctx, options = {}) {
  const channels = generateImpulse({ sampleRate: ctx.sampleRate, ...options });
  const buffer = ctx.createBuffer(channels.length, channels[0].length, ctx.sampleRate);
  channels.forEach((data, c) => buffer.getChannelData(c).set(data));
  return buffer;
}

// Envelope: attack, optional hold, exponential decay
function envelope(ctx, out, t, { attack, hold = 0, decay, peak }) {
  const g = ctx.createGain();
  const end = t + attack + hold + decay;
  g.gain.setValueAtTime(SILENT, t);
  g.gain.exponentialRampToValueAtTime(Math.max(peak, SILENT), t + attack);
  if (hold > 0) g.gain.setValueAtTime(Math.max(peak, SILENT), t + attack + hold);
  g.gain.exponentialRampToValueAtTime(SILENT, end);
  g.connect(out);
  return { gain: g, end };
}

export function tone(v, out, t, o) {
  const { type = 'sine', freq, freqEnd, glide = 0.1, attack = 0.003, hold = 0, decay, peak } = o;
  const osc = v.ctx.createOscillator();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t);
  if (freqEnd) osc.frequency.exponentialRampToValueAtTime(freqEnd, t + glide);
  if (o.detune) osc.detune.setValueAtTime(o.detune, t);
  const env = envelope(v.ctx, out, t, { attack, hold, decay, peak });
  osc.connect(env.gain);
  osc.start(t);
  osc.stop(env.end + 0.03);
  return osc;
}

export function noiseBurst(v, out, t, o) {
  const { filter = 'bandpass', freq, freqEnd, q = 1, attack = 0.003, hold = 0, decay, peak } = o;
  const src = v.ctx.createBufferSource();
  src.buffer = v.noise;
  src.loop = true;
  const f = v.ctx.createBiquadFilter();
  f.type = filter;
  f.frequency.setValueAtTime(freq, t);
  if (freqEnd) f.frequency.exponentialRampToValueAtTime(freqEnd, t + attack + hold + decay);
  f.Q.setValueAtTime(q, t);
  const env = envelope(v.ctx, out, t, { attack, hold, decay, peak });
  src.connect(f);
  f.connect(env.gain);
  src.start(t, v.rng() * (v.noise.duration - 0.1));
  src.stop(env.end + 0.03);
  return src;
}

// Random deviation around 1: jitter(0.05) -> 0.95..1.05
export function jitter(v, amount) {
  return 1 + (v.rng() * 2 - 1) * amount;
}

// Quarter-sine fade of `points` values from 0 up to `peak` (or mirrored, falling). A rising and a
// falling curve add up to constant power (sin² + cos² = 1), so two overlapping beds do not dip.
export function fadeCurve(peak, rising, points = 33) {
  return Float32Array.from({ length: points }, (_, i) => {
    const x = i / (points - 1);
    return peak * Math.sin(((rising ? x : 1 - x) * Math.PI) / 2);
  });
}

// Sustained noise layer: equal-power fade in, hold, equal-power fade out. Starts and ends silent.
// The two `setValueAtTime` anchors keep older WebKit versions from dropping the value after a
// curve. Returns the time the layer is silent again.
export function noiseBed(v, out, t, { filter = 'bandpass', freq, q = 1, fade, hold, peak }) {
  const src = v.ctx.createBufferSource();
  src.buffer = v.noise;
  src.loop = true;
  const f = v.ctx.createBiquadFilter();
  f.type = filter;
  f.frequency.setValueAtTime(freq, t);
  f.Q.setValueAtTime(q, t);
  const g = v.ctx.createGain();
  // Same sums as the browser uses for the curve end: a final event that lies even one rounding
  // error inside a curve is rejected (NotSupportedError)
  const fallStart = t + fade + hold;
  const end = fallStart + fade;
  g.gain.value = 0;
  g.gain.setValueCurveAtTime(fadeCurve(peak, true), t, fade);
  g.gain.setValueAtTime(peak, t + fade);
  g.gain.setValueCurveAtTime(fadeCurve(peak, false), fallStart, fade);
  g.gain.setValueAtTime(0, end);
  src.connect(f);
  f.connect(g);
  g.connect(out);
  src.start(t, v.rng() * (v.noise.duration - 0.1));
  src.stop(end + 0.03);
  return end;
}

// Freezes an AudioParam at its current value (older browsers: cancel the schedule instead).
export function holdParam(param, now) {
  if (typeof param.cancelAndHoldAtTime === 'function') param.cancelAndHoldAtTime(now);
  else param.cancelScheduledValues(now);
}
