// Conformation measurements of the horse model in the rest pose (rule 24, SRT-017), as pure helper
// functions: they read the torso table and the generated body mesh, never the scene. The tests use
// them to keep the proportions of a real riding horse (withers ≈ 1.65 m) from drifting.
import { TORSO_Z0, TORSO_Z1, torsoSection } from './geometry.js';
import { REST } from './anatomy.js';

const range = (a, b, step) => {
  const out = [];
  for (let v = a; v <= b + 1e-9; v += step) out.push(v);
  return out;
};

/** Topline (y) of the torso at z. */
export const topline = (z) => {
  const s = torsoSection(z);
  return s.cy + s.up;
};

/** Underline (y) of the torso at z. */
export const underline = (z) => {
  const s = torsoSection(z);
  return s.cy - s.down;
};

/** Height of the withers: highest point of the topline over the front half of the back. */
export const withersHeight = () => Math.max(...range(0.2, 0.7, 0.01).map(topline));

/** Height of the croup: highest point of the topline over the pelvis. */
export const croupHeight = () => Math.max(...range(TORSO_Z0 + 0.02, -0.3, 0.01).map(topline));

/** Length of the body: point of shoulder (front end of the torso) to point of buttock. */
export const bodyLength = () => TORSO_Z1 - TORSO_Z0;

/** How far the point of buttock reaches behind the root of the tail (m, ≥ 0). */
export const buttockOverhang = () => Math.max(0, REST.tail[0][2] - TORSO_Z0);

/**
 * Plumb line from the point of buttock: how far it falls behind the hock (m, negative = in front of
 * it) and behind the hoof of the standing horse.
 */
export const plumbBehindHock = () => REST.hind.hock[2] - TORSO_Z0;
export const plumbBehindHoof = () => REST.hind.hoof[2] - TORSO_Z0;

/**
 * Full width of the mesh (largest |x| × 2) in the horizontal plane at height y, over a range of z:
 * the triangle edges are cut with the plane, so the result does not depend on the vertex density.
 */
export function widthAt(geometry, y, z0, z1) {
  const p = geometry.attributes.position.array;
  const idx = geometry.index.array;
  let m = 0;
  const edge = (a, b) => {
    const ya = p[a * 3 + 1] - y;
    const yb = p[b * 3 + 1] - y;
    if (ya * yb > 0 || ya === yb) return;
    const t = ya / (ya - yb);
    const z = p[a * 3 + 2] + t * (p[b * 3 + 2] - p[a * 3 + 2]);
    if (z < z0 || z > z1) return;
    m = Math.max(m, Math.abs(p[a * 3] + t * (p[b * 3] - p[a * 3])));
  };
  for (let i = 0; i < idx.length; i += 3) {
    edge(idx[i], idx[i + 1]);
    edge(idx[i + 1], idx[i + 2]);
    edge(idx[i + 2], idx[i]);
  }
  return 2 * m;
}

// z range of the barrel (clear of the thighs behind and the shoulders in front) and of the
// hindquarters seen from behind
const BARREL = [-0.12, 0.5];
const REAR = [-0.95, -0.12];

/** Widest point of the trunk. */
export const barrelWidth = (geometry) =>
  Math.max(...range(0.8, 1.6, 0.05).map((y) => widthAt(geometry, y, ...BARREL)));

/** Width of the hindquarters seen from behind (thighs included) at height y. */
export const rearWidth = (geometry, y) => widthAt(geometry, y, ...REAR);

/** Width over the points of the hip (tubera coxae), where the pelvis is widest at the top. */
export const hipWidth = (geometry) => widthAt(geometry, 1.5, -0.45, -0.25);

/** Height and z of the point of the hock of the standing horse (rest pose). */
export const hockHeight = () => REST.hind.hock[1];

/**
 * Rear-most point (smallest z) of the mesh in the horizontal plane at height y, looking only at
 * parts at least `minX` away from the midline (so the tail is left out): the outline of the
 * buttocks and the back of the thigh in the side view.
 */
export function rearOutlineZ(geometry, y, minX = 0.11) {
  const p = geometry.attributes.position.array;
  const idx = geometry.index.array;
  let m = Infinity;
  const edge = (a, b) => {
    const ya = p[a * 3 + 1] - y;
    const yb = p[b * 3 + 1] - y;
    if (ya * yb > 0 || ya === yb) return;
    const t = ya / (ya - yb);
    if (Math.abs(p[a * 3] + t * (p[b * 3] - p[a * 3])) < minX) return;
    m = Math.min(m, p[a * 3 + 2] + t * (p[b * 3 + 2] - p[a * 3 + 2]));
  };
  for (let i = 0; i < idx.length; i += 3) {
    edge(idx[i], idx[i + 1]);
    edge(idx[i + 1], idx[i + 2]);
    edge(idx[i + 2], idx[i]);
  }
  return m;
}
