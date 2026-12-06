// Conformation measurements of the horse model in the rest pose (rule 24, SRT-017), as pure helper
// functions: they read the torso table and the generated body mesh, not the scene (the one
// exception is `standingLength`, which builds a temporary calm horse). The tests use them to keep
// the proportions of a real riding horse (withers ≈ 1.65 m) from drifting.
//
// Sizes (STA-009): the measures take a profile as the last parameter (default: the horse, the
// values are the old ones). The shape tables are those of the horse; for a profile with `place`
// the fixed ranges (trunk, hindquarters, heights of the hip, the buttock, the crest) and the table
// values are put through `place`, so the measure is that of the pony's shape.
import { TAIL_PTS, TORSO_Z0, TORSO_Z1, torsoSection } from './geometry.js';
import { createHorse } from './index.js';
import { PROFILES } from './profile.js';

const scratch = { x: 0, y: 0, z: 0 };
/** Height y of the reference space in the space of the profile (on the midline, mid body). */
const placeY = (profile, y) => (profile.place ? profile.place({ x: 0, y, z: 0 }, scratch).y : y);
/** Position z of the reference space in the space of the profile (at the height of the back). */
const placeZ = (profile, z) => (profile.place ? profile.place({ x: 0, y: 1.3, z }, scratch).z : z);

const range = (a, b, step) => {
  const out = [];
  for (let v = a; v <= b + 1e-9; v += step) out.push(v);
  return out;
};

/** Topline (y) of the torso at z (z of the reference space; the result in the profile's space). */
export const topline = (z, profile = PROFILES.horse) => {
  const s = torsoSection(z);
  return profile.place ? profile.place({ x: 0, y: s.cy + s.up, z }, scratch).y : s.cy + s.up;
};

/** Underline (y) of the torso at z on the midline (the notch between the buttocks included). */
export const underline = (z, profile = PROFILES.horse) => {
  const s = torsoSection(z);
  const y = s.cy - s.down + s.notch;
  return profile.place ? profile.place({ x: 0, y, z }, scratch).y : y;
};

/** Height of the withers: highest point of the topline over the front half of the back. */
export const withersHeight = (profile = PROFILES.horse) =>
  Math.max(...range(0.2, 0.7, 0.01).map((z) => topline(z, profile)));

/** Height of the croup: highest point of the topline over the pelvis. */
export const croupHeight = (profile = PROFILES.horse) =>
  Math.max(...range(TORSO_Z0 + 0.02, -0.3, 0.01).map((z) => topline(z, profile)));

/** Length of the body: point of shoulder (front end of the torso) to point of buttock. */
export const bodyLength = (profile = PROFILES.horse) =>
  placeZ(profile, TORSO_Z1) - placeZ(profile, TORSO_Z0);

/** How far the point of buttock reaches behind the visible root of the tail hair (m, ≥ 0). */
export const buttockOverhang = (profile = PROFILES.horse) =>
  Math.max(0, placeZ(profile, TAIL_PTS[0][2]) - placeZ(profile, TORSO_Z0));

/**
 * Plumb line from the point of buttock: how far it falls behind the hock joint of the standing
 * horse (m, negative = in front of it).
 */
export const plumbBehindHock = (profile = PROFILES.horse) =>
  profile.rest.hind.hock[2] - placeZ(profile, TORSO_Z0);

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
export const barrelWidth = (geometry, profile = PROFILES.horse) =>
  Math.max(
    ...range(0.8, 1.6, 0.05).map((y) =>
      widthAt(geometry, placeY(profile, y), ...BARREL.map((z) => placeZ(profile, z))),
    ),
  );

/** Width of the hindquarters seen from behind (thighs included) at height y (of the shown space). */
export const rearWidth = (geometry, y, profile = PROFILES.horse) =>
  widthAt(geometry, y, ...REAR.map((z) => placeZ(profile, z)));

/** Width over the points of the hip (tubera coxae), where the pelvis is widest at the top. */
export const hipWidth = (geometry, profile = PROFILES.horse) =>
  widthAt(geometry, placeY(profile, 1.5), placeZ(profile, -0.45), placeZ(profile, -0.25));

/** Height of the point of the hock of the standing horse (rest pose). */
export const hockHeight = (profile = PROFILES.horse) => profile.rest.hind.hock[1];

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

/** Front-most point (largest z) of the mesh in the horizontal plane at height y. */
export function frontOutlineZ(geometry, y) {
  const p = geometry.attributes.position.array;
  const idx = geometry.index.array;
  let m = -Infinity;
  const edge = (a, b) => {
    const ya = p[a * 3 + 1] - y;
    const yb = p[b * 3 + 1] - y;
    if (ya * yb > 0 || ya === yb) return;
    const t = ya / (ya - yb);
    m = Math.max(m, p[a * 3 + 2] + t * (p[b * 3 + 2] - p[a * 3 + 2]));
  };
  for (let i = 0; i < idx.length; i += 3) {
    edge(idx[i], idx[i + 1]);
    edge(idx[i + 1], idx[i + 2]);
    edge(idx[i + 2], idx[i]);
  }
  return m;
}

/**
 * The geometry without the hair (tail, mane, forelock: aMat.x = 1) as a view with the same
 * attributes and a reduced index, so the body outline can be measured without the tail.
 */
export function withoutHair(geometry) {
  const mat = geometry.attributes.aMat.array;
  const idx = geometry.index.array;
  const keep = [];
  for (let i = 0; i < idx.length; i += 3)
    if ([0, 1, 2].every((k) => mat[idx[i + k] * 4] < 0.5))
      keep.push(idx[i], idx[i + 1], idx[i + 2]);
  return { attributes: geometry.attributes, index: { array: keep } };
}

/** Point of buttock read from the mesh: rear-most point of the hair-free body at croup height. */
export const pointOfButtockZ = (bare, profile = PROFILES.horse) =>
  Math.min(...range(1.15, 1.45, 0.01).map((y) => rearOutlineZ(bare, placeY(profile, y), 0)));

/**
 * Point of shoulder read from the mesh: front outline of the chest at two thirds of the withers
 * height (higher up, the outline runs on into the neck).
 */
export const pointOfShoulderZ = (bare, profile = PROFILES.horse) =>
  frontOutlineZ(bare, (2 / 3) * withersHeight(profile));

/**
 * Side view: the parts of [z0, z1] that the mesh does not cover in the horizontal plane at height
 * y, as [from, to] intervals (union of the z extents of all triangle cuts, any x). A gap means
 * that one can see through the body from the side at that height.
 */
export function coverGaps(geometry, y, z0, z1) {
  const p = geometry.attributes.position.array;
  const idx = geometry.index.array;
  const cuts = [];
  for (let i = 0; i < idx.length; i += 3) {
    let lo = Infinity;
    let hi = -Infinity;
    for (let k = 0; k < 3; k++) {
      const a = idx[i + k];
      const b = idx[i + ((k + 1) % 3)];
      const ya = p[a * 3 + 1] - y;
      const yb = p[b * 3 + 1] - y;
      if (ya * yb > 0 || ya === yb) continue;
      const z = p[a * 3 + 2] + (ya / (ya - yb)) * (p[b * 3 + 2] - p[a * 3 + 2]);
      lo = Math.min(lo, z);
      hi = Math.max(hi, z);
    }
    if (hi >= lo) cuts.push([lo, hi]);
  }
  cuts.sort((a, b) => a[0] - b[0]);
  const gaps = [];
  let reach = z0;
  for (const [lo, hi] of cuts) {
    if (lo > reach && reach < z1) gaps.push([reach, Math.min(lo, z1)]);
    reach = Math.max(reach, hi);
    if (reach >= z1) break;
  }
  if (reach < z1) gaps.push([reach, z1]);
  return gaps.filter(([a, b]) => b - a > 1e-6);
}

/**
 * Widest see-through gap (m) of the hindquarters in the side view: from the rear outline of the
 * buttocks (parts at least 0.11 m off the midline, the tail left out) to the stifle, over the
 * heights between the gaskin and the croup.
 */
export function hindquarterGap(geometry, profile = PROFILES.horse) {
  let widest = 0;
  const front = placeZ(profile, -0.3);
  for (const ry of range(0.6, 1.4, 0.02)) {
    const y = placeY(profile, ry);
    const rear = rearOutlineZ(geometry, y);
    // only slits with mass in front of them count: open air in front of the gaskin is just air
    for (const [a, b] of coverGaps(geometry, y, rear, front)) {
      if (b < front - 1e-9) widest = Math.max(widest, b - a);
    }
  }
  return widest;
}

/**
 * Side view of posed vertices: area (m²) of the see-through holes inside the silhouette of the
 * left half of the body (x ≥ `midline`, so the tail is left out) within the box [z0, z1] × [y0, y1].
 * The triangles are rasterised into a grid; background cells that cannot reach the border of the
 * box are holes (open air next to the body does not count). `positions` is a flat x, y, z array,
 * `index` the triangle indices.
 */
export function enclosedHoleArea(positions, index, [z0, z1, y0, y1], cell = 0.01, midline = 0.08) {
  const nz = Math.ceil((z1 - z0) / cell);
  const ny = Math.ceil((y1 - y0) / cell);
  const filled = new Uint8Array(nz * ny);
  const px = (i) => positions[i * 3];
  const pz = (i) => (positions[i * 3 + 2] - z0) / cell;
  const py = (i) => (positions[i * 3 + 1] - y0) / cell;
  for (let t = 0; t < index.length; t += 3) {
    const [a, b, c] = [index[t], index[t + 1], index[t + 2]];
    // the left half only, without the parts near the midline (the tail hangs close to the thighs)
    if (px(a) + px(b) + px(c) < 3 * midline) continue;
    const zs = [pz(a), pz(b), pz(c)];
    const ys = [py(a), py(b), py(c)];
    const i0 = Math.max(0, Math.floor(Math.min(...zs)));
    const i1 = Math.min(nz - 1, Math.floor(Math.max(...zs)));
    const j0 = Math.max(0, Math.floor(Math.min(...ys)));
    const j1 = Math.min(ny - 1, Math.floor(Math.max(...ys)));
    const area = (zs[1] - zs[0]) * (ys[2] - ys[0]) - (zs[2] - zs[0]) * (ys[1] - ys[0]);
    if (Math.abs(area) < 1e-12) continue;
    for (let j = j0; j <= j1; j++) {
      for (let i = i0; i <= i1; i++) {
        // a cell is covered when its centre lies in the triangle
        const cz = i + 0.5;
        const cy = j + 0.5;
        const w0 = ((zs[1] - cz) * (ys[2] - cy) - (zs[2] - cz) * (ys[1] - cy)) / area;
        const w1 = ((zs[2] - cz) * (ys[0] - cy) - (zs[0] - cz) * (ys[2] - cy)) / area;
        const w2 = 1 - w0 - w1;
        if (w0 >= -1e-9 && w1 >= -1e-9 && w2 >= -1e-9) filled[j * nz + i] = 1;
      }
    }
  }
  // flood fill the open air from the border of the box
  const air = new Uint8Array(nz * ny);
  const stack = [];
  const push = (i, j) => {
    if (i < 0 || j < 0 || i >= nz || j >= ny) return;
    const k = j * nz + i;
    if (filled[k] || air[k]) return;
    air[k] = 1;
    stack.push(k);
  };
  for (let i = 0; i < nz; i++) {
    push(i, 0);
    push(i, ny - 1);
  }
  for (let j = 0; j < ny; j++) {
    push(0, j);
    push(nz - 1, j);
  }
  while (stack.length) {
    const k = stack.pop();
    const i = k % nz;
    const j = (k - i) / nz;
    push(i + 1, j);
    push(i - 1, j);
    push(i, j + 1);
    push(i, j - 1);
  }
  let holes = 0;
  for (let k = 0; k < filled.length; k++) if (!filled[k] && !air[k]) holes++;
  return holes * cell * cell;
}

// --- hair (STA-009) -----------------------------------------------------------------------------

/** Vertex ids of the hair (aMat.x = 1: mane, forelock, tail) and of the rest of the body. */
function splitHair(geometry) {
  const mat = geometry.attributes.aMat.array;
  const hair = [];
  const bare = [];
  for (let i = 0; i < mat.length / 4; i++) (mat[i * 4] > 0.5 ? hair : bare).push(i);
  return { hair, bare };
}

/** The hair of the mane: on the neck, in front of the saddle region and below the poll. */
function maneVertices(geometry, hair, profile) {
  const p = geometry.attributes.position.array;
  const z0 = placeZ(profile, 0.3);
  const z1 = placeZ(profile, 1.3);
  const y1 = placeY(profile, 2.0);
  return hair.filter((i) => p[i * 3 + 2] > z0 && p[i * 3 + 2] < z1 && p[i * 3 + 1] < y1);
}

/** Thickest part of the mane: largest distance of a mane vertex to the nearest bare vertex (m). */
export function maneThickness(geometry, profile = PROFILES.horse) {
  const p = geometry.attributes.position.array;
  const { hair, bare } = splitHair(geometry);
  let thickest = 0;
  for (const i of maneVertices(geometry, hair, profile)) {
    let best = Infinity;
    for (const j of bare) {
      const d = Math.hypot(
        p[i * 3] - p[j * 3],
        p[i * 3 + 1] - p[j * 3 + 1],
        p[i * 3 + 2] - p[j * 3 + 2],
      );
      if (d < best) best = d;
    }
    thickest = Math.max(thickest, best);
  }
  return thickest;
}

/** How far the mane falls below the crest: largest drop below the bare crest of its z slice (m). */
export function maneDrop(geometry, profile = PROFILES.horse) {
  const p = geometry.attributes.position.array;
  const { hair, bare } = splitHair(geometry);
  let drop = 0;
  for (const i of maneVertices(geometry, hair, profile)) {
    let crest = -Infinity;
    for (const j of bare)
      if (Math.abs(p[j * 3 + 2] - p[i * 3 + 2]) < 0.03) crest = Math.max(crest, p[j * 3 + 1]);
    drop = Math.max(drop, crest - p[i * 3 + 1]);
  }
  return drop;
}

/** Length of the tail hair: the height span of the hair behind the buttock (m). */
export function tailLength(geometry, profile = PROFILES.horse) {
  const p = geometry.attributes.position.array;
  const { hair } = splitHair(geometry);
  const z = placeZ(profile, -0.5);
  let lo = Infinity;
  let hi = -Infinity;
  for (const i of hair) {
    if (p[i * 3 + 2] >= z) continue;
    lo = Math.min(lo, p[i * 3 + 1]);
    hi = Math.max(hi, p[i * 3 + 1]);
  }
  return hi - lo;
}

/**
 * Length of the standing animal of a size in m (calm pose, low detail, no rider and no tack), as
 * measured from the reference point of the riding sim (the ground below the forelegs): `front` is
 * how far the bare body reaches ahead of it (the muzzle), `rear` how far behind it (the buttock),
 * `total = front + rear`; `rearTail` is the same behind the reference point with the tail hair.
 * STA-015 checks the fence and rein-back distances of TUNING.sizes against these values.
 */
export function standingLength(size) {
  const horse = createHorse({ size, tier: 'calm', quality: 'low', rider: false, tack: false });
  try {
    horse.object.updateMatrixWorld(true);
    const mesh =
      horse.object.getObjectByName('horse-calm') ?? horse.object.getObjectByName('horse-body');
    const geometry = mesh.geometry;
    const p = geometry.attributes.position.array;
    const m = mesh.matrixWorld.elements;
    // z of a vertex in the frame of the horse object (the reference point is its origin)
    const zOf = (i) => m[2] * p[i * 3] + m[6] * p[i * 3 + 1] + m[10] * p[i * 3 + 2] + m[14];
    const { hair, bare } = splitHair(geometry);
    let front = -Infinity;
    let rear = Infinity;
    let rearTail = Infinity;
    for (const i of bare) {
      front = Math.max(front, zOf(i));
      rear = Math.min(rear, zOf(i));
    }
    rearTail = rear;
    for (const i of hair) rearTail = Math.min(rearTail, zOf(i));
    return Object.freeze({
      total: front - rear,
      front,
      rear: -rear,
      rearTail: -rearTail,
    });
  } finally {
    horse.dispose();
  }
}
