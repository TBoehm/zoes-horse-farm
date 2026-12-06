// Bakes one pose of a skinned mesh into a static geometry (STA-005): the calm horse draws this
// instead of the skinned body, so it needs no bones, no bone texture and no skinning per frame.
import * as THREE from 'three';

const SKIN_ATTRIBUTES = ['skinIndex', 'skinWeight'];

/**
 * A new geometry with every vertex placed as the skinned `mesh` draws it now: position
 * S · (p, 1) and normal S · (n, 0) (not normalised, as the shader of three.js does it) with
 * S = bindMatrixInverse · Σ wᵢ · (bone.matrixWorld · boneInverse) · bindMatrix per vertex. The
 * world matrices of the bones and the mesh must be current (call `object.updateMatrixWorld(true)`
 * first). All attributes except the skin attributes and the index are copied, the bounding sphere
 * is computed; `geometry` and `mesh` stay unchanged.
 */
export function bakeSkinnedGeometry(geometry, mesh) {
  const { skeleton, bindMatrix, bindMatrixInverse } = mesh;
  const { position, normal, skinIndex, skinWeight } = geometry.attributes;
  const count = position.count;

  // bone matrices (bone.matrixWorld · boneInverse) once, then per vertex the weighted sum
  const boneMatrices = skeleton.bones.map((bone, i) =>
    new THREE.Matrix4().multiplyMatrices(bone.matrixWorld, skeleton.boneInverses[i]),
  );
  const sum = new THREE.Matrix4();
  const skin = new THREE.Matrix4();
  const p = new THREE.Vector3();
  const n = new THREE.Vector3();
  const outPosition = new Float32Array(count * 3);
  const outNormal = new Float32Array(count * 3);

  for (let i = 0; i < count; i++) {
    sum.set(0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0);
    for (let k = 0; k < 4; k++) {
      const w = skinWeight.getComponent(i, k);
      if (w === 0) continue;
      const b = boneMatrices[skinIndex.getComponent(i, k)].elements;
      for (let j = 0; j < 16; j++) sum.elements[j] += b[j] * w;
    }
    skin.multiplyMatrices(bindMatrixInverse, sum).multiply(bindMatrix);
    p.fromBufferAttribute(position, i).applyMatrix4(skin);
    outPosition.set([p.x, p.y, p.z], i * 3);
    // direction (w = 0): the matrix without its translation, not normalised
    n.fromBufferAttribute(normal, i);
    const e = skin.elements;
    outNormal[i * 3] = e[0] * n.x + e[4] * n.y + e[8] * n.z;
    outNormal[i * 3 + 1] = e[1] * n.x + e[5] * n.y + e[9] * n.z;
    outNormal[i * 3 + 2] = e[2] * n.x + e[6] * n.y + e[10] * n.z;
  }

  const baked = new THREE.BufferGeometry();
  baked.setAttribute('position', new THREE.BufferAttribute(outPosition, 3));
  baked.setAttribute('normal', new THREE.BufferAttribute(outNormal, 3));
  for (const [name, attribute] of Object.entries(geometry.attributes)) {
    if (name === 'position' || name === 'normal' || SKIN_ATTRIBUTES.includes(name)) continue;
    baked.setAttribute(name, attribute.clone());
  }
  if (geometry.index) baked.setIndex(geometry.index.clone());
  baked.computeBoundingSphere();
  return baked;
}
