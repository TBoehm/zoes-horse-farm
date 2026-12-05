import { describe, expect, it } from 'vitest';
import { blendSeamNormals } from './seam-normals.js';

describe('blendSeamNormals', () => {
  // one anchor vertex at the origin facing up, targets facing sideways at different distances
  const pos = new Float32Array([0, 0, 0, 0.01, 0, 0, 0.05, 0, 0, 0.5, 0, 0]);
  const make = () => new Float32Array([0, 1, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0]);

  it('turns a target vertex at the anchor fully towards the anchor normal', () => {
    const n = make();
    blendSeamNormals(pos, n, [1], [0], { near: 0.02, far: 0.1 });
    expect([n[3], n[4], n[5]]).toEqual([0, 1, 0]);
  });

  it('blends a target vertex between near and far by distance and keeps unit length', () => {
    const n = make();
    blendSeamNormals(pos, n, [2], [0], { near: 0.02, far: 0.1 });
    expect(n[6]).toBeGreaterThan(0.1);
    expect(n[7]).toBeGreaterThan(0.1);
    expect(Math.hypot(n[6], n[7], n[8])).toBeCloseTo(1, 5);
  });

  it('leaves targets beyond far and the anchors themselves untouched', () => {
    const n = make();
    blendSeamNormals(pos, n, [3], [0], { near: 0.02, far: 0.1 });
    expect([n[9], n[10], n[11]]).toEqual([1, 0, 0]);
    expect([n[0], n[1], n[2]]).toEqual([0, 1, 0]);
  });

  it('scales the effect with the per-vertex fade', () => {
    const n = make();
    blendSeamNormals(pos, n, [1], [0], { near: 0.02, far: 0.1, fade: () => 0 });
    expect([n[3], n[4], n[5]]).toEqual([1, 0, 0]);
  });

  it('uses the nearest anchor', () => {
    const p = new Float32Array([0, 0, 0, 1, 0, 0, 0.9, 0, 0]);
    const n = new Float32Array([0, 1, 0, 0, 0, 1, 1, 0, 0]);
    blendSeamNormals(p, n, [2], [0, 1], { near: 0.2, far: 0.3 });
    expect(n[8]).toBeGreaterThan(0.5); // pulled towards +z of the anchor at x = 1
  });
});
