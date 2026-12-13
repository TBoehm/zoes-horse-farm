// The yard in front of the entrance as one mesh (STA-028; docs/specs/pferdestall/STA-028-fuehren-und-fertigmachen.md,
// "Szene und Gelände"). Pure: no three.js, no DOM, no state. Metres, ground at y = 0; the numbers of
// the yard (where the court, the round, the lane, the fence, the gate and the backdrop are) come
// from layout.js (YARD); what is written here are the shapes, the colours and the rules of the levels.
//
//   outdoorParts(level)       the parts: { name, kind, flat, min, max, ... } (see below); `flat` parts
//                             (meadow, court, sand, lawn) are no obstacle, the others are solid
//   outdoorSolids(level)      the solid parts: the boxes that the tests keep the ways and cameras out of
//   outdoorGeometry(level, { portion })
//                             the whole mesh as plain arrays { position, normal, color, triangles }
//                             (non-indexed, vertex colours in linear rgb, the light of the faces is
//                             baked in, the unlit material of the view outside draws it)
//                             `portion` ('oats' | 'muesli' | 'pellets' | null): the feed in the trough of the
//                             feeding place (STA-032b); the mesh is another one, no other draw call
//   groundHeight(x, z)        the height of the meadow (0 inside, a little higher at the backdrop)
//   OUTDOOR_COLORS            the colours (sRGB hex)
//
// Kinds of parts: 'ground' (the meadow, a polar grid), 'rect' (a flat rectangle), 'ring' (a flat
// annulus), 'island' (the raised lawn with its kerb), 'box', 'oriented' (a box turned about Y),
// 'tree', 'roof', 'gable', 'backdrop' (hills and sky in a ring) and 'dome' (its lid).
// The part that the backdrop and the ground make is round the middle of the backdrop (YARD.backdrop).
import { boxLayout, FEED_STAND, PASTURE, YARD } from './layout.js';

export const OUTDOOR_COLORS = Object.freeze({
  grass: 0x7fae62,
  grassDark: 0x6f9f55,
  lawn: 0x8cbc6c,
  paving: 0xaeb0b2,
  sand: 0xd9c798,
  arena: 0xd2b887,
  kerb: 0x9d9488,
  fence: 0xa27c4f,
  fenceAlt: 0xb58b58,
  fencePost: 0x7c5a38,
  fencePostCut: 0xd2b27c,
  gate: 0xb8905c,
  trunk: 0x6e5236,
  leaves: Object.freeze([0x6faa5a, 0x7fb865, 0x5f9a4f, 0x78b05e]),
  brick: 0xc4a08c,
  plaster: 0xf2eadb,
  gableWood: 0xc29a66,
  roof: 0x9b5646,
  roofUnder: 0xb59a74,
  trough: 0x8d6a42,
  troughInner: 0x6a4a2c,
  portion: Object.freeze({ oats: 0xe3c46a, muesli: 0xb98d5b, pellets: 0x6a4a34 }),
  skyLow: 0xeaf4f2,
  skyTop: 0xa6d3ee,
  hillsNear: Object.freeze([0x86b66a, 0x92c074]),
  hillsFar: Object.freeze([0x9fc09a, 0xb4d0b0]),
  hedge: Object.freeze([0x4f8a47, 0x5d9a50, 0x468041]),
});

/** The rules of the levels: segments of the rounds and of the backdrop, blobs of a crown, detail of the ground. */
const LEVEL_RULES = Object.freeze({
  low: Object.freeze({
    ringSegments: 32,
    islandSegments: 12,
    backdropSegments: 40,
    groundSegments: 24,
    groundRings: Object.freeze([0, 7, 13, 17, 18.5, 20.5]),
    crownBlobs: 2,
    blobSubdivision: 0,
    trunkSides: 6,
    farRidge: false,
    postSpacing: 2.8,
    meadowTrees: 4,
    hedgePiece: Infinity,
    surroundTrees: 2,
    surroundTree: Object.freeze({ crownBlobs: 2, blobSubdivision: 0, trunkSides: 6 }),
    shadeTree: Object.freeze({ blobSubdivision: 0, trunkSides: 6 }),
  }),
  medium: Object.freeze({
    ringSegments: 48,
    islandSegments: 16,
    backdropSegments: 56,
    groundSegments: 32,
    groundRings: Object.freeze([0, 5, 9, 13, 16, 18, 19, 20.5]),
    crownBlobs: 3,
    blobSubdivision: 1,
    trunkSides: 6,
    farRidge: true,
    postSpacing: 2.4,
    meadowTrees: 6,
    hedgePiece: 5.5,
    surroundTrees: 2,
    surroundTree: Object.freeze({ crownBlobs: 2, blobSubdivision: 0, trunkSides: 6 }),
    shadeTree: Object.freeze({ blobSubdivision: 0, trunkSides: 6 }),
  }),
  high: Object.freeze({
    ringSegments: 64,
    islandSegments: 24,
    backdropSegments: 72,
    groundSegments: 40,
    groundRings: Object.freeze([0, 4, 8, 11, 14, 16, 17.5, 18.5, 19.5, 20.5]),
    crownBlobs: 4,
    blobSubdivision: 1,
    trunkSides: 8,
    farRidge: true,
    postSpacing: 2.0,
    meadowTrees: 8,
    hedgePiece: 3.2,
    surroundTrees: 4,
    surroundTree: Object.freeze({ crownBlobs: 3, blobSubdivision: 0, trunkSides: 8 }),
    shadeTree: Object.freeze({ blobSubdivision: 1, trunkSides: 8 }),
  }),
});
/** The ground rings were laid out for a backdrop with a meadow of 18 m; they grow with the backdrop. */
const RING_BASE = 20.5;
const rulesOf = (level) => LEVEL_RULES[level] ?? LEVEL_RULES.low;

// --- helpers ------------------------------------------------------------------------------------

const TWO_PI = Math.PI * 2;
const clamp01 = (t) => Math.min(1, Math.max(0, t));
const smoothstep = (a, b, x) => {
  const t = clamp01((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};
export const mix = (a, b, t) => a + (b - a) * t;

/** A small seeded generator (mulberry32), so that the yard is the same on every start. */
export function rngOf(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const B = YARD.backdrop;

/** The height of the meadow: flat inside `flat` m of the middle of the backdrop, then it rises a little. */
export function groundHeight(x, z) {
  const r = Math.hypot(x - B.x, z - B.z);
  if (r <= B.flat) return 0;
  const a = Math.atan2(z - B.z, x - B.x);
  return smoothstep(B.flat, B.flat + 2.5, r) * (0.7 + 0.25 * Math.sin(3 * a + 1));
}

/** Heights of the two rows of hills of the backdrop at the angle `a` (rad, m). */
export function hillHeights(a) {
  const near = 2.4 + 0.9 * Math.sin(3 * a + 1) + 0.5 * Math.sin(7 * a + 2);
  const far = near + 1.5 + 0.7 * Math.sin(2 * a + 0.5) + 0.5 * Math.sin(5 * a);
  return { near, far };
}

const srgbToLinear = (c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
const linearOf = (hex) => [
  srgbToLinear(((hex >> 16) & 255) / 255),
  srgbToLinear(((hex >> 8) & 255) / 255),
  srgbToLinear((hex & 255) / 255),
];

/** The light that is baked into the faces: a fixed direction, a bright top, darker sides. */
const LIGHT = (() => {
  const l = [-0.35, 0.8, 0.5];
  const n = Math.hypot(...l);
  return l.map((v) => v / n);
})();
const shade = (n) => 0.66 + 0.34 * Math.max(0, n[0] * LIGHT[0] + n[1] * LIGHT[1] + n[2] * LIGHT[2]);

const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const cross = (a, b) => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const unit = (v) => {
  const l = Math.hypot(...v) || 1;
  return [v[0] / l, v[1] / l, v[2] / l];
};

/** Collects triangles with colours; `facing` is the direction the front side must point to. */
export function createBuilder() {
  const position = [];
  const normal = [];
  const color = [];
  /** A triangle; `colors`: one hex, or one per corner; `lit` false leaves the baked light out (the backdrop). */
  function tri(a, b, c, colors, facing, lit = true) {
    const n = cross(sub(b, a), sub(c, a));
    if (Math.hypot(...n) < 1e-12) return;
    const flip = facing && dot(n, facing) < 0;
    const u = unit(n).map((v) => (flip ? -v : v));
    const pts = flip ? [a, c, b] : [a, b, c];
    const list = Array.isArray(colors) ? colors : [colors, colors, colors];
    const order = flip ? [0, 2, 1] : [0, 1, 2];
    const k = lit ? shade(u) : 1;
    order.forEach((src, i) => {
      position.push(...pts[i]);
      normal.push(...u);
      const rgb = linearOf(list[src]);
      color.push(rgb[0] * k, rgb[1] * k, rgb[2] * k);
    });
  }
  function quad(a, b, c, d, colors, facing, lit = true) {
    const list = Array.isArray(colors) ? colors : [colors, colors, colors, colors];
    tri(a, b, c, [list[0], list[1], list[2]], facing, lit);
    tri(a, c, d, [list[0], list[2], list[3]], facing, lit);
  }
  return {
    tri,
    quad,
    result() {
      return {
        position: new Float32Array(position),
        normal: new Float32Array(normal),
        color: new Float32Array(color),
        triangles: position.length / 9,
      };
    },
  };
}

/** The corners of a box turned about Y by `yaw`: faces 'px' | 'nx' | 'py' | 'ny' | 'pz' | 'nz' of the local frame. */
function orientedFaces(center, yaw, half) {
  const c = Math.cos(yaw);
  const s = Math.sin(yaw);
  // local x → (c, 0, -s), local z → (s, 0, c) (the rotation of horse.object about Y)
  const ex = [c, 0, -s];
  const ey = [0, 1, 0];
  const ez = [s, 0, c];
  const at = (sx, sy, sz) => [
    center[0] + ex[0] * half[0] * sx + ez[0] * half[2] * sz,
    center[1] + half[1] * sy,
    center[2] + ex[2] * half[0] * sx + ez[2] * half[2] * sz,
  ];
  const sides = {
    px: { corners: [at(1, -1, -1), at(1, -1, 1), at(1, 1, 1), at(1, 1, -1)], n: ex },
    nx: {
      corners: [at(-1, -1, 1), at(-1, -1, -1), at(-1, 1, -1), at(-1, 1, 1)],
      n: ex.map((v) => -v),
    },
    py: { corners: [at(-1, 1, -1), at(1, 1, -1), at(1, 1, 1), at(-1, 1, 1)], n: ey },
    ny: { corners: [at(-1, -1, 1), at(1, -1, 1), at(1, -1, -1), at(-1, -1, -1)], n: [0, -1, 0] },
    pz: { corners: [at(-1, -1, 1), at(1, -1, 1), at(1, 1, 1), at(-1, 1, 1)], n: ez },
    nz: {
      corners: [at(1, -1, -1), at(-1, -1, -1), at(-1, 1, -1), at(1, 1, -1)],
      n: ez.map((v) => -v),
    },
  };
  return sides;
}

function boxBounds(center, yaw, half) {
  const faces = orientedFaces(center, yaw, half);
  const min = [Infinity, Infinity, Infinity];
  const max = [-Infinity, -Infinity, -Infinity];
  for (const { corners } of Object.values(faces)) {
    for (const p of corners) {
      for (let i = 0; i < 3; i += 1) {
        min[i] = Math.min(min[i], p[i]);
        max[i] = Math.max(max[i], p[i]);
      }
    }
  }
  return { min, max };
}

const xyz = (a) => Object.freeze({ x: a[0], y: a[1], z: a[2] });
export const make = (name, kind, min, max, flat, extra = {}) =>
  Object.freeze({ name, kind, flat, min: xyz(min), max: xyz(max), ...extra });

/** A box of the parts: axis aligned (`yaw` 0) or turned about Y; `hidden` are the sides that are not built. */
export const box = (name, [x0, y0, z0], [x1, y1, z1], color, hidden = [], topColor = color) =>
  make(name, 'box', [x0, y0, z0], [x1, y1, z1], false, { color, hidden, topColor });
export const oriented = (name, center, yaw, half, color, hidden = []) => {
  const { min, max } = boxBounds(center, yaw, half);
  return make(name, 'oriented', min, max, false, { center, yaw, half, color, hidden });
};

// --- the parts ----------------------------------------------------------------------------------

/** The line of the fence as a list of runs { from, to } (x, z); the gate leaves its gap. */
function fenceRuns() {
  const f = YARD.fence;
  const g = YARD.gate;
  const gap = [g.x - g.width / 2, g.x + g.width / 2];
  const building = { north: -3.6 - 0.1, south: 4.6 };
  return [
    { name: 'west', from: [f.x0, f.z1], to: [f.x0, f.z0] },
    { name: 'north.west', from: [f.x0, f.z0], to: [gap[0], f.z0] },
    { name: 'north.east', from: [gap[1], f.z0], to: [f.x1, f.z0] },
    { name: 'east.north', from: [f.x1, f.z0], to: [f.x1, building.north] },
    { name: 'east.south', from: [f.x1, building.south], to: [f.x1, f.z1] },
    { name: 'south', from: [f.x1, f.z1], to: [f.x0, f.z1] },
  ];
}

export const POST = Object.freeze({ half: 0.06, height: 1.25 });
export const RAIL = Object.freeze({ half: 0.03, thick: 0.045, heights: [0.55, 1.0] });

/** Posts and rails along a run: the posts at the spacing, a rail of each height between two posts. */
export function fenceParts(prefix, run, spacing) {
  const [x0, z0] = run.from;
  const [x1, z1] = run.to;
  const length = Math.hypot(x1 - x0, z1 - z0);
  const count = Math.max(1, Math.round(length / spacing));
  const yaw = Math.atan2(x1 - x0, z1 - z0) - Math.PI / 2; // local x along the run
  const parts = [];
  const at = (u) => [mix(x0, x1, u), mix(z0, z1, u)];
  for (let i = 0; i <= count; i += 1) {
    const [x, z] = at(i / count);
    parts.push(
      box(
        `${prefix}.${run.name}.post.${i}`,
        [x - POST.half, 0, z - POST.half],
        [x + POST.half, POST.height, z + POST.half],
        OUTDOOR_COLORS.fencePost,
        ['ny'],
        OUTDOOR_COLORS.fencePostCut,
      ),
    );
  }
  for (let i = 0; i < count; i += 1) {
    const [ax, az] = at(i / count);
    const [bx, bz] = at((i + 1) / count);
    const mid = [(ax + bx) / 2, 0, (az + bz) / 2];
    for (const [k, y] of RAIL.heights.entries()) {
      parts.push(
        oriented(
          `${prefix}.${run.name}.rail.${i}.${k}`,
          [mid[0], y, mid[2]],
          yaw,
          [length / count / 2 - POST.half, RAIL.half, RAIL.thick],
          (i + k) % 2 === 0 ? OUTDOOR_COLORS.fence : OUTDOOR_COLORS.fenceAlt,
          ['px', 'nx', 'ny'],
        ),
      );
    }
  }
  return parts;
}

/** A tree: `trunk` height, crown blobs (centre offsets and radii) from the seed; base at y = `base`. */
function treePart(name, x, z, { height, radius, seed, base = 0 }) {
  const crownR = radius;
  return make(
    name,
    'tree',
    [x - crownR, base, z - crownR],
    [x + crownR, base + height, z + crownR],
    false,
    { x, z, base, height, radius, seed },
  );
}

/** A flat patch on the ground (see `buildPatch`): `points` [[x, z], ...], `colors` one hex or one per point. */
export function patchPart(name, points, y, colors, center = null) {
  const xs = points.map((p) => p[0]);
  const zs = points.map((p) => p[1]);
  return make(
    name,
    'patch',
    [Math.min(...xs), y, Math.min(...zs)],
    [Math.max(...xs), y, Math.max(...zs)],
    true,
    {
      y,
      points,
      colors,
      center,
    },
  );
}

/**
 * A piece of hedge (see `buildHedge`): runs along `axis` ('x' or 'z') from `a` to `c`, `half` m to each side of
 * the line `across` on the other axis; its height goes from `h0` at `a` to `h1` at `c`.
 */
export function hedgePart(name, { axis, a, c, across, half, h0, h1, color }) {
  const along = [Math.min(a, c), Math.max(a, c)];
  const top = Math.max(h0, h1);
  const min = axis === 'x' ? [along[0], 0, across - half] : [across - half, 0, along[0]];
  const max = axis === 'x' ? [along[1], top, across + half] : [across + half, top, along[1]];
  return make(name, 'hedge', min, max, false, { axis, a, c, across, half, h0, h1, color });
}

/** The shade tree of the pasture (PASTURE.tree): its trunk and crown blobs. */
export function shadeTreePart(name, { trunk, crown }, { blobSubdivision, trunkSides }) {
  const lows = crown.map((c) => c.y - c.ry * BLOB_WOBBLE);
  const highs = crown.map((c) => c.y + c.ry * BLOB_WOBBLE);
  return make(
    name,
    'shadeTree',
    [
      Math.min(...crown.map((c) => c.x - c.rx), trunk.x),
      0,
      Math.min(...crown.map((c) => c.z - c.rx)),
    ],
    [
      Math.max(...crown.map((c) => c.x + c.rx), trunk.x),
      Math.max(...highs),
      Math.max(...crown.map((c) => c.z + c.rx)),
    ],
    false,
    {
      trunk,
      crown,
      blobSubdivision,
      trunkSides,
      color: OUTDOOR_COLORS.leaves[1],
      crownMinY: Math.min(...lows),
    },
  );
}

/**
 * The hedges behind the north and the east fence of the pasture (STA-033d, rule 42): spans with gaps
 * between them (PASTURE.surround), cut into pieces of at most `piece` m (heights and tones differ by piece).
 */
function hedgeParts(piece) {
  const sur = PASTURE.surround;
  const parts = [];
  const rng = rngOf(4411);
  let n = 0;
  // `axis`: the direction the hedge runs in; `across`: where its middle line lies on the other axis
  const run = (side, axis, from, to, across, [lowH, highH]) => {
    const pieces = Math.max(1, Math.ceil((to - from) / piece));
    // the height at the ends of the pieces: the line of the top rises and falls a little, and the next piece
    // goes on at the height at which the one before ended
    let h1 = mix(lowH, highH, rng());
    for (let i = 0; i < pieces; i += 1) {
      const a = mix(from, to, i / pieces);
      const c = mix(from, to, (i + 1) / pieces);
      const h0 = h1;
      h1 = mix(lowH, highH, rng());
      const color = OUTDOOR_COLORS.hedge[n % OUTDOOR_COLORS.hedge.length];
      parts.push(
        hedgePart(`hedge.${side}.${n}`, {
          axis,
          a,
          c,
          across,
          half: sur.hedgeThick / 2,
          h0,
          h1,
          color,
        }),
      );
      n += 1;
    }
  };
  for (const [from, to] of sur.north.spans) {
    run('north', 'x', from, to, sur.north.z0 + sur.hedgeThick / 2, sur.hedgeHeight.north);
  }
  for (const [from, to] of sur.east.spans) {
    run('east', 'z', from, to, sur.east.x0 + sur.hedgeThick / 2, sur.hedgeHeight.east);
  }
  return parts;
}

/** The extent of the exterior of the building that the yard sees (m along +X from the front wall). */
export const BUILDING_LENGTH = 11.2;
export const WALL_TOP = 3.7;
export const RIDGE = Object.freeze({ z: 0.25, y: 5.7 });
export const EAVES = Object.freeze({ north: -4.2, south: 4.7, y: 3.75 });

const MEADOW_TREES = Object.freeze([
  [-20.5, -3.0, 5.2, 2.0, 11],
  [-19.8, 6.5, 4.6, 1.8, 12],
  [-13.5, 13.0, 5.6, 2.2, 13],
  [-3.5, 13.5, 4.8, 1.9, 14],
  [-21.0, 0.8, 4.2, 1.7, 15],
  [-8.5, 14.8, 5.0, 2.0, 16],
  [-18.4, -9.5, 4.9, 1.9, 17],
  // STA-033d: moved west so that its crown does not hide the corner of the pasture from the viewpoint
  [-9.0, -17.5, 5.3, 2.1, 18],
]);

const PLAN_CACHE = new Map();

/** The parts of the yard of a level (see the header). */
export function outdoorParts(level = 'low') {
  const key = LEVEL_RULES[level] ? level : 'low';
  if (PLAN_CACHE.has(key)) return PLAN_CACHE.get(key);
  const rules = rulesOf(key);
  const parts = [];
  const add = (p) => parts.push(p);
  const flatRect = (name, [x0, z0, x1, z1], y, color) =>
    add(make(name, 'rect', [x0, y, z0], [x1, y, z1], true, { y, color }));

  // the meadow, the court, the sand
  add(
    make(
      'ground',
      'ground',
      [B.x - (B.flat + 2.5), -0.02, B.z - (B.flat + 2.5)],
      [B.x + (B.flat + 2.5), 0.9, B.z + (B.flat + 2.5)],
      true,
      {},
    ),
  );
  const pv = YARD.paving;
  flatRect('yard.paving', [pv.x0, pv.z0, pv.x1, pv.z1], 0, OUTDOOR_COLORS.paving);
  const lane = YARD.lane;
  flatRect(
    'yard.lane',
    [lane.xEnd, lane.z - lane.halfWidth, pv.x0, lane.z + lane.halfWidth],
    0.012,
    OUTDOOR_COLORS.sand,
  );
  const ring = YARD.ring;
  add(
    make(
      'yard.ring',
      'ring',
      [ring.x - ring.sandOuter, 0.012, ring.z - ring.sandOuter],
      [ring.x + ring.sandOuter, 0.012, ring.z + ring.sandOuter],
      true,
      { x: ring.x, z: ring.z, r0: ring.sandInner, r1: ring.sandOuter, y: 0.012 },
    ),
  );
  const path = YARD.gate.path;
  flatRect(
    'yard.gatePath',
    [path.x - path.halfWidth, YARD.gate.z - 0.4, path.x + path.halfWidth, ring.z],
    0.012,
    OUTDOOR_COLORS.sand,
  );
  const ar = YARD.arena;
  flatRect('arena.sand', [ar.x0, ar.z0, ar.x1, ar.z1], 0.006, OUTDOOR_COLORS.arena);
  flatRect(
    'arena.gateSand',
    [
      YARD.gate.x - YARD.gate.width / 2,
      YARD.gate.z - 0.4,
      YARD.gate.x + YARD.gate.width / 2,
      YARD.gate.z + 0.4,
    ],
    0.008,
    OUTDOOR_COLORS.sand,
  );

  // the island: a raised lawn with a kerb, a tree on it
  const is = YARD.island;
  add(
    make(
      'island',
      'island',
      [is.x - is.radius, 0, is.z - is.radius],
      [is.x + is.radius, 0.12, is.z + is.radius],
      false,
      { x: is.x, z: is.z, radius: is.radius, height: 0.12 },
    ),
  );
  add(treePart('island.tree', is.x, is.z, { height: 4.3, radius: 1.04, seed: 3, base: 0.1 }));

  // the fence round the yard, and the piece of the fence of the riding arena
  for (const run of fenceRuns())
    for (const p of fenceParts('fence', run, rules.postSpacing)) add(p);
  const far = {
    name: 'arena',
    from: [ar.x0 + 1, ar.z0],
    to: [ar.x1 - 1, ar.z0],
  };
  for (const p of fenceParts('fence', far, rules.postSpacing)) add(p);

  // the gate: two tall posts and two open leaves that swing into the arena
  const g = YARD.gate;
  for (const [k, side] of [-1, 1].entries()) {
    const px = g.x + (side * g.width) / 2;
    add(
      box(
        `gate.post.${k}`,
        [px - 0.1, 0, g.z - 0.1],
        [px + 0.1, 1.75, g.z + 0.1],
        OUTDOOR_COLORS.fencePost,
        ['ny'],
      ),
    );
    // a leaf: swung open into the arena, a little away from the opening
    const len = 1.5;
    const dir = unit([side * 0.3, 0, -1]);
    const yaw = Math.atan2(dir[0], dir[2]);
    const cx = px + dir[0] * (len / 2);
    const cz = g.z + dir[2] * (len / 2);
    for (const [i, y] of [0.5, 0.95, 1.4].entries()) {
      add(
        oriented(
          `gate.leaf.${k}.${i}`,
          [cx, y, cz],
          yaw,
          [0.045, 0.045, len / 2],
          OUTDOOR_COLORS.gate,
          ['ny'],
        ),
      );
    }
  }

  // the exterior of the building (the front wall and the entrance are the stable parts): the
  // lengthwise walls for the first metres, the gable, the roof
  const bx1 = -0.1 + BUILDING_LENGTH;
  // the north wall is the rear wall of the box row: the paddock door of the first box (STA-033a) leaves a
  // gap in it, the rest of the wall (and of the roof) is part of the pasture mesh (pasture-plan.js)
  const northEnd = boxLayout(1).pastureDoor.x0;
  add(
    box('building.north.lower', [-0.1, 0, -3.7], [northEnd, 1.2, -3.6], OUTDOOR_COLORS.brick, [
      'px',
      'py',
      'ny',
      'pz',
    ]),
  );
  add(
    box(
      'building.north.upper',
      [-0.1, 1.2, -3.7],
      [northEnd, WALL_TOP, -3.6],
      OUTDOOR_COLORS.plaster,
      ['px', 'py', 'ny', 'pz'],
    ),
  );
  // the south wall is thick: the views behind the windows (stableParts window.*) stand inside it
  add(
    box('building.south.lower', [-0.1, 0, 4.1], [bx1, 1.2, 4.6], OUTDOOR_COLORS.brick, [
      'px',
      'py',
      'ny',
      'nz',
    ]),
  );
  add(
    box('building.south.upper', [-0.1, 1.2, 4.1], [bx1, WALL_TOP, 4.6], OUTDOOR_COLORS.plaster, [
      'px',
      'py',
      'ny',
      'nz',
    ]),
  );
  add(
    make('building.gable', 'gable', [-0.1, WALL_TOP, -3.7], [-0.1, RIDGE.y, 4.6], false, {
      x: -0.1,
      z0: -3.7,
      z1: 4.6,
      y0: WALL_TOP,
      peak: RIDGE,
    }),
  );
  add(
    make(
      'building.roof',
      'roof',
      [-0.6, EAVES.y - 0.15, EAVES.north],
      [bx1, RIDGE.y, EAVES.south],
      false,
      {
        x0: -0.6,
        x1: bx1,
      },
    ),
  );

  // the feeding place (STA-032b, rule 46): a trough on four legs and a roof on two posts behind it
  const fs = FEED_STAND;
  const tr = fs.trough;
  const tx0 = fs.x - tr.length / 2;
  const tx1 = fs.x + tr.length / 2;
  const tz0 = tr.z - tr.depth / 2;
  const tz1 = tr.z + tr.depth / 2;
  const hiddenIn = ['ny'];
  add(
    box(
      'feed.trough.bottom',
      [tx0, tr.floor, tz0],
      [tx1, tr.floor + tr.wall, tz1],
      OUTDOOR_COLORS.troughInner,
      ['ny'],
    ),
  );
  add(
    box(
      'feed.trough.wall.n',
      [tx0, tr.floor + tr.wall, tz0],
      [tx1, tr.rim, tz0 + tr.wall],
      OUTDOOR_COLORS.trough,
      hiddenIn,
    ),
  );
  add(
    box(
      'feed.trough.wall.s',
      [tx0, tr.floor + tr.wall, tz1 - tr.wall],
      [tx1, tr.rim, tz1],
      OUTDOOR_COLORS.trough,
      hiddenIn,
    ),
  );
  add(
    box(
      'feed.trough.wall.w',
      [tx0, tr.floor + tr.wall, tz0 + tr.wall],
      [tx0 + tr.wall, tr.rim, tz1 - tr.wall],
      OUTDOOR_COLORS.trough,
      hiddenIn,
    ),
  );
  add(
    box(
      'feed.trough.wall.e',
      [tx1 - tr.wall, tr.floor + tr.wall, tz0 + tr.wall],
      [tx1, tr.rim, tz1 - tr.wall],
      OUTDOOR_COLORS.trough,
      hiddenIn,
    ),
  );
  for (const [i, [lx, lz]] of [
    [tx0 + 0.04, tz0 + 0.04],
    [tx1 - 0.04, tz0 + 0.04],
    [tx0 + 0.04, tz1 - 0.04],
    [tx1 - 0.04, tz1 - 0.04],
  ].entries()) {
    add(
      box(
        `feed.trough.leg.${i}`,
        [lx - 0.04, 0, lz - 0.04],
        [lx + 0.04, tr.floor, lz + 0.04],
        OUTDOOR_COLORS.fencePost,
        ['ny'],
      ),
    );
  }
  const rf = fs.roof;
  for (const [i, px] of [fs.x - rf.halfWidth + 0.08, fs.x + rf.halfWidth - 0.08].entries()) {
    add(
      box(
        `feed.post.${i}`,
        [px - 0.07, 0, fs.postZ - 0.07],
        [px + 0.07, rf.y0, fs.postZ + 0.07],
        OUTDOOR_COLORS.fencePost,
        ['ny', 'py'],
      ),
    );
  }
  add(
    box(
      'feed.roof',
      [fs.x - rf.halfWidth, rf.y0, rf.z0],
      [fs.x + rf.halfWidth, rf.y1, rf.z1],
      OUTDOOR_COLORS.roof,
      [],
    ),
  );

  // the trees of the meadow (outside the fence)
  for (const [i, [x, z, height, radius, seed]] of MEADOW_TREES.slice(
    0,
    rules.meadowTrees,
  ).entries()) {
    add(treePart(`tree.${i}`, x, z, { height, radius, seed, base: groundHeight(x, z) - 0.3 }));
  }

  // behind the fence of the pasture (STA-033d, rule 42): hedges with gaps and trees of different heights
  add(shadeTreePart('tree.shade', PASTURE.tree, rules.shadeTree));
  for (const p of hedgeParts(rules.hedgePiece)) add(p);
  for (const [i, t] of PASTURE.surround.trees.slice(0, rules.surroundTrees).entries()) {
    add({
      ...treePart(`tree.pasture.${i}`, t.x, t.z, {
        height: t.height,
        radius: t.radius,
        seed: t.seed,
        base: groundHeight(t.x, t.z) - 0.2,
      }),
      rules: rules.surroundTree,
    });
  }

  // the view round everything: hills and sky, and the lid over it
  add(
    make(
      'backdrop',
      'backdrop',
      [B.x - B.radius, -0.1, B.z - B.radius],
      [B.x + B.radius, B.height, B.z + B.radius],
      true,
      {},
    ),
  );
  add(
    make(
      'backdrop.dome',
      'dome',
      [B.x - B.radius, B.height, B.z - B.radius],
      [B.x + B.radius, B.height + 5, B.z + B.radius],
      true,
      {},
    ),
  );
  const frozen = Object.freeze(parts);
  PLAN_CACHE.set(key, frozen);
  return frozen;
}

/** The solid parts of a level (everything that is not flat and not the view round the yard). */
export function outdoorSolids(level = 'low') {
  return outdoorParts(level).filter((p) => !p.flat);
}

// --- the shapes ---------------------------------------------------------------------------------

function buildBox(b, part) {
  const { min, max, color, hidden, topColor = color } = part;
  const x = [min.x, max.x];
  const y = [min.y, max.y];
  const z = [min.z, max.z];
  const c = (sx, sy, sz) => [x[sx], y[sy], z[sz]];
  const faces = {
    px: [c(1, 0, 1), c(1, 0, 0), c(1, 1, 0), c(1, 1, 1), [1, 0, 0]],
    nx: [c(0, 0, 0), c(0, 0, 1), c(0, 1, 1), c(0, 1, 0), [-1, 0, 0]],
    py: [c(0, 1, 1), c(1, 1, 1), c(1, 1, 0), c(0, 1, 0), [0, 1, 0]],
    ny: [c(0, 0, 0), c(1, 0, 0), c(1, 0, 1), c(0, 0, 1), [0, -1, 0]],
    pz: [c(0, 0, 1), c(1, 0, 1), c(1, 1, 1), c(0, 1, 1), [0, 0, 1]],
    nz: [c(1, 0, 0), c(0, 0, 0), c(0, 1, 0), c(1, 1, 0), [0, 0, -1]],
  };
  for (const [side, [p, q, r, s, n]] of Object.entries(faces)) {
    if (!hidden.includes(side)) b.quad(p, q, r, s, side === 'py' ? topColor : color, n);
  }
}

function buildOriented(b, part) {
  const faces = orientedFaces(part.center, part.yaw, part.half);
  for (const [side, { corners, n }] of Object.entries(faces)) {
    if (!part.hidden.includes(side))
      b.quad(corners[0], corners[1], corners[2], corners[3], part.color, n);
  }
}

/** A flat annulus (or a disc when r0 is 0) of `segments` at height y. */
function buildRing(b, { x, z, r0, r1, y }, segments, color) {
  const up = [0, 1, 0];
  for (let i = 0; i < segments; i += 1) {
    const a0 = (i / segments) * TWO_PI;
    const a1 = ((i + 1) / segments) * TWO_PI;
    const at = (a, r) => [x + Math.cos(a) * r, y, z + Math.sin(a) * r];
    if (r0 <= 0) b.tri(at(a0, 0), at(a1, r1), at(a0, r1), color, up);
    else b.quad(at(a0, r0), at(a1, r0), at(a1, r1), at(a0, r1), color, up);
  }
}

function buildIsland(b, part, segments) {
  const { x, z, radius, height } = part;
  const kerb = OUTDOOR_COLORS.kerb;
  buildRing(b, { x, z, r0: 0, r1: radius, y: height }, segments, OUTDOOR_COLORS.lawn);
  for (let i = 0; i < segments; i += 1) {
    const a0 = (i / segments) * TWO_PI;
    const a1 = ((i + 1) / segments) * TWO_PI;
    const mid = (a0 + a1) / 2;
    const at = (a, y) => [x + Math.cos(a) * radius, y, z + Math.sin(a) * radius];
    b.quad(at(a0, 0), at(a1, 0), at(a1, height), at(a0, height), kerb, [
      Math.cos(mid),
      0,
      Math.sin(mid),
    ]);
  }
}

/** The meadow: a polar grid round the middle of the backdrop with a little colour in it. */
function buildGround(b, rules) {
  const grow = (B.flat + 2.5) / RING_BASE;
  const rings = rules.groundRings.map((r) => r * grow);
  const n = rules.groundSegments;
  const tint = (r, a) => {
    const k = 0.5 + 0.5 * Math.sin(a * 3 + r * 0.45) * Math.cos(a * 2 - r * 0.2);
    return k > 0.62 ? OUTDOOR_COLORS.grassDark : OUTDOOR_COLORS.grass;
  };
  const at = (ri, i) => {
    const a = (i / n) * TWO_PI;
    const r = rings[ri];
    const x = B.x + Math.cos(a) * r;
    const z = B.z + Math.sin(a) * r;
    // under the building (its floor and walls are the stable's own) the meadow sinks away
    const under = x > -0.1 && z > -3.7 && z < 4.6;
    return [x, under ? -0.3 : ri === 0 ? -0.02 : groundHeight(x, z) - 0.02, z];
  };
  const up = [0, 1, 0];
  for (let ri = 0; ri + 1 < rings.length; ri += 1) {
    for (let i = 0; i < n; i += 1) {
      const a = ((i + 0.5) / n) * TWO_PI;
      const color = tint(rings[ri + 1], a);
      if (ri === 0) b.tri(at(0, i), at(1, i + 1), at(1, i), color, up);
      else b.quad(at(ri, i), at(ri, i + 1), at(ri + 1, i + 1), at(ri + 1, i), color, up);
    }
  }
}

/** An icosphere of `subdivision` levels as triangles of unit points (a crown is one, squashed). */
function icosphere(subdivision) {
  const t = (1 + Math.sqrt(5)) / 2;
  let vertices = [
    [-1, t, 0],
    [1, t, 0],
    [-1, -t, 0],
    [1, -t, 0],
    [0, -1, t],
    [0, 1, t],
    [0, -1, -t],
    [0, 1, -t],
    [t, 0, -1],
    [t, 0, 1],
    [-t, 0, -1],
    [-t, 0, 1],
  ].map(unit);
  let faces = [
    [0, 11, 5],
    [0, 5, 1],
    [0, 1, 7],
    [0, 7, 10],
    [0, 10, 11],
    [1, 5, 9],
    [5, 11, 4],
    [11, 10, 2],
    [10, 7, 6],
    [7, 1, 8],
    [3, 9, 4],
    [3, 4, 2],
    [3, 2, 6],
    [3, 6, 8],
    [3, 8, 9],
    [4, 9, 5],
    [2, 4, 11],
    [6, 2, 10],
    [8, 6, 7],
    [9, 8, 1],
  ];
  for (let s = 0; s < subdivision; s += 1) {
    const cache = new Map();
    const midpoint = (i, j) => {
      const k = i < j ? `${i}/${j}` : `${j}/${i}`;
      if (!cache.has(k)) {
        const m = unit([
          (vertices[i][0] + vertices[j][0]) / 2,
          (vertices[i][1] + vertices[j][1]) / 2,
          (vertices[i][2] + vertices[j][2]) / 2,
        ]);
        vertices = [...vertices, m];
        cache.set(k, vertices.length - 1);
      }
      return cache.get(k);
    };
    const next = [];
    for (const [a, c, d] of faces) {
      const ab = midpoint(a, c);
      const cd = midpoint(c, d);
      const da = midpoint(d, a);
      next.push([a, ab, da], [c, cd, ab], [d, da, cd], [ab, cd, da]);
    }
    faces = next;
  }
  return faces.map((f) => f.map((i) => vertices[i]));
}

const ICOSPHERES = new Map();
const sphereFaces = (subdivision) => {
  if (!ICOSPHERES.has(subdivision)) ICOSPHERES.set(subdivision, icosphere(subdivision));
  return ICOSPHERES.get(subdivision);
};

/** How far the wobble of a crown blob can push its surface out (see `drawBlob`): the lowest point of a blob is y - ry * this. */
/** The top of a hedge is this share of the width of its foot. */
export const HEDGE_TOP_RATIO = 0.55;
export const BLOB_WOBBLE = 1.1;

/** A prism that narrows up from the base circle (r0) to the top circle (r1), `sides` sides. */
function drawTrunk(b, { x, z, base, top, r0, r1, sides, color }) {
  for (let i = 0; i < sides; i += 1) {
    const a0 = (i / sides) * TWO_PI;
    const a1 = ((i + 1) / sides) * TWO_PI;
    const mid = (a0 + a1) / 2;
    b.quad(
      [x + Math.cos(a0) * r0, base, z + Math.sin(a0) * r0],
      [x + Math.cos(a1) * r0, base, z + Math.sin(a1) * r0],
      [x + Math.cos(a1) * r1, top, z + Math.sin(a1) * r1],
      [x + Math.cos(a0) * r1, top, z + Math.sin(a0) * r1],
      color,
      [Math.cos(mid), 0.1, Math.sin(mid)],
    );
  }
}

/** One round crown: an icosphere squashed to (rx, ry), lighter on top, with a wobble of its surface. */
function drawBlob(b, faces, { cx, cy, cz, rx, ry, wobble, green }) {
  const tintOf = (p) => {
    const t = clamp01((p[1] + 1) / 2);
    return t > 0.66 ? lighten(green, 1.18) : t < 0.33 ? lighten(green, 0.78) : green;
  };
  const place = (u) => {
    const w = 1 + 0.1 * Math.sin(wobble[0] + u[0] * 3 + u[2] * 2) * Math.cos(wobble[1] + u[1] * 3);
    return [cx + u[0] * rx * w, cy + u[1] * ry * w, cz + u[2] * rx * w];
  };
  for (const f of faces) {
    const pts = f.map(place);
    const centre = unit([
      f[0][0] + f[1][0] + f[2][0],
      f[0][1] + f[1][1] + f[2][1],
      f[0][2] + f[1][2] + f[2][2],
    ]);
    b.tri(pts[0], pts[1], pts[2], tintOf(centre), centre);
  }
}

/**
 * A tree: a trunk (a prism that narrows up) and a few round crowns, lighter on top. `part.rules` (the
 * pasture's own trees, STA-033d) replaces the rules of the level: { crownBlobs, blobSubdivision, trunkSides }.
 */
function buildTree(b, part, levelRules) {
  const { x, z, base, height, radius, seed } = part;
  const rules = part.rules ?? levelRules;
  const rng = rngOf(seed * 7919 + 13);
  const trunkTop = base + height * 0.62;
  const r0 = 0.16 * (radius / 1.8 + 0.4);
  drawTrunk(b, {
    x,
    z,
    base,
    top: trunkTop,
    r0,
    r1: r0 * 0.6,
    sides: rules.trunkSides,
    color: OUTDOOR_COLORS.trunk,
  });
  const green = OUTDOOR_COLORS.leaves[Math.floor(rng() * OUTDOOR_COLORS.leaves.length)];
  const faces = sphereFaces(rules.blobSubdivision);
  const crownBase = base + height * 0.42;
  const crownHeight = height - (crownBase - base);
  // the crowns: a wide one and smaller ones round it, each with its own wobble
  for (let k = 0; k < rules.crownBlobs; k += 1) {
    const angle = rng() * TWO_PI + k * 2.1;
    const spread = k === 0 ? 0 : radius * (0.38 + 0.12 * rng());
    const cy = crownBase + crownHeight * (k === 0 ? 0.5 : 0.42 + 0.16 * rng());
    const rx = radius * (k === 0 ? 1 : 0.6 + 0.1 * rng());
    const ry = crownHeight * (k === 0 ? 0.5 : 0.34);
    const wobble = [rng() * TWO_PI, rng() * TWO_PI];
    drawBlob(b, faces, {
      cx: x + Math.cos(angle) * spread,
      cy,
      cz: z + Math.sin(angle) * spread,
      rx,
      ry,
      wobble,
      green,
    });
  }
}

/** The shade tree (STA-033d): a trunk and the crown blobs of PASTURE.tree, as the plan lists them. */
function buildShadeTree(b, part, levelRules) {
  const { trunk, crown, blobSubdivision, color } = part;
  drawTrunk(b, {
    x: trunk.x,
    z: trunk.z,
    base: 0,
    top: trunk.height,
    r0: trunk.radius,
    r1: trunk.radius * 0.7,
    sides: part.trunkSides ?? levelRules.trunkSides,
    color: OUTDOOR_COLORS.trunk,
  });
  const faces = sphereFaces(blobSubdivision);
  crown.forEach((blob, k) =>
    drawBlob(b, faces, {
      cx: blob.x,
      cy: blob.y,
      cz: blob.z,
      rx: blob.rx,
      ry: blob.ry,
      wobble: [0.7 + k * 1.9, 1.3 + k * 2.3],
      green: color,
    }),
  );
}

/**
 * A flat patch on the ground at height `y`: the points (x, z) in order round it, a colour per point or one
 * for all. With `center` ({ x, z, color }) the patch is a fan from there (the colours run from the middle to
 * the rim: a soft edge); without it a convex polygon fanned from its first point.
 */
function buildPatch(b, part) {
  const { y, points, colors, center } = part;
  const up = [0, 1, 0];
  const at = (p) => [p[0], y, p[1]];
  const colorOf = (i) => (Array.isArray(colors) ? colors[i] : colors);
  if (center) {
    for (let i = 0; i < points.length; i += 1) {
      const j = (i + 1) % points.length;
      b.tri(
        [center.x, y, center.z],
        at(points[j]),
        at(points[i]),
        [center.color, colorOf(j), colorOf(i)],
        up,
      );
    }
    return;
  }
  for (let i = 1; i + 1 < points.length; i += 1) {
    b.tri(
      at(points[0]),
      at(points[i + 1]),
      at(points[i]),
      [colorOf(0), colorOf(i + 1), colorOf(i)],
      up,
    );
  }
}

const lighten = (hex, k) => {
  const c = (v) => Math.min(255, Math.round(v * k));
  return (c((hex >> 16) & 255) << 16) | (c((hex >> 8) & 255) << 8) | c(hex & 255);
};

/**
 * A piece of hedge: a prism with sloping sides (the top is narrower than the foot), dark at the foot and light on
 * top, the height changing along the piece. Five faces and the two ends, ten triangles like a box.
 */
function buildHedge(b, part) {
  const { axis, a, c, across, half, h0, h1, color } = part;
  const topHalf = half * HEDGE_TOP_RATIO;
  const foot = lighten(color, 0.78);
  const crown = lighten(color, 1.22);
  const at = (u, v, y) => (axis === 'x' ? [u, y, v] : [v, y, u]);
  const side = (sign) => (axis === 'x' ? [0, 0, sign] : [sign, 0, 0]);
  const lean = (sign) => {
    const out = side(sign);
    return [out[0], 0.6, out[2]];
  };
  const run = axis === 'x' ? [1, 0, 0] : [0, 0, 1];
  for (const sign of [-1, 1]) {
    b.quad(
      at(a, across + sign * half, 0),
      at(c, across + sign * half, 0),
      at(c, across + sign * topHalf, h1),
      at(a, across + sign * topHalf, h0),
      [foot, foot, crown, crown],
      lean(sign),
    );
  }
  b.quad(
    at(a, across - topHalf, h0),
    at(c, across - topHalf, h1),
    at(c, across + topHalf, h1),
    at(a, across + topHalf, h0),
    crown,
    [0, 1, 0],
  );
  for (const [u, h, sign] of [
    [a, h0, -1],
    [c, h1, 1],
  ]) {
    b.quad(
      at(u, across - half, 0),
      at(u, across + half, 0),
      at(u, across + topHalf, h),
      at(u, across - topHalf, h),
      [foot, foot, crown, crown],
      run.map((v) => v * sign),
    );
  }
}

function buildGable(b, part) {
  const { x, z0, z1, y0, peak } = part;
  b.tri([x, y0, z0], [x, y0, z1], [x, peak.y, peak.z], OUTDOOR_COLORS.gableWood, [-1, 0, 0]);
}

/** The gable roof: two slopes with a little thickness, an overhang at the front, a fascia and an underside. */
function buildRoof(b, part) {
  const { x0, x1 } = part;
  const e = EAVES;
  const t = 0.15;
  const ridge = [RIDGE.z, RIDGE.y];
  const slope = (zEave) => {
    const dz = ridge[0] - zEave;
    const dy = ridge[1] - e.y;
    const len = Math.hypot(dz, dy);
    return [-dy / len, dz / len]; // the normal in (z, y) of the upper face, pointing up and out
  };
  for (const zEave of [e.north, e.south]) {
    const [nz, ny] = slope(zEave);
    const top = [
      [x0, e.y, zEave],
      [x1, e.y, zEave],
      [x1, ridge[1], ridge[0]],
      [x0, ridge[1], ridge[0]],
    ];
    const sign = zEave < ridge[0] ? -1 : 1;
    b.quad(top[0], top[1], top[2], top[3], OUTDOOR_COLORS.roof, [0, ny, sign * Math.abs(nz)]);
    const under = top.map((p) => [p[0], p[1] - t, p[2]]);
    b.quad(under[0], under[1], under[2], under[3], OUTDOOR_COLORS.roofUnder, [
      0,
      -ny,
      -sign * Math.abs(nz),
    ]);
    // the edge at the eave
    b.quad(top[0], top[1], under[1], under[0], OUTDOOR_COLORS.roof, [0, 0, sign]);
  }
  // the fascia at the front: the triangle of the end of the roof, with its thickness
  b.tri(
    [x0, e.y, e.north],
    [x0, e.y, e.south],
    [x0, ridge[1], ridge[0]],
    OUTDOOR_COLORS.roof,
    [-1, 0, 0],
  );
}

/** The hills of the backdrop, grown with the ring so that they keep their look from the middle of the yard. */
function scaledHills(a) {
  const h = hillHeights(a);
  return { near: h.near * B.scale, far: h.far * B.scale };
}

/** The ring of hills and sky round the yard: seen from inside, the hills lower than the far row, then the sky. */
function buildBackdrop(b, rules) {
  const n = rules.backdropSegments;
  const r = B.radius;
  const bottom = -0.1;
  const lit = false;
  const at = (a, y) => [B.x + Math.cos(a) * r, y, B.z + Math.sin(a) * r];
  for (let i = 0; i < n; i += 1) {
    const a0 = (i / n) * TWO_PI;
    const a1 = ((i + 1) / n) * TWO_PI;
    const mid = (a0 + a1) / 2;
    const inward = [-Math.cos(mid), 0, -Math.sin(mid)];
    const h0 = scaledHills(a0);
    const h1 = scaledHills(a1);
    const [nearFoot, nearCrest] = OUTDOOR_COLORS.hillsNear;
    const [farFoot, farCrest] = OUTDOOR_COLORS.hillsFar;
    const skyAbove = rules.farRidge ? [h0.far, h1.far] : [h0.near, h1.near];
    if (rules.farRidge) {
      // the far row: from the near crest to its own crest
      b.quad(
        at(a0, h0.near),
        at(a1, h1.near),
        at(a1, h1.far),
        at(a0, h0.far),
        [farFoot, farFoot, farCrest, farCrest],
        inward,
        lit,
      );
    }
    b.quad(
      at(a0, bottom),
      at(a1, bottom),
      at(a1, h1.near),
      at(a0, h0.near),
      [nearFoot, nearFoot, nearCrest, nearCrest],
      inward,
      lit,
    );
    b.quad(
      at(a0, skyAbove[0]),
      at(a1, skyAbove[1]),
      at(a1, B.height),
      at(a0, B.height),
      [OUTDOOR_COLORS.skyLow, OUTDOOR_COLORS.skyLow, OUTDOOR_COLORS.skyTop, OUTDOOR_COLORS.skyTop],
      inward,
      lit,
    );
  }
}

function buildDome(b, rules) {
  const n = rules.backdropSegments;
  const r = B.radius;
  const top = [B.x, B.height + 5, B.z];
  for (let i = 0; i < n; i += 1) {
    const a0 = (i / n) * TWO_PI;
    const a1 = ((i + 1) / n) * TWO_PI;
    b.tri(
      [B.x + Math.cos(a0) * r, B.height, B.z + Math.sin(a0) * r],
      [B.x + Math.cos(a1) * r, B.height, B.z + Math.sin(a1) * r],
      top,
      OUTDOOR_COLORS.skyTop,
      [0, -1, 0],
      false,
    );
  }
}

/** The kinds of feed that the trough can show (the concentrate feed of the stable, STA-032b). */
export const PORTIONS = Object.freeze(['oats', 'muesli', 'pellets']);

/** The portion in the trough: a heap of two boxes in the colour of the kind (not solid, not part of the plan). */
export function portionParts(kind) {
  if (!PORTIONS.includes(kind)) return [];
  const { trough: tr } = FEED_STAND;
  const color = OUTDOOR_COLORS.portion[kind];
  const y0 = tr.floor + tr.wall;
  const hx = tr.length / 2 - tr.wall - 0.02;
  const hz = tr.depth / 2 - tr.wall - 0.02;
  return [
    box(
      `feed.portion.${kind}.base`,
      [FEED_STAND.x - hx, y0, tr.z - hz],
      [FEED_STAND.x + hx, y0 + 0.07, tr.z + hz],
      color,
      ['ny'],
    ),
    box(
      `feed.portion.${kind}.top`,
      [FEED_STAND.x - hx * 0.6, y0 + 0.07, tr.z - hz * 0.6],
      [FEED_STAND.x + hx * 0.6, y0 + 0.12, tr.z + hz * 0.6],
      color,
      ['ny'],
    ),
  ];
}

const GEOMETRY_CACHE = new Map();

/** The whole mesh of a level as plain arrays (see the header); the same object for the same level and portion. */
export function outdoorGeometry(level = 'low', { portion = null } = {}) {
  const key = LEVEL_RULES[level] ? level : 'low';
  const cacheKey = PORTIONS.includes(portion) ? `${key}:${portion}` : key;
  if (GEOMETRY_CACHE.has(cacheKey)) return GEOMETRY_CACHE.get(cacheKey);
  const result = partsGeometry([...outdoorParts(key), ...portionParts(portion)], key);
  GEOMETRY_CACHE.set(cacheKey, result);
  return result;
}

/** The mesh of a list of parts of this file's kinds as plain arrays (see the header); not cached. */
export function partsGeometry(parts, level = 'low') {
  const rules = rulesOf(level);
  const b = createBuilder();
  for (const part of parts) {
    switch (part.kind) {
      case 'ground':
        buildGround(b, rules);
        break;
      case 'rect': {
        const { min, max, y, color } = part;
        b.quad(
          [min.x, y, min.z],
          [min.x, y, max.z],
          [max.x, y, max.z],
          [max.x, y, min.z],
          color,
          [0, 1, 0],
        );
        break;
      }
      case 'ring':
        buildRing(b, part, rules.ringSegments, OUTDOOR_COLORS.sand);
        break;
      case 'island':
        buildIsland(b, part, rules.islandSegments);
        break;
      case 'box':
        buildBox(b, part);
        break;
      case 'oriented':
        buildOriented(b, part);
        break;
      case 'tree':
        buildTree(b, part, rules);
        break;
      case 'shadeTree':
        buildShadeTree(b, part, rules);
        break;
      case 'patch':
        buildPatch(b, part);
        break;
      case 'hedge':
        buildHedge(b, part);
        break;
      case 'gable':
        buildGable(b, part);
        break;
      case 'roof':
        buildRoof(b, part);
        break;
      case 'backdrop':
        buildBackdrop(b, rules);
        break;
      case 'dome':
        buildDome(b, rules);
        break;
      default:
        throw new Error(`Unknown outdoor part "${part.kind}"`);
    }
  }
  return b.result();
}
