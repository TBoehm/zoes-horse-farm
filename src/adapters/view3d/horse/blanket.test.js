// The blanket geometry (STA-010): grid and triangle counts, bones, colours, and how it sits on the
// horse and the pony in the rest pose (nothing pokes through, neck, head, legs, mane and tail free).
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { BLANKET } from './care-look.js';
import { BLANKET_FIT, BLANKET_GRID, blanketEdges, buildBlanketGeometry } from './blanket.js';
import { buffers, underBlanket, measureFit, vertexFamilies } from './blanket-check.js';
import { buildBodyGeometry } from './geometry.js';
import { PROFILES } from './profile.js';
import { createSkeletonBones } from './skeleton.js';

const LEVELS = ['low', 'medium', 'high'];
const SIZES = ['horse', 'pony'];

const linear = (srgb) => {
  const c = new THREE.Color().setRGB(...srgb, THREE.SRGBColorSpace);
  return [c.r, c.g, c.b];
};

function build(size, level) {
  const profile = PROFILES[size];
  const skeleton = createSkeletonBones(profile);
  const names = skeleton.list.map((bone) => bone.name);
  return {
    names,
    profile,
    body: buildBodyGeometry(skeleton.index, level, profile),
    blanket: buildBlanketGeometry(skeleton.index, level, profile),
  };
}

describe('blanket geometry', () => {
  it('has the grids of the three levels and the triangles that follow from them', () => {
    expect(BLANKET_GRID).toEqual({ low: [12, 14], medium: [14, 22], high: [22, 32] });
    const triangles = {};
    for (const level of LEVELS) {
      const { blanket } = build('horse', level);
      const [rows, columns] = BLANKET_GRID[level];
      // outer and inner surface of every cell and the two edges, all around the barrel
      expect(blanket.index.count / 3).toBe(4 * rows * columns + 4 * columns);
      expect(blanket.attributes.position.count).toBe(2 * (rows + 1) * columns);
      triangles[level] = blanket.index.count / 3;
    }
    expect(triangles.low).toBeLessThan(triangles.medium);
    expect(triangles.medium).toBeLessThan(triangles.high);
    // the allowance of the stable (STA-012): 1000 / 2500 / 5200 triangles
    expect(triangles.low).toBeLessThanOrEqual(1000);
    expect(triangles.medium).toBeLessThanOrEqual(2500);
    expect(triangles.high).toBeLessThanOrEqual(5200);
  });

  it('is the same for the pony in counts, and placed in its space', () => {
    for (const level of LEVELS) {
      const horse = build('horse', level).blanket;
      const pony = build('pony', level).blanket;
      expect(pony.index.count).toBe(horse.index.count);
      expect(pony.attributes.position.count).toBe(horse.attributes.position.count);
      expect(pony.attributes.position.array).not.toEqual(horse.attributes.position.array);
    }
  });

  it('has skin weights of the torso that add up to 1, and vertex colours of the cloth', () => {
    const { blanket, names } = build('horse', 'medium');
    const { skinIndex, skinWeight, color } = blanket.attributes;
    // the bones that carry the torso loft of the body: the blanket has no others
    const body = build('horse', 'medium');
    const trunkVertices = vertexFamilies(body.body, body.names, 'medium');
    const trunkBones = new Set();
    const bodySkin = body.body.attributes;
    for (let i = 0; i < trunkVertices.length; i++) {
      if (trunkVertices[i] !== 'trunk') continue;
      for (let k = 0; k < 4; k++) {
        if (bodySkin.skinWeight.getComponent(i, k) > 0) {
          trunkBones.add(names[bodySkin.skinIndex.getComponent(i, k)]);
        }
      }
    }
    expect(trunkBones.has('spineFront')).toBe(true);
    expect(trunkBones.has('spineRear')).toBe(true);
    const used = new Set();
    for (let i = 0; i < skinWeight.count; i++) {
      let sum = 0;
      for (let k = 0; k < 4; k++) {
        const weight = skinWeight.getComponent(i, k);
        sum += weight;
        if (weight > 0) used.add(names[skinIndex.getComponent(i, k)]);
      }
      expect(sum).toBeCloseTo(1, 5);
    }
    for (const bone of used) expect(trunkBones.has(bone), bone).toBe(true);
    expect(used.size).toBeGreaterThan(3);
    const bodyColour = linear(BLANKET.body);
    const trimColour = linear(BLANKET.trim);
    let trim = 0;
    for (let i = 0; i < color.count; i++) {
      const c = [0, 1, 2].map((k) => color.getComponent(i, k));
      const isBody = c.every((v, k) => Math.abs(v - bodyColour[k]) < 1e-5);
      const isTrim = c.every((v, k) => Math.abs(v - trimColour[k]) < 1e-5);
      expect(isBody || isTrim).toBe(true);
      if (isTrim) trim += 1;
    }
    expect(trim).toBeGreaterThan(0);
    expect(trim).toBeLessThan(color.count / 2);
    expect(blanket.attributes.aRest).toBeUndefined(); // vertex colours only, no coat pattern
  });

  it('has a clean border of trim on every level: the colour changes within a centimetre', () => {
    for (const level of LEVELS) {
      const { blanket } = build('horse', level);
      const [rows, columns] = BLANKET_GRID[level];
      const { position, color } = blanket.attributes;
      const trim = linear(BLANKET.trim);
      const isTrim = (v) =>
        [0, 1, 2].every((k) => Math.abs(color.getComponent(v, k) - trim[k]) < 1e-5);
      // the vertices are made row by row, outer and inner vertex of each point of the grid
      const outer = (row, column) => 2 * (row * columns + column);
      for (let column = 0; column < columns; column++) {
        for (const [last, first] of [
          [1, 2],
          [rows - 1, rows - 2],
        ]) {
          expect(isTrim(outer(last, column))).toBe(true);
          expect(isTrim(outer(first, column))).toBe(false);
          const a = new THREE.Vector3().fromBufferAttribute(position, outer(last, column));
          const b = new THREE.Vector3().fromBufferAttribute(position, outer(first, column));
          expect(a.distanceTo(b)).toBeLessThan(0.012);
        }
      }
    }
  });

  it('covers the shoulder at the side and a belly strip between the legs', () => {
    // the side (sin a = 0): the edge lies over the shoulder blade, far in front of the girth (z 0.26..0.42)
    expect(blanketEdges(0).front).toBeGreaterThanOrEqual(0.7);
    // the belly (sin a = -1): the walk of the legs (5 mm clearance, blanket-fit.test.js) limits the strip
    const belly = blanketEdges(-Math.PI / 2);
    expect(belly.front).toBeGreaterThanOrEqual(0.15);
    expect(belly.rear).toBeLessThanOrEqual(-0.1);
    expect(belly.front - belly.rear).toBeGreaterThanOrEqual(0.25);
    // the top (sin a = 1): the front edge ends at the withers, behind the mane
    expect(blanketEdges(Math.PI / 2).front).toBeLessThanOrEqual(0.4);
  });

  it('ends in front of the tail root and behind the neck: the edges stay on the barrel', () => {
    for (let a = 0; a < Math.PI * 2; a += 0.1) {
      const { front, rear } = blanketEdges(a);
      expect(front).toBeLessThan(0.9);
      expect(rear).toBeGreaterThan(-0.78);
      expect(front - rear).toBeGreaterThan(0.25);
    }
  });

  for (const size of SIZES) {
    for (const level of LEVELS) {
      it(`fits the ${size} on ${level}: nothing pokes through, the free parts stay free`, () => {
        const { names, body, blanket } = build(size, level);
        const result = measureFit({
          body: buffers(body),
          blanket: buffers(blanket),
          rest: body.attributes.aRest.array,
          families: vertexFamilies(body, names, level),
          outsideMargin: 0, // at rest nothing pokes through up to the edge itself
        });
        const { covered, free } = result;
        expect(covered.count).toBeGreaterThan(60);
        // every covered vertex meets the inside of the blanket, 5 mm to 5 cm away
        expect(covered.missing).toBe(0);
        expect(covered.outside).toBe(0);
        expect(covered.minT).toBeGreaterThanOrEqual(0.005);
        expect(covered.maxT).toBeLessThanOrEqual(0.05);
        expect(BLANKET_FIT.inset).toBeGreaterThanOrEqual(0.012);
        // neck, head, legs, hooves, mane and tail: no hit within 4 cm along the normal
        expect(free.count).toBeGreaterThan(500);
        expect(free.nearest, `nearest ${free.family}`).toBe(Infinity);
      }, 60000);
    }
  }

  describe('the fit check', () => {
    const { names, body, blanket } = build('horse', 'high');
    const families = vertexFamilies(body, names, 'high');
    const rest = body.attributes.aRest.array;
    const measure = (position) =>
      measureFit({
        body: { ...buffers(body), position },
        blanket: buffers(blanket),
        rest,
        families,
      }).covered;

    it('finds nothing wrong with the geometry as it is', () => {
      expect(measure(body.attributes.position.array).outside).toBe(0);
    });

    it('sees a torso vertex that has pushed out through the cloth, normal pointing away', () => {
      const position = body.attributes.position.array.slice();
      const normal = body.attributes.normal.array;
      let moved = 0;
      for (let i = 0; i < families.length && moved < 3; i++) {
        if (families[i] !== 'trunk' || Math.abs(rest[i * 3 + 2]) > 0.1 || rest[i * 3 + 1] < 1.3) {
          continue;
        }
        for (let k = 0; k < 3; k++) position[i * 3 + k] += normal[i * 3 + k] * 0.05;
        moved += 1;
      }
      expect(moved).toBe(3);
      expect(measure(position).outside).toBeGreaterThanOrEqual(3);
    });

    it('sees a shoulder or haunch vertex that lies beyond the torso and out of the cloth', () => {
      const position = body.attributes.position.array.slice();
      let moved = 0;
      for (let i = 0; i < families.length && moved < 2; i++) {
        if (families[i] !== 'upper') continue;
        const p = [rest[i * 3], rest[i * 3 + 1], rest[i * 3 + 2]];
        if (!underBlanket(p) || Math.hypot(p[0], p[1] - 1.15) < 0.15) continue;
        // out of the cloth along the radius of the barrel
        const length = Math.hypot(p[0], p[1] - 1.15);
        position[i * 3] += (p[0] / length) * 0.6;
        position[i * 3 + 1] += ((p[1] - 1.15) / length) * 0.6;
        moved += 1;
      }
      expect(moved).toBe(2);
      expect(measure(position).outside).toBeGreaterThanOrEqual(1);
    });
  });
});
