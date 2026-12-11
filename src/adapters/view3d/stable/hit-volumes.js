// The hit volumes of the stable (STA-014b; docs/specs/pferdestall/STA-014b-koerperstellen-treffer.md):
// what a ray from the camera meets when a child taps the horse, the trough or the floor of a box.
// Capsules hang on the bones of the real horse (the 14 body spots and the mouth), cuboids stand for
// the trough, the manger and the bedding. The stable scene answers `pick(ray, filter, { box, tool })`
// from these; nothing here changes the horse (it only reads bones, like `anchors`).
//
//   HIT_SHAPES                    the capsules of the 14 spots in the reference space of the horse
//   horseVolumes(horse)           the capsules of a stable horse ({ bones, size, object }) in the world,
//                                 made anew at every call, so they follow every movement
//   fixtureVolumes(box, bedHeight)   cuboids of trough, bedding and manger of a box (pure)
//   pickHit(volumes, ray, filter, { tool, open })   the hit of a filter (pure, see below)
//   spotPointsFrom(volumes, eye, inView)      a point per spot that a tap meets exactly there (pure)
//
// A volume is { type: 'capsule', owner: 'spot' | 'mouth', spot, a, b, radius } (world points) or
// { type: 'box', owner: 'trough' | 'bedding' | 'manger', min, max }. The rules of `pickHit`:
//   spot    the first entry among the capsules of the 14 spots; a hit when its spot belongs to `tool`
//           (every spot without a tool); { kind: 'spot', spot, point }
//           hair rule: only for a tool that grooms hair (the comb), mane wins over 'neckShoulder'
//           and tail over 'croup' where both are entered
//           open rule: with `open` (the spots of the tool not done yet), an open leg or hoof of the
//           tool that the ray enters wins over a done one (the far leg behind the near one)
//           core rule: with `open`, the leg that the ray enters first keeps it within the core of
//           its capsule (NEAR_CORE), so the leg behind it takes only the outer sliver
//   pet     the first entry among the spots, a hit only at 'neckShoulder' (the blanket is no volume)
//   horse   the first entry among the 14 spots and the mouth volume; { kind: 'horse', spot: null }
//   mouth   the mouth volume (the whole head, generous) and nothing else; nothing hides it
//   trough, bedding   their own cuboid and nothing else; nothing hides them
// The manger, the front, the walls and the decoration are never a target and never hide anything.
// `point` is where the ray enters the volume; `t` its distance factor.
//
// The spots follow the zones of care-look.js (spotAt); the far legs and hooves (the right side, away
// from the aisle) are a little bigger (rule 19). Where a ray enters several leg or hoof capsules, the
// one it runs through nearest to its axis wins (spotEntry), so the visible far leg beside the near
// one is hit as well. All sizes are hit constants, no game values.
import * as THREE from 'three';
import { SPOTS, TOOLS, TOOL_SPOTS } from '../../../domain/stable/grooming.js';
import { REST } from '../horse/anatomy.js';
import { profileFor, restPoint } from '../horse/profile.js';
import { EAR, headPoint } from '../horse/skeleton.js';
import { boxLayout } from './layout.js';
import { rayAxisDistance, rayHitsAabb, rayHitsCapsule } from './pick-math.js';

export const PICK_FILTERS = Object.freeze(['spot', 'pet', 'horse', 'mouth', 'trough', 'bedding']);

/** Far legs (rule 19): the radius grows by this factor (they stick out a little beside the near legs). */
const FAR_GROW = 1.12;
/** The mouth volume is the head with this margin (m, horse; the pony scales it). */
const MOUTH_MARGIN = 0.08;
/**
 * Among the legs and hooves a ray enters, the capsule it runs through nearest to its axis (in units
 * of the radius) wins; a hoof counts its distance with this factor, so a hoof beats the leg whose
 * capsule only reaches over it.
 */
const HOOF_BIAS = 0.5;
/** A leg or hoof behind the first one wins only with a score below this share of the first one's. */
const CHALLENGE = 0.8;
/**
 * With a tool in play (the tool and its open spots are known) the leg that a ray enters first keeps
 * the ray when it runs within this many radii of its axis (the core of the leg, hoofs excepted): the
 * leg behind it wins only in the outer part, where the visible sliver of the far leg is. Seen from
 * the side the two front legs and the two hind legs stand almost in a line, so with both open the
 * leg behind would otherwise take about half of the pixels of the near one (from every side).
 */
const NEAR_CORE = 0.5;
const TROUGH_MARGIN = 0.05;
const BEDDING_MARGIN = 0.03;
const MANGER_MARGIN = 0.03;
/** The manger volume reaches this far above its rim: the hay and the muzzle of the eating horse. */
const MANGER_UP = 0.45;
/** The hair of the tail hangs down to this height (m). */
const TAIL_END_Y = 0.45;

const F = REST.front;
const H = REST.hind;
/** A point along the hoof (z) at the height of the rest point plus 1.5 cm. */
const hoof = (p, dz) => [p[0], p[1] + 0.015, p[2] + dz];
const mirrorX = (p) => [-p[0], p[1], p[2]];
const head = (s, f = 0, x = 0) => headPoint(s, f, x).toArray();

/** The far side of the horse as seen from the aisle (the right side, the bones `R...`). */
const FAR_SPOTS = Object.freeze(['legFR', 'legHR', 'hoofFR', 'hoofHR']);

/** The capsules `{ spot, bone, a, b, radius }` of one leg or hoof side (`side` 1 left, -1 right). */
function sideShapes(side) {
  const p = side === 1 ? 'L' : 'R';
  const at = (a) => (side === 1 ? a : mirrorX(a));
  const s = (spot, bone, a, b, radius) => ({
    spot: `${spot}${p}`,
    bone: `${p}${bone}`,
    a: at(a),
    b: at(b),
    radius,
  });
  return [
    s('legF', 'forearm', [0.17, 0.95, 0.58], F.knee, 0.13),
    s('legF', 'fcannon', F.knee, F.fetlock, 0.08),
    s('legF', 'fpastern', F.fetlock, [0.16, 0.1, 0.64], 0.08),
    s('legH', 'femur', [0.17, 1.05, -0.72], [0.19, 0.92, -0.4], 0.16),
    s('legH', 'tibia', [0.19, 1.04, -0.5], H.hock, 0.15),
    s('legH', 'hcannon', H.hock, H.fetlock, 0.08),
    s('legH', 'hpastern', H.fetlock, [0.12, 0.1, -0.66], 0.08),
    // the hooves: the middle of the capsule is the hoof point of the rest pose (the tip of the wall)
    s('hoofF', 'fpastern', hoof(F.hoof, -0.04), hoof(F.hoof, 0.04), 0.09),
    s('hoofH', 'hpastern', hoof(H.hoof, -0.04), hoof(H.hoof, 0.04), 0.085),
  ];
}

/**
 * The capsules of the 14 spots in the reference space of the horse (REST): `{ spot, bone, a, b,
 * radius }`, `a` and `b` as [x, y, z]. The first entries of a spot are the ones that a ray meets
 * first from the aisle. The far legs are already grown.
 */
const BASE_SHAPES = [
  // neck and shoulder: the front of the torso and the neck up to the poll
  { spot: 'neckShoulder', bone: 'spineFront', a: [0, 1.46, 0.3], b: [0, 1.46, 0.72], radius: 0.29 },
  { spot: 'neckShoulder', bone: 'spineFront', a: [0, 1.3, 0.3], b: [0, 1.3, 0.72], radius: 0.38 },
  { spot: 'neckShoulder', bone: 'spineFront', a: [0, 1.02, 0.3], b: [0, 1.02, 0.72], radius: 0.3 },
  { spot: 'neckShoulder', bone: 'neck1', a: [0, 1.3, 0.52], b: [0, 1.64, 0.97], radius: 0.26 },
  { spot: 'neckShoulder', bone: 'neck2', a: [0, 1.64, 0.97], b: [0, 1.9, 1.24], radius: 0.18 },
  { spot: 'neckShoulder', bone: 'neck3', a: [0, 1.9, 1.24], b: [0, 2.03, 1.38], radius: 0.13 },
  // back and belly
  { spot: 'backBelly', bone: 'root', a: [0, 1.46, -0.22], b: [0, 1.46, 0.22], radius: 0.29 },
  { spot: 'backBelly', bone: 'root', a: [0, 1.3, -0.22], b: [0, 1.3, 0.22], radius: 0.38 },
  { spot: 'backBelly', bone: 'root', a: [0, 1.02, -0.22], b: [0, 1.02, 0.22], radius: 0.3 },
  // croup
  { spot: 'croup', bone: 'spineRear', a: [0, 1.46, -0.3], b: [0, 1.46, -0.6], radius: 0.29 },
  { spot: 'croup', bone: 'spineRear', a: [0, 1.3, -0.3], b: [0, 1.3, -0.6], radius: 0.38 },
  { spot: 'croup', bone: 'spineRear', a: [0, 1.02, -0.3], b: [0, 1.08, -0.55], radius: 0.3 },
  { spot: 'croup', bone: 'spineRear', a: [0, 1.32, -0.66], b: [0, 1.3, -0.84], radius: 0.24 },
  ...sideShapes(1),
  ...sideShapes(-1),
  // head with the ears and the jaw
  { spot: 'head', bone: 'head', a: head(0.02, -0.06), b: head(0.22, -0.07), radius: 0.17 },
  { spot: 'head', bone: 'head', a: head(0, 0), b: head(0.25, 0), radius: 0.13 },
  { spot: 'head', bone: 'head', a: head(0.25, 0), b: head(0.58, -0.02), radius: 0.1 },
  { spot: 'head', bone: 'jaw', a: head(0.15, -0.06), b: head(0.5, -0.05), radius: 0.07 },
  ...[1, -1].map((side) => ({
    spot: 'head',
    bone: side === 1 ? 'Lear' : 'Rear',
    a: EAR.base(side).toArray(),
    b: EAR.base(side).addScaledVector(EAR.dir(side), EAR.length).toArray(),
    radius: 0.045,
  })),
  // the mane: the crest line over the neck
  { spot: 'mane', bone: 'neck1', a: [-0.04, 1.58, 0.42], b: [-0.04, 1.82, 0.78], radius: 0.2 },
  { spot: 'mane', bone: 'neck2', a: [-0.04, 1.82, 0.78], b: [-0.04, 2.08, 1.08], radius: 0.2 },
  { spot: 'mane', bone: 'neck3', a: [-0.04, 2.08, 1.08], b: [-0.04, 2.2, 1.3], radius: 0.2 },
  { spot: 'mane', bone: 'head', a: head(-0.02, 0.08), b: head(0.1, 0.07), radius: 0.07 },
  // the tail: the root and the hair down to 0.45 m
  ...[1, 2, 3, 4].map((i) => ({
    spot: 'tail',
    bone: `tail${i}`,
    a: REST.tail[i - 1],
    b: REST.tail[i],
    radius: 0.14,
  })),
  { spot: 'tail', bone: 'tail5', a: REST.tail[4], b: [0, TAIL_END_Y, -0.97], radius: 0.14 },
];

/** The far legs and hooves: a little bigger than the near ones. */
function farShape(s) {
  return FAR_SPOTS.includes(s.spot) ? { ...s, radius: s.radius * FAR_GROW } : s;
}

export const HIT_SHAPES = Object.freeze(BASE_SHAPES.map((s) => Object.freeze(farShape(s))));

// --- the volumes in the world -------------------------------------------------------------------

const rests = new Map(); // size → the shapes in the rest space of that size (the profile's `place`)
const STRETCH_STEP = 0.01;

/**
 * How far the map of the profile stretches a small sphere around `p` at the most (1 for the horse).
 * The pony is narrower and shorter than the horse by different factors (profile.js), so one common
 * factor on the radii would leave parts of its body outside of the volumes.
 */
function stretchAt(profile, p) {
  let most = 0;
  for (let axis = 0; axis < 3; axis += 1) {
    const hi = [...p];
    const lo = [...p];
    hi[axis] += STRETCH_STEP;
    lo[axis] -= STRETCH_STEP;
    const a = restPoint(profile, hi);
    const b = restPoint(profile, lo);
    most = Math.max(most, Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]) / (2 * STRETCH_STEP));
  }
  return most;
}

function shapesFor(size) {
  if (!rests.has(size)) {
    const profile = profileFor(size);
    rests.set(
      size,
      HIT_SHAPES.map((s) => ({
        ...s,
        a: restPoint(profile, s.a),
        b: restPoint(profile, s.b),
        grow: stretchAt(
          profile,
          s.a.map((value, i) => (value + s.b[i]) / 2),
        ),
      })),
    );
  }
  return rests.get(size);
}

/**
 * The capsules of a stable horse in the world ({ bones, size, object }: a StableHorse): the 14 spots
 * (`owner: 'spot'`) and the head with its margin (`owner: 'mouth'`). A point of a shape is carried by
 * its bone like the anchors are: `bone.localToWorld(point - bone.userData.rest)`. The radii follow the
 * stretch of the map of the pony at the shape (stretchAt).
 */
export function horseVolumes(horse) {
  const { bones, size } = horse;
  horse.object?.updateMatrixWorld(true);
  const out = [];
  const scratch = new THREE.Vector3();
  const world = (bone, local) => {
    const r = bone.userData.rest;
    scratch.set(local[0] - r.x, local[1] - r.y, local[2] - r.z);
    const w = bone.localToWorld(scratch);
    return { x: w.x, y: w.y, z: w.z };
  };
  for (const s of shapesFor(size)) {
    const bone = bones[s.bone];
    if (!bone) continue;
    const a = world(bone, s.a);
    const b = world(bone, s.b);
    out.push({
      type: 'capsule',
      owner: 'spot',
      spot: s.spot,
      bone: s.bone,
      a,
      b,
      radius: s.radius * s.grow,
    });
    if (s.spot === 'head') {
      out.push({
        type: 'capsule',
        owner: 'mouth',
        spot: null,
        a,
        b,
        radius: (s.radius + MOUTH_MARGIN) * s.grow,
      });
    }
  }
  return out;
}

/** The cuboids of trough, bedding and manger of a box (`bedHeight`: the shown height of the bedding). */
export function fixtureVolumes(box, bedHeight) {
  const l = boxLayout(box);
  const t = l.trough;
  const reach = t.radius + TROUGH_MARGIN;
  const m = MANGER_MARGIN;
  return [
    {
      type: 'box',
      owner: 'trough',
      min: { x: t.center.x - reach, y: t.rim - t.depth - TROUGH_MARGIN, z: t.center.z - reach },
      max: { x: t.center.x + reach, y: t.rim + TROUGH_MARGIN, z: t.center.z + reach },
    },
    {
      type: 'box',
      owner: 'bedding',
      min: { x: l.bedding.min.x, y: 0, z: l.bedding.min.z },
      max: { x: l.bedding.max.x, y: bedHeight + BEDDING_MARGIN, z: l.bedding.max.z },
    },
    {
      type: 'box',
      owner: 'manger',
      min: { x: l.manger.min.x - m, y: l.manger.min.y - m, z: l.manger.min.z - m },
      max: { x: l.manger.max.x + m, y: l.manger.max.y + MANGER_UP, z: l.manger.max.z + m },
    },
  ];
}

// --- the rules ----------------------------------------------------------------------------------

const TIE = 1e-9;

function entry(volume, ray) {
  return volume.type === 'capsule'
    ? rayHitsCapsule(ray, volume.a, volume.b, volume.radius)
    : rayHitsAabb(ray, volume.min, volume.max);
}

/** The first volume (the earlier of two at the same distance) that `accept` lets pass, and its t. */
function firstEntry(volumes, ray, accept) {
  let best = null;
  let bestT = Infinity;
  for (const volume of volumes) {
    if (!accept(volume)) continue;
    const t = entry(volume, ray);
    if (t !== null && t < bestT - TIE) {
      best = volume;
      bestT = t;
    }
  }
  return best ? { volume: best, t: bestT } : null;
}

/**
 * The spot capsule a ray means: the first one it enters; but when that is a leg or a hoof, a leg or
 * hoof capsule behind it wins if the ray runs clearly nearer to its axis (the visible far leg lies
 * beside the near one, whose capsule reaches over it). The distance to the axis in units of the
 * radius is the score, a hoof counts it with HOOF_BIAS; a challenger needs a score below CHALLENGE
 * times the one of the first capsule, the best challenger wins. With `solid` (a tool and its open
 * spots are known) a first leg keeps the ray within its core (NEAR_CORE). A hoof that is entered first is
 * challenged by hooves only: the far leg behind a lifted hoof is hidden by it.
 */
function spotEntry(volumes, ray, accept, hairTool = null, solid = false) {
  const first = firstEntry(volumes, ray, accept);
  const hair = first && hairTool && hairEntry(volumes, ray, accept, first.volume.spot, hairTool);
  if (hair) return hair;
  if (!first || !isLimb(first.volume)) return first;
  const score = (v) => (rayAxisDistance(ray, v.a, v.b) / v.radius) * (isHoof(v) ? HOOF_BIAS : 1);
  if (solid && !isHoof(first.volume) && score(first.volume) <= NEAR_CORE) return first;
  const limit = score(first.volume) * CHALLENGE;
  let best = first;
  let bestScore = limit;
  for (const volume of volumes) {
    if (!accept(volume) || !isLimb(volume) || volume === first.volume) continue;
    if (isHoof(first.volume) && !isHoof(volume)) continue;
    const t = entry(volume, ray);
    if (t === null) continue;
    const s = score(volume);
    if (s < bestScore - TIE) {
      best = { volume, t };
      bestScore = s;
    }
  }
  return best;
}

/**
 * Mane and tail hang on the far side of the neck and the croup: a ray from the aisle enters the
 * capsules of neck and shoulder or of the croup first, although it meets the hair on the real body.
 * So where the ray runs near the axis of a hair capsule (within HAIR_AXIS radii), the hair wins
 * over neckShoulder (mane) or croup (tail), but only for a tool that works on that hair (the comb):
 * the body tools and petting keep the neck and croup skin that the ray shows.
 */
const HAIR_OVER = Object.freeze({ neckShoulder: 'mane', croup: 'tail' });
const HAIR_AXIS = 0.8;
/** The hair capsules over the withers (neck1) and at the root of the tail (tail1) lie under the blanket: they never win. */
const HAIR_SKIP_BONES = Object.freeze(['neck1', 'tail1']);
function hairEntry(volumes, ray, accept, first, tool) {
  const hair = HAIR_OVER[first];
  if (!hair || !TOOL_SPOTS[tool].includes(hair)) return null;
  return firstEntry(
    volumes,
    ray,
    (v) =>
      accept(v) &&
      v.spot === hair &&
      !HAIR_SKIP_BONES.includes(v.bone) &&
      rayAxisDistance(ray, v.a, v.b) <= HAIR_AXIS * v.radius,
  );
}

const pointOn = (ray, t) => ({
  x: ray.origin.x + ray.direction.x * t,
  y: ray.origin.y + ray.direction.y * t,
  z: ray.origin.z + ray.direction.z * t,
});

const isSpot = (v) => v.owner === 'spot';
const isHoof = (v) => v.spot.startsWith('hoof');
const isLimb = (v) => v.spot.startsWith('leg') || v.spot.startsWith('hoof');
const isBody = (v) => v.owner === 'spot' || v.owner === 'mouth';
const ownerIs = (owner) => (v) => v.owner === owner;

/**
 * The open leg or hoof behind a done one (2026-12-10): the far front leg stands almost wholly behind
 * the near one in the close view, so a wipe over the clean near leg must clean the far leg behind it.
 * When the chosen capsule is a leg or hoof of the tool whose spot is done, the leg or hoof capsule of
 * an open spot of the tool from the same pair (front or hind) that the ray also enters wins (the
 * one the ray runs through nearest to its axis, like spotEntry); else null (the usual choice stays).
 */
function openEntry(volumes, ray, found, tool, open) {
  const spot = found?.volume.spot;
  if (!found || !isLimb(found.volume) || !TOOL_SPOTS[tool].includes(spot) || open.includes(spot)) {
    return null;
  }
  const pairOf = (name) => (name.startsWith('leg') ? name[3] : name[4]); // 'F' or 'H'
  const wanted = (v) =>
    isSpot(v) &&
    isLimb(v) &&
    open.includes(v.spot) &&
    TOOL_SPOTS[tool].includes(v.spot) &&
    pairOf(v.spot) === pairOf(spot);
  let best = null;
  let bestScore = Infinity;
  for (const volume of volumes) {
    if (!wanted(volume)) continue;
    const t = entry(volume, ray);
    if (t === null) continue;
    const s = rayAxisDistance(ray, volume.a, volume.b) / volume.radius;
    if (s < bestScore - TIE) {
      best = { volume, t };
      bestScore = s;
    }
  }
  return best;
}

/**
 * What the ray hits for a filter ('spot', 'pet', 'horse', 'mouth', 'trough', 'bedding'), see the
 * header: `{ kind, spot, point, t }` or null. `tool` (an id of TOOLS) limits 'spot' to its spots;
 * `open` (the spots of the tool that are not done yet, optional) lets an open leg or hoof behind a
 * done one win (openEntry). Throws for an unknown filter or tool.
 */
export function pickHit(volumes, ray, filter, { tool, open } = {}) {
  if (!PICK_FILTERS.includes(filter)) throw new Error(`Unknown pick filter ${String(filter)}`);
  if (tool !== undefined && tool !== null && !TOOLS.includes(tool)) {
    throw new Error(`Unknown tool ${String(tool)}`);
  }
  const accept = { spot: isSpot, pet: isSpot, horse: isBody, mouth: ownerIs('mouth') }[filter];
  const hairTool = filter === 'spot' && tool ? tool : null;
  let found =
    filter === 'spot' || filter === 'pet'
      ? spotEntry(volumes, ray, accept, hairTool, Boolean(hairTool) && Array.isArray(open))
      : firstEntry(volumes, ray, accept ?? ownerIs(filter));
  if (hairTool && Array.isArray(open)) found = openEntry(volumes, ray, found, tool, open) ?? found;
  if (!found) return null;
  const { volume, t } = found;
  if (filter === 'spot' && tool && !TOOL_SPOTS[tool].includes(volume.spot)) return null;
  if (filter === 'pet' && volume.spot !== 'neckShoulder') return null;
  const spot = filter === 'spot' || filter === 'pet' ? volume.spot : null;
  return { kind: filter, spot, point: pointOn(ray, t), t };
}

// --- a point that a tap meets exactly -----------------------------------------------------------

const AXIS_STEPS = [0.5, 0.3, 0.7, 0.15, 0.85];
const NEIGHBOUR = 0.6;
const sub = (a, b) => ({ x: a.x - b.x, y: a.y - b.y, z: a.z - b.z });
const cross = (a, b) => ({
  x: a.y * b.z - a.z * b.y,
  y: a.z * b.x - a.x * b.z,
  z: a.x * b.y - a.y * b.x,
});
const unit = (a) => {
  const l = Math.hypot(a.x, a.y, a.z) || 1;
  return { x: a.x / l, y: a.y / l, z: a.z / l };
};

/** The candidates on a capsule in the fixed order: per step the axis point, then four neighbours. */
function* candidates(volume, eye) {
  for (const u of AXIS_STEPS) {
    const c = {
      x: volume.a.x + (volume.b.x - volume.a.x) * u,
      y: volume.a.y + (volume.b.y - volume.a.y) * u,
      z: volume.a.z + (volume.b.z - volume.a.z) * u,
    };
    const sight = unit(sub(c, eye));
    const up = Math.abs(sight.y) > 0.99 ? { x: 1, y: 0, z: 0 } : { x: 0, y: 1, z: 0 };
    const e1 = unit(cross(sight, up));
    const e2 = unit(cross(sight, e1));
    const d = NEIGHBOUR * volume.radius;
    yield c;
    for (const [e, sign] of [
      [e1, 1],
      [e1, -1],
      [e2, 1],
      [e2, -1],
    ]) {
      yield { x: c.x + e.x * d * sign, y: c.y + e.y * d * sign, z: c.z + e.z * d * sign };
    }
  }
}

/**
 * For every spot a point in the world at which a tap meets exactly this spot: the entry point of a
 * ray from `eye` that enters this spot first, whose entry point `inView` accepts (on the screen with
 * a margin) and whose ray crosses no mouth volume (except for 'head'), manger or trough.
 * Without such a candidate the first one that only fails the last condition counts; else null.
 */
export function spotPointsFrom(volumes, eye, inView) {
  const result = Object.fromEntries(SPOTS.map((spot) => [spot, null]));
  const blockers = volumes.filter((v) => v.owner === 'manger' || v.owner === 'trough');
  const mouth = volumes.filter((v) => v.owner === 'mouth');
  for (const spot of SPOTS) {
    let fallback = null;
    search: for (const volume of volumes.filter((v) => isSpot(v) && v.spot === spot)) {
      for (const c of candidates(volume, eye)) {
        const ray = { origin: eye, direction: sub(c, eye) };
        const found = spotEntry(volumes, ray, isSpot);
        if (!found || found.volume.spot !== spot) continue;
        const point = pointOn(ray, found.t);
        if (!inView(point)) continue;
        const blocked = [...blockers, ...(spot === 'head' ? [] : mouth)].some(
          (v) => entry(v, ray) !== null,
        );
        if (!blocked) {
          result[spot] = point;
          break search;
        }
        fallback ??= point;
      }
    }
    result[spot] ??= fallback;
  }
  return result;
}
