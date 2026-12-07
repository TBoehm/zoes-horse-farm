// Place of horse and pony in a box and in the wash bay, checked against the real calm horse mesh
// (STA-012): nothing is penetrated, the muzzle reaches manger and trough, and neither of them is
// covered by the animal when the front is hidden. The pony is the horse scaled about its origin by
// 1.40 / 1.65. The checks stay as tests for every later change of the values in layout.js (STA-011,
// STA-013).
import * as THREE from 'three';
import { beforeAll, describe, expect, it } from 'vitest';
import { createHorse } from '../horse/index.js';
import { HEAD } from '../horse/skeleton.js';
import { STABLE_LAYOUT, barOffsets, boxLayout, horsePlace, stableParts } from './layout.js';
import { decorParts, frontDecorParts } from './decor-plan.js';
import { hayShape } from './props.js';

const SIZES = ['horse', 'pony'];
const BOXES_TO_CHECK = [1, 2, 8];
const BARE = { rider: false, tack: false, tier: 'calm', quality: 'low' };

/** A calm horse standing at `place`; the pony is the horse scaled about the hooves. */
function standAt(place, scale = 1) {
  const horse = createHorse(BARE);
  const group = new THREE.Group();
  group.add(horse.object);
  group.scale.setScalar(scale);
  group.position.set(place.x, 0, place.z);
  group.rotation.y = place.heading;
  group.updateMatrixWorld(true);
  const mesh = horse.object.getObjectByName('horse-calm');
  const position = mesh.geometry.attributes.position;
  const vertices = [];
  for (let i = 0; i < position.count; i += 1) {
    vertices.push(
      new THREE.Vector3().fromBufferAttribute(position, i).applyMatrix4(mesh.matrixWorld),
    );
  }
  return { horse, group, mesh, vertices };
}

let standing;
beforeAll(() => {
  standing = {};
  for (const size of SIZES) {
    for (const box of BOXES_TO_CHECK) {
      const place = horsePlace(box, size);
      standing[`${size}${box}`] = standAt(place, place.scale);
    }
  }
});

const inside = (p, min, max, inset = 0) =>
  p.x > min.x + inset &&
  p.x < max.x - inset &&
  p.y > min.y + inset &&
  p.y < max.y - inset &&
  p.z > min.z + inset &&
  p.z < max.z - inset;

/** The solid boxes around the place of a box: walls, front plates, manger, trough. */
function obstaclesOf(box) {
  const l = boxLayout(box);
  const walls = stableParts()
    .filter((p) => /^(partition\.\d+\.(wood|rail|base)|rearWall|entrance|boxRow)/.test(p.name))
    .filter((p) => p.max.x > l.x0 - 0.2 && p.min.x < l.x1 + 0.2)
    .map((p) => ({ name: p.name, min: p.min, max: p.max }));
  const plates = l.front.plates.map((p, i) => ({
    name: `front.plate.${i}`,
    min: { x: p.x0, y: 0, z: l.front.z0 },
    max: { x: p.x1, y: l.front.woodHeight, z: l.front.z1 },
  }));
  const manger = { name: 'manger', min: l.manger.min, max: l.manger.max };
  const t = l.trough;
  const trough = {
    name: 'trough',
    min: { x: t.center.x - t.radius, y: t.rim - t.depth - 0.05, z: t.center.z - t.radius },
    max: { x: t.center.x + t.radius, y: t.rim, z: t.center.z + t.radius },
  };
  return [...walls, ...plates, manger, trough];
}

describe.each(SIZES)('a %s in its box', (size) => {
  it.each(BOXES_TO_CHECK)(
    'stands in box %i without penetrating wall, front, manger or trough',
    (box) => {
      const { vertices } = standing[`${size}${box}`];
      for (const o of obstaclesOf(box)) {
        const hit = vertices.find((p) => inside(p, o.min, o.max, 0.005));
        expect(hit && `${o.name} at ${hit.toArray().map((n) => n.toFixed(2))}`).toBeFalsy();
      }
      const l = boxLayout(box);
      for (const p of vertices) {
        expect(p.z).toBeLessThan(l.front.z0 - 0.05);
        expect(p.z).toBeGreaterThan(-3.5);
        expect(p.x).toBeGreaterThan(l.x0);
        expect(p.x).toBeLessThan(l.x1);
      }
    },
  );

  it('stands parallel to the front with the head to the head wall', () => {
    const { vertices } = standing[`${size}1`];
    const xs = vertices.map((p) => p.x);
    const zs = vertices.map((p) => p.z);
    const lengthX = Math.max(...xs) - Math.min(...xs);
    const widthZ = Math.max(...zs) - Math.min(...zs);
    // the body is much longer along the aisle than across it
    expect(lengthX).toBeGreaterThan(2 * widthZ);
    // the head (the end towards -X) is nearer to the head wall than the tail
    const place = horsePlace(1, size);
    expect(Math.min(...xs)).toBeLessThan(place.chestX);
    expect(Math.max(...xs)).toBeGreaterThan(place.x);
  });

  it('shows the withers above the wood wall with room for the bars to be seen through', () => {
    const { vertices } = standing[`${size}1`];
    const place = horsePlace(1, size);
    // withers: the top of the back in front of the middle of the body
    const back = vertices.filter((p) => Math.abs(p.x - (place.x + 0.25 * place.scale)) < 0.3);
    const withers = Math.max(...back.map((p) => p.y));
    const expected = size === 'horse' ? 1.65 : 1.4;
    expect(withers).toBeGreaterThan(expected - 0.15);
    expect(withers).toBeGreaterThanOrEqual(STABLE_LAYOUT.front.woodHeight + 0.15);
    // the bars hide at most a quarter of the view: bar width over the spacing of the bars
    const bars = barOffsets(1.15);
    const spacing = bars[1] - bars[0];
    expect(STABLE_LAYOUT.front.barWidth / spacing).toBeLessThanOrEqual(0.25);
  });

  it('keeps the chest 0.95 m in front of the head wall', () => {
    const { vertices } = standing[`${size}2`];
    const l = boxLayout(2);
    const place = l.place[size];
    // the chest is the front-most point of the torso: at the height of the breast (1.1 to 1.3 m on
    // the horse) and beside the neck (0.1 to 0.2 m from the centre line)
    const band = vertices.filter(
      (p) =>
        p.y >= 1.1 * place.scale &&
        p.y <= 1.3 * place.scale &&
        Math.abs(p.z - place.z) >= 0.1 * place.scale &&
        Math.abs(p.z - place.z) <= 0.2 * place.scale,
    );
    const front = Math.min(...band.map((p) => p.x));
    expect(Math.abs(front - l.headWallX - 0.95)).toBeLessThanOrEqual(0.01);
  });

  it('lets a horse pass the open door and stay under the rail', () => {
    const { vertices } = standing[`${size}1`];
    const half = Math.max(...vertices.map((p) => Math.abs(p.z - horsePlace(1, size).z)));
    expect(half + 0.05).toBeLessThanOrEqual(0.6);
    expect(Math.max(...vertices.map((p) => p.y)) + 0.05).toBeLessThanOrEqual(2.4);
  });
});

describe.each(SIZES)('manger and trough for a %s', (size) => {
  /** Length of the chain neck1 → neck2 → neck3 → head and the head, scaled for the pony. */
  function reachOf(box) {
    const { horse, group } = standing[`${size}${box}`];
    group.updateMatrixWorld(true);
    const bones = ['neck1', 'neck2', 'neck3', 'head'].map((n) => {
      const bone = horse.bones[n];
      return bone.getWorldPosition(new THREE.Vector3());
    });
    const scale = group.scale.x;
    let length = HEAD.length * scale;
    for (let i = 1; i < bones.length; i += 1) length += bones[i].distanceTo(bones[i - 1]);
    return { base: bones[0], length };
  }

  const targets = (box) => {
    const l = boxLayout(box);
    return {
      hay: new THREE.Vector3(l.manger.center.x, hayShape(1).top, l.manger.center.z),
      water: new THREE.Vector3(l.trough.center.x, l.trough.rim, l.trough.center.z),
    };
  };

  it.each(['hay', 'water'])('reaches the %s without a step and without turning', (what) => {
    for (const box of BOXES_TO_CHECK) {
      const { base, length } = reachOf(box);
      const target = targets(box)[what];
      const delta = target.clone().sub(base);
      expect(delta.length()).toBeLessThanOrEqual(0.9 * length);
      // the target lies in front of the neck base, in the direction of the gaze (-X)
      expect(-delta.x).toBeGreaterThanOrEqual(0.3);
      expect(target.y).toBeGreaterThanOrEqual(0.3);
    }
  });

  it('does not cover manger or trough from the aisle when the front is hidden', () => {
    const box = 2;
    const { mesh } = standing[`${size}${box}`];
    const l = boxLayout(box);
    const m = l.manger;
    const t = l.trough;
    const points = {
      manger: [
        m.center,
        { x: m.center.x, y: m.rim, z: m.min.z + 0.05 },
        { x: m.center.x, y: m.rim, z: m.max.z - 0.05 },
        { x: m.min.x + 0.05, y: m.rim, z: m.center.z },
        { x: m.max.x - 0.05, y: m.rim, z: m.center.z },
      ],
      trough: [
        t.center,
        { x: t.center.x - 0.1, y: t.rim, z: t.center.z },
        { x: t.center.x + 0.1, y: t.rim, z: t.center.z },
        { x: t.center.x, y: t.rim, z: t.center.z - 0.1 },
        { x: t.center.x, y: t.rim, z: t.center.z + 0.1 },
      ],
    };
    const ray = new THREE.Raycaster();
    for (const y of [1.3, 1.7]) {
      for (const z of [2.5, 3.9]) {
        const camera = new THREE.Vector3(l.center.x, y, z);
        for (const [name, list] of Object.entries(points)) {
          for (const p of list) {
            const target = new THREE.Vector3(p.x, p.y, p.z);
            const direction = target.clone().sub(camera);
            const distance = direction.length();
            ray.set(camera, direction.normalize());
            ray.far = distance - 0.01;
            const hits = ray.intersectObject(mesh, false);
            expect(
              hits.length === 0 ? null : `${name} covered from ${camera.toArray()}`,
            ).toBeNull();
          }
        }
      }
    }
  });
});

describe.each(SIZES)('a %s in the wash bay', (size) => {
  it('fits on the wash bay without touching hose, ring or walls', () => {
    const w = STABLE_LAYOUT.washBay;
    const scale = size === 'pony' ? STABLE_LAYOUT.ponyScale : 1;
    const { vertices } = standAt(w.place, scale);
    for (const p of vertices) {
      expect(p.x).toBeGreaterThanOrEqual(w.x0 + 0.2);
      expect(p.x).toBeLessThanOrEqual(w.x1 - 0.2);
      expect(p.z).toBeGreaterThanOrEqual(w.z0 + 0.2);
      expect(p.z).toBeLessThanOrEqual(w.z1 - 0.2);
    }
    const fittings = stableParts().filter(
      (p) => p.name.startsWith('washBay.') && !['washBay.floor', 'washBay.drain'].includes(p.name),
    );
    for (const o of fittings) {
      const hit = vertices.find((p) => inside(p, o.min, o.max, 0.005));
      expect(hit && o.name).toBeFalsy();
    }
  });
});

// --- STA-025b: the decoration leaves the place of the horses free ------------------------------------

describe.each(SIZES)('decoration around a %s (STA-025b)', (size) => {
  const parts = decorParts('high');

  it.each(BOXES_TO_CHECK)('has no decoration in the body of the horse in box %i', (box) => {
    const { vertices } = standing[`${size}${box}`];
    for (const o of parts) {
      const hit = vertices.find((p) => inside(p, o.min, o.max, 0.005));
      expect(hit && `${o.name} at ${hit.toArray().map((n) => n.toFixed(2))}`).toBeFalsy();
    }
  });

  it('has no decoration in the body of the horse in the wash bay', () => {
    const w = STABLE_LAYOUT.washBay;
    const { vertices } = standAt(w.place, size === 'pony' ? STABLE_LAYOUT.ponyScale : 1);
    for (const o of parts) {
      const hit = vertices.find((p) => inside(p, o.min, o.max, 0.005));
      expect(hit && o.name).toBeFalsy();
    }
  });

  it('keeps the name board and the halter of the front out of the head of the horse', () => {
    for (const box of BOXES_TO_CHECK) {
      const l = boxLayout(box);
      const { vertices } = standing[`${size}${box}`];
      // the decoration of the front lies on the left plate, in front of the plane z = 0.15
      const plate = {
        min: { x: l.x0, y: 0.9, z: -0.05 },
        max: { x: l.x0 + 1.15, y: 2.2, z: 0.15 },
      };
      expect(vertices.find((p) => inside(p, plate.min, plate.max))).toBeUndefined();
    }
  });
});

// --- STA-025b: the sign anchor of a box is seen through its name board ----------------------------------

describe('the name board and the sign anchor of a front (STA-025b)', () => {
  // The cameras of the tests of STA-012: x in the middle of the box, y 1.3 or 1.7, z 2.5 or 3.9.
  const CAMERAS = [1.3, 1.7].flatMap((y) => [2.5, 3.9].map((z) => ({ y, z })));
  const BOXES = [1, 2, 3, 4, 5, 6, 7, 8];
  const worldBox = (p, x0) =>
    new THREE.Box3(
      new THREE.Vector3(p.min.x + x0, p.min.y, p.min.z),
      new THREE.Vector3(p.max.x + x0, p.max.y, p.max.z),
    );
  const board = frontDecorParts().find((p) => p.name === 'nameBoard');

  it('shows nothing between the camera and the anchor, and the board right behind the anchor', () => {
    const others = decorParts('high').filter((p) => p.max.y > 0.02);
    const front = frontDecorParts().filter((p) => p.name !== 'nameBoard');
    for (const b of BOXES) {
      const l = boxLayout(b);
      const anchor = new THREE.Vector3(l.sign.x, l.sign.y, l.sign.z);
      for (const { y, z } of CAMERAS) {
        const from = new THREE.Vector3(l.center.x, y, z);
        const ray = new THREE.Ray(from, anchor.clone().sub(from).normalize());
        const distance = from.distanceTo(anchor);
        const hit = (box) => ray.intersectBox(box, new THREE.Vector3())?.distanceTo(from) ?? null;
        for (const p of others) {
          const d = hit(worldBox(p, 0));
          expect(d === null || d >= distance, `box ${b} ${p.name} from y ${y} z ${z}`).toBe(true);
        }
        for (const p of front) {
          const d = hit(worldBox(p, l.x0));
          expect(d === null || d >= distance, `box ${b} ${p.name} from y ${y} z ${z}`).toBe(true);
        }
        const d = hit(worldBox(board, l.x0));
        expect(d, `box ${b} board from y ${y} z ${z}`).not.toBeNull();
        expect(d).toBeGreaterThanOrEqual(distance - 1e-6);
        expect(d).toBeLessThan(distance + 0.2);
      }
    }
  });

  it('projects the anchor into the picture of the board from the cameras', () => {
    for (const fov of [55, 70, 80]) {
      for (const b of BOXES) {
        const l = boxLayout(b);
        const anchor = new THREE.Vector3(l.sign.x, l.sign.y, l.sign.z);
        const box = worldBox(board, l.x0);
        for (const { y, z } of CAMERAS) {
          const cam = new THREE.PerspectiveCamera(fov, 1.6, 0.1, 80);
          cam.position.set(l.center.x, y, z);
          cam.lookAt(l.center.x, 1.0, -2.0);
          cam.updateMatrixWorld(true);
          const ndc = (v) => v.clone().project(cam);
          const corners = [box.min.x, box.max.x].flatMap((x) =>
            [box.min.y, box.max.y].map((yy) => ndc(new THREE.Vector3(x, yy, box.max.z))),
          );
          const a = ndc(anchor);
          const [x0, x1] = [
            Math.min(...corners.map((c) => c.x)),
            Math.max(...corners.map((c) => c.x)),
          ];
          const [y0, y1] = [
            Math.min(...corners.map((c) => c.y)),
            Math.max(...corners.map((c) => c.y)),
          ];
          const where = `box ${b} fov ${fov} from y ${y} z ${z}`;
          expect(a.x, where).toBeGreaterThanOrEqual(x0);
          expect(a.x, where).toBeLessThanOrEqual(x1);
          expect(a.y, where).toBeGreaterThanOrEqual(y0);
          expect(a.y, where).toBeLessThanOrEqual(y1);
        }
      }
    }
  });
});
