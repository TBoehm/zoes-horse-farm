// The pasture behind the stable as one mesh (STA-033a, rule 42; docs/specs/pferdestall/STA-033-koppel.md).
// Pure: no three.js, no DOM, no state. Metres, ground at y = 0. The numbers (area, trough, shelter, roll
// place, paddock doors) come from layout.js; what is written here are shapes and colours.
//
//   pastureParts(level)        the parts of the mesh: { name, kind, min, max, ... } (the kinds of
//                              outdoor-plan.js): the fence, the trough, the shelter, the sand to roll
//                              on, the rest of the rear wall of the stable and of its roof
//   pastureGeometry(level)     the whole mesh as plain arrays { position, normal, color, triangles,
//                              leafFirst } like outdoorGeometry; the 8 door leaves are its last
//                              LEAF_VERTICES * BOX_COUNT vertices (`leafFirst` is the index of the first)
//   doorLeafVertices(box, openness)
//                              { position, normal } of the leaf of the paddock door of a box with the door
//                              open by `openness` (0 shut .. 1 open): the scene writes them into the mesh,
//                              so the doors cost no draw call and no triangle of the inside
//   LEAF_VERTICES              vertices of one leaf (a box: 12 triangles)
//   PASTURE_COLORS             the colours (sRGB hex) that are not in OUTDOOR_COLORS
//
// The mesh is the part of the outdoors that the yard does not show: the exterior of the rear wall
// (building.north.* of outdoor-plan.js ends at the first door), the roof from where the yard stops
// seeing it, and everything on the grass.
import { BOX_COUNT } from '../../../domain/stable/boxes.js';
import { boxLayout, PASTURE, pastureWornSpots } from './layout.js';
import {
  box,
  BUILDING_LENGTH,
  EAVES,
  fenceParts,
  make,
  OUTDOOR_COLORS,
  partsGeometry,
  patchPart,
  POST,
  RIDGE,
  rngOf,
  WALL_TOP,
} from './outdoor-plan.js';

export const LEAF_VERTICES = 36;

export const PASTURE_COLORS = Object.freeze({
  water: 0x7fb3cf,
  shelterRoof: 0x8a5a45,
  boards: 0xb4905f,
  // STA-033d: the tones of the grass (light, middle, dark, olive), the worn earth (middle, rim that runs
  // into the grass), the shadow of the tree (middle, rim), hay, the salt lick, the iron of the gate
  grass: Object.freeze([0x8bbd69, 0x82b366, 0x7aa962, 0x85ae62]),
  earth: 0x7d5b38,
  earthRim: 0x948e58,
  shade: 0x477238,
  shadeRim: 0x588444,
  hay: 0xdcbc62,
  hayTop: 0xeed98a,
  lick: 0xeadfd6,
  lickTop: 0xf7f1ec,
  iron: 0x3b3d40,
  // the gate is painted (cream), so that it stands out of the fence and the grass; the cross boards in the wood
  gatePaint: 0xf1e8cf,
  gateBoard: 0xe2d2a6,
});

/** The rules of the levels (STA-033d): cells of the grass patches, corners of an ellipse (earth, shadow). */
export const DECOR_RULES = Object.freeze({
  low: Object.freeze({ cells: [6, 4], sides: 5, shadeSides: 8 }),
  medium: Object.freeze({ cells: [7, 5], sides: 6, shadeSides: 10 }),
  high: Object.freeze({ cells: [9, 6], sides: 8, shadeSides: 12 }),
});
export const GRASS_SEED = 56;
const HEIGHTS = Object.freeze({ grass: 0.006, earth: 0.018, shade: 0.022 });

const PLASTER_FROM = 1.2; // the brick of the exterior wall ends here (outdoor-plan.js)
const DOOR_TOP = 2.2;
const SPACING = 2.6; // the posts of the fence
const END_X = PASTURE.area.x1; // the east end of the building as the pasture shows it
const WALL_Z = [-3.7, -3.6];

/** The runs of the fence { name, from, to } (x, z): north, east, and the west side that the yard does not have. */
function fenceRunsOfPasture() {
  const a = PASTURE.area;
  const g = PASTURE.gate;
  return [
    { name: 'west', from: [a.x0, -8.5], to: [a.x0, a.z0] },
    // the gate stands between two posts of the north fence (STA-033d)
    { name: 'north.west', from: [a.x0, a.z0], to: [g.x0, a.z0] },
    { name: 'north.east', from: [g.x1, a.z0], to: [a.x1, a.z0] },
    { name: 'east', from: [a.x1, a.z0], to: [a.x1, a.z1] },
  ];
}

/** The gaps [x0, x1] of the paddock doors in the exterior wall, west to east. */
function doorGaps() {
  return Array.from({ length: BOX_COUNT }, (_, i) => {
    const d = boxLayout(i + 1).pastureDoor;
    return [d.x0, d.x1];
  });
}

/** The exterior of the rear wall from the first door on: brick, plaster, and the lintel over the doors. */
function wallParts() {
  const gaps = doorGaps();
  const parts = [];
  const [z0, z1] = WALL_Z;
  gaps.forEach(([, from], i) => {
    const last = i === gaps.length - 1;
    const to = last ? END_X : gaps[i + 1][0];
    // the faces at the doors are the jambs (seen when the door is open); the east end is no face
    const hidden = last ? ['py', 'ny', 'pz', 'px'] : ['py', 'ny', 'pz'];
    parts.push(
      box(
        `building.north.lower.${i}`,
        [from, 0, z0],
        [to, PLASTER_FROM, z1],
        OUTDOOR_COLORS.brick,
        hidden,
      ),
      box(
        `building.north.band.${i}`,
        [from, PLASTER_FROM, z0],
        [to, DOOR_TOP, z1],
        OUTDOOR_COLORS.plaster,
        hidden,
      ),
    );
  });
  parts.push(
    box(
      'building.north.upper',
      [gaps[0][0], DOOR_TOP, WALL_Z[0]],
      [END_X, WALL_TOP, WALL_Z[1]],
      OUTDOOR_COLORS.plaster,
      ['px', 'nx', 'py', 'pz'],
    ),
  );
  return parts;
}

/** The long trough of the water (rule 43): a bowl of boards on two feet, the water in it. */
function troughParts() {
  const t = PASTURE.trough;
  const x0 = t.x - t.length / 2;
  const x1 = t.x + t.length / 2;
  const z0 = t.z - t.depth / 2;
  const z1 = t.z + t.depth / 2;
  const floor = t.rim - 0.3;
  const wood = OUTDOOR_COLORS.trough;
  const inner = OUTDOOR_COLORS.troughInner;
  return [
    box('trough.bottom', [x0, floor, z0], [x1, floor + t.wall, z1], inner, ['ny']),
    box('trough.wall.n', [x0, floor + t.wall, z0], [x1, t.rim, z0 + t.wall], wood, ['ny']),
    box('trough.wall.s', [x0, floor + t.wall, z1 - t.wall], [x1, t.rim, z1], wood, ['ny']),
    box(
      'trough.wall.w',
      [x0, floor + t.wall, z0 + t.wall],
      [x0 + t.wall, t.rim, z1 - t.wall],
      wood,
      ['ny'],
    ),
    box(
      'trough.wall.e',
      [x1 - t.wall, floor + t.wall, z0 + t.wall],
      [x1, t.rim, z1 - t.wall],
      wood,
      ['ny'],
    ),
    box(
      'trough.foot.w',
      [x0 + 0.2, 0, z0 + 0.1],
      [x0 + 0.4, floor, z1 - 0.1],
      OUTDOOR_COLORS.fencePost,
      ['ny', 'py'],
    ),
    box(
      'trough.foot.e',
      [x1 - 0.4, 0, z0 + 0.1],
      [x1 - 0.2, floor, z1 - 0.1],
      OUTDOOR_COLORS.fencePost,
      ['ny', 'py'],
    ),
    box(
      'trough.water',
      [x0 + t.wall, t.rim - 0.1, z0 + t.wall],
      [x1 - t.wall, t.rim - 0.09, z1 - t.wall],
      PASTURE_COLORS.water,
      ['nx', 'px', 'nz', 'pz', 'ny'],
    ),
  ];
}

/** The open shelter (rule 44): a roof on four posts, boards at the north side. */
function shelterParts() {
  const s = PASTURE.shelter;
  const post = 0.09;
  const parts = [
    box(
      'shelter.roof',
      [s.x0 - 0.3, s.roofY0, s.z0 - 0.3],
      [s.x1 + 0.3, s.roofY1, s.z1 + 0.3],
      PASTURE_COLORS.shelterRoof,
      [],
    ),
    box('shelter.wall', [s.x0, 0, s.z0], [s.x1, s.wallHeight, s.z0 + 0.1], PASTURE_COLORS.boards, [
      'ny',
      'py',
    ]),
  ];
  for (const [i, [x, z]] of [
    [s.x0 + post, s.z1 - post],
    [s.x1 - post, s.z1 - post],
    [s.x0 + post, s.z0 + 0.1 + post],
    [s.x1 - post, s.z0 + 0.1 + post],
  ].entries()) {
    parts.push(
      box(
        `shelter.post.${i}`,
        [x - post, 0, z - post],
        [x + post, s.roofY0, z + post],
        OUTDOOR_COLORS.fencePost,
        ['ny', 'py'],
      ),
    );
  }
  return parts;
}

/**
 * The grass of the pasture as patches (STA-033d, rule 42): a lattice of cells over the whole grass with
 * jittered inner corners, every cell in one of four tones. A tone is more likely to run on from the cell
 * to the west or north, so that there are patches of different sizes and every tone comes up in several.
 * The colours are those of the corners, mixed from the cells that meet there: patches fade into each other.
 * Returns the cells { name, tone, cell: [i, j], part } and the tone grid.
 */
export function grassCells(level = 'low', seed = GRASS_SEED) {
  const rules = DECOR_RULES[level] ?? DECOR_RULES.low;
  const [nx, nz] = rules.cells;
  const a = PASTURE.area;
  const rng = rngOf(seed * 1009 + nx);
  // the corners on the edge of the grass stay on the edge; the inner ones are jittered
  const cx = (a.x1 - a.x0) / nx;
  const cz = (a.z1 - a.z0) / nz;
  const corner = (i, j) => {
    const jx = i === 0 || i === nx ? 0 : (rng() - 0.5) * cx * 0.6;
    const jz = j === 0 || j === nz ? 0 : (rng() - 0.5) * cz * 0.6;
    return [i === nx ? a.x1 : a.x0 + i * cx + jx, j === nz ? a.z1 : a.z0 + j * cz + jz];
  };
  const lattice = Array.from({ length: nx + 1 }, (_, i) =>
    Array.from({ length: nz + 1 }, (_, j) => corner(i, j)),
  );
  const tones = PASTURE_COLORS.grass.length;
  const grid = Array.from({ length: nx }, () => new Array(nz).fill(0));
  const used = new Array(tones).fill(0);
  for (let j = 0; j < nz; j += 1) {
    for (let i = 0; i < nx; i += 1) {
      const west = i > 0 ? grid[i - 1][j] : null;
      const north = j > 0 ? grid[i][j - 1] : null;
      // a tone is likely to run on from the west or the north; else the tone that is used least so far comes up
      // more often than the others, so that no tone takes over
      const roll = rng();
      let tone;
      if (west !== null && roll < 0.22) tone = west;
      else if (north !== null && roll < 0.4) tone = north;
      else if (roll < 0.75) tone = used.indexOf(Math.min(...used));
      else tone = Math.floor(rng() * tones);
      used[tone] += 1;
      grid[i][j] = tone;
    }
  }
  // the colour of a corner of the lattice: the mean of the tones of the cells that meet there, so that the
  // cells that share the corner share its colour and a patch fades into the next one over the cell
  const cornerColor = (i, j) => {
    const sum = [0, 0, 0];
    let n = 0;
    for (const [ci, cj] of [
      [i - 1, j - 1],
      [i, j - 1],
      [i - 1, j],
      [i, j],
    ]) {
      if (ci < 0 || cj < 0 || ci >= nx || cj >= nz) continue;
      const hex = PASTURE_COLORS.grass[grid[ci][cj]];
      sum[0] += (hex >> 16) & 255;
      sum[1] += (hex >> 8) & 255;
      sum[2] += hex & 255;
      n += 1;
    }
    const [r, g, b] = sum.map((v) => Math.round(v / n));
    return (r << 16) | (g << 8) | b;
  };
  const cells = [];
  for (let j = 0; j < nz; j += 1) {
    for (let i = 0; i < nx; i += 1) {
      const tone = grid[i][j];
      const points = [lattice[i][j], lattice[i + 1][j], lattice[i + 1][j + 1], lattice[i][j + 1]];
      const colors = [
        cornerColor(i, j),
        cornerColor(i + 1, j),
        cornerColor(i + 1, j + 1),
        cornerColor(i, j + 1),
      ];
      cells.push({
        name: `pasture.grass.${i}.${j}`,
        tone,
        cell: [i, j],
        part: {
          ...patchPart(`pasture.grass.${i}.${j}`, points, HEIGHTS.grass, colors),
          tone,
          cell: [i, j],
        },
      });
    }
  }
  return { cells, grid, nx, nz };
}

/** An ellipse as `sides` points (the radius wobbles a little, by `seed`) round (x, z). */
function ellipsePoints(x, z, rx, rz, sides, seed) {
  const rng = rngOf(seed);
  const a = PASTURE.area;
  const within = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
  return Array.from({ length: sides }, (_, k) => {
    const t = (k / sides) * Math.PI * 2;
    const w = 0.9 + 0.2 * rng();
    // the grass ends at the fence and at the wall
    return [
      within(x + Math.cos(t) * rx * w, a.x0, a.x1),
      within(z + Math.sin(t) * rz * w, a.z0, a.z1),
    ];
  });
}

/** The worn places of the earth and the shadow of the tree as soft patches (centre dark, rim into the grass). */
function groundParts(rules) {
  const parts = [];
  for (const [k, spot] of pastureWornSpots().entries()) {
    parts.push({
      ...patchPart(
        `pasture.earth.${spot.name}`,
        ellipsePoints(spot.x, spot.z, spot.rx, spot.rz, rules.sides, 100 + k),
        HEIGHTS.earth,
        PASTURE_COLORS.earthRim,
        { x: spot.x, z: spot.z, color: PASTURE_COLORS.earth },
      ),
      ellipse: spot,
    });
  }
  const sh = PASTURE.tree.shade;
  parts.push({
    ...patchPart(
      'pasture.shade',
      ellipsePoints(sh.x, sh.z, sh.rx, sh.rz, rules.shadeSides, 200),
      HEIGHTS.shade,
      PASTURE_COLORS.shadeRim,
      { x: sh.x, z: sh.z, color: PASTURE_COLORS.shade },
    ),
    ellipse: sh,
  });
  return parts;
}

/** The gate in the north fence: a painted frame with cross boards, a big latch of iron. */
function gateParts() {
  const g = PASTURE.gate;
  const z = PASTURE.area.z0;
  const from = g.x0 + POST.half;
  const to = g.x1 - POST.half;
  const parts = [];
  for (const [k, [x0, x1]] of [
    [from, from + 0.14],
    [to - 0.14, to],
  ].entries()) {
    parts.push(
      box(
        `pasture.gate.stile.${k}`,
        [x0, 0.1, z - 0.05],
        [x1, g.height, z + 0.05],
        PASTURE_COLORS.gatePaint,
        ['ny'],
        PASTURE_COLORS.gatePaint,
      ),
    );
  }
  for (const [k, y] of [0.26, 0.6, g.height - 0.18].entries()) {
    parts.push(
      box(
        `pasture.gate.board.${k}`,
        [from + 0.14, y, z - 0.04],
        [to - 0.14, y + 0.16, z + 0.04],
        k % 2 ? PASTURE_COLORS.gateBoard : PASTURE_COLORS.gatePaint,
        ['ny', 'px', 'nx'],
      ),
    );
  }
  // the latch on the outer side: a long bar over the free stile and a big knob on it
  parts.push(
    box(
      'pasture.gate.latch.bar',
      [to - 0.9, 0.78, z - 0.1],
      [to - 0.04, 0.9, z - 0.05],
      PASTURE_COLORS.iron,
      ['ny', 'pz'],
    ),
    box(
      'pasture.gate.latch.knob',
      [to - 0.34, 0.7, z - 0.15],
      [to - 0.18, 0.98, z - 0.05],
      PASTURE_COLORS.iron,
      ['ny', 'pz'],
    ),
  );
  return parts;
}

/** The hay rack (hay in a frame on two legs) and the salt lick (a block in a holder) in the shelter. */
function furnishingParts() {
  const r = PASTURE.rack;
  const l = PASTURE.lick;
  const wood = OUTDOOR_COLORS.trough;
  const midZ = (r.z0 + r.z1) / 2;
  const parts = [];
  for (const [k, x] of [r.x0 + 0.1, r.x1 - 0.1].entries()) {
    parts.push(
      box(
        `shelter.rack.leg.${k}`,
        [x - 0.05, 0, midZ - 0.05],
        [x + 0.05, r.y0, midZ + 0.05],
        OUTDOOR_COLORS.fencePost,
        ['ny', 'py'],
      ),
    );
  }
  parts.push(
    box('shelter.rack.bed', [r.x0, r.y0, r.z0], [r.x1, r.y0 + 0.06, r.z1], wood, ['ny']),
    box(
      'shelter.rack.hay',
      [r.x0 + 0.05, r.y0 + 0.06, r.z0 + 0.05],
      [r.x1 - 0.05, r.y1, r.z1 - 0.05],
      PASTURE_COLORS.hay,
      ['ny'],
      PASTURE_COLORS.hayTop,
    ),
    box('shelter.rack.front', [r.x0, r.y0 + 0.12, r.z1 - 0.04], [r.x1, r.y0 + 0.22, r.z1], wood, [
      'ny',
    ]),
  );
  parts.push(
    box(
      'shelter.lick.post',
      [l.x - 0.05, 0, l.z - 0.05],
      [l.x + 0.05, l.holder, l.z + 0.05],
      OUTDOOR_COLORS.fencePost,
      ['ny', 'py'],
    ),
    box(
      'shelter.lick.block',
      [l.x - l.size / 2, l.holder, l.z - l.size / 2],
      [l.x + l.size / 2, l.holder + l.size * 0.9, l.z + l.size / 2],
      PASTURE_COLORS.lick,
      ['ny'],
      PASTURE_COLORS.lickTop,
    ),
  );
  return parts;
}

const PLAN_CACHE = new Map();

/** The parts of the pasture (the same list for the same level; not the door leaves). */
export function pastureParts(level = 'low') {
  const key = ['low', 'medium', 'high'].includes(level) ? level : 'low';
  if (PLAN_CACHE.has(key)) return PLAN_CACHE.get(key);
  const spacing = key === 'high' ? 2.0 : key === 'medium' ? 2.4 : SPACING;
  const parts = [];
  for (const run of fenceRunsOfPasture()) parts.push(...fenceParts('pasture.fence', run, spacing));
  parts.push(...wallParts());
  // the roof from where the yard's roof ends to the east end of the box row
  const roofFrom = -0.1 + BUILDING_LENGTH;
  parts.push(
    make(
      'building.roof.rest',
      'roof',
      [roofFrom, EAVES.y - 0.15, EAVES.north],
      [END_X + 0.4, RIDGE.y, EAVES.south],
      false,
      { x0: roofFrom, x1: END_X + 0.4 },
    ),
  );
  parts.push(...troughParts(), ...shelterParts());
  const roll = PASTURE.roll;
  parts.push(
    make(
      'pasture.roll',
      'ring',
      [roll.x - roll.radius, 0.014, roll.z - roll.radius],
      [roll.x + roll.radius, 0.014, roll.z + roll.radius],
      true,
      { x: roll.x, z: roll.z, r0: 0, r1: roll.radius, y: 0.014 },
    ),
  );
  // STA-033d (rule 42): the grass in patches, worn earth, the shadow, the gate, the rack and the lick, the shade tree
  const rules = DECOR_RULES[key];
  parts.push(
    ...grassCells(key).cells.map((c) => c.part),
    ...groundParts(rules),
    ...gateParts(),
    ...furnishingParts(),
  );
  PLAN_CACHE.set(key, Object.freeze(parts));
  return PLAN_CACHE.get(key);
}

/** The leaf of the paddock door of a box, shut, as a box part (hinge at its west end). */
function leafPart(i) {
  const d = boxLayout(i).pastureDoor;
  return box(
    `pasture.door.${i}`,
    [d.x0, 0, d.leaf.z0],
    [d.x1, d.height, d.leaf.z1],
    OUTDOOR_COLORS.gate,
    [],
  );
}

const LEAF_CACHE = new Map();
function shutLeaf(i) {
  if (!LEAF_CACHE.has(i)) LEAF_CACHE.set(i, partsGeometry([leafPart(i)]));
  return LEAF_CACHE.get(i);
}

/**
 * The vertices of the leaf of box `i` (1..8) with the door open by `openness` (0 shut .. 1 open): the leaf
 * of the shut door turned about its hinge (the vertical line at the west end, in the middle of the wall)
 * so that its free end swings out to the pasture (towards -Z).
 */
export function doorLeafVertices(i, openness = 0) {
  const { position, normal } = shutLeaf(i);
  const d = boxLayout(i).pastureDoor;
  const a = Math.min(1, Math.max(0, openness)) * d.leaf.openRad;
  const c = Math.cos(a);
  const s = Math.sin(a);
  const outPos = new Float32Array(position.length);
  const outNormal = new Float32Array(normal.length);
  for (let v = 0; v < position.length; v += 3) {
    const x = position[v] - d.hinge.x;
    const z = position[v + 2] - d.hinge.z;
    outPos[v] = d.hinge.x + x * c + z * s;
    outPos[v + 1] = position[v + 1];
    outPos[v + 2] = d.hinge.z - x * s + z * c;
    outNormal[v] = normal[v] * c + normal[v + 2] * s;
    outNormal[v + 1] = normal[v + 1];
    outNormal[v + 2] = -normal[v] * s + normal[v + 2] * c;
  }
  return { position: outPos, normal: outNormal };
}

const GEOMETRY_CACHE = new Map();

/** The whole mesh of a level, the shut door leaves last (see the header); the same object for the same level. */
export function pastureGeometry(level = 'low') {
  const key = ['low', 'medium', 'high'].includes(level) ? level : 'low';
  if (GEOMETRY_CACHE.has(key)) return GEOMETRY_CACHE.get(key);
  const base = partsGeometry(pastureParts(key), key);
  const leaves = Array.from({ length: BOX_COUNT }, (_, i) => shutLeaf(i + 1));
  const total = base.position.length + leaves.reduce((n, l) => n + l.position.length, 0);
  const position = new Float32Array(total);
  const normal = new Float32Array(total);
  const color = new Float32Array(total);
  position.set(base.position);
  normal.set(base.normal);
  color.set(base.color);
  let at = base.position.length;
  for (const l of leaves) {
    position.set(l.position, at);
    normal.set(l.normal, at);
    color.set(l.color, at);
    at += l.position.length;
  }
  const result = Object.freeze({
    position,
    normal,
    color,
    triangles: total / 9,
    leafFirst: base.position.length / 3,
  });
  GEOMETRY_CACHE.set(key, result);
  return result;
}
