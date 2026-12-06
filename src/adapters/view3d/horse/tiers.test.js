// The tiers of the horse (STA-005): 'full' and 'calm', shared geometry, culling and bounds, the
// glide between the tiers, the care hooks, loss of the 3D context and the render metrics.
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { sceneStats } from '../../../../tests/support/scene-stats.js';
import { createGpuTracker } from '../../../../tests/support/gpu-tracker.js';
import { collectGpuObjects, createGpuEpoch } from '../resilience.js';
import { createRng } from '../textures.js';
import { createGeometryCache } from './geometry-cache.js';
import { createGrazingHorses } from './grazing.js';
import { createHorse } from './index.js';
import {
  HORSE_GEOMETRY,
  horseDrawCalls,
  horseGeometryBytes,
  horseTriangles,
} from './render-metrics.js';

const HALT = { gait: 'halt', speed: 0, turnRate: 0, y: 0 };
const WALK = { gait: 'walk', speed: 1.5, turnRate: 0, y: 0 };
const GRAZE = { gait: 'halt', speed: 0, turnRate: 0, y: 0, graze: 1 };
const DT = 1 / 60;
const BARE = { rider: false, tack: false };
const AREA = { x: 40, z: -20, width: 22, depth: 14, rotation: -0.4 };

function countingRng(seed) {
  const inner = createRng(seed);
  const rng = () => {
    rng.calls += 1;
    return inner();
  };
  rng.calls = 0;
  return rng;
}

const bodyOf = (horse) => horse.object.getObjectByName('horse-body');
const calmOf = (horse) => horse.object.getObjectByName('horse-calm');

function visibleMeshNames(object) {
  const names = [];
  object.traverseVisible((o) => o.isMesh && names.push(o.name));
  return names;
}

function run(horse, state, frames) {
  for (let i = 0; i < frames; i++) horse.update(DT, state);
}

/** Position, rotation and scale of every bone, as one list of numbers. */
function boneNumbers(horse) {
  const out = [];
  for (const b of bodyOf(horse).skeleton.bones) {
    out.push(...b.position.toArray(), ...b.quaternion.toArray(), ...b.scale.toArray());
  }
  return out;
}

function boneSnapshot(horse) {
  return bodyOf(horse).skeleton.bones.map((b) => ({
    p: b.position.clone(),
    q: b.quaternion.clone(),
    name: b.name,
  }));
}

/** Largest change of any bone between two snapshots: angle (rad) and distance (m). */
function boneChange(a, b) {
  let angle = 0;
  let move = 0;
  let lid = 0;
  a.forEach((x, i) => {
    const da = x.q.angleTo(b[i].q);
    if (x.name === 'Llid' || x.name === 'Rlid') lid = Math.max(lid, da);
    else angle = Math.max(angle, da);
    move = Math.max(move, x.p.distanceTo(b[i].p));
  });
  return { angle, move, lid };
}

/** The positions of `mesh` (skinned or baked) in the frame of the mesh, as a Float32Array. */
function skinnedPositions(mesh) {
  const count = mesh.geometry.attributes.position.count;
  const out = new Float32Array(count * 3);
  const v = new THREE.Vector3();
  for (let i = 0; i < count; i++) {
    mesh.getVertexPosition(i, v);
    out.set([v.x, v.y, v.z], i * 3);
  }
  return out;
}

/** A fresh horse in the calm pose: the first frame at a halt (what the tier must reproduce). */
function reference() {
  const horse = createHorse({ quality: 'low', ...BARE });
  horse.update(0, HALT);
  horse.object.updateMatrixWorld(true);
  return horse;
}

function maxDistance(a, b) {
  let worst = 0;
  for (let i = 0; i < a.length; i += 3) {
    worst = Math.max(worst, Math.hypot(a[i] - b[i], a[i + 1] - b[i + 1], a[i + 2] - b[i + 2]));
  }
  return worst;
}

function coatUniforms(horse) {
  const mesh = bodyOf(horse) ?? calmOf(horse);
  const shader = {
    uniforms: {},
    vertexShader: '#include <common>\n#include <begin_vertex>',
    fragmentShader:
      '#include <common>\n#include <color_fragment>\n#include <roughnessmap_fragment>',
  };
  mesh.material.onBeforeCompile(shader);
  return shader.uniforms;
}

function makeCompileRoot(scene) {
  return { traverse: (fn) => scene.traverseVisible(fn) };
}

describe('shared geometry', () => {
  function herd(count, options, cache) {
    const scene = new THREE.Scene();
    const horses = Array.from({ length: count }, (_, i) => {
      const horse = createHorse({
        ...BARE,
        geometryCache: cache,
        rng: createRng(i + 1),
        ...options,
      });
      horse.object.position.x = i * 3;
      scene.add(horse.object);
      return horse;
    });
    return { scene, horses };
  }

  it('gives 8 full horses one geometry object and the GPU one upload', () => {
    const cache = createGeometryCache();
    const { scene, horses } = herd(8, { quality: 'medium' }, cache);
    const geometries = new Set(horses.map((h) => bodyOf(h).geometry));
    expect(geometries.size).toBe(1);
    expect(cache.count({ part: 'body', detail: 'medium', size: 'horse' })).toBe(8);
    const tracker = createGpuTracker({ scene, renderer: { shadowMap: { enabled: false } } });
    tracker.compile(makeCompileRoot(scene));
    expect(tracker.snapshot().geometries).toBe(1);
    horses.forEach((h) => h.dispose());
    cache.dispose();
  });

  it('gives 8 calm horses one geometry object and the GPU one upload', () => {
    const cache = createGeometryCache();
    const { scene, horses } = herd(8, { quality: 'high', tier: 'calm' }, cache);
    expect(new Set(horses.map((h) => calmOf(h).geometry)).size).toBe(1);
    expect(cache.count({ part: 'calmBody', detail: 'low', size: 'horse' })).toBe(8);
    const tracker = createGpuTracker({ scene, renderer: { shadowMap: { enabled: false } } });
    tracker.compile(makeCompileRoot(scene));
    expect(tracker.snapshot().geometries).toBe(1);
    horses.forEach((h) => h.dispose());
    cache.dispose();
  });

  it('keeps a coat and a marking for each horse', () => {
    const cache = createGeometryCache();
    const coats = ['bay', 'grey', 'chestnut', 'black'];
    const markings = ['star', 'blaze', 'none', 'snip'];
    const scene = new THREE.Scene();
    const horses = coats.map((coat, i) => {
      const horse = createHorse({ ...BARE, coat, marking: markings[i], geometryCache: cache });
      scene.add(horse.object);
      return horse;
    });
    const before = horses.map((h) => {
      const u = coatUniforms(h);
      return { base: u.uBase.value.getHex(), marking: u.uMarking.value };
    });
    expect(new Set(before.map((b) => b.base)).size).toBe(4);
    expect(new Set(before.map((b) => b.marking)).size).toBe(4);
    horses[0].setAppearance({ coat: 'palomino', marking: 'blaze' });
    expect(coatUniforms(horses[0]).uBase.value.getHex()).not.toBe(before[0].base);
    horses.slice(1).forEach((h, i) => {
      const u = coatUniforms(h);
      expect(u.uBase.value.getHex()).toBe(before[i + 1].base);
      expect(u.uMarking.value).toBe(before[i + 1].marking);
    });
    horses.forEach((h) => h.dispose());
    cache.dispose();
  });

  it('gives each calm horse its own coat too', () => {
    const cache = createGeometryCache();
    const a = createHorse({ ...BARE, coat: 'bay', tier: 'calm', geometryCache: cache });
    const b = createHorse({ ...BARE, coat: 'grey', tier: 'calm', geometryCache: cache });
    expect(coatUniforms(a).uBase.value.getHex()).not.toBe(coatUniforms(b).uBase.value.getHex());
    b.setAppearance({ coat: 'bay' });
    expect(coatUniforms(a).uBase.value.getHex()).toBe(coatUniforms(b).uBase.value.getHex());
    a.dispose();
    b.dispose();
    cache.dispose();
  });

  it('keeps the geometry until the last user is gone and frees it exactly once', () => {
    const released = [];
    const release = (o) => {
      released.push(o);
      o?.dispose();
    };
    const cache = createGeometryCache({ release });
    const horses = Array.from({ length: 8 }, () =>
      createHorse({ ...BARE, quality: 'low', geometryCache: cache, release }),
    );
    const geometry = bodyOf(horses[0]).geometry;
    const key = { part: 'body', detail: 'low', size: 'horse' };
    released.length = 0;
    for (let i = 0; i < 7; i++) horses[i].dispose();
    expect(released).not.toContain(geometry);
    expect(cache.count(key)).toBe(1);
    expect(bodyOf(horses[7]).geometry).toBe(geometry);
    expect(geometry.attributes.position.count).toBe(1681);
    horses[7].dispose();
    expect(released.filter((o) => o === geometry)).toHaveLength(1);
    expect(cache.entries()).toEqual([]);
    cache.dispose();
  });

  it('lets a horse without a cache build and free its own geometry', () => {
    const released = [];
    const release = (o) => {
      released.push(o);
      o?.dispose();
    };
    const horse = createHorse({ ...BARE, quality: 'low', release });
    const geometry = bodyOf(horse).geometry;
    horse.setQuality('medium');
    expect(released).toContain(geometry);
    expect(bodyOf(horse).geometry).not.toBe(geometry);
    const next = bodyOf(horse).geometry;
    horse.dispose();
    expect(released).toContain(next);
  });

  it('has the paddock load one geometry for its horses instead of one each', () => {
    const paddock = createGrazingHorses({
      quality: 'low',
      area: AREA,
      count: 3,
      rng: createRng(1),
    });
    const scene = new THREE.Scene();
    scene.add(paddock.group);
    const tracker = createGpuTracker({ scene, renderer: { shadowMap: { enabled: false } } });
    tracker.compile(makeCompileRoot(scene));
    expect(tracker.snapshot().geometries).toBe(1);
    paddock.dispose();
  });

  it('shares the geometry per detail level when the levels differ', () => {
    const cache = createGeometryCache();
    const a = createHorse({ ...BARE, quality: 'low', geometryCache: cache });
    const b = createHorse({ ...BARE, quality: 'medium', geometryCache: cache });
    expect(bodyOf(a).geometry).not.toBe(bodyOf(b).geometry);
    b.setQuality('low');
    expect(bodyOf(a).geometry).toBe(bodyOf(b).geometry);
    expect(cache.entries().map((e) => `${e.detail}:${e.count}`)).toEqual(['low:2']);
    a.dispose();
    b.dispose();
  });
});

describe('culling, bounds, size, bones', () => {
  it('culls with the fixed sphere when asked to and not otherwise', () => {
    const plain = createHorse({ quality: 'low' });
    for (const name of ['horse-body', 'horse-tack']) {
      const mesh = plain.object.getObjectByName(name);
      expect(mesh.frustumCulled).toBe(false);
      expect(mesh.boundingSphere).toBeNull();
    }
    const culled = createHorse({ quality: 'low', cull: true });
    for (const name of ['horse-body', 'horse-tack']) {
      const mesh = culled.object.getObjectByName(name);
      expect(mesh.frustumCulled).toBe(true);
      expect(mesh.boundingSphere.radius).toBe(2.3);
      expect(mesh.boundingSphere.center.toArray()).toEqual([0, 1, 0]);
    }
    // reins and rider stay as they were
    expect(culled.object.getObjectByName('horse-reins').frustumCulled).toBe(
      plain.object.getObjectByName('horse-reins').frustumCulled,
    );
  });

  it('gives each horse a fixed sphere in the frame of its object', () => {
    const a = createHorse({ quality: 'low' });
    const b = createHorse({ quality: 'low' });
    expect(a.boundingSphere).toBeInstanceOf(THREE.Sphere);
    expect(a.boundingSphere).not.toBe(b.boundingSphere);
    expect(a.boundingSphere.radius).toBe(2.3);
    expect(a.boundingSphere.center.x).toBe(0);
    expect(a.boundingSphere.center.y).toBe(1);
    expect(a.boundingSphere.center.z).toBeLessThan(0);
    const rig = a.object.getObjectByName('horse-rig');
    expect(a.boundingSphere.center.z).toBe(rig.position.z);
  });

  it('holds every skinned vertex of a culled horse over stand with gestures and grazing', () => {
    const horse = createHorse({ ...BARE, quality: 'low', cull: true });
    const mesh = bodyOf(horse);
    const rig = horse.object.getObjectByName('horse-rig');
    const v = new THREE.Vector3();
    let worst = 0;
    const check = () => {
      for (let i = 0; i < mesh.geometry.attributes.position.count; i++) {
        mesh.getVertexPosition(i, v);
        v.applyMatrix4(rig.matrix);
        worst = Math.max(worst, v.distanceTo(horse.boundingSphere.center));
      }
    };
    for (const state of [HALT, GRAZE]) {
      for (let f = 0; f < 1200; f++) {
        horse.update(DT, state);
        if (f % 10 === 0) check();
      }
    }
    expect(worst).toBeLessThan(horse.boundingSphere.radius);
  });

  it("shows the pony for 'pony' and the horse for every other size, without an error", () => {
    for (const size of ['horse', 'pony', 'giraffe', undefined, 3]) {
      const want = size === 'pony' ? 'pony' : 'horse';
      const horse = createHorse({ size, quality: 'low' });
      expect(horse.size).toBe(want);
      expect(() => horse.setAppearance({ size })).not.toThrow();
      expect(horse.size).toBe(want);
    }
    const horse = createHorse({ ...BARE, quality: 'low', coat: 'bay' });
    const before = coatUniforms(horse).uBase.value.getHex();
    horse.setAppearance({ size: 'pony', coat: 'grey' });
    expect(coatUniforms(horse).uBase.value.getHex()).not.toBe(before);
    expect(horse.size).toBe('pony');
    horse.setAppearance({ size: 'giraffe' });
    expect(horse.size).toBe('horse');
  });

  it('exposes the bones by name', () => {
    const horse = createHorse({ quality: 'low' });
    const skeletonBones = bodyOf(horse).skeleton.bones;
    expect(Object.keys(horse.bones).sort()).toEqual(skeletonBones.map((b) => b.name).sort());
    for (const bone of skeletonBones) expect(horse.bones[bone.name]).toBe(bone);
    expect(horse.bones.head.isBone).toBe(true);
  });
});

describe('calm tier', () => {
  it('shows one static mesh and nothing that is skinned', () => {
    for (const quality of ['low', 'medium', 'high']) {
      const horse = createHorse({ quality, tier: 'calm' });
      expect(horse.tier).toBe('calm');
      expect(visibleMeshNames(horse.object)).toEqual(['horse-calm']);
      const calm = calmOf(horse);
      expect(calm.isSkinnedMesh).toBeFalsy();
      expect(calm.frustumCulled).toBe(true);
      expect(calm.castShadow).toBe(false);
      expect(calm.geometry.attributes.skinIndex).toBeUndefined();
      expect(calm.geometry.boundingSphere).not.toBeNull();
      expect(calm.parent).toBe(horse.object.getObjectByName('horse-rig'));
      let skinned = 0;
      horse.object.traverseVisible((o) => o.isSkinnedMesh && skinned++);
      expect(skinned).toBe(0);
      expect(bodyOf(horse).skeleton.boneTexture).toBeNull();
      horse.dispose();
    }
  });

  it('casts a shadow when it is told to', () => {
    const horse = createHorse({ ...BARE, tier: 'calm', castShadow: true });
    expect(calmOf(horse).castShadow).toBe(true);
    horse.dispose();
  });

  it('costs one draw call and the triangles of the low horse, also with tack', () => {
    const low = sceneStats(createHorse({ quality: 'low', ...BARE }).object);
    for (const quality of ['low', 'medium', 'high']) {
      for (const tack of [false, true]) {
        const horse = createHorse({ quality, tack, rider: false, tier: 'calm' });
        const stats = sceneStats(horse.object);
        expect([stats.calls, stats.triangles]).toEqual([1, 3202]);
        expect(stats.triangles).toBeLessThanOrEqual(low.triangles);
        horse.dispose();
      }
    }
  });

  it('hides a rider and tack that a calm horse has', () => {
    const horse = createHorse({ quality: 'low', tier: 'calm' });
    expect(visibleMeshNames(horse.object)).toEqual(['horse-calm']);
    horse.setTier('full');
    expect(visibleMeshNames(horse.object).sort()).toEqual([
      'horse-body',
      'horse-reins',
      'horse-tack',
      'rider-body',
    ]);
    horse.dispose();
  });

  it('stands still: no bone, no vertex and no random number moves', () => {
    const rng = countingRng(5);
    const calls = [];
    const horse = createHorse({ ...BARE, quality: 'low', tier: 'calm', rng });
    horse.onFootfall = (...args) => calls.push(args);
    const bones = boneNumbers(horse);
    const vertices = Array.from(calmOf(horse).geometry.attributes.position.array);
    const callsBefore = rng.calls;
    for (const state of [HALT, WALK, GRAZE]) {
      for (let i = 0; i < 200; i++) {
        const falls = horse.update(DT, state);
        expect(falls).toHaveLength(0);
        expect(horse.footfalls).toHaveLength(0);
      }
    }
    expect(boneNumbers(horse)).toEqual(bones);
    expect(Array.from(calmOf(horse).geometry.attributes.position.array)).toEqual(vertices);
    expect(rng.calls).toBe(callsBefore);
    expect(calls).toHaveLength(0);
    horse.dispose();
  });

  it('is the pose of a new horse at a halt: on its hooves, head up', () => {
    const ref = reference();
    for (const quality of ['low', 'high']) {
      const horse = createHorse({ ...BARE, quality, tier: 'calm' });
      const baked = calmOf(horse).geometry.attributes.position.array;
      // the reference horse draws the same low body skinned
      const skinned = skinnedPositions(bodyOf(ref));
      expect(maxDistance(baked, skinned)).toBeLessThan(1e-4);
      let lowest = Infinity;
      let highest = -Infinity;
      for (let i = 1; i < baked.length; i += 3) {
        lowest = Math.min(lowest, baked[i]);
        highest = Math.max(highest, baked[i]);
      }
      expect(Math.abs(lowest)).toBeLessThan(0.01);
      expect(highest).toBeGreaterThan(1.9);
      horse.dispose();
    }
  });

  it('is the same pose whatever the seed', () => {
    const a = createHorse({ ...BARE, tier: 'calm', rng: createRng(1) });
    const b = createHorse({ ...BARE, tier: 'calm', rng: createRng(99) });
    expect(
      maxDistance(
        calmOf(a).geometry.attributes.position.array,
        calmOf(b).geometry.attributes.position.array,
      ),
    ).toBeLessThan(1e-5);
    a.dispose();
    b.dispose();
  });

  it('takes an unknown tier as full and ignores it in setTier', () => {
    const horse = createHorse({ ...BARE, quality: 'low', tier: 'sleepy' });
    expect(horse.tier).toBe('full');
    expect(visibleMeshNames(horse.object)).toEqual(['horse-body']);
    horse.setTier('sleepy');
    horse.setTier(undefined);
    horse.setTier('full');
    expect(horse.tier).toBe('full');
    expect(visibleMeshNames(horse.object)).toEqual(['horse-body']);
    horse.dispose();
  });

  it('is not drawn outside the view and drawn whole at the edge (frustum)', () => {
    const horse = createHorse({ ...BARE, tier: 'calm' });
    const mesh = calmOf(horse);
    horse.object.position.set(3, 0.2, -4);
    horse.object.rotation.y = 0.8;
    horse.object.updateMatrixWorld(true);
    const frustumAround = (point, half = 0.01) => {
      const camera = new THREE.OrthographicCamera(-half, half, half, -half, 0, 2 * half);
      camera.position.copy(point).add(new THREE.Vector3(0, 0, half));
      camera.updateMatrixWorld(true);
      camera.updateProjectionMatrix();
      return new THREE.Frustum().setFromProjectionMatrix(
        new THREE.Matrix4().multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse),
      );
    };
    expect(new THREE.Frustum().intersectsObject).toBeDefined();
    expect(frustumAround(new THREE.Vector3(100, 0, 0)).intersectsObject(mesh)).toBe(false);
    // the frontmost, rearmost, highest, lowest and sidemost vertex
    const position = mesh.geometry.attributes.position;
    const world = [];
    const v = new THREE.Vector3();
    for (let i = 0; i < position.count; i++)
      world.push(v.fromBufferAttribute(position, i).applyMatrix4(mesh.matrixWorld).clone());
    const extremes = [];
    for (const axis of ['x', 'y', 'z']) {
      extremes.push(world.reduce((a, b) => (b[axis] > a[axis] ? b : a)));
      extremes.push(world.reduce((a, b) => (b[axis] < a[axis] ? b : a)));
    }
    for (const point of extremes) {
      expect(frustumAround(point).intersectsObject(mesh)).toBe(true);
    }
  });
});

describe('transitions between the tiers', () => {
  /** A full horse that stands and has been through gestures, in the middle of a blink if asked. */
  function standing({ blinking = false, walking = false } = {}) {
    const horse = createHorse({ ...BARE, quality: 'low', rng: createRng(11) });
    run(horse, HALT, 600);
    if (walking) run(horse, WALK, 120);
    if (blinking) {
      let guard = 0;
      while (!(horse.object.getObjectByName('Llid') && blinkOf(horse) > 0.4) && guard++ < 6000) {
        horse.update(DT, HALT);
      }
      expect(blinkOf(horse)).toBeGreaterThan(0.4);
    }
    return horse;
  }
  const blinkOf = (horse) => {
    const u = coatUniforms(horse);
    return u.uBlink.value;
  };

  function glide(horse, frames = 40) {
    const worst = { angle: 0, move: 0, lid: 0 };
    let snap = boneSnapshot(horse);
    let doneAt = null;
    for (let f = 0; f < frames; f++) {
      horse.update(DT, HALT);
      const next = boneSnapshot(horse);
      const c = boneChange(snap, next);
      for (const k of Object.keys(worst)) worst[k] = Math.max(worst[k], c[k]);
      snap = next;
      if (doneAt === null && calmOf(horse)?.visible) doneAt = f + 1;
    }
    return { worst, doneAt };
  }

  for (const [label, options] of [
    ['after standing for 10 s', {}],
    ['in the middle of a blink', { blinking: true }],
    ['out of the walk', { walking: true }],
  ]) {
    it(`glides without a jump ${label}`, () => {
      const horse = standing(options);
      const ref = reference();
      horse.setTier('calm');
      expect(horse.tier).toBe('calm');
      // setTier itself moves nothing
      expect(visibleMeshNames(horse.object)).toEqual(['horse-body']);
      const { worst, doneAt } = glide(horse);
      expect(worst.angle).toBeLessThan(0.1);
      expect(worst.move).toBeLessThan(0.01);
      expect(worst.lid).toBeLessThan(0.2);
      // 0.4 s at 60 fps
      expect(doneAt).toBeGreaterThanOrEqual(23);
      expect(doneAt).toBeLessThanOrEqual(26);
      expect(visibleMeshNames(horse.object)).toEqual(['horse-calm']);
      // it ends exactly in the calm pose
      const a = boneSnapshot(horse);
      const b = boneSnapshot(ref);
      const end = boneChange(a, b);
      expect(Math.max(end.angle, end.lid)).toBeLessThan(1e-4);
      expect(end.move).toBeLessThan(1e-5);
      // and the baked mesh is the skinned reference
      expect(
        maxDistance(
          calmOf(horse).geometry.attributes.position.array,
          skinnedPositions(bodyOf(ref)),
        ),
      ).toBeLessThan(1e-4);
      horse.dispose();
    });
  }

  it('makes no footfall events while it glides', () => {
    const horse = standing({ walking: true });
    const calls = [];
    horse.onFootfall = (...a) => calls.push(a);
    horse.setTier('calm');
    for (let i = 0; i < 30; i++) {
      horse.update(DT, WALK);
      expect(horse.footfalls).toHaveLength(0);
    }
    expect(calls).toHaveLength(0);
  });

  it('goes back to full at once and continues from the calm pose', () => {
    const horse = standing();
    horse.setTier('calm');
    glide(horse);
    const calmPose = boneSnapshot(horse);
    horse.setTier('full');
    expect(horse.tier).toBe('full');
    expect(visibleMeshNames(horse.object)).toEqual(['horse-body']);
    expect(calmOf(horse).visible).toBe(false);
    expect(calmOf(horse).geometry.attributes.position).toBeUndefined();
    horse.update(DT, HALT);
    const change = boneChange(calmPose, boneSnapshot(horse));
    expect(change.angle).toBeLessThan(0.01);
    expect(change.lid).toBeLessThan(0.01);
    expect(change.move).toBeLessThan(0.005);
    // it animates again
    const bones = boneNumbers(horse);
    run(horse, WALK, 60);
    expect(boneNumbers(horse)).not.toEqual(bones);
    horse.dispose();
  });

  it('runs the glide to its end when full is asked for meanwhile, and goes on animating', () => {
    const horse = standing();
    horse.setTier('calm');
    run(horse, HALT, 5);
    horse.setTier('full');
    const { doneAt } = glide(horse, 40);
    expect(doneAt).toBeNull();
    expect(visibleMeshNames(horse.object)).toEqual(['horse-body']);
    expect(horse.tier).toBe('full');
    // the animation runs on from the calm pose
    const snap = boneSnapshot(horse);
    horse.update(DT, WALK);
    const change = boneChange(snap, boneSnapshot(horse));
    expect(change.angle).toBeLessThan(0.1);
    expect(change.move).toBeLessThan(0.01);
    // a second request for calm works
    horse.setTier('calm');
    glide(horse);
    expect(visibleMeshNames(horse.object)).toEqual(['horse-calm']);
    horse.dispose();
  });

  it('ends in calm when calm is asked for again during the glide', () => {
    const horse = standing();
    horse.setTier('calm');
    run(horse, HALT, 5);
    horse.setTier('full');
    horse.setTier('calm');
    glide(horse, 40);
    expect(visibleMeshNames(horse.object)).toEqual(['horse-calm']);
    horse.dispose();
  });

  it('holds back the full geometries in calm and takes them again for the remembered level', () => {
    const cache = createGeometryCache();
    const horse = createHorse({ ...BARE, quality: 'low', geometryCache: cache });
    horse.setTier('calm');
    glide(horse);
    expect(cache.entries().map((e) => e.part)).toEqual(['calmBody']);
    horse.setQuality('high');
    expect(cache.entries().map((e) => e.part)).toEqual(['calmBody']);
    expect(visibleMeshNames(horse.object)).toEqual(['horse-calm']);
    horse.setTier('full');
    expect(bodyOf(horse).geometry.index.count / 3).toBe(HORSE_GEOMETRY.horse.body.high.triangles);
    expect(bodyOf(horse).material.isMeshStandardMaterial).toBe(true);
    expect(cache.entries().map((e) => e.part)).toEqual(['body']);
    horse.dispose();
  });

  it('keeps the materials when the level did not change in calm', () => {
    const horse = createHorse({ ...BARE, quality: 'medium' });
    const material = bodyOf(horse).material;
    horse.setTier('calm');
    glide(horse);
    horse.setTier('full');
    expect(bodyOf(horse).material).toBe(material);
    horse.dispose();
  });

  it('changes the detail of a horse that glides like a full horse', () => {
    const horse = standing();
    horse.setTier('calm');
    run(horse, HALT, 5);
    horse.setQuality('medium');
    expect(bodyOf(horse).geometry.index.count / 3).toBe(HORSE_GEOMETRY.horse.body.medium.triangles);
    glide(horse, 40);
    expect(visibleMeshNames(horse.object)).toEqual(['horse-calm']);
    horse.dispose();
  });

  it('frees everything in every state', () => {
    const states = {
      full: () => {},
      gliding: (h) => {
        h.setTier('calm');
        run(h, HALT, 5);
      },
      calm: (h) => {
        h.setTier('calm');
        run(h, HALT, 40);
      },
      back: (h) => {
        h.setTier('calm');
        run(h, HALT, 40);
        h.setTier('full');
      },
      'created calm': null,
    };
    for (const [name, prepare] of Object.entries(states)) {
      const released = [];
      const release = (o) => {
        released.push(o);
        o?.dispose();
      };
      const cache = createGeometryCache({ release });
      const scene = new THREE.Scene();
      const horse = createHorse({
        quality: 'low',
        geometryCache: cache,
        release,
        tier: name === 'created calm' ? 'calm' : 'full',
      });
      scene.add(horse.object);
      prepare?.(horse);
      const geometries = collectGpuObjects(scene).filter((o) => o.isBufferGeometry);
      horse.dispose();
      expect(cache.entries(), name).toEqual([]);
      for (const g of geometries) expect(released, name).toContain(g);
      expect(horse.object.parent, name).toBeNull();
      cache.dispose();
    }
  });
});

describe('care hooks', () => {
  const ARGS = [
    [],
    [undefined],
    [null],
    [{}],
    [{ dirt: 0.5 }],
    [{ dirt: 1, sweat: 0.2, wet: 1, shine: 0 }],
    [true],
    [false],
    ['rug'],
    [{ saddle: true, bridle: false }],
    [{ head: 'down', eating: true, hoof: 'up' }],
  ];

  function observe(horse) {
    const u = coatUniforms(horse);
    return {
      bones: boneNumbers(horse),
      uniforms: Object.fromEntries(
        Object.entries(u).map(([k, v]) => [k, v.value?.toArray ? v.value.toArray() : v.value]),
      ),
      names: visibleMeshNames(horse.object),
      stats: sceneStats(horse.object),
    };
  }

  for (const tier of ['full', 'calm']) {
    it(`takes any argument and changes nothing on a ${tier} horse`, () => {
      const horse = createHorse({ quality: 'low', tier });
      run(horse, HALT, 30);
      const before = observe(horse);
      for (const hook of ['setLook', 'setBlanket', 'setTack', 'setCare']) {
        for (const args of ARGS) {
          expect(() => horse[hook](...args)).not.toThrow();
          expect(horse[hook](...args)).toBeUndefined();
        }
      }
      for (const args of ARGS) expect(() => horse.emote(...args)).not.toThrow();
      expect(observe(horse)).toEqual(before);
      horse.dispose();
    });

    it(`names the duration 0 for every reaction on a ${tier} horse`, () => {
      const horse = createHorse({ quality: 'low', tier });
      for (const kind of [
        'content',
        'snort',
        'nudge',
        'whinny',
        'full',
        'chew',
        'drink',
        'dance',
        undefined,
        7,
      ]) {
        expect(horse.emote(kind)).toBe(0);
      }
      horse.dispose();
    });
  }
});

describe('context loss with shared geometry', () => {
  it('draws every horse whole after the restore and never disposes what the loss took away', () => {
    const epoch = createGpuEpoch();
    const cache = createGeometryCache({ release: epoch.release });
    const scene = new THREE.Scene();
    const horses = [0, 1, 2, 3].map((i) => {
      const horse = createHorse({
        ...BARE,
        quality: i === 0 ? 'medium' : 'low',
        tier: i === 0 ? 'full' : 'calm',
        coat: ['bay', 'grey', 'black', 'chestnut'][i],
        geometryCache: cache,
        release: epoch.release,
        rng: createRng(i + 1),
      });
      horse.object.position.x = i * 3;
      scene.add(horse.object);
      return horse;
    });
    // a tier change of every horse, then the loss
    horses[0].setTier('calm');
    horses[1].setQuality('medium');
    horses[1].setTier('full');
    for (let i = 0; i < 40; i++) horses.forEach((h) => h.update(DT, HALT));
    const statsBefore = sceneStats(scene);
    const before = collectGpuObjects(scene);
    const disposedBefore = new Map(before.map((o) => [o, 0]));
    for (const o of before)
      o.addEventListener?.('dispose', () => disposedBefore.set(o, disposedBefore.get(o) + 1));
    epoch.contextLost(before);
    epoch.contextRestored();
    expect(sceneStats(scene)).toEqual(statsBefore);
    scene.traverseVisible((o) => {
      if (o.isMesh) expect(o.geometry.attributes.position.count).toBeGreaterThan(0);
    });
    // changes after the restore, then the end
    horses[1].setTier('calm');
    horses[0].setQuality('high');
    horses[0].setTier('full');
    horses[2].setQuality('medium');
    horses[2].setTier('full');
    for (let i = 0; i < 40; i++) horses.forEach((h) => h.update(DT, HALT));
    scene.traverseVisible((o) => {
      if (o.isMesh) expect(o.geometry.attributes.position.count).toBeGreaterThan(0);
    });
    const after = collectGpuObjects(scene).filter((o) => !disposedBefore.has(o));
    const disposedAfter = new Map(after.map((o) => [o, 0]));
    for (const o of after)
      o.addEventListener?.('dispose', () => disposedAfter.set(o, disposedAfter.get(o) + 1));
    horses.forEach((h) => h.dispose());
    cache.dispose();
    for (const [o, n] of disposedBefore) expect(n, o.type ?? o.name).toBe(0);
    for (const [o, n] of disposedAfter) {
      if (o.isBufferGeometry || o.isMaterial) expect(n, o.type).toBeGreaterThan(0);
    }
  });
});

describe('metrics match the drawn horses', () => {
  it('count triangles and draw calls for every tier, detail and tack', () => {
    for (const tier of ['full', 'calm']) {
      for (const detail of ['low', 'medium', 'high']) {
        for (const tack of [false, true]) {
          const horse = createHorse({ quality: detail, rider: false, tack, tier });
          const stats = sceneStats(horse.object);
          const label = `${tier}/${detail}/${tack}`;
          expect([label, stats.calls]).toEqual([label, horseDrawCalls({ tier, tack })]);
          expect([label, stats.triangles]).toEqual([
            label,
            horseTriangles({ size: 'horse', tier, detail, tack }),
          ]);
          horse.dispose();
        }
      }
    }
  });

  it('has the row of the calm body of the baked geometry', () => {
    const horse = createHorse({ ...BARE, tier: 'calm' });
    const g = calmOf(horse).geometry;
    let bytes = g.index.array.byteLength;
    for (const a of Object.values(g.attributes)) bytes += a.array.byteLength;
    expect({
      vertices: g.attributes.position.count,
      triangles: g.index.count / 3,
      bytes,
    }).toEqual(HORSE_GEOMETRY.horse.calmBody.low);
    horse.dispose();
  });

  it('count the geometry bytes of a herd once', () => {
    const calm = Array.from({ length: 8 }, () => ({ tier: 'calm', detail: 'low' }));
    expect(horseGeometryBytes(calm)).toBe(HORSE_GEOMETRY.horse.calmBody.low.bytes);
  });
});
