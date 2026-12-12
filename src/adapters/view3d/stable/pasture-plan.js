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
import { boxLayout, PASTURE } from './layout.js';
import {
  box,
  BUILDING_LENGTH,
  EAVES,
  fenceParts,
  make,
  OUTDOOR_COLORS,
  partsGeometry,
  RIDGE,
  WALL_TOP,
} from './outdoor-plan.js';

export const LEAF_VERTICES = 36;

export const PASTURE_COLORS = Object.freeze({
  water: 0x7fb3cf,
  shelterRoof: 0x8a5a45,
  boards: 0xb4905f,
});

const PLASTER_FROM = 1.2; // the brick of the exterior wall ends here (outdoor-plan.js)
const DOOR_TOP = 2.2;
const SPACING = 2.6; // the posts of the fence
const END_X = PASTURE.area.x1; // the east end of the building as the pasture shows it
const WALL_Z = [-3.7, -3.6];

/** The runs of the fence { name, from, to } (x, z): north, east, and the west side that the yard does not have. */
function fenceRunsOfPasture() {
  const a = PASTURE.area;
  return [
    { name: 'west', from: [a.x0, -8.5], to: [a.x0, a.z0] },
    { name: 'north', from: [a.x0, a.z0], to: [a.x1, a.z0] },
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
