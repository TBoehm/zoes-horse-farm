// The tufts of grass and the flowers of the pasture (STA-033d, rule 42; docs/specs/pferdestall/STA-033-koppel.md,
// "Gestaltung (STA-033d)"). Pure: no three.js, no DOM, no state. Metres, ground at y = 0. They are one mesh of
// their own (pasture-mesh.js) that only the pasture view draws: from the yard the horses of the pasture have
// priority (rule 44), and the mesh costs one draw call.
//
//   DETAIL_RULES[level]          how many tufts and groups of flowers, and the shape of a flower head
//   FLOWER_KINDS                 the three kinds { name, rim, center } (daisy, clover, dandelion)
//   freeGrass(x, z, margin)      is the point on the grass that nothing else covers (sand, earth, trough,
//                                shelter, fence, wall), with `margin` m to spare
//   tuftSpots(level)             [{ x, z, heading, height }]
//   flowerGroups(level)          [{ kind, x, z, flowers: [{ x, z, heading, lift }] }]
//   detailGeometry(level)        the mesh as plain arrays { position, normal, color, triangles }
//
// Where they stand comes from a fixed seed: the same level gives the same picture on every start.
import { PASTURE, pastureWornSpots } from './layout.js';
import { createBuilder, rngOf } from './outdoor-plan.js';

export const FLOWER_KINDS = Object.freeze([
  Object.freeze({ name: 'daisy', rim: 0xffffff, center: 0xf5d33b }),
  Object.freeze({ name: 'clover', rim: 0xf6e4ec, center: 0xe58fb2 }),
  Object.freeze({ name: 'dandelion', rim: 0xf6c70f, center: 0xe2a800 }),
]);

// the corners of a flower head (3 at low), the groups of each kind, three flowers to a group
export const DETAIL_RULES = Object.freeze({
  low: Object.freeze({ tufts: 36, groupsPerKind: 4, headSides: 3 }),
  medium: Object.freeze({ tufts: 44, groupsPerKind: 5, headSides: 3 }),
  high: Object.freeze({ tufts: 56, groupsPerKind: 5, headSides: 4 }),
});
export const FLOWERS_PER_GROUP = 3;
const SEED = 20261213;
const HEAD_RADIUS = 0.13; // a head is bigger than a real daisy: it has to read from the viewpoint
const BLADE = Object.freeze({ foot: 0x5d8d45, tip: 0xa3d072, width: 0.07, reach: 0.2 });

/** Is (x, z) on grass that nothing else covers, with `margin` m to spare round the other things? */
export function freeGrass(x, z, margin = 0.3) {
  const a = PASTURE.area;
  // the fence and the rear wall of the stable
  if (x < a.x0 + 0.5 + margin || x > a.x1 - 0.5 - margin) return false;
  if (z < a.z0 + 0.5 + margin || z > a.z1 - 0.4 - margin) return false;
  const roll = PASTURE.roll;
  if (Math.hypot(x - roll.x, z - roll.z) < roll.radius + 0.3 + margin) return false;
  const t = PASTURE.trough;
  const sh = PASTURE.shelter;
  const inRect = (x0, x1, z0, z1, m) => x > x0 - m && x < x1 + m && z > z0 - m && z < z1 + m;
  if (
    inRect(
      t.x - t.length / 2,
      t.x + t.length / 2,
      t.z - t.depth / 2,
      t.z + t.depth / 2,
      0.5 + margin,
    )
  ) {
    return false;
  }
  // under the shelter (and its roof, which reaches 0.3 m over the footprint)
  if (inRect(sh.x0, sh.x1, sh.z0, sh.z1, 0.5 + margin)) return false;
  for (const e of pastureWornSpots()) {
    // the worn places reach as far as their ellipse (the edge of it wobbles by 10 %)
    const u = (x - e.x) / (e.rx * 1.1 + margin);
    const v = (z - e.z) / (e.rz * 1.1 + margin);
    if (u * u + v * v < 1) return false;
  }
  return true;
}

/** Points on free grass, apart from each other by at least `apart` m, from the seed. */
function scatter(count, apart, seed, taken = [], takenApart = apart) {
  const a = PASTURE.area;
  const rng = rngOf(seed);
  const points = [];
  for (let tries = 0; points.length < count && tries < 20000; tries += 1) {
    const x = a.x0 + rng() * (a.x1 - a.x0);
    const z = a.z0 + rng() * (a.z1 - a.z0);
    if (!freeGrass(x, z)) continue;
    if (points.some((p) => Math.hypot(p.x - x, p.z - z) < apart)) continue;
    if (taken.some((p) => Math.hypot(p.x - x, p.z - z) < takenApart)) continue;
    points.push({ x, z, spare: rng(), turn: rng() });
  }
  return points;
}

const cache = new Map();
const levelKey = (level) => (DETAIL_RULES[level] ? level : 'low');

/** The tufts of the level: [{ x, z, heading, height }], height at most PASTURE.tufts.maxHeight. */
export function tuftSpots(level = 'low') {
  const key = levelKey(level);
  if (!cache.has(`t:${key}`)) {
    const { tufts } = DETAIL_RULES[key];
    const max = PASTURE.tufts.maxHeight;
    cache.set(
      `t:${key}`,
      Object.freeze(
        scatter(tufts, 3.0, SEED + 1).map((p) =>
          Object.freeze({
            x: p.x,
            z: p.z,
            heading: p.turn * Math.PI * 2,
            height: max * (0.6 + 0.4 * p.spare),
          }),
        ),
      ),
    );
  }
  return cache.get(`t:${key}`);
}

/** The groups of flowers of the level: `groupsPerKind` of every kind, three flowers close together in each. */
export function flowerGroups(level = 'low') {
  const key = levelKey(level);
  if (!cache.has(`f:${key}`)) {
    const { groupsPerKind } = DETAIL_RULES[key];
    const centers = scatter(
      groupsPerKind * FLOWER_KINDS.length,
      4.0,
      SEED + 2,
      tuftSpots(key),
      0.7,
    );
    const rng = rngOf(SEED + 3);
    const groups = centers.map((c, i) => {
      const flowers = [];
      for (let k = 0; k < FLOWERS_PER_GROUP; k += 1) {
        const angle = ((k + rng() * 0.4) / FLOWERS_PER_GROUP) * Math.PI * 2;
        const r = 0.14 + 0.16 * rng();
        flowers.push(
          Object.freeze({
            x: c.x + Math.cos(angle) * r,
            z: c.z + Math.sin(angle) * r,
            heading: rng() * Math.PI * 2,
            lift: 0.07 + 0.05 * rng(),
          }),
        );
      }
      return Object.freeze({
        kind: FLOWER_KINDS[i % FLOWER_KINDS.length].name,
        x: c.x,
        z: c.z,
        flowers: Object.freeze(flowers),
      });
    });
    cache.set(`f:${key}`, Object.freeze(groups));
  }
  return cache.get(`f:${key}`);
}

const TILT = (() => {
  // the head of a flower turns to the viewpoint of the pasture (north-west, above): its normal
  const n = [-0.5, 0.75, -0.55];
  const l = Math.hypot(...n);
  return n.map((v) => v / l);
})();

/** A tuft: three blades that lean outwards from the middle, dark at the foot and light at the tip. */
function addTuft(b, { x, z, heading, height }) {
  for (let k = 0; k < 3; k += 1) {
    const t = heading + (k / 3) * Math.PI * 2;
    const out = [Math.cos(t), Math.sin(t)];
    const side = [-out[1], out[0]];
    const foot = [x + out[0] * 0.03, z + out[1] * 0.03];
    const tip = [x + out[0] * BLADE.reach, z + out[1] * BLADE.reach];
    b.tri(
      [foot[0] + side[0] * BLADE.width, 0.005, foot[1] + side[1] * BLADE.width],
      [foot[0] - side[0] * BLADE.width, 0.005, foot[1] - side[1] * BLADE.width],
      [tip[0], height, tip[1]],
      [BLADE.foot, BLADE.foot, BLADE.tip],
      [out[0], 0.3, out[1]],
      false,
    );
  }
}

/** A flower head: a fan from the middle (the colour of the centre) to the rim, tilted towards the viewpoint. */
function addFlower(b, kind, flower, sides, radius) {
  const up = TILT;
  // two axes in the plane of the head
  const ax = (() => {
    const v = [up[2], 0, -up[0]];
    const l = Math.hypot(...v);
    return v.map((c) => c / l);
  })();
  const ay = [
    up[1] * ax[2] - up[2] * ax[1],
    up[2] * ax[0] - up[0] * ax[2],
    up[0] * ax[1] - up[1] * ax[0],
  ];
  const c = [flower.x, flower.lift, flower.z];
  const rim = Array.from({ length: sides }, (_, i) => {
    const t = flower.heading + (i / sides) * Math.PI * 2;
    const u = Math.cos(t) * radius;
    const v = Math.sin(t) * radius;
    return [
      c[0] + ax[0] * u + ay[0] * v,
      c[1] + ax[1] * u + ay[1] * v,
      c[2] + ax[2] * u + ay[2] * v,
    ];
  });
  for (let i = 0; i < sides; i += 1) {
    b.tri(c, rim[i], rim[(i + 1) % sides], [kind.center, kind.rim, kind.rim], up, false);
  }
}

const GEOMETRY = new Map();

/** The mesh of the tufts and flowers of the level as plain arrays (see the header); the same object for a level. */
export function detailGeometry(level = 'low') {
  const key = levelKey(level);
  if (GEOMETRY.has(key)) return GEOMETRY.get(key);
  const b = createBuilder();
  for (const tuft of tuftSpots(key)) addTuft(b, tuft);
  const { headSides } = DETAIL_RULES[key];
  for (const group of flowerGroups(key)) {
    const kind = FLOWER_KINDS.find((k) => k.name === group.kind);
    for (const flower of group.flowers) addFlower(b, kind, flower, headSides, HEAD_RADIUS);
  }
  const result = Object.freeze(b.result());
  GEOMETRY.set(key, result);
  return result;
}
