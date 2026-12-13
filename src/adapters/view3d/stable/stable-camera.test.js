// The camera of the stable (STA-013a): the shots, the glide, the fit of the close view with the real
// horse and pony, the view onto manger and trough.
import * as THREE from 'three';
import { beforeAll, describe, expect, it } from 'vitest';
import { installFakeCanvas } from '../../../../tests/support/fake-canvas.js';
import { createHorse } from '../horse/index.js';
import {
  CAMERA_FOV,
  CORRIDOR,
  FOLLOW,
  HORSE_EXTENTS,
  TEST_RECTS,
  aisleShot,
  clampToCorridor,
  closePoints,
  closeShot,
  followShot,
  glidePose,
  glideSeconds,
  pasturePoints,
  pastureShot,
  projectToView,
  FULL_VIEW,
} from './stable-camera.js';
import { decorParts, frontDecorParts } from './decor-plan.js';
import {
  bodyCentre,
  dryWalkPlan,
  moveInPlan,
  rideLeadPlan,
  sampleWalk,
  washPlan,
} from './walk-path.js';
import { bodyMesh, makeStableHorse, mouthPoint, DT, HALT } from '../horse/care-check.js';
import { PASTURE, STABLE_LAYOUT, YARD, boxLayout, horsePlace, stableParts } from './layout.js';
import { DECOR_SHAPES } from './decor.js';
import { buildPartGeometries, waterShape } from './props.js';
import { createStableHorses, rosterTargets } from './stable-horses.js';
import { hitTriangles } from '../../../../tests/support/ray-cast.js';
import { outdoorParts, partsGeometry } from './outdoor-plan.js';
import { pastureParts } from './pasture-plan.js';
import { BLADE, FLOWER_KINDS, flowerGroups, tuftSpots } from './pasture-details.js';

const BOXES = [1, 2, 3, 4, 5, 6, 7, 8];
const SIZES = ['horse', 'pony'];
const WHOLE = (w, h) => ({ x: 0, y: 0, width: w, height: h, viewWidth: w, viewHeight: h });
const VIEWS = [WHOLE(568, 320), WHOLE(1280, 800), WHOLE(1024, 768)];
const IDLE = { speed: 0, gait: 'halt', turnRate: 0, y: 0, jump: null, hop: null, refusal: null };

beforeAll(() => installFakeCanvas());

/** A real calm animal of `size` standing at its place in `box` (no scaling of the pony). */
function standing(box, size) {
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
  mesh.material.side = THREE.DoubleSide;
  const pos = mesh.geometry.attributes.position;
  const vertices = [];
  for (let i = 0; i < pos.count; i += 1) {
    vertices.push(new THREE.Vector3().fromBufferAttribute(pos, i).applyMatrix4(mesh.matrixWorld));
  }
  return { horse, mesh, vertices };
}
const cache = new Map();
const animal = (box, size) => {
  const key = `${box}/${size}`;
  if (!cache.has(key)) cache.set(key, standing(box, size));
  return cache.get(key);
};

const toVec = (p) => new THREE.Vector3(p.x, p.y, p.z);
const dist = (a, b) => toVec(a).distanceTo(toVec(b));
const angleBetween = (a, b) =>
  (Math.acos(Math.min(1, toVec(a).normalize().dot(toVec(b).normalize()))) * 180) / Math.PI;
const dir = (pose) => ({
  x: pose.target.x - pose.position.x,
  y: pose.target.y - pose.position.y,
  z: pose.target.z - pose.position.z,
});

describe('the corridor', () => {
  it('clamps a point into the corridor and keeps one inside', () => {
    expect(clampToCorridor({ x: -5, y: 9, z: 0 })).toEqual({
      x: CORRIDOR.x[0],
      y: CORRIDOR.y[1],
      z: CORRIDOR.z[0],
    });
    expect(clampToCorridor({ x: 3, y: 1.5, z: 2 })).toEqual({ x: 3, y: 1.5, z: 2 });
  });

  it('uses the field of view of the engine camera', () => {
    expect(CAMERA_FOV).toBe(58);
  });
});

describe('aisleShot (K1)', () => {
  it('stands in the aisle in front of the box and looks at its front', () => {
    for (const box of BOXES) {
      const shot = aisleShot(STABLE_LAYOUT, box);
      const l = boxLayout(box);
      expect(shot.position.x).toBeCloseTo(l.center.x, 9);
      expect(shot.position.z).toBeGreaterThan(CORRIDOR.z[0]);
      expect(shot.position.z).toBeLessThanOrEqual(CORRIDOR.z[1]);
      expect(clampToCorridor(shot.position)).toEqual(shot.position);
      expect(shot.target.z).toBe(0);
      expect(shot.target.x).toBeCloseTo(l.center.x, 9);
    }
  });

  it('shows the whole front of the box in every view', () => {
    for (const box of BOXES) {
      const l = boxLayout(box);
      const shot = aisleShot(STABLE_LAYOUT, box);
      const corners = [
        { x: l.x0, y: 0, z: 0 },
        { x: l.x1, y: 0, z: 0 },
        { x: l.x0, y: 2.2, z: 0 },
        { x: l.x1, y: 2.2, z: 0 },
      ];
      for (const view of VIEWS) {
        for (const c of corners) {
          const px = projectToView(shot, c, view);
          expect(px, `box ${box}`).not.toBeNull();
          expect(px.x).toBeGreaterThanOrEqual(0);
          expect(px.x).toBeLessThanOrEqual(view.viewWidth);
          expect(px.y).toBeGreaterThanOrEqual(0);
          expect(px.y).toBeLessThanOrEqual(view.viewHeight);
        }
      }
    }
  });
});

describe('glideSeconds (K2, K8)', () => {
  it('takes 0.45 s plus 0.12 s per box passed, at most 1.2 s', () => {
    const x = (box) => boxLayout(box).center.x;
    expect(glideSeconds(x(3), 3)).toBeCloseTo(0.45, 6);
    expect(glideSeconds(x(3), 4)).toBeCloseTo(0.57, 6);
    expect(glideSeconds(x(1), 8)).toBe(1.2);
    expect(glideSeconds(x(8), 1)).toBe(1.2);
  });

  it('is 0.15 s with reduced motion', () => {
    expect(glideSeconds(1.75, 8, { reducedMotion: true })).toBe(0.15);
  });
});

/** Runs a glide at 60 fps; returns the poses. */
function glide(from, to, seconds) {
  const frames = Math.round(seconds * 60);
  const out = [];
  for (let i = 0; i <= frames; i += 1) out.push(glidePose(from, to, i / frames, seconds));
  return out;
}

describe('glidePose (K2, K3, K4, K5)', () => {
  const near = (a, b, tol = 1e-9) => dist(a, b) <= tol;

  it('starts at the start pose and ends at rest on the target pose', () => {
    const from = aisleShot(STABLE_LAYOUT, 1);
    const to = aisleShot(STABLE_LAYOUT, 8);
    const first = glidePose(from, to, 0, 1.2);
    const last = glidePose(from, to, 1, 1.2);
    expect(near(first.position, from.position)).toBe(true);
    expect(near(last.position, to.position)).toBe(true);
    expect(near(last.target, to.target)).toBe(true);
    expect(dist(last.velocity.position, { x: 0, y: 0, z: 0 })).toBeLessThan(1e-9);
  });

  it('moves smoothly from box 1 to box 8 and between aisle and close view', () => {
    const rect = TEST_RECTS[3];
    const runs = [
      [aisleShot(STABLE_LAYOUT, 1), aisleShot(STABLE_LAYOUT, 8), 1.2],
      [aisleShot(STABLE_LAYOUT, 4), closeShot(STABLE_LAYOUT, 4, 'horse', rect), 0.45],
      [closeShot(STABLE_LAYOUT, 4, 'pony', rect), aisleShot(STABLE_LAYOUT, 4), 0.45],
    ];
    for (const [from, to, seconds] of runs) {
      const poses = glide(from, to, seconds);
      for (let i = 2; i < poses.length; i += 1) {
        const step = (k) => ({
          x: poses[k].position.x - poses[k - 1].position.x,
          y: poses[k].position.y - poses[k - 1].position.y,
          z: poses[k].position.z - poses[k - 1].position.z,
        });
        // the change of the step from one frame to the next stays small (no jump, no knick)
        expect(dist(step(i), step(i - 1))).toBeLessThanOrEqual(0.03);
        expect(angleBetween(dir(poses[i]), dir(poses[i - 1]))).toBeLessThanOrEqual(3);
      }
    }
  });

  it('stays in the corridor on every glide, also with a velocity at the start', () => {
    const poses = [];
    for (const a of BOXES) {
      for (const b of BOXES) {
        const from = {
          ...aisleShot(STABLE_LAYOUT, a),
          velocity: {
            position: { x: 30, y: 0, z: 0 },
            target: { x: 30, y: 0, z: 0 },
          },
        };
        poses.push(
          ...glide(from, aisleShot(STABLE_LAYOUT, b), glideSeconds(boxLayout(a).center.x, b)),
        );
      }
    }
    for (const pose of poses) expect(clampToCorridor(pose.position)).toEqual(pose.position);
  });

  it('takes a new target in the middle of a glide from where it is, without a jump (K5)', () => {
    const from = aisleShot(STABLE_LAYOUT, 1);
    const seconds = glideSeconds(from.position.x, 8);
    for (const share of [0.3, 0.6]) {
      const now = glidePose(from, aisleShot(STABLE_LAYOUT, 8), share, seconds);
      const second = {
        position: now.position,
        target: now.target,
        velocity: now.velocity,
      };
      const next = glideSeconds(now.position.x, 3);
      const start = glidePose(second, aisleShot(STABLE_LAYOUT, 3), 0, next);
      expect(dist(start.position, now.position)).toBeLessThan(1e-9);
      expect(dist(start.velocity.position, now.velocity.position)).toBeLessThan(1e-6);
      const poses = glide(second, aisleShot(STABLE_LAYOUT, 3), next);
      // one frame later the camera has not jumped: at most what its speed moves it in a frame
      const speed = Math.hypot(
        now.velocity.position.x,
        now.velocity.position.y,
        now.velocity.position.z,
      );
      expect(dist(poses[1].position, poses[0].position)).toBeLessThanOrEqual(speed / 60 + 0.03);
      const end = poses[poses.length - 1];
      expect(dist(end.position, aisleShot(STABLE_LAYOUT, 3).position)).toBeLessThan(1e-9);
    }
  });

  it('with reduced motion the glide is very short and ends on the same pose', () => {
    const from = aisleShot(STABLE_LAYOUT, 1);
    const to = closeShot(STABLE_LAYOUT, 5, 'horse', TEST_RECTS[0]);
    const quick = glideSeconds(from.position.x, 5, { reducedMotion: true });
    const normal = glideSeconds(from.position.x, 5);
    expect(quick).toBeLessThan(normal);
    const a = glidePose(from, to, 1, quick);
    const b = glidePose(from, to, 1, normal);
    expect(dist(a.position, b.position)).toBeLessThan(1e-9);
    expect(dist(a.target, b.target)).toBeLessThan(1e-9);
  });

  it(
    'keeps the camera out of walls, doors, fronts and the animals along every glide (K4)',
    { timeout: 60000 },
    () => {
      const parts = [...stableParts('high'), ...decorParts('high')];
      const solids = parts.map((p) =>
        new THREE.Box3(toVec(p.min), toVec(p.max)).expandByScalar(0.1),
      );
      for (const box of BOXES) {
        const l = boxLayout(box);
        // front plates, rail and the leaf of the door (shut and open)
        for (const open of [0, 1]) {
          const leafX = l.door.closedX + (l.door.openX - l.door.closedX) * open;
          solids.push(
            new THREE.Box3(
              new THREE.Vector3(leafX - l.door.width / 2, 0, l.door.z0),
              new THREE.Vector3(leafX + l.door.width / 2, l.door.height, l.door.z1),
            ),
          );
        }
        solids.push(
          new THREE.Box3(
            new THREE.Vector3(l.x0, 0, 0),
            new THREE.Vector3(l.x1, l.railY + 0.1, 0.11),
          ),
        );
        for (const size of SIZES) {
          const place = horsePlace(box, size);
          const e = HORSE_EXTENTS[size];
          // the box of the animal in the frame of the box (rotated by -90 degrees about Y)
          solids.push(
            new THREE.Box3(
              new THREE.Vector3(place.x - e.max[2], 0, place.z + e.min[0]),
              new THREE.Vector3(place.x - e.min[2], e.max[1], place.z + e.max[0]),
            ),
          );
        }
      }
      const rect = TEST_RECTS[0];
      const poses = [];
      for (const a of BOXES) {
        for (const b of BOXES) {
          poses.push(
            ...glide(
              aisleShot(STABLE_LAYOUT, a),
              aisleShot(STABLE_LAYOUT, b),
              glideSeconds(boxLayout(a).center.x, b),
            ),
          );
        }
        for (const size of SIZES) {
          const close = closeShot(STABLE_LAYOUT, a, size, rect);
          poses.push(...glide(aisleShot(STABLE_LAYOUT, a), close, 0.45));
          poses.push(...glide(close, aisleShot(STABLE_LAYOUT, (a % 8) + 1), 0.57));
        }
      }
      for (const pose of poses) {
        const p = toVec(pose.position);
        expect(clampToCorridor(pose.position)).toEqual(pose.position);
        for (const solid of solids) expect(solid.containsPoint(p)).toBe(false);
      }
    },
  );
});

describe('HORSE_EXTENTS', () => {
  it('holds every vertex of the calm animal and of the full animal in its quiet pose', () => {
    for (const size of SIZES) {
      const e = HORSE_EXTENTS[size];
      const box = new THREE.Box3(new THREE.Vector3(...e.min), new THREE.Vector3(...e.max));
      for (const [tier, quality] of [
        ['calm', 'low'],
        ['full', 'low'],
        ['full', 'high'],
      ]) {
        const horse = createHorse({
          size,
          rider: false,
          tack: false,
          care: true,
          tier,
          quality,
          seed: 3,
        });
        for (let i = 0; i < 90; i += 1) horse.update(1 / 60, IDLE);
        horse.object.updateMatrixWorld(true);
        horse.object.traverse((m) => {
          if (!m.isMesh || !m.visible || !m.geometry.attributes.position?.count) return;
          const v = new THREE.Vector3();
          for (let i = 0; i < m.geometry.attributes.position.count; i += 1) {
            v.fromBufferAttribute(m.geometry.attributes.position, i);
            if (m.isSkinnedMesh) m.applyBoneTransform(i, v);
            v.applyMatrix4(m.matrixWorld);
            expect(box.containsPoint(v), `${size} ${tier} ${quality}`).toBe(true);
          }
        });
      }
    }
  });
});

describe('closeShot (K6, K7)', () => {
  const pixels = (pose, vertices, rect) => {
    let x0 = Infinity;
    let x1 = -Infinity;
    let y0 = Infinity;
    let y1 = -Infinity;
    for (const v of vertices) {
      const px = projectToView(pose, v, rect);
      expect(px).not.toBeNull();
      x0 = Math.min(x0, px.x);
      x1 = Math.max(x1, px.x);
      y0 = Math.min(y0, px.y);
      y1 = Math.max(y1, px.y);
    }
    return { x0, x1, y0, y1 };
  };

  it('fits animal, manger, trough and the bedding into every test rect (horse and pony, all boxes)', () => {
    for (const rect of TEST_RECTS) {
      for (const size of SIZES) {
        for (const box of BOXES) {
          const pose = closeShot(STABLE_LAYOUT, box, size, rect);
          expect(clampToCorridor(pose.position)).toEqual(pose.position);
          const hull = pixels(
            pose,
            [...animal(box, size).vertices, ...closePoints(box, size).slice(8)],
            rect,
          );
          const label = `${size} box ${box} rect ${rect.width}x${rect.height}`;
          expect(hull.x0, label).toBeGreaterThanOrEqual(rect.x + rect.width * 0.04 - 1);
          expect(hull.x1, label).toBeLessThanOrEqual(rect.x + rect.width * 0.96 + 1);
          expect(hull.y0, label).toBeGreaterThanOrEqual(rect.y + rect.height * 0.04 - 1);
          expect(hull.y1, label).toBeLessThanOrEqual(rect.y + rect.height * 0.96 + 1);
        }
      }
    }
  });

  it('shows the animal larger than the aisle shot does', () => {
    for (const rect of TEST_RECTS) {
      for (const size of SIZES) {
        const box = 3;
        const { vertices } = animal(box, size);
        const close = pixels(closeShot(STABLE_LAYOUT, box, size, rect), vertices, rect);
        const aisle = aisleShot(STABLE_LAYOUT, box);
        const all = pixels(aisle, vertices, rect);
        // only what is above the wooden edge of the front (1.2 m) can be seen from the aisle
        const edge = projectToView(aisle, { x: aisle.position.x, y: 1.2, z: 0 }, rect).y;
        const visible = Math.min(all.y1, edge) - all.y0;
        expect(close.y1 - close.y0, `${size} ${rect.width}x${rect.height}`).toBeGreaterThan(
          visible,
        );
      }
    }
  });

  it('chooses another pose for a pony than for a horse', () => {
    const rect = TEST_RECTS[0];
    const a = closeShot(STABLE_LAYOUT, 2, 'horse', rect);
    const b = closeShot(STABLE_LAYOUT, 2, 'pony', rect);
    expect(dist(a.position, b.position) + dist(a.target, b.target)).toBeGreaterThan(0.01);
  });

  it('stays the same for the same input and falls back to the whole view without a rect', () => {
    expect(closeShot(STABLE_LAYOUT, 2, 'horse', TEST_RECTS[1])).toEqual(
      closeShot(STABLE_LAYOUT, 2, 'horse', TEST_RECTS[1]),
    );
    const pose = closeShot(STABLE_LAYOUT, 2, 'horse');
    expect(pose.position.z).toBeLessThanOrEqual(CORRIDOR.z[1]);
  });
});

describe('the view onto manger and trough (S3)', () => {
  const rayPoints = (box) => {
    const l = boxLayout(box);
    const { min, max } = l.manger;
    const t = l.trough;
    return [
      { x: (min.x + max.x) / 2, y: max.y, z: (min.z + max.z) / 2 },
      { x: min.x + 0.05, y: max.y, z: min.z + 0.05 },
      { x: max.x - 0.05, y: max.y, z: min.z + 0.05 },
      { x: min.x + 0.05, y: max.y, z: max.z - 0.05 },
      { x: max.x - 0.05, y: max.y, z: max.z - 0.05 },
      { x: t.center.x, y: t.rim, z: t.center.z },
      { x: t.center.x + t.radius * 0.7, y: t.rim, z: t.center.z },
      { x: t.center.x - t.radius * 0.7, y: t.rim, z: t.center.z },
      { x: t.center.x, y: t.rim, z: t.center.z + t.radius * 0.7 },
      { x: t.center.x, y: t.rim, z: t.center.z - t.radius * 0.7 },
    ];
  };

  it('the ray test sees the animal (a ray at its belly hits it)', () => {
    const { mesh } = animal(2, 'horse');
    const pose = closeShot(STABLE_LAYOUT, 2, 'horse', TEST_RECTS[1]);
    const place = horsePlace(2, 'horse');
    const belly = new THREE.Vector3(place.x + 0.4, 1.0, place.z);
    const origin = toVec(pose.position);
    const ray = new THREE.Raycaster(origin, belly.clone().sub(origin).normalize());
    expect(ray.intersectObject(mesh, false).length).toBeGreaterThan(0);
  });

  it('is not blocked by the real horse or pony in the quiet pose, for every test rect', () => {
    for (const size of SIZES) {
      for (const box of [1, 4, 8]) {
        const { mesh } = animal(box, size);
        for (const rect of TEST_RECTS) {
          const pose = closeShot(STABLE_LAYOUT, box, size, rect);
          const origin = toVec(pose.position);
          for (const target of rayPoints(box)) {
            const to = toVec(target);
            const distance = origin.distanceTo(to);
            const ray = new THREE.Raycaster(
              origin,
              to.clone().sub(origin).normalize(),
              0,
              distance - 0.005,
            );
            const hits = ray.intersectObject(mesh, false);
            expect(
              hits.length,
              `${size} box ${box} ${rect.width}x${rect.height} ${JSON.stringify(target)}`,
            ).toBe(0);
          }
        }
      }
    }
  });
});

describe('the view is not blocked by the decor (X1, X2)', () => {
  /** Does the segment from a to b pass through the box (slab method)? */
  const segmentHitsBox = (a, b, min, max) => {
    let t0 = 0;
    let t1 = 1;
    for (const axis of ['x', 'y', 'z']) {
      const d = b[axis] - a[axis];
      if (Math.abs(d) < 1e-12) {
        if (a[axis] < min[axis] || a[axis] > max[axis]) return false;
      } else {
        const ta = (min[axis] - a[axis]) / d;
        const tb = (max[axis] - a[axis]) / d;
        t0 = Math.max(t0, Math.min(ta, tb));
        t1 = Math.min(t1, Math.max(ta, tb));
        if (t0 > t1) return false;
      }
    }
    return true;
  };

  const FLAT = 0.02;
  const solid = (box) => {
    const x0 = boxLayout(box).x0;
    const parts = decorParts('high')
      .filter((p) => p.max.y - p.min.y > FLAT)
      .map((p) => ({ name: p.name, min: p.min, max: p.max }));
    const front = frontDecorParts().map((p) => ({
      name: `${p.name}@${box}`,
      min: { ...p.min, x: p.min.x + x0 },
      max: { ...p.max, x: p.max.x + x0 },
    }));
    return [...parts, ...front];
  };

  /** The mouth of the real animal of `size` standing in `box` (from the anchors of the stable). */
  const mouthOf = (box, size) => {
    const stable = createStableHorses({ level: 'low' });
    stable.apply(
      rosterTargets([
        {
          box,
          condition: null,
          horse: {
            box,
            size,
            coat: 'bay',
            marking: 'star',
            open: [],
            spotDirt: {},
            boxState: 'clean',
            blanket: false,
          },
        },
      ]),
    );
    return stable.anchors(box).mouth;
  };

  const targets = (box, size) => {
    const l = boxLayout(box);
    const { min, max } = l.manger;
    const t = l.trough;
    const gauge = waterShape(1).gauge;
    return {
      manger: { x: (min.x + max.x) / 2, y: max.y, z: (min.z + max.z) / 2 },
      trough: { x: t.center.x, y: t.rim, z: t.center.z },
      // the blue column of the level gauge stands on the rear wall in line with the bowl
      gauge: {
        x: t.center.x,
        y: (gauge.base + gauge.top) / 2,
        z: -STABLE_LAYOUT.box.depth + 0.035,
      },
      mouth: mouthOf(box, size),
      bedding: {
        x: (l.bedding.min.x + l.bedding.max.x) / 2,
        y: 0.01,
        z: (l.bedding.min.z + l.bedding.max.z) / 2,
      },
      sign: { x: l.sign.x, y: l.sign.y, z: l.sign.z },
    };
  };

  it('no solid decor part lies on the ray from the shot to mouth, manger, trough, gauge, bedding and sign (X1)', () => {
    let boards = 0;
    for (const box of BOXES) {
      const parts = solid(box);
      for (const size of SIZES) {
        const poses = [
          aisleShot(STABLE_LAYOUT, box),
          ...TEST_RECTS.map((rect) => closeShot(STABLE_LAYOUT, box, size, rect)),
        ];
        for (const pose of poses) {
          for (const [what, target] of Object.entries(targets(box, size))) {
            const to = toVec(target);
            const from = toVec(pose.position);
            const end = from.clone().lerp(to, 1 - 0.02 / from.distanceTo(to));
            for (const part of parts) {
              if (what === 'sign' && part.name.startsWith('nameBoard')) {
                // the anchor stands in front of the board: its front face lies behind the anchor
                expect(from.z, 'the shot is on the aisle side of the sign').toBeGreaterThan(to.z);
                expect(part.max.z, `${part.name} lies behind the sign anchor`).toBeLessThanOrEqual(
                  to.z,
                );
                boards += 1;
                continue;
              }
              expect(
                segmentHitsBox(from, end, part.min, part.max),
                `box ${box} ${size} ${what} blocked by ${part.name}`,
              ).toBe(false);
            }
          }
        }
      }
    }
    expect(boards).toBeGreaterThan(0);
  });

  it('tool rack, bales and wheelbarrow are in no close view: no vertex of the built geometry is in the whole picture (X2)', () => {
    const named = decorParts('high').filter((p) => /^(toolRack|bale|wheelbarrow)/.test(p.name));
    expect(named.length).toBeGreaterThan(0);
    // the corners of the real triangles (the merged geometries of the parts), not the box of a part
    const geometries = buildPartGeometries(named, 'high', { shapes: DECOR_SHAPES, bake: false });
    const vertices = [];
    for (const g of Object.values(geometries)) {
      const position = g.attributes.position;
      for (let i = 0; i < position.count; i += 1) {
        vertices.push({ x: position.getX(i), y: position.getY(i), z: position.getZ(i) });
      }
      g.dispose();
    }
    expect(vertices.length).toBeGreaterThan(100);
    const seen = [];
    for (const box of BOXES) {
      for (const size of SIZES) {
        for (const rect of TEST_RECTS) {
          const pose = closeShot(STABLE_LAYOUT, box, size, rect);
          // the whole picture (viewWidth x viewHeight), also behind the buttons of the screen
          const inside = vertices.some((v) => {
            const px = projectToView(pose, v, rect);
            return (
              px && px.x >= 0 && px.x <= rect.viewWidth && px.y >= 0 && px.y <= rect.viewHeight
            );
          });
          if (inside) seen.push(`box ${box} ${size} ${rect.width}x${rect.height}`);
        }
      }
    }
    expect(seen).toEqual([]);
  });
});

describe('followShot (the camera that follows a led horse)', () => {
  const inCorridor = (p) =>
    p.x >= CORRIDOR.x[0] &&
    p.x <= CORRIDOR.x[1] &&
    p.y >= CORRIDOR.y[0] &&
    p.y <= CORRIDOR.y[1] &&
    p.z >= CORRIDOR.z[0] &&
    p.z <= CORRIDOR.z[1];

  it('stands 3.2 m ahead of the body centre on the lead side, looks at its middle', () => {
    for (const lead of [1, -1]) {
      const pose = followShot(STABLE_LAYOUT, { x: 12, z: 2 }, 'horse', lead);
      expect(pose.position).toEqual(clampToCorridor({ x: 12 + 3.2 * lead, y: 1.75, z: 3.4 }));
      expect(pose.target).toEqual({ x: 12, y: 1.0, z: 2 });
    }
    expect(FOLLOW.ahead).toBe(3.2);
  });

  it('looks lower at a pony, by the scale of the pony', () => {
    const horse = followShot(STABLE_LAYOUT, { x: 12, z: 2 }, 'horse', 1);
    const pony = followShot(STABLE_LAYOUT, { x: 12, z: 2 }, 'pony', 1);
    expect(pony.target.y).toBeCloseTo(horse.target.y * STABLE_LAYOUT.ponyScale, 9);
    expect(pony.position).toEqual(horse.position);
  });

  it('keeps the camera in the aisle (x up to 28.0) unless the move-in asks for the end of the corridor (STA-013b#1)', () => {
    const at = { x: 27.2, z: 2 };
    expect(followShot(STABLE_LAYOUT, at, 'horse', 1).position.x).toBe(28.0);
    const far = followShot(STABLE_LAYOUT, at, 'horse', 1, { pastBoxRow: true });
    expect(far.position.x).toBeCloseTo(27.2 + FOLLOW.ahead, 9);
    expect(inCorridor(far.position)).toBe(true);
  });

  it('stays in the corridor at the ends of the aisle', () => {
    for (const x of [-4, 0, 1, 14, 27, 31]) {
      for (const lead of [1, -1]) {
        const pose = followShot(STABLE_LAYOUT, { x, z: 2 }, 'horse', lead);
        expect(inCorridor(pose.position), `x ${x} lead ${lead}`).toBe(true);
      }
    }
  });

  it('keeps 0.8 m from the hull of the animal on every walk of every box and size', () => {
    const hullDistance = (pose, s, size) => {
      const { min, max } = HORSE_EXTENTS[size];
      // the position in the frame of horse.object (rotation about Y by the heading)
      const dx = pose.position.x - s.x;
      const dz = pose.position.z - s.z;
      const c = Math.cos(s.heading);
      const sn = Math.sin(s.heading);
      const lx = dx * c - dz * sn;
      const lz = dx * sn + dz * c;
      const ox = Math.max(min[0] - lx, 0, lx - max[0]);
      const oy = Math.max(min[1] - pose.position.y, 0, pose.position.y - max[1]);
      const oz = Math.max(min[2] - lz, 0, lz - max[2]);
      return Math.hypot(ox, oy, oz);
    };
    for (const size of SIZES) {
      for (const box of BOXES) {
        const plans = [
          dryWalkPlan(box, size),
          washPlan(box, size),
          moveInPlan(box, size),
          rideLeadPlan(box, size),
        ];
        for (const plan of plans) {
          for (let t = 0; t <= plan.duration + 1e-9; t += 0.1) {
            const s = sampleWalk(plan, t);
            if (s.x < 0) continue; // outdoors: the yard camera
            if (plan.cuts.some((c) => t > c.from + 0.1 && t < c.to - 0.1)) continue; // under a veil
            const at = bodyCentre(s, size);
            const pose = followShot(STABLE_LAYOUT, at, size, plan.lead, {
              pastBoxRow: plan.kind !== 'wash',
            });
            const d = hullDistance(pose, s, size);
            expect(d, `${plan.kind} box ${box} ${size} t ${t.toFixed(1)}`).toBeGreaterThanOrEqual(
              0.8,
            );
          }
        }
      }
    }
  });
});

describe('the view onto manger and trough with the care postures of STA-011 (S1)', () => {
  const rayPoints = (box) => {
    const l = boxLayout(box);
    const { min, max } = l.manger;
    const t = l.trough;
    return [
      { x: (min.x + max.x) / 2, y: max.y, z: (min.z + max.z) / 2 },
      { x: min.x + 0.05, y: max.y, z: min.z + 0.05 },
      { x: max.x - 0.05, y: max.y, z: min.z + 0.05 },
      { x: min.x + 0.05, y: max.y, z: max.z - 0.05 },
      { x: max.x - 0.05, y: max.y, z: max.z - 0.05 },
      { x: t.center.x, y: t.rim, z: t.center.z },
      { x: t.center.x + t.radius * 0.7, y: t.rim, z: t.center.z },
      { x: t.center.x - t.radius * 0.7, y: t.rim, z: t.center.z },
      { x: t.center.x, y: t.rim, z: t.center.z + t.radius * 0.7 },
      { x: t.center.x, y: t.rim, z: t.center.z - t.radius * 0.7 },
    ];
  };
  const POSTURES = [
    { head: 'manger', eating: false },
    { head: 'trough', eating: false },
    { head: 'manger', eating: true },
    { head: 'trough', eating: true },
  ];

  it('no ray from the close view to the 10 points meets the animal in any posture over 20 s', () => {
    for (const size of SIZES) {
      for (const box of [1, 8]) {
        const l = boxLayout(box);
        const points = rayPoints(box);
        const hayLine = l.manger.rim + 0.22 + 0.1;
        const poses = TEST_RECTS.map((rect) => closeShot(STABLE_LAYOUT, box, size, rect));
        for (const posture of POSTURES) {
          const th = makeStableHorse({ size, box, seed: 3 });
          th.horse.setCare(posture);
          const mouth = new THREE.Vector3();
          for (let step = 0; step <= 200; step += 1) {
            for (let f = 0; f < 6; f += 1) th.horse.update(DT, HALT);
            const mesh = bodyMesh(th);
            mouthPoint(th, mouth);
            const inManger =
              mouth.x >= l.manger.min.x &&
              mouth.x <= l.manger.max.x &&
              mouth.z >= l.manger.min.z &&
              mouth.z <= l.manger.max.z &&
              mouth.y <= hayLine;
            poses.forEach((pose, r) => {
              const origin = toVec(pose.position);
              points.forEach((target, i) => {
                if (inManger && i === 0) return;
                const to = toVec(target);
                const ray = new THREE.Raycaster(
                  origin,
                  to.clone().sub(origin).normalize(),
                  0,
                  origin.distanceTo(to) - 0.005,
                );
                expect(
                  ray.intersectObject(mesh, false).length,
                  `${size} box ${box} ${JSON.stringify(posture)} rect ${r} point ${i} step ${step}`,
                ).toBe(0);
              });
            });
            mesh.geometry.dispose();
          }
        }
      }
    }
  }, 300000);
});

describe('pastureShot (STA-033a, rule 42: the whole pasture from the viewpoint)', () => {
  const VIEWS_OF_THE_PASTURE = [
    ...TEST_RECTS.slice(1),
    FULL_VIEW,
    WHOLE(1280, 530),
    WHOLE(1024, 768),
  ];

  it('has the four corners of the grass on the ground and head high as the points to show', () => {
    const points = pasturePoints();
    expect(points).toHaveLength(8);
    const a = PASTURE.area;
    for (const p of points) {
      expect([a.x0, a.x1]).toContain(p.x);
      expect([a.z0, a.z1]).toContain(p.z);
    }
    expect(new Set(points.map((p) => p.y)).size).toBe(2);
  });

  it.each(VIEWS_OF_THE_PASTURE.map((rect) => [rect.width, rect.height, rect]))(
    'shows the whole pasture in a free area of %i x %i',
    (_w, _h, rect) => {
      const pose = pastureShot(STABLE_LAYOUT, rect);
      for (const p of pasturePoints()) {
        const px = projectToView(pose, p, rect);
        expect(px, JSON.stringify(p)).not.toBeNull();
        expect(px.x).toBeGreaterThan(rect.x);
        expect(px.x).toBeLessThan(rect.x + rect.width);
        expect(px.y).toBeGreaterThan(rect.y);
        expect(px.y).toBeLessThan(rect.y + rect.height);
      }
    },
  );

  it('stands outside the fence, above the ground, and looks at the middle of the grass', () => {
    const a = PASTURE.area;
    for (const rect of [FULL_VIEW, WHOLE(1280, 530), WHOLE(1024, 768)]) {
      const { position, target } = pastureShot(STABLE_LAYOUT, rect);
      const outside =
        position.x < a.x0 || position.x > a.x1 || position.z < a.z0 || position.z > a.z1;
      expect(outside).toBe(true);
      expect(position.y).toBeGreaterThan(2);
      expect(target.x).toBeCloseTo((a.x0 + a.x1) / 2, 6);
      expect(target.z).toBeCloseTo((a.z0 + a.z1) / 2, 6);
      // inside the ring of the hills round the yard and the pasture
      const ring = YARD.backdrop;
      expect(Math.hypot(position.x - ring.x, position.z - ring.z)).toBeLessThan(ring.radius);
    }
  });

  it('takes the shortest distance that fits: a smaller area sets the camera back, the default view is the full view', () => {
    const full = pastureShot(STABLE_LAYOUT, FULL_VIEW);
    const small = pastureShot(STABLE_LAYOUT, {
      ...WHOLE(640, 800),
      viewWidth: 1280,
    });
    expect(pastureShot(STABLE_LAYOUT)).toEqual(full);
    const dist = (pose) =>
      Math.hypot(pose.position.x - pose.target.x, pose.position.z - pose.target.z);
    expect(dist(small)).toBeGreaterThan(dist(full));
  });
});

// STA-033d (rule 42): from the viewpoint nothing of the furnishing hides the grass or the things on it, and the
// gate, the hay rack and the salt lick are in the picture
describe('the pasture view and the furnishing (STA-033d)', () => {
  const VIEWS_OF_THE_PASTURE = [FULL_VIEW, WHOLE(1280, 530), WHOLE(1024, 768), WHOLE(568, 320)];
  const LEVELS = ['low', 'medium', 'high'];
  const a = PASTURE.area;
  const origin = (pose) => [pose.position.x, pose.position.y, pose.position.z];

  /** Is the straight line from the camera of `pose` to `target` free of the triangles `mesh`? */
  const free = (mesh, pose, target) => {
    const from = origin(pose);
    const d = [target.x - from[0], target.y - from[1], target.z - from[2]];
    const length = Math.hypot(...d);
    const hit = hitTriangles(
      mesh,
      from,
      d.map((v) => v / length),
      { maxDistance: length - 0.02 },
    );
    return hit === Infinity;
  };
  /** The hedges and the trees of the mesh of the yard (the shade tree, the trees behind the fence, the others). */
  const blockers = (level) =>
    partsGeometry(
      outdoorParts(level).filter(
        (p) => p.name.startsWith('hedge.') || p.kind === 'tree' || p.kind === 'shadeTree',
      ),
      level,
    );
  const grid = () => {
    const points = [];
    const nx = Math.ceil((a.x1 - a.x0) / 2);
    const nz = Math.ceil((a.z1 - a.z0) / 2);
    for (let i = 0; i <= nx; i += 1) {
      for (let j = 0; j <= nz; j += 1) {
        points.push({
          x: i === nx ? a.x1 : a.x0 + ((a.x1 - a.x0) * i) / nx,
          y: 0.05,
          z: j === nz ? a.z1 : a.z0 + ((a.z1 - a.z0) * j) / nz,
        });
      }
    }
    return points;
  };

  it('has a grid of points at most 2 m apart, with the four corners', () => {
    const points = grid();
    expect(points.length).toBeGreaterThan(100);
    for (const [x, z] of [
      [a.x0, a.z0],
      [a.x0, a.z1],
      [a.x1, a.z0],
      [a.x1, a.z1],
    ]) {
      expect(points.some((p) => p.x === x && p.z === z)).toBe(true);
    }
    const xs = [...new Set(points.map((p) => p.x))].sort((m, n) => m - n);
    for (let i = 1; i < xs.length; i += 1) expect(xs[i] - xs[i - 1]).toBeLessThanOrEqual(2);
    const zs = [...new Set(points.map((p) => p.z))].sort((m, n) => m - n);
    for (let i = 1; i < zs.length; i += 1) expect(zs[i] - zs[i - 1]).toBeLessThanOrEqual(2);
  });

  it.each(LEVELS)('sees every point of the grass over the hedges and the trees on %s', (level) => {
    const mesh = blockers(level);
    for (const rect of VIEWS_OF_THE_PASTURE) {
      const pose = pastureShot(STABLE_LAYOUT, rect);
      for (const p of grid()) {
        expect(free(mesh, pose, p), `${rect.width}x${rect.height} ${p.x} ${p.z}`).toBe(true);
      }
    }
  });

  it.each(LEVELS)(
    'sees the trough, the shelter, the sand, the gate and the rack and lick free of every tree and hedge on %s',
    (level) => {
      const mesh = blockers(level);
      const t = PASTURE.trough;
      const sh = PASTURE.shelter;
      const roll = PASTURE.roll;
      const g = PASTURE.gate;
      const targets = [
        { x: t.x, y: t.rim, z: t.z },
        { x: (sh.x0 + sh.x1) / 2, y: sh.roofY1, z: (sh.z0 + sh.z1) / 2 },
        { x: sh.x0, y: 1.0, z: sh.z1 },
        { x: roll.x, y: 0.05, z: roll.z },
        { x: roll.x - roll.radius, y: 0.05, z: roll.z },
        { x: (g.x0 + g.x1) / 2, y: 0.6, z: a.z0 },
        { x: g.x0, y: g.height, z: a.z0 },
        { x: g.x1, y: g.height, z: a.z0 },
        { x: PASTURE.rack.x0, y: PASTURE.rack.y1, z: PASTURE.rack.z1 },
        { x: PASTURE.lick.x, y: PASTURE.lick.holder + 0.2, z: PASTURE.lick.z },
      ];
      for (const rect of VIEWS_OF_THE_PASTURE) {
        const pose = pastureShot(STABLE_LAYOUT, rect);
        for (const p of targets)
          expect(free(mesh, pose, p), `${rect.width}x${rect.height} ${JSON.stringify(p)}`).toBe(
            true,
          );
      }
    },
  );

  // the tufts and the flowers have to read from the viewpoint on every level, not as specks
  it.each(LEVELS)(
    'shows the flowers and the tufts at a size that reads (CSS px) on %s',
    (level) => {
      for (const rect of [FULL_VIEW, WHOLE(1024, 768)]) {
        const pose = pastureShot(STABLE_LAYOUT, rect);
        const span = (x, y, z, half) => {
          const p = projectToView(pose, { x: x - half, y, z }, rect);
          const q = projectToView(pose, { x: x + half, y, z }, rect);
          return Math.hypot(p.x - q.x, p.y - q.y);
        };
        const median = (list) => [...list].sort((m, n) => m - n)[list.length >> 1];
        const flowers = flowerGroups(level).flatMap((g) => {
          const r = FLOWER_KINDS.find((k) => k.name === g.kind).radius;
          return g.flowers.map((f) => span(f.x, f.lift, f.z, r));
        });
        const tufts = tuftSpots(level).map((t) => span(t.x, 0, t.z, BLADE.reach));
        expect(median(flowers), `${rect.width} flowers`).toBeGreaterThanOrEqual(9);
        expect(Math.min(...flowers), `${rect.width} flowers`).toBeGreaterThanOrEqual(4);
        expect(median(tufts), `${rect.width} tufts`).toBeGreaterThanOrEqual(15);
      }
    },
  );

  it('has the gate in the picture of the pasture view: all four corners of its frame', () => {
    const g = PASTURE.gate;
    for (const rect of VIEWS_OF_THE_PASTURE) {
      const pose = pastureShot(STABLE_LAYOUT, rect);
      for (const x of [g.x0, g.x1]) {
        for (const y of [0.1, g.height]) {
          const px = projectToView(pose, { x, y, z: a.z0 }, rect);
          expect(px, `${rect.width}x${rect.height} ${x} ${y}`).not.toBeNull();
          expect(px.x).toBeGreaterThan(rect.x);
          expect(px.x).toBeLessThan(rect.x + rect.width);
          expect(px.y).toBeGreaterThan(rect.y);
          expect(px.y).toBeLessThan(rect.y + rect.height);
        }
      }
    }
  });

  it.each(LEVELS)(
    'sees the hay rack and the salt lick at least in part: a line from the viewpoint that misses the roof and the wall, on %s',
    (level) => {
      const shelter = pastureParts(level).filter(
        (p) => p.name === 'shelter.roof' || p.name === 'shelter.wall',
      );
      expect(shelter).toHaveLength(2);
      const mesh = partsGeometry(shelter, level);
      const r = PASTURE.rack;
      const l = PASTURE.lick;
      const half = l.size / 2;
      const corners = (x0, x1, y0, y1, z0, z1) =>
        [x0, x1].flatMap((x) => [y0, y1].flatMap((y) => [z0, z1].map((z) => ({ x, y, z }))));
      const rack = corners(r.x0, r.x1, r.y0, r.y1, r.z0, r.z1);
      const lick = corners(
        l.x - half,
        l.x + half,
        l.holder,
        l.holder + l.size * 0.9,
        l.z - half,
        l.z + half,
      );
      for (const rect of VIEWS_OF_THE_PASTURE) {
        const pose = pastureShot(STABLE_LAYOUT, rect);
        for (const [name, points] of [
          ['rack', rack],
          ['lick', lick],
        ]) {
          const seen = points.filter(
            (p) => free(mesh, pose, p) && projectToView(pose, p, rect) !== null,
          );
          expect(seen.length, `${name} ${rect.width}x${rect.height}`).toBeGreaterThan(0);
        }
      }
    },
  );
});
