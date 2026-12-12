// The things in the stable (STA-012, STA-025): textures and materials, the fixed building as merged
// geometry, the fronts of the boxes (wood, bars, door, rails) that fade in and out by ordered
// dithering, and manger, hay, trough and water. The shapes are made at run time; the surfaces carry
// free CC0 textures (STA-025a, loaded by view3d/assets and handed in), and every texture has a
// built-in stand-in made here (canvas wood and straw, a 4 x 4 colour for the rest) that looks like
// it, so a missing file only makes the stable look simpler. Positions come from layout.js only.
//
//   createStableTextures(level, assets)   { [id]: texture } for the plan of the level: the file of
//                                         `assets` or its stand-in (see createFallbackTexture)
//   createStableMaterials(textures)       every material of the stable by name
//   buildPartGeometries(parts, level, { shapes, bake })   { shell, wood, metal, light, paving, brick,
//                                         tiles, rubber, bales, glow } merged from the parts of
//                                         stableParts(level) and decorParts(level); gridded parts
//                                         are cut into cells, vertex colours carry the baked light
//   createFrontSet(materials)             the switchable fronts: apply(box, { reveal, door })
//   createFittings(materials, rng)        manger, hay, trough, water: setHay(box, k), setWater(box, k)
//   patchReveal(material)                 ordered dithering by the instance attribute `aReveal`
//
// Fronts and fittings are InstancedMeshes with one instance per box (several per box, in the order
// of the boxes). A hidden instance has a null matrix: it is not drawn and no ray hits it.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { bakedLight, gridCells } from './baked-light.js';
import { STABLE_LAYOUT, barOffsets, boxLayout } from './layout.js';
import { createCanvas, createRng } from '../textures.js';
import { stableAssetPlan } from './stable-asset-plan.js';

export const REVEAL_KEY = 'stable-reveal';
/** The posts of the door opening end this far from the front plane, before the door blade (z0). */
const DOOR_POST_DEPTH_M = STABLE_LAYOUT.door.z0 - 0.005;

/** Thresholds of the 4 x 4 Bayer matrix (the same numbers are in the fragment shader). */
export const BAYER_4X4 = Object.freeze([0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5]);

/** Mirrors the shader: is the pixel (x, y) drawn at this reveal value (0 = hidden .. 1 = shown)? */
export function ditherVisible(reveal, x, y) {
  const threshold = (BAYER_4X4[(((y % 4) + 4) % 4) * 4 + (((x % 4) + 4) % 4)] + 0.5) / 16;
  return reveal > threshold;
}

/**
 * Hooks the dithering into a Lambert material: an instance attribute `aReveal` 0..1 fades it out;
 * `aTint` (instance, linear colour) times `aTintMask` (vertex, 0 or 1) colours the accent parts.
 */
export function patchReveal(material) {
  material.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        '#include <common>\nattribute float aReveal;\nattribute vec3 aTint;\nattribute float aTintMask;\nvarying float vReveal;',
      )
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvReveal = aReveal;')
      // the accent colour of a box (halter and rope only: the mask is 1 there, 0 elsewhere)
      .replace(
        '#include <color_vertex>',
        '#include <color_vertex>\n#ifdef USE_COLOR\nvColor.rgb *= mix(vec3(1.0), aTint, aTintMask);\n#endif',
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
varying float vReveal;
const float stableBayer[16] = float[16](${BAYER_4X4.map((n) => n.toFixed(1)).join(', ')});`,
      )
      .replace(
        '#include <clipping_planes_fragment>',
        `#include <clipping_planes_fragment>
{
  ivec2 stableCell = ivec2(mod(floor(gl_FragCoord.xy), 4.0));
  float stableThreshold = (stableBayer[stableCell.y * 4 + stableCell.x] + 0.5) / 16.0;
  if (vReveal <= stableThreshold) discard;
}`,
      );
  };
  material.customProgramCacheKey = () => REVEAL_KEY;
  return material;
}

// --- colours ----------------------------------------------------------------------------------

export const COLORS = Object.freeze({
  hay: 0xb7c06a,
  trough: 0xb9c2c9,
  water: 0x3c9be0,
  manure: 0x6b4a2b,
  straw: 0xe0c36a,
  enamel: 0xf1f3f4,
  flyingStraw: 0xf6e7a0,
  rail: 0xb58b5c,
  mangerOuter: 0xb98a54,
  mangerInner: 0xfff1d0,
  bars: 0x8f9aa5,
});

/**
 * Mean colour (sRGB 0..1) of every texture file, measured by the pipeline (`recipe.mean` in the
 * register; tests/build/asset-files.test.js compares them). The stand-ins have the same mean and the
 * tints below are rated against it, so the stable looks equally bright with and without the files.
 */
export const FALLBACK_MEAN = Object.freeze({
  'stable-wood': Object.freeze([0.585, 0.454, 0.315]),
  'stable-straw': Object.freeze([0.784, 0.631, 0.384]),
  'stable-paving': Object.freeze([0.479, 0.407, 0.323]),
  'stable-brick': Object.freeze([0.505, 0.344, 0.245]),
  'stable-plaster': Object.freeze([0.754, 0.718, 0.705]),
  'stable-tiles': Object.freeze([0.776, 0.751, 0.69]),
  'stable-rubber': Object.freeze([0.37, 0.381, 0.427]),
});

/** Each stand-in draws its random numbers from its own seed: the rng of the scene is not touched. */
export const FALLBACK_SEED = Object.freeze({ 'stable-wood': 0x5701, 'stable-straw': 0x5702 });

/** Metres of the world per repetition of a texture (uv are in metres). Straw: see STRAW_REPEAT. */
export const TEXTURE_REPEAT_M = Object.freeze({
  'stable-wood': 1.9,
  'stable-paving': 2.0,
  'stable-brick': 2.0,
  'stable-plaster': 2.5,
  // the cutout is turned by a quarter (recipe rotate 90) and shows 5 columns and 16 rows of lying
  // tiles: about 48 cm x 15 cm, a little bigger than real ones so that they read as tiles at the
  // distance of the camera
  'stable-tiles': 2.4,
  'stable-rubber': 2.0,
});
/** The bedding slab has uv 0..1 over its face, which is 3.4 m wide: about one metre per repetition. */
const STRAW_REPEAT = 3.4;

const linearOf = (srgb) => {
  const c = new THREE.Color().setRGB(srgb[0], srgb[1], srgb[2], THREE.SRGBColorSpace);
  return [c.r, c.g, c.b];
};
const luminance = ([r, g, b]) => 0.2126 * r + 0.7152 * g + 0.0722 * b;

/**
 * Vertex colour (linear, may be over 1) that makes a surface with the texture `id` look like the
 * colour `hex` on average: target divided by the mean of the texture.
 */
export function tintToward(id, hex) {
  const target = new THREE.Color(hex);
  const mean = linearOf(FALLBACK_MEAN[id]);
  return [target.r / mean[0], target.g / mean[1], target.b / mean[2]];
}

/** Target linear luminance of the wood cladding of the rear wall below 1.2 m (the trough corner). */
export const WOOD_CLADDING_LUMINANCE = 0.45;
const woodMeanLuminance = luminance(linearOf(FALLBACK_MEAN['stable-wood']));
/** Grey tint with which a wood surface reaches the linear luminance `target`: target / mean of the file. */
export const woodTint = (target) => target / woodMeanLuminance;
/** Grey tint with which the cladding reaches that luminance: target / mean of the wood file. */
export const WOOD_CLADDING_TINT = woodTint(WOOD_CLADDING_LUMINANCE);
/**
 * Target linear luminance of the wood surfaces that are tinted (STA-025b): the band behind the heads
 * (dark, so that light horses stand out), the boards of the ceiling and the beams under it.
 */
export const WOOD_TARGETS = Object.freeze({ band: 0.17, ceiling: 0.48, beam: 0.19 });

/** Aisle paving and wash bay colours (sRGB hex): the paving is light and warm, the wash bay darker. */
const AISLE_PAVING = 0xc9bca6;
const WASH_PAVING_LOW = 0x4a4f55;
const RUBBER = 0x6e7378;
const TILES = 0xcfe0e4; // cool and pale: set apart from the warm plaster of the wall above
const BRICK = 0xc4a08c;

/** The rail and the base of a partition: dark wood, so that the wood below is framed (A20). */
const PARTITION_FRAME = 0x5b4330;

/** [pattern, sRGB hex colour] of the parts that partColor does not handle by their material. */
const PART_COLORS = [
  [/^floor/, 0xd2c9b6],
  [/^partition\.\d+\.(rail|base)/, PARTITION_FRAME],
  [/^partition\.\d+\.bar/, COLORS.bars],
  [/^washBay\.drain/, 0x6c757d],
  [/^washBay\.holder/, 0x7d8790],
  [/^washBay\.hose/, 0x3f9b63],
  [/^washBay\.nozzle/, 0xd2552b],
  [/^washBay\.ring/, 0x7d8790],
  [/^window/, 0xfff6d8],
  [/^lamp/, 0xfff2b0],
];
const SHELL_COLOR = 0xf2eadb;

/**
 * Colour of a part. Surfaces with a file texture get a tint that divides by the mean of the texture
 * (see tintToward); shell parts do so from "medium" up, where the shell carries the plaster texture.
 */
function partColor(part, level) {
  const { name, material } = part;
  if (part.color !== undefined) {
    const id = TEXTURE_OF_MATERIAL[material];
    // a surface with a file texture is tinted by the target colour over the mean of the texture
    if (id && (material !== 'shell' || level !== 'low')) return tintToward(id, part.color);
    return part.color;
  }
  if (material === 'paving') {
    return tintToward('stable-paving', /^washBay/.test(name) ? WASH_PAVING_LOW : AISLE_PAVING);
  }
  if (material === 'brick') return tintToward('stable-brick', BRICK);
  if (material === 'tiles') return tintToward('stable-tiles', TILES);
  if (material === 'rubber') return tintToward('stable-rubber', RUBBER);
  if (material === 'wood') {
    const grey = (target) => [woodTint(target), woodTint(target), woodTint(target)];
    if (/^rearWall\.lower(\.\d+)?$/.test(name)) return grey(WOOD_CLADDING_LUMINANCE);
    if (/^rearWall\.band(\.\d+)?$/.test(name)) return grey(WOOD_TARGETS.band);
    if (name === 'ceiling') return grey(WOOD_TARGETS.ceiling);
    if (/^beam\./.test(name)) return grey(WOOD_TARGETS.beam);
    return /^partition\.\d+\.wood$/.test(name) ? [1, 1, 1] : partColorHex(name);
  }
  const hex = partColorHex(name);
  if (material === 'shell' && level !== 'low') return tintToward('stable-plaster', hex);
  return hex;
}

/** The texture id of a part material that has a file (the wood of the parts is `stable-wood`). */
const TEXTURE_OF_MATERIAL = Object.freeze({
  shell: 'stable-plaster',
  wood: 'stable-wood',
  paving: 'stable-paving',
  brick: 'stable-brick',
  tiles: 'stable-tiles',
  rubber: 'stable-rubber',
});

function partColorHex(name) {
  for (const [pattern, hex] of PART_COLORS) if (pattern.test(name)) return hex;
  return SHELL_COLOR;
}

// --- geometry helpers ---------------------------------------------------------------------------

const tmpColor = new THREE.Color();

/** The side of a box that a normal points to: 'px' | 'nx' | 'py' | 'ny' | 'pz' | 'nz'. */
const sideOf = (x, y, z) => {
  if (Math.abs(x) > 0.5) return x > 0 ? 'px' : 'nx';
  if (Math.abs(y) > 0.5) return y > 0 ? 'py' : 'ny';
  return z > 0 ? 'pz' : 'nz';
};

/** Paints every vertex: `color` is a hex number or a linear [r, g, b] (which may exceed 1). */
function paintAll(geometry, color) {
  const n = geometry.attributes.position.count;
  const colors = new Float32Array(n * 3);
  const triple = Array.isArray(color) ? color : tmpColor.set(color).toArray();
  for (let i = 0; i < n; i += 1) {
    colors[i * 3] = triple[0];
    colors[i * 3 + 1] = triple[1];
    colors[i * 3 + 2] = triple[2];
  }
  geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  return geometry;
}

/** Colours by the direction of the face: faces[axis] with axis 'px' | 'nx' | 'py' | 'ny' | 'pz' | 'nz'. */
function paintFaces(geometry, faces, fallback) {
  const normal = geometry.attributes.normal;
  const n = normal.count;
  const colors = new Float32Array(n * 3);
  for (let i = 0; i < n; i += 1) {
    const x = normal.getX(i);
    const y = normal.getY(i);
    const z = normal.getZ(i);
    const ax = sideOf(x, y, z);
    tmpColor.set(faces[ax] ?? fallback);
    tmpColor.toArray(colors, i * 3);
  }
  geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  return geometry;
}

/** uv in metres by the plane of the face (a wood board is as wide as it is in the world). */
function projectUv(geometry, tile = 1) {
  const position = geometry.attributes.position;
  const normal = geometry.attributes.normal;
  const uv = new Float32Array(position.count * 2);
  for (let i = 0; i < position.count; i += 1) {
    const ax = Math.abs(normal.getX(i));
    const ay = Math.abs(normal.getY(i));
    const x = position.getX(i);
    const y = position.getY(i);
    const z = position.getZ(i);
    let u;
    let v;
    if (ax >= ay && ax >= Math.abs(normal.getZ(i))) [u, v] = [z, y];
    else if (ay >= Math.abs(normal.getZ(i))) [u, v] = [x, z];
    else [u, v] = [x, y];
    uv[i * 2] = u / tile;
    uv[i * 2 + 1] = v / tile;
  }
  geometry.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  return geometry;
}

/**
 * A box as non-indexed triangles. `hidden` lists the sides that nobody sees (a face that stands on
 * the floor or against a wall): 'px' | 'nx' | 'py' | 'ny' | 'pz' | 'nz'. They are left out, which
 * saves triangles (the stable has a budget).
 */
const solidBox = (min, max, hidden = []) => {
  const g = new THREE.BoxGeometry(max.x - min.x, max.y - min.y, max.z - min.z).toNonIndexed();
  g.translate((min.x + max.x) / 2, (min.y + max.y) / 2, (min.z + max.z) / 2);
  if (!hidden.length) return g;
  const normal = g.attributes.normal;
  const keep = [];
  for (let t = 0; t < normal.count; t += 3) {
    const x = normal.getX(t);
    const y = normal.getY(t);
    const z = normal.getZ(t);
    const side = sideOf(x, y, z);
    if (!hidden.includes(side)) keep.push(t);
  }
  const out = new THREE.BufferGeometry();
  for (const [name, attribute] of Object.entries(g.attributes)) {
    const size = attribute.itemSize;
    const array = new Float32Array(keep.length * 3 * size);
    keep.forEach((t, i) => {
      for (let k = 0; k < 3 * size; k += 1) array[i * 3 * size + k] = attribute.array[t * size + k];
    });
    out.setAttribute(name, new THREE.BufferAttribute(array, size));
  }
  g.dispose();
  return out;
};

const PRISM_RADIUS = STABLE_LAYOUT.front.barWidth / 2;
const PLATE_EDGE = 0xd8cdbd; // the edges of a front plate are a little darker than its face
const KICK_HEIGHT = 0.09;
const KICK_COLOR = 0x7b5a3a;
const BOLT_COLOR = 0x9aa3a9; // galvanised steel
const BOLT_TOP_COLOR = 0xdde2e6; // its top face catches the light of the aisle

/** A vertical bar with a triangular cross section (6 triangles), its foot at `y = 0`. */
function prismGeometry(height) {
  const g = new THREE.CylinderGeometry(PRISM_RADIUS, PRISM_RADIUS, height, 3, 1, true);
  g.translate(0, height / 2, 0);
  return g.toNonIndexed();
}

const torus = (radius, tube, radial, tubular) =>
  new THREE.TorusGeometry(radius, tube, radial, tubular).toNonIndexed();

/** The hose on its holder: a thick loop filling the box (axis z). */
function coilGeometry(part) {
  const size = { x: part.max.x - part.min.x, y: part.max.y - part.min.y };
  const tube = 0.03;
  const g = torus(Math.min(size.x, size.y) / 2 - tube, tube, 4, 8);
  g.translate(
    (part.min.x + part.max.x) / 2,
    (part.min.y + part.max.y) / 2,
    (part.min.z + part.max.z) / 2,
  );
  return g;
}

/** The tie ring on the end wall: a small torus standing on the wall (axis x). */
function ringGeometry(part) {
  const size = { y: part.max.y - part.min.y, z: part.max.z - part.min.z };
  const tube = 0.015;
  const g = torus(Math.min(size.y, size.z) / 2 - tube, tube, 3, 8);
  g.rotateY(Math.PI / 2);
  g.translate(
    (part.min.x + part.max.x) / 2,
    (part.min.y + part.max.y) / 2,
    (part.min.z + part.max.z) / 2,
  );
  return g;
}

/** A bar of a part box (shape 'prism'), a hose coil, a ring or the box itself (without `hidden`). */
function partGeometry(part, shapes) {
  if (part.shape && shapes[part.shape]) return shapes[part.shape](part);
  if (part.shape === 'coil') return coilGeometry(part);
  if (part.shape === 'ring') return ringGeometry(part);
  if (part.shape !== 'prism') return solidBox(part.min, part.max, part.hidden ?? []);
  const g = prismGeometry(part.max.y - part.min.y);
  g.translate((part.min.x + part.max.x) / 2, part.min.y, (part.min.z + part.max.z) / 2);
  return g;
}

/**
 * The four corners of one face of a box (counter-clockwise seen from outside, so the normal points
 * out): `side` is 'px' | 'nx' | 'py' | 'ny' | 'pz' | 'nz'; `min`/`max` are { x, y, z } of the box.
 */
export function faceQuad(side, min, max) {
  const [x0, y0, z0, x1, y1, z1] = [min.x, min.y, min.z, max.x, max.y, max.z];
  switch (side) {
    case 'px':
      return [
        [x1, y0, z1],
        [x1, y0, z0],
        [x1, y1, z0],
        [x1, y1, z1],
      ];
    case 'nx':
      return [
        [x0, y0, z0],
        [x0, y0, z1],
        [x0, y1, z1],
        [x0, y1, z0],
      ];
    case 'py':
      return [
        [x0, y1, z1],
        [x1, y1, z1],
        [x1, y1, z0],
        [x0, y1, z0],
      ];
    case 'ny':
      return [
        [x0, y0, z0],
        [x1, y0, z0],
        [x1, y0, z1],
        [x0, y0, z1],
      ];
    case 'pz':
      return [
        [x0, y0, z1],
        [x1, y0, z1],
        [x1, y1, z1],
        [x0, y1, z1],
      ];
    default:
      return [
        [x1, y0, z0],
        [x0, y0, z0],
        [x0, y1, z0],
        [x1, y1, z0],
      ];
  }
}

export const NORMALS = Object.freeze({
  px: [1, 0, 0],
  nx: [-1, 0, 0],
  py: [0, 1, 0],
  ny: [0, -1, 0],
  pz: [0, 0, 1],
  nz: [0, 0, -1],
});

/** Triangles of quads (each [a, b, c, d] of points) of one normal, as a non-indexed geometry. */
function quadsGeometry(quads, normal) {
  const position = new Float32Array(quads.length * 18);
  const normals = new Float32Array(quads.length * 18);
  quads.forEach(([a, b, c, d], q) => {
    [a, b, c, a, c, d].forEach((point, k) => {
      position.set(point, q * 18 + k * 3);
      normals.set(normal, q * 18 + k * 3);
    });
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(position, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
  return g;
}

/**
 * The visible side of a gridded part (see layout.js) as one quad per cell, with the reveals of its
 * openings and the plain sides; `colorOf(cell)` gives the colour of a cell (hex or linear triple).
 * Returns one geometry per colour group, already painted.
 */
function gridGeometry(part, colorOf) {
  const { side, step = Infinity, extra = {}, rect, plain = [] } = part.grid;
  const [x0, y0, z0, x1, y1, z1] = [
    part.min.x,
    part.min.y,
    part.min.z,
    part.max.x,
    part.max.y,
    part.max.z,
  ];
  // u and v of the side: x/y on a wall of the Z axis, z/y on a wall of the X axis, x/z on floor and ceiling
  const axes = {
    pz: { u: 'x', v: 'y', depth: 'z' },
    nz: { u: 'x', v: 'y', depth: 'z' },
    px: { u: 'z', v: 'y', depth: 'x' },
    nx: { u: 'z', v: 'y', depth: 'x' },
    py: { u: 'x', v: 'z', depth: 'y' },
    ny: { u: 'x', v: 'z', depth: 'y' },
  }[side];
  const lo = { x: x0, y: y0, z: z0 };
  const hi = { x: x1, y: y1, z: z1 };
  const whole = {
    u0: lo[axes.u],
    u1: hi[axes.u],
    v0: lo[axes.v],
    v1: hi[axes.v],
  };
  const plane = side[0] === 'p' ? hi[axes.depth] : lo[axes.depth];
  const holes = part.openings ?? [];
  const cells = gridCells(rect ?? whole, step, extra, holes);
  const at = (u0, u1, v0, v1, depthMin, depthMax) => {
    const min = {};
    const max = {};
    min[axes.u] = u0;
    max[axes.u] = u1;
    min[axes.v] = v0;
    max[axes.v] = v1;
    min[axes.depth] = depthMin;
    max[axes.depth] = depthMax;
    return { min, max };
  };
  const pieces = [];
  for (const cell of cells) {
    const { min, max } = at(cell.u0, cell.u1, cell.v0, cell.v1, plane, plane);
    const g = quadsGeometry([faceQuad(side, min, max)], NORMALS[side]);
    pieces.push(paintAll(g, colorOf(cell)));
  }
  // the reveals: the four faces inside an opening, where the wall is cut through
  const base = colorOf(null);
  for (const h of holes) {
    const [d0, d1] = [lo[axes.depth], hi[axes.depth]];
    const sides = axes.u === 'x' ? ['px', 'nx', 'py', 'ny'] : ['pz', 'nz', 'py', 'ny'];
    const ends = [
      [sides[0], at(h.u0, h.u0, h.v0, h.v1, d0, d1)],
      [sides[1], at(h.u1, h.u1, h.v0, h.v1, d0, d1)],
      [sides[2], at(h.u0, h.u1, h.v0, h.v0, d0, d1)],
      [sides[3], at(h.u0, h.u1, h.v1, h.v1, d0, d1)],
    ];
    for (const [faceSide, { min, max }] of ends) {
      pieces.push(paintAll(quadsGeometry([faceQuad(faceSide, min, max)], NORMALS[faceSide]), base));
    }
  }
  const hidden = ['px', 'nx', 'py', 'ny', 'pz', 'nz'].filter((x) => !plain.includes(x));
  if (plain.length) pieces.push(paintAll(solidBox(part.min, part.max, hidden), base));
  return pieces;
}

/** Multiplies the colours of a geometry by the baked light of its vertices (see baked-light.js). */
function bakeLight(geometry, part) {
  const position = geometry.attributes.position;
  const normal = geometry.attributes.normal;
  const color = geometry.attributes.color;
  const centre = {
    x: (part.min.x + part.max.x) / 2,
    y: (part.min.y + part.max.y) / 2,
    z: (part.min.z + part.max.z) / 2,
  };
  // a vertex on the border of a part is sampled a hair inside it: it belongs to this part
  const inside = (value, middle) =>
    value < middle - 1e-3 ? value + 1e-3 : value > middle + 1e-3 ? value - 1e-3 : value;
  const point = { x: 0, y: 0, z: 0 };
  const n = { x: 0, y: 0, z: 0 };
  for (let i = 0; i < position.count; i += 1) {
    point.x = inside(position.getX(i), centre.x);
    point.y = inside(position.getY(i), centre.y);
    point.z = inside(position.getZ(i), centre.z);
    n.x = normal.getX(i);
    n.y = normal.getY(i);
    n.z = normal.getZ(i);
    const f = bakedLight(point, n);
    color.setXYZ(i, color.getX(i) * f[0], color.getY(i) * f[1], color.getZ(i) * f[2]);
  }
  return geometry;
}

/** A geometry without triangles that still has the attributes of the others. */
function emptyGeometry() {
  const g = new THREE.BufferGeometry();
  for (const [name, size] of [
    ['position', 3],
    ['normal', 3],
    ['color', 3],
    ['uv', 2],
  ]) {
    g.setAttribute(name, new THREE.BufferAttribute(new Float32Array(0), size));
  }
  return g;
}

/** Parts that do not take the baked light: unlit things (they carry their own light); a part can also be `unbaked` (the yard). */
const UNBAKED = new Set(['light', 'glow']);
/** Metres per repetition of the straw texture on the bales (the texture repeats 3.4 times per unit). */
const BALE_UV_TILE = 1.2;

/**
 * The fixed building and its decoration as merged geometries by material (vertex colours with the
 * baked light, uv in metres). `shapes` maps a shape name to `(part) => geometry` in the box of the
 * part (decor.js: DECOR_SHAPES); a shape may bring its own `color` attribute.
 *
 * @internal `bake: false` leaves the baked light out (the colours the surfaces have without it); it
 * exists for tests only, the scene always bakes.
 */
export function buildPartGeometries(parts, level = 'low', { shapes = {}, bake = true } = {}) {
  const lists = {
    shell: [],
    wood: [],
    metal: [],
    light: [],
    paving: [],
    brick: [],
    tiles: [],
    rubber: [],
    bales: [],
    glow: [],
  };
  for (const part of parts) {
    const base = partColor(part, level);
    const colorOf = (cell) => {
      const band = part.grid?.band;
      return cell && band && cell.v1 <= band.below + 1e-9 ? band.color : base;
    };
    const pieces = part.grid ? gridGeometry(part, colorOf) : [partGeometry(part, shapes)];
    for (const g of pieces) {
      if (!g.attributes.color) paintAll(g, base);
      projectUv(g, part.material === 'bales' ? BALE_UV_TILE : 1);
      if (bake && !part.unbaked && !UNBAKED.has(part.material)) bakeLight(g, part);
      lists[part.material].push(g);
    }
  }
  const out = {};
  for (const [key, list] of Object.entries(lists)) {
    out[key] = list.length ? mergeGeometries(list, false) : emptyGeometry();
    for (const g of list) g.dispose();
  }
  return out;
}

// --- textures and materials ---------------------------------------------------------------------

function canvasTexture(canvas, repeat) {
  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(repeat, repeat);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.generateMipmaps = true;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.needsUpdate = true;
  return texture;
}

const channel = (v) => Math.max(0, Math.min(255, Math.round(v)));
const rgb255 = (mean, scale = 1) => mean.map((m) => channel((m * 255) / scale));
/** Mean of the brightness factor of a plank in woodCanvas (0.92 .. 1.06). */
const WOOD_PLANK_LIGHT_MEAN = 0.99;

function woodCanvas(size, rng, [baseR, baseG, baseB]) {
  const canvas = createCanvas(size, size);
  const ctx = canvas.getContext('2d');
  const planks = 6;
  const h = size / planks;
  for (let i = 0; i < planks; i += 1) {
    const light = 0.92 + rng() * 0.14;
    ctx.fillStyle = `rgb(${channel(baseR * light)},${channel(baseG * light)},${channel(baseB * light)})`;
    ctx.fillRect(0, i * h, size, h);
    // grain: thin darker lines along the board
    for (let k = 0; k < 9; k += 1) {
      const y = i * h + rng() * h;
      ctx.strokeStyle = `rgba(120,80,40,${0.1 + rng() * 0.12})`;
      ctx.lineWidth = Math.max(1, size / 256);
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.bezierCurveTo(
        size * 0.3,
        y + (rng() - 0.5) * 3,
        size * 0.7,
        y + (rng() - 0.5) * 3,
        size,
        y,
      );
      ctx.stroke();
    }
    // a knot now and then
    if (rng() > 0.45) {
      ctx.fillStyle = 'rgba(110,70,35,0.5)';
      ctx.beginPath();
      ctx.ellipse(rng() * size, i * h + h / 2, size * 0.02, size * 0.012, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    // the gap between two boards
    ctx.fillStyle = 'rgba(80,50,25,0.6)';
    ctx.fillRect(0, i * h, size, Math.max(1, size / 96));
  }
  return canvas;
}

function strawCanvas(size, rng, [baseR, baseG, baseB]) {
  const canvas = createCanvas(size, size);
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = `rgb(${baseR},${baseG},${baseB})`;
  ctx.fillRect(0, 0, size, size);
  const strokes = Math.round((size * size) / 40);
  ctx.lineCap = 'round';
  for (let i = 0; i < strokes; i += 1) {
    const x = rng() * size;
    const y = rng() * size;
    const a = rng() * Math.PI;
    const len = size * (0.02 + rng() * 0.05);
    const t = rng();
    ctx.strokeStyle =
      t > 0.5 ? `rgba(246,232,160,${0.5 + rng() * 0.4})` : `rgba(176,140,70,${0.25 + rng() * 0.3})`;
    ctx.lineWidth = Math.max(1, size / 200);
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + Math.cos(a) * len, y + Math.sin(a) * len);
    ctx.stroke();
  }
  return canvas;
}

/** A 4 x 4 texture in one colour (the stand-in of the textures without a canvas version). */
function plainTexture(mean) {
  const data = new Uint8Array(4 * 4 * 4);
  const [r, g, b] = rgb255(mean);
  for (let i = 0; i < 16; i += 1) data.set([r, g, b, 255], i * 4);
  const texture = new THREE.DataTexture(data, 4, 4, THREE.RGBAFormat);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.magFilter = texture.minFilter = THREE.LinearFilter;
  texture.generateMipmaps = false;
  texture.needsUpdate = true;
  return texture;
}

/** Sets how often a texture repeats per metre of the surface (see TEXTURE_REPEAT_M). */
export function setTextureRepeat(id, texture) {
  const repeat = id === 'stable-straw' ? STRAW_REPEAT : 1 / TEXTURE_REPEAT_M[id];
  texture.repeat.set(repeat, repeat);
  return texture;
}

/**
 * The built-in stand-in of the texture `id` at `edge` px: canvas wood and canvas straw (seed of
 * their own, mean colour of the file), a 4 x 4 plain colour for the rest. Marked `userData.fallback`.
 */
export function createFallbackTexture(id, edge) {
  const mean = FALLBACK_MEAN[id];
  let texture;
  if (id === 'stable-wood') {
    const base = rgb255(mean, WOOD_PLANK_LIGHT_MEAN);
    texture = canvasTexture(woodCanvas(edge, createRng(FALLBACK_SEED[id]), base), 1);
  } else if (id === 'stable-straw') {
    texture = canvasTexture(strawCanvas(edge, createRng(FALLBACK_SEED[id]), rgb255(mean)), 1);
  } else {
    texture = plainTexture(mean);
  }
  texture.userData.fallback = true;
  texture.userData.id = id;
  texture.userData.edge = edge;
  return setTextureRepeat(id, texture);
}

/**
 * The textures of the plan of `level` by id: the file from `assets.textures` where there is one,
 * otherwise its stand-in. A file texture is taken over as it is (the scene owns it from now on). The
 * files were loaded for `assets.level`, which can differ from `level` when the level changed while
 * they loaded: a file counts only where its edge is the edge of the plan of `level`; every other
 * prepared texture is released here, so none stays behind unseen.
 */
export function createStableTextures(level, assets = null) {
  const out = {};
  const files = assets?.textures ?? {};
  const loadedEdge = new Map(stableAssetPlan(assets?.level ?? level).map((e) => [e.id, e.edge]));
  const used = new Set();
  for (const { id, edge } of stableAssetPlan(level)) {
    const file = files[id];
    if (file && loadedEdge.get(id) === edge) {
      file.userData.id = id;
      out[id] = setTextureRepeat(id, file);
      used.add(file);
    } else {
      out[id] = createFallbackTexture(id, edge);
    }
  }
  for (const file of Object.values(files)) if (!used.has(file)) file.dispose();
  return out;
}

/** Which materials show which texture (the ids of stableAssetPlan). */
export const TEXTURE_USERS = Object.freeze({
  'stable-wood': ['wood', 'frontWood'],
  'stable-straw': ['hay', 'bedding', 'bales'],
  'stable-paving': ['paving'],
  'stable-brick': ['brick'],
  'stable-plaster': ['shell'],
  'stable-tiles': ['tiles'],
  'stable-rubber': ['rubber'],
});

/** Every material of the stable by name; fronts and bars dither (see patchReveal). */
export function createStableMaterials(textures) {
  const lambert = (options) => new THREE.MeshLambertMaterial(options);
  const mapped = (id) => lambert({ map: textures[id] ?? null, vertexColors: true });
  const frontWood = patchReveal(mapped('stable-wood'));
  const bars = patchReveal(lambert({ vertexColors: true }));
  return {
    // plaster on "medium" and "high"; on "low" the shell is a plain vertex colour
    shell: mapped('stable-plaster'),
    wood: mapped('stable-wood'),
    paving: mapped('stable-paving'),
    brick: mapped('stable-brick'),
    tiles: mapped('stable-tiles'),
    rubber: mapped('stable-rubber'),
    // the bales of the yard: straw texture, the colour of straw or hay in the vertex colours
    bales: mapped('stable-straw'),
    metal: lambert({ vertexColors: true }),
    lamps: new THREE.MeshBasicMaterial({ vertexColors: true }),
    // light spots and halos: added to what is behind them, black adds nothing, no depth is written
    glow: new THREE.MeshBasicMaterial({
      vertexColors: true,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    }),
    frontWood,
    bars,
    manger: lambert({ vertexColors: true }),
    // the hay is greener than the straw: its colour over the mean of the straw texture
    hay: lambert({
      map: textures['stable-straw'],
      color: new THREE.Color().setRGB(...tintToward('stable-straw', COLORS.hay)),
      side: THREE.DoubleSide,
    }),
    trough: lambert({ vertexColors: true, side: THREE.DoubleSide }),
    // opaque and saturated: a clear surface would show the grey bowl through it and read as empty
    water: lambert({ color: COLORS.water, emissive: 0x0a3a66 }),
    bedding: lambert({ map: textures['stable-straw'] }),
    manure: lambert({ color: COLORS.manure }),
    straw: lambert({ color: COLORS.straw, side: THREE.DoubleSide }),
  };
}

// --- instanced props ---------------------------------------------------------------------------

export const NULL_MATRIX = new THREE.Matrix4().makeScale(0, 0, 0);

const matrix = new THREE.Matrix4();
const position = new THREE.Vector3();
const scaleVector = new THREE.Vector3();
const rotation = new THREE.Quaternion();
const axisY = new THREE.Vector3(0, 1, 0);

/** The shared scratch matrix of position, scale and a turn about Y (use it at once). */
export function compose(x, y, z, sx = 1, sy = 1, sz = 1, rotY = 0) {
  rotation.setFromAxisAngle(axisY, rotY);
  return matrix.compose(position.set(x, y, z), rotation, scaleVector.set(sx, sy, sz));
}

/**
 * An InstancedMesh with every instance hidden (null matrix). `reveal` adds the attributes that
 * patchReveal reads: `aReveal` (per instance, 1 = shown) and, if the geometry has none of its own,
 * `aTint` (per instance, linear colour, white) and `aTintMask` (per vertex, 0 = no tint), so no mesh
 * depends on the default of a missing attribute.
 */
export function instanced(name, geometry, material, count, { reveal = false } = {}) {
  const mesh = new THREE.InstancedMesh(geometry, material, count);
  mesh.name = name;
  mesh.frustumCulled = false;
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  for (let i = 0; i < count; i += 1) mesh.setMatrixAt(i, NULL_MATRIX);
  if (reveal) {
    const attribute = new THREE.InstancedBufferAttribute(new Float32Array(count).fill(1), 1);
    attribute.setUsage(THREE.DynamicDrawUsage);
    geometry.setAttribute('aReveal', attribute);
    if (!geometry.getAttribute('aTint')) {
      const tint = new THREE.InstancedBufferAttribute(new Float32Array(count * 3).fill(1), 3);
      tint.setUsage(THREE.DynamicDrawUsage);
      geometry.setAttribute('aTint', tint);
    }
    if (!geometry.getAttribute('aTintMask')) {
      const vertices = geometry.getAttribute('position').count;
      geometry.setAttribute('aTintMask', new THREE.BufferAttribute(new Float32Array(vertices), 1));
    }
  }
  return mesh;
}

const BOX_COUNT = STABLE_LAYOUT.box.count;
const BOXES = Array.from({ length: BOX_COUNT }, (_, i) => i + 1);

/** The front (wood, bars, rails) and the door of every box; `apply` switches one box. */
export function createFrontSet(materials) {
  const f = STABLE_LAYOUT.front;
  const d = STABLE_LAYOUT.door;
  const l1 = boxLayout(1);
  const plateWidth = l1.front.plates[0].x1 - l1.front.plates[0].x0;
  const v = (x, y, z) => ({ x, y, z });

  // the plate: darker edges, and the lowest 0.09 m of its face darker (the kick strip; STA-025b, A20)
  const sides = paintFaces(
    solidBox(v(0, 0, 0), v(plateWidth, f.woodHeight, f.thickness), ['ny', 'pz']),
    { px: PLATE_EDGE, nx: PLATE_EDGE, py: PLATE_EDGE },
    0xffffff,
  );
  const faceOf = (y0, y1, color) =>
    paintAll(
      quadsGeometry([faceQuad('pz', v(0, y0, 0), v(plateWidth, y1, f.thickness))], NORMALS.pz),
      color,
    );
  const faces = [faceOf(0, KICK_HEIGHT, KICK_COLOR), faceOf(KICK_HEIGHT, f.woodHeight, 0xffffff)];
  const plate = mergeGeometries(
    [sides, ...faces].map((g) => projectUv(g)),
    false,
  );
  for (const g of [sides, ...faces]) g.dispose();

  const door = mergeGeometries(
    [
      solidBox(v(-d.width / 2, 0.02, d.z0), v(d.width / 2, f.woodHeight, d.z1), ['ny']),
      solidBox(v(-d.width / 2, d.height - 0.06, d.z0), v(d.width / 2, d.height, d.z1)),
      solidBox(v(-d.width / 2, f.woodHeight, d.z0), v(-d.width / 2 + 0.05, d.height - 0.06, d.z1)),
      solidBox(v(d.width / 2 - 0.05, f.woodHeight, d.z0), v(d.width / 2, d.height - 0.06, d.z1)),
    ]
      .map((g) => paintAll(g, 0xf2d9b0))
      // the bolt of the door (A15): a galvanised bar, 3 cm high, that travels with the blade and
      // stands out by 0.035 m (z <= 0.145)
      .concat(
        paintFaces(
          solidBox(
            v(-d.width / 2 + 0.12, 1.095, d.z1),
            v(-d.width / 2 + 0.42, 1.125, d.z1 + 0.035),
            ['nz'],
          ),
          { py: BOLT_TOP_COLOR },
          BOLT_COLOR,
        ),
      )
      .map((g) => projectUv(g)),
    false,
  );

  const bar = paintAll(prismGeometry(f.gridTop - f.woodHeight), COLORS.bars);

  // rails of one box in the frame of box 1: top rails over both plates, the running rail of the
  // door and the two posts of the opening
  const run = { y0: f.railY, y1: f.railY + 0.06 };
  const opening = l1.front.opening;
  const railParts = [
    [
      v(l1.front.plates[0].x0, f.gridTop, 0),
      v(l1.front.plates[0].x1, f.gridTop + 0.06, f.thickness),
      COLORS.rail,
    ],
    [
      v(l1.front.plates[1].x0, f.gridTop, 0),
      v(l1.front.plates[1].x1, f.gridTop + 0.06, f.thickness),
      COLORS.rail,
    ],
    [
      v(opening.x0 - 0.03, run.y0, 0.06),
      v(l1.door.openX + d.width / 2 + 0.07, run.y1, 0.12),
      0x6e7881,
    ],
    [v(opening.x0 - 0.08, 0, 0), v(opening.x0, f.railY, DOOR_POST_DEPTH_M), 0xa5927a, ['ny']],
    [v(opening.x1, 0, 0), v(opening.x1 + 0.08, f.railY, DOOR_POST_DEPTH_M), 0xa5927a, ['ny']],
  ];
  const rails = mergeGeometries(
    railParts.map(([min, max, hex, hidden]) => paintAll(solidBox(min, max, hidden), hex)),
    false,
  );

  // per box: the bars of both plates and of the door (the instances of one box are together)
  const plateBars = l1.front.plates.reduce((n, pl) => n + barOffsets(pl.x1 - pl.x0).length, 0);
  const barsPerBox = plateBars + barOffsets(d.width).length;
  const frontWood = instanced('stable-front-wood', plate, materials.frontWood, BOX_COUNT * 2, {
    reveal: true,
  });
  const doors = instanced('stable-door', door, materials.frontWood, BOX_COUNT, { reveal: true });
  const bars = instanced('stable-bars', bar, materials.bars, BOX_COUNT * barsPerBox, {
    reveal: true,
  });
  const railMesh = instanced('stable-rails', rails, materials.bars, BOX_COUNT, { reveal: true });
  const meshes = [frontWood, doors, bars, railMesh];

  const doorBars = barOffsets(d.width);
  const barHeight = d.height - 0.06 - f.woodHeight;

  function write(mesh, index, m, value) {
    mesh.setMatrixAt(index, m);
    mesh.geometry.getAttribute('aReveal').setX(index, value);
  }

  /**
   * Sets the front of one box: `reveal` 0..1 (0 = gone), `door` 0..1 (0 closed, 1 open). Everything
   * of the front has a null matrix at reveal 0; the position of the door is kept all the same.
   */
  function apply(box, { reveal = 1, door: open = 0 } = {}) {
    const l = boxLayout(box);
    const index = box - 1;
    const hidden = reveal <= 0;
    const m = (matrixOf) => (hidden ? NULL_MATRIX : matrixOf);
    l.front.plates.forEach((p, k) => {
      write(frontWood, index * 2 + k, m(compose(p.x0, 0, 0)), reveal);
    });
    const doorX = l.door.closedX + open * (l.door.openX - l.door.closedX);
    write(doors, index, m(compose(doorX, 0, 0)), reveal);
    write(railMesh, index, m(compose(l.x0, 0, 0)), reveal);
    let k = 0;
    for (const p of l.front.plates) {
      for (const off of barOffsets(p.x1 - p.x0)) {
        write(
          bars,
          index * barsPerBox + k,
          m(compose(p.x0 + off, f.woodHeight, f.thickness / 2)),
          reveal,
        );
        k += 1;
      }
    }
    for (const off of doorBars) {
      write(
        bars,
        index * barsPerBox + k,
        m(
          compose(
            doorX - d.width / 2 + off,
            f.woodHeight,
            (d.z0 + d.z1) / 2,
            1,
            barHeight / (f.gridTop - f.woodHeight),
            1,
          ),
        ),
        reveal,
      );
      k += 1;
    }
    for (const mesh of meshes) {
      mesh.instanceMatrix.needsUpdate = true;
      mesh.geometry.getAttribute('aReveal').needsUpdate = true;
    }
  }

  for (const box of BOXES) apply(box, { reveal: 1, door: 0 });
  return { frontWood, door: doors, bars, rails: railMesh, meshes, apply };
}

// --- manger, hay, trough, water -------------------------------------------------------------------

/** The heap rises 0.22 m over the rim of the manger, so the hay overflows the lip. */
const HAY_OVER_RIM_M = 0.22;

/**
 * Hay in the manger at amount k 0..1. The heap is made at full size and shrinks uniformly about
 * the middle of the manger floor (scale k), so the part below the rim always stays inside the
 * manger (see hayGeometry).
 */
export function hayShape(k) {
  const m = boxLayout(1).manger;
  const base = m.rim - m.depth;
  const height = (m.rim + HAY_OVER_RIM_M - base) * k;
  return { base, height, top: base + height, scale: k, x: m.center.x, z: m.center.z };
}

const WATER_UNDER_RIM_LITTLE_M = 0.04; // k = 0: a little water, 4 cm under the rim
const WATER_UNDER_RIM_M = 0.004; // k = 1: nearly to the rim
const BOWL_WALL_THICKNESS = 0.02;
const GAUGE_WIDTH_M = 0.07; // blue column of the level gauge
const GAUGE_STAND_M = 0.012; // the column starts this far under the lowest water level
const GAUGE_STRETCH = 7; // the column is this many times as tall as the water is over its foot
const GAUGE_FRAME_HEIGHT_M = 0.36; // holds the full column with 1.4 cm to spare
const GAUGE_FRAME_HALF_WIDTH_M = 0.05;
const GAUGE_FRAME_DEPTH_M = 0.03;
/** Distance of the face of the gauge column from the rear wall. */
const GAUGE_FILL_GAP_M = GAUGE_FRAME_DEPTH_M + 0.005;

/**
 * Water in the trough at amount k 0..1. The bowl is wide and shallow, so that from the aisle (a
 * view of about 7 degrees down) the surface is seen at both levels: a little is 4 cm under the
 * rim, full nearly at the rim. The disc keeps its size. Because a level that is only centimetres
 * apart cannot be told apart from a distance, a level gauge stands on the rear wall behind the
 * bowl, over the rim: its blue column is `gauge.base .. gauge.top` (a few centimetres when there is
 * a little, a third of a metre when it is full).
 */
export function waterShape(k) {
  const t = boxLayout(1).trough;
  const low = t.rim - WATER_UNDER_RIM_LITTLE_M;
  const full = t.rim - WATER_UNDER_RIM_M;
  const y = low + (full - low) * k;
  const base = low - GAUGE_STAND_M;
  return {
    y,
    radius: t.radius - BOWL_WALL_THICKNESS - 0.004,
    x: t.center.x,
    z: t.center.z,
    gauge: { base, top: base + (y - base) * GAUGE_STRETCH },
  };
}

function mangerGeometry() {
  const m = boxLayout(1).manger;
  const w = m.wall;
  const v = (x, y, z) => ({ x, y, z });
  const floorY = m.rim - m.depth;
  const outer = COLORS.mangerOuter;
  const inner = COLORS.mangerInner;
  const piece = (min, max, faces, hidden) =>
    paintFaces(solidBox(min, max, hidden), { py: 0xcfa36a, ...faces }, outer);
  // The floor is only as large as the inside and the walls go down to the bottom, so no light top
  // face lies outside the inside and no wall ends on a slab (no seam).
  return mergeGeometries(
    [
      piece(v(m.min.x, m.min.y, m.min.z + w), v(m.max.x - w, floorY, m.max.z - w), { py: inner }, [
        'ny',
        'nx',
        'nz',
        'pz',
        'px',
      ]),
      piece(v(m.min.x, m.min.y, m.min.z), v(m.max.x - w, m.rim, m.min.z + w), { pz: inner }, [
        'ny',
        'nx',
      ]),
      piece(v(m.min.x, m.min.y, m.max.z - w), v(m.max.x - w, m.rim, m.max.z), { nz: inner }, [
        'ny',
        'nx',
      ]),
      piece(v(m.max.x - w, m.min.y, m.min.z), v(m.max.x, m.rim, m.max.z), { nx: inner }, ['ny']),
    ],
    false,
  );
}

function troughGeometry() {
  const t = boxLayout(1).trough;
  const floorY = t.rim - t.depth;
  // profile (radius, height) of a wide shallow bowl with a straight inner wall: outer wall up to
  // the rim, then the inner wall down (eight sides: the stable has to stay within its triangle
  // budget; the floor stays open: the water always covers it)
  const profile = [
    [0.1, floorY - 0.03],
    [t.radius + 0.01, t.rim],
    [t.radius - BOWL_WALL_THICKNESS, t.rim],
    [t.radius - BOWL_WALL_THICKNESS, floorY],
  ];
  const bowl = new THREE.LatheGeometry(
    profile.map(([x, y]) => new THREE.Vector2(x, y)),
    8,
  ).toNonIndexed();
  bowl.translate(t.center.x, 0, t.center.z);
  // light enamel inside (the water and the empty band over it stand out), grey outside
  const normal = bowl.attributes.normal;
  const position = bowl.attributes.position;
  const colors = new Float32Array(position.count * 3);
  for (let i = 0; i < position.count; i += 1) {
    const inward =
      normal.getX(i) * (position.getX(i) - t.center.x) +
        normal.getZ(i) * (position.getZ(i) - t.center.z) <
      0;
    tmpColor.set(inward ? COLORS.enamel : COLORS.trough).toArray(colors, i * 3);
  }
  bowl.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  // bracket arm from the head wall to the underside of the bowl
  const arm = solidBox(
    { x: boxLayout(1).x0, y: floorY - 0.09, z: t.center.z - 0.04 },
    { x: t.center.x, y: floorY - 0.03, z: t.center.z + 0.04 },
    ['nx', 'ny', 'pz', 'px'],
  );
  paintAll(arm, 0x8e9aa3);
  // the frame of the level gauge on the rear wall, over the rim, in line with the bowl
  const back = -STABLE_LAYOUT.box.depth;
  const frame = solidBox(
    {
      x: t.center.x - GAUGE_FRAME_HALF_WIDTH_M,
      y: gaugeBase() - 0.01,
      z: back,
    },
    {
      x: t.center.x + GAUGE_FRAME_HALF_WIDTH_M,
      y: gaugeBase() - 0.01 + GAUGE_FRAME_HEIGHT_M,
      z: back + GAUGE_FRAME_DEPTH_M,
    },
    ['nx', 'ny', 'nz', 'py'],
  );
  paintAll(frame, COLORS.enamel);
  return mergeGeometries([bowl, arm, frame], false);
}

/** Height of the foot of the gauge column. */
const gaugeBase = () => waterShape(0).gauge.base;

/**
 * Water of one box in the space of its instance: the disc is one unit wide (the instance scales it
 * to the radius) and lies at `y = 1`, the blue column of the level gauge stands from `y = 0` to
 * `y = GAUGE_STRETCH`. The instance origin is the foot of the column and its height scale is the
 * height of the water over that foot, so one matrix places both: the disc at the water level and
 * a column that is GAUGE_STRETCH times as tall as that height.
 */
function waterGeometry() {
  const t = boxLayout(1).trough;
  const radius = waterShape(0).radius;
  const disc = new THREE.CircleGeometry(1, 8);
  disc.rotateX(-Math.PI / 2);
  disc.translate(0, 1, 0);
  const column = new THREE.PlaneGeometry(GAUGE_WIDTH_M / radius, GAUGE_STRETCH);
  column.translate(
    0,
    GAUGE_STRETCH / 2,
    (-STABLE_LAYOUT.box.depth + GAUGE_FILL_GAP_M - t.center.z) / radius,
  );
  const merged = mergeGeometries([disc, column], false);
  disc.dispose();
  column.dispose();
  return merged;
}

/**
 * A heap of loose hay in metres, at full size, about the middle of the manger floor (x, z) and
 * with the floor of the manger at y = 0: a ragged eight-sided mound, a few spiky tufts and thin
 * blades. Most blades stick up or sideways from the top of the heap, some hang over the lip. Below
 * the rim (y < `rimY`) the mound is inside the inner box of the manger; above it, it widens over
 * the lip. Everything that is not a hanging blade lies inside the cone from the floor centre
 * through the rim, so it also stays inside the walls when the instance shrinks about that centre.
 * The jitter is fixed by `rng`, so every box has the same heap. The first
 * `userData.domeVertexCount` vertices are the ones inside the cone, the rest hangs over the lip.
 */
function hayGeometry(rng) {
  const m = boxLayout(1).manger;
  const rimY = m.depth; // rim height over the manger floor
  const top = rimY + HAY_OVER_RIM_M;
  const halfX = (m.max.x - m.min.x) / 2;
  const halfZ = (m.max.z - m.min.z) / 2;
  const inner = { x: halfX - m.wall - 0.006, z: halfZ - m.wall - 0.006 };
  // The mound is two cones: from the middle of the floor out to one ragged ring over the lip, and
  // from that ring (on the wall tops, just over the rim) up to the apex. The first cone crosses the rim inside the inner box (the ring
  // lies inside the cone from the floor centre through the rim), so it needs no ring of its own:
  // triangles are scarce (static budget of the stable).
  const ringY = rimY + 0.02;
  const ring = { y: ringY, x: inner.x + m.wall / 2, z: inner.z + m.wall / 2 };
  // the cone from the floor centre through the rim: x <= inner.x / rimY * y above the rim
  const cone = { x: inner.x / rimY, z: inner.z / rimY };
  const coneMargin = 0.012;
  const insideCone = (point) => {
    const lx = Math.max(0, cone.x * point.y - coneMargin);
    const lz = Math.max(0, cone.z * point.y - coneMargin);
    point.x = Math.min(lx, Math.max(-lx, point.x));
    point.z = Math.min(lz, Math.max(-lz, point.z));
    point.y = Math.min(top, point.y); // nothing is higher than the apex (hayShape.top)
    return point;
  };
  const SIDES = 8;
  const vertices = [];
  // the ring runs along the rectangle of the manger: the corners are vertices (odd i), so that no
  // gap is left to see the floor of the manger through
  const ringPoints = Array.from({ length: SIDES }, (_, i) => {
    const a = ((i + (i % 2 === 0 ? (rng() - 0.5) * 0.6 : 0)) / SIDES) * Math.PI * 2;
    const [c, sn] = [Math.cos(a), Math.sin(a)];
    const square = 1 / Math.max(Math.abs(c), Math.abs(sn));
    const grow = i % 2 === 0 ? 1 + (rng() - 0.5) * 0.12 : 1 - rng() * 0.08; // ragged
    const y = ring.y + rng() * (i % 2 === 0 ? 0.07 : 0.03); // lumpy: some vertices sit higher
    const limitX = Math.min(ring.x * grow, cone.x * y);
    const limitZ = Math.min(ring.z * grow, cone.z * y);
    return new THREE.Vector3(c * square * limitX, y, sn * square * limitZ);
  });
  const floorCentre = new THREE.Vector3(0, 0, 0);
  const apex = new THREE.Vector3((rng() - 0.5) * 0.14, top, (rng() - 0.5) * 0.14);
  for (let i = 0; i < SIDES; i += 1) {
    const [a, b] = [ringPoints[i], ringPoints[(i + 1) % SIDES]];
    vertices.push(floorCentre, b, a, a, apex, b);
  }
  const parts = [new THREE.BufferGeometry().setFromPoints(vertices)];

  // a point on the surface of the upper heap (the top cone), buried a little so it has a root
  const onHeap = (radius, angle) => {
    const y = top - (top - ringY) * radius - 0.02;
    const reach = Math.min(1, radius) * 0.9;
    return new THREE.Vector3(Math.cos(angle) * ring.x * reach, y, Math.sin(angle) * ring.z * reach);
  };
  const pointed = (list) => {
    // a thin strip along `list` (points) that ends in a tip; `lateral` is its flat direction
    const out = [];
    for (let i = 0; i + 1 < list.length; i += 1) {
      const [l0, r0] = list[i];
      const [l1, r1] = list[i + 1];
      if (i + 2 === list.length) out.push(l0, r0, l1);
      else out.push(l0, r0, l1, r0, r1, l1);
    }
    return new THREE.BufferGeometry().setFromPoints(out);
  };
  let maxBladeWidth = 0;
  /** A blade (one thin triangle) from `start` along `heading` (unit, horizontal), lifted by `lift`. */
  const blade = (start, heading, length, lift, width) => {
    const lateral = new THREE.Vector3(-heading.z, 0, heading.x).multiplyScalar(width / 2);
    const tip = insideCone(
      start
        .clone()
        .addScaledVector(heading, length)
        .add(new THREE.Vector3(0, lift, 0)),
    );
    maxBladeWidth = Math.max(maxBladeWidth, width);
    return pointed([
      [start.clone().sub(lateral), start.clone().add(lateral)],
      [tip, tip.clone()],
    ]);
  };
  const heading = (angle) => new THREE.Vector3(Math.cos(angle), 0, Math.sin(angle));

  // spiky tufts: three-sided needles that lean outwards from the upper heap
  const tufts = [];
  const TUFTS = 3;
  for (let i = 0; i < TUFTS; i += 1) {
    const angle = ((i + rng() * 0.6) / TUFTS) * Math.PI * 2;
    const root = onHeap(0.35 + rng() * 0.3, angle);
    const lean = heading(angle + (rng() - 0.5) * 0.8);
    const tip = insideCone(
      root
        .clone()
        .addScaledVector(lean, 0.04 + rng() * 0.03)
        .add(new THREE.Vector3(0, 0.07 + rng() * 0.04, 0)),
    );
    const foot = [0, 1, 2].map((k) => {
      const a = (k / 3) * Math.PI * 2 + rng();
      return root.clone().add(new THREE.Vector3(Math.cos(a) * 0.022, 0, Math.sin(a) * 0.022));
    });
    tufts.push(
      new THREE.BufferGeometry().setFromPoints([
        ...foot.flatMap((p, k) => [p, foot[(k + 1) % 3], tip]),
      ]),
    );
  }

  // free blades: stick up or sideways out of the top of the heap
  const free = [];
  const FREE_BLADES = 8;
  for (let i = 0; i < FREE_BLADES; i += 1) {
    const angle = ((i + rng()) / FREE_BLADES) * Math.PI * 2;
    const start = onHeap(0.1 + rng() * 0.75, angle);
    const sideways = i % 3 === 0; // every third one lies out sideways
    free.push(
      blade(
        start,
        heading(angle + (rng() - 0.5) * 1.2),
        0.09 + rng() * 0.08,
        sideways ? 0.01 + rng() * 0.04 : 0.07 + rng() * 0.07,
        0.008 + rng() * 0.006,
      ),
    );
  }
  const dome = mergeGeometries([...parts, ...tufts, ...free], false);
  for (const g of [...parts, ...tufts, ...free]) g.dispose();

  // blades over the lip: out from the surface, over the rim, then down along the outside of the
  // wall (not on the side of the head wall and not towards the rear wall, which nobody sees).
  // Everything below the rim lies outside the outer box.
  const hanging = [];
  const sides = [
    { axis: 'x', along: -0.12 },
    { axis: 'x', along: 0.1 },
    { axis: 'z', along: -0.07 },
    { axis: 'z', along: 0.09 },
  ];
  for (const { axis, along } of sides) {
    const half = axis === 'x' ? halfX : halfZ;
    const t = along + (rng() - 0.5) * 0.03;
    const w = 0.009 + rng() * 0.005;
    const point = (distance, y, lateral) =>
      axis === 'x'
        ? new THREE.Vector3(distance, y, t + lateral)
        : new THREE.Vector3(t + lateral, y, distance);
    const inside = (axis === 'x' ? inner.x : inner.z) - 0.01;
    const path = [
      [inside, rimY + 0.07],
      [half + 0.03, rimY + 0.05],
      [half + 0.045, rimY - 0.11 - rng() * 0.05],
    ];
    maxBladeWidth = Math.max(maxBladeWidth, w);
    hanging.push(
      pointed(
        path.map(([d, y], i) =>
          i + 1 === path.length
            ? [point(d, y, 0), point(d, y, 0)]
            : [point(d, y, -w / 2), point(d, y, w / 2)],
        ),
      ),
    );
  }
  const all = [dome, ...hanging];
  for (const g of all) {
    g.setAttribute('uv', new THREE.BufferAttribute(uvOfXZ(g), 2));
    g.computeVertexNormals();
  }
  const merged = mergeGeometries(all, false);
  merged.userData.domeVertexCount = dome.attributes.position.count;
  merged.userData.blades = { count: FREE_BLADES + hanging.length, maxWidth: maxBladeWidth };
  merged.userData.tufts = TUFTS;
  for (const g of all) g.dispose();
  return merged;
}

/** uv in metres from the plan of the points (the straw texture repeats over the heap). */
function uvOfXZ(geometry) {
  const position = geometry.attributes.position;
  const uv = new Float32Array(position.count * 2);
  for (let i = 0; i < position.count; i += 1) {
    uv[i * 2] = position.getX(i) * 2 + position.getY(i);
    uv[i * 2 + 1] = position.getZ(i) * 2 + position.getY(i);
  }
  return uv;
}

/** Manger, hay, trough and water of every box. */
export function createFittings(materials, rng) {
  if (typeof rng !== 'function') throw new TypeError('createFittings needs the scene rng');
  const manger = instanced('stable-manger', mangerGeometry(), materials.manger, BOX_COUNT);
  const trough = instanced('stable-trough', troughGeometry(), materials.trough, BOX_COUNT);
  const hay = instanced('stable-hay', hayGeometry(rng), materials.hay, BOX_COUNT);
  const water = instanced('stable-water', waterGeometry(), materials.water, BOX_COUNT);

  for (const box of BOXES) {
    const x0 = boxLayout(box).x0;
    manger.setMatrixAt(box - 1, compose(x0, 0, 0));
    trough.setMatrixAt(box - 1, compose(x0, 0, 0));
  }
  manger.instanceMatrix.needsUpdate = true;
  trough.instanceMatrix.needsUpdate = true;

  /** Hay amount k 0..1 of one box (0: gone). */
  function setHay(box, k) {
    const s = hayShape(Math.min(1, Math.max(0, k)));
    const x0 = boxLayout(box).x0;
    hay.setMatrixAt(
      box - 1,
      s.height <= 1e-4 ? NULL_MATRIX : compose(x0 + s.x, s.base, s.z, s.scale, s.scale, s.scale),
    );
    hay.instanceMatrix.needsUpdate = true;
  }

  /** Water amount k 0..1 of one box (0: a little, 1: full). */
  function setWater(box, k) {
    const s = waterShape(Math.min(1, Math.max(0, k)));
    const x0 = boxLayout(box).x0;
    water.setMatrixAt(
      box - 1,
      compose(x0 + s.x, s.gauge.base, s.z, s.radius, s.y - s.gauge.base, s.radius),
    );
    water.instanceMatrix.needsUpdate = true;
  }

  for (const box of BOXES) {
    setHay(box, 0);
    setWater(box, 0);
  }
  return { manger, hay, trough, water, meshes: [manger, hay, trough, water], setHay, setWater };
}
