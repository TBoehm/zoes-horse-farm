// Look of the bedding of a box (STA-012, rule 21 of the stable concept) and where manure and
// straws lie (the look functions are pure; the three.js set at the end builds the instanced meshes).
//
//   beddingLook(state)   { color, height, coverage, manure, manureColor, straw } of 'dirty' |
//                        'mucked' | 'clean'; it is the same on every graphics level
//   mixLook(a, b, k)     the look between two looks, k 0..1 (the change of the state is shown with it)
//   manureSpots(rng)     five heaps { x, z, size } relative to the box (x from x0, z in the box)
//   strawSpots(rng, n)   n straws { x, z, rot, size } on clean bedding
//
// color: sRGB 0..1; height in metres; coverage 0..1 of the floor area; manure 0..1 (the size of the
// heaps, 1 = five full heaps); straw 0..1 (the share of the straws that lie there).
//
//   createBeddingSet({ materials, rng, level, release })   the meshes of all boxes: stable-bedding
//                        (one slab per box), stable-manure (five heaps per box), stable-straw
//                        (6 / 10 / 16 straws per box by level); apply(box, look), lookOf(box),
//                        setLevel(level)
import * as THREE from 'three';
import { releaseNow } from '../resilience.js';
import { BOX_COUNT } from '../../../domain/stable/boxes.js';
import { boxLayout } from './layout.js';
import { COLORS, NULL_MATRIX } from './props.js';

const rgb = (hex) => [(hex >> 16) / 255, ((hex >> 8) & 255) / 255, (hex & 255) / 255];

export const BOX_STATES = Object.freeze(['dirty', 'mucked', 'clean']);
export const MANURE_COUNT = 5;

const MANURE_COLOR = Object.freeze(rgb(COLORS.manure));

const freezeLook = (look) => Object.freeze({ ...look, color: Object.freeze(look.color) });

const LOOKS = Object.freeze({
  // fresh, light and thick, with straws on top
  clean: freezeLook({
    color: rgb(0xe9d48c),
    height: 0.12,
    coverage: 1,
    manure: 0,
    manureColor: MANURE_COLOR,
    straw: 1,
  }),
  // little old bedding in a thin layer, the floor shows through
  mucked: freezeLook({
    color: rgb(0xbfa56e),
    height: 0.03,
    coverage: 0.75,
    manure: 0,
    manureColor: MANURE_COLOR,
    straw: 0,
  }),
  // darker, trodden bedding with five round heaps of dung (no flies, nothing disgusting)
  dirty: freezeLook({
    color: rgb(0x9a7b4c),
    height: 0.09,
    coverage: 1,
    manure: 1,
    manureColor: MANURE_COLOR,
    straw: 0,
  }),
});

export function beddingLook(state) {
  const look = Object.hasOwn(LOOKS, state) ? LOOKS[state] : null;
  if (!look) throw new Error(`Unknown box state ${JSON.stringify(state)}`);
  return look;
}

const clamp01 = (x) => Math.min(1, Math.max(0, x));
const mix = (a, b, k) => a * (1 - k) + b * k;

/** Something that goes away leaves in the first half, something that appears comes in the second. */
const staged = (from, to, k) => mix(from, to, to < from ? clamp01(2 * k) : clamp01(2 * k - 1));

export function mixLook(a, b, k) {
  const t = clamp01(k);
  return {
    color: a.color.map((c, i) => mix(c, b.color[i], t)),
    height: mix(a.height, b.height, t),
    coverage: mix(a.coverage, b.coverage, t),
    // the dung shrinks in the first half; the straws appear one after the other in the second
    manure: staged(a.manure, b.manure, t),
    manureColor: b.manureColor,
    straw: staged(a.straw, b.straw, t),
  };
}

/** Relative luminance of an sRGB colour (0..1 per channel), Rec. 709 weights. */
export function luminanceOf([r, g, b]) {
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

const between = (rng, lo, hi) => lo + (hi - lo) * rng();

/** Five heaps on the floor, at least 0.45 m apart, not at the head wall (manger and trough). */
export function manureSpots(rng, count = MANURE_COUNT) {
  const spots = [];
  for (let attempt = 0; spots.length < count && attempt < 200; attempt += 1) {
    const spot = {
      x: between(rng, 0.8, 3.3),
      z: between(rng, -3.2, -0.5),
      size: between(rng, 0.09, 0.15),
    };
    const clear = spots.every((s) => Math.hypot(s.x - spot.x, s.z - spot.z) >= 0.45);
    if (clear || attempt > 150) spots.push(spot);
  }
  return spots;
}

/** Straws on clean bedding. */
export function strawSpots(rng, count) {
  return Array.from({ length: count }, () => ({
    x: between(rng, 0.3, 3.2),
    z: between(rng, -3.2, -0.3),
    rot: between(rng, 0, Math.PI),
    size: between(rng, 0.8, 1.2),
  }));
}

// --- the meshes ---------------------------------------------------------------------------------

/** Straws on the bedding of one box, by level. */
export const STRAWS_PER_BOX = Object.freeze({ low: 6, medium: 10, high: 16 });

const BOXES = Array.from({ length: BOX_COUNT }, (_, i) => i + 1);
const matrix = new THREE.Matrix4();
const position = new THREE.Vector3();
const scale = new THREE.Vector3();
const quaternion = new THREE.Quaternion();
const axisY = new THREE.Vector3(0, 1, 0);
const color = new THREE.Color();

function compose(x, y, z, sx, sy, sz, rotY = 0) {
  quaternion.setFromAxisAngle(axisY, rotY);
  return matrix.compose(position.set(x, y, z), quaternion, scale.set(sx, sy, sz));
}

function instances(name, geometry, material, count) {
  const mesh = new THREE.InstancedMesh(geometry, material, count);
  mesh.name = name;
  mesh.frustumCulled = false;
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  for (let i = 0; i < count; i += 1) mesh.setMatrixAt(i, NULL_MATRIX);
  return mesh;
}

export function createBeddingSet({ materials, rng, level = 'low', release = releaseNow }) {
  const group = new THREE.Group();
  group.name = 'stable-bedding-set';

  const slab = new THREE.BoxGeometry(1, 1, 1);
  slab.translate(0, 0.5, 0);
  const bedding = instances('stable-bedding', slab, materials.bedding, BOXES.length);
  for (let i = 0; i < BOXES.length; i += 1) bedding.setColorAt(i, color.setRGB(1, 1, 1));

  // a low open cone of six sides: a heap in six triangles (the stable's triangle budget)
  const heap = new THREE.ConeGeometry(1, 1, 6, 1, true).toNonIndexed();
  heap.translate(0, 0.5, 0);
  const manure = instances('stable-manure', heap, materials.manure, BOXES.length * MANURE_COUNT);
  const heaps = BOXES.map(() => manureSpots(rng));

  const blade = new THREE.PlaneGeometry(0.02, 0.28);
  blade.rotateX(-Math.PI / 2);
  let straw = null;
  let straws = [];
  const looks = BOXES.map(() => beddingLook('clean'));

  function buildStraw(nextLevel) {
    const n = STRAWS_PER_BOX[nextLevel] ?? STRAWS_PER_BOX.low;
    const old = straw;
    straw = instances('stable-straw', blade, materials.straw, BOXES.length * n);
    straws = BOXES.map(() => strawSpots(rng, n));
    if (old) {
      group.remove(old);
      release(old);
    }
    group.add(straw);
  }

  group.add(bedding, manure);
  buildStraw(level);

  function apply(box, look) {
    const l = boxLayout(box);
    const index = box - 1;
    looks[index] = look;
    const w = (l.bedding.max.x - l.bedding.min.x) * Math.sqrt(look.coverage);
    const d = (l.bedding.max.z - l.bedding.min.z) * Math.sqrt(look.coverage);
    bedding.setMatrixAt(
      index,
      look.coverage <= 0.01 || look.height <= 0.002
        ? NULL_MATRIX
        : compose(
            (l.bedding.min.x + l.bedding.max.x) / 2,
            0,
            (l.bedding.min.z + l.bedding.max.z) / 2,
            w,
            look.height,
            d,
          ),
    );
    color.setRGB(look.color[0], look.color[1], look.color[2], THREE.SRGBColorSpace);
    bedding.setColorAt(index, color);
    heaps[index].forEach((spot, i) => {
      const s = look.manure;
      manure.setMatrixAt(
        index * MANURE_COUNT + i,
        s <= 0.01
          ? NULL_MATRIX
          : compose(
              l.x0 + spot.x,
              look.height - 0.01,
              spot.z,
              spot.size * 1.2 * s,
              spot.size * 0.7 * s,
              spot.size * s,
            ),
      );
    });
    const n = straws[index].length;
    straws[index].forEach((spot, i) => {
      const s = Math.min(1, Math.max(0, look.straw * n - i));
      straw.setMatrixAt(
        index * n + i,
        s <= 0
          ? NULL_MATRIX
          : compose(
              l.x0 + spot.x,
              look.height + 0.004,
              spot.z,
              spot.size * s,
              1,
              spot.size * s,
              spot.rot,
            ),
      );
    });
    bedding.instanceMatrix.needsUpdate = true;
    bedding.instanceColor.needsUpdate = true;
    manure.instanceMatrix.needsUpdate = true;
    straw.instanceMatrix.needsUpdate = true;
  }

  for (const box of BOXES) apply(box, looks[box - 1]);

  return {
    group,
    bedding,
    manure,
    get straw() {
      return straw;
    },
    apply,
    lookOf: (box) => looks[box - 1],
    /** A new number of straws per box (the old mesh goes through `release`); the looks stay. */
    setLevel(nextLevel) {
      if (straw.count / BOXES.length === (STRAWS_PER_BOX[nextLevel] ?? STRAWS_PER_BOX.low)) return;
      buildStraw(nextLevel);
      for (const box of BOXES) apply(box, looks[box - 1]);
    },
  };
}
