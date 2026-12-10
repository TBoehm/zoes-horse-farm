// The lead rope as one dynamic band (STA-028), like the reins of the horse: a thin tube of four
// sides along the curve of lead-rope.js, one draw call, at most 200 triangles, dark blue.
import * as THREE from 'three';
import { releaseNow } from '../resilience.js';
import { ROPE_POINTS } from './lead-rope.js';

export const ROPE_SEGMENTS = ROPE_POINTS - 1;
const SIDES = 4;
const RADIUS = 0.011;
/** The colour of the rope (sRGB): dark blue. */
export const ROPE_COLOR = 0x1a2f7a;

/** Triangles of the rope: two per side and segment. */
export const ROPE_TRIANGLES = ROPE_SEGMENTS * SIDES * 2;

export function createRopeMesh({ material = null } = {}) {
  const verts = ROPE_POINTS * SIDES;
  const pos = new Float32Array(verts * 3);
  const col = new Float32Array(verts * 3);
  const c = new THREE.Color(ROPE_COLOR);
  for (let i = 0; i < verts; i += 1) col.set([c.r, c.g, c.b], i * 3);
  const index = [];
  for (let i = 0; i < ROPE_SEGMENTS; i += 1) {
    for (let j = 0; j < SIDES; j += 1) {
      const a = i * SIDES + j;
      const b = i * SIDES + ((j + 1) % SIDES);
      index.push(a, a + SIDES, b, b, a + SIDES, b + SIDES);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage));
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  // present from the start (setCurve fills it): without a normal the renderer would build a
  // shader program of its own for the rope when it is compiled with the scene
  geo.setAttribute(
    'normal',
    new THREE.BufferAttribute(new Float32Array(verts * 3), 3).setUsage(THREE.DynamicDrawUsage),
  );
  geo.setIndex(index);
  const mesh = new THREE.Mesh(
    geo,
    material ?? new THREE.MeshLambertMaterial({ vertexColors: true }),
  );
  mesh.name = 'stable-rope';
  mesh.frustumCulled = false;
  mesh.visible = false;
  const tan = new THREE.Vector3();
  const n1 = new THREE.Vector3();
  const n2 = new THREE.Vector3();
  const up = new THREE.Vector3(0, 1, 0);
  const a = new THREE.Vector3();
  const b = new THREE.Vector3();

  return {
    mesh,
    /** Writes the tube along `points` (ROPE_POINTS of { x, y, z }). */
    setCurve(points) {
      for (let i = 0; i < ROPE_POINTS; i += 1) {
        const p = points[i];
        const before = points[Math.max(0, i - 1)];
        const after = points[Math.min(ROPE_POINTS - 1, i + 1)];
        a.set(before.x, before.y, before.z);
        b.set(after.x, after.y, after.z);
        tan.subVectors(b, a);
        if (tan.lengthSq() < 1e-10) tan.set(0, 0, 1);
        tan.normalize();
        n1.crossVectors(tan, up);
        if (n1.lengthSq() < 1e-6) n1.set(1, 0, 0);
        n1.normalize();
        n2.crossVectors(n1, tan).normalize();
        for (let j = 0; j < SIDES; j += 1) {
          const ang = (j / SIDES) * Math.PI * 2;
          const k = (i * SIDES + j) * 3;
          pos[k] = p.x + (n1.x * Math.cos(ang) + n2.x * Math.sin(ang)) * RADIUS;
          pos[k + 1] = p.y + (n1.y * Math.cos(ang) + n2.y * Math.sin(ang)) * RADIUS;
          pos[k + 2] = p.z + (n1.z * Math.cos(ang) + n2.z * Math.sin(ang)) * RADIUS;
        }
      }
      geo.attributes.position.needsUpdate = true;
      geo.computeVertexNormals();
    },
    setVisible(on) {
      mesh.visible = on;
    },
    dispose(release = releaseNow) {
      release(geo);
      mesh.removeFromParent();
    },
  };
}
