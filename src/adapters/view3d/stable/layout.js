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
//                         grid?, openings?, hidden?, facing?, color? } (decorParts() has the same
//                         format). Materials: 'shell' | 'wood' | 'metal' | 'light' | 'paving' |
//                         'brick' | 'tiles' | 'rubber', one merged mesh each (props.js). `grid` cuts
//                         the visible side into cells for the baked light, `openings` are holes
//                         (windows), `hidden` lists faces that are not built, `shape` names a shape
//                         in the box (decor.js) and `color` tints the part.
//   YARD, LEAD_FREE, YARD_CAMERA, leadFreeOverlaps(part)
//                         the yard in front of the entrance (STA-028): where the paving, the island,
//                         the round, the lane, the way to the gate, the fence and the backdrop are
//                         (outdoor-plan.js builds them), the ground that the led pairs use, the
//                         box that the outdoor camera stays in
//   FEED_STAND, feedStandPlace(size)
//                         the feeding place on the yard (STA-032b, R46): a roofed trough at a fixed
//                         place south of the lane, and where the led horse of a size stands at it
//   PASTURE, PASTURE_CAMERA, pastureDrinkSpots(size), pastureObstacles(), pastureSpawns(count), pastureWornSpots()
//                         the pasture behind the stable (STA-033a, R42): the grass inside the fence, the
//                         trough, the shelter, the sand to roll on, the viewpoint, where a horse stands to
//                         drink, the solid rectangles and the places where horses start
//   AISLE_LIGHT_ROWS                           the rows of the baked light on the aisle floor
//   AISLE_WINDOW, BOX_WINDOW, aisleWindowX(i)   the windows of the aisle wall and of the rear wall
//
// The fronts, doors, bars and rails are not in stableParts(): they switch (props.js), and
// boxLayout(box) tells where they stand. The paddock door of a box (`pastureDoor`, STA-033a) is a gap
// in the rear wall (stableParts leaves it open); its leaf is part of the pasture mesh (pasture-plan.js). Everything that belongs to a box stands at the same place
// relative to `x0` in every box.
import { BOX_COUNT } from '../../../domain/stable/boxes.js';
import { levelRules } from './stable-levels.js';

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
  // the paddock door in the rear wall of every box (STA-033a, R42): `width` of the gap in the middle of the
  // box, `height` up to the plaster of the wall, the leaf (`leafZ0..leafZ1`, flush with the inside of the wall, hinged at the
  // side of the head wall) swings out to the pasture by `openRad`
  pastureDoor: Object.freeze({
    width: 1.2,
    height: 2.2,
    leafZ0: -3.56,
    leafZ1: -3.5,
    openRad: 1.75,
  }),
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

/**
 * The yard in front of the entrance (STA-028; docs/specs/pferdestall/STA-028-fuehren-und-fertigmachen.md,
 * "Szene und Gelände"). Metres, the entrance is the wall at x = -0.1, the yard lies at x < 0.
 *   paving     the paved court next to the entrance (grey); the rest inside the fence is lawn
 *   fence      the wooden fence round the yard (the gate of the riding arena is in its north side)
 *   island     the lawn island with the tree; ring: the round that the led pairs walk (clockwise seen
 *              from above, so to the right), `radius` is the line of the horse, the sand reaches from
 *              `sandInner` to `sandOuter`
 *   lane       the sand lane from the court to the round, on the line z = 2 of the aisle (it meets the
 *              round at its south point (x, z + radius))
 *   gate       the gate of the riding arena in the north fence, `path` the sand way from the west
 *              point of the round to it (x of the line of the horse, half width)
 *   arena      the sand of the riding arena behind the gate (a piece of it and of its fence is all of
 *              the arena that shows, rule 38)
 *   backdrop   the view round the yard and the pasture (STA-033a: the ring is wide enough for both, its
 *              middle lies between them): a ring of hills and sky of `radius` m round (x, z), the hills
 *              `scale` times the size they had at 19 m; the meadow under everything is flat to `flat` m
 *              from its middle and rises slightly past it
 */
export const YARD = Object.freeze({
  paving: Object.freeze({ x0: -5.5, x1: 0, z0: -3.2, z1: 7.2 }),
  fence: Object.freeze({ x0: -16.5, x1: 0, z0: -8.5, z1: 9.5 }),
  island: Object.freeze({ x: -8, z: -0.15, radius: 1.0 }),
  ring: Object.freeze({ x: -8, z: -0.15, radius: 2.15, sandInner: 1.25, sandOuter: 3.55 }),
  lane: Object.freeze({ z: 2.0, halfWidth: 1.15, xEnd: -8 }),
  gate: Object.freeze({
    x: -10.15,
    z: -8.5,
    width: 3.2,
    path: Object.freeze({ x: -10.15, halfWidth: 1.15 }),
  }),
  arena: Object.freeze({ x0: -16, x1: -2, z0: -15.5, z1: -8.5 }),
  backdrop: Object.freeze({
    x: 4,
    z: -4.5,
    radius: 38,
    height: 18,
    flat: 36,
    scale: 1.7,
  }),
});

/**
 * The feeding place (STA-032b, rule 46): a trough on four legs with a roof on two posts behind it,
 * south of the lane. The led horse stands north of it facing south (heading 0), the leader at its left
 * shoulder (+X side), and eats from the trough the way the horse of a box eats from its manger: the
 * trough has the rim height and the lateral and forward offset of the manger (the care pose of the
 * head is made for it). `x` is the axis of the standing horse and the middle of the trough; `trough.z`
 * its middle. All metres, ground at y = 0.
 *   trough   `length` along X, `depth` along Z, `rim` height of the upper edge, `floor` of the bowl
 *   roof     a flat slab `y0..y1` over the trough and the two posts behind it (`halfWidth` along X, from
 *            `z0` to `z1`); it stays above the raised head of the horse and is not over the leader
 */
export const FEED_STAND = Object.freeze({
  x: -4.6,
  trough: Object.freeze({ z: 6.4, length: 0.6, depth: 0.45, rim: 0.85, floor: 0.55, wall: 0.05 }),
  roof: Object.freeze({ halfWidth: 0.95, z0: 5.95, z1: 7.3, y0: 2.3, y1: 2.42 }),
  postZ: 7.1,
});

/**
 * Where the led horse of `size` stands at the feeding place: the origin of horse.object, heading 0
 * (it faces south, +Z). The trough lies as far in front of it as the manger of a box lies in front of
 * the horse there, so that the eating pose of the box reaches it.
 */
export function feedStandPlace(size = 'horse') {
  const place = horsePlace(1, size);
  const ahead = place.x - boxLayout(1).manger.center.x;
  return Object.freeze({ x: FEED_STAND.x, z: FEED_STAND.trough.z - ahead, heading: 0 });
}

/**
 * Where the led pairs (horse with the hull of HORSE_EXTENTS plus 0.2 m, leader 0.3 m) walk in the yard:
 * no solid part of the yard, the stable or its decoration stands in it (flat things excepted). `rects`
 * are x/z rectangles, `rings` annuli (x, z, r0, r1), all from the floor up to `height`.
 */
export const LEAD_FREE = Object.freeze({
  height: 2.6,
  rects: Object.freeze([
    Object.freeze({ name: 'lane', x0: YARD.lane.xEnd, x1: 0, z0: 0.9, z1: 3.1 }),
    Object.freeze({
      name: 'gatePath',
      x0: YARD.gate.path.x - 1.1,
      x1: YARD.gate.path.x + 0.6,
      z0: YARD.gate.z + 0.1,
      z1: YARD.island.z,
    }),
    // the way from the lane to the feeding place (STA-032b): the horse stands at most up to its
    // forelegs' line (`feedStandPlace`), the leader at its left shoulder
    Object.freeze({
      name: 'feedPath',
      x0: FEED_STAND.x - 1.1,
      x1: FEED_STAND.x + 1.5,
      z0: YARD.lane.z,
      z1: FEED_STAND.trough.z - 0.7,
    }),
  ]),
  rings: Object.freeze([
    Object.freeze({ name: 'ring', x: YARD.ring.x, z: YARD.ring.z, r0: 1.5, r1: 3.35 }),
  ]),
});

/**
 * The box that the camera of the yard stays in (see stable-camera.js outdoorShot): inside the fence
 * with room to spare, in front of the building, and out of the keep-out discs (the island with its
 * tree and the round). Nothing solid stands in it.
 */
export const YARD_CAMERA = Object.freeze({
  x: Object.freeze([-15.7, -1.3]),
  y: Object.freeze([1.0, 2.4]),
  z: Object.freeze([-7.7, 8.7]),
  keepOut: Object.freeze([
    Object.freeze({ x: YARD.ring.x, z: YARD.ring.z, r: YARD.ring.sandOuter + 0.15 }),
    // the roofed trough of the feeding place (STA-032b): its roof, trough and posts lie in this disc
    Object.freeze({
      x: FEED_STAND.x,
      z: (FEED_STAND.roof.z0 + FEED_STAND.roof.z1) / 2,
      r: 1.3,
    }),
  ]),
});

/**
 * The pasture behind the stable (STA-033a, rule 42; docs/specs/pferdestall/STA-033-koppel.md). Metres,
 * ground at y = 0. The grass lies inside a wooden fence on three sides; the fourth side (south) is the
 * rear wall of the stable, in which every box has its paddock door. The fence on the west side is the
 * east fence of the yard (YARD.fence) and goes on to the north.
 *   area      the grass inside the fence (x0..x1, z0..z1): about 29 x 20.5 m, room for 8 horses
 *   trough    the long water trough, `length` along X, `depth` along Z, the upper edge at `rim` (the height
 *             of the trough in a box, so that the drinking pose of the box fits); `spots` are the x offsets
 *             from `x` of the places at which a horse drinks (one, at the west end: the horse leaves to the
 *             west, so its tail clears the trough before it turns; the others wait)
 *   shelter   the open shelter: a roof (`roofY0..roofY1`) on four posts over the footprint, a wall of
 *             boards at the north side (`wallHeight`); the south side and both ends are open
 *   roll      the disc of sand to roll on (`radius`)
 */
export const PASTURE = Object.freeze({
  area: Object.freeze({ x0: 0, x1: 28.9, z0: -24.2, z1: -3.7 }),
  trough: Object.freeze({
    x: 9.4,
    z: -13.6,
    length: 3.2,
    depth: 0.3,
    rim: 0.75,
    wall: 0.06,
    spots: Object.freeze([-1.1]),
  }),
  shelter: Object.freeze({
    x0: 21.6,
    x1: 27.6,
    z0: -23.9,
    z1: -19.9,
    roofY0: 2.55,
    roofY1: 2.68,
    wallHeight: 2.3,
  }),
  roll: Object.freeze({ x: 15.2, z: -12.0, radius: 3.0 }),
  // STA-033d (rule 42): the furnishing of the pasture. Nothing of it is solid for the herd: it is flat
  // (tufts, flowers, worn ground, shadow), inside the footprint of the shelter (rack, lick), in the line of the
  // fence (gate) or above the height of a horse (crown); the trunk and the hedges stand outside the fence.
  gate: Object.freeze({ x0: 10.9, x1: 13.9, height: 1.1 }),
  tree: Object.freeze({
    trunk: Object.freeze({ x: 31.0, z: -13.2, radius: 0.34, height: 4.2 }),
    // the crown: squashed blobs; the lowest point of a blob is `y - ry * BLOB_WOBBLE` (outdoor-plan.js)
    crown: Object.freeze([
      Object.freeze({ x: 30.4, z: -13.2, y: 6.8, rx: 4.6, ry: 2.6 }),
      Object.freeze({ x: 28.4, z: -14.8, y: 5.9, rx: 3.0, ry: 1.9 }),
      Object.freeze({ x: 29.2, z: -11.6, y: 6.2, rx: 3.0, ry: 1.9 }),
    ]),
    // the shadow on the grass: an ellipse under the crown, inside the grass
    shade: Object.freeze({ x: 27.4, z: -13.2, rx: 1.4, rz: 3.0 }),
    minCrownY: 3.0,
  }),
  // the hay rack and the salt lick stand in the west half of the shelter, open to the west end
  rack: Object.freeze({ x0: 22.1, x1: 23.5, z0: -22.8, z1: -22.3, y0: 0.95, y1: 1.5 }),
  lick: Object.freeze({ x: 23.5, z: -21.0, holder: 0.5, size: 0.26 }),
  // the worn places (earth): half sizes of the ellipses; where they lie: pastureWornSpots()
  worn: Object.freeze({
    door: Object.freeze({ rx: 1.1, rz: 0.9 }),
    trough: Object.freeze({ rx: 1.5, rz: 1.0 }),
    shelter: Object.freeze({ rx: 3.0, rz: 1.0 }),
    gate: Object.freeze({ rx: 1.7, rz: 0.85 }),
  }),
  tufts: Object.freeze({ maxHeight: 0.3 }),
  // how far tufts and flowers keep off other things (m, on top of the margin of the caller): the fence, the
  // wall of the stable, the sand to roll on, the trough, the shelter
  clearance: Object.freeze({ fence: 0.5, wall: 0.4, roll: 0.3, trough: 0.5, shelter: 0.5 }),
  // what stands behind the fence (outside the grass): hedges along the north and the east fence with gaps
  // between the spans, and trees of different heights
  surround: Object.freeze({
    // the north hedge is near the viewpoint: low, so that it does not fill the foreground of the picture
    hedgeHeight: Object.freeze({
      north: Object.freeze([0.5, 0.7]),
      east: Object.freeze([0.85, 1.1]),
    }),
    hedgeThick: 0.8,
    north: Object.freeze({
      z0: -27.5,
      spans: Object.freeze([
        Object.freeze([-0.4, 6.2]),
        Object.freeze([8.6, 15.4]),
        Object.freeze([17.4, 24.2]),
        Object.freeze([26.0, 31.4]),
      ]),
    }),
    east: Object.freeze({
      x0: 30.2,
      spans: Object.freeze([Object.freeze([-25.4, -17.6]), Object.freeze([-9.4, -4.9])]),
    }),
    // the first two (one behind each fence) stand on every level; the others from medium or high on
    trees: Object.freeze([
      Object.freeze({ x: 20.5, z: -32.0, height: 6.2, radius: 2.2, seed: 21 }),
      Object.freeze({ x: 35.5, z: -6.5, height: 5.6, radius: 2.0, seed: 23 }),
      Object.freeze({ x: 27.0, z: -30.4, height: 4.8, radius: 1.8, seed: 22 }),
      Object.freeze({ x: 36.0, z: -21.0, height: 4.6, radius: 1.7, seed: 24 }),
    ]),
  }),
});

/**
 * The worn, earthy places of the pasture (STA-033d, rule 42) as ellipses { name, x, z, rx, rz }: in front
 * of every paddock door, at the drinking place of the trough, in front of the open south side of the shelter
 * and inside the gate. They lie on the grass; flat, no obstacle.
 */
export function pastureWornSpots() {
  const a = PASTURE.area;
  const w = PASTURE.worn;
  const spots = [];
  for (let box = 1; box <= BOX_COUNT; box += 1) {
    const d = boxLayout(box).pastureDoor;
    spots.push({
      name: `door.${box}`,
      x: (d.x0 + d.x1) / 2,
      z: a.z1 - w.door.rz,
      rx: w.door.rx,
      rz: w.door.rz,
    });
  }
  const [drink] = pastureDrinkSpots('horse');
  spots.push({
    name: 'trough',
    x: drink.bowl.x,
    z: drink.origin.z,
    rx: w.trough.rx,
    rz: w.trough.rz,
  });
  const sh = PASTURE.shelter;
  spots.push({
    name: 'shelter',
    x: (sh.x0 + sh.x1) / 2,
    // the edge of the patch wobbles by 10 %: the centre lies so far out that it stays in front of the shelter
    z: sh.z1 + w.shelter.rz * 1.1,
    rx: w.shelter.rx,
    rz: w.shelter.rz,
  });
  const g = PASTURE.gate;
  spots.push({
    name: 'gate',
    x: (g.x0 + g.x1) / 2,
    z: a.z0 + w.gate.rz,
    rx: w.gate.rx,
    rz: w.gate.rz,
  });
  return spots.map((spot) => Object.freeze(spot));
}

/**
 * The viewpoint of the pasture: the camera stands outside the north-west corner of the fence, high
 * enough to see all of it, on the line from `target` (the middle of the grass) in `direction`
 * (a unit vector); stable-camera.js `pastureShot` finds the distance at which the whole pasture fits
 * into the view. `fit` are the points that must lie in the picture: the four corners of the grass on
 * the ground and as high as a horse (`headY`).
 */
export const PASTURE_CAMERA = Object.freeze({
  target: Object.freeze({ x: 14.45, y: 0.5, z: -13.95 }),
  direction: Object.freeze(
    (() => {
      const d = [-0.62, 0.3, -0.72];
      const l = Math.hypot(...d);
      return { x: d[0] / l, y: d[1] / l, z: d[2] / l };
    })(),
  ),
  distance: Object.freeze([14, 90]),
  headY: 1.9,
});

/**
 * Where a horse of `size` stands to drink at the place of the trough (`PASTURE.trough.spots`): the head reaches the trough
 * as it reaches the trough of its box (the care pose of the head is made for that), so the origin of
 * horse.object lies as far from the bowl as in the box. `bowl` is the point on the trough that the head
 * reaches, `origin` { x, z, heading } where horse.object stands (the horse faces west, the trough lies
 * to its right).
 */
export function pastureDrinkSpots(size = 'horse') {
  const place = horsePlace(1, size);
  const bowl = boxLayout(1).trough.center;
  const dx = place.x - bowl.x;
  const dz = place.z - bowl.z;
  const t = PASTURE.trough;
  return t.spots.map((offset) =>
    Object.freeze({
      bowl: Object.freeze({ x: t.x + offset, z: t.z }),
      origin: Object.freeze({ x: t.x + offset + dx, z: t.z + dz, heading: place.heading }),
    }),
  );
}

/** The solid things on the grass as x/z rectangles { name, x0, x1, z0, z1 } (the trough and the shelter). */
export function pastureObstacles() {
  const t = PASTURE.trough;
  const sh = PASTURE.shelter;
  return [
    {
      name: 'trough',
      x0: t.x - t.length / 2,
      x1: t.x + t.length / 2,
      z0: t.z - t.depth / 2,
      z1: t.z + t.depth / 2,
    },
    { name: 'shelter', x0: sh.x0, x1: sh.x1, z0: sh.z0, z1: sh.z1 },
  ];
}

/**
 * The places { x, z, heading } (body centres) at which the first `count` horses stand when the test
 * page or the test hook puts them on the pasture: spread over the grass, apart from each other, the
 * trough and the shelter and the fence (pasture-motion.js checks that against the size of a horse).
 */
export function pastureSpawns(count = 8) {
  const all = [
    { x: 5.0, z: -8.0, heading: 0.6 },
    { x: 11.5, z: -7.5, heading: -1.2 },
    { x: 18.0, z: -8.5, heading: 2.2 },
    { x: 24.0, z: -9.0, heading: 1.0 },
    { x: 4.5, z: -19.5, heading: -2.4 },
    { x: 11.5, z: -19.0, heading: 0.2 },
    { x: 17.5, z: -17.5, heading: -0.7 },
    { x: 24.5, z: -15.5, heading: 2.8 },
  ];
  return all.slice(0, Math.max(0, Math.min(count, all.length))).map((p) => Object.freeze(p));
}

/** Does the box `part` ({ min, max }) reach into the ground of the led pairs of the yard? */
export function leadFreeOverlaps(part) {
  if (part.max.y <= 0.02 || part.min.y >= LEAD_FREE.height) return false;
  // a round part (the island, a tree) counts with its disc, not with the corners of its box
  const round = part.kind === 'island' || part.kind === 'tree';
  const inRect = LEAD_FREE.rects.some((r) => {
    if (round) {
      const dx = Math.max(r.x0 - part.x, 0, part.x - r.x1);
      const dz = Math.max(r.z0 - part.z, 0, part.z - r.z1);
      return Math.hypot(dx, dz) <= part.radius;
    }
    return part.min.x <= r.x1 && part.max.x >= r.x0 && part.min.z <= r.z1 && part.max.z >= r.z0;
  });
  if (inRect) return true;
  return LEAD_FREE.rings.some((r) => {
    if (round) {
      const d = Math.hypot(part.x - r.x, part.z - r.z);
      return d - part.radius <= r.r1 && d + part.radius >= r.r0;
    }
    const dx = Math.max(part.min.x - r.x, 0, r.x - part.max.x);
    const dz = Math.max(part.min.z - r.z, 0, r.z - part.max.z);
    const fx = Math.max(Math.abs(part.min.x - r.x), Math.abs(part.max.x - r.x));
    const fz = Math.max(Math.abs(part.min.z - r.z), Math.abs(part.max.z - r.z));
    return Math.hypot(dx, dz) <= r.r1 && Math.hypot(fx, fz) >= r.r0;
  });
}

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
  const pd = L.pastureDoor;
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
    pastureDoor: Object.freeze({
      x0: cx - pd.width / 2,
      x1: cx + pd.width / 2,
      width: pd.width,
      height: pd.height,
      // the leaf is flush with the inside of the wall; it is hinged at the side of the head wall and swings out
      hinge: Object.freeze({ x: cx - pd.width / 2, z: (pd.leafZ0 + pd.leafZ1) / 2 }),
      leaf: Object.freeze({ z0: pd.leafZ0, z1: pd.leafZ1, openRad: pd.openRad }),
    }),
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
/** Height up to which the wash bay walls are tiled (level with the sills of the windows) (from 'medium' up). */
const TILE_HEIGHT = 1.5;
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
/** Colour of the cells of the wash bay walls under 1.5 m on 'low' (sRGB hex; light and bluish). */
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
  const { wallStep, tiled, ridges } = levelRules(level);

  // floor: the box row (under the bedding) and the wash bay stay shell, the aisle is paving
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
  // the paddock door of every box (STA-033a) leaves a gap of its width in the lower wall and in the band
  // (the door is as high as the band); the pieces between the gaps keep the names `rearWall.lower` and
  // `rearWall.band` (the first piece) and count on (`rearWall.lower.1` ...)
  const gaps = Array.from({ length: BOX_COUNT }, (_, i) => {
    const d = boxLayout(i + 1).pastureDoor;
    return [d.x0, d.x1];
  });
  const rearWallPieces = (name, y0, y1) => {
    let from = -WALL;
    [...gaps, [rowEnd, rowEnd]].forEach(([gapFrom, gapTo], i) => {
      add(
        i === 0 ? name : `${name}.${i}`,
        'wood',
        [from, y0, -INNER - WALL],
        [gapFrom, y1, -INNER],
        undefined,
        seenFromBox,
      );
      from = gapTo;
    });
  };
  rearWallPieces('rearWall.lower', 0, f.woodHeight);
  rearWallPieces('rearWall.band', f.woodHeight, BAND_TOP);
  add('rearWall.upper', 'shell', [-WALL, BAND_TOP, -INNER - WALL], [rowEnd, H, -INNER], undefined, {
    grid: { side: 'pz', step: { u: wallStep * 2, v: Infinity } },
    openings: Array.from({ length: BOX_COUNT }, (_, i) => ({
      u0: i * PITCH + BOX_WINDOW.dx0,
      u1: i * PITCH + BOX_WINDOW.dx1,
      v0: BOX_WINDOW.y0,
      v1: BOX_WINDOW.y1,
    })),
  });
  // brick plinth up to 1.2 m, plaster above (the parts keep the name of the plaster part and get
  // the brick part as `<name>.lower`)
  // `side` is the face that is seen from inside: it is cut into cells (baked light); `outside` (if
  // seen at all) is plain, the other faces lie against other walls (budget)
  const plinth = (name, [x0, z0, x1, z1], side, outside) => {
    const gridOf = (extra = {}) => ({
      grid: {
        side,
        step: { u: wallStep * 2, v: Infinity },
        plain: outside ? [outside] : [],
        ...extra,
      },
    });
    add(`${name}.lower`, 'brick', [x0, 0, z0], [x1, BRICK_HEIGHT, z1], undefined, gridOf());
    add(name, 'shell', [x0, BRICK_HEIGHT, z0], [x1, H, z1], undefined, gridOf());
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
  // the wash bay walls: tiles up to 1.5 m from 'medium' up; on 'low' plaster whose cells under
  // 1.5 m are light and bluish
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
  plinth('entrance.west', [-WALL, -INNER - WALL, 0, 0.5], 'px', 'nx');
  plinth('entrance.east', [-WALL, 3.5, 0, L.aisle.z1 + WALL], 'px', 'nx');
  add('entrance.lintel', 'shell', [-WALL, 3.0, 0.5], [0, H, 3.5]);
  // the end wall of box 8 towards the wash bay
  plinth('boxRow.endWall', [rowEnd - WALL, -INNER, rowEnd, 0], 'nx');

  // what is seen through the windows of the aisle wall (the view outside, unlit, 0.4 m behind the
  // wall; the yard outside the entrance is outdoor-plan.js) and the lamps over the aisle (above
  // 3 m). The views of the windows
  // join without a gap (one box pitch each, from the corner of the building to past its end), so a
  // slanted look through a window meets the view of the next one; every second one is mirrored, so
  // the hills go on from one to the next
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
