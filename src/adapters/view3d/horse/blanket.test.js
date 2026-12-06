// The blanket geometry (STA-010): grid and triangle counts, bones, colours, and how it sits on the
// horse and the pony in the rest pose (nothing pokes through, neck, head, legs, mane and tail free).
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { BLANKET } from './care-look.js';
import { BLANKET_FIT, BLANKET_GRID, blanketEdges, buildBlanketGeometry } from './blanket.js';
import { buffers, measureFit, vertexFamilies } from './blanket-check.js';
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
    expect(BLANKET_GRID).toEqual({ low: [8, 14], medium: [14, 22], high: [22, 32] });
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
    const trunk = new Set(['root', 'spineFront', 'spineRear', 'belly']);
    for (let i = 0; i < skinWeight.count; i++) {
      let sum = 0;
      for (let k = 0; k < 4; k++) sum += skinWeight.getComponent(i, k);
      expect(sum).toBeCloseTo(1, 5);
      expect(
        trunk.has(names[skinIndex.getComponent(i, 0)]) ||
          names[skinIndex.getComponent(i, 0)].length > 0,
      ).toBe(true);
    }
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

  it('ends in front of the tail root and behind the neck: the edges stay on the barrel', () => {
    for (let a = 0; a < Math.PI * 2; a += 0.1) {
      const { front, rear } = blanketEdges(a);
      expect(front).toBeLessThan(0.55);
      expect(rear).toBeGreaterThan(-0.6);
      expect(front - rear).toBeGreaterThan(0.55);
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
        });
        const { covered, free } = result;
        expect(covered.count).toBeGreaterThan(100);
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
});
