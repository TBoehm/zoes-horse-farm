// Measuring helpers for the tests of the care motion (STA-011): a real stable horse at its place in
// box 1 of the stable layout, its baked vertices in the world, the obstacles of the box, the mouth, the
// hooves and the bone angles. Used by care-motion.test.js and by the picture script only; no
// production code imports it. It has no state outside the horses that it makes.
import * as THREE from 'three';
import { TORSO_Z1 } from './geometry.js';
import { bakeSkinnedGeometry } from './calm-geometry.js';
import { createHorse } from './index.js';
import { profileFor } from './profile.js';
import { bitRingPoint } from './geometry.js';
import { decorParts, frontDecorParts } from '../stable/decor-plan.js';
import { STABLE_LAYOUT, boxLayout, horsePlace, stableParts } from '../stable/layout.js';
import { hayShape, waterShape } from '../stable/props.js';

export const DT = 1 / 60;
export const HALT = Object.freeze({ gait: 'halt', speed: 0, turnRate: 0, y: 0 });

/** A care horse standing at its place in the box (`tier: 'full'`, no rider, no tack). */
export function makeStableHorse({
  size = 'horse',
  seed = 5,
  quality = 'low',
  box = 1,
  tier = 'full',
  options = {},
} = {}) {
  const horse = createHorse({
    rider: false,
    tack: false,
    care: true,
    size,
    seed,
    quality,
    tier,
    ...options,
  });
  const place = horsePlace(box, size);
  horse.object.position.set(place.x, 0, place.z);
  horse.object.rotation.y = place.heading;
  horse.object.updateMatrixWorld(true);
  const profile = profileFor(size);
  return {
    horse,
    size,
    box,
    place,
    profile,
    time: 0,
    /** Advances `frames` frames of `dt`; `each(frame)` is called after every frame. */
    run(frames, each, dt = DT) {
      for (let i = 0; i < frames; i++) {
        horse.update(dt, HALT);
        this.time += dt;
        if (each) each(i);
      }
    },
  };
}

const scratch = new THREE.Vector3();

/** The vertices of the body in the world as flat x, y, z (a new array). */
export function worldVertices(th) {
  const body = th.horse.object.getObjectByName('horse-body');
  th.horse.object.updateMatrixWorld(true);
  const baked = bakeSkinnedGeometry(body.geometry, body);
  const p = baked.attributes.position.array;
  const out = new Float32Array(p.length);
  for (let i = 0; i < p.length; i += 3) {
    scratch.set(p[i], p[i + 1], p[i + 2]).applyMatrix4(body.matrixWorld);
    out[i] = scratch.x;
    out[i + 1] = scratch.y;
    out[i + 2] = scratch.z;
  }
  baked.dispose();
  return out;
}

/** The dominant bone name of every vertex of the body geometry. */
export function dominantBones(th) {
  const body = th.horse.object.getObjectByName('horse-body');
  const { skinIndex, skinWeight } = body.geometry.attributes;
  const names = body.skeleton.bones.map((b) => b.name);
  const out = [];
  for (let i = 0; i < skinIndex.count; i++) {
    let best = 0;
    let weight = -1;
    for (let k = 0; k < 4; k++) {
      const w = skinWeight.getComponent(i, k);
      if (w > weight) {
        weight = w;
        best = skinIndex.getComponent(i, k);
      }
    }
    out.push(names[best]);
  }
  return out;
}

/** The mouth (middle of the bit rings) in the world, from the real head bone. */
export function mouthPoint(th, out = new THREE.Vector3()) {
  const bone = th.horse.bones.head;
  th.horse.object.updateMatrixWorld(true);
  const rest = th.profile.place
    ? placeRest(th, bitRingPoint(1)).add(placeRest(th, bitRingPoint(-1)))
    : bitRingPoint(1).add(bitRingPoint(-1));
  return bone.localToWorld(out.copy(rest.multiplyScalar(0.5)).sub(bone.userData.rest));
}

function placeRest(th, v) {
  const p = th.profile.place({ x: v.x, y: v.y, z: v.z }, { x: 0, y: 0, z: 0 });
  return new THREE.Vector3(p.x, p.y, p.z);
}

const PASTERN = ['Lfpastern', 'Rfpastern', 'Lhpastern', 'Rhpastern'];

/** The hooves (tips of the hoof walls, from the rest points) in the world: [LF, RF, LH, RH]. */
export function hoofPoints(th) {
  const R = th.profile.rest;
  th.horse.object.updateMatrixWorld(true);
  return PASTERN.map((name, leg) => {
    const h = leg < 2 ? R.front.hoof : R.hind.hoof;
    const bone = th.horse.bones[name];
    const rest = new THREE.Vector3(leg % 2 === 0 ? h[0] : -h[0], h[1], h[2]);
    return bone.localToWorld(rest.sub(bone.userData.rest));
  });
}

const ANGLE_BONES = ['neck1', 'neck2', 'neck3', 'head', 'Lear', 'Rear', 'jaw'];

/** The rotation angles (x, y, z of each bone of the head chain, the ears and the jaw) as one list. */
export function headAngles(th) {
  return ANGLE_BONES.flatMap((n) => [
    th.horse.bones[n].rotation.x,
    th.horse.bones[n].rotation.y,
    th.horse.bones[n].rotation.z,
  ]);
}

/** The largest absolute difference of two lists of the same length. */
export function maxDelta(a, b) {
  let m = 0;
  for (let i = 0; i < a.length; i++) m = Math.max(m, Math.abs(a[i] - b[i]));
  return m;
}

/** Position of every bone (name → [x, y, z] in the object frame, scale 1). */
export function boneRotations(th) {
  return th.horse.object
    .getObjectByName('horse-body')
    .skeleton.bones.map((b) => [b.rotation.x, b.rotation.y, b.rotation.z]);
}

// --- obstacles --------------------------------------------------------------------------------

export const inside = (p, min, max, inset = 0) =>
  p.x > min.x + inset &&
  p.x < max.x - inset &&
  p.y > min.y + inset &&
  p.y < max.y - inset &&
  p.z > min.z + inset &&
  p.z < max.z - inset;

/** The solid boxes around the place of a box: walls, front plates, manger, with the decoration of every level. */
export function solidBoxes(box = 1) {
  const l = boxLayout(box);
  const walls = stableParts()
    .filter((p) => /^(partition\.\d+\.(wood|rail|base)|rearWall|entrance|boxRow)/.test(p.name))
    .filter((p) => p.max.x > l.x0 - 0.2 && p.min.x < l.x1 + 0.2)
    .map((p) => ({ name: p.name, min: p.min, max: p.max }));
  const plates = l.front.plates.map((p, i) => ({
    name: `front.plate.${i}`,
    min: { x: p.x0, y: 0, z: l.front.z0 },
    max: { x: p.x1, y: l.front.woodHeight, z: l.front.z1 },
  }));
  // the manger: the box of the shell (the hay and the inside are above the rim of 0.85 m)
  const manger = { name: 'manger', min: l.manger.min, max: l.manger.max };
  return [...walls, ...plates, manger];
}

/** The decoration of a box (every level) as boxes in the world: the parts of the stable and of the front. */
export function decorBoxes(box = 1) {
  const l = boxLayout(box);
  const level = ['low', 'medium', 'high'].flatMap((lv) => decorParts(lv));
  const seen = new Set();
  const parts = level.filter((p) => {
    const key = p.name;
    if (seen.has(key)) return false;
    seen.add(key);
    return p.max.y > 0.02 && p.max.x > l.x0 - 0.5 && p.min.x < l.x1 + 0.5;
  });
  const front = frontDecorParts().map((p) => ({
    name: p.name,
    min: { x: p.min.x + l.x0, y: p.min.y, z: p.min.z },
    max: { x: p.max.x + l.x0, y: p.max.y, z: p.max.z },
  }));
  return [...parts.map((p) => ({ name: p.name, min: p.min, max: p.max })), ...front];
}

/**
 * The first rule that a vertex (world x, y, z) of head or neck breaks, or null: wall, front, manger,
 * the trough (its ring; the bowl may be entered down to `waterDepth` under the water), the rear wall.
 */
export function bodyViolation(x, y, z, { box = 1, solids, decor, waterDepth = 0.03 } = {}) {
  const l = boxLayout(box);
  const p = { x, y, z };
  for (const o of solids ?? solidBoxes(box)) if (inside(p, o.min, o.max, 0.005)) return o.name;
  for (const o of decor ?? decorBoxes(box))
    if (inside(p, o.min, o.max, 0.005)) return `decor ${o.name}`;
  const t = l.trough;
  const dr = Math.hypot(x - t.center.x, z - t.center.z);
  const water = waterShape(1).y;
  const wall = 0.02;
  if (y < t.rim && y > t.rim - t.depth - 0.05) {
    if (dr < t.radius && dr > t.radius - wall) return 'trough wall';
    if (dr <= t.radius - wall && y < water - waterDepth) return 'under the water';
  }
  if (y < t.rim - t.depth - 0.05 && dr < t.radius) return 'under the trough';
  if (x < l.x0 + 0.02) return 'head wall';
  return null;
}

/** The point of the hay (middle of the surface) and of the water in the world. */
export function supplyPoints(box = 1) {
  const l = boxLayout(box);
  return {
    hay: new THREE.Vector3(l.manger.center.x, hayShape(1).top, l.manger.center.z),
    water: new THREE.Vector3(l.trough.center.x, waterShape(1).y, l.trough.center.z),
    mangerLook: null,
  };
}

export { STABLE_LAYOUT, TORSO_Z1 };

/** The uniforms of the coat shader of the horse (the ones that the care motion and life drive). */
export function coatUniforms(horse) {
  const mesh =
    horse.object.getObjectByName('horse-body') ?? horse.object.getObjectByName('horse-calm');
  const shader = {
    uniforms: {},
    vertexShader: '#include <common>\n#include <begin_vertex>',
    fragmentShader:
      '#include <common>\n#include <color_fragment>\n#include <roughnessmap_fragment>',
  };
  mesh.material.onBeforeCompile(shader);
  return shader.uniforms;
}

/** The mouth in the frame of horse.object (so it can be held against the targets of care-rig.js). */
export function mouthLocal(th, out = new THREE.Vector3()) {
  return th.horse.object.worldToLocal(mouthPoint(th, out));
}

/** The position of the poll (the head bone) in the frame of horse.object. */
export function pollLocal(th, out = new THREE.Vector3()) {
  th.horse.object.updateMatrixWorld(true);
  return th.horse.object.worldToLocal(th.horse.bones.head.getWorldPosition(out));
}
