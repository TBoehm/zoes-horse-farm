// Walking round the horse (STA-031, rule 40): the camera poses of `orbitShot`, the cut plane, and
// that the camera never stands in a wall and no part of the building hides the horse from any
// angle, in all eight boxes for horse and pony. Pure: the horse is its hull and 14 spot points.
import * as THREE from 'three';
import { beforeAll, describe, expect, it } from 'vitest';
import { installFakeCanvas } from '../../../../tests/support/fake-canvas.js';
import { createHorse } from '../horse/index.js';
import { stableLayout } from '../../ui/screens/stable/stable-layout.js';
import { TUNING } from '../../../domain/sim/tuning.js';
import { decorParts } from './decor-plan.js';
import { STABLE_LAYOUT, boxLayout, horsePlace, stableParts } from './layout.js';
import { UNCUT_MATERIALS, blendedCutPlane, cutEngage, hiddenBoxes } from './orbit-cut.js';
import {
  closePoints,
  closeShot,
  cutPlane,
  horseCentre,
  hindCorners,
  orbitFits,
  orbitShot,
  projectToView,
} from './stable-camera.js';

const BOXES = [1, 2, 3, 4, 5, 6, 7, 8];
const SIZES = ['horse', 'pony'];
const YAWS = Array.from({ length: 16 }, (_, k) => (k * Math.PI) / 8);
const TABLET = stableLayout({ width: 1024, height: 768, view: 'selection' }).free;
const PHONE = stableLayout({ width: 568, height: 320, view: 'selection' }).free;
const RECTS = [
  ['tablet 1024x768', TABLET],
  ['phone 568x320', PHONE],
];
const { tailClearM, swipeStripPx } = TUNING.stable.orbit;

beforeAll(() => installFakeCanvas());

const animals = new Map();
/** The vertices of a real calm horse or pony standing in `box` (world coordinates). */
function animalVertices(box, size) {
  const key = `${box}/${size}`;
  if (!animals.has(key)) {
    const horse = createHorse({
      size,
      rider: false,
      tack: false,
      care: true,
      tier: 'calm',
      quality: 'low',
      seed: 1,
    });
    const place = horsePlace(box, size);
    horse.object.position.set(place.x, 0, place.z);
    horse.object.rotation.y = place.heading;
    horse.object.updateMatrixWorld(true);
    const mesh = horse.object.getObjectByName('horse-calm');
    const pos = mesh.geometry.attributes.position;
    const out = [];
    for (let i = 0; i < pos.count; i += 1) {
      out.push(new THREE.Vector3().fromBufferAttribute(pos, i).applyMatrix4(mesh.matrixWorld));
    }
    animals.set(key, out);
  }
  return animals.get(key);
}

/** The pixel rectangle of the real animal seen from a pose, or null when a vertex is behind the camera. */
function animalHull(pose, box, size, rect) {
  const hull = { x0: Infinity, y0: Infinity, x1: -Infinity, y1: -Infinity };
  for (const v of animalVertices(box, size)) {
    const px = projectToView(pose, v, rect);
    if (!px) return null;
    hull.x0 = Math.min(hull.x0, px.x);
    hull.x1 = Math.max(hull.x1, px.x);
    hull.y0 = Math.min(hull.y0, px.y);
    hull.y1 = Math.max(hull.y1, px.y);
  }
  return hull;
}

/** The height in pixels of the real animal in the picture (its silhouette from the hooves to the top). */
function horseHeightPx(pose, box, size, rect) {
  const hull = animalHull(pose, box, size, rect);
  return hull ? hull.y1 - hull.y0 : Number.NaN;
}

describe('orbitShot', () => {
  it('is the close shot for yaw 0 and for whole rounds', () => {
    for (const size of SIZES) {
      for (const [, rect] of RECTS) {
        const base = closeShot(STABLE_LAYOUT, 3, size, rect);
        expect(orbitShot(STABLE_LAYOUT, 3, size, rect, 0)).toEqual(base);
        expect(orbitShot(STABLE_LAYOUT, 3, size, rect, 2 * Math.PI)).toEqual(base);
        expect(orbitShot(STABLE_LAYOUT, 3, size, rect, -4 * Math.PI)).toEqual(base);
      }
    }
  });

  it('shows the whole horse from 16 angles, equally big, at the height of the close view, clear of the tail', () => {
    const failures = [];
    for (const [name, rect] of RECTS) {
      for (const size of SIZES) {
        for (const box of [1, 8]) {
          const base = closeShot(STABLE_LAYOUT, box, size, rect);
          const baseHeight = horseHeightPx(base, box, size, rect);
          for (const yaw of YAWS) {
            const where = `${name} ${size} box ${box} yaw ${yaw.toFixed(2)}`;
            const pose = orbitShot(STABLE_LAYOUT, box, size, rect, yaw);
            if (!orbitFits(pose, box, size, rect)) failures.push(`${where}: does not fit`);
            // the real animal, not only its hull, lies in the free area
            const real = animalHull(pose, box, size, rect);
            if (
              !real ||
              real.x0 < rect.x ||
              real.x1 > rect.x + rect.width ||
              real.y0 < rect.y ||
              real.y1 > rect.y + rect.height
            ) {
              failures.push(`${where}: the animal leaves the free area`);
            }
            if (Math.abs(pose.position.y - base.position.y) > 1e-9)
              failures.push(`${where}: height`);
            const height = horseHeightPx(pose, box, size, rect);
            const ratio = height / baseHeight;
            if (!(ratio >= 0.8 && ratio <= 1.25)) failures.push(`${where}: size ratio ${ratio}`);
            const near = Math.min(
              ...hindCorners(box, size).map((p) =>
                Math.hypot(p.x - pose.position.x, p.y - pose.position.y, p.z - pose.position.z),
              ),
            );
            if (near < tailClearM) failures.push(`${where}: tail distance ${near}`);
          }
        }
      }
    }
    expect(failures).toEqual([]);
  });

  it('leaves a free strip of the width of the strip value beside the horse, in every position', () => {
    const failures = [];
    for (const [name, rect] of RECTS) {
      for (const size of SIZES) {
        for (const yaw of YAWS) {
          const pose = orbitShot(STABLE_LAYOUT, 4, size, rect, yaw);
          const corners = [];
          const place = horsePlace(4, size);
          const e = size === 'pony' ? [0.37, 1.97, 1.77, 1.03] : [0.38, 2.28, 1.98, 1.2];
          for (const lx of [-e[0], e[0]]) {
            for (const ly of [0, e[1]]) {
              for (const lz of [-e[2], e[3]]) {
                corners.push({ x: place.x - lz, y: ly, z: place.z + lx });
              }
            }
          }
          const xs = corners.map((p) => projectToView(pose, p, rect).x);
          const strip = Math.max(Math.min(...xs) - rect.x, rect.x + rect.width - Math.max(...xs));
          if (strip < swipeStripPx - 0.5) failures.push(`${name} ${size} ${yaw}: ${strip}`);
        }
      }
    }
    expect(failures).toEqual([]);
  });

  it('turns without a jump: neighbouring yaws give neighbouring poses', () => {
    const failures = [];
    for (const [name, rect] of RECTS) {
      for (const size of SIZES) {
        let previous = orbitShot(STABLE_LAYOUT, 2, size, rect, 0);
        for (let yaw = 0.02; yaw <= 2 * Math.PI + 1e-9; yaw += 0.02) {
          const pose = orbitShot(STABLE_LAYOUT, 2, size, rect, yaw);
          const jump = Math.hypot(
            pose.position.x - previous.position.x,
            pose.position.z - previous.position.z,
          );
          if (jump > 0.3) failures.push(`${name} ${size} ${yaw.toFixed(2)}: ${jump.toFixed(2)} m`);
          previous = pose;
        }
      }
    }
    expect(failures).toEqual([]);
  });

  it('moves the camera outwards only, never nearer than the close shot', () => {
    for (const [, rect] of RECTS) {
      for (const size of SIZES) {
        const base = closeShot(STABLE_LAYOUT, 5, size, rect);
        const centre = horseCentre(5, size);
        const radius = (pose) => Math.hypot(pose.position.x - centre.x, pose.position.z - centre.z);
        for (const yaw of YAWS) {
          expect(radius(orbitShot(STABLE_LAYOUT, 5, size, rect, yaw))).toBeGreaterThanOrEqual(
            radius(base) - 1e-9,
          );
        }
      }
    }
  });
});

describe('cutEngage', () => {
  it('is 0 on the aisle side and for whole rounds, 1 from a small angle on, smooth', () => {
    expect(cutEngage(0)).toBe(0);
    expect(cutEngage(2 * Math.PI)).toBeCloseTo(0, 9);
    expect(cutEngage(-6 * Math.PI)).toBeCloseTo(0, 9);
    for (const yaw of [0.3, Math.PI / 2, Math.PI, 5, -1]) expect(cutEngage(yaw)).toBe(1);
    expect(cutEngage(0.15)).toBeGreaterThan(0);
    expect(cutEngage(0.15)).toBeLessThan(1);
    expect(cutEngage(0.1)).toBeLessThan(cutEngage(0.2));
  });
});

// --- the parts that could stand in the way -------------------------------------------------------

const slab = (o, d, lo, hi) => {
  if (Math.abs(d) < 1e-12) return o >= lo && o <= hi ? [-Infinity, Infinity] : null;
  const a = (lo - o) / d;
  const b = (hi - o) / d;
  return [Math.min(a, b), Math.max(a, b)];
};

/** The interval of the ray origin + t * dir inside the box, or null. */
function inside(box, origin, dir) {
  let t0 = -Infinity;
  let t1 = Infinity;
  for (const axis of ['x', 'y', 'z']) {
    const s = slab(origin[axis], dir[axis], box.min[axis], box.max[axis]);
    if (!s) return null;
    t0 = Math.max(t0, s[0]);
    t1 = Math.min(t1, s[1]);
  }
  return t0 <= t1 ? [t0, t1] : null;
}

const aabb = (name, material, min, max) => ({ name, material, min, max });

/** Everything solid that is cut by the plane or not: parts, fittings and the fronts of the boxes. */
function solids(level, own) {
  const out = [...stableParts(level), ...decorParts(level)].filter((p) => p.max.y > 0.06);
  for (const box of BOXES) {
    const l = boxLayout(box);
    out.push(
      aabb(`manger.${box}`, 'manger', l.manger.min, l.manger.max),
      aabb(
        `trough.${box}`,
        'trough',
        {
          x: l.trough.center.x - l.trough.radius,
          y: l.trough.rim - 0.3,
          z: l.trough.center.z - l.trough.radius,
        },
        {
          x: l.trough.center.x + l.trough.radius,
          y: l.trough.rim,
          z: l.trough.center.z + l.trough.radius,
        },
      ),
    );
    if (box !== own) {
      out.push(
        aabb(
          `front.${box}`,
          'frontWood',
          { x: l.x0, y: 0, z: 0 },
          { x: l.x1, y: STABLE_LAYOUT.front.railY, z: 0.11 },
        ),
      );
    }
  }
  return out;
}

/** 14 points on the horse (one per spot) in the world; the horse frame: x left, y up, z forward. */
function spotPoints(box, size) {
  const place = horsePlace(box, size);
  const local = {
    neckShoulder: [0, 1.4, 0.5],
    backBelly: [0, 1.0, 0],
    croup: [0, 1.3, -0.7],
    legFL: [0.17, 0.5, 0.55],
    legFR: [-0.17, 0.5, 0.55],
    legHL: [0.19, 0.6, -0.6],
    legHR: [-0.19, 0.6, -0.6],
    head: [0, 1.7, 1.0],
    mane: [0, 1.9, 0.8],
    tail: [0, 1.0, -1.0],
    hoofFL: [0.17, 0.08, 0.6],
    hoofFR: [-0.17, 0.08, 0.6],
    hoofHL: [0.12, 0.08, -0.66],
    hoofHR: [-0.12, 0.08, -0.66],
  };
  return Object.entries(local).map(([spot, [x, y, z]]) => ({
    spot,
    p: {
      x: place.x - z * place.scale,
      y: y * place.scale,
      z: place.z + x * place.scale,
    },
  }));
}

const distance = (plane, p) => plane.normal.x * p.x + plane.normal.z * p.z + plane.constant;

describe('cutPlane', () => {
  it('is horizontal, looks at the horse and has the horse and the bedding on its visible side', () => {
    const failures = [];
    for (const [name, rect] of RECTS) {
      for (const size of SIZES) {
        for (const box of BOXES) {
          for (const yaw of YAWS) {
            const pose = orbitShot(STABLE_LAYOUT, box, size, rect, yaw);
            const plane = cutPlane(pose, box, size);
            const where = `${name} ${size} box ${box} yaw ${yaw.toFixed(2)}`;
            if (plane.normal.y !== 0) failures.push(`${where}: not upright`);
            if (Math.abs(Math.hypot(plane.normal.x, plane.normal.z) - 1) > 1e-9)
              failures.push(`${where}: normal`);
            // the horse is never cut itself: the plane reaches into it by the margin and no further
            const corners = closePoints(box, size).slice(0, 8);
            const nearest = Math.min(...corners.map((corner) => distance(plane, corner)));
            if (Math.abs(nearest + TUNING.stable.orbit.cutMarginM) > 1e-9) {
              failures.push(`${where}: the nearest corner is ${nearest} from the plane`);
            }
            if (yaw !== 0 && distance(plane, pose.position) > -1)
              failures.push(`${where}: camera not behind the plane`);
          }
        }
      }
    }
    expect(failures).toEqual([]);
  });

  it('puts the plane in the horse, at the margin behind the nearest corner', () => {
    const pose = orbitShot(STABLE_LAYOUT, 3, 'horse', TABLET, Math.PI);
    const plane = cutPlane(pose, 3, 'horse');
    // the wall side: the camera looks to +Z, the nearest corner of the hull is the lowest z
    expect(plane.normal.z).toBeCloseTo(1, 6);
    const place = horsePlace(3, 'horse');
    const nearestZ = place.z - 0.38;
    expect(distance(plane, { x: place.x, z: nearestZ })).toBeCloseTo(
      -TUNING.stable.orbit.cutMarginM,
      9,
    );
  });

  it('keeps the horses of the other boxes on the camera side out of the picture, not the rest', () => {
    const sizes = Object.fromEntries(BOXES.map((b) => [b, 'horse']));
    const at = (box, yaw) =>
      hiddenBoxes(orbitShot(STABLE_LAYOUT, box, 'horse', TABLET, yaw), box, 'horse', sizes);
    expect(at(4, 0)).toEqual([]);
    // from the tail side the boxes on that side are out, the ones before the head are not
    expect(at(4, Math.PI / 2)).toEqual([5, 6, 7, 8]);
    expect(at(4, (3 * Math.PI) / 2)).toEqual([1, 2, 3]);
    // from the wall side and the aisle side the row stands behind the horse
    expect(at(4, Math.PI)).toEqual([]);
    // a box without a horse is skipped
    const pose = orbitShot(STABLE_LAYOUT, 4, 'horse', TABLET, Math.PI / 2);
    expect(hiddenBoxes(pose, 4, 'horse', { 4: 'horse', 5: null })).toEqual([]);
  });
});

describe('blendedCutPlane', () => {
  it('cuts nothing on the aisle side and slides in front of the horse as the camera turns', () => {
    const pose = orbitShot(STABLE_LAYOUT, 2, 'horse', TABLET, 0);
    const off = blendedCutPlane(pose, 2, 'horse', 0);
    expect(distance(off, pose.position)).toBeGreaterThan(0);
    const place = horsePlace(2, 'horse');
    expect(distance(off, { x: place.x, z: place.z })).toBeGreaterThan(0);
    const full = blendedCutPlane(pose, 2, 'horse', 1);
    expect(distance(full, pose.position)).toBeLessThan(-1);
    const half = blendedCutPlane(pose, 2, 'horse', 0.5);
    expect(distance(half, pose.position)).toBeLessThan(distance(off, pose.position));
    expect(distance(half, pose.position)).toBeGreaterThan(distance(full, pose.position));
  });
});

describe('the camera is never in a wall and no part hides the horse (all 8 boxes, horse and pony)', () => {
  it('the camera stands on the cut side, or in the aisle where nothing is cut, in every position', () => {
    const failures = [];
    for (const level of ['low', 'high']) {
      for (const size of SIZES) {
        for (const box of BOXES) {
          const list = solids(level, box);
          for (const [name, rect] of RECTS) {
            for (let yaw = 0; yaw < 2 * Math.PI - 1e-9; yaw += 0.05) {
              const pose = orbitShot(STABLE_LAYOUT, box, size, rect, yaw);
              const plane = blendedCutPlane(pose, box, size, cutEngage(yaw));
              const camera = pose.position;
              for (const part of list) {
                const near = 0.15; // the near plane and a margin
                const inBox =
                  camera.x > part.min.x - near &&
                  camera.x < part.max.x + near &&
                  camera.y > part.min.y - near &&
                  camera.y < part.max.y + near &&
                  camera.z > part.min.z - near &&
                  camera.z < part.max.z + near;
                if (!inBox) continue;
                // a part of the cut materials is gone on the camera side; the floors are never in reach
                const cut =
                  !UNCUT_MATERIALS.includes(part.material) && distance(plane, camera) < -near;
                if (!cut)
                  failures.push(
                    `${level} ${name} ${size} box ${box} yaw ${yaw.toFixed(2)}: in ${part.name}`,
                  );
              }
            }
          }
        }
      }
    }
    expect(failures.slice(0, 20)).toEqual([]);
  });

  it('no part on the visible side of the plane stands between the camera and a spot of the horse', () => {
    const failures = [];
    for (const level of ['low', 'high']) {
      for (const size of SIZES) {
        for (const box of BOXES) {
          const list = solids(level, box);
          const spots = spotPoints(box, size);
          for (const [name, rect] of RECTS) {
            for (const yaw of YAWS) {
              if (cutEngage(yaw) < 1) continue; // the aisle side is the close view of before
              const pose = orbitShot(STABLE_LAYOUT, box, size, rect, yaw);
              const plane = blendedCutPlane(pose, box, size, 1);
              const o = pose.position;
              const d0 = distance(plane, o);
              for (const { spot, p } of spots) {
                const d1 = distance(plane, p);
                if (!(d1 > 0)) continue; // the spot lies in the cut half: nothing on the way is kept
                const dir = { x: p.x - o.x, y: p.y - o.y, z: p.z - o.z };
                const kept = -d0 / (d1 - d0); // the ray is on the visible side from here on
                for (const part of list) {
                  if (UNCUT_MATERIALS.includes(part.material)) continue;
                  const t = inside(part, o, dir);
                  if (t && Math.max(t[0], kept) < Math.min(t[1], 1 - 1e-3)) {
                    failures.push(
                      `${level} ${name} ${size} box ${box} yaw ${yaw.toFixed(2)}: ${part.name} hides ${spot}`,
                    );
                  }
                }
              }
            }
          }
        }
      }
    }
    expect(failures.slice(0, 30)).toEqual([]);
  });
});
