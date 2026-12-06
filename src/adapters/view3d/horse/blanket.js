// The blanket of a stable horse (STA-010): a closed shell around the barrel of the torso, skinned like
// the torso underneath it, so it moves with breathing, head and walk. It lies on the back, the
// flanks, the belly, the croup and the shoulder; the neck, head, legs, hooves, mane and tail stay
// free. One part, one draw call, vertex colours: royal blue with a gold trim (care-look.js).
//
//   buildBlanketGeometry(boneIndex, level, profile)  → THREE.BufferGeometry (skinned, `color`)
//
// The shape is the torso loft itself: every vertex lies `INSET` above the torso surface (the shell is
// a hull `HULL` thick, so nothing of the coat shows through, and nothing that is not covered
// touches it). The front and rear edge run along the angle around the barrel: at the top the front
// edge ends at the withers, at the sides it covers the shoulder to the girth, below it ends behind
// the elbows; the rear edge ends in front of the tail root, at the sides over the haunch, below in
// front of the fold of the stifle. A pony is made from the same table through `profile.place`.
import * as THREE from 'three';
import { BLANKET } from './care-look.js';
import { TORSO_Z0, TORSO_Z1, makeTorso } from './geometry.js';
import { MeshBuilder, buildShell, lerp, table } from './loft.js';
import { PROFILES } from './profile.js';

/** Grid of the shell per detail level: [rows along the body, columns around the barrel]. */
export const BLANKET_GRID = Object.freeze({
  low: Object.freeze([8, 14]),
  medium: Object.freeze([14, 22]),
  high: Object.freeze([22, 32]),
});

/** Distance (m) of the inside of the blanket from the torso surface, and the thickness of the cloth. */
export const BLANKET_FIT = Object.freeze({ inset: 0.024, thickness: 0.008 });

// edge of the blanket by sin(a) around the barrel (1 top, 0 side, -1 belly): z in front and behind
const FRONT = table([
  [-1, 0.2],
  [-0.5, 0.22],
  [-0.2, 0.3],
  [0.1, 0.54],
  [0.5, 0.46],
  [1, 0.26],
]);
const REAR = table([
  [-1, -0.12],
  [-0.5, -0.14],
  [-0.25, -0.2],
  [0.1, -0.5],
  [0.5, -0.56],
  [1, -0.52],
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
const TRIM_WIDTH = 0.06; // share of the rows at the front and the rear edge that is trim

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
  buildShell(builder, torso, {
    nu: rows,
    nv: columns,
    closedV: true,
    map: (su, sv) => {
      const a = sv * TAU;
      const { front, rear } = blanketEdges(a);
      const z = lerp(rear, front, su);
      return [(z - TORSO_Z0) / (TORSO_Z1 - TORSO_Z0), a];
    },
    thickness: () => BLANKET_FIT.inset + BLANKET_FIT.thickness,
    inset: BLANKET_FIT.inset,
    attrs: (su) => ({ color: Math.min(su, 1 - su) < TRIM_WIDTH ? trim : body }),
  });
  return builder.build();
}
