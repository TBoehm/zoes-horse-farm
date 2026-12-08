// Horse bone hierarchy in model coordinates (rest pose from anatomy.js). Bones have no rotation in
// the rest pose; animation = rotation relative to it.
import * as THREE from 'three';

import { REST, SIDES } from './anatomy.js';
import { maneAnchors } from './neck.js';
import { PROFILES, restPoint } from './profile.js';

export { LEG_NAMES, REST, SIDES } from './anatomy.js';

// Head: axis from the poll (head bone) towards the muzzle, tilted ~55° downwards.
const HEAD_ANGLE = (55 * Math.PI) / 180;
export const HEAD = {
  origin: new THREE.Vector3(...REST.head),
  // towards the muzzle
  dir: new THREE.Vector3(0, -Math.sin(HEAD_ANGLE), Math.cos(HEAD_ANGLE)),
  // forehead / nasal bridge
  front: new THREE.Vector3(0, Math.cos(HEAD_ANGLE), Math.sin(HEAD_ANGLE)),
  length: 0.62,
};
/** Point in head coordinates (s along the head, f towards the forehead, x lateral). */
export function headPoint(s, f, x) {
  return HEAD.origin
    .clone()
    .addScaledVector(HEAD.dir, s)
    .addScaledVector(HEAD.front, f)
    .add(new THREE.Vector3(x, 0, 0));
}

export const EAR = {
  base: (side) => headPoint(0.035, 0.085, 0.058 * side),
  dir: (side) => new THREE.Vector3(0.28 * side, 1, 0.12).normalize(),
  length: 0.16,
};

/** Anchor of the forelock bone on the forehead (it swings about this point). */
const FORELOCK_ANCHOR = () => headPoint(-0.02, 0.08, 0);

/**
 * Eye and eyelid: the eye is an ellipsoid turned about Y by `yaw`; the upper lid is a hemispherical
 * cap whose pole points at `openAngle` (from the gaze towards up and back, so the lid rests above
 * the eye) and is turned about `axis` by −`closeAngle` to cover the eye.
 */
export const EYE = {
  radii: [0.019, 0.018, 0.025],
  yaw: 0.35,
  center: (side) => headPoint(0.168, 0.03, 0.104 * side),
  openAngle: (135 * Math.PI) / 180,
  closeAngle: (150 * Math.PI) / 180,
  lidScale: 1.15,
};
const UP = new THREE.Vector3(0, 1, 0);
/** Gaze direction of the eye on `side` (head frame). */
export function eyeGaze(side) {
  return new THREE.Vector3(side, 0, 0).applyAxisAngle(UP, EYE.yaw * side);
}
/** Hinge axis of the eyelid (head frame); a positive rotation about it lifts the gaze upwards. */
export function lidAxis(side) {
  return eyeGaze(side).cross(UP).normalize();
}
/** Direction of the lid pole at `angle` from the gaze towards up (head frame). */
export function lidPole(side, angle) {
  return eyeGaze(side).multiplyScalar(Math.cos(angle)).addScaledVector(UP, Math.sin(angle));
}

export const EAR_ANCHOR = () => headPoint(0.03, 0.14, 0); // between the ears

/**
 * Lower jaw (STA-011): the bone `jaw` is a child of `head` and turns about the jaw joint. The lower
 * half of the head loft behind the corner of the mouth (s from `s0`) is bound to it (geometry.js).
 */
export const JAW = {
  pivot: () => headPoint(0.12, -0.03, 0),
  // the corner of the mouth: the share of the jaw rises from s0 to s1 along the head
  s0: 0.34,
  s1: 0.44,
  // the lower half: the share rises while the height over the axis of the head falls from f0 to f1
  f0: -0.012,
  f1: -0.04,
};

const v = (a) => new THREE.Vector3(a[0], a[1], a[2]);
const mirror = (a, side) => [a[0] * side, a[1], a[2]];

/**
 * Creates the bone hierarchy. Returns { root, bones: name → Bone, list, index: name → i }.
 * `profile` (profile.js) is the size: the rest pose is `profile.rest`, the other anchors of the
 * reference space (ears, forelock, eyelids, mane) are put through its `place` map.
 */
export function createSkeletonBones(profile = PROFILES.horse) {
  const rest = profile.rest;
  const at = (a) => restPoint(profile, a);
  const bones = {};
  const list = [];
  const make = (name, restPos, parentName, quaternion = null) => {
    const b = new THREE.Bone();
    b.name = name;
    b.userData.rest = v(restPos);
    if (quaternion) {
      b.quaternion.copy(quaternion);
      b.userData.restQuaternion = quaternion.clone();
    }
    const parent = parentName ? bones[parentName] : null;
    if (parent) {
      b.position.copy(b.userData.rest).sub(parent.userData.rest);
      parent.add(b);
    } else {
      b.position.copy(b.userData.rest);
    }
    bones[name] = b;
    list.push(b);
    return b;
  };
  make('root', rest.root, null);
  make('spineFront', rest.spineFront, 'root');
  make('spineRear', rest.spineRear, 'root');
  make('belly', rest.belly, 'root');
  SIDES.forEach((side, i) => {
    const p = i === 0 ? 'L' : 'R';
    const F = rest.front;
    make(`${p}scapula`, mirror(F.scapula, side), 'spineFront');
    make(`${p}humerus`, mirror(F.shoulder, side), `${p}scapula`);
    make(`${p}forearm`, mirror(F.elbow, side), `${p}humerus`);
    make(`${p}fcannon`, mirror(F.knee, side), `${p}forearm`);
    make(`${p}fpastern`, mirror(F.fetlock, side), `${p}fcannon`);
    const H = rest.hind;
    make(`${p}femur`, mirror(H.hip, side), 'spineRear');
    make(`${p}tibia`, mirror(H.stifle, side), `${p}femur`);
    make(`${p}hcannon`, mirror(H.hock, side), `${p}tibia`);
    make(`${p}hpastern`, mirror(H.fetlock, side), `${p}hcannon`);
  });
  make('neck1', rest.neck[0], 'spineFront');
  make('neck2', rest.neck[1], 'neck1');
  make('neck3', rest.neck[2], 'neck2');
  make('head', rest.head, 'neck3');
  SIDES.forEach((side, i) => {
    const p = i === 0 ? 'L' : 'R';
    const base = EAR.base(side);
    make(`${p}ear`, at([base.x, base.y, base.z]), 'head');
  });
  rest.tail.forEach((t, i) => make(`tail${i + 1}`, t, i === 0 ? 'spineRear' : `tail${i}`));
  // mane (a bone per anchor on the crest) and forelock: they swing on their own (life.js)
  for (const a of maneAnchors(profile)) make(a.name, a.position.toArray(), a.parent, a.quaternion);
  make('forelock', at(FORELOCK_ANCHOR().toArray()), 'head');
  // eyelids
  SIDES.forEach((side, i) => {
    const b = make(`${i === 0 ? 'L' : 'R'}lid`, at(EYE.center(side).toArray()), 'head');
    b.userData.axis = lidAxis(side);
  });
  // the lower jaw (last, so that the indices of all other bones stay as they were)
  make('jaw', at(JAW.pivot().toArray()), 'head');
  const index = {};
  list.forEach((b, i) => (index[b.name] = i));
  return { root: bones.root, bones, list, index };
}
