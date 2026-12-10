// The yard in front of the entrance as one three.js mesh (STA-028).
//
//   buildOutdoorGeometry(level)   a BufferGeometry (position + color) of outdoorGeometry(level)
//
// The shape and the colours are in outdoor-plan.js (pure, tested). The mesh uses the unlit
// vertex-colour material of the stable ('lamps'), so that it needs no shader program of its own:
// the light is baked into the colours.
import * as THREE from 'three';
import { outdoorGeometry } from './outdoor-plan.js';

/** The geometry of the yard on `level` (a new object each time; the caller releases it). */
export function buildOutdoorGeometry(level) {
  const plan = outdoorGeometry(level);
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(Float32Array.from(plan.position), 3));
  geometry.setAttribute('color', new THREE.BufferAttribute(Float32Array.from(plan.color), 3));
  return geometry;
}
