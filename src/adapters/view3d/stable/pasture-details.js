// The tufts of grass and the flowers of the pasture (STA-033d, rule 42; docs/specs/pferdestall/STA-033-koppel.md,
// "Gestaltung (STA-033d)"). Pure: no three.js, no DOM, no state. Metres, ground at y = 0. They are one mesh of
// their own (pasture-mesh.js) that only the pasture view draws: from the yard the horses of the pasture have
// priority (rule 44), and the mesh costs one draw call.
//
//   DETAIL_RULES[level]          how many tuft clusters and groups of flowers, and the shape of a flower head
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
  // `radius`: of a head; the heads are bigger than real ones, they have to read from the viewpoint
  Object.freeze({ name: 'daisy', rim: 0xffffff, center: 0xf5d33b, radius: 0.22 }),
  Object.freeze({ name: 'clover', rim: 0xf6e4ec, center: 0xe58fb2, radius: 0.2 }),
  Object.freeze({ name: 'dandelion', rim: 0xf6c70f, center: 0xe2a800, radius: 0.2 }),
]);

// `tuftClusters` (two tufts close together each), the groups of each kind (three flowers close together in
// each), and the head of each kind: `sides` corners on the rim, `star` makes every second one an inner corner
// (a daisy with five petals has ten rim points); a dandelion is a dense disc
export const DETAIL_RULES = Object.freeze({
  low: Object.freeze({
    tuftClusters: 6,
    blades: 4,
    groupsPerKind: 3,
    heads: Object.freeze({
      daisy: Object.freeze({ sides: 5, star: false }),
      clover: Object.freeze({ sides: 5, star: false }),
      dandelion: Object.freeze({ sides: 6, star: false }),
    }),
  }),
  medium: Object.freeze({
    tuftClusters: 8,
    blades: 4,
    groupsPerKind: 4,
    heads: Object.freeze({
      daisy: Object.freeze({ sides: 5, star: false }),
      clover: Object.freeze({ sides: 5, star: false }),
      dandelion: Object.freeze({ sides: 6, star: false }),
    }),
  }),
  high: Object.freeze({
    tuftClusters: 10,
    blades: 5,
    groupsPerKind: 4,
    heads: Object.freeze({
      daisy: Object.freeze({ sides: 5, star: true }),
      clover: Object.freeze({ sides: 6, star: false }),
      dandelion: Object.freeze({ sides: 8, star: false }),
    }),
  }),
});
export const FLOWERS_PER_GROUP = 3;
const SEED = 20261213;
// a tuft is wide (it reaches 0.35 m to the side) and low (at most PASTURE.tufts.maxHeight)
export const BLADE = Object.freeze({ foot: 0x3d6b2e, tip: 0x5a8f3c, width: 0.09, reach: 0.35 });

/** Is (x, z) on grass that nothing else covers, with `margin` m to spare round the other things? */
export function freeGrass(x, z, margin = 0.3) {
  const a = PASTURE.area;
  const c = PASTURE.clearance;
  // the fence and the rear wall of the stable
  if (x < a.x0 + c.fence + margin || x > a.x1 - c.fence - margin) return false;
  if (z < a.z0 + c.fence + margin || z > a.z1 - c.wall - margin) return false;
  const roll = PASTURE.roll;
  if (Math.hypot(x - roll.x, z - roll.z) < roll.radius + c.roll + margin) return false;
  const t = PASTURE.trough;
  const sh = PASTURE.shelter;
  const inRect = (x0, x1, z0, z1, m) => x > x0 - m && x < x1 + m && z > z0 - m && z < z1 + m;
  if (
    inRect(
      t.x - t.length / 2,
      t.x + t.length / 2,
      t.z - t.depth / 2,
      t.z + t.depth / 2,
      c.trough + margin,
    )
  ) {
    return false;
  }
  // under the shelter (and its roof, which reaches 0.3 m over the footprint)
  if (inRect(sh.x0, sh.x1, sh.z0, sh.z1, c.shelter + margin)) return false;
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

/** The tufts of the level: [{ x, z, heading, height, cluster }], two to a cluster, height at most PASTURE.tufts.maxHeight. */
export function tuftSpots(level = 'low') {
  const key = levelKey(level);
  if (!cache.has(`t:${key}`)) {
    const { tuftClusters } = DETAIL_RULES[key];
    const max = PASTURE.tufts.maxHeight;
    const rng = rngOf(SEED + 4);
    const spots = [];
    scatter(tuftClusters, 4.0, SEED + 1).forEach((p, cluster) => {
      // the second tuft of a cluster stands 0.35 to 0.5 m from the first
      const turn = rng() * Math.PI * 2;
      const away = 0.35 + 0.15 * rng();
      const partners = [
        [p.x, p.z],
        [p.x + Math.cos(turn) * away, p.z + Math.sin(turn) * away],
      ];
      partners.forEach(([x, z], k) => {
        // a partner that would leave the free grass is left out
        if (!freeGrass(x, z)) return;
        spots.push(
          Object.freeze({
            x,
            z,
            heading: (k === 0 ? p.turn : rng()) * Math.PI * 2,
            height: max * (0.6 + 0.4 * (k === 0 ? p.spare : rng())),
            cluster,
          }),
        );
      });
    });
    cache.set(`t:${key}`, Object.freeze(spots));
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
        const r = 0.2 + 0.14 * rng();
        flowers.push(
          Object.freeze({
            x: c.x + Math.cos(angle) * r,
            z: c.z + Math.sin(angle) * r,
            heading: rng() * Math.PI * 2,
            lift: 0.08 + 0.04 * rng(),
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

/** A tuft: `blades` blades that lean outwards from the middle, dark at the foot and light at the tip. */
function addTuft(b, { x, z, heading, height }, blades) {
  for (let k = 0; k < blades; k += 1) {
    const t = heading + (k / blades) * Math.PI * 2;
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

/**
 * A flower head: a fan from the middle (the colour of the centre) to the rim, tilted towards the viewpoint.
 * `star`: the rim has `sides` outer points with an inner point between each (the petals of a daisy).
 */
function addFlower(b, kind, flower, { sides, star }) {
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
  const count = star ? sides * 2 : sides;
  const rim = Array.from({ length: count }, (_, i) => {
    const t = flower.heading + (i / count) * Math.PI * 2;
    const radius = star && i % 2 === 1 ? kind.radius * 0.5 : kind.radius;
    const u = Math.cos(t) * radius;
    const v = Math.sin(t) * radius;
    return [
      c[0] + ax[0] * u + ay[0] * v,
      c[1] + ax[1] * u + ay[1] * v,
      c[2] + ax[2] * u + ay[2] * v,
    ];
  });
  for (let i = 0; i < count; i += 1) {
    b.tri(c, rim[i], rim[(i + 1) % count], [kind.center, kind.rim, kind.rim], up, false);
  }
}

const GEOMETRY = new Map();

/** The mesh of the tufts and flowers of the level as plain arrays (see the header); the same object for a level. */
export function detailGeometry(level = 'low') {
  const key = levelKey(level);
  if (GEOMETRY.has(key)) return GEOMETRY.get(key);
  const b = createBuilder();
  const { blades, heads } = DETAIL_RULES[key];
  for (const tuft of tuftSpots(key)) addTuft(b, tuft, blades);
  for (const group of flowerGroups(key)) {
    const kind = FLOWER_KINDS.find((k) => k.name === group.kind);
    for (const flower of group.flowers) addFlower(b, kind, flower, heads[kind.name]);
  }
  const result = Object.freeze(b.result());
  GEOMETRY.set(key, result);
  return result;
}
