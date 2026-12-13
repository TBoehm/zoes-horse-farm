// The pasture behind the stable as one three.js mesh (STA-033a; pasture-plan.js has the shape).
//
//   createPasture({ level, material, release })
//     → { mesh, details, setLevel(level), setDoor(box, openness), setDetailsShown(on), setDrawnFirst(on) }
//
// One mesh, one draw call, the unlit vertex-colour material of the stable ('lamps'), as the yard has it.
// `details` (STA-033d) is the one other mesh: the tufts of grass and the flowers (pasture-details.js), the same
// material, so no new shader program; it is drawn only while `setDetailsShown(true)` (the pasture view).
// The paddock doors are the last vertices of the mesh: setDoor rewrites those of one box on the CPU
// (doorLeafVertices of pasture-plan.js), so that a door that opens costs no draw call and no triangle
// of the inside of the stable.
import * as THREE from 'three';
import { doorLeafVertices, LEAF_VERTICES, pastureGeometry } from './pasture-plan.js';
import { detailGeometry } from './pasture-details.js';

function buildGeometry(level) {
  const plan = pastureGeometry(level);
  const geometry = new THREE.BufferGeometry();
  const position = new THREE.BufferAttribute(Float32Array.from(plan.position), 3);
  position.setUsage(THREE.DynamicDrawUsage);
  geometry.setAttribute('position', position);
  geometry.setAttribute('color', new THREE.BufferAttribute(Float32Array.from(plan.color), 3));
  // the unlit material ignores it; without it the renderer would build a shader program of its own
  const count = plan.position.length / 3;
  const up = new Int8Array(count * 3);
  for (let i = 0; i < count; i += 1) up[i * 3 + 1] = 127;
  geometry.setAttribute('normal', new THREE.BufferAttribute(up, 3, true));
  geometry.userData.leafFirst = plan.leafFirst;
  return geometry;
}

function buildDetails(level) {
  const plan = detailGeometry(level);
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(Float32Array.from(plan.position), 3));
  geometry.setAttribute('color', new THREE.BufferAttribute(Float32Array.from(plan.color), 3));
  const count = plan.position.length / 3;
  const up = new Int8Array(count * 3);
  for (let i = 0; i < count; i += 1) up[i * 3 + 1] = 127;
  geometry.setAttribute('normal', new THREE.BufferAttribute(up, 3, true));
  return geometry;
}

/**
 * Render order of the pasture meshes while the pasture view is on (`setDrawnFirst`): before the yard mesh and
 * the horses (renderOrder 0). The grass patches lie over the meadow of the yard mesh; drawn first they make the
 * depth test throw away the meadow fragments below them instead of filling them twice (a software renderer paid
 * about 10 % of the frame for the overdraw there). From the yard it is the other way round: the building is
 * drawn first and hides part of the pasture, so the order stays 0.
 */
export const PASTURE_RENDER_ORDER = -1;

export function createPasture({ level, material, release }) {
  let current = level;
  const openness = new Map();
  const mesh = new THREE.Mesh(buildGeometry(level), material);
  mesh.name = 'stable-pasture';
  mesh.frustumCulled = false; // the doors move inside the mesh; the renderer has no bounds to follow
  const details = new THREE.Mesh(buildDetails(level), material);
  details.name = 'stable-pasture-details';
  details.frustumCulled = false;
  details.visible = false;

  function writeDoor(box) {
    const { position } = mesh.geometry.attributes;
    const leaf = doorLeafVertices(box, openness.get(box) ?? 0).position;
    position.array.set(leaf, (mesh.geometry.userData.leafFirst + (box - 1) * LEAF_VERTICES) * 3);
    position.needsUpdate = true;
  }

  return {
    mesh,
    details,
    /** The tufts and flowers are drawn (true) or not (false); the pasture view draws them, the yard does not. */
    /** Draws the pasture meshes before everything else (the pasture view) or in the order of the scene. */
    setDrawnFirst(on) {
      const order = on ? PASTURE_RENDER_ORDER : 0;
      mesh.renderOrder = order;
      details.renderOrder = order;
    },
    setDetailsShown(on) {
      details.visible = Boolean(on);
    },
    /** Opens (1) or shuts (0) the leaf of the paddock door of `box` (1..8), or anything in between. */
    setDoor(box, value) {
      const next = Math.min(1, Math.max(0, value));
      if ((openness.get(box) ?? 0) === next) return;
      openness.set(box, next);
      writeDoor(box);
    },
    /** The mesh of another level; the doors keep their state. */
    setLevel(next) {
      if (next === current) return;
      current = next;
      const old = mesh.geometry;
      mesh.geometry = buildGeometry(next);
      release(old);
      const oldDetails = details.geometry;
      details.geometry = buildDetails(next);
      release(oldDetails);
      for (const box of openness.keys()) writeDoor(box);
    },
  };
}
