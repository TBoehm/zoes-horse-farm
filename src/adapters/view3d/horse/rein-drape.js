// The reins of a saddled horse without a rider (the stable horse, STA-010): they rest on it like
// the reins of a horse standing tied: from the bit they hang down in a soft loop, lie along the side
// of the neck and end on the crest in front of the withers, never through the throat or the neck.
// Pure geometry in the rest-pose model space of the horse (a size places the points by `restPoint`).
import * as THREE from 'three';
import { bitRingPoint } from './geometry.js';
import { curveFrames } from './loft.js';
import { neckBoneAt, neckCurve, neckSection } from './neck.js';

/** The radius of the rein (m) and its half width (the wider side of the flat band, reins.js). */
export const REIN_RADIUS = 0.006;
export const REIN_HALF_WIDTH = REIN_RADIUS * 1.6;

// Where the rein lies on the neck: curve parameter u, angle round the neck (0 side, 90° crest,
// −90° throat side), and the distance from the skin (m). The last one is the resting point on the
// crest, held above the mane (which lies on the right side) so no point runs into the hair.
const ON_NECK = Object.freeze([
  [0.68, -30, 0.04],
  [0.52, -5, 0.05],
  [0.4, 35, 0.045],
  [0.3, 84, 0.06],
]);
// The rein falls from the bit: sideways (outwards), down and back (m).
const HANG = Object.freeze([0.045, -0.09, -0.1]);

const frames = curveFrames(neckCurve());

/** A point beside the neck: at curve parameter u, angle (degrees), `gap` metres off the skin. */
function besideNeck(u, degrees, gap, side) {
  const { o, n, b } = frames(u);
  const [sx, sy] = neckSection(u, (degrees * Math.PI) / 180);
  const len = Math.hypot(sx, sy);
  const x = sx + (gap * sx) / len;
  const y = sy + (gap * sy) / len;
  return o
    .clone()
    .addScaledVector(b, x * side)
    .addScaledVector(n, y);
}

/**
 * The control points of the rein of one side (+1 left, −1 right), from the bit to the crest. Each
 * is `{ point, bone }` with the bone that carries it.
 */
export function reinDrape(side) {
  const bit = bitRingPoint(side);
  const hang = bit.clone().add(new THREE.Vector3(HANG[0] * side, HANG[1], HANG[2]));
  return [
    { point: bit, bone: 'head' },
    { point: hang, bone: 'head' },
    ...ON_NECK.map(([u, degrees, gap]) => ({
      point: besideNeck(u, degrees, gap, side),
      bone: neckBoneAt(u),
    })),
  ];
}

/** The rest position of the bone that carries a control point (profile.rest of the size). */
export function reinBoneRest(rest, bone) {
  if (bone === 'head' || bone === 'spineFront') return rest[bone];
  return rest.neck[Number(bone.slice(-1)) - 1];
}

/**
 * A reusable sampler for the smooth curve through `controlCount` control points: `sample` writes
 * `count` + 1 points, spaced evenly by arc length (so the drawn rings keep an even distance and a
 * hanging loop stays round, not cut into a V), into `out` (first and last: the end control
 * points). No allocation per call.
 */
export function createReinCurve(controlCount, count) {
  const control = Array.from({ length: controlCount }, () => new THREE.Vector3());
  const curve = new THREE.CatmullRomCurve3(control, false, 'centripetal');
  const out = Array.from({ length: count + 1 }, () => new THREE.Vector3());
  return {
    sample(points) {
      points.forEach((p, i) => control[i].set(p.x, p.y, p.z));
      curve.updateArcLengths();
      for (let i = 0; i <= count; i++) curve.getPointAt(i / count, out[i]);
      return out;
    },
  };
}

/** `count` + 1 points of the smooth curve through the control points (ends: first and last). */
export function reinCurve(points, count) {
  return createReinCurve(points.length, count)
    .sample(points)
    .map((p) => p.clone());
}
