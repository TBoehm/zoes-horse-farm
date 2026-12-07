import * as THREE from 'three';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { installFakeCanvas } from '../../../../tests/support/fake-canvas.js';
import { createStableMaterials, createStableTextures } from './props.js';
import { createRng } from '../textures.js';
import {
  BOX_STATES,
  MANURE_COUNT,
  RIM_HEIGHT,
  RIM_WIDTH,
  beddingLook,
  createBeddingSet,
  cushionGeometry,
  luminanceOf,
  manureSpots,
  mixLook,
  strawSpots,
} from './bedding.js';
import { boxLayout } from './layout.js';

describe('beddingLook', () => {
  it('knows the three states of a box and throws for anything else', () => {
    expect(BOX_STATES).toEqual(['dirty', 'mucked', 'clean']);
    for (const state of BOX_STATES) expect(beddingLook(state)).toBeTruthy();
    for (const bad of ['', 'Clean', 'tidy', null, undefined, 3]) {
      expect(() => beddingLook(bad)).toThrow(/state/i);
    }
  });

  it('clean: fresh light bedding, no manure, straws', () => {
    const look = beddingLook('clean');
    expect(look.height).toBe(0.12);
    expect(look.coverage).toBe(1);
    expect(look.manure).toBe(0);
    expect(look.straw).toBe(1);
    expect(look.color).toEqual([0xe9 / 255, 0xd4 / 255, 0x8c / 255]);
  });

  it('mucked: little old bedding, the floor shows, no manure, no straws', () => {
    const look = beddingLook('mucked');
    expect(look.height).toBe(0.03);
    expect(look.coverage).toBe(0.75);
    expect(look.manure).toBe(0);
    expect(look.straw).toBe(0);
    expect(look.color).toEqual([0xbf / 255, 0xa5 / 255, 0x6e / 255]);
  });

  it('dirty: dark bedding all over with five heaps, no straws', () => {
    const look = beddingLook('dirty');
    expect(look.height).toBe(0.09);
    expect(look.coverage).toBe(1);
    expect(look.manure).toBe(1);
    expect(MANURE_COUNT).toBe(5);
    expect(look.straw).toBe(0);
    expect(look.color).toEqual([0x9a / 255, 0x7b / 255, 0x4c / 255]);
  });

  it('tells the three states apart at a glance', () => {
    const clean = beddingLook('clean');
    const dirty = beddingLook('dirty');
    const mucked = beddingLook('mucked');
    expect(luminanceOf(clean.color)).toBeGreaterThanOrEqual(1.3 * luminanceOf(dirty.color));
    expect(mucked.height).toBeLessThanOrEqual(0.5 * clean.height);
    expect(beddingLook('dirty').manure).toBeGreaterThan(0);
    expect(clean.manure).toBe(0);
    expect(mucked.manure).toBe(0);
  });

  it('is the same on every level (the look takes no level)', () => {
    expect(beddingLook.length).toBe(1);
    expect(Object.isFrozen(beddingLook('clean'))).toBe(true);
  });

  it('keeps the manure colour muted and brown', () => {
    const [r, g, b] = beddingLook('dirty').manureColor;
    expect(r).toBeCloseTo(0x6b / 255, 5);
    expect(g).toBeCloseTo(0x4a / 255, 5);
    expect(b).toBeCloseTo(0x2b / 255, 5);
    expect(r).toBeGreaterThan(g);
    expect(g).toBeGreaterThan(b);
  });
});

describe('mixLook', () => {
  const dirty = beddingLook('dirty');
  const mucked = beddingLook('mucked');
  const clean = beddingLook('clean');

  it('is the first look at 0 and the second at 1', () => {
    for (const [a, b] of [
      [dirty, mucked],
      [mucked, clean],
      [clean, dirty],
    ]) {
      expect(mixLook(a, b, 0)).toEqual(a);
      expect(mixLook(a, b, 1)).toEqual(b);
    }
  });

  it('clamps k to 0..1', () => {
    expect(mixLook(dirty, clean, -3)).toEqual(dirty);
    expect(mixLook(dirty, clean, 7)).toEqual(clean);
  });

  it('shrinks the manure in the first half', () => {
    expect(mixLook(dirty, mucked, 0.25).manure).toBeCloseTo(0.5, 9);
    expect(mixLook(dirty, mucked, 0.5).manure).toBe(0);
    expect(mixLook(dirty, mucked, 0.75).manure).toBe(0);
  });

  it('grows the bedding from the middle: height and coverage rise with k', () => {
    const steps = [0, 0.25, 0.5, 0.75, 1].map((k) => mixLook(mucked, clean, k));
    for (let i = 1; i < steps.length; i += 1) {
      expect(steps[i].height).toBeGreaterThanOrEqual(steps[i - 1].height);
      expect(steps[i].coverage).toBeGreaterThanOrEqual(steps[i - 1].coverage);
    }
    expect(steps[2].height).toBeGreaterThan(0.03);
    expect(steps[2].height).toBeLessThan(0.12);
  });

  it('lets the straws appear one after the other in the second half', () => {
    expect(mixLook(mucked, clean, 0.5).straw).toBe(0);
    expect(mixLook(mucked, clean, 0.75).straw).toBeCloseTo(0.5, 9);
    expect(mixLook(mucked, clean, 1).straw).toBe(1);
    // and they go before the bedding changes when the box gets dirty
    expect(mixLook(clean, dirty, 0.25).straw).toBeCloseTo(0.5, 9);
  });

  it('mixes the colour', () => {
    const half = mixLook(dirty, clean, 0.5).color;
    for (let i = 0; i < 3; i += 1) {
      expect(half[i]).toBeCloseTo((dirty.color[i] + clean.color[i]) / 2, 9);
    }
  });

  it('does not change its inputs', () => {
    const copy = JSON.stringify([dirty, clean]);
    mixLook(dirty, clean, 0.5);
    expect(JSON.stringify([dirty, clean])).toBe(copy);
  });
});

describe('placement of manure and straws', () => {
  const l = boxLayout(1);
  const within = (p) =>
    p.x >= l.bedding.min.x - l.x0 &&
    p.x <= l.bedding.max.x - l.x0 &&
    p.z >= l.bedding.min.z &&
    p.z <= l.bedding.max.z;

  it('is the same for the same seed and differs for another one', () => {
    const a = manureSpots(createRng(12));
    const b = manureSpots(createRng(12));
    const c = manureSpots(createRng(13));
    expect(a).toEqual(b);
    expect(a).not.toEqual(c);
    expect(strawSpots(createRng(12), 16)).toEqual(strawSpots(createRng(12), 16));
  });

  it('gives five heaps and the asked number of straws inside the bedding, relative to x0', () => {
    const heaps = manureSpots(createRng(3));
    expect(heaps).toHaveLength(5);
    for (const p of heaps) {
      expect(within(p)).toBe(true);
      expect(p.size).toBeGreaterThan(0.05);
      expect(p.size).toBeLessThan(0.2);
    }
    for (const n of [6, 10, 16]) {
      const straws = strawSpots(createRng(3), n);
      expect(straws).toHaveLength(n);
      for (const p of straws) expect(within(p)).toBe(true);
    }
  });

  it('keeps the heaps off the manger and the trough', () => {
    for (let seed = 1; seed < 20; seed += 1) {
      for (const p of manureSpots(createRng(seed))) {
        expect(p.x).toBeGreaterThan(0.6);
      }
    }
  });

  it('takes its random numbers from the given generator only', () => {
    let calls = 0;
    const rng = createRng(1);
    manureSpots(() => {
      calls += 1;
      return rng();
    });
    expect(calls).toBeGreaterThan(0);
  });
});

describe('bedding meshes', () => {
  let materials;
  beforeAll(() => {
    installFakeCanvas();
    materials = createStableMaterials(createStableTextures('low', createRng(1)));
  });
  const make = (level = 'low') => createBeddingSet({ materials, rng: createRng(12), level });
  const matrixAt = (mesh, i) => {
    const m = new THREE.Matrix4();
    mesh.getMatrixAt(i, m);
    return m;
  };
  const isNull = (mesh, i) =>
    matrixAt(mesh, i)
      .elements.slice(0, 15)
      .every((e) => e === 0);
  const worldBox = (mesh, i) => {
    mesh.geometry.computeBoundingBox();
    return mesh.geometry.boundingBox.clone().applyMatrix4(matrixAt(mesh, i));
  };

  /** Height of the flat inner face of the cushion of instance i (the rim rises above it). */
  const innerHeight = (mesh, i) => {
    const { position, normal } = mesh.geometry.attributes;
    const scaleY = matrixAt(mesh, i).elements[5];
    let top = -Infinity;
    for (let k = 0; k < position.count; k += 1) {
      if (normal.getY(k) > 0.999) top = Math.max(top, position.getY(k));
    }
    return top * scaleY;
  };

  describe('cushionGeometry', () => {
    const g = cushionGeometry();
    const { position, normal, uv } = g.attributes;
    const triangle = (k) =>
      [0, 1, 2].map((c) => new THREE.Vector3().fromBufferAttribute(position, k * 3 + c));

    it('is an inner face of 2 triangles and a rim of 8 sloped faces of 16', () => {
      expect(position.count / 3).toBe(18);
      const flat = Array.from({ length: 18 }, (_, k) => k).filter(
        (k) => normal.getY(k * 3) > 0.999,
      );
      expect(flat).toHaveLength(2);
      for (const k of flat) for (const v of triangle(k)) expect(v.y).toBeCloseTo(1, 9);
    });

    it('has no vertical side faces and every face looks up (also scaled to a real box)', () => {
      const scale = new THREE.Vector3(3.4, 0.12, 3.4);
      for (let k = 0; k < position.count; k += 1) {
        expect(normal.getY(k)).toBeGreaterThan(0);
        const n = new THREE.Vector3().fromBufferAttribute(normal, k).divide(scale).normalize();
        expect(n.y).toBeGreaterThan(0.7);
      }
    });

    it('rises to 1.3 times the height at the head wall, the rear wall and the partitions', () => {
      let top = 0;
      for (let k = 0; k < position.count; k += 1) {
        const [x, y, z] = [position.getX(k), position.getY(k), position.getZ(k)];
        top = Math.max(top, y);
        if (Math.abs(x) === 0.5 || z === -0.5) {
          if (z < 0.5 - 0.05) expect(y).toBeCloseTo(RIM_HEIGHT, 5);
        }
      }
      expect(top).toBeCloseTo(1.3, 5);
    });

    it('falls to 0 at the front and covers the unit square', () => {
      const front = Array.from({ length: position.count }, (_, k) => k).filter(
        (k) => Math.abs(position.getZ(k) - 0.5) < 1e-9,
      );
      expect(front.length).toBeGreaterThan(0);
      for (const k of front) expect(position.getY(k)).toBe(0);
      const box = new THREE.Box3().setFromBufferAttribute(position);
      expect([box.min.x, box.max.x, box.min.z, box.max.z]).toEqual([-0.5, 0.5, -0.5, 0.5]);
      expect(box.min.y).toBe(0);
    });

    it('has a soft rim that is wide (at least 10 percent) and a front edge that is not a straight line', () => {
      expect(RIM_WIDTH).toBeGreaterThanOrEqual(0.1);
      expect(RIM_WIDTH).toBeLessThanOrEqual(0.15);
      const edge = Array.from({ length: position.count }, (_, k) => k)
        .filter((k) => position.getY(k) === 0)
        .map((k) => [position.getX(k), position.getZ(k)]);
      const zs = new Set(edge.map(([, z]) => z.toFixed(4)));
      expect(zs.size).toBeGreaterThanOrEqual(3); // the corners and the middle lie at different depths
    });

    it('lets the texture run on over the rim (uv in the plane, 0..1)', () => {
      for (let k = 0; k < uv.count; k += 1) {
        expect(uv.getX(k)).toBeCloseTo(position.getX(k) + 0.5, 6);
        expect(uv.getY(k)).toBeCloseTo(position.getZ(k) + 0.5, 6);
      }
    });

    it('has no vertex colours: the slopes are darker only through the Lambert shading (no new program)', () => {
      expect(g.getAttribute('color')).toBeUndefined();
    });

    it('is lit like the floor: the slopes at the head wall turn away from the aisle', () => {
      // a slope that rises to the head wall (z = -0.5) looks towards +z, up
      for (let k = 0; k < position.count; k += 3) {
        const z = [0, 1, 2].map((c) => position.getZ(k + c));
        if (z.every((v) => v <= -0.45)) expect(normal.getZ(k)).toBeGreaterThanOrEqual(0);
      }
    });
  });

  it('names its meshes and has one bedding instance per box, five heaps and n straws per box', () => {
    for (const [level, n] of [
      ['low', 6],
      ['medium', 10],
      ['high', 16],
    ]) {
      const set = make(level);
      expect(set.bedding.name).toBe('stable-bedding');
      expect(set.manure.name).toBe('stable-manure');
      expect(set.straw.name).toBe('stable-straw');
      expect(set.bedding.count).toBe(8);
      expect(set.manure.count).toBe(8 * 5);
      expect(set.straw.count).toBe(8 * n);
      expect(set.bedding.instanceColor).toBeTruthy();
    }
  });

  it('starts clean in every box', () => {
    const set = make();
    for (let b = 1; b <= 8; b += 1) {
      expect(set.lookOf(b)).toEqual(beddingLook('clean'));
      const slab = worldBox(set.bedding, b - 1);
      expect(innerHeight(set.bedding, b - 1)).toBeCloseTo(0.12, 4);
      expect(slab.max.y).toBeCloseTo(0.12 * RIM_HEIGHT, 4);
      expect(slab.min.x).toBeCloseTo(boxLayout(b).bedding.min.x, 4);
      expect(slab.max.x).toBeCloseTo(boxLayout(b).bedding.max.x, 4);
      for (let i = 0; i < 5; i += 1) expect(isNull(set.manure, (b - 1) * 5 + i)).toBe(true);
      for (let i = 0; i < 6; i += 1) expect(isNull(set.straw, (b - 1) * 6 + i)).toBe(false);
    }
  });

  it('shows manure only on dirty bedding, on top of it', () => {
    const set = make();
    set.apply(3, beddingLook('dirty'));
    for (let i = 0; i < 5; i += 1) {
      const heap = worldBox(set.manure, 2 * 5 + i);
      expect(isNull(set.manure, 2 * 5 + i)).toBe(false);
      expect(heap.max.y).toBeGreaterThan(0.09);
    }
    for (let i = 0; i < 6; i += 1) expect(isNull(set.straw, 2 * 6 + i)).toBe(true);
    set.apply(3, beddingLook('mucked'));
    for (let i = 0; i < 5; i += 1) expect(isNull(set.manure, 2 * 5 + i)).toBe(true);
  });

  it('shows mucked bedding thin and over part of the floor', () => {
    const set = make();
    set.apply(5, beddingLook('mucked'));
    const slab = worldBox(set.bedding, 4);
    const full = boxLayout(5).bedding;
    expect(innerHeight(set.bedding, 4)).toBeCloseTo(0.03, 4);
    expect(slab.max.x - slab.min.x).toBeLessThan(full.max.x - full.min.x);
    expect(slab.min.x).toBeGreaterThan(full.min.x);
  });

  it('changes one box and leaves the others as they were', () => {
    const set = make();
    const before = [...set.bedding.instanceMatrix.array];
    const colors = [...set.bedding.instanceColor.array];
    set.apply(2, beddingLook('dirty'));
    set.apply(6, beddingLook('mucked'));
    for (let b = 1; b <= 8; b += 1) {
      const o = (b - 1) * 16;
      const same = [...set.bedding.instanceMatrix.array.slice(o, o + 16)].every(
        (e, i) => e === before[o + i],
      );
      expect(same, `box ${b}`).toBe(b !== 2 && b !== 6);
      const c = (b - 1) * 3;
      const sameColor = [...set.bedding.instanceColor.array.slice(c, c + 3)].every(
        (e, i) => e === colors[c + i],
      );
      expect(sameColor, `colour ${b}`).toBe(b !== 2 && b !== 6);
    }
    expect(set.lookOf(2)).toEqual(beddingLook('dirty'));
    expect(set.lookOf(1)).toEqual(beddingLook('clean'));
  });

  it('shows a transition between two looks', () => {
    const set = make();
    set.apply(1, mixLook(beddingLook('dirty'), beddingLook('clean'), 0.5));
    expect(isNull(set.manure, 0)).toBe(true);
    expect(innerHeight(set.bedding, 0)).toBeGreaterThan(0.09);
    expect(innerHeight(set.bedding, 0)).toBeLessThan(0.12);
  });

  it('keeps the looks when the level changes and rebuilds the straws through release', () => {
    const release = vi.fn();
    const set = createBeddingSet({ materials, rng: createRng(12), level: 'low', release });
    set.apply(4, beddingLook('dirty'));
    const oldStraw = set.straw;
    set.setLevel('high');
    expect(release).toHaveBeenCalledWith(oldStraw);
    expect(set.straw.count).toBe(8 * 16);
    expect(set.group.children).toContain(set.straw);
    expect(set.lookOf(4)).toEqual(beddingLook('dirty'));
    for (let i = 0; i < 16; i += 1) expect(isNull(set.straw, 3 * 16 + i)).toBe(true);
    for (let i = 0; i < 16; i += 1) expect(isNull(set.straw, 16 + i)).toBe(false);
  });

  it('is the same for the same seed', () => {
    const a = make('medium');
    const b = make('medium');
    expect([...a.straw.instanceMatrix.array]).toEqual([...b.straw.instanceMatrix.array]);
    expect([...a.manure.instanceMatrix.array]).toEqual([...b.manure.instanceMatrix.array]);
  });
});
