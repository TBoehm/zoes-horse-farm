// Baked light of the stable (STA-025b): the stable has no real-time shadows and no point lights, so
// the light that makes a room look lived in (a warm spot under a lamp, a darker edge where a wall
// meets the floor, a brighter box) is put into the vertex colours of the merged meshes. Pure: no
// three.js, no DOM, no state.
//
//   gridCells(rect, step, extra, holes)   cuts a rectangle of a surface into cells; every cell gets
//                                         vertices of its own, so the light can differ per vertex
//                                         (vertex colours run linearly between the vertices)
//   bakedLight(p, n)                      linear factor [r, g, b] for the colour of a vertex at the
//                                         point p with the normal n
//   BAKED_LIGHT                           the values of the factor (frozen)
import { AISLE_LIGHT_ROWS, STABLE_LAYOUT, boxLayout } from './layout.js';

const EPS = 1e-9;
const L = STABLE_LAYOUT;

/** The cut lines of one axis: multiples of `step` and the lines of `extra`, inside (lo, hi). */
function cutLines(lo, hi, step, extra, holeEdges) {
  const lines = [];
  if (Number.isFinite(step) && step > 0) {
    for (let k = Math.floor(lo / step) + 1; k * step < hi - EPS; k += 1) lines.push(k * step);
  }
  lines.push(...extra, ...holeEdges);
  const inside = lines.filter((x) => x > lo + EPS && x < hi - EPS).sort((a, b) => a - b);
  const out = [lo];
  for (const x of inside) if (x - out[out.length - 1] > EPS) out.push(x);
  out.push(hi);
  return out;
}

/**
 * Cuts the rectangle `rect = { u0, u1, v0, v1 }` into cells. `step` is a number (both axes) or
 * `{ u, v }`; `Infinity` means no regular cut on that axis. The cuts of the regular step lie at
 * absolute multiples of it, so the cells of neighbouring surfaces line up. `extra = { u: [], v: [] }`
 * adds cut lines. A cell whose middle lies in a hole is left out, and the edges of the holes are cut
 * lines. Returns `[{ u0, u1, v0, v1 }]`.
 */
export function gridCells(rect, step, extra = {}, holes = []) {
  const stepU = typeof step === 'number' ? step : (step?.u ?? Infinity);
  const stepV = typeof step === 'number' ? step : (step?.v ?? Infinity);
  const us = cutLines(
    rect.u0,
    rect.u1,
    stepU,
    extra.u ?? [],
    holes.flatMap((h) => [h.u0, h.u1]),
  );
  const vs = cutLines(
    rect.v0,
    rect.v1,
    stepV,
    extra.v ?? [],
    holes.flatMap((h) => [h.v0, h.v1]),
  );
  const cells = [];
  for (let j = 0; j + 1 < vs.length; j += 1) {
    for (let i = 0; i + 1 < us.length; i += 1) {
      const mu = (us[i] + us[i + 1]) / 2;
      const mv = (vs[j] + vs[j + 1]) / 2;
      const inHole = holes.some((h) => mu > h.u0 && mu < h.u1 && mv > h.v0 && mv < h.v1);
      if (!inHole) cells.push({ u0: us[i], u1: us[i + 1], v0: vs[j], v1: vs[j + 1] });
    }
  }
  return cells;
}

/** The values of the baked light (a presentation choice, no game value). */
export const BAKED_LIGHT = Object.freeze({
  // warm spot on the aisle floor under a lamp (boxes 1, 3, 5, 7) and in front of a window
  lampSpot: Object.freeze({ radius: 2.0, gain: 0.34, color: Object.freeze([1.0, 0.8, 0.5]) }),
  windowSpot: Object.freeze({ radius: 1.5, gain: 0.26, color: Object.freeze([1.0, 0.92, 0.72]) }),
  // the floor is darker at the walls and the fronts, over `reach` metres
  floorEdge: Object.freeze({ dark: 0.74, reach: 0.3 }),
  // walls: darker at the foot (up to `foot` m) and under the ceiling (from `head` m)
  wall: Object.freeze({ foot: 1.5, footDark: 0.8, head: 2.6, headDark: 0.84 }),
  // ceiling: darker in the middle between two beams
  ceiling: Object.freeze({ dark: 0.86, base: 0.96, beamDark: 0.9 }),
  // wet floor around the drain of the wash bay: darker, the red part most (a cool, damp look)
  wet: Object.freeze({ radius: 1.4, dark: 0.45, weights: Object.freeze([1.0, 0.93, 0.85]) }),
  // inside a box: brighter than the aisle, nothing darker than the surface itself
  box: Object.freeze([1.1, 1.07, 1.03]),
});

const clamp01 = (x) => Math.min(1, Math.max(0, x));
const smooth = (t) => t * t * (3 - 2 * t);
const BEAM_PERIOD = L.box.pitch;

/** Brightness 0..1 of a spot at a distance: 1 in the middle, 0 at the radius (smooth). */
const spotAt = (dx, dz, radius) => {
  const t = clamp01(1 - Math.hypot(dx, dz) / radius);
  return t * t;
};

const lampXs = [1, 3, 5, 7].map((b) => boxLayout(b).x0 + AISLE_LIGHT_ROWS.dx);
const windowXs = Array.from(
  { length: L.box.count },
  (_, i) => boxLayout(i + 1).x0 + AISLE_LIGHT_ROWS.dx,
);

function floorLight(p) {
  const { lampSpot, windowSpot, floorEdge, wet } = BAKED_LIGHT;
  const f = [1, 1, 1];
  let spot = 0;
  for (const x of lampXs)
    spot = Math.max(
      spot,
      lampSpot.gain * spotAt(p.x - x, p.z - AISLE_LIGHT_ROWS.lamp, lampSpot.radius),
    );
  for (const c of [0, 1, 2]) f[c] += spot * lampSpot.color[c];
  let window = 0;
  for (const x of windowXs)
    window = Math.max(
      window,
      windowSpot.gain * spotAt(p.x - x, p.z - AISLE_LIGHT_ROWS.window, windowSpot.radius),
    );
  for (const c of [0, 1, 2]) f[c] += window * windowSpot.color[c];
  // edges: z = 0 (fronts) and z = 4 (aisle wall); the wash bay is darkened at the same two lines
  const edgeDistance = Math.min(Math.abs(p.z - 0), Math.abs(L.aisle.z1 - p.z));
  const k = 1 - (1 - floorEdge.dark) * (1 - smooth(clamp01(edgeDistance / floorEdge.reach)));
  for (const c of [0, 1, 2]) f[c] *= k;
  // wet around the drain
  const d = L.washBay.drain;
  // a plateau rather than a peak (smooth, not squared): the wet patch has an edge a child can see
  const w = smooth(clamp01(1 - Math.hypot(p.x - d.x, p.z - d.z) / wet.radius));
  if (p.x >= L.washBay.x0 - EPS) {
    for (const c of [0, 1, 2]) f[c] *= 1 - (1 - wet.dark) * w * wet.weights[c];
  }
  return f;
}

function wallLight(p) {
  const { wall } = BAKED_LIGHT;
  const foot = wall.footDark + (1 - wall.footDark) * smooth(clamp01(p.y / wall.foot));
  const head =
    1 - (1 - wall.headDark) * smooth(clamp01((p.y - wall.head) / (L.ceiling - wall.head)));
  const k = Math.min(foot, head);
  return [k, k, k * 0.99];
}

function ceilingLight(p) {
  const { ceiling } = BAKED_LIGHT;
  // distance to the nearest beam centre, 0 at a beam and 1 in the middle between two beams
  const phase = ((((p.x - 0.1) / BEAM_PERIOD) % 1) + 1) % 1;
  const between = 1 - Math.abs(2 * phase - 1);
  const k = ceiling.base - (ceiling.base - ceiling.dark) * smooth(between);
  return [k, k * 0.99, k * 0.96];
}

/**
 * Linear factor [r, g, b] that the vertex colour of a vertex at `p` (metres, { x, y, z }) with the
 * normal `n` is multiplied by. The aisle gets warm spots and darker edges; everything inside a box
 * (z below 0) is at least 1 (the horses stand in the brighter part of the stable).
 */
export function bakedLight(p, n) {
  // outside of the building (yard, view outside) the light is not changed
  const w = L.box.wall;
  if (p.x < -w || p.x > L.washBay.x1 + w || p.z > L.aisle.z1 + w || p.z < -L.box.depth - w) {
    return [1, 1, 1];
  }
  const floorLike = n.y > 0.5 && p.y < 0.05;
  if (floorLike) return p.z < 0 ? [...BAKED_LIGHT.box] : floorLight(p);
  if (p.z < 0) return [...BAKED_LIGHT.box];
  if (n.y < -0.5 && p.y > L.ceiling - 0.4) {
    return p.y > L.ceiling - 0.01
      ? ceilingLight(p)
      : ceilingLight(p).map((c) => c * BAKED_LIGHT.ceiling.beamDark);
  }
  return wallLight(p);
}
