import * as THREE from 'three';
import { beforeAll, describe, expect, it } from 'vitest';
import { installFakeCanvas } from '../../../../tests/support/fake-canvas.js';
import {
  DECOR_SEED,
  DECOR_SHAPES,
  DUST_COUNT,
  bucketGeometry,
  createDust,
  createFrontDecor,
  halterGeometry,
  hayBaleGeometry,
  signBoardGeometry,
  strawBaleGeometry,
  wheelbarrowGeometry,
} from './decor.js';
import { HALTER_COLORS, decorParts, frontDecorParts } from './decor-plan.js';
import { boxLayout } from './layout.js';
import { NULL_MATRIX, createStableMaterials, createStableTextures } from './props.js';

beforeAll(() => installFakeCanvas());

const boundsOf = (g) => new THREE.Box3().setFromBufferAttribute(g.getAttribute('position'));
const size = (g) => boundsOf(g).getSize(new THREE.Vector3());
const triangles = (g) => g.getAttribute('position').count / 3;
const close = (value, expected, digits = 3) => expect(value).toBeCloseTo(expected, digits);

describe('building blocks', () => {
  it('makes the halter 0.25 x 0.30 m with a rope down to 0.55 m under the hook', () => {
    const g = halterGeometry();
    const box = boundsOf(g);
    close(box.max.x - box.min.x, 0.25, 2);
    close(box.max.y, 0.02, 2);
    close(box.min.y, -0.55, 2);
    // the loop (strap and noseband) is 0.30 m tall: from the crown at the hook to the chin
    const mask = g.getAttribute('aTintMask');
    let loopLow = 0;
    for (let i = 0; i < g.getAttribute('position').count; i += 1) {
      if (mask.getX(i) === 1) {
        const y = g.getAttribute('position').getY(i);
        if (y > -0.34) loopLow = Math.min(loopLow, y);
      }
    }
    close(loopLow, -0.32, 2);
    g.dispose();
  });

  it('marks the strap and the rope with aTintMask 1 and the hook and the ring with 0', () => {
    const g = halterGeometry();
    const mask = g.getAttribute('aTintMask');
    const values = new Set(Array.from({ length: mask.count }, (_, i) => mask.getX(i)));
    expect([...values].sort()).toEqual([0, 1]);
    expect(mask.count).toBe(g.getAttribute('position').count);
    g.dispose();
  });

  it('keeps the halter at most 0.14 m deep (the front stands at 0.06 m)', () => {
    const g = halterGeometry();
    expect(boundsOf(g).max.z).toBeLessThanOrEqual(0.08);
    expect(boundsOf(g).min.z).toBeGreaterThanOrEqual(0);
    g.dispose();
  });

  it('makes the name board 0.24 x 0.16 x 0.02 m without any text, with a horseshoe on top', () => {
    const g = signBoardGeometry();
    const box = boundsOf(g);
    close(box.max.x - box.min.x, 0.24, 3);
    close(box.min.y, -0.08, 3);
    close(box.max.z - box.min.z, 0.02, 2);
    // the ornament lifts the top by 4 cm at most (y 2.08 .. 2.12 on the front)
    expect(box.max.y).toBeGreaterThan(0.08);
    expect(box.max.y).toBeLessThanOrEqual(0.12 + 1e-6);
    expect(g.getAttribute('uv')).toBeUndefined();
    g.dispose();
  });

  it('makes the bucket 0.30 m wide on top, 0.22 m at the bottom and 0.27 m high', () => {
    const g = bucketGeometry();
    const box = boundsOf(g);
    close(box.max.y, 0.27, 3);
    close(box.min.y, 0, 3);
    const position = g.getAttribute('position');
    const radius = (y) => {
      let r = 0;
      for (let i = 0; i < position.count; i += 1) {
        if (Math.abs(position.getY(i) - y) < 1e-4) {
          r = Math.max(r, Math.hypot(position.getX(i), position.getZ(i)));
        }
      }
      return r;
    };
    close(radius(0.27) * 2, 0.3, 2);
    close(radius(0) * 2, 0.22, 2);
    expect(triangles(g)).toBeLessThanOrEqual(100);
    g.dispose();
  });

  it('makes the bales 0.9 x 0.35 x 0.45 m, hay greener than straw', () => {
    for (const make of [hayBaleGeometry, strawBaleGeometry]) {
      const g = make();
      const s = size(g);
      close(s.x, 0.9, 2);
      close(s.y, 0.35, 2);
      close(s.z, 0.45, 2);
      expect(boundsOf(g).min.y).toBeCloseTo(0, 5);
      g.dispose();
    }
    const mean = (g) => {
      const c = g.getAttribute('color');
      let r = 0;
      let gr = 0;
      for (let i = 0; i < c.count; i += 1) {
        if (c.getY(i) > 0.3) {
          r += c.getX(i);
          gr += c.getY(i);
        }
      }
      return gr / r;
    };
    const hay = hayBaleGeometry();
    const straw = strawBaleGeometry();
    expect(mean(hay)).toBeGreaterThan(mean(straw));
    hay.dispose();
    straw.dispose();
  });

  it('makes the wheelbarrow 1.2 x 0.6 x 0.6 m, long along X', () => {
    const g = wheelbarrowGeometry();
    const s = size(g);
    expect(s.x).toBeLessThanOrEqual(1.2 + 1e-6);
    expect(s.x).toBeGreaterThan(1.1);
    expect(s.y).toBeLessThanOrEqual(0.6 + 1e-6);
    expect(s.z).toBeLessThanOrEqual(0.6 + 1e-6);
    expect(boundsOf(g).min.y).toBeGreaterThanOrEqual(-1e-6);
    g.dispose();
  });

  it('gives every block position, normal and colour, unit normals and no state between calls', () => {
    for (const make of [
      halterGeometry,
      signBoardGeometry,
      bucketGeometry,
      hayBaleGeometry,
      strawBaleGeometry,
      wheelbarrowGeometry,
    ]) {
      const a = make();
      const b = make();
      for (const name of ['position', 'normal', 'color'])
        expect(a.getAttribute(name), make.name).toBeTruthy();
      expect(Array.from(a.getAttribute('position').array)).toEqual(
        Array.from(b.getAttribute('position').array),
      );
      const n = a.getAttribute('normal');
      for (let i = 0; i < n.count; i += 1) {
        close(Math.hypot(n.getX(i), n.getY(i), n.getZ(i)), 1, 4);
      }
      a.dispose();
      b.dispose();
    }
  });

  it('can be freed again', () => {
    const g = bucketGeometry();
    let disposed = 0;
    g.addEventListener('dispose', () => (disposed += 1));
    g.dispose();
    expect(disposed).toBe(1);
  });
});

describe('shapes of the parts', () => {
  const EPS = 1e-4;
  const inPart = (v, p) =>
    v.x >= p.min.x - EPS &&
    v.x <= p.max.x + EPS &&
    v.y >= p.min.y - EPS &&
    v.y <= p.max.y + EPS &&
    v.z >= p.min.z - EPS &&
    v.z <= p.max.z + EPS;

  it('has a shape function for every shape name of the plan and of the layout', () => {
    const names = new Set(
      decorParts('high')
        .map((p) => p.shape)
        .filter(Boolean),
    );
    for (const level of ['low', 'medium', 'high']) {
      for (const p of decorParts(level)) if (p.shape) names.add(p.shape);
    }
    for (const name of [...names].filter((n) => n !== 'box'))
      expect(DECOR_SHAPES[name], name).toBeTypeOf('function');
    expect(Object.isFrozen(DECOR_SHAPES)).toBe(true);
  });

  it('keeps every triangle of every shape inside the box of its part', () => {
    const v = new THREE.Vector3();
    for (const p of decorParts('high').filter((q) => DECOR_SHAPES[q.shape])) {
      const g = DECOR_SHAPES[p.shape](p);
      const position = g.getAttribute('position');
      expect(position.count % 3, p.name).toBe(0);
      expect(position.count, p.name).toBeGreaterThan(0);
      for (let i = 0; i < position.count; i += 1) {
        v.fromBufferAttribute(position, i);
        expect(inPart(v, p), `${p.name} vertex ${i} (${v.x}, ${v.y}, ${v.z})`).toBe(true);
      }
      g.dispose();
    }
  });

  it('gives every shape position, normal and colour for every vertex', () => {
    for (const p of decorParts('high').filter((q) => DECOR_SHAPES[q.shape])) {
      const g = DECOR_SHAPES[p.shape](p);
      const count = g.getAttribute('position').count;
      for (const name of ['normal', 'color']) {
        expect(g.getAttribute(name)?.count, `${p.name} ${name}`).toBe(count);
      }
      g.dispose();
    }
  });

  it('draws the same thing for the same part and never uses Math.random', () => {
    const p = decorParts('medium').find((q) => q.name === 'planter.0');
    const a = DECOR_SHAPES.planter(p);
    const b = DECOR_SHAPES.planter(p);
    expect(Array.from(a.getAttribute('position').array)).toEqual(
      Array.from(b.getAttribute('position').array),
    );
    expect(DECOR_SEED).toBeTypeOf('number');
  });

  it('shows no writing: no shape of the plan has a texture coordinate of its own', () => {
    for (const p of decorParts('high').filter((q) => DECOR_SHAPES[q.shape])) {
      const g = DECOR_SHAPES[p.shape](p);
      expect(g.getAttribute('uv'), p.name).toBeUndefined();
      g.dispose();
    }
  });

  it('keeps the shapes of the aisle wall flat and out of the free aisle (z of the vertices > 3.85)', () => {
    for (const p of decorParts('high').filter((q) => q.min.z >= 3.85 && DECOR_SHAPES[q.shape])) {
      const g = DECOR_SHAPES[p.shape](p);
      expect(boundsOf(g).min.z, p.name).toBeGreaterThan(3.85);
      g.dispose();
    }
  });
});

describe('front decoration', () => {
  const build = () => {
    const materials = createStableMaterials(createStableTextures('low'));
    return { materials, deco: createFrontDecor(materials) };
  };
  const isNull = (mesh, i) => {
    const m = new THREE.Matrix4();
    mesh.getMatrixAt(i, m);
    return m.elements.slice(0, 15).every((e) => e === 0);
  };

  it('is one instanced mesh with an instance per box, at the left plate of each front', () => {
    const { deco } = build();
    expect(deco.mesh.name).toBe('stable-front-decor');
    expect(deco.mesh.isInstancedMesh).toBe(true);
    expect(deco.mesh.count).toBe(8);
    for (let b = 1; b <= 8; b += 1) {
      const m = new THREE.Matrix4();
      deco.mesh.getMatrixAt(b - 1, m);
      const at = new THREE.Vector3().setFromMatrixPosition(m);
      expect(at.x).toBeCloseTo(boxLayout(b).x0, 5);
      expect(at.y).toBe(0);
    }
  });

  it('has the dithering attributes: aReveal 1, aTint of the box colour, aTintMask 0 or 1', () => {
    const { deco } = build();
    const g = deco.mesh.geometry;
    const tint = g.getAttribute('aTint');
    expect(tint.isInstancedBufferAttribute).toBe(true);
    expect(tint.itemSize).toBe(3);
    for (let b = 1; b <= 8; b += 1) {
      const expected = new THREE.Color(HALTER_COLORS[b - 1]);
      expect(tint.getX(b - 1)).toBeCloseTo(expected.r, 6);
      expect(tint.getY(b - 1)).toBeCloseTo(expected.g, 6);
      expect(tint.getZ(b - 1)).toBeCloseTo(expected.b, 6);
      expect(g.getAttribute('aReveal').getX(b - 1)).toBe(1);
    }
    const mask = g.getAttribute('aTintMask');
    expect(mask.count).toBe(g.getAttribute('position').count);
    const values = new Set(Array.from({ length: mask.count }, (_, i) => mask.getX(i)));
    expect([...values].sort()).toEqual([0, 1]);
  });

  it('uses the dithering material of the front and its program key', () => {
    const { deco, materials } = build();
    expect(deco.mesh.material).toBe(materials.bars);
    expect(deco.mesh.material.customProgramCacheKey()).toBe('stable-reveal');
  });

  it('hides a box with a null matrix and shows it again with reveal and a real matrix', () => {
    const { deco } = build();
    deco.apply(3, 0);
    expect(isNull(deco.mesh, 2)).toBe(true);
    expect(deco.mesh.geometry.getAttribute('aReveal').getX(2)).toBe(0);
    expect(isNull(deco.mesh, 1)).toBe(false);
    deco.apply(3, 0.5);
    expect(isNull(deco.mesh, 2)).toBe(false);
    expect(deco.mesh.geometry.getAttribute('aReveal').getX(2)).toBe(0.5);
    deco.apply(3, 1);
    expect(deco.mesh.geometry.getAttribute('aReveal').getX(2)).toBe(1);
    expect(NULL_MATRIX.elements[0]).toBe(0);
  });

  it('keeps everything on the left plate, behind 0.15 m, with only the board in the grid band', () => {
    const { deco } = build();
    const box = boundsOf(deco.mesh.geometry);
    const plate = boxLayout(1).front.plates[0];
    expect(box.min.x).toBeGreaterThanOrEqual(plate.x0);
    expect(box.max.x).toBeLessThanOrEqual(plate.x1);
    expect(box.max.z).toBeLessThanOrEqual(0.15);
    const position = deco.mesh.geometry.getAttribute('position');
    const mask = deco.mesh.geometry.getAttribute('aTintMask');
    for (let i = 0; i < position.count; i += 1) {
      if (position.getY(i) > 1.2) expect(position.getX(i)).toBeGreaterThan(0.4);
      if (mask.getX(i) === 1) expect(position.getY(i)).toBeLessThanOrEqual(1.1);
    }
  });

  it('is the geometry of the plan: the parts of frontDecorParts() are all in it', () => {
    const { deco } = build();
    const box = boundsOf(deco.mesh.geometry);
    for (const p of frontDecorParts()) {
      expect(box.min.x).toBeLessThanOrEqual(p.min.x + 0.2);
      expect(box.max.y).toBeGreaterThanOrEqual(p.min.y);
    }
  });
});

describe('dust', () => {
  const material = new THREE.PointsMaterial({ size: 1 });

  it('has fifty motes over 2.6 m in the light of the entrance, with the attributes of the effect points', () => {
    const dust = createDust(material);
    expect(DUST_COUNT).toBe(50);
    expect(dust.points.name).toBe('stable-dust');
    expect(dust.points.material).toBe(material);
    const g = dust.points.geometry;
    expect(g.getAttribute('position').count).toBe(50);
    expect(g.getAttribute('color').itemSize).toBe(4);
    expect(g.getAttribute('aSize').count).toBe(50);
    const p = g.getAttribute('position');
    for (let i = 0; i < 50; i += 1) {
      expect(p.getX(i)).toBeGreaterThanOrEqual(0.3 - 0.4);
      expect(p.getX(i)).toBeLessThanOrEqual(6 + 0.4);
      expect(p.getY(i)).toBeGreaterThanOrEqual(2.7);
      expect(p.getY(i)).toBeLessThanOrEqual(3.5);
      expect(p.getZ(i)).toBeGreaterThanOrEqual(0.5 - 0.3);
      expect(p.getZ(i)).toBeLessThanOrEqual(3.5 + 0.3);
    }
  });

  it('drifts only in update and stays above 2.7 m', () => {
    const dust = createDust(material);
    const p = dust.points.geometry.getAttribute('position');
    const before = Array.from(p.array);
    dust.update(0);
    expect(Array.from(p.array)).toEqual(before);
    for (let t = 0; t < 600; t += 1) {
      dust.update(0.1);
      for (let i = 0; i < 50; i += 1) {
        expect(p.getY(i)).toBeGreaterThanOrEqual(2.7);
        expect(p.getY(i)).toBeLessThanOrEqual(3.5);
      }
    }
    expect(Array.from(p.array)).not.toEqual(before);
  });

  it('starts the same every time (own generator, none of the scene)', () => {
    const a = createDust(material).points.geometry.getAttribute('position').array;
    const b = createDust(material).points.geometry.getAttribute('position').array;
    expect(Array.from(a)).toEqual(Array.from(b));
  });
});
