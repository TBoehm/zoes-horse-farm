// Effects: pure synthesis. Each function schedules its sounds from time `t` onto the output `out`.

import { jitter, noiseBed, noiseBurst, tone } from './dsp.js';
import { midiToFreq } from './logic.js';

// Sand surface: dull thud (sine with pitch drop) + soft noise + a short mid-range "clop".
// The clop is what small speakers (phones, tablets) can actually play: they reproduce next to
// nothing below about 350 Hz.
const GAITS = {
  // rein-back: slow, soft steps
  back: { vol: 0.58, freq: 100, noiseFreq: 480, noiseDecay: 0.07, clopFreq: 1250 },
  walk: { vol: 0.62, freq: 105, noiseFreq: 520, noiseDecay: 0.07, clopFreq: 1300 },
  trot: { vol: 0.8, freq: 122, noiseFreq: 700, noiseDecay: 0.06, clopFreq: 1500 },
  canter: { vol: 0.98, freq: 138, noiseFreq: 860, noiseDecay: 0.085, clopFreq: 1700 },
};

// Hoof on sand: band-passed noise knock (about 20 ms) plus a tiny falling "tock" tone.
function clop(v, out, t, { freq, peak }) {
  noiseBurst(v, out, t, { freq, q: 1, attack: 0.001, decay: 0.02, peak });
  tone(v, out, t, {
    freq: freq * 0.7,
    freqEnd: freq * 0.45,
    glide: 0.02,
    decay: 0.03,
    peak: peak * 0.2,
  });
}

function thud(v, out, t, { freq, peak, decay = 0.1, sand = 1 }) {
  tone(v, out, t, { freq, freqEnd: freq * 0.42, glide: 0.07, decay, peak });
  noiseBurst(v, out, t, {
    filter: 'lowpass',
    freq: 380,
    q: 0.7,
    decay: decay * 0.9,
    peak: peak * 0.5 * sand,
  });
}

export function hoof(v, out, t, gait) {
  const g = GAITS[gait];
  if (!g) return;
  v.state.hoof = (v.state.hoof ?? 0) + 1;
  const side = v.state.hoof % 2 === 0 ? 1 : 1.06; // left/right hoof slightly different
  const vol = g.vol * jitter(v, 0.1);
  const freq = g.freq * side * jitter(v, 0.04);
  tone(v, out, t, { freq, freqEnd: freq * 0.45, glide: 0.06, decay: 0.07, peak: 0.55 * vol });
  noiseBurst(v, out, t, {
    freq: g.noiseFreq * jitter(v, 0.08),
    q: 0.8,
    attack: 0.004,
    decay: g.noiseDecay,
    peak: 0.5 * vol,
  });
  clop(v, out, t, { freq: g.clopFreq * jitter(v, 0.08), peak: 1.4 * vol });
  noiseBurst(v, out, t, { filter: 'lowpass', freq: 260, decay: 0.06, peak: 0.3 * vol });
  noiseBurst(v, out, t, {
    filter: 'highpass',
    freq: 2600,
    attack: 0.001,
    decay: 0.012,
    peak: 0.035 * vol,
  });
}

export function takeoff(v, out, t) {
  thud(v, out, t, { freq: 150, peak: 0.6, decay: 0.1 });
  thud(v, out, t + 0.085, { freq: 175, peak: 0.85, decay: 0.12 });
  // Snort: burst of air, filter falls
  noiseBurst(v, out, t + 0.05, {
    freq: 1900,
    freqEnd: 700,
    q: 1.2,
    attack: 0.05,
    decay: 0.28,
    peak: 0.4,
  });
  noiseBurst(v, out, t + 0.06, { freq: 3200, q: 3, attack: 0.04, decay: 0.2, peak: 0.07 });
}

export function landing(v, out, t) {
  thud(v, out, t, { freq: 112, peak: 0.75, decay: 0.15 });
  thud(v, out, t + 0.07, { freq: 100, peak: 0.65, decay: 0.16 });
  noiseBurst(v, out, t, { freq: 800, q: 0.7, decay: 0.13, peak: 0.7 });
  noiseBurst(v, out, t + 0.03, { freq: 1400, q: 0.7, attack: 0.03, decay: 0.2, peak: 0.3 });
  clop(v, out, t, { freq: 1400 * jitter(v, 0.05), peak: 2.2 });
  clop(v, out, t + 0.07, { freq: 1250 * jitter(v, 0.05), peak: 1.8 });
}

function woodClack(v, out, t, freq, peak) {
  tone(v, out, t, { freq, freqEnd: freq * 0.92, glide: 0.05, attack: 0.001, decay: 0.07, peak });
  tone(v, out, t, { freq: freq * 2.7, attack: 0.001, decay: 0.035, peak: peak * 0.45 });
  noiseBurst(v, out, t, { freq: freq * 3, q: 2.5, attack: 0.001, decay: 0.025, peak: peak * 0.6 });
}

export function railDown(v, out, t) {
  // Wood on wood: hits get denser and quieter, then impact and bouncing on sand
  const hits = [
    [0, 780, 0.8],
    [0.085, 640, 0.6],
    [0.14, 910, 0.44],
    [0.18, 700, 0.36],
    [0.21, 820, 0.24],
    [0.235, 740, 0.16],
  ];
  for (const [dt, f, p] of hits) woodClack(v, out, t + dt, f * jitter(v, 0.05), p);
  thud(v, out, t + 0.3, { freq: 95, peak: 0.85, decay: 0.16, sand: 1.1 });
  thud(v, out, t + 0.39, { freq: 110, peak: 0.3, decay: 0.08 });
  woodClack(v, out, t + 0.385, 600, 0.3);
  woodClack(v, out, t + 0.43, 680, 0.12);
}

// Bell with inharmonic partials (Risset), plus a short strike click
const BELL = [
  [0.56, 1.0, 1.0],
  [0.92, 0.67, 0.9],
  [1.19, 1.0, 0.65],
  [1.71, 1.8, 0.55],
  [2.0, 2.67, 0.33],
  [2.74, 1.67, 0.35],
  [3.0, 1.46, 0.25],
  [3.76, 1.33, 0.2],
  [4.07, 1.33, 0.15],
];

export function startSignal(v, out, t) {
  const f0 = 440;
  const total = BELL.reduce((s, b) => s + b[1], 0);
  for (const [ratio, amp, life] of BELL) {
    tone(v, out, t, {
      freq: f0 * ratio,
      attack: 0.002,
      decay: 2.2 * life,
      peak: (1.08 * amp) / total,
    });
  }
  noiseBurst(v, out, t, { filter: 'highpass', freq: 3000, attack: 0.001, decay: 0.03, peak: 0.1 });
}

function chime(v, out, t, midi, peak, decay) {
  const f = midiToFreq(midi);
  tone(v, out, t, { type: 'triangle', freq: f, attack: 0.003, decay, peak });
  tone(v, out, t, { freq: f * 2.76, attack: 0.002, decay: decay * 0.3, peak: peak * 0.25 });
}

export function finishSignal(v, out, t) {
  // Ascending run in C major, then a bright final chord
  const run = [72, 76, 79, 76, 79, 84];
  run.forEach((midi, i) => chime(v, out, t + i * 0.09, midi, 0.32, 0.3));
  const end = t + run.length * 0.09 + 0.04;
  for (const midi of [72, 76, 79, 84, 88]) chime(v, out, end, midi, 0.2, 0.9);
}

// ---- Stable sounds (care, horse voices, bedding) ----
// All of them are synthesised from the building blocks in dsp.js; the characteristic values come
// from the references below. Each voice is a single sound that ends by itself.

// Interval at which the care runner repeats `water` while the tap runs, and the fade of its noise
// beds. With equal-power fades of WATER_FADE_S and a hold of WATER_REPEAT_S - WATER_FADE_S, the
// overlap of two plays keeps the level constant (no gap, no bump).
export const WATER_REPEAT_S = 0.4;
const WATER_FADE_S = 0.2;

// Chewing hay: 1.36 chews per second (UK Vet Equine, "The significance of chewing in horses").
// Three bites, each a dull crunch (band-passed noise) with a few sharp crackles on top.
export function chew(v, out, t) {
  for (let i = 0; i < 3; i++) {
    const at = t + i * 0.74 + (i ? (v.rng() - 0.5) * 0.06 : 0);
    const vol = jitter(v, 0.12);
    noiseBurst(v, out, at, {
      freq: 850 * jitter(v, 0.1),
      q: 1.1,
      attack: 0.02,
      decay: 0.17,
      peak: 0.85 * vol,
    });
    noiseBurst(v, out, at, {
      filter: 'lowpass',
      freq: 320,
      attack: 0.01,
      decay: 0.09,
      peak: 0.45 * vol,
    });
    for (let k = 0; k < 3; k++) {
      noiseBurst(v, out, at + 0.02 + v.rng() * 0.1, {
        freq: 1300 * jitter(v, 0.15),
        q: 2.5,
        attack: 0.001,
        decay: 0.014,
        peak: 0.4 * vol,
      });
    }
  }
}

// One brush stroke (shorter than the 0.45 s auto-stroke of the care gesture): rising band of
// noise with a soft attack, plus airy highs.
export function brush(v, out, t) {
  noiseBurst(v, out, t, {
    freq: 2300,
    freqEnd: 3600,
    q: 0.8,
    attack: 0.12,
    hold: 0.06,
    decay: 0.25,
    peak: 0.42 * jitter(v, 0.1),
  });
  noiseBurst(v, out, t + 0.02, {
    filter: 'highpass',
    freq: 5200,
    attack: 0.1,
    decay: 0.2,
    peak: 0.1,
  });
}

// Dirt falling off: seven grains of noise that get quieter, then a little dull dust.
export function dirtFall(v, out, t) {
  for (let i = 0; i < 7; i++) {
    const at = t + 0.04 + i * 0.038 + (i ? (v.rng() - 0.5) * 0.02 : 0);
    noiseBurst(v, out, at, {
      freq: 500 + v.rng() * 900,
      q: 2,
      attack: 0.001,
      decay: 0.02 + v.rng() * 0.015,
      peak: 1.3 * (1 - i / 9),
    });
  }
  noiseBurst(v, out, t + 0.03, {
    filter: 'lowpass',
    freq: 420,
    attack: 0.02,
    decay: 0.16,
    peak: 0.35,
  });
}

// Running water: noise with rising sine bubbles (A. Farnell, "Designing Sound", practices 12
// "Bubbles" and 13 "Running Water"). The beds fade with equal power so that repeats join
// seamlessly (https://web.dev/articles/webaudio-intro).
export function water(v, out, t) {
  const hold = WATER_REPEAT_S - WATER_FADE_S;
  noiseBed(v, out, t, { freq: 1500, q: 0.6, fade: WATER_FADE_S, hold, peak: 0.34 });
  noiseBed(v, out, t, {
    filter: 'highpass',
    freq: 4500,
    q: 0.7,
    fade: WATER_FADE_S,
    hold,
    peak: 0.07,
  });
  for (let i = 0; i < 4; i++) {
    const f = 520 + v.rng() * 900;
    tone(v, out, t + 0.03 + i * 0.1 + v.rng() * 0.06, {
      freq: f,
      freqEnd: f * 1.6,
      glide: 0.05,
      attack: 0.004,
      decay: 0.06,
      peak: 0.1,
    });
  }
}

// Snort: a more or less pulsed, broadband sound of forceful exhalation through the nostrils
// (Stomp et al. 2018, PLOS ONE). Twelve pulses about 28 Hz apart over a falling breath of air.
export function snort(v, out, t) {
  noiseBurst(v, out, t, {
    freq: 1700,
    freqEnd: 650,
    q: 0.8,
    attack: 0.04,
    decay: 0.5,
    peak: 0.3,
  });
  noiseBurst(v, out, t, { filter: 'highpass', freq: 3200, attack: 0.03, decay: 0.3, peak: 0.06 });
  for (let i = 0; i < 12; i++) {
    const at = t + 0.02 + i * 0.036 + (v.rng() - 0.5) * 0.008;
    const arc = i < 2 ? 0.7 + 0.15 * i : 1 - (i - 2) / 13;
    noiseBurst(v, out, at, {
      freq: 800 * jitter(v, 0.1),
      q: 0.7,
      attack: 0.004,
      decay: 0.03,
      peak: 0.7 * arc,
    });
  }
}

// Whinny: two simultaneous, not harmonically related fundamentals, a high voice around 1500 Hz
// and a low one around 200 Hz (Briefer et al. 2015; Scientific American). The high voice rises
// quickly to a climax and then falls slowly; the low voice is the high one divided by 7.3.
const WHINNY_HIGH_HZ = [
  1500, 1900, 2150, 2100, 2000, 1880, 1760, 1640, 1520, 1400, 1290, 1190, 1100, 1020,
];

export function whinny(v, out, t) {
  WHINNY_HIGH_HZ.forEach((freq, i) => {
    const at = t + i * 0.085;
    const vol = (i < 2 ? 0.6 + 0.2 * i : 1 - (i - 2) / 16) * jitter(v, 0.06);
    tone(v, out, at, {
      type: 'triangle',
      freq,
      freqEnd: freq * 0.94,
      glide: 0.08,
      attack: 0.015,
      decay: 0.12,
      peak: 0.34 * vol,
    });
    const low = freq / 7.3;
    tone(v, out, at, {
      type: 'sawtooth',
      freq: low,
      freqEnd: low * 0.94,
      glide: 0.08,
      attack: 0.02,
      decay: 0.12,
      peak: 0.1 * vol,
    });
  });
  noiseBurst(v, out, t, {
    freq: 2100,
    freqEnd: 1100,
    q: 1.2,
    attack: 0.08,
    hold: 0.5,
    decay: 0.6,
    peak: 0.05,
  });
}

// Straw: a soft sweep of high noise with twelve sharp crackles scattered over half a second.
export function straw(v, out, t) {
  noiseBurst(v, out, t, { freq: 2600, q: 0.5, attack: 0.1, hold: 0.1, decay: 0.35, peak: 0.16 });
  for (let i = 0; i < 12; i++) {
    noiseBurst(v, out, t + 0.02 + v.rng() * 0.45, {
      filter: i % 3 === 0 ? 'highpass' : 'bandpass',
      freq: 3000 + v.rng() * 3500,
      q: 1.5,
      attack: 0.001,
      decay: 0.01 + v.rng() * 0.02,
      peak: 0.45 * (0.4 + v.rng() * 0.6),
    });
  }
}
