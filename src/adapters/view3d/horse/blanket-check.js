// Measures how a blanket sits on a horse (STA-010): rays along the normals of the body vertices
// against the triangles of the blanket. Used by the tests (blanket.test.js, blanket-fit.test.js and
// care-look.test.js, which takes `dominantBone` from here) only; it has no side effects outside its
// own scratch vectors (module level, reused by every call) and takes plain buffers, so it works for
// the rest pose and for a baked pose.
import * as THREE from 'three';
import { BLANKET_FIT, blanketEdges } from './blanket.js';
import { DETAIL, torsoSection } from './geometry.js';

/** Bone name → family of the body part that the vertex belongs to. */
const FAMILIES = [
  [/^[LR](scapula|humerus|femur)$/, 'upper'],
  [/^neck[123]$/, 'neck'],
  [/^(head|jaw|[LR]ear|[LR]lid)$/, 'head'],
  [/^[LR](forearm|fcannon|fpastern|tibia|hcannon|hpastern)$/, 'leg'],
];

/** The bone (index) with the largest skin weight at vertex i, and that weight. */
export function dominantBone(geometry, i) {
  const { skinIndex, skinWeight } = geometry.attributes;
  let best = 0;
  let weight = -1;
  for (let k = 0; k < 4; k++) {
    const w = skinWeight.getComponent(i, k);
    if (w > weight) {
      weight = w;
      best = skinIndex.getComponent(i, k);
    }
  }
  return { best, weight };
}

/**
 * The family of every vertex of a body geometry: 'trunk' (the torso loft), 'upper' (the top of the
 * legs: shoulder and haunch, partly inside the torso), 'neck', 'head', 'leg', 'hoof', 'mane',
 * 'tail', 'eye' or 'inside' (tops of the lofts that lie inside the torso), by the bone with the
 * largest weight and the material weights (aMat: long hair, hoof, eye, inner ear).
 */
export function vertexFamilies(geometry, boneNames, level) {
  const { aMat } = geometry.attributes;
  // the torso loft is the first part of the body: two poles and (rings + 5) rings of vertices
  const [rings, radial] = DETAIL[level].torso;
  const torsoVertices = 2 + (rings + 5) * radial;
  const rest = geometry.attributes.aRest;
  const out = new Array(aMat.count);
  for (let i = 0; i < aMat.count; i++) {
    const { best } = dominantBone(geometry, i);
    const bone = boneNames[best];
    if (aMat.getComponent(i, 2) > 0.5 || aMat.getComponent(i, 3) > 0.5) out[i] = 'eye';
    else if (aMat.getComponent(i, 0) > 0.5) out[i] = rest.getComponent(i, 2) >= 0 ? 'mane' : 'tail';
    else if (aMat.getComponent(i, 1) > 0.5) out[i] = 'hoof';
    else if (i < torsoVertices) out[i] = 'trunk';
    else out[i] = FAMILIES.find(([pattern]) => pattern.test(bone))?.[1] ?? 'inside';
  }
  return out;
}

/** The angle around the barrel (the parameter of the torso section) of a rest-space point. */
function barrelAngle([x, y, z]) {
  const s = torsoSection(z);
  const nx = x / s.w;
  const ny = (y - s.cy) / (y >= s.cy ? s.up : s.down);
  return Math.atan2(ny, nx);
}

/** Is the point of the rest space inside the area of the blanket, `margin` metres from its edges? */
export function underBlanket(rest, margin = 0.05) {
  const [, , z] = rest;
  const { front, rear } = blanketEdges(barrelAngle(rest));
  return z >= rear + margin && z <= front - margin;
}

const ray = new THREE.Ray();
const a = new THREE.Vector3();
const b = new THREE.Vector3();
const c = new THREE.Vector3();
const hit = new THREE.Vector3();
const edge1 = new THREE.Vector3();
const edge2 = new THREE.Vector3();
const face = new THREE.Vector3();

/** The bounding box of every triangle ({ min x, y, z, max x, y, z } per triangle) as one flat array. */
function triangleBoxes(position, index) {
  const boxes = new Float64Array((index.length / 3) * 6);
  for (let i = 0, k = 0; i < index.length; i += 3, k += 6) {
    for (let axis = 0; axis < 3; axis++) {
      const v0 = position[index[i] * 3 + axis];
      const v1 = position[index[i + 1] * 3 + axis];
      const v2 = position[index[i + 2] * 3 + axis];
      boxes[k + axis] = Math.min(v0, v1, v2);
      boxes[k + 3 + axis] = Math.max(v0, v1, v2);
    }
  }
  return boxes;
}

/** Can the ray (origin, direction, t >= 0) reach the box at k? A slab test: only skips what cannot hit. */
function rayMayHitBox(origin, direction, boxes, k) {
  let near = 0;
  let far = Infinity;
  for (let axis = 0; axis < 3; axis++) {
    const lo = boxes[k + axis] - 1e-6;
    const hi = boxes[k + 3 + axis] + 1e-6;
    const o = origin[axis];
    const d = direction[axis];
    if (d === 0) {
      if (o < lo || o > hi) return false;
    } else {
      let t0 = (lo - o) / d;
      let t1 = (hi - o) / d;
      if (t0 > t1) [t0, t1] = [t1, t0];
      near = Math.max(near, t0);
      far = Math.min(far, t1);
      if (near > far) return false;
    }
  }
  return true;
}

/** The squared distance from the point to the box at k (0 inside). */
function pointBoxDistanceSquared(point, boxes, k) {
  let sum = 0;
  for (let axis = 0; axis < 3; axis++) {
    const v = point[axis];
    const gap = Math.max(boxes[k + axis] - v, v - boxes[k + 3 + axis], 0);
    sum += gap * gap;
  }
  return sum;
}

/**
 * The nearest hit of a ray from `origin` along `direction` with the triangles of a blanket
 * ({ position, index } as flat arrays): { t, facing } with the distance and the sign of the face
 * against the ray (< 0: the ray meets the inside of the blanket), or null.
 */
function nearestHit(origin, direction, position, index, boxes) {
  ray.origin.fromArray(origin);
  ray.direction.fromArray(direction);
  let best = null;
  for (let i = 0; i < index.length; i += 3) {
    if (!rayMayHitBox(origin, direction, boxes, (i / 3) * 6)) continue;
    a.fromArray(position, index[i] * 3);
    b.fromArray(position, index[i + 1] * 3);
    c.fromArray(position, index[i + 2] * 3);
    if (!ray.intersectTriangle(a, b, c, false, hit)) continue;
    const t = hit.distanceTo(ray.origin);
    if (t < 1e-9 || (best && t >= best.t)) continue;
    edge1.subVectors(b, a);
    edge2.subVectors(c, a);
    face.crossVectors(edge1, edge2);
    best = { t, facing: Math.sign(face.dot(ray.direction)) };
  }
  return best;
}

const triangle = new THREE.Triangle();
const closest = new THREE.Vector3();
const probe = new THREE.Vector3();
const faceNormal = new THREE.Vector3();

/**
 * Is the point above the outer face of the blanket (outside the cloth)? The nearest triangle of the
 * outer surface decides (the vertices of the shell alternate: even outer, odd inner), by the side of
 * its plane that the point is on. Points under the cloth and inside the body give false.
 */
function aboveOuterFace(point, position, index, boxes, tolerance = 0.0005) {
  probe.fromArray(point);
  let best = Infinity;
  let side = 0;
  for (let i = 0; i < index.length; i += 3) {
    if ((index[i] | index[i + 1] | index[i + 2]) & 1) continue; // an inner or an edge face
    if (pointBoxDistanceSquared(point, boxes, (i / 3) * 6) >= best) continue;
    triangle.a.fromArray(position, index[i] * 3);
    triangle.b.fromArray(position, index[i + 1] * 3);
    triangle.c.fromArray(position, index[i + 2] * 3);
    triangle.closestPointToPoint(probe, closest);
    const d = closest.distanceToSquared(probe);
    if (d >= best) continue;
    best = d;
    triangle.getNormal(faceNormal);
    side = faceNormal.dot(closest.subVectors(probe, closest));
  }
  return side > tolerance;
}

/**
 * Measures the fit. `body` and `blanket` are { position, normal?, index } as flat arrays in the
 * same space (the pose that is checked); `rest` is the aRest buffer of the body and `families` its
 * vertexFamilies. Returns
 *   covered   the torso vertices under the blanket: { count, minT, maxT, outside, missing } with the
 *             nearest and the farthest distance to the inside of the blanket, the number of
 *             vertices that poke out of it and that have no hit; vertices of shoulder and haunch
 *             only count for `outside` (also when they lie above the outer face)
 *   free      the vertices of neck, head, legs, hooves, mane and tail: the nearest hit of a ray of
 *             `reach` metres along their normal ({ count, nearest, family, vertex })
 */
export function measureFit({
  body,
  blanket,
  rest,
  families,
  reach = 0.04,
  margin = 0.05,
  outsideMargin = margin,
}) {
  const boxes = triangleBoxes(blanket.position, blanket.index);
  const covered = { count: 0, minT: Infinity, maxT: 0, outside: 0, missing: 0 };
  const free = { count: 0, nearest: Infinity, family: null, vertex: -1 };
  const count = families.length;
  const origin = [0, 0, 0];
  const direction = [0, 0, 0];
  for (let i = 0; i < count; i++) {
    const family = families[i];
    const trunk = family === 'trunk';
    const upper = family === 'upper';
    if (!trunk && !upper && !['neck', 'head', 'leg', 'hoof', 'mane', 'tail'].includes(family)) {
      continue;
    }
    const restPoint = [rest[i * 3], rest[i * 3 + 1], rest[i * 3 + 2]];
    // the distance band and the missing hits skip a strip of `margin` along the edge (rays on the
    // coarse grid leave through it); "pokes through" is counted up to `outsideMargin` of the edge
    // (as `margin` by default; at rest and in motion 0 holds: the tests pass `outsideMargin: 0`)
    const inCore = !(trunk || upper) || underBlanket(restPoint, margin);
    if ((trunk || upper) && !underBlanket(restPoint, outsideMargin)) continue;
    origin[0] = body.position[i * 3];
    origin[1] = body.position[i * 3 + 1];
    origin[2] = body.position[i * 3 + 2];
    const nx = body.normal[i * 3];
    const ny = body.normal[i * 3 + 1];
    const nz = body.normal[i * 3 + 2];
    const length = Math.hypot(nx, ny, nz) || 1;
    direction[0] = nx / length;
    direction[1] = ny / length;
    direction[2] = nz / length;
    const result = nearestHit(origin, direction, blanket.position, blanket.index, boxes);
    if (upper) {
      // shoulder and haunch are partly inside the torso: they only must not poke through the cloth
      if (result && result.facing >= 0 && result.t < 2 * BLANKET_FIT.thickness) {
        covered.outside += 1;
      } else if (aboveOuterFace(origin, blanket.position, blanket.index, boxes)) {
        // a bulge that has pushed past the cloth has nothing outside it to hit
        covered.outside += 1;
      }
    } else if (trunk) {
      if (inCore) covered.count += 1;
      if (!result) {
        if (inCore) covered.missing += 1;
      } else if (result.facing >= 0) covered.outside += 1;
      else if (inCore) {
        covered.minT = Math.min(covered.minT, result.t);
        covered.maxT = Math.max(covered.maxT, result.t);
      }
      // a vertex that is outside the cloth meets its outer face when it looks back inwards
      direction[0] = -direction[0];
      direction[1] = -direction[1];
      direction[2] = -direction[2];
      const back = nearestHit(origin, direction, blanket.position, blanket.index, boxes);
      if (back && back.t < 0.1) covered.outside += 1;
    } else {
      free.count += 1;
      if (result && result.t <= reach && result.t < free.nearest) {
        free.nearest = result.t;
        free.family = family;
        free.vertex = i;
      }
    }
  }
  return { covered, free };
}

/** Flat position / normal / index buffers of a geometry. */
export function buffers(geometry) {
  return {
    position: geometry.attributes.position.array,
    normal: geometry.attributes.normal.array,
    index: geometry.index.array,
  };
}
