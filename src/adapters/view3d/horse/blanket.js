// The blanket of a stable horse (STA-010): a closed shell around the barrel of the torso, skinned like
// the torso underneath it, so it moves with breathing, head and walk. It lies on the back, the
// flanks, the belly, the croup and the shoulder; the neck, head, legs, hooves, mane and tail stay
// free. One part, one draw call, vertex colours: royal blue with a gold trim (care-look.js).
//
//   buildBlanketGeometry(boneIndex, level, profile)  → THREE.BufferGeometry (skinned, `color`)
//
// The shape is the torso loft itself: the inside lies `insetAt(z)` above the torso surface
// (`BLANKET_FIT.inset`, higher over the shoulder blade) and the cloth is `BLANKET_FIT.thickness`
// thick, so nothing of the coat shows through, and nothing that is not covered
// touches it). The front and rear edge run along the angle around the barrel: at the top the front
// edge ends at the withers, at the sides it covers the shoulder to the girth, below it ends behind
// the elbows; the rear edge ends in front of the tail root, at the sides over the haunch, below in
// front of the fold of the stifle. A pony is made from the same table through `profile.place`.
import * as THREE from 'three';
import { BLANKET } from './care-look.js';
import { TORSO_Z0, TORSO_Z1, makeTorso } from './geometry.js';
import { MeshBuilder, buildShell, lerp, table } from './loft.js';
import { smoothstep } from './math.js';
import { PROFILES } from './profile.js';

/** Grid of the shell per detail level: [rows along the body, columns around the barrel]. */
export const BLANKET_GRID = Object.freeze({
  low: Object.freeze([12, 14]),
  medium: Object.freeze([14, 22]),
  high: Object.freeze([22, 32]),
});

/** Distance (m) of the inside of the blanket from the torso surface, and the thickness of the cloth. */
export const BLANKET_FIT = Object.freeze({
  inset: 0.028,
  thickness: 0.008,
  // over the shoulder blade (it moves under the cloth in the walk) the cloth lies this much higher,
  // from z = shoulderFrom to shoulderTo
  shoulderLift: 0.021,
  shoulderFrom: 0.4,
  shoulderTo: 0.7,
});

// edge of the blanket by sin(a) around the barrel (1 top, 0 side, -1 belly): z in front and behind
const FRONT = table([
  [-1, 0.16],
  [-0.5, 0.22],
  [-0.2, 0.36],
  [0, 0.74],
  [0.15, 0.58],
  [0.3, 0.52],
  [0.5, 0.46],
  [1, 0.36],
]);
const REAR = table([
  [-1, -0.1],
  [-0.5, -0.1],
  [-0.25, -0.22],
  [0, -0.5],
  [0.1, -0.66],
  [0.5, -0.64],
  [1, -0.58],
]);

/** Front and rear edge (z, reference space) of the blanket at the angle `a` around the barrel. */
export function blanketEdges(a) {
  const s = Math.sin(a);
  return { front: FRONT(s)[0], rear: REAR(s)[0] };
}

const TAU = Math.PI * 2;
const linear = (srgb) => {
  const c = new THREE.Color().setRGB(srgb[0], srgb[1], srgb[2], THREE.SRGBColorSpace);
  return [c.r, c.g, c.b];
};
// The trim is two rows of vertices at each edge (colour of the trim) and a third row a few millimetres
// further in (colour of the cloth), so the colour changes within `TRIM_SEAM`, also on the coarse grid.
const TRIM_WIDTH = 0.02; // m
const TRIM_SEAM = 0.006; // m

/**
 * Where row `i` of `rows` lies between the rear edge (0) and the front edge (1) of a stretch `span`
 * metres long: rows 0 and 1 are the trim, row 2 follows `TRIM_SEAM` later, the rest is even.
 */
function rowFraction(i, rows, span) {
  const trim = TRIM_WIDTH / span;
  const seam = (TRIM_WIDTH + TRIM_SEAM) / span;
  if (i <= 0) return 0;
  if (i === 1) return trim;
  if (i >= rows) return 1;
  if (i === rows - 1) return 1 - trim;
  return seam + (1 - 2 * seam) * ((i - 2) / (rows - 4));
}

/** Distance of the inside of the cloth from the torso at z: higher over the shoulder blade. */
export function insetAt(z) {
  const { inset, shoulderLift, shoulderFrom, shoulderTo } = BLANKET_FIT;
  return inset + shoulderLift * smoothstep(shoulderFrom, shoulderTo, z);
}

/**
 * The blanket geometry for a detail level ('low' | 'medium' | 'high') and a size profile. Bones as
 * the torso: the weights are those of the torso loft at the base point.
 */
export function buildBlanketGeometry(boneIndex, level = 'medium', profile = PROFILES.horse) {
  const [rows, columns] = BLANKET_GRID[level] ?? BLANKET_GRID.medium;
  const builder = new MeshBuilder(boneIndex, { color: 3 }, { place: profile.place });
  const body = linear(BLANKET.body);
  const trim = linear(BLANKET.trim);
  const torso = makeTorso();
  const zAt = (su, sv) => {
    const { front, rear } = blanketEdges(sv * TAU);
    return lerp(rear, front, rowFraction(Math.round(su * rows), rows, front - rear));
  };
  buildShell(builder, torso, {
    nu: rows,
    nv: columns,
    closedV: true,
    map: (su, sv) => {
      const z = zAt(su, sv);
      return [(z - TORSO_Z0) / (TORSO_Z1 - TORSO_Z0), sv * TAU];
    },
    thickness: (su, sv) => insetAt(zAt(su, sv)) + BLANKET_FIT.thickness,
    inset: (su, sv) => insetAt(zAt(su, sv)),
    attrs: (su) => {
      const row = Math.round(su * rows);
      return { color: row <= 1 || row >= rows - 1 ? trim : body };
    },
  });
  return builder.build();
}
