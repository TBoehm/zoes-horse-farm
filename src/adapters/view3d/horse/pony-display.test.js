// The pony as a display object (STA-009): every combination draws, shares its geometry, costs no more
// than the horse, stays inside its bounding sphere and can change its size without a half picture.
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { createGpuTracker } from '../../../../tests/support/gpu-tracker.js';
import { sceneStats } from '../../../../tests/support/scene-stats.js';
import { createRng } from '../textures.js';
import { createGeometryCache } from './geometry-cache.js';
import { bitRingPoint } from './geometry.js';
import { reinDrape } from './rein-drape.js';
import { createHorse } from './index.js';
import { profileFor, restPoint } from './profile.js';
import { horseTriangles } from './render-metrics.js';

const HALT = { gait: 'halt', speed: 0, turnRate: 0, y: 0 };
const WALK = { gait: 'walk', speed: 1.5, turnRate: 0, y: 0 };
const DT = 1 / 60;
const LEVELS = ['low', 'medium', 'high'];
const BARE = { rider: false, tack: false };

const bodyOf = (horse) => horse.object.getObjectByName('horse-body');
const calmOf = (horse) => horse.object.getObjectByName('horse-calm');
const meshOf = (horse) => (calmOf(horse)?.visible ? calmOf(horse) : bodyOf(horse));

function visibleMeshNames(object) {
  const names = [];
  object.traverseVisible((o) => o.isMesh && names.push(o.name));
  return names.sort();
}

function coatUniforms(horse) {
  const shader = {
    uniforms: {},
    vertexShader: '#include <common>\n#include <begin_vertex>',
    fragmentShader:
      '#include <common>\n#include <color_fragment>\n#include <roughnessmap_fragment>',
  };
  meshOf(horse).material.onBeforeCompile(shader);
  return shader.uniforms;
}

/** Positions of the vertices of the shown body in the frame of `horse.object`. */
function shownPositions(horse, step = 1) {
  const mesh = meshOf(horse);
  horse.object.updateMatrixWorld(true);
  const inverse = new THREE.Matrix4().copy(horse.object.matrixWorld).invert();
  const m = new THREE.Matrix4().multiplyMatrices(inverse, mesh.matrixWorld);
  const count = mesh.geometry.attributes.position.count;
  const out = [];
  const v = new THREE.Vector3();
  for (let i = 0; i < count; i += step) {
    if (mesh.isSkinnedMesh) mesh.getVertexPosition(i, v);
    else v.fromBufferAttribute(mesh.geometry.attributes.position, i);
    v.applyMatrix4(m);
    out.push(v.x, v.y, v.z);
  }
  return out;
}

const maxDiff = (a, b) => a.reduce((w, x, i) => Math.max(w, Math.abs(x - b[i])), 0);

describe('the pony draws in every combination', () => {
  for (const rider of [false, true]) {
    for (const tack of [false, true]) {
      for (const tier of ['full', 'calm']) {
        for (const quality of LEVELS) {
          it(`rider ${rider}, tack ${tack}, ${tier}, ${quality}: same meshes as the horse, no more cost`, () => {
            const make = (size) => createHorse({ size, rider, tack, tier, quality });
            const pony = make('pony');
            const horse = make('horse');
            expect(pony.size).toBe('pony');
            for (let i = 0; i < 5; i++) pony.update(DT, WALK);
            for (let i = 0; i < 5; i++) horse.update(DT, WALK);
            expect(visibleMeshNames(pony.object)).toEqual(visibleMeshNames(horse.object));
            const a = sceneStats(pony.object);
            const b = sceneStats(horse.object);
            expect(a.calls).toBe(b.calls);
            expect(a.triangles).toBeLessThanOrEqual(b.triangles);
            expect(a.triangles).toBeGreaterThan(0);
            pony.dispose();
            horse.dispose();
          });
        }
      }
    }
  }

  it('the pony is lower than the horse: its highest point is at least 0.25 m lower', () => {
    const pony = createHorse({ size: 'pony', ...BARE, quality: 'low', tier: 'calm' });
    const p = shownPositions(pony);
    let top = -Infinity;
    for (let i = 1; i < p.length; i += 3) top = Math.max(top, p[i]);
    const horse = createHorse({ ...BARE, quality: 'low', tier: 'calm' });
    const q = shownPositions(horse);
    let topHorse = -Infinity;
    for (let i = 1; i < q.length; i += 3) topHorse = Math.max(topHorse, q[i]);
    expect(topHorse - top).toBeGreaterThan(0.25);
  });
});

describe('calm pony', () => {
  it('is the low body baked in the calm pose: the same places as the fresh low pony (1e-4 m)', () => {
    const calm = createHorse({ size: 'pony', ...BARE, quality: 'high', tier: 'calm' });
    const full = createHorse({ size: 'pony', ...BARE, quality: 'low' });
    full.update(0, HALT);
    expect(maxDiff(shownPositions(calm), shownPositions(full))).toBeLessThan(1e-4);
    calm.dispose();
    full.dispose();
  });
});

describe('bounding sphere of the pony', () => {
  it('holds every vertex in 20 s of standing, walking and turning', () => {
    const horse = createHorse({ size: 'pony', ...BARE, quality: 'low', cull: true });
    const s = horse.boundingSphere;
    expect(s.radius).toBeCloseTo(2.3, 9);
    let worst = 0;
    const script = [
      [HALT, 7],
      [WALK, 7],
      [{ gait: 'walk', speed: 1.2, turnRate: 0.9, y: 0 }, 6],
    ];
    let frame = 0;
    for (const [state, seconds] of script) {
      for (let i = 0; i < seconds * 60; i++) {
        horse.update(DT, state);
        if (frame++ % 15 !== 0) continue;
        const p = shownPositions(horse, 5);
        for (let k = 0; k < p.length; k += 3) {
          worst = Math.max(
            worst,
            Math.hypot(p[k] - s.center.x, p[k + 1] - s.center.y, p[k + 2] - s.center.z),
          );
        }
      }
    }
    expect(worst).toBeLessThan(s.radius);
    // the sphere sits in the frame of the rig, shifted by the reference point of the pony
    expect(s.center.z).toBeCloseTo(-0.609, 3);
    horse.dispose();
  });
});

describe('shared geometry', () => {
  const herd = (sizes, options = {}) => {
    const cache = createGeometryCache();
    const scene = new THREE.Scene();
    const horses = sizes.map((size, i) => {
      const horse = createHorse({
        size,
        ...BARE,
        geometryCache: cache,
        rng: createRng(i + 1),
        ...options,
      });
      horse.object.position.x = i * 3;
      scene.add(horse.object);
      return horse;
    });
    return { cache, scene, horses };
  };

  it('8 ponies share one geometry object and one GPU upload', () => {
    const { cache, scene, horses } = herd(Array(8).fill('pony'), { quality: 'medium' });
    expect(new Set(horses.map((h) => bodyOf(h).geometry)).size).toBe(1);
    expect(cache.count({ part: 'body', detail: 'medium', size: 'pony' })).toBe(8);
    const tracker = createGpuTracker({ scene, renderer: { shadowMap: { enabled: false } } });
    tracker.compile({ traverse: (fn) => scene.traverseVisible(fn) });
    expect(tracker.snapshot().geometries).toBe(1);
    horses.forEach((h) => h.dispose());
    cache.dispose();
  });

  it('4 horses and 4 ponies: one entry for each size', () => {
    const { cache, horses } = herd(
      ['horse', 'pony', 'horse', 'pony', 'horse', 'pony', 'horse', 'pony'],
      {
        quality: 'low',
      },
    );
    const entries = cache.entries().filter((e) => e.part === 'body');
    expect(entries).toHaveLength(2);
    expect(entries.map((e) => [e.size, e.count]).sort()).toEqual([
      ['horse', 4],
      ['pony', 4],
    ]);
    horses.forEach((h) => h.dispose());
    cache.dispose();
  });

  it('8 calm ponies draw one baked geometry', () => {
    const { cache, horses } = herd(Array(8).fill('pony'), { quality: 'high', tier: 'calm' });
    expect(new Set(horses.map((h) => calmOf(h).geometry)).size).toBe(1);
    expect(cache.count({ part: 'calmBody', detail: 'low', size: 'pony' })).toBe(8);
    horses.forEach((h) => h.dispose());
    cache.dispose();
  });

  it('the render metrics count what a pony draws', () => {
    for (const detail of LEVELS) {
      const horse = createHorse({ size: 'pony', ...BARE, quality: detail });
      expect(sceneStats(horse.object).triangles).toBe(horseTriangles({ size: 'pony', detail }));
      horse.dispose();
    }
  });
});

/** A fresh animal of `size` in the calm pose at the same place as `like`. */
function fresh(size, options, like) {
  const horse = createHorse({ size, ...options });
  horse.update(0, HALT);
  horse.object.position.copy(like.object.position);
  horse.object.quaternion.copy(like.object.quaternion);
  horse.object.updateMatrixWorld(true);
  return horse;
}

describe('change of the size', () => {
  const options = { ...BARE, quality: 'low', coat: 'grey', marking: 'blaze' };

  function placed(horse) {
    horse.object.position.set(3, 0, -2);
    horse.object.rotation.y = 0.7;
    horse.object.updateMatrixWorld(true);
    return horse;
  }

  function expectLikeFresh(horse, size, opts = options) {
    const other = fresh(size, opts, horse);
    expect(horse.size).toBe(size);
    horse.object.updateMatrixWorld(true);
    const a = bodyOf(horse);
    const b = bodyOf(other);
    // the bones: local rest and pose, and the inverse bind matrices
    a.skeleton.bones.forEach((bone, i) => {
      const o = b.skeleton.bones[i];
      expect(maxDiff(bone.position.toArray(), o.position.toArray()), bone.name).toBeLessThan(1e-6);
      expect(maxDiff(bone.quaternion.toArray(), o.quaternion.toArray()), bone.name).toBeLessThan(
        1e-6,
      );
      expect(
        maxDiff(a.skeleton.boneInverses[i].elements, b.skeleton.boneInverses[i].elements),
        bone.name,
      ).toBeLessThan(1e-6);
    });
    expect(maxDiff(a.bindMatrix.elements, b.bindMatrix.elements)).toBeLessThan(1e-6);
    // what is drawn: every vertex as the skinned mesh places it
    expect(maxDiff(shownPositions(horse), shownPositions(other))).toBeLessThan(1e-5);
    other.dispose();
  }

  it('horse → pony → horse: the same as a fresh animal of the size, in both directions', () => {
    const horse = placed(createHorse({ ...options }));
    for (let i = 0; i < 90; i++) horse.update(DT, WALK); // not in the calm pose when it changes
    horse.setAppearance({ size: 'pony' });
    expectLikeFresh(horse, 'pony');
    horse.setAppearance({ size: 'horse' });
    expectLikeFresh(horse, 'horse');
    horse.dispose();
  });

  it('sets the key of the new size at once: no half picture before the next update', () => {
    const cache = createGeometryCache();
    const horse = placed(
      createHorse({ ...options, rider: false, tack: true, geometryCache: cache }),
    );
    expect(cache.count({ part: 'body', detail: 'low', size: 'horse' })).toBe(1);
    horse.setAppearance({ size: 'pony' });
    expect(
      cache
        .entries()
        .map((e) => `${e.size}/${e.part}/${e.count}`)
        .sort(),
    ).toEqual(['pony/body/1', 'pony/tack/1']);
    expect(bodyOf(horse).geometry).toBe(
      cache.acquire({ part: 'body', detail: 'low', size: 'pony' }, () => {
        throw new Error('not cached');
      }),
    );
    cache.release({ part: 'body', detail: 'low', size: 'pony' });
    horse.dispose();
    expect(cache.entries()).toHaveLength(0);
    cache.dispose();
  });

  it('the same size changes nothing (not even the geometry object)', () => {
    const horse = createHorse({ ...options });
    const geometry = bodyOf(horse).geometry;
    const bones = bodyOf(horse).skeleton.bones.map((b) => b.position.toArray());
    horse.setAppearance({ size: 'horse' });
    expect(bodyOf(horse).geometry).toBe(geometry);
    expect(bodyOf(horse).skeleton.bones.map((b) => b.position.toArray())).toEqual(bones);
    horse.dispose();
  });

  it('keeps the coat and the marking', () => {
    const horse = createHorse({ ...options });
    const before = coatUniforms(horse);
    const snapshot = { base: before.uBase.value.getHex(), marking: before.uMarking.value };
    horse.setAppearance({ size: 'pony' });
    const after = coatUniforms(horse);
    expect(after.uBase.value.getHex()).toBe(snapshot.base);
    expect(after.uMarking.value).toBe(snapshot.marking);
    horse.dispose();
  });

  it('a calm animal is baked again', () => {
    const horse = placed(createHorse({ ...options, tier: 'calm' }));
    const before = calmOf(horse).geometry;
    horse.setAppearance({ size: 'pony' });
    expect(calmOf(horse).geometry).not.toBe(before);
    expectLikeFresh(horse, 'pony', { ...options, tier: 'calm' });
    horse.setAppearance({ size: 'horse' });
    expectLikeFresh(horse, 'horse', { ...options, tier: 'calm' });
    horse.dispose();
  });

  it('a calm animal that changes the size twice gives its geometry back (no leak in a shared cache)', () => {
    const cache = createGeometryCache();
    const horse = createHorse({ ...options, tier: 'calm', geometryCache: cache });
    horse.setAppearance({ size: 'pony' });
    horse.setAppearance({ size: 'horse' });
    horse.setAppearance({ size: 'pony' });
    expect(
      cache
        .entries()
        .filter((e) => e.count > 0)
        .map((e) => `${e.size}/${e.part}`),
    ).toEqual(['pony/calmBody']);
    horse.dispose();
    expect(cache.entries()).toHaveLength(0);
    cache.dispose();
  });

  it('during the glide into the calm pose: it ends at once, in the new size', () => {
    const horse = placed(createHorse({ ...options }));
    for (let i = 0; i < 60; i++) horse.update(DT, WALK);
    horse.setTier('calm');
    horse.update(DT, WALK); // settling
    horse.setAppearance({ size: 'pony' });
    expect(calmOf(horse)?.visible).toBe(true);
    expectLikeFresh(horse, 'pony', { ...options, tier: 'calm' });
    // and it is still a working calm animal: back to full
    horse.setTier('full');
    expect(bodyOf(horse).visible).toBe(true);
    horse.update(DT, WALK);
    horse.dispose();
  });

  it('with a rider and tack: seat and anchors of the size, and the animal runs on', () => {
    const horse = createHorse({ quality: 'low' });
    horse.setAppearance({ size: 'pony' });
    const other = createHorse({ size: 'pony', quality: 'low' });
    expect(horse.rider.object.position.toArray()).toEqual(other.rider.object.position.toArray());
    expect(horse.earAnchor.position.toArray()).toEqual(other.earAnchor.position.toArray());
    for (let i = 0; i < 120; i++) horse.update(DT, WALK);
    for (let i = 0; i < 120; i++) other.update(DT, WALK);
    horse.object.updateMatrixWorld(true);
    other.object.updateMatrixWorld(true);
    expect(maxDiff(shownPositions(horse, 7), shownPositions(other, 7))).toBeLessThan(1e-3);
    horse.dispose();
    other.dispose();
  });
});

// A21: the bit rings and the resting point of the reins are the reference-space points carried
// through `place` of the size (not the points of the horse), and they stay in their bones.
describe('the anchors of the reins follow the size', () => {
  const SEG = 10;
  const SIDES = 4;
  const centre = (mesh, rein, ring) => {
    const p = mesh.geometry.attributes.position.array;
    const out = new THREE.Vector3();
    const v = new THREE.Vector3();
    for (let j = 0; j < SIDES; j++) {
      const k = (rein * (SEG + 1) * SIDES + ring * SIDES + j) * 3;
      out.add(v.set(p[k], p[k + 1], p[k + 2]));
    }
    return out.divideScalar(SIDES).applyMatrix4(mesh.matrixWorld);
  };
  /** A reference-space point in the space of the size, carried through the bone like the skin. */
  const carried = (horse, bone, anchor, point) => {
    const profile = profileFor(horse.appearanceSize);
    const rest = new THREE.Vector3(...restPoint(profile, point.toArray()));
    // written out, not through reinBoneRest (the function of the code under test)
    const [n1, n2, n3] = profile.rest.neck;
    const origin = new THREE.Vector3(
      ...{ head: profile.rest.head, neck1: n1, neck2: n2, neck3: n3 }[anchor],
    );
    return rest.sub(origin).applyMatrix4(horse.bones[bone].matrixWorld);
  };

  function check(horse, size) {
    horse.appearanceSize = size;
    horse.update(DT, HALT);
    horse.object.updateMatrixWorld(true);
    const mesh = horse.object.getObjectByName('horse-reins');
    for (const [rein, side] of [
      [0, 1],
      [1, -1],
    ]) {
      const bit = carried(horse, 'head', 'head', bitRingPoint(side));
      const crest = reinDrape(side).at(-1);
      const rest = carried(horse, crest.bone, crest.bone, crest.point);
      expect(centre(mesh, rein, 0).distanceTo(bit)).toBeLessThan(1e-3);
      expect(centre(mesh, rein, SEG).distanceTo(rest)).toBeLessThan(1e-3);
    }
  }

  it.each(['horse', 'pony'])(
    'size %s: bit and resting point are place(...) of the points',
    (size) => {
      const horse = createHorse({ size, quality: 'low', rider: false });
      check(horse, size);
      horse.dispose();
    },
  );

  it('after setAppearance to the pony they are the pony points, not the horse points', () => {
    const horse = createHorse({ quality: 'low', rider: false });
    horse.setAppearance({ size: 'pony' });
    check(horse, 'pony');
    const horsePoint = carried(
      { ...horse, appearanceSize: 'horse', bones: horse.bones },
      'head',
      'head',
      bitRingPoint(1),
    );
    const mesh = horse.object.getObjectByName('horse-reins');
    expect(centre(mesh, 0, 0).distanceTo(horsePoint)).toBeGreaterThan(0.02);
    horse.dispose();
  });
});
