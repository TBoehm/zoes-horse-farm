// The pasture behind the stable as one three.js mesh (STA-033a; pasture-plan.js has the shape).
//
//   createPasture({ level, material, release }) → { mesh, setLevel(level), setDoor(box, openness) }
//
// One mesh, one draw call, the unlit vertex-colour material of the stable ('lamps'), as the yard has it.
// The paddock doors are the last vertices of the mesh: setDoor rewrites those of one box on the CPU
// (doorLeafVertices of pasture-plan.js), so that a door that opens costs no draw call and no triangle
// of the inside of the stable.
import * as THREE from 'three';
import { doorLeafVertices, LEAF_VERTICES, pastureGeometry } from './pasture-plan.js';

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

export function createPasture({ level, material, release }) {
  let current = level;
  const openness = new Map();
  const mesh = new THREE.Mesh(buildGeometry(level), material);
  mesh.name = 'stable-pasture';
  mesh.frustumCulled = false; // the doors move inside the mesh; the renderer has no bounds to follow

  function writeDoor(box) {
    const { position } = mesh.geometry.attributes;
    const leaf = doorLeafVertices(box, openness.get(box) ?? 0).position;
    position.array.set(leaf, (mesh.geometry.userData.leafFirst + (box - 1) * LEAF_VERTICES) * 3);
    position.needsUpdate = true;
  }

  return {
    mesh,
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
      for (const box of openness.keys()) writeDoor(box);
    },
  };
}
