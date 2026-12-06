// The things in the stable (STA-012): textures and materials, the fixed building as merged
// geometry, the fronts of the boxes (wood, bars, door, rails) that fade in and out by ordered
// dithering, and manger, hay, trough and water. Everything is made at run time (rule 2 of the
// springreiten concept: no image, font or model files). Positions come from layout.js only.
//
//   createStableTextures(level, rng)      { wood, straw } canvas textures, 128 / 256 / 512 per level
//   createStableMaterials(textures)       every material of the stable by name
//   buildPartGeometries(parts)            { shell, wood, metal, light } merged from stableParts()
//   createFrontSet(materials)             the switchable fronts: apply(box, { reveal, door })
//   createFittings(materials)             manger, hay, trough, water: setHay(box, k), setWater(box, k)
//   patchReveal(material)                 ordered dithering by the instance attribute `aReveal`
//
// Fronts and fittings are InstancedMeshes with one instance per box (several per box, in the order
// of the boxes). A hidden instance has a null matrix: it is not drawn and no ray hits it.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { STABLE_LAYOUT, barOffsets, boxLayout } from './layout.js';
import { createCanvas } from '../textures.js';
import { STABLE_TEXTURES } from './stable-budget.js';

export const REVEAL_KEY = 'stable-reveal';

/** Thresholds of the 4 x 4 Bayer matrix (the same numbers are in the fragment shader). */
export const BAYER_4X4 = Object.freeze([0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5]);

/** Mirrors the shader: is the pixel (x, y) drawn at this reveal value (0 = hidden .. 1 = shown)? */
export function ditherVisible(reveal, x, y) {
  const threshold = (BAYER_4X4[(((y % 4) + 4) % 4) * 4 + (((x % 4) + 4) % 4)] + 0.5) / 16;
  return reveal > threshold;
}

/** Hooks the dithering into a Lambert material: an instance attribute `aReveal` 0..1 fades it out. */
export function patchReveal(material) {
  material.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        '#include <common>\nattribute float aReveal;\nvarying float vReveal;',
      )
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvReveal = aReveal;');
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
  hay: 0xc9b35a,
  trough: 0xb9c2c9,
  water: 0x5fb4e6,
  manure: 0x6b4a2b,
  straw: 0xe0c36a,
  woodWall: 0xf4e2c4,
  mangerOuter: 0xb98a54,
  mangerInner: 0xfff1d0,
  bars: 0x8f9aa5,
});

const PART_COLORS = [
  [/^washBay\.floor/, 0xa9c4d6],
  [/^floor/, 0xd2c9b6],
  [/^ceiling/, 0xf6f1e6],
  [/^beam/, 0xb58b5c],
  [
    /^(rearWall|partition)\.[^.]*\.?(lower|wood)$|^rearWall\.lower|^partition\.\d+\.wood/,
    COLORS.woodWall,
  ],
  [/^partition\.\d+\.(rail|base)/, 0xb58b5c],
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

function partColor(name) {
  for (const [pattern, hex] of PART_COLORS) if (pattern.test(name)) return hex;
  return SHELL_COLOR;
}

// --- geometry helpers ---------------------------------------------------------------------------

const tmpColor = new THREE.Color();

function paintAll(geometry, hex) {
  const n = geometry.attributes.position.count;
  const colors = new Float32Array(n * 3);
  tmpColor.set(hex);
  for (let i = 0; i < n; i += 1) tmpColor.toArray(colors, i * 3);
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
    const ax =
      Math.abs(x) > 0.5
        ? x > 0
          ? 'px'
          : 'nx'
        : Math.abs(y) > 0.5
          ? y > 0
            ? 'py'
            : 'ny'
          : z > 0
            ? 'pz'
            : 'nz';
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

const solidBox = (min, max) => {
  const g = new THREE.BoxGeometry(max.x - min.x, max.y - min.y, max.z - min.z);
  g.translate((min.x + max.x) / 2, (min.y + max.y) / 2, (min.z + max.z) / 2);
  return g.toNonIndexed();
};

const PRISM_RADIUS = STABLE_LAYOUT.front.barWidth / 2;

/** A vertical bar with a triangular cross section (6 triangles), its foot at `y = 0`. */
function prismGeometry(height) {
  const g = new THREE.CylinderGeometry(PRISM_RADIUS, PRISM_RADIUS, height, 3, 1, true);
  g.translate(0, height / 2, 0);
  return g.toNonIndexed();
}

/** A bar of a part box (shape 'prism') or the box itself. */
function partGeometry(part) {
  if (part.shape !== 'prism') return solidBox(part.min, part.max);
  const g = prismGeometry(part.max.y - part.min.y);
  g.translate((part.min.x + part.max.x) / 2, part.min.y, (part.min.z + part.max.z) / 2);
  return g;
}

/** The fixed building as four merged geometries (vertex colours, uv in metres). */
export function buildPartGeometries(parts) {
  const lists = { shell: [], wood: [], metal: [], light: [] };
  for (const part of parts) {
    const g = partGeometry(part);
    paintAll(g, partColor(part.name));
    projectUv(g);
    lists[part.material].push(g);
  }
  const out = {};
  for (const [key, list] of Object.entries(lists)) {
    out[key] = list.length ? mergeGeometries(list, false) : new THREE.BufferGeometry();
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

function woodCanvas(size, rng) {
  const canvas = createCanvas(size, size);
  const ctx = canvas.getContext('2d');
  const planks = 6;
  const h = size / planks;
  for (let i = 0; i < planks; i += 1) {
    const light = 0.92 + rng() * 0.14;
    ctx.fillStyle = `rgb(${channel(214 * light)},${channel(176 * light)},${channel(122 * light)})`;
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

function strawCanvas(size, rng) {
  const canvas = createCanvas(size, size);
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#e6d28e';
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

/** Wood (one tile per metre) and straw (three tiles over a box floor) at the size of the level. */
export function createStableTextures(level, rng) {
  const size = STABLE_TEXTURES[level] ?? STABLE_TEXTURES.low;
  const wood = canvasTexture(woodCanvas(size, rng), 1);
  const straw = canvasTexture(strawCanvas(size, rng), 3);
  return { wood, straw, size };
}

/** Every material of the stable by name; fronts and bars dither (see patchReveal). */
export function createStableMaterials(textures) {
  const lambert = (options) => new THREE.MeshLambertMaterial(options);
  const frontWood = patchReveal(lambert({ map: textures.wood, vertexColors: true }));
  const bars = patchReveal(lambert({ vertexColors: true }));
  return {
    shell: lambert({ vertexColors: true }),
    wood: lambert({ map: textures.wood, vertexColors: true }),
    metal: lambert({ vertexColors: true }),
    lamps: new THREE.MeshBasicMaterial({ vertexColors: true }),
    frontWood,
    bars,
    manger: lambert({ vertexColors: true }),
    hay: lambert({ map: textures.straw, color: COLORS.hay }),
    trough: lambert({ vertexColors: true, side: THREE.DoubleSide }),
    water: new THREE.MeshPhongMaterial({
      color: COLORS.water,
      specular: 0xffffff,
      shininess: 90,
      transparent: true,
      opacity: 0.85,
    }),
    bedding: lambert({ map: textures.straw }),
    manure: lambert({ color: COLORS.manure }),
    straw: lambert({ color: COLORS.straw, side: THREE.DoubleSide }),
  };
}

// --- instanced props ---------------------------------------------------------------------------

export const NULL_MATRIX = new THREE.Matrix4().makeScale(0, 0, 0);

const matrix = new THREE.Matrix4();
const position = new THREE.Vector3();
const scaleVector = new THREE.Vector3();
const identity = new THREE.Quaternion();

function compose(x, y, z, sx = 1, sy = 1, sz = 1) {
  return matrix.compose(position.set(x, y, z), identity, scaleVector.set(sx, sy, sz));
}

function instanced(name, geometry, material, count, { reveal = false } = {}) {
  const mesh = new THREE.InstancedMesh(geometry, material, count);
  mesh.name = name;
  mesh.frustumCulled = false;
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  for (let i = 0; i < count; i += 1) mesh.setMatrixAt(i, NULL_MATRIX);
  if (reveal) {
    const attribute = new THREE.InstancedBufferAttribute(new Float32Array(count).fill(1), 1);
    attribute.setUsage(THREE.DynamicDrawUsage);
    geometry.setAttribute('aReveal', attribute);
  }
  return mesh;
}

const BOXES = Array.from({ length: STABLE_LAYOUT.box.count }, (_, i) => i + 1);

/** The front (wood, bars, rails) and the door of every box; `apply` switches one box. */
export function createFrontSet(materials) {
  const f = STABLE_LAYOUT.front;
  const d = STABLE_LAYOUT.door;
  const l1 = boxLayout(1);
  const plateWidth = l1.front.plates[0].x1 - l1.front.plates[0].x0;
  const v = (x, y, z) => ({ x, y, z });

  const plate = solidBox(v(0, 0, f.thickness * 0), v(plateWidth, f.woodHeight, f.thickness));
  paintAll(plate, 0xffffff);
  projectUv(plate);

  const door = mergeGeometries(
    [
      solidBox(v(-d.width / 2, 0.02, d.z0), v(d.width / 2, f.woodHeight, d.z1)),
      solidBox(v(-d.width / 2, d.height - 0.06, d.z0), v(d.width / 2, d.height, d.z1)),
      solidBox(v(-d.width / 2, f.woodHeight, d.z0), v(-d.width / 2 + 0.05, d.height - 0.06, d.z1)),
      solidBox(v(d.width / 2 - 0.05, f.woodHeight, d.z0), v(d.width / 2, d.height - 0.06, d.z1)),
    ].map((g) => projectUv(paintAll(g, 0xf2d9b0))),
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
      0xb58b5c,
    ],
    [
      v(l1.front.plates[1].x0, f.gridTop, 0),
      v(l1.front.plates[1].x1, f.gridTop + 0.06, f.thickness),
      0xb58b5c,
    ],
    [
      v(opening.x0 - 0.03, run.y0, 0.06),
      v(l1.door.openX + d.width / 2 + 0.07, run.y1, 0.12),
      0x6e7881,
    ],
    [v(opening.x0 - 0.08, 0, 0), v(opening.x0, f.railY, 0.08), 0xa5927a],
    [v(opening.x1, 0, 0), v(opening.x1 + 0.08, f.railY, 0.08), 0xa5927a],
  ];
  const rails = mergeGeometries(
    railParts.map(([min, max, hex]) => paintAll(solidBox(min, max), hex)),
    false,
  );

  const frontWood = instanced('stable-front-wood', plate, materials.frontWood, 16, {
    reveal: true,
  });
  const doors = instanced('stable-door', door, materials.frontWood, 8, { reveal: true });
  const bars = instanced('stable-bars', bar, materials.bars, 8 * 24, { reveal: true });
  const railMesh = instanced('stable-rails', rails, materials.bars, 8, { reveal: true });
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
        write(bars, index * 24 + k, m(compose(p.x0 + off, f.woodHeight, f.thickness / 2)), reveal);
        k += 1;
      }
    }
    for (const off of doorBars) {
      write(
        bars,
        index * 24 + k,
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

/** Hay in the manger at amount k 0..1: a mound that rises from the floor of the manger. */
export function hayShape(k) {
  const m = boxLayout(1).manger;
  const base = m.rim - m.depth;
  const height = (m.rim + 0.12 - base) * k;
  return {
    base,
    height,
    top: base + height,
    rx: (m.max.x - m.min.x) / 2 - 0.045,
    rz: (m.max.z - m.min.z) / 2 - 0.04,
    x: m.center.x,
    z: m.center.z,
  };
}

const WATER_RADIUS = 0.145;

/** Water in the trough at amount k 0..1: a little at the bottom, or up to 1.5 cm below the rim. */
export function waterShape(k) {
  const t = boxLayout(1).trough;
  const low = t.rim - t.depth + 0.02;
  const full = t.rim - 0.015;
  return {
    y: low + (full - low) * k,
    radius: WATER_RADIUS * (0.6 + 0.4 * k),
    x: t.center.x,
    z: t.center.z,
  };
}

function mangerGeometry() {
  const m = boxLayout(1).manger;
  const w = m.wall;
  const v = (x, y, z) => ({ x, y, z });
  const floorY = m.rim - m.depth;
  const outer = COLORS.mangerOuter;
  const inner = COLORS.mangerInner;
  const piece = (min, max, faces) =>
    paintFaces(solidBox(min, max), { py: 0xcfa36a, ...faces }, outer);
  return mergeGeometries(
    [
      piece(v(m.min.x, m.min.y, m.min.z), v(m.max.x, floorY, m.max.z), { py: inner }),
      piece(v(m.min.x + w, floorY, m.min.z), v(m.max.x - w, m.rim, m.min.z + w), { pz: inner }),
      piece(v(m.min.x + w, floorY, m.max.z - w), v(m.max.x - w, m.rim, m.max.z), { nz: inner }),
      piece(v(m.max.x - w, floorY, m.min.z), v(m.max.x, m.rim, m.max.z), { nx: inner }),
    ],
    false,
  );
}

function troughGeometry() {
  const t = boxLayout(1).trough;
  // profile (radius, height) of a shallow bowl: outer wall up to the rim, inner wall down (four
  // segments and six sides: the stable has to stay within its triangle budget)
  const profile = [
    [0.1, t.rim - t.depth - 0.03],
    [t.radius + 0.01, t.rim],
    [t.radius - 0.02, t.rim],
    [0.1, t.rim - t.depth],
    [0, t.rim - t.depth],
  ];
  const bowl = new THREE.LatheGeometry(
    profile.map(([x, y]) => new THREE.Vector2(x, y)),
    6,
  ).toNonIndexed();
  bowl.translate(t.center.x, 0, t.center.z);
  paintAll(bowl, COLORS.trough);
  // bracket arm from the head wall to the underside of the bowl
  const arm = solidBox(
    { x: boxLayout(1).x0, y: t.rim - t.depth - 0.09, z: t.center.z - 0.04 },
    { x: t.center.x, y: t.rim - t.depth - 0.03, z: t.center.z + 0.04 },
  );
  paintAll(arm, 0x8e9aa3);
  return mergeGeometries([bowl, arm], false);
}

/** Manger, hay, trough and water of every box. */
export function createFittings(materials) {
  const manger = instanced('stable-manger', mangerGeometry(), materials.manger, 8);
  const trough = instanced('stable-trough', troughGeometry(), materials.trough, 8);
  const hayGeometry = new THREE.SphereGeometry(
    1,
    7,
    2,
    0,
    Math.PI * 2,
    0,
    Math.PI / 2,
  ).toNonIndexed();
  const hay = instanced('stable-hay', hayGeometry, materials.hay, 8);
  const waterGeometry = new THREE.CircleGeometry(1, 10);
  waterGeometry.rotateX(-Math.PI / 2);
  const water = instanced('stable-water', waterGeometry, materials.water, 8);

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
      s.height <= 1e-4 ? NULL_MATRIX : compose(x0 + s.x, s.base, s.z, s.rx, s.height, s.rz),
    );
    hay.instanceMatrix.needsUpdate = true;
  }

  /** Water amount k 0..1 of one box (0: a little, 1: full). */
  function setWater(box, k) {
    const s = waterShape(Math.min(1, Math.max(0, k)));
    const x0 = boxLayout(box).x0;
    water.setMatrixAt(box - 1, compose(x0 + s.x, s.y, s.z, s.radius, 1, s.radius));
    water.instanceMatrix.needsUpdate = true;
  }

  for (const box of BOXES) {
    setHay(box, 0);
    setWater(box, 0);
  }
  return { manger, hay, trough, water, meshes: [manger, hay, trough, water], setHay, setWater };
}
