// The yard in front of the entrance as one three.js mesh (STA-028).
//
//   buildOutdoorGeometry(level)   a BufferGeometry (position + color + normal) of outdoorGeometry(level)
//
// The shape and the colours are in outdoor-plan.js (pure, tested). The mesh uses the unlit
// vertex-colour material of the stable ('lamps'), so that it needs no shader program of its own:
// the light is baked into the colours.
import * as THREE from 'three';
import { outdoorGeometry } from './outdoor-plan.js';

/**
 * The geometry of the yard on `level` (a new object each time; the caller releases it); `portion`
 * is the kind of feed that lies in the trough of the feeding place, or null (STA-032b).
 */
export function buildOutdoorGeometry(level, portion = null) {
  const plan = outdoorGeometry(level, { portion });
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(Float32Array.from(plan.position), 3));
  geometry.setAttribute('color', new THREE.BufferAttribute(Float32Array.from(plan.color), 3));
  // The unlit material ignores it, but a geometry without a normal makes the renderer build a
  // shader program of its own for the yard: this one is shared with the lamps (programs budget).
  const count = plan.position.length / 3;
  const up = new Int8Array(count * 3);
  for (let i = 0; i < count; i += 1) up[i * 3 + 1] = 127;
  geometry.setAttribute('normal', new THREE.BufferAttribute(up, 3, true));
  return geometry;
}
