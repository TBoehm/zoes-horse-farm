import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { sceneStats } from '../../../../tests/support/scene-stats.js';
import { visibleTriangles } from './visible-triangles.js';

describe('the visible triangles (STA-033a)', () => {
  const build = () => {
    const root = new THREE.Group();
    root.add(new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial())); // 12
    const hidden = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial());
    hidden.visible = false;
    root.add(hidden);
    const instanced = new THREE.InstancedMesh(
      new THREE.PlaneGeometry(1, 1), // 2 each
      new THREE.MeshBasicMaterial(),
      5,
    );
    instanced.count = 3;
    root.add(instanced);
    const partial = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial());
    partial.geometry.setDrawRange(0, 9); // 3
    root.add(partial);
    root.add(new THREE.Sprite(new THREE.SpriteMaterial()));
    return root;
  };

  it('counts the visible meshes, the instances, the draw range and the sprites', () => {
    expect(visibleTriangles(build())).toBe(12 + 6 + 3 + 2);
  });

  it('counts what sceneStats of the tests counts', () => {
    const root = build();
    expect(visibleTriangles(root)).toBe(sceneStats(root).triangles);
  });

  it('leaves out an object that is hidden together with its children', () => {
    const root = build();
    const group = new THREE.Group();
    group.add(new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial()));
    root.add(group);
    const before = visibleTriangles(root);
    group.visible = false;
    expect(visibleTriangles(root)).toBe(before - 12);
  });
});
