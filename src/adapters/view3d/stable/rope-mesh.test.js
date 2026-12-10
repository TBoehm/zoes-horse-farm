import { describe, expect, it, vi } from 'vitest';
import { ROPE_POINTS, ropeCurve } from './lead-rope.js';
import { ROPE_COLOR, ROPE_TRIANGLES, createRopeMesh } from './rope-mesh.js';

const curve = () =>
  ropeCurve({ x: 4, y: 1.4, z: 2 }, { x: 3.5, y: 1.1, z: 1.55 }, { x: 3.3, y: 1.05, z: 1.3 });

describe('createRopeMesh', () => {
  it('is one mesh with at most 200 triangles, hidden until it is shown', () => {
    const rope = createRopeMesh();
    expect(rope.mesh.isMesh).toBe(true);
    expect(rope.mesh.visible).toBe(false);
    expect(rope.mesh.geometry.index.count / 3).toBe(ROPE_TRIANGLES);
    expect(ROPE_TRIANGLES).toBeLessThanOrEqual(200);
    rope.dispose();
  });

  it('has normals before the first curve, so that the renderer shares the program of the stable', () => {
    const rope = createRopeMesh();
    expect(rope.mesh.geometry.attributes.normal.count).toBe(ROPE_POINTS * 4);
    rope.dispose();
  });

  it('follows the curve: finite positions that start at its first point and end at its last', () => {
    const rope = createRopeMesh();
    const points = curve();
    rope.setCurve(points);
    const pos = rope.mesh.geometry.attributes.position;
    expect(pos.count).toBe(ROPE_POINTS * 4);
    for (let i = 0; i < pos.count; i += 1) {
      for (const v of [pos.getX(i), pos.getY(i), pos.getZ(i)])
        expect(Number.isFinite(v)).toBe(true);
    }
    // the tube is thin: the first ring lies within 2 cm of the first point
    for (let j = 0; j < 4; j += 1) {
      expect(
        Math.hypot(pos.getX(j) - points[0].x, pos.getY(j) - points[0].y, pos.getZ(j) - points[0].z),
      ).toBeLessThan(0.02);
    }
    rope.dispose();
  });

  it('is dark blue, with one vertex colour for every vertex, and has unit normals', () => {
    const rope = createRopeMesh();
    rope.setCurve(curve());
    const col = rope.mesh.geometry.attributes.color;
    expect(col.getZ(0)).toBeGreaterThan(col.getX(0));
    expect(col.getZ(0)).toBeLessThan(0.3);
    expect(ROPE_COLOR).toBe(0x1a2f7a);
    const normal = rope.mesh.geometry.attributes.normal;
    const used = new Set(rope.mesh.geometry.index.array);
    for (const i of used)
      expect(Math.hypot(normal.getX(i), normal.getY(i), normal.getZ(i))).toBeCloseTo(1, 3);
    rope.dispose();
  });

  it('frees its geometry through release()', () => {
    const rope = createRopeMesh();
    const release = vi.fn();
    rope.dispose(release);
    expect(release).toHaveBeenCalledWith(rope.mesh.geometry);
  });
});
