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
//   stableParts(level)    the fixed parts as axis-aligned boxes { name, material, min, max, shape?,
//                         grid?, openings?, hidden?, facing?, color? }
//                         with material 'shell' | 'wood' | 'metal' | 'light' | 'paving' | 'brick' |
//                         'tiles' | 'rubber' (STA-025a: the aisle floor, the plinths and the wash bay
//                         surfaces are cut out of the shell along the material borders; the tiles and
//                         the rubber floor only from 'medium' up); one mesh per material (stable-shell,
//                         stable-wood, stable-metal, stable-lamps, stable-paving, stable-brick,
//                         stable-tiles, stable-rubber). STA-025b: a part with `grid` is cut into cells
//                         of its visible side (baked-light.js: gridCells), `openings` are holes in it
//                         (the windows), `hidden` lists the faces that are not built, `shape` names a
//                         shape in the box (decor.js: DECOR_SHAPES) and `color` tints the part. The
//                         ceiling and the beams are wood, the rear wall is wood to 2.2 m with a dark
//                         band, the windows show the view outside (`outlook`), the lamps have a shape.
//                         The decoration (decor-plan.js: decorParts) uses the same format.
//   AISLE_LIGHT_ROWS                           the rows of the baked light on the aisle floor
//   AISLE_WINDOW, BOX_WINDOW, aisleWindowX(i)   the windows of the aisle wall and of the rear wall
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

/**
 * A fixed part: an axis-aligned box of one material. Optional fields:
 *   shape     how the box is filled ('box' when missing; see props.js and decor.js)
 *   hidden    sides that nobody sees and that are not built ('px' | 'nx' | 'py' | 'ny' | 'pz' | 'nz')
 *   grid      { side, step, extra, rect, band } the visible `side` is built as cells (baked-light.js
 *             gridCells over `rect` or the whole side, `u`/`v` = x/y on 'pz'/'nz', x/z on 'py'/'ny',
 *             z/y on 'px'/'nx'); `plain` lists further sides that are built as one face each;
 *             `band: { below, color }` colours the cells under `below` m of height
 *   openings  rectangles { u0, u1, v0, v1 } of the grid plane that are left open (with a reveal)
 *   facing    the side of a flat shape that is seen ('px' | 'nz' | 'pz')
 *   color     colour (sRGB hex) that overrides the colour of the material
 */
const part = (name, material, min, max, shape, extra = {}) =>
  Object.freeze({
    name,
    material,
    min: Object.freeze(min),
    max: Object.freeze(max),
    ...(shape ? { shape } : {}),
    ...extra,
  });

/** Height up to which the aisle wall, the entrance and the end of the row are brick. */
const BRICK_HEIGHT = 1.2;
/** Height up to which the wash bay walls are tiled (from 'medium' up). */
const TILE_HEIGHT = 1.6;
/** Height of the dark wood band of the rear wall (behind the heads of the horses) and of the plaster above. */
const BAND_TOP = 2.2;
/**
 * z of the rows of the baked light on the aisle floor: the edge before the fronts, the lamps and the
 * windows. The floor grid is cut at these lines, so vertex colours peak where the light does; `dx` is
 * the distance of a lamp or window spot from the x0 of its box.
 */
export const AISLE_LIGHT_ROWS = Object.freeze({
  frontEdge: 0.3,
  lamp: 2.0,
  window: 3.6,
  dx: PITCH / 2,
});
/** The windows of the aisle wall: x of the first one, width, y range (one per box and one at the wash bay). */
export const AISLE_WINDOW = Object.freeze({ x: 1.2, width: 1.4, y0: 1.5, y1: 2.6 });
/** The window of a box in the rear wall, relative to `x0`. */
export const BOX_WINDOW = Object.freeze({ dx0: 2.0, dx1: 3.0, y0: 2.3, y1: 3.0 });
/** Colour of the cells of the wash bay walls under 1.6 m on 'low' (sRGB hex; light and bluish). */
const WASH_WALL_LOW_COLOR = 0xdde6ea;

/** x range of the window `i` (0..BOX_COUNT) of the aisle wall. */
export const aisleWindowX = (i) => [
  AISLE_WINDOW.x + i * PITCH,
  AISLE_WINDOW.x + AISLE_WINDOW.width + i * PITCH,
];

/** All fixed parts of the stable as axis-aligned boxes (see the header). */
export function stableParts(level = 'low') {
  const parts = [];
  const add = (name, material, [x0, y0, z0], [x1, y1, z1], shape, extra) =>
    parts.push(
      part(name, material, { x: x0, y: y0, z: z0 }, { x: x1, y: y1, z: z1 }, shape, extra),
    );
  const H = L.ceiling;
  const xEnd = L.washBay.x1;
  const rowEnd = L.aisle.x1; // outer end of the box row (without the wall of 0.1 m)
  const f = L.front;
  const low = level === 'low';
  const wallStep = low ? 2.4 : 1.2; // cells of the plaster and brick walls (metres)

  // floor: the box row (under the bedding) and the wash bay stay shell, the aisle is paving
  const tiled = !low;
  add('floor', 'shell', [-WALL, -0.1, -INNER - WALL], [xEnd + WALL, 0, 0], undefined, {
    grid: { side: 'py', step: Infinity, rect: { u0: -WALL, u1: rowEnd, v0: -INNER, v1: 0 } },
  });
  add(
    'floor.wash',
    'shell',
    [L.washBay.x0, -0.1, 0],
    [xEnd + WALL, 0, L.aisle.z1 + WALL],
    undefined,
    {
      grid: { side: 'py', step: Infinity },
    },
  );
  // the aisle floor: columns every 1.8 m (a line at every x0 and every box centre x0 + 1.8) and rows
  // where the light is: z 0.3 (edge before the fronts), 2.0 (lamps), 3.6 (windows), 4.0 (the wall)
  add('floor.aisle', 'paving', [-WALL, -0.1, 0], [L.washBay.x0, 0, L.aisle.z1 + WALL], undefined, {
    grid: {
      side: 'py',
      step: { u: PITCH / 2, v: Infinity },
      extra: {
        v: [AISLE_LIGHT_ROWS.frontEdge, AISLE_LIGHT_ROWS.lamp, AISLE_LIGHT_ROWS.window, L.aisle.z1],
      },
      rect: { u0: 0, u1: L.washBay.x0, v0: 0, v1: L.aisle.z1 },
    },
  });
  // the ceiling is made of boards: cuts in the middle of every beam and between two beams
  const beamCuts = [];
  for (let i = 0; i <= BOX_COUNT; i += 1)
    beamCuts.push(i * PITCH + 0.1, i * PITCH + PITCH / 2 + 0.1);
  add(
    'ceiling',
    'wood',
    [-WALL, H, -INNER - WALL],
    [xEnd + WALL, H + 0.1, L.aisle.z1 + WALL],
    undefined,
    {
      grid: { side: 'ny', step: Infinity, extra: { u: beamCuts, v: [0] } },
    },
  );
  for (let i = 0; i <= BOX_COUNT + 1; i += 1) {
    const x = Math.min(i * PITCH, xEnd - 0.2);
    add(`beam.${i}`, 'wood', [x, H - 0.3, -INNER], [x + 0.2, H, L.aisle.z1], 'box', {
      hidden: ['py'],
    });
  }

  // outer walls. Rear wall: wood to 1.2 m, a darker wood band to 2.2 m (behind the heads), plaster
  // above with a window per box. Only the side towards the box is built.
  const seenFromBox = { hidden: ['nx', 'px', 'py', 'ny', 'nz'] };
  add(
    'rearWall.lower',
    'wood',
    [-WALL, 0, -INNER - WALL],
    [rowEnd, f.woodHeight, -INNER],
    undefined,
    seenFromBox,
  );
  add(
    'rearWall.band',
    'wood',
    [-WALL, f.woodHeight, -INNER - WALL],
    [rowEnd, BAND_TOP, -INNER],
    undefined,
    seenFromBox,
  );
  add('rearWall.upper', 'shell', [-WALL, BAND_TOP, -INNER - WALL], [rowEnd, H, -INNER], undefined, {
    grid: { side: 'pz', step: Infinity },
    openings: Array.from({ length: BOX_COUNT }, (_, i) => ({
      u0: i * PITCH + BOX_WINDOW.dx0,
      u1: i * PITCH + BOX_WINDOW.dx1,
      v0: BOX_WINDOW.y0,
      v1: BOX_WINDOW.y1,
    })),
  });
  // brick plinth up to 1.2 m, plaster above (the parts keep the name of the plaster part and get
  // the brick part as `<name>.lower`)
  const plinth = (name, [x0, z0, x1, z1]) => {
    add(`${name}.lower`, 'brick', [x0, 0, z0], [x1, BRICK_HEIGHT, z1]);
    add(name, 'shell', [x0, BRICK_HEIGHT, z0], [x1, H, z1]);
  };
  // the aisle wall is seen from the aisle (-Z side) only; its windows are openings
  const windowHoles = (from, to, y0, y1) =>
    Array.from({ length: BOX_COUNT + 1 }, (_, i) => aisleWindowX(i))
      .filter(([a, b]) => a >= from && b <= to)
      .map(([u0, u1]) => ({ u0, u1, v0: y0, v1: y1 }));
  add(
    'aisleWall.lower',
    'brick',
    [-WALL, 0, L.aisle.z1],
    [rowEnd, BRICK_HEIGHT, L.aisle.z1 + WALL],
    undefined,
    {
      grid: {
        side: 'nz',
        step: { u: wallStep, v: Infinity },
        rect: { u0: -WALL, u1: rowEnd, v0: 0, v1: BRICK_HEIGHT },
      },
    },
  );
  add(
    'aisleWall',
    'shell',
    [-WALL, BRICK_HEIGHT, L.aisle.z1],
    [rowEnd, AISLE_WINDOW.y1, L.aisle.z1 + WALL],
    undefined,
    {
      grid: {
        side: 'nz',
        step: { u: wallStep, v: Infinity },
        extra: { v: [AISLE_WINDOW.y0] },
      },
      openings: windowHoles(0, rowEnd, AISLE_WINDOW.y0, AISLE_WINDOW.y1),
    },
  );
  // above the windows the wall has no cells (budget): one face, the light only varies in height
  add(
    'aisleWall.top',
    'shell',
    [-WALL, AISLE_WINDOW.y1, L.aisle.z1],
    [rowEnd, H, L.aisle.z1 + WALL],
    undefined,
    { grid: { side: 'nz', step: Infinity } },
  );
  // the wash bay walls: tiles up to 1.6 m from 'medium' up; on 'low' plaster whose cells under
  // 1.6 m are light and bluish
  const washWall = (name, [x0, z0], [x1, z1], side, windows = []) => {
    const alongZ = side === 'nx';
    const step = { u: wallStep, v: Infinity };
    const along = alongZ ? { u0: z0, u1: z1 } : { u0: x0, u1: x1 };
    const grid = (v0, v1, extra = {}) => ({ side, step, rect: { ...along, v0, v1 }, ...extra });
    const holesIn = (v0, v1) =>
      windows.map(([u0, u1]) => ({
        u0,
        u1,
        v0: Math.max(v0, AISLE_WINDOW.y0),
        v1: Math.min(v1, AISLE_WINDOW.y1),
      }));
    if (!tiled) {
      return add(name, 'shell', [x0, 0, z0], [x1, H, z1], undefined, {
        grid: grid(0, H, {
          extra: { v: [TILE_HEIGHT, AISLE_WINDOW.y0, AISLE_WINDOW.y1] },
          band: { below: TILE_HEIGHT, color: WASH_WALL_LOW_COLOR },
        }),
        ...(windows.length ? { openings: holesIn(0, H) } : {}),
      });
    }
    const lowerHoles = holesIn(0, TILE_HEIGHT).filter((h) => h.v1 > h.v0);
    const upperHoles = holesIn(TILE_HEIGHT, H).filter((h) => h.v1 > h.v0);
    add(`${name}.lower`, 'tiles', [x0, 0, z0], [x1, TILE_HEIGHT, z1], undefined, {
      grid: grid(0, TILE_HEIGHT),
      ...(lowerHoles.length ? { openings: lowerHoles } : {}),
    });
    return add(name, 'shell', [x0, TILE_HEIGHT, z0], [x1, H, z1], undefined, {
      grid: grid(TILE_HEIGHT, H, { extra: { v: [AISLE_WINDOW.y1] } }),
      ...(upperHoles.length ? { openings: upperHoles } : {}),
    });
  };
  washWall('washBay.aisleWall', [rowEnd, L.aisle.z1], [xEnd + WALL, L.aisle.z1 + WALL], 'nz', [
    aisleWindowX(BOX_COUNT),
  ]);
  washWall('washBay.sideWall', [rowEnd, -WALL], [xEnd + WALL, 0], 'pz');
  washWall('washBay.endWall', [xEnd, -WALL], [xEnd + WALL, L.aisle.z1], 'nx');
  // the entrance: two jambs and a lintel (the opening stays free: z 0.5 .. 3.5, y up to 3.0)
  plinth('entrance.west', [-WALL, -INNER - WALL, 0, 0.5]);
  plinth('entrance.east', [-WALL, 3.5, 0, L.aisle.z1 + WALL]);
  add('entrance.lintel', 'shell', [-WALL, 3.0, 0.5], [0, H, 3.5]);
  // the end wall of box 8 towards the wash bay
  plinth('boxRow.endWall', [rowEnd - WALL, -INNER, rowEnd, 0]);

  // what is seen through the windows of the aisle wall and of the entrance (the view outside,
  // unlit, 0.4 m behind the wall) and the lamps over the aisle (above 3 m). The views of the windows
  // join without a gap (one box pitch each, from the corner of the building to past its end), so a
  // slanted look through a window meets the view of the next one; every second one is mirrored, so
  // the hills go on from one to the next
  const ridges = low ? 1 : 2;
  const viewEdge = (i) => i * PITCH + 0.1;
  for (let i = 0; i < BOX_COUNT + 1; i += 1) {
    const x0 = i === 0 ? -WALL : viewEdge(i);
    const x1 = i === BOX_COUNT ? xEnd + 1 : viewEdge(i + 1);
    add(`window.${i}`, 'light', [x0, 0.9, 4.4], [x1, 3.2, 4.42], 'outlook', {
      facing: 'nz',
      ridges,
      ...(i % 2 ? { mirror: true } : {}),
    });
  }
  // behind the entrance the view outside wraps round the yard: a wall of hills to the west and a
  // wing to the north and to the south (a camera in the aisle looks through the opening at a slant
  // and must never see where the view ends); all 12 m high so that a steep look up still ends in
  // sky, with the hills at the height of a 4.5 m backdrop (`horizon`); they stand 0.1 m below the
  // floor and overlap at the corners, so that no thin line of background shows between them and
  // the ground. The wings have the ridges of the wall of hills and start with its heights at the
  // corner (the south wing mirrored), so the hills go on round the corners
  const hills = { horizon: 4.5, ridges };
  add('entrance.outlook', 'light', [-4.22, -0.1, -4.62], [-4.2, 12, 7], 'outlook', {
    facing: 'px',
    ...hills,
  });
  add('entrance.outlook.north', 'light', [-4.22, -0.1, -4.62], [-WALL, 12, -4.6], 'outlook', {
    facing: 'pz',
    ...hills,
  });
  add('entrance.outlook.south', 'light', [-4.22, -0.1, 6.98], [-WALL, 12, 7], 'outlook', {
    facing: 'nz',
    ...hills,
    mirror: true,
  });
  for (let i = 0; i < BOX_COUNT + 1; i += 2) {
    const x = 1.55 + i * PITCH;
    add(`lamp.${i}`, 'light', [x, 3.1, 1.8], [x + 0.4, 3.3, 2.2], 'lamp');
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
  add(
    'washBay.floor',
    tiled ? 'rubber' : 'paving',
    [w.x0, 0, w.z0],
    [w.x1, 0.004, w.z1],
    undefined,
    {
      grid: {
        side: 'py',
        step: 1.2,
        // from 'medium' up a ring of vertices at 0.5 m round the drain gives the wet look a shape
        // ('low' stays under its triangle limit)
        extra: tiled
          ? {
              u: [w.drain.x - 0.5, w.drain.x, w.drain.x + 0.5],
              v: [w.drain.z - 0.5, w.drain.z, w.drain.z + 0.5],
            }
          : { u: [w.drain.x], v: [w.drain.z] },
      },
    },
  );
  add(
    'washBay.drain',
    'metal',
    [w.drain.x - 0.18, 0, w.drain.z - 0.18],
    [w.drain.x + 0.18, 0.012, w.drain.z + 0.18],
    'grate',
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
