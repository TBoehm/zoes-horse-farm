// Layout of the stable (STA-012): the one source for the position and size of aisle, boxes, fronts,
// doors, mangers, troughs, bedding, signs and the wash bay, and for the place of horse and pony in
// a box. Pure: no three.js, no DOM, no state. Metres, ground at y = 0, the aisle runs along +X, the
// boxes stand in one row on the -Z side (z from -3.5 to 0), the aisle is z from 0 to 4.
//
//   STABLE_LAYOUT         fixed dimensions (see below)
//   boxLayout(box)        { box, x0, x1, center, headWallX, front, door, manger, trough, bedding,
//                           sign, place } of box 1..8, in world coordinates; throws for others
//   horsePlace(box, size) { x, z, heading, scale, chestX } of a 'horse' or 'pony' (heading is the
//                           rotation about Y of horse.object; the head points to -X, the head wall)
//   stableParts(level)    the fixed parts as axis-aligned boxes { name, material, min, max, shape? }
//                         with material 'shell' | 'wood' | 'metal' | 'light' | 'paving' | 'brick' |
//                         'tiles' | 'rubber' (STA-025a: the aisle floor, the plinths and the wash bay
//                         surfaces are cut out of the shell along the material borders; the tiles and
//                         the rubber floor only from 'medium' up); one mesh per material (stable-shell,
//                         stable-wood, stable-metal, stable-lamps, stable-paving, stable-brick,
//                         stable-tiles, stable-rubber)
//
// The fronts, doors, bars and rails are not in stableParts(): they switch (props.js), and
// boxLayout(box) tells where they stand. Everything that belongs to a box stands at the same place
// relative to `x0` in every box.
import { BOX_COUNT } from '../../../domain/stable/boxes.js';

const PITCH = 3.6; // distance of two boxes: 3.5 m inside plus a partition of 0.1 m
const INNER = 3.5; // inner width (X) and depth (Z) of a box
const WALL = 0.1;

export const STABLE_LAYOUT = Object.freeze({
  box: Object.freeze({ count: BOX_COUNT, pitch: PITCH, inner: INNER, depth: INNER, wall: WALL }),
  ceiling: 3.6,
  aisle: Object.freeze({
    x0: 0,
    x1: PITCH * BOX_COUNT, // 28.8
    z0: 0,
    z1: 4.0,
    entrance: Object.freeze({ x: 0, z: 2.0 }),
  }),
  front: Object.freeze({
    thickness: 0.06,
    woodHeight: 1.2,
    gridTop: 2.2,
    opening: 1.2,
    barSpacing: 0.15,
    barWidth: 0.03,
    railY: 2.4,
  }),
  door: Object.freeze({ width: 1.26, height: 2.2, z0: 0.07, z1: 0.11, travel: 1.23 }),
  manger: Object.freeze({ length: 0.6, width: 0.45, rim: 0.85, depth: 0.25, wall: 0.04 }),
  trough: Object.freeze({ dx: 0.62, z: -3.15, radius: 0.2, rim: 0.75, depth: 0.06 }),
  // the chest of the horse model stands this far in front of the origin (TORSO_Z1 - hoof z)
  chestAhead: 0.2,
  chestToHeadWall: 0.95,
  ponyScale: 1.4 / 1.65,
  washBay: Object.freeze({
    x0: PITCH * BOX_COUNT,
    x1: PITCH * BOX_COUNT + 4.0,
    z0: 0,
    z1: 4.0,
    drain: Object.freeze({ x: PITCH * BOX_COUNT + 2.0, z: 2.0 }),
    place: Object.freeze({ x: 31.2, z: 2.0, heading: Math.PI / 2 }),
    holder: Object.freeze({ x: 31.8, z: 4.0 }),
    nozzle: Object.freeze({ x: 31.8, y: 1.2, z: 3.8 }),
  }),
});

const L = STABLE_LAYOUT;
const v = (x, y, z) => Object.freeze({ x, y, z });

/** Throws for a box number that does not exist (1 to 8). */
export const checkBox = (box) => {
  if (!Number.isInteger(box) || box < 1 || box > BOX_COUNT) {
    throw new Error(`Unknown box ${String(box)}`);
  }
};

/** Starts of the bars across a width, evenly spaced (about `barSpacing` apart), relative to its start. */
export function barOffsets(width, spacing = L.front.barSpacing) {
  const n = Math.max(1, Math.round(width / spacing));
  return Array.from({ length: n }, (_, i) => ((i + 0.5) * width) / n);
}

/** Z of the bars of a partition (a bar in the middle of the wall, then every 0.15 m). */
function partitionBarZ() {
  const out = [];
  for (let k = -11; k <= 11; k += 1) out.push(-L.box.depth / 2 + k * L.front.barSpacing);
  return out;
}

/** Place of a horse or pony in box `box`: origin of horse.object = the front hooves. */
export function horsePlace(box, size = 'horse') {
  checkBox(box);
  const x0 = PITCH * (box - 1);
  const pony = size === 'pony';
  const scale = pony ? L.ponyScale : 1;
  const chestX = x0 + L.chestToHeadWall;
  return Object.freeze({
    x: chestX + L.chestAhead * scale,
    z: pony ? -2.5 : -2.35,
    heading: -Math.PI / 2,
    scale,
    chestX,
  });
}

export function boxLayout(box) {
  checkBox(box);
  const x0 = PITCH * (box - 1);
  const x1 = x0 + INNER;
  const cx = x0 + INNER / 2;
  const f = L.front;
  const d = L.door;
  const half = f.opening / 2;
  const horse = horsePlace(box, 'horse');
  const pony = horsePlace(box, 'pony');
  const m = L.manger;
  const t = L.trough;
  const plates = [
    { x0, x1: cx - half },
    { x0: cx + half, x1 },
  ];
  return Object.freeze({
    box,
    x0,
    x1,
    center: Object.freeze({ x: cx, z: -INNER / 2 }),
    headWallX: x0,
    front: Object.freeze({
      z0: 0,
      z1: f.thickness,
      woodHeight: f.woodHeight,
      gridTop: f.gridTop,
      plates: Object.freeze(plates.map((p) => Object.freeze(p))),
      opening: Object.freeze({ x0: cx - half, x1: cx + half, height: f.railY }),
      railY: f.railY,
    }),
    door: Object.freeze({
      closedX: cx,
      openX: cx + d.travel,
      width: d.width,
      height: d.height,
      z0: d.z0,
      z1: d.z1,
    }),
    manger: Object.freeze({
      min: v(x0, m.rim - 0.3, horse.z - m.length / 2),
      max: v(x0 + m.width, m.rim, horse.z + m.length / 2),
      rim: m.rim,
      depth: m.depth,
      wall: m.wall,
      center: v(x0 + m.width / 2, m.rim, horse.z),
    }),
    trough: Object.freeze({
      center: v(x0 + t.dx, t.rim, t.z),
      radius: t.radius,
      rim: t.rim,
      depth: t.depth,
    }),
    bedding: Object.freeze({
      min: v(x0 + 0.05, 0, -INNER + 0.05),
      max: v(x1 - 0.05, 0, -0.05),
    }),
    sign: v((plates[0].x0 + plates[0].x1) / 2, 2.0, f.thickness + 0.04),
    place: Object.freeze({ horse, pony }),
  });
}

const part = (name, material, min, max, shape) =>
  Object.freeze({
    name,
    material,
    min: Object.freeze(min),
    max: Object.freeze(max),
    ...(shape ? { shape } : {}),
  });

/** Height up to which the aisle wall, the entrance and the end of the row are brick. */
const BRICK_HEIGHT = 1.2;
/** Height up to which the wash bay walls are tiled (from 'medium' up). */
const TILE_HEIGHT = 1.6;

/** All fixed parts of the stable as axis-aligned boxes (see the header). */
export function stableParts(level = 'low') {
  const parts = [];
  const add = (name, material, [x0, y0, z0], [x1, y1, z1], shape) =>
    parts.push(part(name, material, { x: x0, y: y0, z: z0 }, { x: x1, y: y1, z: z1 }, shape));
  const H = L.ceiling;
  const xEnd = L.washBay.x1;
  const rowEnd = L.aisle.x1; // outer end of the box row (without the wall of 0.1 m)
  const f = L.front;

  // floor: the box row (under the bedding) and the wash bay stay shell, the aisle is paving
  const tiled = level !== 'low';
  add('floor', 'shell', [-WALL, -0.1, -INNER - WALL], [xEnd + WALL, 0, 0]);
  add('floor.wash', 'shell', [L.washBay.x0, -0.1, 0], [xEnd + WALL, 0, L.aisle.z1 + WALL]);
  add('floor.aisle', 'paving', [-WALL, -0.1, 0], [L.washBay.x0, 0, L.aisle.z1 + WALL]);
  add('ceiling', 'shell', [-WALL, H, -INNER - WALL], [xEnd + WALL, H + 0.1, L.aisle.z1 + WALL]);
  for (let i = 0; i <= BOX_COUNT + 1; i += 1) {
    const x = Math.min(i * PITCH, xEnd - 0.2);
    add(`beam.${i}`, 'shell', [x, H - 0.3, -INNER], [x + 0.2, H, L.aisle.z1], 'box');
  }

  // outer walls: rear wall (wood below, plaster above), aisle wall with windows, end walls
  add('rearWall.lower', 'wood', [-WALL, 0, -INNER - WALL], [rowEnd, f.woodHeight, -INNER]);
  add('rearWall.upper', 'shell', [-WALL, f.woodHeight, -INNER - WALL], [rowEnd, H, -INNER]);
  // brick plinth up to 1.2 m, plaster above (the parts keep the name of the plaster part and get
  // the brick part as `<name>.lower`)
  const plinth = (name, [x0, z0, x1, z1]) => {
    add(`${name}.lower`, 'brick', [x0, 0, z0], [x1, BRICK_HEIGHT, z1]);
    add(name, 'shell', [x0, BRICK_HEIGHT, z0], [x1, H, z1]);
  };
  plinth('aisleWall', [-WALL, L.aisle.z1, xEnd + WALL, L.aisle.z1 + WALL]);
  // the wash bay walls: tiles up to 1.6 m from 'medium' up, plain plaster on 'low'
  const washWall = (name, [x0, z0], [x1, z1]) => {
    if (!tiled) return add(name, 'shell', [x0, 0, z0], [x1, H, z1]);
    add(`${name}.lower`, 'tiles', [x0, 0, z0], [x1, TILE_HEIGHT, z1]);
    return add(name, 'shell', [x0, TILE_HEIGHT, z0], [x1, H, z1]);
  };
  washWall('washBay.sideWall', [rowEnd, -WALL], [xEnd + WALL, 0]);
  washWall('washBay.endWall', [xEnd, -WALL], [xEnd + WALL, L.aisle.z1]);
  // the entrance: two jambs and a lintel (the opening stays free: z 0.5 .. 3.5, y up to 3.0)
  plinth('entrance.west', [-WALL, -INNER - WALL, 0, 0.5]);
  plinth('entrance.east', [-WALL, 3.5, 0, L.aisle.z1 + WALL]);
  add('entrance.lintel', 'shell', [-WALL, 3.0, 0.5], [0, H, 3.5]);
  // the end wall of box 8 towards the wash bay
  plinth('boxRow.endWall', [rowEnd - WALL, -INNER, rowEnd, 0]);

  // windows in the aisle wall, light, at the back of the aisle (z above 3.85)
  for (let i = 0; i < BOX_COUNT + 1; i += 1) {
    const x = 1.2 + i * PITCH;
    add(`window.${i}`, 'light', [x, 1.5, 3.93], [x + 1.4, 2.6, L.aisle.z1], 'box');
  }
  // lamps hang over the aisle above 3 m
  for (let i = 0; i < BOX_COUNT + 1; i += 2) {
    const x = 1.55 + i * PITCH;
    add(`lamp.${i}`, 'light', [x, 3.1, 1.8], [x + 0.4, 3.3, 2.2], 'box');
  }

  // partitions between the boxes: wood below, bars above, a rail on top
  const barZ = partitionBarZ();
  for (let b = 1; b < BOX_COUNT; b += 1) {
    const px = PITCH * (b - 1) + INNER;
    add(`partition.${b}.wood`, 'wood', [px, 0, -INNER], [px + WALL, f.woodHeight, 0]);
    add(`partition.${b}.rail`, 'wood', [px, f.gridTop, -INNER], [px + WALL, f.gridTop + 0.06, 0]);
    add(
      `partition.${b}.base`,
      'wood',
      [px, f.woodHeight, -INNER],
      [px + WALL, f.woodHeight + 0.04, 0],
    );
    for (const z of barZ) {
      const w = f.barWidth / 2;
      add(
        `partition.${b}.bar`,
        'metal',
        [px + WALL / 2 - w, f.woodHeight + 0.04, z - w],
        [px + WALL / 2 + w, f.gridTop, z + w],
        'prism',
      );
    }
  }

  // wash bay: floor inlay, drain, hose with holder, tie ring
  const w = L.washBay;
  add('washBay.floor', tiled ? 'rubber' : 'paving', [w.x0, 0, w.z0], [w.x1, 0.004, w.z1]);
  add(
    'washBay.drain',
    'metal',
    [w.drain.x - 0.18, 0, w.drain.z - 0.18],
    [w.drain.x + 0.18, 0.012, w.drain.z + 0.18],
    'box',
  );
  add(
    'washBay.holder',
    'metal',
    [w.holder.x - 0.1, 0.9, w.holder.z - 0.08],
    [w.holder.x + 0.1, 1.5, w.holder.z],
    'box',
  );
  add(
    'washBay.hose',
    'metal',
    [w.holder.x - 0.2, 1.2, w.holder.z - 0.2],
    [w.holder.x + 0.2, 1.5, w.holder.z - 0.08],
    'coil',
  );
  add(
    'washBay.nozzle',
    'metal',
    [w.nozzle.x - 0.04, w.nozzle.y - 0.1, w.nozzle.z - 0.04],
    [w.nozzle.x + 0.04, w.nozzle.y + 0.15, w.nozzle.z + 0.04],
    'box',
  );
  add('washBay.ring', 'metal', [xEnd - 0.06, 1.4, 1.9], [xEnd, 1.6, 2.1], 'ring');
  return parts;
}
