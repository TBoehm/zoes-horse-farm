import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { bakeSkinnedGeometry } from './calm-geometry.js';
import { createHorse } from './index.js';

const TROT = { gait: 'trot', speed: 3.2, turnRate: 0, y: 0 };

function makeHorse() {
  const horse = createHorse({ quality: 'low', rider: false, tack: false });
  const mesh = horse.object.getObjectByName('horse-body');
  return { horse, mesh };
}

/** Skin matrix of vertex i by the formula of the three.js shader. */
function skinMatrixOf(mesh, i) {
  const { skinIndex, skinWeight } = mesh.geometry.attributes;
  const skeleton = mesh.skeleton;
  const sum = new THREE.Matrix4().set(0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0);
  const m = new THREE.Matrix4();
  for (let k = 0; k < 4; k++) {
    const w = skinWeight.getComponent(i, k);
    if (w === 0) continue;
    const bone = skeleton.bones[skinIndex.getComponent(i, k)];
    m.multiplyMatrices(bone.matrixWorld, skeleton.boneInverses[skinIndex.getComponent(i, k)]);
    m.multiplyScalar(w);
    for (let e = 0; e < 16; e++) sum.elements[e] += m.elements[e];
  }
  return new THREE.Matrix4().copy(mesh.bindMatrixInverse).multiply(sum).multiply(mesh.bindMatrix);
}

describe('bakeSkinnedGeometry', () => {
  it('gives the template back in the rest pose', () => {
    const { horse, mesh } = makeHorse();
    horse.object.updateMatrixWorld(true);
    const baked = bakeSkinnedGeometry(mesh.geometry, mesh);
    for (const name of ['position', 'normal']) {
      const a = baked.attributes[name].array;
      const b = mesh.geometry.attributes[name].array;
      expect(a.length).toBe(b.length);
      for (let i = 0; i < a.length; i++) expect(Math.abs(a[i] - b[i])).toBeLessThan(1e-5);
    }
    baked.dispose();
    horse.dispose();
  });

  it('puts every vertex where the skinned mesh draws it (trot, moved and turned object)', () => {
    const { horse, mesh } = makeHorse();
    for (let i = 0; i < 180; i++) horse.update(1 / 60, TROT);
    horse.object.position.set(7, 0.4, -3);
    horse.object.rotation.y = 1.1;
    horse.object.updateMatrixWorld(true);
    const baked = bakeSkinnedGeometry(mesh.geometry, mesh);
    const target = new THREE.Vector3();
    const p = new THREE.Vector3();
    const count = baked.attributes.position.count;
    expect(count).toBe(mesh.geometry.attributes.position.count);
    let worst = 0;
    for (let i = 0; i < count; i++) {
      mesh.getVertexPosition(i, target);
      p.fromBufferAttribute(baked.attributes.position, i);
      worst = Math.max(worst, p.distanceTo(target));
    }
    expect(worst).toBeLessThan(1e-5);
    baked.dispose();
    horse.dispose();
  });

  it('transforms the normals by the skin matrix without normalising them', () => {
    const { horse, mesh } = makeHorse();
    for (let i = 0; i < 120; i++) horse.update(1 / 60, TROT);
    horse.object.position.set(-2, 0, 5);
    horse.object.rotation.y = -0.7;
    horse.object.updateMatrixWorld(true);
    const baked = bakeSkinnedGeometry(mesh.geometry, mesh);
    const count = baked.attributes.position.count;
    const n = new THREE.Vector4();
    const got = new THREE.Vector3();
    for (let i = 0; i < count; i += 37) {
      n.set(...new THREE.Vector3().fromBufferAttribute(mesh.geometry.attributes.normal, i), 0);
      n.applyMatrix4(skinMatrixOf(mesh, i));
      got.fromBufferAttribute(baked.attributes.normal, i);
      expect(got.distanceTo(new THREE.Vector3(n.x, n.y, n.z))).toBeLessThan(1e-5);
    }
    baked.dispose();
    horse.dispose();
  });

  it('drops the skin attributes and copies the others into their own buffers', () => {
    const { horse, mesh } = makeHorse();
    horse.object.updateMatrixWorld(true);
    const template = mesh.geometry;
    const baked = bakeSkinnedGeometry(template, mesh);
    expect(baked.attributes.skinIndex).toBeUndefined();
    expect(baked.attributes.skinWeight).toBeUndefined();
    for (const name of ['aRest', 'aMat', 'aFace']) {
      const a = baked.attributes[name];
      const b = template.attributes[name];
      expect(a).toBeDefined();
      expect(a).not.toBe(b);
      expect(a.array).not.toBe(b.array);
      expect(Array.from(a.array)).toEqual(Array.from(b.array));
      expect(a.itemSize).toBe(b.itemSize);
    }
    expect(baked.index).not.toBe(template.index);
    expect(baked.index.array).not.toBe(template.index.array);
    expect(Array.from(baked.index.array)).toEqual(Array.from(template.index.array));
    expect(Object.keys(baked.attributes).sort()).toEqual(
      Object.keys(template.attributes)
        .filter((k) => k !== 'skinIndex' && k !== 'skinWeight')
        .sort(),
    );
    baked.dispose();
    horse.dispose();
  });

  it('leaves the template unchanged', () => {
    const { horse, mesh } = makeHorse();
    for (let i = 0; i < 60; i++) horse.update(1 / 60, TROT);
    horse.object.updateMatrixWorld(true);
    const before = {
      position: Array.from(mesh.geometry.attributes.position.array),
      normal: Array.from(mesh.geometry.attributes.normal.array),
      skinIndex: Array.from(mesh.geometry.attributes.skinIndex.array),
      skinWeight: Array.from(mesh.geometry.attributes.skinWeight.array),
    };
    bakeSkinnedGeometry(mesh.geometry, mesh).dispose();
    for (const name of Object.keys(before)) {
      expect(Array.from(mesh.geometry.attributes[name].array)).toEqual(before[name]);
    }
    horse.dispose();
  });

  it('computes a bounding sphere that contains every vertex', () => {
    const { horse, mesh } = makeHorse();
    for (let i = 0; i < 90; i++) horse.update(1 / 60, TROT);
    horse.object.updateMatrixWorld(true);
    const baked = bakeSkinnedGeometry(mesh.geometry, mesh);
    const sphere = baked.boundingSphere;
    expect(sphere).not.toBeNull();
    const p = new THREE.Vector3();
    for (let i = 0; i < baked.attributes.position.count; i++) {
      p.fromBufferAttribute(baked.attributes.position, i);
      expect(sphere.distanceToPoint(p)).toBeLessThan(1e-4);
    }
    baked.dispose();
    horse.dispose();
  });
});
