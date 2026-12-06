// Neck shape data and the anchors of the mane bones (shared by geometry.js and skeleton.js).
import * as THREE from 'three';
import { REST } from './anatomy.js';
import { curveFrames, nearestU, oval, table } from './loft.js';
import { PROFILES } from './profile.js';

const V = (a) => new THREE.Vector3(a[0], a[1], a[2]);

const NECK_PTS = [
  [0, 1.25, 0.46],
  [0, 1.42, 0.74],
  [0, 1.66, 1.0],
  [0, 1.9, 1.245],
  [0, 2.05, 1.41],
];

export const NECK = table([
  // u, half width, crest, throat, top taper
  [0.0, 0.22, 0.32, 0.36, 0.72],
  [0.15, 0.2, 0.28, 0.35, 0.66],
  [0.4, 0.155, 0.21, 0.23, 0.6],
  [0.65, 0.12, 0.165, 0.15, 0.55],
  [0.85, 0.104, 0.135, 0.14, 0.55],
  [1.0, 0.098, 0.11, 0.13, 0.62],
]);

/** Section of the neck at curve parameter u and angle a: [x, y] in the frame of the curve. */
export function neckSection(u, a) {
  const [w, up, down, upW] = NECK(u);
  return oval(a, { w, up, down, upW, downW: 0.82, nUp: 2.2, nDown: 2.0 });
}

let curve = null;
let joints = null;

/** Centre line of the neck (shared, built once). */
export function neckCurve() {
  curve ||= new THREE.CatmullRomCurve3(NECK_PTS.map(V), false, 'centripetal');
  return curve;
}

/** Curve parameters of the neck joints (neck1, neck2, neck3) and of the poll (head). */
export function neckJoints() {
  joints ||= [...REST.neck, REST.head].map((p) => nearestU(neckCurve(), V(p)));
  return joints;
}

/** Positions of the mane bones along the neck (curve parameter). */
export const MANE_U = [0.14, 0.32, 0.5, 0.68, 0.86];

/** Boundaries between the influence zones of neighbouring mane bones. */
export const MANE_SPLIT = MANE_U.slice(1).map((u, i) => (u + MANE_U[i]) / 2);
/** Half width of the transition between two mane bones. */
export const MANE_BLEND = (MANE_U[1] - MANE_U[0]) / 2;

/** Bone that carries the neck at curve parameter u. */
export function neckBoneAt(u) {
  const j = neckJoints();
  const names = ['spineFront', 'neck1', 'neck2', 'neck3', 'head'];
  let k = 0;
  while (k < j.length && u > j[k]) k++;
  return names[k];
}

/**
 * Anchors of the mane bones on the crest: { name, parent, position (model space), quaternion }.
 * The bone frame has z along the neck, y towards the crest and x sideways, so a rotation about z
 * lifts the hair off the neck and a rotation about x swings it along the neck. For a profile with
 * a `place` map (the pony) the anchor is placed and the frame follows the placed neck: z along the
 * placed neck curve, y towards the placed crest.
 */
export function maneAnchors(profile = PROFILES.horse) {
  const c = neckCurve();
  const frames = curveFrames(c);
  return MANE_U.map((u, i) => {
    const f = frames(u);
    const crest = NECK(u)[1];
    const reference = f.o.clone().addScaledVector(f.n, crest * 0.92);
    let position = reference;
    let basis = [f.b, f.n, f.t];
    if (profile.place) {
      const at = (p) =>
        V(Object.values(profile.place({ x: p.x, y: p.y, z: p.z }, { x: 0, y: 0, z: 0 })));
      position = at(reference);
      // the image of a direction: central difference of the map
      const e = 0.01;
      const image = (d) =>
        at(reference.clone().addScaledVector(d, e)).sub(
          at(reference.clone().addScaledVector(d, -e)),
        );
      const t = image(f.t).normalize();
      const n = image(f.n);
      n.addScaledVector(t, -n.dot(t)).normalize();
      basis = [new THREE.Vector3().crossVectors(n, t).normalize(), n, t];
    }
    const m = new THREE.Matrix4().makeBasis(basis[0], basis[1], basis[2]);
    return {
      name: `mane${i + 1}`,
      parent: neckBoneAt(u),
      position,
      quaternion: new THREE.Quaternion().setFromRotationMatrix(m),
    };
  });
}
