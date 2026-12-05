// Conformation of the horse model against the proportions of a real riding horse (rule 24,
// SRT-017): body length, croup, hindquarters seen from behind, point of buttock, plumb line.
// The same shape at all graphics levels (rule 3).
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import {
  barrelWidth,
  bodyLength,
  buttockOverhang,
  coverGaps,
  enclosedHoleArea,
  croupHeight,
  hindquarterGap,
  hipWidth,
  hockHeight,
  plumbBehindHock,
  rearOutlineZ,
  rearWidth,
  topline,
  pointOfButtockZ,
  pointOfShoulderZ,
  underline,
  widthAt,
  withoutHair,
  withersHeight,
} from './anatomy-metrics.js';
import { TORSO_Z0, buildBodyGeometry, torsoSection } from './geometry.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { REST } from './anatomy.js';
import { createHorse } from './index.js';
import { createSkeletonBones } from './skeleton.js';
import { createRng } from '../textures.js';

const LEVELS = ['low', 'medium', 'high'];
const skeleton = createSkeletonBones();
const geometry = Object.fromEntries(LEVELS.map((l) => [l, buildBodyGeometry(skeleton.index, l)]));
const HEIGHTS = Array.from({ length: 13 }, (_, i) => 0.5 + i * 0.1);

describe('body proportions (side view)', () => {
  it('withers are about 1.65 m high', () => {
    expect(withersHeight()).toBeGreaterThan(1.62);
    expect(withersHeight()).toBeLessThan(1.7);
  });

  it('body length (point of shoulder to point of buttock) is 1.00–1.05 × withers height', () => {
    const ratio = bodyLength() / withersHeight();
    expect(ratio).toBeGreaterThanOrEqual(1.0);
    expect(ratio).toBeLessThanOrEqual(1.05);
  });

  it('measured on the mesh: body length is 1.00-1.05 × withers height, plumb line at most 0.10 m behind the hock', () => {
    const bare = withoutHair(geometry.high);
    const buttock = pointOfButtockZ(bare);
    const length = pointOfShoulderZ(bare) - buttock;
    expect(length / withersHeight()).toBeGreaterThanOrEqual(1.0);
    expect(length / withersHeight()).toBeLessThanOrEqual(1.05);
    expect(Math.abs(REST.hind.hock[2] - buttock)).toBeLessThanOrEqual(0.1);
  });

  it('croup height is within 2 cm of the withers height', () => {
    expect(Math.abs(croupHeight() - withersHeight())).toBeLessThanOrEqual(0.02);
  });

  it('the point of buttock reaches at most 0.10 m behind the root of the tail', () => {
    expect(buttockOverhang()).toBeLessThanOrEqual(0.1);
  });

  it('plumb line from the point of buttock falls at most 0.10 m behind the hock', () => {
    expect(plumbBehindHock()).toBeLessThanOrEqual(0.1);
    expect(plumbBehindHock()).toBeGreaterThanOrEqual(-0.1); // and not far in front of it either
  });

  it('the underline of the buttocks rises towards the end of the body (no sack under the tail)', () => {
    let last = -Infinity;
    for (let z = -0.55; z >= -0.82; z -= 0.01) {
      const u = underline(z);
      expect(u).toBeGreaterThanOrEqual(last - 1e-9);
      last = u;
    }
    // the buttocks end well above the lower edge of the thigh and the belly
    expect(underline(-0.8)).toBeGreaterThan(0.6 * withersHeight());
    expect(topline(-0.8)).toBeGreaterThan(underline(-0.8));
  });

  it('the torso end never folds over itself (underline plus notch stays below the topline)', () => {
    // the notch lifts the bottom centre; on the short end sections it must not reach the top,
    // or the surface turns inside out next to the tail root
    for (let z = -0.82; z <= 0.9; z += 0.01) {
      const { cy, up, down, notch } = torsoSection(z);
      expect(cy - down + notch, `z = ${z.toFixed(2)}`).toBeLessThanOrEqual(cy + up - 0.03);
    }
  });

  it('croup slopes down towards the tail (≈ 18–27°) from its highest point to the root of the tail', () => {
    const z0 = -0.44; // highest point of the croup (topline maximum of the torso table)
    const z1 = -0.77; // root of the tail
    const slope = Math.atan((topline(z0) - topline(z1)) / (z0 - z1));
    expect((slope * 180) / Math.PI).toBeGreaterThan(18);
    expect((slope * 180) / Math.PI).toBeLessThan(27);
  });
});

describe.each(LEVELS)('hindquarters seen from behind (%s)', (level) => {
  const g = geometry[level];

  it('are nowhere wider than the widest point of the trunk', () => {
    const barrel = barrelWidth(g);
    for (const y of HEIGHTS) expect(rearWidth(g, y)).toBeLessThanOrEqual(barrel + 1e-6);
  });

  it('are 0.30–0.33 × withers height wide over the points of the hip', () => {
    const ratio = hipWidth(g) / withersHeight();
    expect(ratio).toBeGreaterThanOrEqual(0.3);
    expect(ratio).toBeLessThanOrEqual(0.33);
  });

  it('taper clearly towards the hock (at most 60 % of the widest point)', () => {
    const widest = Math.max(...HEIGHTS.map((y) => rearWidth(g, y)));
    expect(widest).toBeGreaterThan(0.5);
    expect(rearWidth(g, hockHeight())).toBeGreaterThan(0.2); // measured, not vacuous
    expect(rearWidth(g, hockHeight())).toBeLessThanOrEqual(0.6 * widest);
  });

  it('never get wider again from the stifle down to the hock (1 cm tolerance)', () => {
    let last = Infinity;
    for (let y = 1.0; y >= hockHeight(); y -= 0.05) {
      const w = rearWidth(g, y);
      expect(w, `width at y = ${y.toFixed(2)}`).toBeLessThanOrEqual(last + 0.01);
      last = w;
    }
  });

  it('the thigh is one solid mass: no see-through gap between the buttocks and the stifle', () => {
    // side view, all heights from the gaskin up to the croup (separate lobes would leave slits)
    expect(hindquarterGap(g)).toBeLessThanOrEqual(0.005);
  });

  it('the back of the thigh stays within 8-12 cm of the point of buttock (no shelf under the buttock)', () => {
    // side view: the outline falls smoothly from the buttock to the stifle crease; the real
    // horse has no 15 cm bite between the point of buttock and the gaskin
    for (const [y, tol] of [
      [1.15, 0.08],
      [1.1, 0.08],
      [1.0, 0.12],
    ]) {
      expect(rearOutlineZ(g, y), `rear outline at y = ${y}`).toBeLessThanOrEqual(TORSO_Z0 + tol);
    }
  });

  it('no part of the mesh reaches behind the point of buttock (no knobs at the rump end)', () => {
    for (let y = 0.9; y <= 1.5; y += 0.05) {
      expect(rearOutlineZ(g, y), `y = ${y.toFixed(2)}`).toBeGreaterThanOrEqual(TORSO_Z0 - 0.01);
    }
  });

  it('the rump end has no tab or ledge on the midline (tail left out)', () => {
    // the rump end of the torso sits right under the tail root: the outline there neither pokes
    // out behind the point of buttock nor steps backwards as it goes down
    const bare = withoutHair(g);
    let last = -Infinity;
    for (let y = 1.45; y >= 1.15; y -= 0.01) {
      const z = rearOutlineZ(bare, y, 0);
      expect(z, `y = ${y.toFixed(2)}`).toBeGreaterThanOrEqual(TORSO_Z0 - 0.01);
      expect(z, `step at y = ${y.toFixed(2)}`).toBeGreaterThanOrEqual(last - 0.03);
      last = Math.max(last, z);
    }
  });

  it('the back of the thigh runs as one line from the buttock to the stifle (no hook or ledge)', () => {
    // side view: from the point of buttock down, the outline only moves forward (2 cm tolerance, 6 cm on the
    // coarse low level)
    const tol = level === 'low' ? 0.06 : 0.02;
    let last = -Infinity;
    for (let y = 1.3; y >= 0.9; y -= 0.02) {
      const z = rearOutlineZ(g, y);
      expect(z, `y = ${y.toFixed(2)}`).toBeGreaterThanOrEqual(last - tol);
      last = Math.max(last, z);
    }
  });

  it('the hindquarters are no wider at the hips than at the stifle (rear view of the thigh part)', () => {
    const w = (y) => widthAt(g, y, -0.95, -0.3);
    const stifle = w(1.0);
    for (const y of [1.05, 1.1, 1.15, 1.2, 1.3, 1.4])
      expect(w(y), `y = ${y}`).toBeLessThanOrEqual(stifle + 0.01);
    // no waist between the croup and the stifle (dip of at most 2 cm)
    let widest = 0;
    for (let y = 1.4; y >= 0.95; y -= 0.05) {
      widest = Math.max(widest, w(y));
      expect(widest - w(y), `dip at y = ${y.toFixed(2)}`).toBeLessThanOrEqual(0.02);
    }
  });
});

describe('standing horse (posed)', () => {
  it('plumb line from the point of buttock falls at most 0.10 m behind the hock bone', () => {
    const horse = createHorse({ quality: 'high', rider: false, tack: false, rng: createRng(4) });
    for (let i = 0; i < 90; i++) horse.update(1 / 60, { gait: 'halt', speed: 0 });
    horse.object.updateMatrixWorld(true);
    const body = horse.object.getObjectByName('horse-body');
    const n = body.geometry.attributes.position.count;
    const pos = new Float32Array(n * 3);
    const v = new THREE.Vector3();
    for (let k = 0; k < n; k++) {
      body.getVertexPosition(k, v);
      pos.set([v.x, v.y, v.z], k * 3);
    }
    const posed = withoutHair({
      attributes: { position: { array: pos }, aMat: body.geometry.attributes.aMat },
      index: body.geometry.index,
    });
    const hock = new THREE.Vector3();
    body.skeleton.getBoneByName('Lhcannon').getWorldPosition(hock);
    body.worldToLocal(hock); // the mesh vertices are in the local space of the body
    const plumb = hock.z - pointOfButtockZ(posed);
    horse.dispose();
    expect(plumb).toBeLessThanOrEqual(0.1);
    expect(plumb).toBeGreaterThanOrEqual(-0.1);
  });
});

describe('measurement helpers on known shapes', () => {
  const box = new THREE.BoxGeometry(0.4, 1, 0.6).translate(0, 0.5, -0.5); // x ±0.2, y 0..1, z −0.8..−0.2
  const sphere = new THREE.SphereGeometry(0.3, 64, 64).translate(0, 0.3, -0.6);

  it('widthAt reads the full width of a box and a sphere', () => {
    expect(widthAt(box, 0.5, -1, 0)).toBeCloseTo(0.4, 6);
    expect(widthAt(box, 0.5, -0.3, 0)).toBeCloseTo(0.4, 6);
    expect(widthAt(box, 0.5, 0, 1)).toBe(0); // nothing in that range
    expect(widthAt(sphere, 0.3, -1, 0)).toBeCloseTo(0.6, 2);
    expect(widthAt(sphere, 0.3 + 0.15, -1, 0)).toBeCloseTo(2 * Math.sqrt(0.09 - 0.0225), 2);
  });

  it('rearOutlineZ finds the rear end of a box and a sphere', () => {
    expect(rearOutlineZ(box, 0.5, 0.1)).toBeCloseTo(-0.8, 6);
    expect(rearOutlineZ(sphere, 0.3, 0)).toBeCloseTo(-0.9, 2);
    expect(rearOutlineZ(box, 0.5, 0.3)).toBe(Infinity); // nothing that far off the midline
  });

  it('coverGaps reports the slit between two boxes and nothing for one solid', () => {
    const two = mergeGeometries([
      new THREE.BoxGeometry(0.4, 1, 0.2).translate(0, 0.5, -0.9),
      new THREE.BoxGeometry(0.4, 1, 0.2).translate(0, 0.5, -0.5),
    ]);
    const gaps = coverGaps(two, 0.5, -1, -0.3);
    expect(gaps).toHaveLength(2);
    expect(gaps[0][0]).toBeCloseTo(-0.8, 6);
    expect(gaps[0][1]).toBeCloseTo(-0.6, 6);
    expect(gaps[1][0]).toBeCloseTo(-0.4, 6);
    expect(coverGaps(box, 0.5, -0.8, -0.2)).toEqual([]);
    expect(hindquarterGap(two)).toBeCloseTo(0.2, 6);
    expect(coverGaps(box, 2, -0.8, -0.2)).toEqual([[-0.8, -0.2]]); // above the shape: all open
  });

  it('enclosedHoleArea measures the hole of a ring and nothing for a solid', () => {
    const ring = new THREE.TorusGeometry(0.3, 0.05, 16, 64)
      .rotateY(Math.PI / 2)
      .translate(0.2, 1, -0.5);
    const solid = new THREE.BoxGeometry(0.4, 0.6, 0.6).translate(0.2, 1, -0.5);
    const box = [-1, 0, 0.5, 1.5];
    const hole = enclosedHoleArea(ring.attributes.position.array, ring.index.array, box);
    expect(hole).toBeGreaterThan(0.9 * Math.PI * 0.25 ** 2);
    expect(hole).toBeLessThan(1.1 * Math.PI * 0.25 ** 2);
    expect(enclosedHoleArea(solid.attributes.position.array, solid.index.array, box)).toBe(0);
    // parts at the midline (the tail) are left out
    const tail = ring.clone().translate(-0.2, 0, 0);
    expect(enclosedHoleArea(tail.attributes.position.array, tail.index.array, box)).toBe(0);
  });
});

// Rule 24 (SRT-017): the thigh is one closed shape in every pose. The skinned body is cut in the
// side view; see-through holes inside the silhouette of the hindquarters (between thigh, gaskin
// and belly) stay below 8 cm² (measured: at most 3 cm²).
describe.each(LEVELS)('hindquarters in motion, side view (%s)', (level) => {
  const BOX = [-1.0, -0.2, 0.55, 1.5]; // z0, z1, y0, y1 around the hind leg
  const MAX_HOLE = 0.0008; // m² (8 cm²)
  const MAX_STEP = 0.045; // m (measured: at most 0.04)

  function worstHole(horse, state, seconds, every) {
    const body = horse.object.getObjectByName('horse-body');
    const n = body.geometry.attributes.position.count;
    const pos = new Float32Array(n * 3);
    const v = new THREE.Vector3();
    let worst = 0;
    for (let i = 0; i < seconds * 60; i++) {
      horse.update(1 / 60, state);
      if (i < 30 || i % every) continue;
      horse.object.updateMatrixWorld(true);
      for (let k = 0; k < n; k++) {
        body.getVertexPosition(k, v);
        pos.set([v.x, v.y, v.z], k * 3);
      }
      worst = Math.max(worst, enclosedHoleArea(pos, body.geometry.index.array, BOX));
    }
    return worst;
  }

  // largest backwards step of the rear outline of the hindquarters (side view, point of buttock
  // down to the gaskin, hair left out) over a run: a hook or ledge under the buttock
  function worstStep(horse, state, seconds, every) {
    const body = horse.object.getObjectByName('horse-body');
    const g = body.geometry;
    const n = g.attributes.position.count;
    const pos = new Float32Array(n * 3);
    const v = new THREE.Vector3();
    const keep = withoutHair(g);
    const view = { attributes: { position: { array: pos } }, index: keep.index };
    let worst = 0;
    for (let i = 0; i < seconds * 60; i++) {
      horse.update(1 / 60, state);
      if (i < 30 || i % every) continue;
      horse.object.updateMatrixWorld(true);
      for (let k = 0; k < n; k++) {
        body.getVertexPosition(k, v);
        pos.set([v.x, v.y, v.z], k * 3);
      }
      let last = -Infinity;
      for (let y = 1.3; y >= 1.12; y -= 0.02) {
        const z = rearOutlineZ(view, y, 0.04);
        worst = Math.max(worst, last - z);
        last = Math.max(last, z);
      }
    }
    return worst;
  }

  const POSES = {
    halt: [{ gait: 'halt', speed: 0 }, 1.5, 5],
    walk: [{ gait: 'walk', speed: 1.6 }, 4, 12],
    trot: [{ gait: 'trot', speed: 3.5 }, 4, 12],
    canter: [{ gait: 'canter', speed: 6 }, 4, 12],
    'rein-back': [{ gait: 'back', speed: 0.6 }, 3, 12],
    'take-off': [{ gait: 'canter', speed: 6, jump: { phase: 'takeoff', progress: 0.8 } }, 0.7, 6],
    flight: [{ gait: 'canter', speed: 6, jump: { phase: 'flight', progress: 0.5 } }, 0.7, 6],
    'flight (femur folded forward)': [
      { gait: 'canter', speed: 6, jump: { phase: 'flight', progress: 0.3 } },
      0.7,
      6,
    ],
    'flight (late)': [
      { gait: 'canter', speed: 6, jump: { phase: 'flight', progress: 0.7 } },
      0.7,
      6,
    ],
  };
  for (const [name, [state, seconds, every]] of Object.entries(POSES)) {
    it(`${name}: no see-through hole in the thigh`, () => {
      const horse = createHorse({ quality: level, rider: false, tack: false, rng: createRng(4) });
      const hole = worstHole(horse, state, seconds, every);
      horse.dispose();
      expect(hole).toBeLessThanOrEqual(MAX_HOLE);
    });

    // walk, trot and rein-back are left out: there the thigh legitimately trails behind the buttock
    const inScope = [
      'canter',
      'take-off',
      'flight',
      'flight (femur folded forward)',
      'flight (late)',
    ];
    it.runIf(inScope.includes(name))(
      `${name}: no hook or ledge under the buttock (rear outline)`,
      () => {
        const horse = createHorse({ quality: level, rider: false, tack: false, rng: createRng(4) });
        const step = worstStep(horse, state, seconds, every);
        horse.dispose();
        expect(step).toBeLessThanOrEqual(MAX_STEP);
      },
    );
  }
});

describe('same shape at all graphics levels', () => {
  it('rear widths differ by at most 3 cm between low and high', () => {
    for (const y of HEIGHTS) {
      expect(
        Math.abs(rearWidth(geometry.low, y) - rearWidth(geometry.high, y)),
      ).toBeLessThanOrEqual(0.03);
    }
  });
});
