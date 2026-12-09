// The things of the decoration of the stable (STA-025b), made at run time (nothing is loaded): the
// reusable building blocks, the shapes of the parts of decor-plan.js, the instanced decoration of
// the fronts and the drifting dust. Positions and sizes come from decor-plan.js and layout.js.
//
//   Building blocks (one function each; the geometry has `position`, `normal`, `color`, no state,
//   free it with `geometry.dispose()`; the origin is named at each one):
//     halterGeometry()          halter on its hook with a rope: origin = the tip of the hook, hanging
//                               down (-Y), front side +Z; `aTintMask` is 1 on the strap and the rope
//     signBoardGeometry()       name board 0.24 x 0.16 x 0.02: origin = its centre, front +Z; it has a
//                               horseshoe on top and no writing
//     bucketGeometry(color, sides)  bucket Ø 0.30 / 0.22 m, 0.27 m high, 12 sides (8 on low): origin = the middle of the bottom
//     hayBaleGeometry()         bale 0.9 x 0.35 x 0.45 (x, y, z): origin = the middle of the bottom
//     strawBaleGeometry()       the same in the colour of straw
//     wheelbarrowGeometry()     wheelbarrow 1.2 x 0.6 x 0.6, long along X: origin = the middle of the
//                               ground below it
//   DECOR_SHAPES                shape name -> (part) => geometry inside the box of the part (see
//                               buildPartGeometries in props.js)
//   createFrontDecor(materials) { mesh, apply(box, reveal) }: name board, hook and halter on the left
//                               plate of every front (one instanced mesh, 'stable-front-decor')
//   createDust(pointMaterial)   { points, update(dt) }: dust in the light of the entrance
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { BALE_SIZE, FRONT_ANCHORS, HALTER_COLORS, TRIM_WOOD } from './decor-plan.js';
import { STABLE_LAYOUT, boxLayout } from './layout.js';
import { COLORS, NULL_MATRIX, compose, NORMALS, faceQuad, instanced, tintToward } from './props.js';
import { createRng } from '../textures.js';

/** Seed of the random numbers of the decoration (apart from the scene: nothing there moves). */
export const DECOR_SEED = 0xdec0;

const BOX_COUNT = STABLE_LAYOUT.box.count;
const tmp = new THREE.Color();

/** A colour of the builder: a hex number (sRGB) or `{ rgb: [r, g, b] }` (linear). */
const linear = (c) => (typeof c === 'number' ? tmp.set(c).toArray() : c.rgb);

const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const cross = (a, b) => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

const OUT = NORMALS;

/** Collects flat triangles with colours (and a tint mask) and makes a geometry of them. */
function createBuilder() {
  const position = [];
  const normal = [];
  const color = [];
  const mask = [];
  /** A triangle; `facing` is the direction the front side must point to (flips the winding). */
  function tri(a, b, c, colors, facing, m = 0) {
    const n = cross(sub(b, a), sub(c, a));
    const length = Math.hypot(...n);
    if (length < 1e-12) return;
    const flip = Boolean(facing) && dot(n, facing) < 0;
    const unit = n.map((v) => (flip ? -v : v) / length);
    const points = [a, b, c];
    const list = Array.isArray(colors) ? colors : [colors, colors, colors];
    for (const k of flip ? [0, 2, 1] : [0, 1, 2]) {
      position.push(...points[k]);
      normal.push(...unit);
      color.push(...linear(list[k]));
      mask.push(m);
    }
  }
  /** A quad a, b, c, d (in order around it); colours: one, or one for each corner. */
  function quad(a, b, c, d, colors, facing, m = 0) {
    const list = Array.isArray(colors) ? colors : [colors, colors, colors, colors];
    tri(a, b, c, [list[0], list[1], list[2]], facing, m);
    tri(a, c, d, [list[0], list[2], list[3]], facing, m);
  }
  /**
   * A rectangle [u0, v0, u1, v1] in a plane at `level`: axis 'y' (u = x, v = z) or axis 'z'
   * (u = x, v = y).
   */
  function rect(axis, level, [u0, v0, u1, v1], colors, facing) {
    const at = (u, v) => (axis === 'y' ? [u, level, v] : [u, v, level]);
    quad(at(u0, v0), at(u1, v0), at(u1, v1), at(u0, v1), colors, facing);
  }
  /** The ring between an outer and an inner rectangle (four strips), see `rect`. */
  function frame(axis, level, outer, inner, colors, facing) {
    const [ou0, ov0, ou1, ov1] = outer;
    const [iu0, iv0, iu1, iv1] = inner;
    rect(axis, level, [ou0, ov0, ou1, iv0], colors, facing);
    rect(axis, level, [ou0, iv1, ou1, ov1], colors, facing);
    rect(axis, level, [ou0, iv0, iu0, iv1], colors, facing);
    rect(axis, level, [iu1, iv0, ou1, iv1], colors, facing);
  }
  /** A box with the sides left out that are in `hidden`; `colors` is one colour or { side: colour }. */
  function box(min, max, colors, { hidden = [], mask: m = 0 } = {}) {
    for (const side of ['px', 'nx', 'py', 'ny', 'pz', 'nz']) {
      if (hidden.includes(side)) continue;
      const [a, b, c, d] = faceQuad(
        side,
        { x: min[0], y: min[1], z: min[2] },
        { x: max[0], y: max[1], z: max[2] },
      );
      const own =
        typeof colors === 'object' && !('rgb' in colors) ? (colors[side] ?? colors.all) : colors;
      quad(a, b, c, d, own, OUT[side], m);
    }
  }
  /**
   * A frustum along Y from y0 (radius r0) to y1 (radius r1) with `sides` sides. `caps` is 'top',
   * 'bottom' or 'both'; `inward` makes the wall face the axis (the inside of a vessel).
   */
  function frustum(
    cx,
    cz,
    y0,
    y1,
    r0,
    r1,
    sides,
    colors,
    { caps = 'none', inward = false, m = 0, rotate = 0 } = {},
  ) {
    const at = (i, r, y) => {
      const a = rotate + (i / sides) * Math.PI * 2;
      return [cx + Math.cos(a) * r, y, cz + Math.sin(a) * r];
    };
    const [wall, capTop, capBottom] = Array.isArray(colors) ? colors : [colors, colors, colors];
    for (let i = 0; i < sides; i += 1) {
      const mid = rotate + ((i + 0.5) / sides) * Math.PI * 2;
      const facing = [Math.cos(mid) * (inward ? -1 : 1), 0, Math.sin(mid) * (inward ? -1 : 1)];
      quad(at(i, r0, y0), at(i + 1, r0, y0), at(i + 1, r1, y1), at(i, r1, y1), wall, facing, m);
      if (caps === 'top' || caps === 'both') {
        tri([cx, y1, cz], at(i, r1, y1), at(i + 1, r1, y1), capTop, OUT.py, m);
      }
      if (caps === 'bottom' || caps === 'both') {
        tri([cx, y0, cz], at(i, r0, y0), at(i + 1, r0, y0), capBottom, OUT.ny, m);
      }
    }
  }
  function build() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(position), 3));
    g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(normal), 3));
    g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(color), 3));
    g.userData.mask = new Float32Array(mask);
    return g;
  }
  return { tri, quad, rect, frame, box, frustum, build };
}

/** A builder geometry with the mask as the vertex attribute `aTintMask` (for the front decoration). */
const withMask = (g) => {
  g.setAttribute('aTintMask', new THREE.BufferAttribute(g.userData.mask, 1));
  return g;
};
const plain = (g) => {
  delete g.userData.mask;
  return g;
};

// --- building blocks ------------------------------------------------------------------------------

const LEATHER = 0xffffff; // the strap and the rope are white: aTint gives them the colour of the box
const STEEL = 0x8d949b;

/**
 * Halter with rope (see the header): a rounded crown loop over the hook, two cheek straps, a noseband
 * that hangs a little skewed, a throat strap that dangles diagonally, small D-rings at the corners and
 * a rope that ends in a loop. The straps are 4 cm wide and lie in three layers (z 0.056 .. 0.074), so
 * the halter has some depth.
 */
export function halterGeometry() {
  const b = createBuilder();
  const front = OUT.pz;
  b.box([-0.02, -0.02, 0], [0.02, 0.02, 0.05], STEEL, { hidden: ['nz', 'ny'] });
  /** A strap from p to q (x, y) of width w in the layer z; it overlaps its neighbours by `more` at both ends. */
  const strap = (p, q, w, z, color, m = 1, more = 0.012) => {
    const [dx, dy] = [q[0] - p[0], q[1] - p[1]];
    const len = Math.hypot(dx, dy);
    const [ux, uy] = [dx / len, dy / len];
    const [nx, ny] = [(-uy * w) / 2, (ux * w) / 2];
    const a = [p[0] - ux * more, p[1] - uy * more];
    const c = [q[0] + ux * more, q[1] + uy * more];
    b.quad(
      [a[0] + nx, a[1] + ny, z],
      [a[0] - nx, a[1] - ny, z],
      [c[0] - nx, c[1] - ny, z],
      [c[0] + nx, c[1] + ny, z],
      color,
      front,
      m,
    );
  };
  const ring = (x, y, z) => {
    const r = 0.02;
    b.quad([x - r, y, z], [x, y - r, z], [x + r, y, z], [x, y + r, z], STEEL, front, 0);
  };
  const [zc, zt, zn] = [0.056, 0.062, 0.07];
  // the crown loop over the hook: round, not a gable
  const crown = [
    [-0.12, -0.16],
    [-0.075, -0.045],
    [0, -0.008],
    [0.075, -0.045],
    [0.12, -0.16],
  ];
  for (let i = 0; i < crown.length - 1; i += 1) strap(crown[i], crown[i + 1], 0.045, zc, LEATHER);
  // the cheek straps down to the noseband
  strap([-0.12, -0.16], [-0.115, -0.31], 0.045, zc, LEATHER);
  strap([0.12, -0.16], [0.115, -0.31], 0.045, zc, LEATHER);
  // the noseband: the upper and the lower strap hang a little skewed
  strap([-0.115, -0.26], [0.115, -0.285], 0.04, zn, LEATHER);
  strap([-0.1, -0.325], [0.1, -0.345], 0.036, zn, LEATHER);
  // the throat strap dangles diagonally from the right cheek
  strap([0.115, -0.13], [0.03, -0.235], 0.03, zt, LEATHER);
  // D-rings where the straps meet, and the ring under the chin
  ring(-0.118, -0.272, zn + 0.004);
  ring(0.118, -0.292, zn + 0.004);
  ring(0, -0.352, zn + 0.004);
  // the rope hangs in a small loop
  const rope = [
    [0, -0.352],
    [0.015, -0.46],
    [0.07, -0.52],
    [0.03, -0.575],
  ];
  for (let i = 0; i < rope.length - 1; i += 1)
    strap(rope[i], rope[i + 1], 0.02, zn, LEATHER, 1, 0.006);
  return withMask(b.build());
}

/** Name board 0.24 x 0.16 x 0.02 with a light border, a dark middle and a horseshoe on top; no writing. */
export function signBoardGeometry() {
  const b = createBuilder();
  const [w, h, t] = [0.24, 0.16, 0.02];
  const [x, y, zf] = [w / 2, h / 2, t / 2];
  const dark = 0x5b3c25;
  const light = 0xd9b98a;
  b.box([-x, -y, -zf], [x, y, zf], dark, { hidden: ['nz', 'pz'] });
  const border = 0.022;
  const f = zf + 0.0005;
  b.frame(
    'z',
    f,
    [-x, -y, x, y],
    [-x + border, -y + border, x - border, y - border],
    light,
    OUT.pz,
  );
  b.rect('z', f, [-x + border, -y + border, x - border, y - border], 0x7a5434, OUT.pz);
  // a small horseshoe (opening up) on the top edge of the board: two legs and a bar
  const r = 0.02;
  const base = y + 0.005;
  const shoe = 0xc9ced3;
  b.rect('z', f, [-r - 0.006, base, -r + 0.006, base + r], shoe, OUT.pz);
  b.rect('z', f, [r - 0.006, base, r + 0.006, base + r], shoe, OUT.pz);
  b.rect('z', f, [-r - 0.006, base, r + 0.006, base + 0.008], shoe, OUT.pz);
  return plain(b.build());
}

/** Bucket Ø 0.30 m on top and 0.22 m below, 0.27 m high, 12 sides, a dark floor inside. */
export function bucketGeometry(color = 0x2f7fd0, sides = 12) {
  const b = createBuilder();
  const [rTop, rBottom, height] = [0.15, 0.11, 0.27];
  const inner = new THREE.Color(color).multiplyScalar(0.55).getHex();
  b.frustum(0, 0, 0, height, rBottom, rTop, sides, color, {});
  b.frustum(0, 0, 0.02, height - 0.002, rBottom - 0.008, rTop - 0.008, sides, inner, {
    inward: true,
  });
  b.frustum(0, 0, 0.02, 0.0201, rBottom - 0.008, rBottom - 0.008, sides, [inner, inner, 0x16365e], {
    caps: 'top',
  });
  return plain(b.build());
}

const BALE = BALE_SIZE;
const STRAP = 0x6b5a3a;

function baleGeometry(base) {
  const b = createBuilder();
  const [hx, hz] = [BALE.x / 2, BALE.z / 2];
  const e = 0.004;
  // the body is e smaller than the bale on top and in depth: the straps lie on it and end at the bale size
  b.box([-hx, 0, -hz + e], [hx, BALE.y - e, hz - e], { rgb: base }, { hidden: ['ny'] });
  // two straps around the bale: over the top and down the two long sides
  for (const x of [-0.27, 0.27]) {
    const w = 0.012;
    b.quad(
      [x - w, BALE.y, -hz],
      [x + w, BALE.y, -hz],
      [x + w, BALE.y, hz],
      [x - w, BALE.y, hz],
      STRAP,
      OUT.py,
    );
    b.quad([x - w, 0, hz], [x + w, 0, hz], [x + w, BALE.y, hz], [x - w, BALE.y, hz], STRAP, OUT.pz);
    b.quad(
      [x - w, 0, -hz],
      [x + w, 0, -hz],
      [x + w, BALE.y, -hz],
      [x - w, BALE.y, -hz],
      STRAP,
      OUT.nz,
    );
  }
  return plain(b.build());
}

/** Bale of hay (greener than straw), 0.9 x 0.35 x 0.45 m (x, y, z), lying. */
export const hayBaleGeometry = () => baleGeometry(tintToward('stable-straw', COLORS.hay));
/** Bale of straw, 0.9 x 0.35 x 0.45 m (x, y, z), lying. */
export const strawBaleGeometry = () => baleGeometry(tintToward('stable-straw', COLORS.straw));

/** Wheelbarrow 1.2 x 0.6 x 0.6 m, long along X (the handles at +X), with a tub, a wheel and legs. */
export function wheelbarrowGeometry() {
  const b = createBuilder();
  const tub = 0xc84b3a;
  const inside = 0x8f3226;
  const frame = 0x3b4148;
  // the tub: a bowl that is wider at the top
  const bottom = { x0: -0.2, x1: 0.34, y: 0.27, z: 0.18 };
  const top = { x0: -0.26, x1: 0.46, y: 0.53, z: 0.3 };
  const corner = (r, sx, sz) => [sx < 0 ? r.x0 : r.x1, r.y, sz * r.z];
  const ring = [
    [-1, -1],
    [1, -1],
    [1, 1],
    [-1, 1],
  ];
  for (let i = 0; i < 4; i += 1) {
    const [s0, s1] = [ring[i], ring[(i + 1) % 4]];
    const wall = [
      corner(bottom, ...s0),
      corner(bottom, ...s1),
      corner(top, ...s1),
      corner(top, ...s0),
    ];
    const mid = [0, 0, 0].map((_, k) => wall.reduce((s, p) => s + p[k], 0) / 4);
    const out = [mid[0] - (bottom.x0 + bottom.x1) / 2, 0, mid[2]];
    b.quad(...wall, tub, out);
    b.quad(
      ...wall,
      inside,
      out.map((v) => -v),
    );
  }
  b.quad(
    corner(bottom, -1, -1),
    corner(bottom, 1, -1),
    corner(bottom, 1, 1),
    corner(bottom, -1, 1),
    tub,
    OUT.ny,
  );
  b.quad(
    corner(bottom, -1, -1),
    corner(bottom, 1, -1),
    corner(bottom, 1, 1),
    corner(bottom, -1, 1),
    inside,
    OUT.py,
  );
  // two rails run from the axle under the tub out to the handles, and two legs stand under them
  for (const z of [-0.2, 0.2]) {
    b.box([-0.4, 0.22, z - 0.02], [0.6, 0.27, z + 0.02], frame, { hidden: ['nx'] });
    b.box([0.38, 0, z - 0.02], [0.42, 0.22, z + 0.02], frame, { hidden: ['ny'] });
  }
  // the wheel in front: a short drum on the axle
  const wheel = createBuilder();
  wheel.frustum(0, 0, -0.04, 0.04, 0.2, 0.2, 8, [0x2b2f33, 0x4a4f55, 0x4a4f55], { caps: 'both' });
  const wg = wheel.build();
  wg.rotateX(Math.PI / 2);
  wg.translate(-0.4, 0.2, 0);
  const body = b.build();
  const merged = mergeGeometries([body, wg].map(plain), false);
  body.dispose();
  wg.dispose();
  return merged;
}

// --- shapes of the parts ---------------------------------------------------------------------------

/** Where a flat part is seen from: a map (u, v, depth) → point, depth from the far to the near side. */
function planeOf(part) {
  const { min, max } = part;
  switch (part.facing ?? 'nz') {
    case 'pz':
      return {
        u: [min.x, max.x],
        v: [min.y, max.y],
        thickness: max.z - min.z,
        at: (u, v, d) => [u, v, min.z + d],
        out: OUT.pz,
      };
    case 'px':
      return {
        u: [min.z, max.z],
        v: [min.y, max.y],
        thickness: max.x - min.x,
        at: (u, v, d) => [min.x + d, v, u],
        out: OUT.px,
      };
    case 'nx':
      return {
        u: [min.z, max.z],
        v: [min.y, max.y],
        thickness: max.x - min.x,
        at: (u, v, d) => [max.x - d, v, u],
        out: OUT.nx,
      };
    default:
      return {
        u: [min.x, max.x],
        v: [min.y, max.y],
        thickness: max.z - min.z,
        at: (u, v, d) => [u, v, max.z - d],
        out: OUT.nz,
      };
  }
}

const seeded = (part) => createRng(DECOR_SEED + (part.seed ?? 0) * 7919);

/** A polygon in a plane (fan from the first point). */
function polygon(builder, plane, points, d, colors) {
  const p = points.map(([u, v]) => plane.at(u, v, d));
  for (let i = 1; i + 1 < p.length; i += 1) {
    builder.tri(p[0], p[i], p[i + 1], [colors[0], colors[i], colors[i + 1]], plane.out);
  }
}

/**
 * The view outside: a sky that gets lighter to the horizon and two ridges of hills (one on 'low':
 * `part.ridges`). `part.horizon` is the height the hills are drawn for (default: the whole box);
 * `part.mirror` draws the hills from the other end, so that two views side by side join.
 */
function outlookShape(part) {
  const b = createBuilder();
  const plane = planeOf(part);
  const [u0, u1] = plane.u;
  const [v0, v1] = plane.v;
  const t = plane.thickness;
  const height = part.horizon ?? v1 - v0; // the hills stand at the height of `horizon`
  const skyTop = 0xa6d3ee;
  const skyLow = 0xeaf4f2;
  polygon(
    b,
    plane,
    [
      [u0, v0],
      [u1, v0],
      [u1, v1],
      [u0, v1],
    ],
    t * 0.3,
    [skyLow, skyLow, skyTop, skyTop],
  );
  const span = u1 - u0;
  // a ridge: the foot line and then the tops from right to left (a polygon in the plane)
  const ridge = (tops, depth, foot, crest) => {
    const pts = [
      [u0, v0],
      [u1, v0],
    ];
    const colors = [foot, foot];
    const placed = tops
      .map(([at, h]) => [part.mirror ? 1 - at : at, h])
      .sort((a, b) => b[0] - a[0]);
    for (const [at, h] of placed) {
      pts.push([u0 + at * span, v0 + h * height]);
      colors.push(crest);
    }
    polygon(b, plane, pts, depth, colors);
  };
  ridge(
    [
      [0, 0.3],
      [0.35, 0.38],
      [0.7, 0.3],
      [1, 0.34],
    ],
    t * 0.6,
    0xa9c98a,
    0xbcd79c,
  );
  // the near ridge of hills is left out on 'low' (`ridges` 1: budget)
  if ((part.ridges ?? 2) > 1) {
    ridge(
      [
        [0, 0.16],
        [0.3, 0.1],
        [0.62, 0.18],
        [1, 0.12],
      ],
      t,
      0x86b66a,
      0x92c074,
    );
  }
  return plain(b.build());
}

const shade = (hex, k) => new THREE.Color(hex).multiplyScalar(k).getHex();

/**
 * A tree in front of the view: a short, thick trunk that reaches down to the foot of its part and a
 * round, irregular crown of three overlapping blobs (a wide one behind, two smaller ones in front,
 * lighter on top and darker underneath). Width, height and shape differ from tree to tree (seeded numbers).
 */
function treeShape(part) {
  const b = createBuilder();
  const plane = planeOf(part);
  const rng = seeded(part);
  const [u0, u1] = plane.u;
  const [v0, v1] = plane.v;
  const t = plane.thickness;
  const mid = (u0 + u1) / 2;
  const half = (u1 - u0) / 2;
  const crownHeight = (v1 - v0) * (0.56 + 0.08 * rng());
  const crownBottom = v1 - crownHeight;
  const green = [0x6faa5a, 0x7fb865, 0x5f9a4f][Math.floor(rng() * 3)];
  const trunk = 0x6e5236;
  const trunkTop = crownBottom + crownHeight * 0.4;
  polygon(
    b,
    plane,
    [
      [mid - 0.1, v0],
      [mid + 0.1, v0],
      [mid + 0.06, trunkTop],
      [mid - 0.06, trunkTop],
    ],
    t * 0.4,
    [shade(trunk, 0.8), shade(trunk, 0.8), trunk, trunk],
  );
  /** An irregular blob (a fan with a ring of `n` points, flatter at the bottom). */
  const blob = (cu, cv, ru, rv, n, depth, base) => {
    const ring = [];
    const turn = rng() * Math.PI;
    for (let i = 0; i < n; i += 1) {
      const a = turn + (i / n) * Math.PI * 2;
      const wobble = 0.8 + 0.2 * rng();
      const flat = Math.sin(a) < 0 ? 0.78 : 1;
      ring.push([cu + Math.cos(a) * ru * wobble, cv + Math.sin(a) * rv * wobble * flat]);
    }
    const colorAt = ([, v]) =>
      shade(base, 0.72 + 0.4 * Math.min(1, Math.max(0, (v - crownBottom) / crownHeight)));
    polygon(b, plane, [[cu, cv], ...ring, ring[0]], depth, [
      base,
      ...ring.map(colorAt),
      colorAt(ring[0]),
    ]);
  };
  const width = half * (0.8 + 0.2 * rng());
  blob(
    mid,
    crownBottom + crownHeight * 0.5,
    width,
    crownHeight * 0.5,
    9,
    t * 0.6,
    shade(green, 0.9),
  );
  const side = rng() < 0.5 ? -1 : 1;
  blob(
    mid + side * width * 0.38,
    crownBottom + crownHeight * 0.6,
    width * 0.6,
    crownHeight * 0.34,
    7,
    t * 0.8,
    shade(green, 1.08),
  );
  // a third, small crown on the other side for the near trees of the yard (budget): a tree of
  // three crowns, not one ball on a stave
  if (part.crowns === 3) {
    blob(
      mid - side * width * 0.45,
      crownBottom + crownHeight * 0.42,
      width * 0.5,
      crownHeight * 0.3,
      5,
      t * 0.9,
      shade(green, 0.98),
    );
  }
  return plain(b.build());
}

/** A low hedge in front of the view: a dark green band with a ragged top edge. */
function hedgeShape(part) {
  const b = createBuilder();
  const plane = planeOf(part);
  const [u0, u1] = plane.u;
  const [v0, v1] = plane.v;
  const d = plane.thickness;
  const n = 6;
  const pts = [
    [u0, v0],
    [u1, v0],
  ];
  for (let i = n; i >= 0; i -= 1) pts.push([u0 + ((u1 - u0) * i) / n, v1 - (i % 2 ? 0.07 : 0)]);
  const colors = pts.map((_, k) => (k < 2 ? 0x5f9a4f : 0x78b062));
  polygon(b, plane, pts, d, colors);
  return plain(b.build());
}

/** A lamp over the aisle: a dark housing and a bright strip of light on its underside. */
function lampShape(part) {
  const b = createBuilder();
  const { min, max } = part;
  const m = [min.x, min.y, min.z];
  const x = [max.x, max.y, max.z];
  const housing = 0x3a3f45;
  b.box(m, x, housing, { hidden: ['py', 'ny'] });
  const rim = 0.05;
  const y = min.y;
  const outer = [m[0], m[2], x[0], x[2]];
  const inner = [m[0] + 0.02, m[2] + rim, x[0] - 0.02, x[2] - rim];
  b.frame('y', y, outer, inner, housing, OUT.ny);
  b.rect('y', y, inner, 0xfff0c0, OUT.ny);
  return plain(b.build());
}

/** A lamp on the rear wall of a box: a dark housing with a bright face. */
function wallLampShape(part) {
  const b = createBuilder();
  const { min, max } = part;
  const m = [min.x, min.y, min.z];
  const x = [max.x, max.y, max.z];
  b.box(m, x, 0x3a3f45, { hidden: ['nz', 'pz'] });
  const z = x[2];
  const inner = [m[0] + 0.03, m[1] + 0.025, x[0] - 0.03, x[1] - 0.025];
  b.frame('z', z, [m[0], m[1], x[0], x[1]], inner, 0x3a3f45, OUT.pz);
  b.rect('z', z, inner, 0xfff0c0, OUT.pz);
  return plain(b.build());
}

/** A horseshoe (opening up) in the plane of the part: eight segments of a ring, flat. */
function horseshoeShape(part) {
  const b = createBuilder();
  const plane = planeOf(part);
  const d = plane.thickness;
  const cu = (plane.u[0] + plane.u[1]) / 2;
  const R = Math.min(plane.u[1] - plane.u[0], plane.v[1] - plane.v[0]) / 2;
  const r = R * 0.62;
  const cv = plane.v[0] + R;
  const a0 = -Math.PI / 2 - 2.0;
  const steps = 8;
  const at = (i, radius) => {
    const a = a0 + (i / steps) * 4.0;
    return [cu + Math.cos(a) * radius, cv + Math.sin(a) * radius];
  };
  for (let i = 0; i < steps; i += 1) {
    const [p0, p1, p2, p3] = [at(i, R), at(i + 1, R), at(i + 1, r), at(i, r)];
    polygon(b, plane, [p0, p1, p2, p3], d, [0x9aa1a8, 0x9aa1a8, 0x7e858c, 0x7e858c]);
  }
  return plain(b.build());
}

/** Fire extinguisher: a red body, a dark neck and valve, a hose and a lever. Axis Y, the middle of the box. */
function extinguisherShape(part) {
  const b = createBuilder();
  const cx = (part.min.x + part.max.x) / 2;
  const cz = (part.min.z + part.max.z) / 2;
  const r = (part.max.x - part.min.x) / 2;
  const y0 = part.min.y;
  const height = part.max.y - part.min.y;
  // the body is a little slimmer than the box, so that the hose lies on its aisle side
  const rb = r * 0.82;
  // the bottom is under the eye of every camera, it needs no cap
  b.frustum(cx, cz, y0, y0 + height * 0.74, rb, rb, 6, [0xc9372c, 0xc9372c, 0x8e2820], {
    caps: 'top',
  });
  b.frustum(cx, cz, y0 + height * 0.74, y0 + height * 0.88, rb, rb * 0.4, 6, 0xb02f25, {});
  b.frustum(
    cx,
    cz,
    y0 + height * 0.88,
    part.max.y,
    rb * 0.4,
    rb * 0.4,
    6,
    [0x2b2f33, 0x2b2f33, 0x2b2f33],
    { caps: 'top' },
  );
  // the hose: a dark strip from the valve down the front of the body to about half height
  b.box(
    [cx - 0.008, y0 + height * 0.5, part.min.z],
    [cx + 0.008, y0 + height * 0.9, part.min.z + 0.014],
    0x1f2226,
    { hidden: ['pz', 'py', 'ny', 'px', 'nx'] },
  );
  // the lever on top: a dark grip over the valve (not on low: budget)
  if (part.lever !== false) {
    b.box(
      [cx - r, part.max.y - 0.02, cz - 0.012],
      [cx + r * 0.5, part.max.y, cz + 0.012],
      0x1f2226,
      {
        hidden: ['pz', 'nz', 'ny'],
      },
    );
  }
  return plain(b.build());
}

/** The notice board: cork in a wooden frame with a few coloured sheets (no writing). */
function noticeBoardShape(part) {
  const b = createBuilder();
  const plane = planeOf(part);
  const [u0, u1] = plane.u;
  const [v0, v1] = plane.v;
  const d = plane.thickness;
  const rect = (a0, b0, a1, b1, depth, color) =>
    polygon(
      b,
      plane,
      [
        [a0, b0],
        [a1, b0],
        [a1, b1],
        [a0, b1],
      ],
      depth,
      [color, color, color, color],
    );
  const border = 0.04;
  rect(u0, v0, u1, v1, d * 0.4, 0xc7a574);
  const frame = TRIM_WOOD;
  rect(u0, v0, u1, v0 + border, d, frame);
  rect(u0, v1 - border, u1, v1, d, frame);
  rect(u0, v0 + border, u0 + border, v1 - border, d, frame);
  rect(u1 - border, v0 + border, u1, v1 - border, d, frame);
  const sheets = [
    [0.12, 0.55, 0.3, 0.88, 0xf4f1e8],
    [0.38, 0.5, 0.58, 0.85, 0xf2d35c],
    [0.65, 0.58, 0.86, 0.9, 0xf08d86],
    [0.2, 0.12, 0.42, 0.42, 0x8fc7e8],
    [0.55, 0.14, 0.78, 0.45, 0xa6d68d],
  ];
  for (const [a0, b0, a1, b1, color] of sheets) {
    rect(
      u0 + a0 * (u1 - u0),
      v0 + b0 * (v1 - v0),
      u0 + a1 * (u1 - u0),
      v0 + b1 * (v1 - v0),
      d * 0.8,
      color,
    );
  }
  return plain(b.build());
}

/** A halter on the plane `z` (facing -Z, the aisle), the strap and the rope in the colour `hex`. */
function hangHalter(u, y, z, hex) {
  const g = halterGeometry();
  const mask = g.getAttribute('aTintMask');
  const color = g.getAttribute('color');
  tmp.set(hex);
  for (let i = 0; i < color.count; i += 1) {
    if (mask.getX(i) > 0.5) color.setXYZ(i, tmp.r, tmp.g, tmp.b);
  }
  g.deleteAttribute('aTintMask');
  g.rotateY(Math.PI); // built facing +Z, hung to face the aisle
  g.translate(u, y, z);
  return g;
}

/** A strip with hooks and three halters in different colours. */
function halterRackShape(part) {
  const plane = planeOf(part);
  const [u0, u1] = plane.u;
  const b = createBuilder();
  const [m, x] = [part.min, part.max];
  b.box([m.x, 1.44, x.z - 0.05], [x.x, 1.52, x.z], TRIM_WOOD, { hidden: ['pz', 'ny'] });
  const pieces = [plainOf(b)];
  const rng = seeded(part);
  const start = Math.floor(rng() * HALTER_COLORS.length);
  const count = part.halters ?? 3;
  for (let k = 0; k < count; k += 1) {
    const u = u0 + ((k + 0.5) / count) * (u1 - u0);
    pieces.push(
      hangHalter(u, 1.48, part.max.z - 0.05, HALTER_COLORS[(start + k * 3) % HALTER_COLORS.length]),
    );
  }
  const merged = mergeGeometries(pieces, false);
  for (const g of pieces) g.dispose();
  return merged;
}

const plainOf = (builder) => plain(builder.build());

/** A strip with a broom and a shovel hung by their handles (no accent colours). */
function toolRackShape(part) {
  const b = createBuilder();
  const [m, x] = [part.min, part.max];
  const zf = m.z + 0.03;
  const wood = 0x8a6a45;
  b.box([m.x, 1.6, m.z + 0.04], [x.x, 1.68, x.z], TRIM_WOOD, { hidden: ['pz', 'ny'] });
  const broomX = m.x + 0.2;
  b.box([broomX - 0.015, 0.78, zf], [broomX + 0.015, 1.62, zf + 0.03], wood, {
    hidden: ['pz', 'py', 'ny'],
  });
  b.box([broomX - 0.04, 0.72, zf - 0.01], [broomX + 0.04, 0.8, zf + 0.04], TRIM_WOOD, {
    hidden: ['pz'],
  });
  b.box([broomX - 0.14, 0.6, zf - 0.02], [broomX + 0.14, 0.72, zf + 0.05], 0xc9a96a, {
    hidden: ['pz', 'ny'],
  });
  const shovelX = m.x + 0.65;
  b.box([shovelX - 0.015, 0.84, zf], [shovelX + 0.015, 1.62, zf + 0.03], wood, {
    hidden: ['pz', 'py', 'ny'],
  });
  b.box([shovelX - 0.09, 0.62, zf - 0.005], [shovelX + 0.09, 0.84, zf + 0.025], 0x8a9099, {
    hidden: ['pz', 'py'],
  });
  return plainOf(b);
}

/** A shelf with three bottles (no labels), on the plane of the part. */
function shelfShape(part) {
  const b = createBuilder();
  const plane = planeOf(part);
  const d = plane.thickness;
  const [u0, u1] = plane.u;
  const y = part.min.y;
  const plank = [plane.at(u0, y, 0), plane.at(u1, y, d)];
  const lo = [Math.min(plank[0][0], plank[1][0]), y, Math.min(plank[0][2], plank[1][2])];
  const hi = [Math.max(plank[0][0], plank[1][0]), y + 0.03, Math.max(plank[0][2], plank[1][2])];
  b.box(lo, hi, TRIM_WOOD, {});
  const colors = [0xd04a3a, 0x3d8f5a, 0x3d6fb8];
  colors.forEach((color, k) => {
    const u = u0 + ((k + 0.5) / 3) * (u1 - u0);
    const [cx, , cz] = plane.at(u, y + 0.03, d * 0.5);
    // a bottle 7 cm wide: body, a shoulder that narrows, a neck and a light cap
    b.frustum(cx, cz, y + 0.03, y + 0.17, 0.04, 0.04, 4, [color, color, color], {});
    b.frustum(cx, cz, y + 0.17, y + 0.21, 0.04, 0.014, 4, color, {});
    b.frustum(cx, cz, y + 0.21, y + 0.26, 0.014, 0.014, 4, 0xe8e6df, { caps: 'top' });
  });
  return plainOf(b);
}

/** The ring of the wash bay on a wall of the aisle direction (axis Z). */
function ringZShape(part) {
  const r = Math.min(part.max.x - part.min.x, part.max.y - part.min.y) / 2;
  const tube = 0.015;
  const g = new THREE.TorusGeometry(r - tube, tube, 3, 5).toNonIndexed();
  g.deleteAttribute('uv');
  const steel = new THREE.Color(0x9aa3a9).toArray();
  const count = g.getAttribute('position').count;
  const colors = new Float32Array(count * 3);
  for (let i = 0; i < count; i += 1) colors.set(steel, i * 3);
  g.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  g.translate(
    (part.min.x + part.max.x) / 2,
    (part.min.y + part.max.y) / 2,
    (part.min.z + part.max.z) / 2,
  );
  return g;
}

/** A grate: `cells` alternating bars of steel and dark slots (5 for the drain, more for the gutter). */
function grateShape(part) {
  const b = createBuilder();
  const { min, max } = part;
  const slot = 0x2c3238;
  const bar = 0x9aa3a9;
  const n = part.cells ?? 5;
  for (let i = 0; i < n; i += 1) {
    const x0 = min.x + ((max.x - min.x) * i) / n;
    const x1 = min.x + ((max.x - min.x) * (i + 1)) / n;
    const c = i % 2 === 0 ? bar : slot;
    b.quad(
      [x0, max.y, max.z],
      [x1, max.y, max.z],
      [x1, max.y, min.z],
      [x0, max.y, min.z],
      c,
      OUT.py,
    );
  }
  return plainOf(b);
}

/** A bucket in the box of the part (centred on x and z, standing on the bottom of the box). */
function bucketShape(part) {
  const g = bucketGeometry(part.color ?? 0x2f7fd0, part.sides ?? 12);
  g.translate((part.min.x + part.max.x) / 2, part.min.y, (part.min.z + part.max.z) / 2);
  return g;
}

function placed(geometry, part) {
  const size = { x: part.max.x - part.min.x, z: part.max.z - part.min.z };
  if (size.z > size.x) geometry.rotateY(Math.PI / 2);
  geometry.translate((part.min.x + part.max.x) / 2, part.min.y, (part.min.z + part.max.z) / 2);
  return geometry;
}

/** A flower pot with soil and a round, leafy bush with a few big blossoms. */
function planterShape(part) {
  const b = createBuilder();
  const cx = (part.min.x + part.max.x) / 2;
  const cz = (part.min.z + part.max.z) / 2;
  const r = Math.min(part.max.x - part.min.x, part.max.z - part.min.z) / 2;
  const rng = seeded(part);
  const pot = 0xc1704a;
  b.frustum(cx, cz, 0, 0.3, r * 0.7, r, 8, [pot, 0x8f4e30, pot], { caps: 'top' });
  b.frustum(cx, cz, 0.3, 0.3, r * 0.95, r * 0.95, 8, 0x4a3326, { caps: 'top' });
  // a round bush: two stacked domes of foliage, with a few big blossoms lying on its top
  b.frustum(cx, cz, 0.3, 0.4, r * 0.9, r * 0.98, 6, 0x5f9a4f, {});
  b.frustum(cx, cz, 0.4, 0.5, r * 0.98, r * 0.5, 6, [0x6faa5a, 0x7fb865, 0x6faa5a], {
    caps: 'top',
  });
  const petals = [0xe9525a, 0xf6d04d, 0xf2f0e8, 0xf08fb8];
  for (let k = 0; k < 4; k += 1) {
    const a = rng() * Math.PI * 2;
    const rad = rng() * r * 0.4;
    const [fx, fz] = [cx + Math.cos(a) * rad, cz + Math.sin(a) * rad];
    const c = petals[k % petals.length];
    b.frustum(fx, fz, 0.45, 0.52, 0.075, 0.04, 5, [c, c, c], { caps: 'top' });
  }
  return plainOf(b);
}

/**
 * A sleeping cat, curled up on the bales, ginger so that it stands out against the straw: a big
 * round body with a white patch on its back, a head that rests on two white front paws and looks towards +X (the aisle), two ears,
 * a white muzzle and a tail with a white tip that wraps around the front.
 */
function catShape(part) {
  const cx = (part.min.x + part.max.x) / 2;
  const cz = (part.min.z + part.max.z) / 2;
  const y = part.min.y;
  const coat = 0xc9803a; // ginger: it stands out from the straw and from the dark planks
  const coatTop = 0xdc9a52;
  const white = 0xf1ede4;
  const pink = 0xe3a8a0;
  const body = createBuilder();
  // a big round loaf (a curled cat is as tall as it is round), a lighter back and a white patch
  body.frustum(0, 0, 0, 0.17, 0.2, 0.15, 8, [coat, coatTop, coat], { caps: 'top' });
  body.quad(
    [-0.1, 0.171, -0.07],
    [-0.1, 0.171, 0.07],
    [0.0, 0.171, 0.07],
    [0.0, 0.171, -0.07],
    white,
    OUT.py,
  );
  const oval = body.build();
  oval.scale(1, 1, 0.92); // nearly round, as a cat curls up
  oval.computeVertexNormals();
  oval.translate(cx - 0.02, y, cz);
  const b = createBuilder();
  const hx = cx + 0.2; // the head rests in front of the body, level with its edge
  const hz = cz - 0.02;
  b.frustum(hx, hz, y, y + 0.13, 0.075, 0.065, 6, [coat, coatTop, coat], { caps: 'top' });
  // white muzzle and nose pad on the side of the head that looks at the aisle
  b.quad(
    [hx + 0.062, y + 0.02, hz - 0.035],
    [hx + 0.062, y + 0.02, hz + 0.035],
    [hx + 0.056, y + 0.075, hz + 0.03],
    [hx + 0.056, y + 0.075, hz - 0.03],
    white,
    OUT.px,
  );
  b.quad(
    [hx + 0.064, y + 0.075, hz - 0.012],
    [hx + 0.064, y + 0.075, hz + 0.012],
    [hx + 0.064, y + 0.09, hz + 0.012],
    [hx + 0.064, y + 0.09, hz - 0.012],
    pink,
    OUT.px,
  );
  // two ears about 4 cm tall, a pink inside
  for (const s of [-1, 1]) {
    const z = hz + s * 0.04;
    b.tri(
      [hx + 0.03, y + 0.125, z - 0.022],
      [hx + 0.03, y + 0.125, z + 0.022],
      [hx + 0.03, y + 0.18, z + s * 0.004],
      [coat, coat, pink],
      OUT.px,
    );
    b.tri(
      [hx - 0.01, y + 0.125, z - 0.022],
      [hx - 0.01, y + 0.125, z + 0.022],
      [hx - 0.01, y + 0.18, z + s * 0.004],
      [coat, coat, coat],
      OUT.nx,
    );
  }
  // the two white front paws under the chin
  for (const s of [-1, 1]) {
    b.box(
      [hx - 0.02, y, hz + s * 0.07 - 0.025],
      [hx + 0.1, y + 0.035, hz + s * 0.07 + 0.025],
      white,
      {
        hidden: ['ny'],
      },
    );
  }
  // the tail wraps around the side of the body (round the outside of its foot), with a white tip
  b.box([cx - 0.2, y, cz + 0.17], [cx + 0.05, y + 0.06, cz + 0.235], coat, { hidden: ['ny'] });
  b.box([cx + 0.05, y, cz + 0.13], [cx + 0.2, y + 0.06, cz + 0.19], white, { hidden: ['ny'] });
  const merged = mergeGeometries([oval, b.build()].map(plain), false);
  oval.dispose();
  return merged;
}

/**
 * A swallow's nest: a rough, dark half bowl of mud close under the beam (the top of its part) with a
 * small, dark board under it that catches the droppings.
 */
function nestShape(part) {
  const b = createBuilder();
  const cx = (part.min.x + part.max.x) / 2;
  const depth = part.max.z - part.min.z;
  const cz = part.max.z - depth / 2;
  const y = part.min.y;
  const top = part.max.y;
  const mud = 0x5a4430;
  const rough = 0x6e5438;
  b.box([cx - 0.12, y, part.min.z], [cx + 0.12, y + 0.015, part.max.z], shade(TRIM_WOOD, 0.6), {
    hidden: ['pz', 'nz'],
  });
  // the bowl: a wide belly that narrows to the rim, then a lumpy, lighter rim
  b.frustum(cx, cz, y + 0.015, top - 0.07, depth * 0.3, depth / 2, 6, [mud, mud, mud], {
    caps: 'bottom',
  });
  b.frustum(cx, cz, top - 0.07, top, depth / 2, depth * 0.4, 6, [rough, rough, rough], {
    rotate: 0.3,
  });
  b.frustum(cx, cz, top - 0.09, top, depth * 0.34, depth * 0.34, 6, 0x2e2418, { inward: true });
  return plainOf(b);
}

/** Three loose straws lying flat in front of a door. */
function strawBitsShape(part) {
  const b = createBuilder();
  const rng = seeded(part);
  const y = part.max.y;
  for (let k = 0; k < 3; k += 1) {
    const x = part.min.x + 0.1 + rng() * (part.max.x - part.min.x - 0.2);
    const z = part.min.z + 0.1 + rng() * (part.max.z - part.min.z - 0.2);
    const a = rng() * Math.PI;
    const len = 0.14 + rng() * 0.06;
    const [dx, dz] = [Math.cos(a) * len, Math.sin(a) * len];
    b.tri(
      [x - dx / 2, y, z - dz / 2],
      [x + dx / 2, y, z + dz / 2],
      [x + dz * 0.04, y, z - dx * 0.04],
      0xe6c870,
      OUT.py,
    );
  }
  return plainOf(b);
}

/** A soft spot (or halo) of light: an octagon, bright in the middle, black at the edge (additive). */
function glowSpotShape(part) {
  const b = createBuilder();
  const up = !(part.hidden ?? []).includes('py');
  const cx = (part.min.x + part.max.x) / 2;
  const cz = (part.min.z + part.max.z) / 2;
  const [rx, rz] = [(part.max.x - part.min.x) / 2, (part.max.z - part.min.z) / 2];
  const y = up ? part.max.y - 0.0005 : part.min.y + 0.0005;
  const centre = 0x4a3a1e;
  for (let i = 0; i < 8; i += 1) {
    const [a0, a1] = [(i / 8) * Math.PI * 2, ((i + 1) / 8) * Math.PI * 2];
    b.tri(
      [cx, y, cz],
      [cx + Math.cos(a0) * rx, y, cz + Math.sin(a0) * rz],
      [cx + Math.cos(a1) * rx, y, cz + Math.sin(a1) * rz],
      [centre, 0x000000, 0x000000],
      up ? OUT.py : OUT.ny,
    );
  }
  return plainOf(b);
}

/** The bale and wheelbarrow shapes in the box of their part. */
const baleShape = (make) => (part) => placed(make(), part);
const wheelbarrowShape = (part) => placed(wheelbarrowGeometry(), part);

export const DECOR_SHAPES = Object.freeze({
  outlook: outlookShape,
  tree: treeShape,
  hedge: hedgeShape,
  lamp: lampShape,
  wallLamp: wallLampShape,
  horseshoe: horseshoeShape,
  extinguisher: extinguisherShape,
  noticeBoard: noticeBoardShape,
  halterRack: halterRackShape,
  toolRack: toolRackShape,
  shelf: shelfShape,
  ringZ: ringZShape,
  grate: grateShape,
  bucket: bucketShape,
  hayBale: baleShape(hayBaleGeometry),
  strawBale: baleShape(strawBaleGeometry),
  wheelbarrow: wheelbarrowShape,
  planter: planterShape,
  cat: catShape,
  nest: nestShape,
  strawBits: strawBitsShape,
  glowSpot: glowSpotShape,
});

// --- the front decoration -----------------------------------------------------------------------

/**
 * Name board, hook and halter of one front in the frame of box 1 (x0 = 0): the geometry has
 * `aTintMask` (1 on the strap and the rope of the halter, so that the colour of the box shows there).
 */
function frontDecorGeometry() {
  const pieces = [];
  const place = (g, x, y, z, mask) => {
    g.translate(x, y, z);
    if (!g.getAttribute('aTintMask')) {
      g.setAttribute(
        'aTintMask',
        new THREE.BufferAttribute(new Float32Array(g.getAttribute('position').count).fill(mask), 1),
      );
    }
    pieces.push(g);
  };
  place(
    signBoardGeometry(),
    FRONT_ANCHORS.board.x,
    FRONT_ANCHORS.board.y,
    FRONT_ANCHORS.board.z,
    0,
  );
  // the halter has its own tint mask (aTintMask), the 0 is only the default for geometry without one
  place(halterGeometry(), FRONT_ANCHORS.hook.x, FRONT_ANCHORS.hook.y, FRONT_ANCHORS.hook.z, 0);
  const merged = mergeGeometries(pieces, false);
  for (const g of pieces) g.dispose();
  return merged;
}

/** Linear colour of a halter colour (sRGB hex). */
const halterTint = (box) => new THREE.Color(HALTER_COLORS[box - 1]).toArray();

/**
 * The decoration of the left plate of every front: one instance per box, with the halter in the
 * colour of the box (instance attribute `aTint`, see patchReveal). `apply(box, reveal)` shows it
 * with the front: reveal 0 hides it (null matrix), 1 shows it, between the dithering fades it.
 */
export function createFrontDecor(materials) {
  const geometry = frontDecorGeometry();
  const mesh = instanced('stable-front-decor', geometry, materials.bars, BOX_COUNT, {
    reveal: true,
  });
  const tint = geometry.getAttribute('aTint');
  const revealAttribute = geometry.getAttribute('aReveal');
  for (let box = 1; box <= BOX_COUNT; box += 1) {
    const [r, g, b] = halterTint(box);
    tint.setXYZ(box - 1, r, g, b);
  }
  tint.needsUpdate = true;
  function apply(box, reveal) {
    const x0 = boxLayout(box).x0;
    mesh.setMatrixAt(box - 1, reveal <= 0 ? NULL_MATRIX : compose(x0, 0, 0));
    revealAttribute.setX(box - 1, reveal);
    mesh.instanceMatrix.needsUpdate = true;
    revealAttribute.needsUpdate = true;
  }
  for (let box = 1; box <= BOX_COUNT; box += 1) apply(box, 1);
  return { mesh, apply };
}

// --- dust ------------------------------------------------------------------------------------------

export const DUST_COUNT = 50;
const DUST_AREA = Object.freeze({ x: [0.65, 4], y: [2.7, 3.5], z: [0.8, 3.2] });
const DUST_SIZE_M = 0.03;

/**
 * Dust motes that drift slowly in the light of the entrance, only over 2.6 m. They use the material
 * of the effect points (attributes `position`, `color` as rgba and `aSize`); their places come from
 * the generator of the decoration and move only in `update(dt)`.
 */
export function createDust(pointMaterial) {
  const rng = createRng(DECOR_SEED);
  const geometry = new THREE.BufferGeometry();
  const position = new Float32Array(DUST_COUNT * 3);
  const color = new Float32Array(DUST_COUNT * 4);
  const size = new Float32Array(DUST_COUNT).fill(DUST_SIZE_M);
  const phase = new Float32Array(DUST_COUNT);
  const between = ([lo, hi]) => lo + (hi - lo) * rng();
  for (let i = 0; i < DUST_COUNT; i += 1) {
    position.set([between(DUST_AREA.x), between(DUST_AREA.y), between(DUST_AREA.z)], i * 3);
    color.set([1, 0.88, 0.62, 0.15 + 0.2 * rng()], i * 4);
    phase[i] = rng() * Math.PI * 2;
  }
  const home = position.slice();
  geometry.setAttribute('position', new THREE.BufferAttribute(position, 3));
  geometry.setAttribute('color', new THREE.BufferAttribute(color, 4));
  geometry.setAttribute('aSize', new THREE.BufferAttribute(size, 1));
  const points = new THREE.Points(geometry, pointMaterial);
  points.name = 'stable-dust';
  points.frustumCulled = false;
  let time = 0;
  /** Drifts the motes (a slow circle around their place; no random numbers). */
  const update = (dt) => {
    time += dt;
    for (let i = 0; i < DUST_COUNT; i += 1) {
      const a = time * 0.12 + phase[i];
      position[i * 3] = home[i * 3] + Math.sin(a) * 0.35;
      position[i * 3 + 1] = Math.min(
        DUST_AREA.y[1],
        Math.max(DUST_AREA.y[0], home[i * 3 + 1] + Math.sin(a * 0.7 + 1) * 0.12),
      );
      position[i * 3 + 2] = home[i * 3 + 2] + Math.cos(a) * 0.25;
    }
    geometry.attributes.position.needsUpdate = true;
  };
  update(0);
  return { points, update };
}
