import * as THREE from 'three';
import { beforeAll, describe, expect, it } from 'vitest';
import { installFakeCanvas } from '../../../../tests/support/fake-canvas.js';
import { STABLE_SEED, createRng } from '../textures.js';
import { BAKED_LIGHT } from './baked-light.js';
import { luminanceOf } from './bedding.js';
import { STABLE_LAYOUT, aisleWindowX, boxLayout, stableParts } from './layout.js';
import { coatParams } from '../horse/coats.js';
import { DECOR_SHAPES } from './decor.js';
import { decorParts } from './decor-plan.js';
import {
  BAYER_4X4,
  COLORS,
  NULL_MATRIX,
  REVEAL_KEY,
  buildPartGeometries,
  FALLBACK_MEAN,
  FALLBACK_SEED,
  TEXTURE_REPEAT_M,
  TEXTURE_USERS,
  WOOD_CLADDING_LUMINANCE,
  WOOD_CLADDING_TINT,
  WOOD_TARGETS,
  woodTint,
  createFallbackTexture,
  createFittings,
  createFrontSet,
  createStableMaterials,
  createStableTextures,
  ditherVisible,
  hayShape,
  patchReveal,
  tintToward,
  waterShape,
} from './props.js';
import { stableAssetPlan } from './stable-asset-plan.js';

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
    textures = createStableTextures('low');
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

  it('makes the stand-ins of wood and straw square, at the edge of the plan of the level', () => {
    for (const [level, size] of [
      ['low', 128],
      ['medium', 256],
      ['high', 512],
    ]) {
      const t = createStableTextures(level);
      expect(t['stable-wood'].image.width).toBe(size);
      expect(t['stable-wood'].image.height).toBe(size);
      expect(t['stable-straw'].image.width).toBe(size);
    }
  });
});

describe('textures of the plan', () => {
  const fakeFile = () => {
    const t = new THREE.Texture({ width: 4, height: 4 });
    t.userData = {};
    return t;
  };

  it('has one texture per id of the plan of the level and none for the others', () => {
    for (const level of ['low', 'medium', 'high']) {
      expect(Object.keys(createStableTextures(level))).toEqual(
        stableAssetPlan(level).map((e) => e.id),
      );
    }
  });

  it('takes the file texture of an id and makes a stand-in only for a missing id', () => {
    const file = fakeFile();
    const t = createStableTextures('low', { textures: { 'stable-brick': file }, failed: [] });
    expect(t['stable-brick']).toBe(file);
    expect(t['stable-brick'].userData.fallback).toBeUndefined();
    for (const id of ['stable-wood', 'stable-straw', 'stable-paving']) {
      expect(t[id].userData.fallback, id).toBe(true);
    }
  });

  it('gives every canvas stand-in a seed of its own, apart from the seed of the scene', () => {
    const seeds = Object.values(FALLBACK_SEED);
    expect(Object.keys(FALLBACK_SEED)).toEqual(['stable-wood', 'stable-straw']);
    expect(new Set([...seeds, STABLE_SEED]).size).toBe(3);
    expect(() => createStableTextures('medium')).not.toThrow();
  });

  it('draws the canvas wood and straw the same with and without files for the other textures', () => {
    // a canvas double that records every call of the 2D context, per canvas
    const drawn = [];
    class RecordingCanvas {
      constructor(width, height) {
        this.width = width;
        this.height = height;
        const log = [];
        drawn.push(log);
        const image = (w, h) => ({ width: w, height: h, data: new Uint8ClampedArray(w * h * 4) });
        this.context = new Proxy(
          {},
          {
            get: (_t, key) => {
              if (key === 'createImageData' || key === 'getImageData') return image;
              if (key === 'createLinearGradient' || key === 'createRadialGradient') {
                return () => ({ addColorStop: () => {} });
              }
              return (...args) => log.push([String(key), ...args]);
            },
            set: (_t, key, value) => {
              log.push([`set ${String(key)}`, value]);
              return true;
            },
          },
        );
      }
      getContext() {
        return this.context;
      }
    }
    const saved = globalThis.OffscreenCanvas;
    globalThis.OffscreenCanvas = RecordingCanvas;
    try {
      createStableTextures('medium', null);
      const without = drawn.splice(0);
      const files = { 'stable-brick': fakeFile(), 'stable-paving': fakeFile() };
      createStableTextures('medium', { level: 'medium', textures: files, failed: [] });
      const withFiles = drawn.splice(0);
      expect(without.length).toBe(2); // wood and straw only
      expect(withFiles).toEqual(without);
      expect(without[0].length).toBeGreaterThan(10);
    } finally {
      globalThis.OffscreenCanvas = saved;
    }
  });

  it('takes a prepared file only at the edge that the plan of the level has', () => {
    // prepared for 'high' (512 px wood, brick ...), built as 'low' (128 px): the files do not fit
    const high = Object.fromEntries(stableAssetPlan('high').map(({ id }) => [id, fakeFile()]));
    const disposed = [];
    for (const [id, t] of Object.entries(high))
      t.addEventListener('dispose', () => disposed.push(id));
    const t = createStableTextures('low', { level: 'high', textures: high, failed: [] });
    for (const { id } of stableAssetPlan('low')) {
      expect(t[id].userData.fallback, id).toBe(true);
    }
    expect(Object.keys(t)).toEqual(stableAssetPlan('low').map((e) => e.id));
    // every prepared texture that is not used is released, none stays behind
    expect(disposed.sort()).toEqual(Object.keys(high).sort());
  });

  it('keeps a prepared file of an id whose edge is the same on both levels', () => {
    // 'medium' and 'high' both use 256 px for plaster, tiles and rubber
    const files = Object.fromEntries(
      ['stable-plaster', 'stable-tiles', 'stable-rubber', 'stable-wood'].map((id) => [
        id,
        fakeFile(),
      ]),
    );
    const t = createStableTextures('medium', { level: 'high', textures: files, failed: [] });
    for (const id of ['stable-plaster', 'stable-tiles', 'stable-rubber']) {
      expect(t[id], id).toBe(files[id]);
    }
    expect(t['stable-wood'].userData.fallback).toBe(true); // 512 px file, 256 px plan
  });

  it('gives a stand-in the mean colour of its file: plain colour for the textures without canvas', () => {
    for (const id of [
      'stable-paving',
      'stable-brick',
      'stable-plaster',
      'stable-tiles',
      'stable-rubber',
    ]) {
      const t = createFallbackTexture(id, 256);
      expect(t.isDataTexture, id).toBe(true);
      const [r, g, b] = FALLBACK_MEAN[id].map((c) => Math.round(c * 255));
      expect(Array.from(t.image.data.slice(0, 4)), id).toEqual([r, g, b, 255]);
    }
  });

  it('sets the repeat from the metres per repetition', () => {
    for (const [id, metres] of Object.entries(TEXTURE_REPEAT_M)) {
      const t = createFallbackTexture(id, 128);
      expect(t.repeat.x, id).toBeCloseTo(1 / metres, 9);
      expect(t.wrapS).toBe(THREE.RepeatWrapping);
    }
  });

  it('tints the cladding under 1.2 m to the target luminance 0.45 (the trough corner stays bright)', () => {
    const mean = new THREE.Color().setRGB(...FALLBACK_MEAN['stable-wood'], THREE.SRGBColorSpace);
    const lum = 0.2126 * mean.r + 0.7152 * mean.g + 0.0722 * mean.b;
    expect(lum * WOOD_CLADDING_TINT).toBeCloseTo(0.45, 6);
    const built = buildPartGeometries(stableParts(), 'low');
    const color = built.wood.attributes.color;
    const position = built.wood.attributes.position;
    const normal = built.wood.attributes.normal;
    // the rear wall below 1.2 m (its face at z = -3.5) carries the tint and the light of the box
    // (STA-025b: only the face towards the box is built), the partitions and the rails do not
    let tinted = 0;
    for (let i = 0; i < position.count; i += 1) {
      if (position.getZ(i) <= -3.5 + 1e-6 && position.getY(i) <= 1.2 && normal.getZ(i) > 0.5) {
        expect(color.getX(i)).toBeCloseTo(WOOD_CLADDING_TINT * BAKED_LIGHT.box[0], 5);
        tinted += 1;
      }
    }
    expect(tinted).toBeGreaterThan(0);
  });

  it('tints a surface with a texture toward its colour: tint times mean is the colour', () => {
    const [r, g, b] = tintToward('stable-brick', 0xd9a58a);
    const mean = new THREE.Color().setRGB(...FALLBACK_MEAN['stable-brick'], THREE.SRGBColorSpace);
    const target = new THREE.Color(0xd9a58a);
    expect(r * mean.r).toBeCloseTo(target.r, 6);
    expect(g * mean.g).toBeCloseTo(target.g, 6);
    expect(b * mean.b).toBeCloseTo(target.b, 6);
  });
});

describe('materials of the surfaces', () => {
  const sharedKey = (m) => `${m.type}|${m.vertexColors}|${Boolean(m.map)}|${m.side}`;

  it('has the new meshes of the surfaces with a Lambert material, a map and vertex colours', () => {
    const m = createStableMaterials(createStableTextures('medium'));
    for (const key of ['paving', 'brick', 'tiles', 'rubber', 'shell']) {
      expect(m[key].isMeshLambertMaterial, key).toBe(true);
      expect(m[key].vertexColors, key).toBe(true);
      expect(m[key].map, key).toBeTruthy();
    }
    const low = createStableMaterials(createStableTextures('low'));
    expect(low.shell.map).toBeNull();
    for (const key of ['paving', 'brick']) expect(low[key].map, key).toBeTruthy();
  });

  it('reuses a shader program of today for every new material', () => {
    const m = createStableMaterials(createStableTextures('medium'));
    const today = sharedKey(m.wood);
    for (const key of ['paving', 'brick', 'tiles', 'rubber', 'shell']) {
      expect(sharedKey(m[key]), key).toBe(today);
    }
    expect(sharedKey(createStableMaterials(createStableTextures('low')).shell)).toBe(
      sharedKey(m.metal),
    );
  });

  it('shows the same texture of an id on every material that uses it', () => {
    const textures = createStableTextures('high');
    const m = createStableMaterials(textures);
    for (const [id, users] of Object.entries(TEXTURE_USERS)) {
      for (const key of users) expect(m[key].map, `${id} ${key}`).toBe(textures[id]);
    }
  });
});

describe('front set', () => {
  let set;
  beforeAll(() => {
    const textures = createStableTextures('low');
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

  // the bolt of the door (A15) and the tints of the front plate (A20)
  const lum = ([r, g, b]) => 0.2126 * r + 0.7152 * g + 0.0722 * b;
  const rows = (g) => {
    const { position, normal, color } = g.attributes;
    return Array.from({ length: position.count }, (_, i) => ({
      p: [position.getX(i), position.getY(i), position.getZ(i)],
      n: [normal.getX(i), normal.getY(i), normal.getZ(i)],
      c: [color.getX(i), color.getY(i), color.getZ(i)],
    }));
  };
  const boltOf = () =>
    rows(set.door.geometry).filter(
      (q) => q.p[2] > STABLE_LAYOUT.door.z1 + 1e-6 && q.p[1] > 1.07 && q.p[1] < 1.15,
    );

  it('puts a bolt on the door blade at 1.08 .. 1.14 m, standing out by at most 0.035 m, in metal grey', () => {
    const bolt = boltOf();
    expect(bolt.length).toBeGreaterThanOrEqual(8); // the bar has at least four faces of two triangles
    for (const q of bolt) {
      expect(q.p[1]).toBeGreaterThanOrEqual(1.08 - 1e-6);
      expect(q.p[1]).toBeLessThanOrEqual(1.14 + 1e-6);
      expect(q.p[2]).toBeLessThanOrEqual(STABLE_LAYOUT.door.z1 + 0.035 + 1e-6);
      // grey metal, not black: neither a slot nor a hole in the door
      expect(lum(q.c)).toBeGreaterThan(0.2);
      expect(Math.max(...q.c) - Math.min(...q.c)).toBeLessThan(0.1);
    }
    const height = Math.max(...bolt.map((q) => q.p[1])) - Math.min(...bolt.map((q) => q.p[1]));
    expect(height).toBeLessThanOrEqual(0.04);
    // the top of the bar is lighter than its front
    const top = bolt.filter((q) => q.n[1] > 0.9);
    const frontFace = bolt.filter((q) => q.n[2] > 0.9);
    expect(top.length).toBeGreaterThan(0);
    expect(lum(top[0].c)).toBeGreaterThan(lum(frontFace[0].c));
  });

  it('puts the bolt on the closing edge of the door (the side it slides away from)', () => {
    const bolt = boltOf();
    const xs = bolt.map((q) => q.p[0]);
    const door = STABLE_LAYOUT.door;
    // the door slides towards +x to open, so it closes at -x
    expect(Math.min(...xs)).toBeGreaterThanOrEqual(-door.width / 2 + 0.1 - 1e-6);
    expect(Math.max(...xs)).toBeLessThanOrEqual(-door.width / 2 + 0.45 + 1e-6);
  });

  it('moves the bolt with the door blade when it opens', () => {
    const bolt = boltOf();
    const matrix = new THREE.Matrix4();
    const worldX = () => {
      set.door.getMatrixAt(2, matrix);
      return new THREE.Vector3(...bolt[0].p).applyMatrix4(matrix).x;
    };
    set.apply(3, { reveal: 1, door: 0 });
    const shut = worldX();
    set.apply(3, { reveal: 1, door: 1 });
    expect(worldX() - shut).toBeCloseTo(1.23, 3);
    set.apply(3, { reveal: 1, door: 0 });
  });

  it('tints the front plate: the kick strip under 0.09 m and the edges are darker than the face', () => {
    const plate = rows(set.frontWood.geometry);
    const face = plate.filter((q) => q.n[2] > 0.9 && q.p[1] > 0.1);
    const kick = plate.filter((q) => q.n[2] > 0.9 && q.p[1] < 0.09 - 1e-6);
    const edges = plate.filter((q) => Math.abs(q.n[2]) < 0.1);
    expect(face.length).toBeGreaterThan(0);
    expect(kick.length).toBeGreaterThan(0);
    expect(edges.length).toBeGreaterThan(0);
    const brightest = Math.max(...face.map((q) => lum(q.c)));
    for (const q of kick) expect(lum(q.c)).toBeLessThan(brightest * 0.8);
    for (const q of edges) expect(lum(q.c)).toBeLessThan(brightest);
  });

  it('frames the partitions darker than their wood (rail and base use the colour of the rail)', () => {
    const wood = luminanceOf(FALLBACK_MEAN['stable-wood']);
    for (const name of ['partition.1.rail', 'partition.1.base']) {
      const part = stableParts('low').find((q) => q.name === name);
      const g = buildPartGeometries([part], 'low').wood;
      const color = g.getAttribute('color');
      const linear = new THREE.Color().setRGB(color.getX(0), color.getY(0), color.getZ(0));
      expect(luminanceOf(linear.convertLinearToSRGB().toArray()), name).toBeLessThan(wood * 0.7);
    }
  });
});

describe('manger, trough, hay and water', () => {
  let fit;
  beforeAll(() => {
    const textures = createStableTextures('low');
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
    expect(() => createFittings(createStableMaterials(createStableTextures('low')))).toThrow(/rng/);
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
    // the wall wood is a tinted texture: compare with the luminance it really gets (linear), the
    // cladding target or the mean of the wood file, whichever is brighter
    const linearLuminance = (rgb) => {
      const c = new THREE.Color().setRGB(...rgb, THREE.SRGBColorSpace);
      return 0.2126 * c.r + 0.7152 * c.g + 0.0722 * c.b;
    };
    const inner = linearLuminance([
      (COLORS.mangerInner >> 16) / 255,
      ((COLORS.mangerInner >> 8) & 255) / 255,
      (COLORS.mangerInner & 255) / 255,
    ]);
    expect(COLORS.woodWall).toBeUndefined();
    expect(inner).toBeGreaterThanOrEqual(
      Math.max(WOOD_CLADDING_LUMINANCE, linearLuminance(FALLBACK_MEAN['stable-wood'])),
    );
    expect(COLORS.trough).toBe(0xb9c2c9);
    expect(COLORS.hay).toBe(0xb7c06a); // greener than the straw (STA-025b)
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
  it('puts every triangle inside the box of one part of its material, on every level', () => {
    for (const level of ['low', 'medium', 'high']) assertTrianglesInParts(level);
  });

  function assertTrianglesInParts(level) {
    const parts = stableParts(level);
    const built = buildPartGeometries(parts, level);
    for (const material of [
      'shell',
      'wood',
      'metal',
      'light',
      'paving',
      'brick',
      'tiles',
      'rubber',
    ]) {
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
        expect(ok, `${level} ${material} triangle ${t / 3}`).toBe(true);
      }
    }
  }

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

// --- STA-025b: cells, baked light, tints, new meshes ------------------------------------------------

describe('details of the fixed parts (STA-025b)', () => {
  const lum = ([r, g, b]) => 0.2126 * r + 0.7152 * g + 0.0722 * b;
  const x0 = (box) => boxLayout(box).x0;
  const all = (level) => [...stableParts(level), ...decorParts(level)];
  const built = (level, parts = all(level)) =>
    buildPartGeometries(parts, level, { shapes: DECOR_SHAPES });
  /** The vertices of a geometry: position, normal and colour (linear). */
  const vertices = (g) => {
    const { position, normal, color } = g.attributes;
    return Array.from({ length: position.count }, (_, i) => ({
      p: [position.getX(i), position.getY(i), position.getZ(i)],
      n: [normal.getX(i), normal.getY(i), normal.getZ(i)],
      c: [color.getX(i), color.getY(i), color.getZ(i)],
    }));
  };
  const at = (list, x, y, z, ny) =>
    list.find(
      (v) =>
        Math.abs(v.p[0] - x) < 1e-4 &&
        Math.abs(v.p[1] - y) < 1e-4 &&
        Math.abs(v.p[2] - z) < 1e-4 &&
        (ny === undefined || Math.abs(v.n[1] - ny) < 1e-3),
    );
  const meanLuminance = (id) =>
    lum(new THREE.Color().setRGB(...FALLBACK_MEAN[id], THREE.SRGBColorSpace).toArray());

  describe('cells', () => {
    it('cuts the aisle floor at the columns of 1.8 m and at the rows of the light', () => {
      const parts = stableParts('low').filter((p) => p.name === 'floor.aisle');
      const v = vertices(built('low', parts).paving);
      const xs = new Set(v.map((q) => +q.p[0].toFixed(4)));
      const zs = new Set(v.map((q) => +q.p[2].toFixed(4)));
      for (let k = 1; k <= 15; k += 1)
        expect(xs.has(+(k * 1.8).toFixed(4)), `x ${k * 1.8}`).toBe(true);
      for (const z of [0, 0.3, 2.0, 3.6, 4.0]) expect(zs.has(z), `z ${z}`).toBe(true);
    });

    it('leaves the windows of the aisle wall open: no triangle of the wall inside an opening', () => {
      const g = built('high').shell;
      const { position } = g.attributes;
      const holes = Array.from({ length: 8 }, (_, i) => aisleWindowX(i));
      for (let t = 0; t < position.count; t += 3) {
        const centre = [0, 1, 2].map((k) => {
          const i = t + k;
          return [position.getX(i), position.getY(i), position.getZ(i)];
        });
        const m = [0, 1, 2].map((a) => (centre[0][a] + centre[1][a] + centre[2][a]) / 3);
        if (m[2] < 3.99 || m[2] > 4.11) continue;
        for (const [a, b] of holes) {
          const inside =
            m[0] > a + 1e-6 && m[0] < b - 1e-6 && m[1] > 1.5 + 1e-6 && m[1] < 2.6 - 1e-6;
          expect(inside, `triangle ${t / 3} in the window ${a}`).toBe(false);
        }
      }
    });
  });

  describe('baked light', () => {
    const paving = vertices(built('low').paving);

    it('puts a warm spot on the floor under the lamps of boxes 1, 3, 5 and 7 and none under 2, 4, 6', () => {
      for (const lamp of [1, 3, 5, 7]) {
        const under = at(paving, x0(lamp) + 1.8, 0, 2.0, 1);
        expect(under, `lamp ${lamp}`).toBeTruthy();
        for (const other of [2, 4, 6]) {
          const away = at(paving, x0(other) + 1.8, 0, 2.0, 1);
          expect(lum(under.c)).toBeGreaterThan(lum(away.c));
        }
        expect(under.c[0] / under.c[2]).toBeGreaterThan(
          at(paving, x0(2) + 1.8, 0, 2.0, 1).c[0] / at(paving, x0(2) + 1.8, 0, 2.0, 1).c[2],
        );
      }
    });

    it('puts a spot in front of every window of the aisle', () => {
      for (let box = 1; box <= 8; box += 1) {
        const window = at(paving, x0(box) + 1.8, 0, 3.6, 1);
        const between = at(paving, x0(box), 0, 3.6, 1);
        expect(lum(window.c), `box ${box}`).toBeGreaterThan(lum(between.c));
      }
    });

    it('is darker at the fronts and at the wall than in the middle of the aisle', () => {
      for (const x of [3.6, 10.8, 18]) {
        const middle = lum(at(paving, x, 0, 2.0, 1).c);
        expect(lum(at(paving, x, 0, 0, 1).c)).toBeLessThan(middle);
        expect(lum(at(paving, x, 0, 4.0, 1).c)).toBeLessThan(middle);
      }
    });

    it('makes a wall darker at its foot and under the ceiling than at the height of the eye', () => {
      const shell = vertices(built('low').shell).filter((q) => Math.abs(q.p[2] - 4.0) < 1e-6);
      const find = (x, y) =>
        shell.find((q) => Math.abs(q.p[0] - x) < 1e-4 && Math.abs(q.p[1] - y) < 1e-4);
      const column = shell.find((q) => Math.abs(q.p[1] - 1.2) < 1e-4).p[0];
      expect(lum(find(column, 1.2).c)).toBeLessThan(lum(find(column, 1.5).c));
      const top = shell.find((q) => Math.abs(q.p[1] - 3.6) < 1e-4).p[0];
      expect(lum(find(top, 3.6).c)).toBeLessThan(lum(find(top, 2.6).c));
    });

    // The wall of the aisle is brick below 1.2 m and plaster above. The vertex colour of the brick is
    // a tint over the dark brick, so the comparison with the plaster is made on what is drawn:
    // the vertex colour times the mean colour of its texture (the comparison basis in the appendix).
    describe.each(['low', 'medium'])('the wall of the aisle on %s', (level) => {
      const g = built(level);
      const shellOf = (list, y) => list.filter((q) => Math.abs(q.p[1] - y) < 1e-4);
      const wall = (list) => list.filter((q) => Math.abs(q.p[2] - 4.0) < 1e-6 && q.n[2] < -0.5);
      // the plaster has a texture from medium up; on low the vertex colour is all there is
      const plasterId = level === 'low' ? null : 'stable-plaster';
      const drawn = (q, id) => {
        if (!id) return lum(q.c);
        const mean = new THREE.Color().setRGB(...FALLBACK_MEAN[id], THREE.SRGBColorSpace).toArray();
        return lum([q.c[0] * mean[0], q.c[1] * mean[1], q.c[2] * mean[2]]);
      };
      const brick = wall(vertices(g.brick));
      const shell = wall(vertices(g.shell));

      it('has a brick wall whose foot is darker than the same column at 1.2 m, and darker than the plaster at 1.5 m', () => {
        const feet = shellOf(brick, 0);
        expect(feet.length).toBeGreaterThan(2);
        const plaster15 = shellOf(shell, 1.5);
        expect(plaster15.length).toBeGreaterThan(0);
        for (const foot of feet) {
          const up = brick.find(
            (q) => Math.abs(q.p[0] - foot.p[0]) < 1e-4 && Math.abs(q.p[1] - 1.2) < 1e-4,
          );
          if (up) expect(lum(foot.c), `column ${foot.p[0]}`).toBeLessThan(lum(up.c));
          for (const eye of plaster15) {
            expect(drawn(foot, 'stable-brick'), `column ${foot.p[0]}`).toBeLessThan(
              drawn(eye, plasterId),
            );
          }
        }
      });

      it('has a ceiling edge of the plaster that is darker than the plaster at 1.5 m', () => {
        const edge = shellOf(shell, 3.6);
        const eye = shellOf(shell, 1.5);
        expect(edge.length).toBeGreaterThan(0);
        expect(eye.length).toBeGreaterThan(0);
        for (const q of edge) {
          for (const e of eye) expect(drawn(q, plasterId)).toBeLessThan(drawn(e, plasterId));
        }
      });
    });

    it('leaves the paving of the yard unlit: it is outside, every vertex keeps the colour of the surface', () => {
      for (const level of ['low', 'high']) {
        const lit = vertices(built(level).paving);
        const plain = vertices(
          buildPartGeometries(all(level), level, { shapes: DECOR_SHAPES, bake: false }).paving,
        );
        // the four corners of the yard paving (x -4.2 .. 0, z -1 .. 5), the aisle floor is z 0 .. 4
        const yard = lit
          .map((q, i) => [q, plain[i]])
          .filter(([q]) => q.p[0] <= 1e-6 && (q.p[2] === -1 || q.p[2] === 5));
        expect(yard.length, level).toBeGreaterThanOrEqual(4);
        for (const [q, base] of yard) {
          for (let k = 0; k < 3; k += 1)
            expect(q.c[k], `${level} ${q.p}`).toBeCloseTo(base.c[k], 6);
        }
      }
    });

    it('is at least 1 for everything inside a box: no colour is darker than without the baked light', () => {
      for (const level of ['low', 'high']) {
        const lit = built(level);
        const plain = buildPartGeometries(all(level), level, { shapes: DECOR_SHAPES, bake: false });
        let checked = 0;
        for (const material of ['shell', 'wood', 'metal', 'paving', 'brick', 'bales']) {
          const a = vertices(lit[material]);
          const b = vertices(plain[material]);
          expect(a.length, `${level} ${material}`).toBe(b.length);
          a.forEach((q, i) => {
            if (!(q.p[2] < -0.05 && q.p[2] > -3.8 && q.p[0] > 0)) return;
            checked += 1;
            for (let k = 0; k < 3; k += 1) {
              expect(q.c[k], `${level} ${material} ${q.p}`).toBeGreaterThanOrEqual(
                b[i].c[k] - 1e-6,
              );
            }
          });
        }
        expect(checked, level).toBeGreaterThan(200);
      }
    });

    it('keeps the bright inside of a box: the floor of a box is as bright as the aisle floor', () => {
      const g = built('low');
      const floorBox = vertices(g.shell).filter((v) => v.p[1] === 0 && v.n[1] > 0.5 && v.p[2] < 0);
      const aisle = at(paving, x0(2) + 1.0, 0, 1.0);
      for (const q of floorBox) expect(lum(q.c)).toBeGreaterThan(lum(aisle?.c ?? [0, 0, 0]) * 0.9);
    });

    it.each(['low', 'medium', 'high'])(
      'makes the wash bay floor round the drain darker than the floor 1.5 m away on %s',
      (level) => {
        const d = STABLE_LAYOUT.washBay.drain;
        const lists = built(level);
        const list = [...vertices(lists.paving), ...vertices(lists.rubber)].filter(
          (q) => q.p[0] >= STABLE_LAYOUT.washBay.x0,
        );
        const near = list.filter(
          (q) => Math.hypot(q.p[0] - d.x, q.p[2] - d.z) < 0.7 && q.n[1] > 0.5,
        );
        const far = list.filter(
          (q) => Math.hypot(q.p[0] - d.x, q.p[2] - d.z) > 1.2 && q.n[1] > 0.5 && q.p[1] < 0.01,
        );
        expect(near.length).toBeGreaterThan(0);
        expect(far.length).toBeGreaterThan(0);
        const mean = (rows) => rows.reduce((s, q) => s + lum(q.c), 0) / rows.length;
        expect(mean(near)).toBeLessThan(mean(far));
        // no warm glow on the floor of the wash bay (it would cancel the wet look)
        expect(
          decorParts(level).filter(
            (p) => /^glow\.floor/.test(p.name) && p.max.x > STABLE_LAYOUT.washBay.x0,
          ),
        ).toEqual([]);
      },
    );

    it('does not bake light into the lamps and the glow', () => {
      const g = built('high');
      for (const key of ['light', 'glow']) {
        const { color } = g[key].attributes;
        for (let i = 0; i < color.count; i += 1) {
          expect(Math.max(color.getX(i), color.getY(i), color.getZ(i))).toBeLessThanOrEqual(1.0001);
        }
      }
    });
  });

  describe('tints of the wood', () => {
    // the tints are the luminance before the light; inside a box the light is up to 8 percent brighter
    const BOX_LIGHT = 1.08;
    const woodOf = (name, level = 'medium') =>
      vertices(
        built(
          level,
          stableParts(level).filter((p) => p.name === name),
        ).wood,
      );

    it('keeps the band behind the heads dark: tint times mean at most 0.178, 0.15 under every coat', () => {
      // the tint is rated without the baked light (the light of a box is up to 8 percent brighter)
      const band = woodTint(WOOD_TARGETS.band) * meanLuminance('stable-wood');
      expect(band).toBeLessThanOrEqual(0.178);
      for (const coat of ['palomino', 'grey']) {
        const base = coatParams(coat).base;
        const horse = lum(new THREE.Color().setRGB(...base, THREE.SRGBColorSpace).toArray());
        expect(horse - band, coat).toBeGreaterThanOrEqual(0.15);
      }
      for (const q of woodOf('rearWall.band')) {
        const surface = lum(q.c) * meanLuminance('stable-wood');
        expect(surface).toBeLessThanOrEqual(0.178 * BOX_LIGHT);
        expect(surface).toBeGreaterThan(0.1);
      }
    });

    it('makes the ceiling 0.48 and the beams 0.19 bright (before the light)', () => {
      expect(woodTint(WOOD_TARGETS.band) * meanLuminance('stable-wood')).toBeCloseTo(
        WOOD_TARGETS.band,
        6,
      );
      const beam = woodOf('beam.1', 'low');
      const ceiling = woodOf('ceiling', 'low');
      expect(beam.length).toBeGreaterThan(0);
      for (const q of beam) {
        expect(lum(q.c) * meanLuminance('stable-wood')).toBeLessThanOrEqual(
          WOOD_TARGETS.beam * BOX_LIGHT,
        );
        expect(lum(q.c) * meanLuminance('stable-wood')).toBeGreaterThan(WOOD_TARGETS.beam * 0.8);
      }
      for (const q of ceiling) {
        expect(lum(q.c) * meanLuminance('stable-wood')).toBeLessThanOrEqual(
          WOOD_TARGETS.ceiling * BOX_LIGHT,
        );
        expect(lum(q.c) * meanLuminance('stable-wood')).toBeGreaterThan(WOOD_TARGETS.ceiling * 0.7);
      }
    });
  });

  describe('new meshes', () => {
    it('has bales on medium and high only, glow on medium and high only', () => {
      const empty = (g) => (g.attributes.position?.count ?? 0) === 0;
      expect(empty(built('low').bales)).toBe(true);
      expect(empty(built('low').glow)).toBe(true);
      for (const level of ['medium', 'high']) {
        expect(empty(built(level).bales), level).toBe(false);
        expect(empty(built(level).glow), level).toBe(false);
      }
    });

    it('draws the bales on the straw texture with vertex colours and the glow with vertex colours only', () => {
      const m = createStableMaterials(createStableTextures('medium'));
      expect(m.bales.vertexColors).toBe(true);
      expect(m.bales.map).toBe(m.hay.map);
      expect(TEXTURE_USERS['stable-straw']).toContain('bales');
      expect(m.glow.isMeshBasicMaterial).toBe(true);
      expect(m.glow.blending).toBe(THREE.AdditiveBlending);
      expect(m.glow.transparent).toBe(true);
      expect(m.glow.depthWrite).toBe(false);
      expect(m.glow.map).toBeNull();
    });

    it('makes the hay greener than the straw (both in the tint of the straw texture)', () => {
      expect(COLORS.hay).toBe(0xb7c06a);
      const m = createStableMaterials(createStableTextures('low'));
      const hay = m.hay.color;
      expect(hay.g / hay.r).toBeGreaterThan(m.bedding.color.g / m.bedding.color.r);
    });

    it('gives every vertex a colour, a normal and a uv with the decoration, on every level', () => {
      for (const level of ['low', 'medium', 'high']) {
        for (const g of Object.values(built(level))) {
          expect(g.attributes.color?.count ?? 0).toBe(g.attributes.position?.count ?? 0);
          expect(g.attributes.normal?.count ?? 0).toBe(g.attributes.position?.count ?? 0);
          expect(g.attributes.uv?.count ?? 0).toBe(g.attributes.position?.count ?? 0);
        }
      }
    });

    it('puts every triangle of every mesh inside the box of one part of its material', () => {
      const eps = 1e-4;
      for (const level of ['low', 'medium', 'high']) {
        const parts = all(level);
        const g = built(level, parts);
        const v = new THREE.Vector3();
        for (const [material, geometry] of Object.entries(g)) {
          const own = parts.filter((p) => p.material === material);
          const { position } = geometry.attributes;
          for (let t = 0; t < (position?.count ?? 0); t += 3) {
            const ok = own.some((p) =>
              [0, 1, 2].every((k) => {
                v.fromBufferAttribute(position, t + k);
                return (
                  v.x >= p.min.x - eps &&
                  v.x <= p.max.x + eps &&
                  v.y >= p.min.y - eps &&
                  v.y <= p.max.y + eps &&
                  v.z >= p.min.z - eps &&
                  v.z <= p.max.z + eps
                );
              }),
            );
            expect(ok, `${level} ${material} triangle ${t / 3}`).toBe(true);
          }
        }
      }
    });
  });

  describe('tint of the front decoration on the real Lambert shader', () => {
    it('declares aTint and aTintMask and multiplies the vertex colour after color_vertex', () => {
      const material = new THREE.MeshLambertMaterial({ vertexColors: true });
      patchReveal(material);
      const shader = {
        vertexShader: THREE.ShaderLib.lambert.vertexShader,
        fragmentShader: THREE.ShaderLib.lambert.fragmentShader,
        uniforms: {},
      };
      material.onBeforeCompile(shader, {});
      expect(shader.vertexShader).toContain('attribute vec3 aTint;');
      expect(shader.vertexShader).toContain('attribute float aTintMask;');
      const line = 'vColor.rgb *= mix(vec3(1.0), aTint, aTintMask);';
      expect(shader.vertexShader).toContain(line);
      expect(shader.vertexShader.indexOf('#include <color_vertex>')).toBeLessThan(
        shader.vertexShader.indexOf(line),
      );
      expect(material.customProgramCacheKey()).toBe(REVEAL_KEY);
    });
  });
});
