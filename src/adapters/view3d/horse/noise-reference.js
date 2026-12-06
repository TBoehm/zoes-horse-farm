// Test support: a JavaScript reference of the simplex noise of the coat shader (`hzNoise` in
// material.js, 3D simplex noise by Ashima Arts and Stefan Gustavson). It is used by the tests that
// check the dirt calibration (the share that dirt covers) against the real noise values. The
// shader computes in 32-bit floats and its permutation depends on how a float is rounded (a
// product that is 6 minus a hair counts as 6), so the numbers are rounded to 32 bits at those
// places; a rare cell where the shader and this port round differently gives another value, which
// does not matter for statistics. Not used by the game.

const F = Math.fround;
const mod289 = (x) => F(x - Math.floor(F(x * F(1 / 289))) * 289);
const perm = (x) => mod289((x * 34 + 1) * x);
const taylorInvSqrt = (r) => 1.79284291400159 - 0.85373472095314 * r;
// GLSL step(edge, x): 0 below the edge, 1 from it
const step = (edge, x) => (x < edge ? 0 : 1);
const dot3 = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

const C_X = 1 / 6;
const C_Y = 1 / 3;
const N_ = 0.142857142857;
const NS = [F(F(N_) * 2), F(F(F(N_) * 0.5) - 1), F(N_)];

/** The noise (about -1..1) at a point: the same function as `hzNoise`. */
export function simplexNoise(vx, vy, vz) {
  const skew = (vx + vy + vz) * C_Y;
  let i = [Math.floor(vx + skew), Math.floor(vy + skew), Math.floor(vz + skew)];
  const unskew = (i[0] + i[1] + i[2]) * C_X;
  const x0 = [vx - i[0] + unskew, vy - i[1] + unskew, vz - i[2] + unskew];
  const g = [step(x0[1], x0[0]), step(x0[2], x0[1]), step(x0[0], x0[2])];
  const l = g.map((v) => 1 - v);
  const i1 = [Math.min(g[0], l[2]), Math.min(g[1], l[0]), Math.min(g[2], l[1])];
  const i2 = [Math.max(g[0], l[2]), Math.max(g[1], l[0]), Math.max(g[2], l[1])];
  const corners = [
    x0,
    x0.map((v, k) => v - i1[k] + C_X),
    x0.map((v, k) => v - i2[k] + C_Y),
    x0.map((v) => v - 0.5),
  ];
  i = i.map(mod289);
  const lanes = [0, 1, 2, 3];
  const offsets = [[0, 0, 0], i1, i2, [1, 1, 1]];
  const p = lanes.map((k) =>
    perm(perm(perm(i[2] + offsets[k][2]) + i[1] + offsets[k][1]) + i[0] + offsets[k][0]),
  );
  const j = p.map((v) => v - 49 * Math.floor(F(F(v * NS[2]) * NS[2])));
  const xi = j.map((v) => Math.floor(F(v * NS[2])));
  const yi = j.map((v, k) => Math.floor(v - 7 * xi[k]));
  // the grid of gradients lies on |x| + |y| = 1 for a whole class of cells: whether `h` is 0 or a
  // hair above or below decides the gradient, so these values are rounded to 32 bits as well
  const x = xi.map((v) => F(F(v * NS[0]) + NS[1]));
  const y = yi.map((v) => F(F(v * NS[0]) + NS[1]));
  const h = x.map((v, k) => F(F(1 - Math.abs(v)) - Math.abs(y[k])));
  const gradients = lanes.map((k) => {
    const shift = -step(h[k], 0);
    const gx = x[k] + (Math.floor(x[k]) * 2 + 1) * shift;
    const gy = y[k] + (Math.floor(y[k]) * 2 + 1) * shift;
    const gradient = [gx, gy, h[k]];
    const scale = taylorInvSqrt(dot3(gradient, gradient));
    return gradient.map((v) => v * scale);
  });
  let sum = 0;
  for (const k of lanes) {
    const m = Math.max(0.6 - dot3(corners[k], corners[k]), 0) ** 2;
    sum += m * m * dot3(gradients[k], corners[k]);
  }
  return 42 * sum;
}
