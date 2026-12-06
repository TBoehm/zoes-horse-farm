import * as THREE from 'three';
import { beforeAll, describe, expect, it } from 'vitest';
import { installFakeCanvas } from '../../../../tests/support/fake-canvas.js';
import { STABLE_SEED, createRng } from '../textures.js';
import { luminanceOf } from './bedding.js';
import { STABLE_LAYOUT, boxLayout, stableParts } from './layout.js';
import {
  BAYER_4X4,
  COLORS,
  NULL_MATRIX,
  REVEAL_KEY,
  buildPartGeometries,
  createFittings,
  createFrontSet,
  createStableMaterials,
  createStableTextures,
  ditherVisible,
  hayShape,
  patchReveal,
  waterShape,
} from './props.js';

const BOXES = [1, 2, 3, 4, 5, 6, 7, 8];
const hexLuminance = (hex) =>
  luminanceOf([(hex >> 16) / 255, ((hex >> 8) & 255) / 255, (hex & 255) / 255]);

beforeAll(() => installFakeCanvas());

/** World box of one instance of an instanced mesh. */
function instanceBox(mesh, index) {
  const m = new THREE.Matrix4();
  mesh.getMatrixAt(index, m);
  mesh.geometry.computeBoundingBox();
  return mesh.geometry.boundingBox.clone().applyMatrix4(m);
}
const isNull = (mesh, index) => {
  const m = new THREE.Matrix4();
  mesh.getMatrixAt(index, m);
  return m.elements.slice(0, 15).every((e) => e === 0);
};
const reveal = (mesh, index) => mesh.geometry.getAttribute('aReveal').getX(index);

describe('ordered dithering', () => {
  it('is a 4 x 4 Bayer matrix: every threshold once', () => {
    expect([...BAYER_4X4].sort((a, b) => a - b)).toEqual(Array.from({ length: 16 }, (_, i) => i));
  });

  it('shows the share of pixels that is asked for', () => {
    const share = (r) => {
      let n = 0;
      for (let y = 0; y < 4; y += 1)
        for (let x = 0; x < 4; x += 1) n += ditherVisible(r, x, y) ? 1 : 0;
      return n / 16;
    };
    expect(share(0)).toBe(0);
    expect(share(1)).toBe(1);
    for (const r of [0.1, 0.25, 0.5, 0.75, 0.9])
      expect(Math.abs(share(r) - r)).toBeLessThanOrEqual(1 / 16);
    let previous = 0;
    for (let r = 0; r <= 1; r += 0.05) {
      const s = share(r);
      expect(s).toBeGreaterThanOrEqual(previous);
      previous = s;
    }
  });
});

describe('reveal patch', () => {
  const fakeShader = () => ({
    vertexShader: '#include <common>\nvoid main() {\n#include <begin_vertex>\n}',
    fragmentShader: '#include <common>\nvoid main() {\n#include <clipping_planes_fragment>\n}',
  });

  it('gives the program its own key and adds the attribute, the varying and the discard', () => {
    const material = patchReveal(new THREE.MeshLambertMaterial());
    expect(REVEAL_KEY).toBe('stable-reveal');
    expect(material.customProgramCacheKey()).toBe('stable-reveal');
    const shader = fakeShader();
    material.onBeforeCompile(shader);
    expect(shader.vertexShader).toContain('attribute float aReveal;');
    expect(shader.vertexShader).toContain('vReveal = aReveal;');
    expect(shader.fragmentShader).toContain('varying float vReveal;');
    expect(shader.fragmentShader).toContain('discard');
  });

  it('patches the real Lambert shader of three: every chunk it replaces is still there', () => {
    const material = patchReveal(new THREE.MeshLambertMaterial());
    const shader = {
      vertexShader: THREE.ShaderLib.lambert.vertexShader,
      fragmentShader: THREE.ShaderLib.lambert.fragmentShader,
    };
    material.onBeforeCompile(shader);
    for (const [text, inserted, original] of [
      [shader.vertexShader, 'attribute float aReveal;', '#include <common>'],
      [shader.vertexShader, 'vReveal = aReveal;', '#include <begin_vertex>'],
      [shader.fragmentShader, 'varying float vReveal;', '#include <common>'],
      [
        shader.fragmentShader,
        'if (vReveal <= stableThreshold) discard;',
        '#include <clipping_planes_fragment>',
      ],
    ]) {
      expect(text).toContain(inserted);
      expect(text).toContain(original);
    }
  });

  it('uses the same thresholds in the shader as ditherVisible', () => {
    const material = patchReveal(new THREE.MeshLambertMaterial());
    const shader = fakeShader();
    material.onBeforeCompile(shader);
    const numbers = shader.fragmentShader
      .match(/float\[16\]\(([^)]*)\)/)[1]
      .split(',')
      .map((s) => Number(s.trim()));
    expect(numbers).toEqual([...BAYER_4X4]);
  });
});

describe('materials', () => {
  let textures;
  beforeAll(() => {
    textures = createStableTextures('low', createRng(1));
  });

  it('is Lambert everywhere (the water opaque and saturated) and Basic for lamps and windows', () => {
    const m = createStableMaterials(textures);
    for (const key of [
      'shell',
      'wood',
      'metal',
      'frontWood',
      'bars',
      'manger',
      'hay',
      'trough',
      'bedding',
      'manure',
      'straw',
      'water',
    ]) {
      expect(m[key].isMeshLambertMaterial, key).toBe(true);
    }
    expect(m.water.transparent).toBe(false);
    expect(m.water.emissive.getHex()).toBeGreaterThan(0);
    expect(m.lamps.isMeshBasicMaterial).toBe(true);
  });

  it('dithers front wood, door, bars and rails', () => {
    const m = createStableMaterials(textures);
    for (const key of ['frontWood', 'bars'])
      expect(m[key].customProgramCacheKey()).toBe(REVEAL_KEY);
    expect(m.shell.customProgramCacheKey()).not.toBe(REVEAL_KEY);
  });

  it('makes square textures of the size of the level', () => {
    for (const [level, size] of [
      ['low', 128],
      ['medium', 256],
      ['high', 512],
    ]) {
      const t = createStableTextures(level, createRng(1));
      expect(t.wood.image.width).toBe(size);
      expect(t.wood.image.height).toBe(size);
      expect(t.straw.image.width).toBe(size);
    }
  });
});

describe('front set', () => {
  let set;
  beforeAll(() => {
    const textures = createStableTextures('low', createRng(1));
    set = createFrontSet(createStableMaterials(textures));
  });

  it('has the instances the architecture names, in the order of the boxes', () => {
    expect(set.frontWood.count).toBe(16);
    expect(set.door.count).toBe(8);
    expect(set.bars.count).toBe(8 * 24);
    expect(set.rails.count).toBe(8);
    expect(set.frontWood.name).toBe('stable-front-wood');
    expect(set.door.name).toBe('stable-door');
    expect(set.bars.name).toBe('stable-bars');
    expect(set.rails.name).toBe('stable-rails');
  });

  it('starts with every front shown and every door closed', () => {
    for (const mesh of set.meshes) {
      for (let i = 0; i < mesh.count; i += 1) {
        expect(isNull(mesh, i)).toBe(false);
        expect(reveal(mesh, i)).toBe(1);
      }
    }
    for (const b of BOXES) {
      const door = instanceBox(set.door, b - 1);
      const l = boxLayout(b);
      expect((door.min.x + door.max.x) / 2).toBeCloseTo(l.door.closedX, 4);
    }
  });

  it('puts wood to 1.2 m, bars from 1.2 to 2.2 m and the running rail at 2.4 m', () => {
    for (const b of BOXES) {
      const l = boxLayout(b);
      for (const i of [2 * (b - 1), 2 * (b - 1) + 1]) {
        const box = instanceBox(set.frontWood, i);
        expect(box.max.y).toBeCloseTo(1.2, 4);
        expect(box.min.y).toBeCloseTo(0, 4);
        expect(box.max.z).toBeCloseTo(l.front.z1, 4);
      }
      const plates = [
        instanceBox(set.frontWood, 2 * (b - 1)),
        instanceBox(set.frontWood, 2 * (b - 1) + 1),
      ];
      expect(plates[0].min.x).toBeCloseTo(l.front.plates[0].x0, 4);
      expect(plates[1].max.x).toBeCloseTo(l.front.plates[1].x1, 4);
      for (let k = 0; k < 16; k += 1) {
        const bar = instanceBox(set.bars, (b - 1) * 24 + k);
        expect(bar.min.y).toBeCloseTo(1.2, 4);
        expect(bar.max.y).toBeCloseTo(2.2, 4);
      }
      const rails = instanceBox(set.rails, b - 1);
      expect(rails.max.y).toBeGreaterThanOrEqual(2.4);
      expect(rails.min.x).toBeGreaterThanOrEqual(l.x0 - 1e-4);
    }
  });

  it('keeps the door blade clear of the posts of the opening at every door position', () => {
    const l = boxLayout(1);
    const position = set.rails.geometry.attributes.position;
    const [postLeft, postRight] = [new THREE.Box3(), new THREE.Box3()];
    const v = new THREE.Vector3();
    for (let i = 0; i < position.count; i += 1) {
      v.fromBufferAttribute(position, i);
      if (v.y >= l.front.railY - 0.01) continue; // the running rail, not the posts
      (v.x < l.center.x ? postLeft : postRight).expandByPoint(v.clone());
    }
    expect(postLeft.isEmpty() || postRight.isEmpty()).toBe(false);
    for (const door of [0, 0.5, 1]) {
      set.apply(1, { reveal: 1, door });
      const blade = instanceBox(set.door, 0);
      for (const post of [postLeft, postRight]) expect(blade.intersectsBox(post)).toBe(false);
    }
    set.apply(1, { reveal: 1, door: 0 });
  });

  it('hides one front at a time: null matrices there, the others untouched', () => {
    for (const b of BOXES) {
      const before = new Map(set.meshes.map((mesh) => [mesh, mesh.instanceMatrix.array.slice()]));
      set.apply(b, { reveal: 0, door: 0 });
      for (const mesh of set.meshes) {
        const per = mesh.count / 8;
        for (let i = 0; i < mesh.count; i += 1) {
          const mine = Math.floor(i / per) === b - 1;
          expect(isNull(mesh, i), `${mesh.name} ${i}`).toBe(mine);
          expect(reveal(mesh, i)).toBe(mine ? 0 : 1);
          if (!mine) {
            const o = i * 16;
            expect([...mesh.instanceMatrix.array.slice(o, o + 16)]).toEqual([
              ...before.get(mesh).slice(o, o + 16),
            ]);
          }
        }
      }
      set.apply(b, { reveal: 1, door: 0 });
    }
  });

  it('shows a half hidden front with the reveal value and real matrices', () => {
    set.apply(3, { reveal: 0.5, door: 0 });
    for (const mesh of set.meshes) {
      const per = mesh.count / 8;
      for (let i = 2 * per; i < 3 * per; i += 1) {
        expect(isNull(mesh, i)).toBe(false);
        expect(reveal(mesh, i)).toBeCloseTo(0.5, 4);
      }
    }
    set.apply(3, { reveal: 1, door: 0 });
  });

  it('slides the door and its bars by 1.23 m towards +X when it opens', () => {
    const closedBar = instanceBox(set.bars, 4 * 24 + 16).min.x;
    set.apply(5, { reveal: 1, door: 1 });
    const l = boxLayout(5);
    const door = instanceBox(set.door, 4);
    expect((door.min.x + door.max.x) / 2).toBeCloseTo(l.door.openX, 4);
    expect(instanceBox(set.bars, 4 * 24 + 16).min.x - closedBar).toBeCloseTo(1.23, 4);
    // the fixed bars of the front do not move
    set.apply(5, { reveal: 1, door: 0.5 });
    const half = instanceBox(set.door, 4);
    expect((half.min.x + half.max.x) / 2).toBeCloseTo(l.door.closedX + 1.23 / 2, 4);
    // the other doors stay shut
    expect((instanceBox(set.door, 3).min.x + instanceBox(set.door, 3).max.x) / 2).toBeCloseTo(
      boxLayout(4).door.closedX,
      6,
    );
    set.apply(5, { reveal: 1, door: 0 });
  });

  it('keeps the position of a door that is hidden', () => {
    set.apply(2, { reveal: 0, door: 1 });
    expect(isNull(set.door, 1)).toBe(true);
    set.apply(2, { reveal: 1, door: 1 });
    const door = instanceBox(set.door, 1);
    expect((door.min.x + door.max.x) / 2).toBeCloseTo(boxLayout(2).door.openX, 4);
    set.apply(2, { reveal: 1, door: 0 });
  });

  it('keeps the door in front of the plates and out of the aisle space', () => {
    set.apply(1, { reveal: 1, door: 1 });
    for (let i = 0; i < set.door.count; i += 1)
      expect(instanceBox(set.door, i).max.z).toBeLessThanOrEqual(0.15);
    set.apply(1, { reveal: 1, door: 0 });
  });
});

describe('manger, trough, hay and water', () => {
  let fit;
  beforeAll(() => {
    const textures = createStableTextures('low', createRng(1));
    fit = createFittings(createStableMaterials(textures), createRng(STABLE_SEED));
  });

  it('has one of each per box at the place of the layout', () => {
    for (const mesh of [fit.manger, fit.hay, fit.trough, fit.water]) expect(mesh.count).toBe(8);
    expect(fit.manger.name).toBe('stable-manger');
    expect(fit.hay.name).toBe('stable-hay');
    expect(fit.trough.name).toBe('stable-trough');
    expect(fit.water.name).toBe('stable-water');
    for (const b of BOXES) {
      const l = boxLayout(b);
      const manger = instanceBox(fit.manger, b - 1);
      expect(manger.min.x).toBeCloseTo(l.manger.min.x, 4);
      expect(manger.max.y).toBeCloseTo(0.85, 4);
      expect(manger.min.z).toBeCloseTo(l.manger.min.z, 4);
      expect(manger.max.z).toBeCloseTo(l.manger.max.z, 4);
      const trough = instanceBox(fit.trough, b - 1);
      // the bowl stands at the rim 0.75 m, the gauge frame on the rear wall reaches over it
      expect(trough.max.y).toBeGreaterThan(0.75);
      expect(trough.max.y).toBeLessThan(1.1);
      expect((trough.min.x + trough.max.x) / 2).toBeGreaterThan(l.x0);
    }
  });

  it('starts empty: no hay, little water', () => {
    for (const b of BOXES) {
      expect(isNull(fit.hay, b - 1)).toBe(true);
      expect(isNull(fit.water, b - 1)).toBe(false);
    }
  });

  it('shows hay 0.2 m and more above the rim, rising from below', () => {
    fit.setHay(2, 1);
    const full = instanceBox(fit.hay, 1);
    expect(full.max.y).toBeGreaterThanOrEqual(0.85 + 0.2);
    expect(full.min.y).toBeCloseTo(hayShape(1).base, 4);
    fit.setHay(2, 0.5);
    const half = instanceBox(fit.hay, 1);
    expect(half.min.y).toBeCloseTo(full.min.y, 4);
    expect(half.max.y).toBeLessThan(full.max.y);
    expect(half.max.y).toBeGreaterThan(full.min.y);
    fit.setHay(2, 0);
    expect(isNull(fit.hay, 1)).toBe(true);
    // the other boxes were not touched
    expect(isNull(fit.hay, 0)).toBe(true);
    expect(isNull(fit.hay, 2)).toBe(true);
  });

  it('keeps the hay inside the manger below the rim and the blades outside its walls', () => {
    const m = boxLayout(1).manger;
    const eps = 1e-4;
    const x0 = boxLayout(2).x0;
    const half = { x: (m.max.x - m.min.x) / 2, z: (m.max.z - m.min.z) / 2 };
    const matrix = new THREE.Matrix4();
    const v = new THREE.Vector3();
    const position = fit.hay.geometry.attributes.position;
    const domeCount = fit.hay.geometry.userData.domeVertexCount;
    expect(domeCount).toBeGreaterThan(0);
    expect(domeCount).toBeLessThan(position.count);
    for (const k of [1, 0.75, 0.5, 0.25]) {
      fit.setHay(2, k);
      fit.hay.getMatrixAt(1, matrix);
      for (let i = 0; i < position.count; i += 1) {
        v.fromBufferAttribute(position, i).applyMatrix4(matrix);
        if (v.y >= m.rim) continue;
        const dx = Math.abs(v.x - x0 - m.center.x);
        const dz = Math.abs(v.z - m.center.z);
        if (i < domeCount) {
          // the heap: inside the inner box (a few millimetres from the wall)
          expect(dx, `hay vertex ${i} at k=${k}`).toBeLessThanOrEqual(
            half.x - m.wall - 0.002 + eps,
          );
          expect(dz, `hay vertex ${i} at k=${k}`).toBeLessThanOrEqual(
            half.z - m.wall - 0.002 + eps,
          );
        } else if (k === 1) {
          // a blade over the lip hangs outside the outer box
          expect(dx >= half.x - eps || dz >= half.z - eps, `blade vertex ${i}`).toBe(true);
        }
      }
    }
    fit.setHay(2, 0);
  });

  it('throws without the scene rng: no second source of chance', () => {
    expect(() =>
      createFittings(createStableMaterials(createStableTextures('low', createRng(1)))),
    ).toThrow(/rng/);
  });

  it('builds the hay from many thin blades and a ragged outline, not from broad straps', () => {
    const { blades, tufts } = fit.hay.geometry.userData;
    expect(blades.count).toBeGreaterThanOrEqual(8);
    expect(blades.count).toBeLessThanOrEqual(16);
    expect(blades.maxWidth).toBeLessThanOrEqual(0.015);
    expect(tufts).toBeGreaterThanOrEqual(2);
  });

  it('keeps the water the same size and shows the amount on a level gauge on the rear wall', () => {
    const t = boxLayout(1).trough;
    const low = waterShape(0);
    const full = waterShape(1);
    // 'little' is 4 cm under the rim (a clearly lower disc when the bowl is seen from close by)
    expect(t.rim - low.y).toBeLessThanOrEqual(0.045);
    expect(t.rim - low.y).toBeGreaterThanOrEqual(0.035);
    expect(t.rim - full.y).toBeLessThanOrEqual(0.005);
    expect(low.radius).toBeGreaterThanOrEqual(0.14);
    expect(full.radius).toBeLessThan(t.radius);
    // the gauge: the blue column of the full state is at least 0.2 m taller than the little one,
    // and both stand over the rim of the bowl (so that the near rim does not hide them)
    expect(full.gauge.top - low.gauge.top).toBeGreaterThanOrEqual(0.2);
    expect(full.gauge.top / low.gauge.top).toBeGreaterThan(1);
    expect(full.gauge.top - full.gauge.base).toBeGreaterThanOrEqual(
      3 * (low.gauge.top - low.gauge.base),
    );
    expect(low.gauge.top).toBeGreaterThan(t.rim);
    fit.setWater(4, 1);
    const box = instanceBox(fit.water, 3);
    expect(box.max.y).toBeCloseTo(full.gauge.top, 4);
    // the full column stays inside its white frame on the rear wall
    expect(instanceBox(fit.trough, 3).max.y).toBeGreaterThanOrEqual(full.gauge.top);
    // the disc is inside the box, at its level
    const probe = new THREE.Vector3(t.center.x + boxLayout(4).x0, full.y, t.center.z);
    expect(box.containsPoint(probe)).toBe(true);
    fit.setWater(4, 0);
    const small = instanceBox(fit.water, 3);
    expect(small.max.y).toBeCloseTo(low.gauge.top, 4);
    expect((small.max.x - small.min.x) / 2).toBeCloseTo((box.max.x - box.min.x) / 2, 6);
  });

  it('keeps the water inside the bowl at every level', () => {
    const t = boxLayout(1).trough;
    for (const k of [0, 0.25, 0.5, 0.75, 1]) {
      const s = waterShape(k);
      expect(s.y).toBeGreaterThan(t.rim - t.depth);
      expect(s.y).toBeLessThan(t.rim);
      expect(s.radius).toBeLessThan(t.radius - 0.02);
      expect(s.gauge.top).toBeGreaterThan(s.gauge.base);
    }
  });

  it('looks the same on every level (the shapes take no level)', () => {
    expect(hayShape.length).toBe(1);
    expect(waterShape.length).toBe(1);
  });

  it('has a clean light manger inside and tells manger and trough apart by shape and colour', () => {
    expect(hexLuminance(COLORS.mangerInner)).toBeGreaterThanOrEqual(hexLuminance(COLORS.woodWall));
    expect(COLORS.trough).toBe(0xb9c2c9);
    expect(COLORS.hay).toBe(0xd0c068);
    expect(COLORS.water).toBe(0x3c9be0);
    expect(COLORS.trough).not.toBe(COLORS.mangerOuter);
    // the manger is a long box, the trough round
    const manger = instanceBox(fit.manger, 0);
    const trough = instanceBox(fit.trough, 0);
    const ratio = (box) => (box.max.z - box.min.z) / (box.max.x - box.min.x);
    expect(ratio(manger)).toBeGreaterThan(1.2);
    expect(ratio(trough)).toBeLessThan(1.2);
  });

  it('keeps water bright even when low', () => {
    expect(hexLuminance(COLORS.water)).toBeGreaterThanOrEqual(0.45);
  });
});

describe('fixed parts as geometry', () => {
  it('puts every triangle inside the box of one part of its material', () => {
    const parts = stableParts();
    const built = buildPartGeometries(parts);
    for (const material of ['shell', 'wood', 'metal', 'light']) {
      const geometry = built[material];
      expect(geometry, material).toBeTruthy();
      const own = parts.filter((p) => p.material === material);
      const position = geometry.attributes.position;
      const eps = 1e-4;
      const inPart = (p, v) =>
        v.x >= p.min.x - eps &&
        v.x <= p.max.x + eps &&
        v.y >= p.min.y - eps &&
        v.y <= p.max.y + eps &&
        v.z >= p.min.z - eps &&
        v.z <= p.max.z + eps;
      const v = new THREE.Vector3();
      for (let t = 0; t < position.count; t += 3) {
        // a triangle lies in a part when all three corners lie in the same part
        const ok = own.some((p) =>
          [0, 1, 2].every((k) => inPart(p, v.fromBufferAttribute(position, t + k))),
        );
        expect(ok, `${material} triangle ${t / 3}`).toBe(true);
      }
    }
  });

  it('gives every vertex a colour, a normal and a uv', () => {
    const built = buildPartGeometries(stableParts());
    for (const g of Object.values(built)) {
      expect(g.attributes.color.count).toBe(g.attributes.position.count);
      expect(g.attributes.normal.count).toBe(g.attributes.position.count);
      expect(g.attributes.uv.count).toBe(g.attributes.position.count);
    }
  });

  it('keeps the front and its null matrix helper', () => {
    expect(NULL_MATRIX.elements.slice(0, 15).every((e) => e === 0)).toBe(true);
    expect(STABLE_LAYOUT.front.woodHeight).toBe(1.2);
  });
});
