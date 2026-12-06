// The JS reference of the shader noise (noise-reference.js) against `hzNoise`, the GLSL text of the
// coat shader (material.js). The no-holes test of the mud in care-look.test.js runs on the reference, so
// it must give the numbers that the shader gives: these values were measured on a WebGL2 context
// (SwiftShader, 32-bit floats) with the GLSL text itself, one fragment per point.
import { describe, expect, it } from 'vitest';
import { NOISE } from './material.js';
import { simplexNoise } from './noise-reference.js';

// [x, y, z, hzNoise(x, y, z) on the GPU]; includes points where the gradient grid lies on its
// diagonal (h = 0), where the 32-bit rounding of the shader decides the gradient
const GPU_VALUES = [
  [6.533, 87.297, 62.036, -0.13956],
  [40.655, 66.91, 35.837, 0.11799],
  [78.436, 4.391, 18.372, -0.12847],
  [47.1, 93.361, 26.936, -0.55744],
  [12.576, 69.055, 55.546, -0.11481],
  [74.835, 24.836, 69.544, -0.02698],
  [32.041, 32.232, 92.583, -0.22635],
  [58.116, 76.406, 84.265, -0.45496],
  [59.001, 25.142, 71.613, 0.73897],
  [21.67, 42.145, 62.283, 0.2515],
  [80.468, 93.123, 74.871, 0.21462],
  [53.361, 61.361, 56.914, 0.24821],
  [85.864, 49.711, 32.167, -0.18355],
  [8.487, 17.107, 69.062, 0.58452],
  [90.1, 85.428, 98.078, -0.11811],
  [82.018, 20.333, 76.456, -0.50241],
  [22.002, 75.2, 51.214, -0.33651],
  [85.98, 94.465, 5.107, -0.16139],
  [38.856, 30.782, 49.706, -0.57935],
  [81.766, 88.952, 70.399, 0.34202],
  [54.894, 46.231, 48.599, -0.01664],
  [97.75, 47.707, 30.985, 0.44307],
  [25.959, 41.586, 77.525, -0.15485],
  [17.322, 20.564, 57.315, -0.40796],
  [0.37, 1.21, 0.52, 0.45034],
  [14.9, 10, 11.1, 0.12667],
  [12.5, 0.01, 77.77, 0.15409],
];

// FNV-1a of the GLSL text the values were measured with: when the shader text of the noise changes,
// measure the values again (render hzNoise on a WebGL2 context) and update both
const NOISE_HASH = '9b1b3e00';
const fnv1a = (text) => {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h.toString(16);
};

describe('noise reference', () => {
  it('is made from the GLSL text that the values were measured with', () => {
    expect(fnv1a(NOISE)).toBe(NOISE_HASH);
  });

  it('gives the values that hzNoise gives on the GPU', () => {
    for (const [x, y, z, expected] of GPU_VALUES) {
      expect(simplexNoise(x, y, z), `${x} ${y} ${z}`).toBeCloseTo(expected, 3);
    }
  });
});
