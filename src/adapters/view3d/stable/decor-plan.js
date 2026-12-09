// Plan of the decoration of the stable (STA-025b): where every extra thing stands, how big it is and
// from which graphics level on it is drawn. Pure: no three.js, no DOM, no state. The building
// numbers (box and aisle sizes, the wash bay, the windows) come from layout.js; what is written
// here as a number are the fixed rules of the design (positions of the things, free spaces of
// the cameras). The shapes of the things are made in decor.js (DECOR_SHAPES).
//
//   decorParts(level)       the static parts of the level as boxes { name, material, min, max,
//                           shape, prio, ... } in the format of stableParts(); `prio` is 'A' (all
//                           levels), 'B' (medium and high) or 'C' (high only); a level lists only
//                           the parts of its own priorities
//   frontDecorParts()       the parts on the left plate of a front (name board, hook, halter and
//                           rope), relative to x0 = 0 (they are an instanced mesh, one per box)
//   HALTER_COLORS           the colour (sRGB hex) of the halter of box 1 .. 8
//   BALE_SIZE, TRIM_WOOD    the size of a bale (x length, y height, z depth) and the colour of the
//                           trim wood (decor.js uses the same values)
//   partViolations(part)    which rules of the free spaces a part breaks (an empty list is good)
//
// Materials: shell, wood, metal, light (unlit), paving, bales (straw texture), glow (additive).
import { STABLE_LEVELS, levelRules } from './stable-levels.js';
import { AISLE_WINDOW, BOX_WINDOW, STABLE_LAYOUT, aisleWindowX, boxLayout } from './layout.js';

const L = STABLE_LAYOUT;
const BOX_COUNT = L.box.count;
const PITCH = L.box.pitch;
const BOXES = Array.from({ length: BOX_COUNT }, (_, i) => i + 1);

/** Level → the priorities that it draws. */
const PRIOS = Object.freeze(
  Object.fromEntries(Object.entries(STABLE_LEVELS).map(([k, v]) => [k, v.priorities])),
);

/** The accent colours of the halters (sRGB), by box number 1 .. 8. */
export const HALTER_COLORS = Object.freeze([
  0xc0453a, 0x3d6fb8, 0x5a9a4a, 0x7c5aa6, 0xd9822b, 0x2aa7a1, 0xe46aa0, 0xe0b83a,
]);

/** The window of the name board on the front plate (x0 + 0.40 .. 0.70, y 1.90 .. 2.12, z < 0.10). */
export const BOARD_WINDOW = Object.freeze({ dx0: 0.4, dx1: 0.7, y0: 1.9, y1: 2.12, zMax: 0.1 });

const DARK_WOOD = 0x4a3426;
/** The colour of the trim wood (sills, rails, rack bars, handles). */
export const TRIM_WOOD = 0x6b4a30;
/** The size of a bale, hay and straw alike (x length, y height, z depth). */
export const BALE_SIZE = Object.freeze({ x: 0.9, y: 0.35, z: 0.45 });
const GRASS = 0x7fae62;

const make = (name, material, min, max, prio, shape, extra = {}) =>
  Object.freeze({
    name,
    material,
    min: Object.freeze({ x: min[0], y: min[1], z: min[2] }),
    max: Object.freeze({ x: max[0], y: max[1], z: max[2] }),
    ...(shape ? { shape } : {}),
    prio,
    ...extra,
  });

/** Sides that are not built: everything except the ones in `seen`. */
const onlySeen = (...seen) =>
  Object.freeze({ hidden: ['px', 'nx', 'py', 'ny', 'pz', 'nz'].filter((s) => !seen.includes(s)) });

/** All parts of the plan, in the order of the prios. */
function allParts() {
  const parts = [];
  const add = (...args) => parts.push(make(...args));

  // --- the windows of the aisle wall: frame, bars, sill (the view outside is in stableParts) -------
  for (let i = 0; i <= BOX_COUNT; i += 1) {
    const [a, b] = aisleWindowX(i);
    const { y0, y1 } = AISLE_WINDOW;
    // the frame goes through the whole wall (to its outer face): no strip of the view outside is
    // seen between the frame and the reveal when a window is looked at on a slant
    const z = [L.aisle.z1 - 0.015, L.aisle.z1 + L.box.wall];
    const wood = (suffix, [x0, yy0, x1, yy1], seen) =>
      add(`window.${i}.${suffix}`, 'wood', [x0, yy0, z[0]], [x1, yy1, z[1]], 'A', 'box', {
        ...onlySeen(...seen),
        color: DARK_WOOD,
      });
    wood('frame.left', [a, y0, a + 0.06, y1], ['nz', 'px']);
    wood('frame.right', [b - 0.06, y0, b, y1], ['nz', 'nx']);
    wood('frame.bottom', [a + 0.06, y0, b - 0.06, y0 + 0.06], ['nz', 'py']);
    wood('frame.top', [a + 0.06, y1 - 0.06, b - 0.06, y1], ['nz', 'ny']);
    const mid = (a + b) / 2;
    wood('mullion', [mid - 0.02, y0 + 0.06, mid + 0.02, y1 - 0.06], ['nz']);
    wood('transom', [a + 0.06, 2.03, b - 0.06, 2.07], ['nz']);
    add(
      `window.${i}.sill`,
      'wood',
      [a - 0.05, 1.45, L.aisle.z1 - 0.05],
      [b + 0.05, 1.5, L.aisle.z1 + 0.06],
      'A',
      'box',
      {
        ...onlySeen('nz', 'py', 'px', 'nx'),
        color: TRIM_WOOD,
      },
    );
  }

  // --- gutter, trim, light band, entrance --------------------------------------------------------
  add('gutter', 'metal', [0.1, 0, 0.2], [L.aisle.x1 - 0.1, 0.004, 0.32], 'A', 'box', {
    ...onlySeen('py'),
    color: 0x565c63,
  });
  // the grate of the gutter (A4): short bars and slots of 0.5 m, laid over the strip (medium and up)
  add('gutterGrate', 'metal', [0.1, 0.004, 0.2], [L.aisle.x1 - 0.1, 0.006, 0.32], 'B', 'grate', {
    ...onlySeen('py'),
    cells: Math.round((L.aisle.x1 - 0.2) / 0.5),
  });
  add('plinthTrim', 'wood', [0, 1.2, 3.97], [L.aisle.x1, 1.26, 4.0], 'A', 'box', {
    ...onlySeen('nz', 'py'),
    color: TRIM_WOOD,
  });
  add('ceilingBand', 'light', [0.3, 3.59, 1.7], [L.aisle.x1 - 0.3, 3.6, 2.3], 'A', 'box', {
    ...onlySeen('ny'),
    color: 0xfff4d6,
  });
  // the yard is outside: its paving does not take the baked light of the building (`unbaked`);
  // round it lies the meadow up to the view outside, so that nothing shows the background
  add('yard.paving', 'paving', [-4.2, -0.1, -1.0], [0, 0, 5.0], 'A', 'box', {
    ...onlySeen('py'),
    color: 0xaeb0b2,
    unbaked: true,
  });
  add('yard.meadow', 'light', [-4.2, -0.12, -4.6], [-0.1, -0.02, 7.0], 'A', 'box', {
    ...onlySeen('py'),
    color: GRASS,
  });
  // and past the corners of the building, north and south of it (no wedge of background there)
  for (const [name, z0, z1] of [
    ['north', -4.6, -L.box.inner - L.box.wall],
    ['south', L.aisle.z1 + L.box.wall, 7.0],
  ]) {
    add(`yard.meadow.${name}`, 'light', [-0.1, -0.12, z0], [3, -0.02, z1], 'A', 'box', {
      ...onlySeen('py'),
      color: GRASS,
    });
  }
  add('entrance.horseshoe', 'metal', [0, 3.1, 1.85], [0.03, 3.35, 2.15], 'A', 'horseshoe', {
    facing: 'px',
  });

  // --- every box: lamp, window in the rear wall ----------------------------------------------------
  for (const b of BOXES) {
    const x0 = boxLayout(b).x0;
    add(`boxLamp.${b}`, 'light', [x0 + 1.55, 2.9, -3.5], [x0 + 1.95, 3.05, -3.4], 'A', 'wallLamp');
    const [a, c] = [x0 + BOX_WINDOW.dx0, x0 + BOX_WINDOW.dx1];
    const { y0: wy0, y1: wy1 } = BOX_WINDOW;
    const frame = (suffix, [xa, ya, xb, yb], seen) =>
      add(`boxWindow.${b}.${suffix}`, 'wood', [xa, ya, -3.5], [xb, yb, -3.47], 'A', 'box', {
        ...onlySeen(...seen),
        color: DARK_WOOD,
      });
    frame('left', [a, wy0, a + 0.05, wy1], ['pz', 'px']);
    frame('right', [c - 0.05, wy0, c, wy1], ['pz', 'nx']);
    frame('bottom', [a + 0.05, wy0, c - 0.05, wy0 + 0.05], ['pz', 'py']);
    frame('top', [a + 0.05, wy1 - 0.05, c - 0.05, wy1], ['pz', 'ny']);
    for (let k = 1; k <= 3; k += 1) {
      const x = a + (k * (c - a)) / 4;
      add(
        `boxWindow.${b}.bar.${k}`,
        'metal',
        [x - 0.01, wy0 + 0.05, -3.5],
        [x + 0.01, wy1 - 0.05, -3.48],
        'A',
        'box',
        {
          ...onlySeen('pz'),
          color: 0x3b4148,
        },
      );
    }
    // the views join without a gap (one box pitch each, the last one longer) and every second one
    // is mirrored: a slanted look through a window meets the hills of the next view. One ridge on
    // every level: the near ridge (below 2.2 m) is never seen through a window that starts at 2.3 m
    // from a camera below it (budget)
    const viewEdge = (k) => k * PITCH + 0.7;
    add(
      `boxWindow.${b}.outlook`,
      'light',
      [viewEdge(b - 1), 1.9, -3.9],
      [b === BOX_COUNT ? viewEdge(b) + 0.7 : viewEdge(b), 3.4, -3.88],
      'A',
      'outlook',
      {
        facing: 'pz',
        ridges: 1,
        ...(b % 2 ? {} : { mirror: true }),
      },
    );
  }

  // --- the aisle wall between the windows ----------------------------------------------------------
  const extinguisher = (g, dx) => {
    const x = gapX(g)[0] + dx;
    add(
      `extinguisher.${g}`,
      'metal',
      [x - 0.055, 0.9, 3.86],
      [x + 0.055, 1.4, 3.97], // stops in front of the plinth trim (z 3.97 .. 4.0)
      'A',
      'extinguisher',
    );
  };
  extinguisher(0, 0.3);
  add('noticeBoard.0', 'metal', [3.5, 1.45, 3.975], [4.4, 2.05, 4.0], 'A', 'noticeBoard', {
    facing: 'nz',
  });
  for (const g of [2, 5]) {
    const [x0] = gapX(g);
    add(
      `halterRack.${g}`,
      'metal',
      [x0 + 0.8, 0.8, 3.87],
      [x0 + 1.8, 1.52, 4.0],
      'A',
      'halterRack',
      {
        facing: 'nz',
        seed: g,
      },
    );
  }
  add(
    'toolRack.4',
    'metal',
    [gapX(4)[0] + 0.8, 0.6, 3.9],
    [gapX(4)[0] + 1.8, 1.68, 4.0],
    'A',
    'toolRack',
    {
      facing: 'nz',
    },
  );
  for (const g of [3, 6]) {
    const c = (gapX(g)[0] + gapX(g)[1]) / 2;
    add(`horseshoe.${g}`, 'metal', [c - 0.1, 1.9, 3.96], [c + 0.1, 2.12, 4.0], 'A', 'horseshoe', {
      facing: 'nz',
    });
  }
  extinguisher(7, 1.6); // at the far end of the gap: the red does not pull the eye from the horse

  // --- the wash bay -------------------------------------------------------------------------------
  const xe = L.washBay.x1;
  add('washBay.ring.side', 'metal', [xe - 0.5, 1.6, 0], [xe - 0.3, 1.8, 0.06], 'A', 'ringZ');
  add('washBay.ring.aisle', 'metal', [xe - 0.5, 1.6, 3.94], [xe - 0.3, 1.8, 4.0], 'A', 'ringZ');
  add('washBay.shelf', 'metal', [xe - 0.25, 1.3, 0.3], [xe, 1.58, 1.1], 'A', 'shelf', {
    facing: 'nx',
  });
  add('washBay.bucket', 'metal', [xe - 0.4, 0, 0.2], [xe - 0.1, 0.27, 0.5], 'A', 'bucket', {
    color: 0x2f7fd0,
  });

  // --- the yard (prio B) --------------------------------------------------------------------------
  const stack = [
    // [layer, side, kind]; side 0 is the far side of the stack (z small)
    [0, 0, 'straw'],
    [0, 1, 'straw'],
    [1, 0, 'straw'],
    [1, 1, 'hay'],
    [2, 0, 'hay'],
    [2, 1, 'straw'],
  ];
  stack.forEach(([layer, side, kind], k) => {
    const x = -2.05 + (layer === 1 ? 0.07 : 0) - (layer === 2 ? 0.04 : 0);
    const z = 2.65 + side * BALE_SIZE.z;
    add(
      `bale.${k}`,
      'bales',
      [x, layer * BALE_SIZE.y, z],
      [x + BALE_SIZE.x, (layer + 1) * BALE_SIZE.y, z + BALE_SIZE.z],
      'B',
      kind === 'hay' ? 'hayBale' : 'strawBale',
    );
  });
  // it stands with its length along z, so that the entrance camera sees the wheel at its side, far
  // out at the west of the yard: no close view of a box reaches it (it would look like an offer to
  // muck out, which is a later game action)
  add('wheelbarrow', 'metal', [-3.8, 0, -0.1], [-3.2, 0.6, 1.1], 'B', 'wheelbarrow');
  add('planter.0', 'metal', [-0.95, 0, 0.6], [-0.45, 0.55, 1.05], 'B', 'planter', { seed: 0 });
  add('planter.1', 'metal', [-0.95, 0, 2.95], [-0.45, 0.55, 3.4], 'B', 'planter', { seed: 1 });
  // light on the floor under the lamps and inside the entrance, and a halo at every lamp
  for (let i = 0; i < BOX_COUNT + 1; i += 2) {
    const c = 1.75 + i * PITCH;
    // no warm spot on the floor of the wash bay: the wet floor there must stay dark
    if (c + 0.9 < L.washBay.x0) {
      add(`glow.floor.${i}`, 'glow', [c - 0.9, 0.01, 1.1], [c + 0.9, 0.011, 2.9], 'B', 'glowSpot', {
        ...onlySeen('py'),
      });
    }
    add(`glow.halo.${i}`, 'glow', [c - 0.6, 3.06, 1.4], [c + 0.6, 3.07, 2.6], 'B', 'glowSpot', {
      ...onlySeen('ny'),
    });
  }
  add('glow.entrance', 'glow', [0.05, 0.01, 1.0], [0.8, 0.011, 3.0], 'B', 'glowSpot', {
    ...onlySeen('py'),
  });
  // trees and hedges in the view outside
  for (let i = 0; i <= BOX_COUNT; i += 1) {
    const [a, b] = aisleWindowX(i);
    // neighbouring windows show different trees: another place, height and crown (the hills
    // behind them are mirrored, the trees are not the same one mirrored)
    const tx = a + 0.2 + ((i * 3) % 5) * 0.2;
    add(
      `tree.${i}`,
      'light',
      [tx - 0.3, 0.95, 4.3],
      [tx + 0.3, 2.2 + ((i * 5) % 4) * 0.12, 4.4],
      'B',
      'tree',
      {
        facing: 'nz',
        seed: i * 5 + 2,
      },
    );
    if (i % 2 === 0) {
      add(`hedge.${i}`, 'light', [a - 0.5, 0.9, 4.3], [b + 0.5, 1.3, 4.4], 'B', 'hedge', {
        facing: 'nz',
      });
    }
  }
  for (let k = 0; k < 3; k += 1) {
    const z = -1 + k * 3.5;
    add(
      `entrance.tree.${k}`,
      'light',
      [-4.18, 0.4, z - 0.9],
      [-4.0, 2.9 + k * 0.25, z + 0.9],
      'B',
      'tree',
      {
        facing: 'px',
        seed: 9 + k,
        crowns: 3,
      },
    );
  }

  // --- only on the high level (prio C) -------------------------------------------------------------
  add('cat', 'metal', [-1.95, 1.05, 2.72], [-1.3, 1.3, 3.2], 'C', 'cat');
  add('swallowNest', 'metal', [3.5, 3.0, 3.86], [3.9, 3.3, 4.0], 'C', 'nest');
  for (const b of BOXES) {
    const x0 = boxLayout(b).x0;
    add(`straws.${b}`, 'metal', [x0 + 1.2, 0.006, 0.45], [x0 + 2.0, 0.007, 1.1], 'C', 'strawBits', {
      ...onlySeen('py'),
      seed: b,
    });
  }
  return parts;
}

/** The gap of the aisle wall between window g and window g + 1, relative to 3.6 m * g. */
const AISLE_GAP = Object.freeze({ x0: aisleWindowX(0)[1], x1: aisleWindowX(1)[0] });
const gapX = (g) => [AISLE_GAP.x0 + g * PITCH, AISLE_GAP.x1 + g * PITCH];

const PLAN = Object.freeze(allParts());

/** A part as the level draws it: on low the racks carry fewer halters, the bucket fewer sides and the extinguisher has no lever (budget). */
function levelPart(part, level) {
  const rules = levelRules(level);
  if (part.shape === 'halterRack') return Object.freeze({ ...part, halters: rules.halters });
  if (part.shape === 'bucket') return Object.freeze({ ...part, sides: rules.bucketSides });
  if (part.shape === 'extinguisher') {
    return Object.freeze({ ...part, lever: rules.extinguisherLever });
  }
  return part;
}

/** The parts of each level. */
const LEVEL_PLANS = Object.freeze(
  Object.fromEntries(
    Object.keys(PRIOS).map((level) => [
      level,
      Object.freeze(
        PLAN.filter((p) => PRIOS[level].includes(p.prio)).map((p) => levelPart(p, level)),
      ),
    ]),
  ),
);

/** The static parts of a level (see the header). */
export function decorParts(level = 'low') {
  return LEVEL_PLANS[PRIOS[level] ? level : 'low'];
}

// --- the front --------------------------------------------------------------------------------------

/**
 * Where the board and the hook sit on the left plate (relative to x0): the board is centred on the
 * sign anchor of boxLayout(); `z` is the plane the piece starts at (the front of the plate).
 */
export const FRONT_ANCHORS = Object.freeze({
  board: Object.freeze({ x: 0.575, y: 2.0, z: 0.07 }),
  hook: Object.freeze({ x: 0.85, y: 1.1, z: 0.06 }),
});

/**
 * The things on the left plate of a front, relative to x0 = 0 (instanced, one per box, they fade
 * with the front): the name board, the hook and the halter with its rope. Boards carry no writing.
 * The boxes are the real extents of the geometry of decor.js (a test holds every vertex in a box).
 *
 * @internal The scene builds the same things in createFrontDecor (decor.js); this list is the plan
 * that the tests and the check page of the stable (horse/care-check.js) read.
 */
export function frontDecorParts() {
  const { board, hook } = FRONT_ANCHORS;
  return Object.freeze([
    make(
      'nameBoard',
      'metal',
      [board.x - 0.12, board.y - 0.08, board.z - 0.01],
      [board.x + 0.12, board.y + 0.106, board.z + 0.011],
      'A',
      'nameBoard',
    ),
    make(
      'hook',
      'metal',
      [hook.x - 0.02, hook.y - 0.02, hook.z],
      [hook.x + 0.02, hook.y + 0.02, hook.z + 0.05],
      'A',
      'hook',
    ),
    make(
      'halter',
      'metal',
      [hook.x - 0.146, hook.y - 0.586, hook.z],
      [hook.x + 0.146, hook.y + 0.02, hook.z + 0.0741],
      'A',
      'halter',
    ),
  ]);
}

// --- rules of the free spaces ----------------------------------------------------------------------

const overlaps = (p, r) =>
  p.min.x <= r.max.x &&
  p.max.x >= r.min.x &&
  p.min.y <= r.max.y &&
  p.max.y >= r.min.y &&
  p.min.z <= r.max.z &&
  p.max.z >= r.min.z;

const region = (x0, x1, y0, y1, z0, z1) => ({
  min: { x: x0, y: y0, z: z0 },
  max: { x: x1, y: y1, z: z1 },
});

/** The free aisle (inclusive bounds): only flat spots under 2 cm and parts over 2.6 m may be in it. */
const FREE_AISLE = Object.freeze(region(0.05, L.aisle.x1 - 0.05, 0.02, 2.6, 0.15, 3.85));
/** In front of the door of a box stand the cameras of the close view (relative to x0). */
const CAMERA_ZONE = Object.freeze({ dx0: 1.15, dx1: 2.35 });
/** The head space of a box, relative to x0. */
const HEAD_SPACE = Object.freeze(region(0, 1.3, 0.5, 2.2, -3.5, -1.6));
/** Free space of the wash bay: the horse, and the jet of water. */
const WASH_FREE = Object.freeze([
  region(29.1, 32.5, 0, 3.0, 1.5, 2.5),
  region(29.5, 32.3, 0.8, 1.6, 2.3, 3.8),
]);
/** The free ways of the yard: the path of the arrival and the opening of the entrance. */
export const YARD_FREE = Object.freeze([
  region(-2.5, 0, 0, 3, 1.4, 2.6),
  region(-0.1, 0.1, 0, 3, 0.5, 3.5),
]);

const EPS = 1e-9;

/**
 * Which rules of the free spaces a static part breaks (names; an empty list is good):
 * 'aisle'  it reaches into the free aisle (flat spots under 2 cm and parts over 2.6 m are fine)
 * 'wall'   on the aisle wall: deeper than 0.15 m; deeper than 0.05 m before the cameras of a box or
 *          anywhere but between two windows
 * 'box'    in a box: on the floor, in the head space, or a wall part that is neither flush (<= 3 cm)
 *          nor over 2.4 m
 * 'front'  at the fronts of the boxes (z 0 .. 0.15): only on the left plate (x0 .. x0 + 1.15),
 *          at most 0.15 m deep, and in the grid band 1.2 .. 2.2 m only the name board
 * 'wash'   in the space of the horse or of the jet of the wash bay (flat things excepted)
 * 'yard'   on the arrival path of the yard or in the entrance opening (flat things excepted)
 */
export function partViolations(part) {
  const out = [];
  if (overlaps(part, FREE_AISLE)) out.push('aisle');

  const onAisleWall =
    part.min.z >= 3.85 - EPS && part.max.z <= L.aisle.z1 + 0.1 && part.max.x <= L.aisle.x1;
  if (onAisleWall && part.min.y < 2.6) {
    const depth = L.aisle.z1 - part.min.z;
    const inCameraZone = BOXES.some((b) => {
      const x0 = boxLayout(b).x0;
      return part.max.x > x0 + CAMERA_ZONE.dx0 && part.min.x < x0 + CAMERA_ZONE.dx1;
    });
    const betweenWindows = BOXES.some((_, g) => {
      const [a, b] = gapX(g);
      return part.min.x >= a - EPS && part.max.x <= b + EPS;
    });
    if (depth > 0.15 + EPS) out.push('wall');
    else if (depth > 0.05 + EPS && (inCameraZone || !betweenWindows)) out.push('wall');
  }

  const inBox =
    part.min.z >= -L.box.depth - EPS &&
    part.max.z <= 0 &&
    part.min.x >= -0.1 &&
    part.max.x <= L.aisle.x1;
  if (inBox) {
    const x0 = Math.floor((part.min.x + EPS) / PITCH) * PITCH;
    const head = HEAD_SPACE;
    const headAt = region(
      x0 + head.min.x,
      x0 + head.max.x,
      head.min.y,
      head.max.y,
      head.min.z,
      head.max.z,
    );
    if (overlaps(part, headAt)) out.push('box');
    if (part.min.y < 0.02) out.push('box');
    const standOff = part.max.z + L.box.depth; // how far the part stands out of the rear wall
    if (standOff > 0.03 + EPS && part.min.y < 2.4 - EPS) out.push('box');
  }
  const flat = part.max.y <= 0.02; // paving and spots of light on the floor are no obstacle
  const atFronts =
    !flat && part.max.z > 0 && part.min.z < 0.15 && part.max.x > -0.1 && part.min.x < L.aisle.x1;
  if (atFronts) {
    const plate = BOXES.some((b) => {
      const x0 = boxLayout(b).x0;
      return part.min.x >= x0 - EPS && part.max.x <= x0 + 1.15 + EPS;
    });
    const inBand = part.min.y < 2.2 && part.max.y > 1.2;
    const w = BOARD_WINDOW;
    const asBoard = BOXES.some((b) => {
      const x0 = boxLayout(b).x0;
      return (
        part.min.x >= x0 + w.dx0 - EPS &&
        part.max.x <= x0 + w.dx1 + EPS &&
        part.min.y >= w.y0 - EPS &&
        part.max.y <= w.y1 + EPS &&
        part.max.z < w.zMax
      );
    });
    if (!plate || part.max.z > 0.15 + EPS || (inBand && !asBoard)) out.push('front');
  }
  if (!flat && WASH_FREE.some((r) => overlaps(part, r))) out.push('wash');
  if (!flat && YARD_FREE.some((r) => overlaps(part, r))) out.push('yard');
  return out;
}
