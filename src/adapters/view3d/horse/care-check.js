// Measuring helpers for the tests of the care motion (STA-011): a real stable horse at its place in
// box 1 of the stable layout, its baked vertices in the world, the obstacles of the box, the mouth, the
// hooves and the bone angles. Used by the care tests and by the picture script only; no production
// code imports it. It has no state outside the horses that it makes.
import * as THREE from 'three';
import { TORSO_Z0, TORSO_Z1, bitRingPoint, torsoSection } from './geometry.js';
import { bakeSkinnedGeometry } from './calm-geometry.js';
import { buffers, measureFit, vertexFamilies } from './blanket-check.js';
import { HEAD_HULL } from './care-rig.js';
import { createHorse } from './index.js';
import { profileFor, restPoint } from './profile.js';
import { headPoint } from './skeleton.js';
import { decorParts, frontDecorParts } from '../stable/decor-plan.js';
import { boxLayout, horsePlace, stableParts } from '../stable/layout.js';
import { waterShape } from '../stable/props.js';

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
  horse.object.rotation.set(0, place.heading, 0);
  horse.object.updateMatrixWorld(true);
  const profile = profileFor(size);
  return {
    horse,
    size,
    box,
    place,
    profile,
    time: 0,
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

const LEG_BONE = /^[LR](scapula|humerus|forearm|fcannon|fpastern|femur|tibia|hcannon|hpastern)$/;
const rotationsOf = (th, test) =>
  th.horse.object
    .getObjectByName('horse-body')
    .skeleton.bones.filter((b) => test(b.name))
    .flatMap((b) => [b.rotation.x, b.rotation.y, b.rotation.z]);

/** The rotation angles (x, y, z) of every bone of the four legs as one list. */
export const legAngles = (th) => rotationsOf(th, (n) => LEG_BONE.test(n));

/** The rotation angles (x, y, z) of the root bone. */
export const rootAngles = (th) => rotationsOf(th, (n) => n === 'root');

/** The largest absolute difference of two lists of the same length. */
export function maxDelta(a, b) {
  let m = 0;
  for (let i = 0; i < a.length; i++) m = Math.max(m, Math.abs(a[i] - b[i]));
  return m;
}

/** The rotation of every bone of the skeleton as [x, y, z]. */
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
 * the trough (its ring; the bowl may be entered down to `waterDepth` under the water), the head wall
 * (the plane `x = l.x0 + 0.02` of the box, which the horse faces).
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

/**
 * Puts the blanket on the horse and returns a function that measures the fit in the pose of the
 * moment (measureFit of blanket-check.js: nothing pokes through the cloth, neck, head, legs, mane and
 * tail stay free by `clearance` m).
 */
export function fitMeter(th, level = 'low', clearance = 0.005) {
  th.horse.setBlanket(true);
  const body = th.horse.object.getObjectByName('horse-body');
  const blanket = th.horse.object.getObjectByName('horse-blanket');
  const names = body.skeleton.bones.map((bone) => bone.name);
  const families = vertexFamilies(body.geometry, names, level);
  const rest = body.geometry.attributes.aRest.array;
  return () => {
    th.horse.object.updateMatrixWorld(true);
    const baked = [
      bakeSkinnedGeometry(body.geometry, body),
      bakeSkinnedGeometry(blanket.geometry, blanket),
    ];
    const result = measureFit({
      body: buffers(baked[0]),
      blanket: buffers(baked[1]),
      rest,
      families,
      reach: clearance,
      outsideMargin: 0,
    });
    baked.forEach((g) => g.dispose());
    return result;
  };
}

/** The vertices of the body in the frame of horse.object (flat x, y, z; a new array). */
export function objectVertices(th) {
  const v = worldVertices(th);
  const inverse = th.horse.object.matrixWorld.clone().invert();
  for (let i = 0; i < v.length; i += 3) {
    scratch.set(v[i], v[i + 1], v[i + 2]).applyMatrix4(inverse);
    v[i] = scratch.x;
    v[i + 1] = scratch.y;
    v[i + 2] = scratch.z;
  }
  return v;
}

const trunkTables = new Map();

/** The torso of a size in the frame of horse.object: one row [z, centre y, half width, up, down] per 2 cm. */
function trunkTable(size) {
  if (!trunkTables.has(size)) {
    const profile = profileFor(size);
    const oz = profile.rest.front.hoof[2];
    const rows = [];
    for (let z = TORSO_Z0; z <= TORSO_Z1 + 1e-9; z += 0.02) {
      const sec = torsoSection(z);
      const c = restPoint(profile, [0, sec.cy, z]);
      const side = restPoint(profile, [sec.w, sec.cy, z]);
      const top = restPoint(profile, [0, sec.cy + sec.up, z]);
      const bottom = restPoint(profile, [0, sec.cy - sec.down, z]);
      rows.push([c[2] - oz, c[1], side[0] - c[0], top[1] - c[1], c[1] - bottom[1]]);
    }
    trunkTables.set(size, rows);
  }
  return trunkTables.get(size);
}

/**
 * Is the point (x, y, z in the frame of horse.object) inside the torso of `size`? The torso section
 * is an ellipse in each half, shrunk to `shrink` of its size (the real section tapers at the top and
 * at the bottom, so the ellipse is the generous bound).
 */
export function insideTrunk(size, x, y, z, shrink = 0.9) {
  const rows = trunkTable(size);
  if (z < rows[0][0] || z > rows[rows.length - 1][0]) return false;
  let best = rows[0];
  for (const r of rows) if (Math.abs(r[0] - z) < Math.abs(best[0] - z)) best = r;
  const [, cy, w, up, down] = best;
  const nx = x / (w * shrink);
  const ny = (y - cy) / ((y >= cy ? up : down) * shrink);
  return nx * nx + ny * ny < 1;
}

/** Horizontal distance of the point (object frame) to the nearer axis of the forelegs (vertical lines at x = ±legX, z = 0). */
export function foreLegDistance(size, x, z) {
  const legX = profileFor(size).rest.front.hoof[0];
  return Math.min(Math.hypot(x - legX, z), Math.hypot(x + legX, z));
}

/** Half-height of the forehead at the head position s (m, from the hull of the head in care-rig.js). */
const FOREHEAD = HEAD_HULL.map(([s, , forehead]) => [s, forehead]);
const foreheadAt = (s) => {
  for (let i = 1; i < FOREHEAD.length; i++) {
    const [s1, f1] = FOREHEAD[i];
    const [s0, f0] = FOREHEAD[i - 1];
    if (s <= s1) return f0 + ((f1 - f0) * (s - s0)) / (s1 - s0);
  }
  return FOREHEAD[FOREHEAD.length - 1][1];
};

/** The points of the markings on the face (star, middle of the blaze, snip) in the world, from the real head bone. */
export function markingPoints(th) {
  const bone = th.horse.bones.head;
  th.horse.object.updateMatrixWorld(true);
  const at = (s) => {
    const v = headPoint(s, foreheadAt(s), 0);
    const rest = th.profile.place ? placeRest(th, v) : v;
    return bone.localToWorld(rest.sub(bone.userData.rest));
  };
  return { star: at(0.155), blaze: at(0.35), snip: at(0.575) };
}

/** The baked body of a horse as a mesh in the world (double sided, for rays); dispose its geometry after use. */
export function bodyMesh(th) {
  const body = th.horse.object.getObjectByName('horse-body');
  th.horse.object.updateMatrixWorld(true);
  const mesh = new THREE.Mesh(
    bakeSkinnedGeometry(body.geometry, body),
    new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }),
  );
  mesh.matrixAutoUpdate = false;
  mesh.matrix.copy(body.matrixWorld);
  mesh.updateMatrixWorld(true);
  return mesh;
}

/**
 * The first thing that a ray from `from` to `to` meets (or null if it reaches `to`): the baked mesh
 * (`kind: 'horse'`) or a box of `blockers` (`kind: 'box'`, with its name). `distance` is the length of
 * the ray to it, `miss` the distance of the hit point to `to`.
 */
export function firstHit(mesh, blockers, from, to) {
  const dir = to.clone().sub(from);
  const length = dir.length();
  dir.normalize();
  const ray = new THREE.Raycaster(from.clone(), dir, 0, length + 0.05);
  const hit = ray.intersectObject(mesh, false)[0];
  let best = hit ? { kind: 'horse', distance: hit.distance, miss: hit.point.distanceTo(to) } : null;
  const box = new THREE.Box3();
  const point = new THREE.Vector3();
  for (const b of blockers) {
    box.min.set(b.min.x, b.min.y, b.min.z);
    box.max.set(b.max.x, b.max.y, b.max.z);
    if (!ray.ray.intersectBox(box, point)) continue;
    const d = point.distanceTo(from);
    if (d <= length && (!best || d < best.distance)) {
      best = { kind: 'box', name: b.name, distance: d, miss: point.distanceTo(to) };
    }
  }
  return best;
}

/** The parts and the decoration around a box that can stand between the camera and the horse (not the front of the box, which is hidden in the close view). */
export function viewBlockers(box = 1) {
  const hidden = new Set(frontDecorParts().map((p) => p.name));
  return [...solidBoxes(box), ...decorBoxes(box)].filter(
    (b) => !b.name.startsWith('front.plate') && !hidden.has(b.name),
  );
}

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
