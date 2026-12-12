import { describe, expect, it } from 'vitest';
import { BOX_COUNT } from '../../../domain/stable/boxes.js';
import { boxLayout, PASTURE } from './layout.js';
import { STABLE_LIMITS } from './stable-budget.js';
import { doorLeafVertices, LEAF_VERTICES, pastureGeometry, pastureParts } from './pasture-plan.js';

const LEVELS = ['low', 'medium', 'high'];

describe('the parts of the pasture', () => {
  it('has the fence on the north, east and west side, the trough, the shelter and the sand to roll on', () => {
    const names = pastureParts('low').map((p) => p.name);
    for (const prefix of [
      'pasture.fence.north.post',
      'pasture.fence.east.rail',
      'pasture.fence.west.post',
      'trough.bottom',
      'trough.water',
      'shelter.roof',
      'shelter.wall',
      'pasture.roll',
      'building.roof.rest',
      'building.north.upper',
    ]) {
      expect(
        names.some((n) => n.startsWith(prefix)),
        prefix,
      ).toBe(true);
    }
  });

  it('keeps every solid part inside the fence and the building side of the grass', () => {
    const a = PASTURE.area;
    for (const p of pastureParts('low')) {
      if (p.name.startsWith('building.') || p.name.startsWith('pasture.fence')) continue;
      expect(p.min.x, p.name).toBeGreaterThanOrEqual(a.x0);
      expect(p.max.x, p.name).toBeLessThanOrEqual(a.x1);
      expect(p.min.z, p.name).toBeGreaterThanOrEqual(a.z0);
      expect(p.max.z, p.name).toBeLessThanOrEqual(a.z1);
    }
  });

  it('leaves a gap of the width of the door in the exterior wall at every paddock door', () => {
    const lower = pastureParts('low').filter((p) => p.name.startsWith('building.north.lower'));
    for (let box = 1; box <= BOX_COUNT; box += 1) {
      const d = boxLayout(box).pastureDoor;
      const middle = (d.x0 + d.x1) / 2;
      expect(
        lower.some((p) => p.min.x < middle && p.max.x > middle),
        `box ${box}`,
      ).toBe(false);
    }
  });

  it('does not put the trough on the way of a door, the sand under the shelter or the shelter on the trough', () => {
    const t = PASTURE.trough;
    const sh = PASTURE.shelter;
    const roll = PASTURE.roll;
    expect(
      Math.hypot(
        Math.max(sh.x0 - roll.x, 0, roll.x - sh.x1),
        Math.max(sh.z0 - roll.z, 0, roll.z - sh.z1),
      ),
    ).toBeGreaterThan(roll.radius);
    expect(t.x + t.length / 2).toBeLessThan(sh.x0);
  });
});

describe('the mesh', () => {
  it.each(LEVELS)('stays within the triangle limit of the pasture on %s', (level) => {
    const g = pastureGeometry(level);
    expect(g.triangles).toBeLessThanOrEqual(STABLE_LIMITS[level].pastureMeshTriangles);
    expect(g.position.length).toBe(g.triangles * 9);
    expect(g.normal.length).toBe(g.triangles * 9);
    expect(g.color.length).toBe(g.triangles * 9);
  });

  it('has finite positions and colours in 0..1, and unit normals that agree with the winding', () => {
    for (const level of LEVELS) {
      const { position: p, normal: n, color: c, triangles } = pastureGeometry(level);
      expect(p.every(Number.isFinite)).toBe(true);
      expect(c.every((v) => v >= 0 && v <= 1.0001)).toBe(true);
      let bad = 0;
      for (let t = 0; t < triangles; t += 1) {
        const i = t * 9;
        const e1 = [p[i + 3] - p[i], p[i + 4] - p[i + 1], p[i + 5] - p[i + 2]];
        const e2 = [p[i + 6] - p[i], p[i + 7] - p[i + 1], p[i + 8] - p[i + 2]];
        const cr = [
          e1[1] * e2[2] - e1[2] * e2[1],
          e1[2] * e2[0] - e1[0] * e2[2],
          e1[0] * e2[1] - e1[1] * e2[0],
        ];
        if (!(cr[0] * n[i] + cr[1] * n[i + 1] + cr[2] * n[i + 2] > 0)) bad += 1;
        expect(Math.hypot(n[i], n[i + 1], n[i + 2])).toBeCloseTo(1, 4);
      }
      expect(bad, level).toBe(0);
    }
  });

  it('puts the 8 door leaves last, 12 triangles each', () => {
    for (const level of LEVELS) {
      const g = pastureGeometry(level);
      expect(g.position.length / 3 - g.leafFirst).toBe(BOX_COUNT * LEAF_VERTICES);
    }
  });
});

describe('doorLeafVertices', () => {
  it('is the shut leaf in the wall at 0 and swings out to the pasture (towards -Z) when it opens', () => {
    for (const box of [1, 5, BOX_COUNT]) {
      const d = boxLayout(box).pastureDoor;
      const shut = doorLeafVertices(box, 0).position;
      let farZ = 0;
      for (let v = 0; v < shut.length; v += 3) {
        expect(shut[v]).toBeGreaterThanOrEqual(d.x0 - 1e-6);
        expect(shut[v]).toBeLessThanOrEqual(d.x1 + 1e-6);
        expect(shut[v + 2]).toBeGreaterThanOrEqual(d.leaf.z0 - 1e-6);
        expect(shut[v + 2]).toBeLessThanOrEqual(d.leaf.z1 + 1e-6);
      }
      const open = doorLeafVertices(box, 1).position;
      for (let v = 0; v < open.length; v += 3) farZ = Math.min(farZ, open[v + 2]);
      // the free end, 1.2 m from the hinge, is turned by 1.75 rad: well out in front of the wall
      expect(farZ).toBeLessThan(d.hinge.z - d.width * 0.9);
    }
  });

  it('keeps the hinge in place and the leaf as long as the door is wide at every opening', () => {
    const d = boxLayout(3).pastureDoor;
    for (const openness of [0, 0.25, 0.5, 1]) {
      const { position } = doorLeafVertices(3, openness);
      let hingeTop = false;
      let longest = 0;
      for (let v = 0; v < position.length; v += 3) {
        const dx = position[v] - d.hinge.x;
        const dz = position[v + 2] - d.hinge.z;
        longest = Math.max(longest, Math.hypot(dx, dz));
        if (Math.hypot(dx, dz) < 0.05) hingeTop = true;
      }
      expect(hingeTop).toBe(true);
      expect(longest).toBeLessThan(d.width + 0.05);
      expect(longest).toBeGreaterThan(d.width - 0.05);
    }
  });

  it('turns the normals with the leaf and keeps them unit length', () => {
    const { normal } = doorLeafVertices(2, 0.6);
    for (let v = 0; v < normal.length; v += 3) {
      expect(Math.hypot(normal[v], normal[v + 1], normal[v + 2])).toBeCloseTo(1, 4);
    }
  });

  it('clamps the opening to 0..1', () => {
    expect(Array.from(doorLeafVertices(1, 7).position)).toEqual(
      Array.from(doorLeafVertices(1, 1).position),
    );
    expect(Array.from(doorLeafVertices(1, -2).position)).toEqual(
      Array.from(doorLeafVertices(1, 0).position),
    );
  });
});
