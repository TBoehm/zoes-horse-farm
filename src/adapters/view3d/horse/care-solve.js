// The posture solver of the care motion (STA-011): the four angles of neck and head that put the
// muzzle (or the forehead) of a size on a target of care-rig.js, by a damped least squares fit
// (Levenberg–Marquardt, numeric Jacobian) with penalties for the head wall, the rear wall, the
// manger, the trough, the body and the forelegs. Pure: no three.js, no DOM, no clock, no randomness.
//
//   solveGoal(size, goal)  → { dof: [P, Y, p, q], pose: [8 bone angles], mouth, error }  (memoized)
//   poseOf(dof, out)       → the 8 bone angles (rx, ry per bone) of a pose of the four angles
//
// The four angles are offsets to the halt posture: P lowers the neck (spread over the three neck
// bones), Y turns it to +X (spread the same way), p lowers the head against the neck, q turns it.
import { CHAIN, careRig, forward } from './care-rig.js';

/** Share of the neck angles per neck bone (sums to 1): the root pitches most, the end turns most. */
export const NECK_PITCH_SPLIT = Object.freeze([0.5, 0.33, 0.17]);
export const NECK_YAW_SPLIT = Object.freeze([0.2, 0.35, 0.45]);
/** The halt posture of the neck (neckCarriage of motion.js at a halt: 0.04 rad, shared 0.3 : 0.35 : 0.35). */
export const HALT_NECK = Object.freeze([0.012, 0.014, 0.014]);

/** The 8 bone angles of a pose [P, Y, p, q] (offsets to the halt posture). */
export function poseOf(dof, out = new Array(8)) {
  for (let k = 0; k < 3; k++) {
    out[k * 2] = HALT_NECK[k] + dof[0] * NECK_PITCH_SPLIT[k];
    out[k * 2 + 1] = dof[1] * NECK_YAW_SPLIT[k];
  }
  out[6] = dof[2];
  out[7] = dof[3];
  return out;
}

// Goals: what the solver puts where, and how the head wants to hang (the angle of the head axis
// below the horizontal, rad) so that the pose looks natural.
const GOALS = Object.freeze({
  hay: { target: 'hay', hang: 1.25, depth: 0, pollMin: 0.9 },
  water: { target: 'water', hang: 1.15, depth: 0.015, pollMin: 0.55 },
  mangerLook: { target: 'mangerLook', hang: 1.0, depth: 0, pollMin: 0.9 },
  troughLook: { target: 'troughLook', hang: 0.9, depth: 0, pollMin: 0.9 },
  // the forehead faces the camera within CAMERA_ANGLE (rad)
  camera: { target: 'camera', hang: 0.9, depth: 0, pollMin: 0.95 },
});
/** The angle (rad) between the forehead normal and the ray to the camera that the solver aims at. */
export const CAMERA_ANGLE = 0.45;
/** Limits of the four angles [P, Y, p, q] (rad). */
const LIMITS = Object.freeze([
  [-0.5, 1.5],
  [-1.4, 1.4],
  [-1.0, 0.9],
  [-0.9, 0.9],
]);
/** Weights of the angles in the preference for small angles. */
const REG = Object.freeze([0.06, 0.25, 0.1, 0.25]);
export const GOAL_NAMES = Object.freeze(Object.keys(GOALS));

const WALL_MARGIN = 0.04;
const BODY_MARGIN = 0.04;
const W_MOUTH = 10;
const W_HANG = 0.35;
const W_PEN = 12;

const cache = new Map();

/** Distance of the point `p` to the box [min, max] (0 inside). */
function boxDistance(p, min, max) {
  const dx = Math.max(min[0] - p[0], 0, p[0] - max[0]);
  const dy = Math.max(min[1] - p[1], 0, p[1] - max[1]);
  const dz = Math.max(min[2] - p[2], 0, p[2] - max[2]);
  return Math.hypot(dx, dy, dz);
}

/** What the neck and the head must keep out of, as penalties (m of intrusion) pushed into `res`. */
function penalties(rig, f, res) {
  const w = rig.walls;
  const tr = w.trough;
  const push = (v) => res.push(v > 0 ? v * W_PEN : 0);
  const all = [
    ...f.head.map((p, i) => [p, rig.samples[i].r, true]),
    ...f.neck.map((p, i) => [p, rig.spheres[i].r, i > 0]),
  ];
  // the head keeps clear of its own neck (the spheres in the middle of it)
  f.head.forEach((p, i) => {
    if (i < 8) return;
    for (let k = 1; k < 4; k++) {
      push(
        rig.spheres[k].r +
          rig.samples[i].r +
          0.02 -
          Math.hypot(p[0] - f.neck[k][0], p[1] - f.neck[k][1], p[2] - f.neck[k][2]),
      );
    }
  });
  for (const [p, r, body] of all) {
    push(p[2] + r - (w.headWall - WALL_MARGIN));
    push(w.rearWall + WALL_MARGIN + r - p[0]);
    // the manger (a box): outside of it by the radius and the margin
    push(r + BODY_MARGIN - boxDistance(p, w.manger.min, w.manger.max));
    // the trough: its solid ring; the muzzle may go into the bowl (inside the wall)
    const dr = Math.hypot(p[0] - tr.center[0], p[2] - tr.center[2]);
    const inBowl = dr < tr.radius - 0.03 - r;
    if (!inBowl) {
      const near = Math.max(0, tr.radius + r + 0.02 - dr);
      const below = Math.max(0, tr.rim + r + 0.02 - p[1]);
      push(Math.min(near, below));
    } else {
      push(rig.targets.water[1] - 0.03 + r + 0.012 - p[1]);
    }
    if (body) {
      push(r + BODY_MARGIN - boxDistance(p, rig.body.min, rig.body.max));
      // the forelegs: vertical lines at x = ±legX, z = 0, up to the barrel
      for (const lx of [rig.legX, -rig.legX]) {
        if (p[1] < rig.body.min[1]) push(r + 0.1 + BODY_MARGIN - Math.hypot(p[0] - lx, p[2]));
      }
    }
  }
}
/** Residuals of a goal for the four angles `dof`. */
function residuals(rig, goal, dof, scratch, res) {
  res.length = 0;
  const a = poseOf(dof, scratch.a);
  const f = forward(rig, a, scratch.f);
  const t = rig.targets[goal.target];
  if (goal.target === 'camera') {
    // the forehead looks at the camera
    const d = [t[0] - f.star[0], t[1] - f.star[1], t[2] - f.star[2]];
    const l = Math.hypot(...d);
    const cos = (f.front[0] * d[0] + f.front[1] * d[1] + f.front[2] * d[2]) / l;
    res.push(W_MOUTH * Math.max(0, Math.acos(Math.min(1, cos)) - CAMERA_ANGLE));
  } else {
    res.push(W_MOUTH * (f.mouth[0] - t[0]));
    res.push(W_MOUTH * (f.mouth[1] + goal.depth - t[1]));
    res.push(W_MOUTH * (f.mouth[2] - t[2]));
    // the head axis points down by `hang`
    res.push(W_HANG * (Math.asin(Math.min(1, Math.max(-1, -f.dir[1]))) - goal.hang));
  }
  // the poll stays high (the head never hangs)
  res.push(W_PEN * Math.max(0, goal.pollMin * rig.withers - f.poll[1]));
  for (let i = 0; i < 4; i++) res.push(REG[i] * dof[i]);
  penalties(rig, f, res);
  return res;
}

/** Solves the 4x4 system A x = b in place (Gauss with pivoting). */
function solve4(A, b) {
  const n = 4;
  for (let i = 0; i < n; i++) {
    let p = i;
    for (let r = i + 1; r < n; r++) if (Math.abs(A[r][i]) > Math.abs(A[p][i])) p = r;
    [A[i], A[p]] = [A[p], A[i]];
    [b[i], b[p]] = [b[p], b[i]];
    const d = A[i][i] || 1e-12;
    for (let r = i + 1; r < n; r++) {
      const k = A[r][i] / d;
      for (let c = i; c < n; c++) A[r][c] -= k * A[i][c];
      b[r] -= k * b[i];
    }
  }
  const x = new Array(n).fill(0);
  for (let i = n - 1; i >= 0; i--) {
    let s = b[i];
    for (let c = i + 1; c < n; c++) s -= A[i][c] * x[c];
    x[i] = s / (A[i][i] || 1e-12);
  }
  return x;
}

const cost = (r) => r.reduce((s, v) => s + v * v, 0);

function fit(rig, goal, start) {
  const scratch = { a: new Array(8), f: {} };
  const r0 = [];
  const r1 = [];
  let x = [...start];
  let lambda = 0.05;
  let c = cost(residuals(rig, goal, x, scratch, r0));
  for (let it = 0; it < 80; it++) {
    const base = [...r0];
    const J = [];
    for (let j = 0; j < 4; j++) {
      const y = [...x];
      y[j] += 1e-4;
      const rr = residuals(rig, goal, y, scratch, r1);
      J.push(rr.map((v, i) => (v - base[i]) / 1e-4));
    }
    const A = [0, 1, 2, 3].map((i) =>
      [0, 1, 2, 3].map((j) => J[i].reduce((s, v, k) => s + v * J[j][k], 0)),
    );
    const g = [0, 1, 2, 3].map((i) => -J[i].reduce((s, v, k) => s + v * base[k], 0));
    let improved = false;
    for (let tries = 0; tries < 6; tries++) {
      const M = A.map((row, i) => row.map((v, j) => v + (i === j ? lambda * (1 + v) : 0)));
      const d = solve4(M, [...g]);
      const y = x.map((v, i) => Math.max(LIMITS[i][0], Math.min(LIMITS[i][1], v + d[i])));
      const cy = cost(residuals(rig, goal, y, scratch, r1));
      if (cy < c) {
        x = y;
        c = cy;
        residuals(rig, goal, x, scratch, r0);
        lambda = Math.max(1e-6, lambda * 0.4);
        improved = true;
        break;
      }
      lambda *= 4;
    }
    if (!improved || c < 1e-10) break;
  }
  return { dof: x, cost: c };
}

/** The pose that reaches `goal` ('hay', 'water', 'mangerLook', 'troughLook', 'camera') of `size`. */
export function solveGoal(size, goalName) {
  const key = `${size}:${goalName}`;
  if (cache.has(key)) return cache.get(key);
  const goal = GOALS[goalName];
  const rig = careRig(size);
  const starts = [
    [0.3, 0, 0, 0],
    [0.8, 0.5, -0.5, 0.3],
    [0.8, -0.5, -0.5, -0.3],
    [0.2, 1.0, 0, 0.5],
    [0.2, -1.0, 0, -0.5],
  ];
  let best = null;
  for (const s of starts) {
    const r = fit(rig, goal, s);
    if (!best || r.cost < best.cost) best = r;
    if (best.cost < 1e-6) break;
  }
  const pose = poseOf(best.dof);
  const f = forward(rig, pose, {});
  const t = rig.targets[goal.target];
  const out = Object.freeze({
    dof: Object.freeze(best.dof),
    pose: Object.freeze(pose),
    mouth: Object.freeze(f.mouth),
    error:
      goalName === 'camera'
        ? 0
        : Math.hypot(f.mouth[0] - t[0], f.mouth[1] + goal.depth - t[1], f.mouth[2] - t[2]),
    cost: best.cost,
  });
  cache.set(key, out);
  return out;
}

export { CHAIN };
