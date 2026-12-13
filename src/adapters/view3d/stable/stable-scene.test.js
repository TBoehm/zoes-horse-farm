// The stable scene (STA-012): contract, defaults, every switch (at once and with a transition),
// light, view into a box, same parts on every level, give-back and restore. No WebGL: a fake
// renderer, the canvas double and the GPU stand-in of tests/support.
import * as THREE from 'three';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { installFakeCanvas } from '../../../../tests/support/fake-canvas.js';
import { sceneStats } from '../../../../tests/support/scene-stats.js';
import { collectGpuObjects, createGpuEpoch, detachFromLostContext } from '../resilience.js';
import { QUALITY_PRESETS } from '../quality.js';
import { STABLE_SEED, createRng } from '../textures.js';
import { beddingLook } from './bedding.js';
import { DECOR_SHAPES } from './decor.js';
import { decorParts, frontDecorParts } from './decor-plan.js';
import { SPOTS, TOOL_SPOTS } from '../../../domain/stable/grooming.js';
import {
  FEED_STAND,
  PASTURE,
  STABLE_LAYOUT,
  boxLayout,
  horsePlace,
  stableParts,
} from './layout.js';
import { PICK_FILTERS } from './hit-volumes.js';
import { moveInPlan, sampleWalk } from './walk-path.js';
import {
  TEST_RECTS,
  aisleShot,
  closeShot,
  horseCentre,
  orbitShot,
  pastureShot,
  projectToView,
} from './stable-camera.js';
import { boxVolume, rayThroughPixel } from './pick-math.js';
import { REVEAL_KEY, buildPartGeometries, hayShape, waterShape } from './props.js';
import { stableAssetPlan } from './stable-asset-plan.js';
import { PASTURE_RENDER_ORDER } from './pasture-mesh.js';
import { STABLE_LIGHTS, TRANSITION_S, createStableScene } from './stable-scene.js';

const BOXES = [1, 2, 3, 4, 5, 6, 7, 8];
const LEVELS = ['low', 'medium', 'high'];
const renderer = () => ({
  shadowMap: { enabled: true },
  capabilities: { getMaxAnisotropy: () => 8 },
});
const build = (level = 'low', extra = {}) =>
  createStableScene(renderer(), {
    quality: QUALITY_PRESETS[level],
    rng: createRng(STABLE_SEED),
    ...extra,
  });

beforeAll(() => installFakeCanvas());

/** Runs the scene for `seconds` in steps of 0.1 s (the largest step it takes). */
const run = (stable, seconds) => {
  for (let t = 0; t < seconds - 1e-9; t += 0.1) stable.update(0.1);
};
const mesh = (stable, name) => stable.scene.getObjectByName(name);
const matrixAt = (m, i) => {
  const out = new THREE.Matrix4();
  m.getMatrixAt(i, out);
  return out;
};
const isNull = (m, i) =>
  matrixAt(m, i)
    .elements.slice(0, 15)
    .every((e) => e === 0);
const reveal = (m, i) => m.geometry.getAttribute('aReveal').getX(i);
const instanceBox = (m, i) => {
  m.geometry.computeBoundingBox();
  return m.geometry.boundingBox.clone().applyMatrix4(matrixAt(m, i));
};
/** Height of the flat inner face of the bedding of instance i (the rim rises above it, STA-025b). */
const innerHeight = (m, i) => {
  const { position, normal } = m.geometry.attributes;
  let top = -Infinity;
  for (let k = 0; k < position.count; k += 1) {
    if (normal.getY(k) > 0.999) top = Math.max(top, position.getY(k));
  }
  return top * matrixAt(m, i).elements[5];
};
const snapshot = (stable) => {
  const out = {};
  stable.scene.traverse((o) => {
    if (o.isInstancedMesh) out[o.name] = [...o.instanceMatrix.array];
  });
  return out;
};
const PER_BOX = {
  'stable-front-wood': 2,
  'stable-door': 1,
  'stable-bars': 24,
  'stable-rails': 1,
  'stable-manger': 1,
  'stable-hay': 1,
  'stable-trough': 1,
  'stable-water': 1,
  'stable-bedding': 1,
  'stable-manure': 5,
};
/**
 * Remembers the instance data of every mesh; the returned check fails when anything changed except
 * the meshes in `allowed` of box `box` (matrices and reveal values are both compared).
 */
const without = (stable, allowed, box) => {
  const names = [allowed].flat().filter(Boolean);
  const read = () => {
    const out = {};
    stable.scene.traverse((o) => {
      if (!o.isInstancedMesh) return;
      const reveals = o.geometry.getAttribute('aReveal');
      out[o.name] = {
        matrices: [...o.instanceMatrix.array],
        reveals: reveals && [...reveals.array],
      };
    });
    return out;
  };
  const before = read();
  return () => {
    const after = read();
    for (const [n, per] of Object.entries(PER_BOX)) {
      for (const b of BOXES) {
        if (names.includes(n) && b === box) continue;
        const o = (b - 1) * per;
        const same = before[n].matrices
          .slice(o * 16, (o + per) * 16)
          .every((e, i) => e === after[n].matrices[o * 16 + i]);
        expect(same, `${n} of box ${b} changed (matrices)`).toBe(true);
        if (before[n].reveals) {
          const sameReveal = before[n].reveals
            .slice(o, o + per)
            .every((e, i) => e === after[n].reveals[o + i]);
          expect(sameReveal, `${n} of box ${b} changed (reveal)`).toBe(true);
        }
      }
    }
  };
};

const FRONT_MESHES = ['stable-front-wood', 'stable-door', 'stable-bars', 'stable-rails'];

describe('contract', () => {
  it('fills the scene module interface and the stable additions', () => {
    const stable = build();
    expect(stable.kind).toBe('stable');
    expect(stable.scene.isScene).toBe(true);
    expect(typeof stable.compileRoot.traverse).toBe('function');
    for (const name of [
      'setQuality',
      'applyQualityStage',
      'syncAnisotropy',
      'restoreAfterContextLoss',
      'evictGpu',
      'gpuObjects',
      'update',
      'dispose',
      'setBoxState',
      'setSupplies',
      'setFront',
      'setDoor',
      'burst',
      'boxInfo',
    ]) {
      expect(typeof stable[name], name).toBe('function');
    }
    expect(stable.layout).toBe(STABLE_LAYOUT);
    stable.dispose();
  });

  it('has the named meshes with the instance counts of the architecture', () => {
    const stable = build();
    const counts = {
      'stable-front-wood': 16,
      'stable-door': 8,
      'stable-manger': 8,
      'stable-hay': 8,
      'stable-trough': 8,
      'stable-water': 8,
      'stable-bedding': 8,
      'stable-manure': 40,
    };
    for (const [name, count] of Object.entries(counts)) {
      expect(mesh(stable, name), name).toBeTruthy();
      expect(mesh(stable, name).count, name).toBe(count);
    }
    for (const name of [
      'stable-shell',
      'stable-wood',
      'stable-bars',
      'stable-rails',
      'stable-straw',
      'stable-metal',
      'stable-lamps',
      'stable-fx-points',
      'stable-fx-straw',
    ]) {
      expect(mesh(stable, name), name).toBeTruthy();
    }
    stable.dispose();
  });

  it('keeps every mesh visible and unculled, and nothing casts a shadow', () => {
    const stable = build('high');
    stable.scene.traverse((o) => {
      if (o.isMesh || o.isPoints) {
        // the soft shadow spot of the horses shows only with a horse (STA-013a), the veil of the
        // runs only while it covers something (STA-013b)
        // the leader and her rope (STA-028) hide as a whole: the group is off, the parts stay on
        // the tufts and flowers (STA-033d) show only in the pasture view (tested there)
        const ownVisible = ![
          'stable-horse-shadow',
          'stable-veil',
          'stable-rope',
          'stable-pasture-details',
        ].includes(o.name);
        expect(o.visible, o.name).toBe(ownVisible);
        expect(o.frustumCulled, o.name).toBe(false);
        expect(o.castShadow, o.name).toBe(false);
      }
    });
    stable.dispose();
  });

  it('has no environment, no fog and only a colour as background', () => {
    const stable = build();
    expect(stable.scene.environment).toBeNull();
    expect(stable.scene.fog).toBeNull();
    expect(stable.scene.background.isColor).toBe(true);
    stable.dispose();
  });

  it('compiles only what is visible and keeps the lights to the scene', () => {
    const stable = build();
    const seen = [];
    stable.compileRoot.traverse((o) => seen.push(o));
    const visible = [];
    stable.scene.traverseVisible((o) => visible.push(o));
    // what is visible, and the hidden leader with her rope (STA-028), so that no program is built
    // with the first step outdoors
    const hidden = seen.filter((o) => !visible.includes(o));
    expect(seen.length).toBe(visible.length + hidden.length);
    expect(hidden.length).toBeGreaterThan(0);
    for (const o of hidden) {
      let inside = false;
      for (let n = o; n; n = n.parent)
        if (n.name === 'stable-leader' || n.name === 'stable-rope') inside = true;
      expect(inside, o.name).toBe(true);
    }
    let n = 0;
    stable.compileRoot.traverseVisible(() => (n += 1));
    expect(n).toBe(0);
    stable.dispose();
  });
});

describe('light', () => {
  /** Lambert irradiance of a surface with the normal n (white surface) from STABLE_LIGHTS. */
  function irradiance(n) {
    const lum = (hex) => {
      const c = new THREE.Color(hex);
      return 0.2126 * c.r + 0.7152 * c.g + 0.0722 * c.b;
    };
    const L = STABLE_LIGHTS;
    const k = 0.5 + 0.5 * n.y;
    const hemi =
      (lum(L.hemisphere.ground) * (1 - k) + lum(L.hemisphere.sky) * k) * L.hemisphere.intensity;
    let sum = hemi + lum(L.ambient.color) * L.ambient.intensity;
    for (const d of L.directional) {
      const to = new THREE.Vector3(...d.position).normalize();
      sum += Math.max(0, n.dot(to)) * lum(d.color) * d.intensity;
    }
    return sum;
  }

  it('lights the walls, floor and doors from every side nearly alike', () => {
    const normals = [
      new THREE.Vector3(1, 0, 0),
      new THREE.Vector3(-1, 0, 0),
      new THREE.Vector3(0, 1, 0),
      new THREE.Vector3(0, 0, 1),
      new THREE.Vector3(0, 0, -1),
    ];
    const values = normals.map(irradiance);
    const best = Math.max(...values);
    for (const v of values) expect(v).toBeGreaterThanOrEqual(0.55 * best);
  });

  it('puts the lights into the scene as announced, without shadows', () => {
    const stable = build();
    const lights = [];
    stable.scene.traverse((o) => o.isLight && lights.push(o));
    expect(lights.filter((l) => l.isHemisphereLight)).toHaveLength(1);
    expect(lights.filter((l) => l.isAmbientLight)).toHaveLength(1);
    expect(lights.filter((l) => l.isDirectionalLight)).toHaveLength(2);
    for (const l of lights) expect(l.castShadow).toBe(false);
    const hemi = lights.find((l) => l.isHemisphereLight);
    expect(hemi.intensity).toBe(STABLE_LIGHTS.hemisphere.intensity);
    expect(hemi.color.getHex()).toBe(STABLE_LIGHTS.hemisphere.sky);
    expect(hemi.groundColor.getHex()).toBe(STABLE_LIGHTS.hemisphere.ground);
    expect(lights.find((l) => l.isAmbientLight).intensity).toBe(STABLE_LIGHTS.ambient.intensity);
    // the mood of the stable (STA-025b): warm sky and main light, cool fill from the entrance
    const warm = (hex) => hex >> 16 > (hex & 255);
    expect(warm(STABLE_LIGHTS.hemisphere.sky)).toBe(true);
    expect(warm(STABLE_LIGHTS.directional[0].color)).toBe(true);
    expect(warm(STABLE_LIGHTS.directional[1].color)).toBe(false);
    expect(STABLE_LIGHTS.ambient.intensity).toBeLessThan(0.5);
    expect(stable.scene.background.getHex()).toBe(0xdfeef7);
    stable.dispose();
  });

  it('switches the shadow map of the renderer off on every level and every stage', () => {
    for (const level of LEVELS) {
      const r = renderer();
      const stable = createStableScene(r, { quality: QUALITY_PRESETS.low, rng: createRng(1) });
      r.shadowMap.enabled = true;
      stable.setQuality(QUALITY_PRESETS[level], { gpu: true });
      expect(r.shadowMap.enabled).toBe(false);
      r.shadowMap.enabled = true;
      for (const id of ['shadows', 'materials', 'density', 'characters']) {
        stable.applyQualityStage(id, QUALITY_PRESETS[level]);
        expect(r.shadowMap.enabled).toBe(false);
        r.shadowMap.enabled = true;
      }
      stable.dispose();
    }
  });
});

describe('defaults', () => {
  it('shows every front, closes every door, empties every manger, a little water, clean bedding', () => {
    const stable = build();
    for (const b of BOXES) {
      expect(stable.boxInfo(b)).toMatchObject({
        state: 'clean',
        hay: false,
        water: false,
        front: true,
        door: false,
      });
      expect(isNull(mesh(stable, 'stable-hay'), b - 1)).toBe(true);
      expect(isNull(mesh(stable, 'stable-water'), b - 1)).toBe(false);
      expect(instanceBox(mesh(stable, 'stable-water'), b - 1).max.y).toBeCloseTo(
        waterShape(0).gauge.top,
        3,
      );
      expect(innerHeight(mesh(stable, 'stable-bedding'), b - 1)).toBeCloseTo(
        beddingLook('clean').height,
        4,
      );
      for (let i = 0; i < 5; i += 1)
        expect(isNull(mesh(stable, 'stable-manure'), (b - 1) * 5 + i)).toBe(true);
    }
    stable.dispose();
  });

  it('has a manger, a trough and bedding of visible size in every box', () => {
    const stable = build();
    for (const name of ['stable-manger', 'stable-trough', 'stable-bedding']) {
      for (const b of BOXES) {
        const box = instanceBox(mesh(stable, name), b - 1);
        const size = box.getSize(new THREE.Vector3());
        expect(Math.max(size.x, size.z), `${name} ${b}`).toBeGreaterThan(0.3);
        expect(size.y).toBeGreaterThan(0.03);
      }
    }
    stable.dispose();
  });

  it('shows the state at once when the scene is new, without any update', () => {
    const stable = build();
    stable.setSupplies(3, { hay: true, water: true }, { animate: true });
    // an animated change has not moved yet, a plain one has
    stable.setSupplies(5, { hay: true, water: true });
    expect(isNull(mesh(stable, 'stable-hay'), 4)).toBe(false);
    stable.dispose();
  });
});

describe('errors', () => {
  it.each([0, 9, -1, 1.5, '1', null, undefined])('throws for the box %s', (bad) => {
    const stable = build();
    expect(() => stable.setBoxState(bad, 'clean')).toThrow(/box/i);
    expect(() => stable.setSupplies(bad, { hay: true })).toThrow(/box/i);
    expect(() => stable.setFront(bad, true)).toThrow(/box/i);
    expect(() => stable.setDoor(bad, true)).toThrow(/box/i);
    expect(() => stable.boxInfo(bad)).toThrow(/box/i);
    stable.dispose();
  });

  it('throws for an unknown state and ignores a repeated value', () => {
    const stable = build();
    expect(() => stable.setBoxState(1, 'tidy')).toThrow(/state/i);
    const before = snapshot(stable);
    stable.setBoxState(1, 'clean');
    stable.setFront(1, true);
    stable.setDoor(1, false);
    stable.setSupplies(1, { hay: false, water: false });
    expect(snapshot(stable)).toEqual(before);
    stable.dispose();
  });
});

describe('front', () => {
  it.each(BOXES)('hides the front of box %i and leaves all others (at once)', (box) => {
    const stable = build();
    const check = without(stable, FRONT_MESHES, box);
    stable.setFront(box, false);
    for (const name of ['stable-front-wood', 'stable-door', 'stable-bars', 'stable-rails']) {
      const per = PER_BOX[name];
      for (let i = 0; i < per; i += 1)
        expect(isNull(mesh(stable, name), (box - 1) * per + i)).toBe(true);
    }
    check();
    expect(stable.boxInfo(box).front).toBe(false);
    for (const b of BOXES) if (b !== box) expect(stable.boxInfo(b).front).toBe(true);
    stable.dispose();
  });

  it('shows the front again, sets it back as it was', () => {
    const stable = build();
    const before = snapshot(stable);
    stable.setFront(4, false);
    stable.setFront(4, true);
    expect(snapshot(stable)).toEqual(before);
    stable.dispose();
  });

  it('fades with a transition: 0 < reveal < 1 after 0.2 s, at the target after 0.4 s', () => {
    expect(TRANSITION_S).toEqual({ front: 0.4, door: 0.8, hay: 0.6, water: 0.8, boxState: 1.0 });
    const stable = build();
    stable.setFront(2, false, { animate: true });
    const wood = mesh(stable, 'stable-front-wood');
    expect(reveal(wood, 2)).toBe(1);
    run(stable, 0.2);
    expect(reveal(wood, 2)).toBeGreaterThan(0);
    expect(reveal(wood, 2)).toBeLessThan(1);
    expect(isNull(wood, 2)).toBe(false);
    run(stable, 0.2);
    expect(reveal(wood, 2)).toBe(0);
    expect(isNull(wood, 2)).toBe(true);
    // and in again
    stable.setFront(2, true, { animate: true });
    stable.update(0.1);
    expect(reveal(wood, 2)).toBeGreaterThan(0);
    expect(reveal(wood, 2)).toBeLessThan(1);
    run(stable, 0.5);
    expect(reveal(wood, 2)).toBe(1);
    stable.dispose();
  });

  it('starts a new change from the shown value and caps the step at 0.1 s', () => {
    const stable = build();
    const wood = mesh(stable, 'stable-front-wood');
    stable.setFront(1, false, { animate: true });
    stable.update(0.1);
    const mid = reveal(wood, 0);
    stable.setFront(1, true, { animate: true });
    expect(reveal(wood, 0)).toBeCloseTo(mid, 6);
    stable.update(0.1);
    expect(reveal(wood, 0)).toBeGreaterThan(mid);
    const other = build();
    other.setFront(1, false, { animate: true });
    other.update(30);
    expect(reveal(mesh(other, 'stable-front-wood'), 0)).toBeGreaterThan(0);
    stable.dispose();
    other.dispose();
  });
});

describe('door', () => {
  it.each(BOXES)('opens only the door of box %i', (box) => {
    const stable = build();
    const check = without(stable, ['stable-door', 'stable-bars'], box);
    stable.setDoor(box, true);
    const door = instanceBox(mesh(stable, 'stable-door'), box - 1);
    expect((door.min.x + door.max.x) / 2).toBeCloseTo(boxLayout(box).door.openX, 3);
    const bars = mesh(stable, 'stable-bars');
    expect(instanceBox(bars, (box - 1) * 24 + 16).min.x).toBeGreaterThan(
      boxLayout(box).door.closedX,
    );
    // the bars of the door move too; nothing else of any box changes
    check();
    for (const b of BOXES) {
      if (b === box) continue;
      expect(stable.boxInfo(b).door).toBe(false);
    }
    stable.setDoor(box, false);
    const closed = instanceBox(mesh(stable, 'stable-door'), box - 1);
    expect((closed.min.x + closed.max.x) / 2).toBeCloseTo(boxLayout(box).door.closedX, 3);
    stable.dispose();
  });

  it('opens with a transition of 0.8 s', () => {
    const stable = build();
    stable.setDoor(3, true, { animate: true });
    const centre = () => {
      const b = instanceBox(mesh(stable, 'stable-door'), 2);
      return (b.min.x + b.max.x) / 2;
    };
    const l = boxLayout(3);
    stable.update(0.1);
    stable.update(0.1);
    stable.update(0.1);
    stable.update(0.1);
    expect(centre()).toBeGreaterThan(l.door.closedX);
    expect(centre()).toBeLessThan(l.door.openX);
    for (let i = 0; i < 5; i += 1) stable.update(0.1);
    expect(centre()).toBeCloseTo(l.door.openX, 3);
    stable.dispose();
  });

  it('is independent of the front: open, hide, show gives an open door again', () => {
    for (const open of [true, false]) {
      const stable = build();
      stable.setDoor(6, open);
      const before = snapshot(stable)['stable-door'];
      stable.setFront(6, false);
      stable.setFront(6, true);
      expect(snapshot(stable)['stable-door']).toEqual(before);
      expect(stable.boxInfo(6).door).toBe(open);
      stable.dispose();
    }
  });

  it('keeps the door independent with transitions running', () => {
    const stable = build();
    stable.setDoor(2, true, { animate: true });
    stable.update(0.1);
    stable.setFront(2, false, { animate: true });
    stable.update(0.1);
    stable.setFront(2, true, { animate: true });
    for (let i = 0; i < 12; i += 1) stable.update(0.1);
    const d = instanceBox(mesh(stable, 'stable-door'), 1);
    expect((d.min.x + d.max.x) / 2).toBeCloseTo(boxLayout(2).door.openX, 3);
    expect(reveal(mesh(stable, 'stable-door'), 1)).toBe(1);
    stable.dispose();
  });

  it('keeps a door that is open in the aisle space out of the way (z up to 0.11)', () => {
    const stable = build();
    for (const b of BOXES) stable.setDoor(b, true);
    for (const name of ['stable-front-wood', 'stable-door', 'stable-bars', 'stable-rails']) {
      const m = mesh(stable, name);
      for (let i = 0; i < m.count; i += 1)
        expect(instanceBox(m, i).max.z).toBeLessThanOrEqual(0.15);
    }
    stable.dispose();
  });
});

describe('supplies', () => {
  it('fills the manger of one box only', () => {
    for (const box of BOXES) {
      const stable = build();
      const check = without(stable, 'stable-hay', box);
      stable.setSupplies(box, { hay: true });
      expect(isNull(mesh(stable, 'stable-hay'), box - 1)).toBe(false);
      expect(instanceBox(mesh(stable, 'stable-hay'), box - 1).max.y).toBeGreaterThanOrEqual(
        0.95 + 0.1,
      );
      expect(stable.boxInfo(box)).toMatchObject({ hay: true, water: false });
      check();
      stable.dispose();
    }
  });

  it('fills the trough of one box only and leaves the hay alone', () => {
    for (const box of BOXES) {
      const stable = build();
      stable.setSupplies(box, { hay: true });
      const check = without(stable, 'stable-water', box);
      stable.setSupplies(box, { water: true });
      expect(instanceBox(mesh(stable, 'stable-water'), box - 1).max.y).toBeCloseTo(
        waterShape(1).gauge.top,
        3,
      );
      expect(stable.boxInfo(box)).toMatchObject({ hay: true, water: true });
      check();
      stable.setSupplies(box, { water: false });
      expect(stable.boxInfo(box)).toMatchObject({ hay: true, water: false });
      stable.dispose();
    }
  });

  it('shows an intermediate state with a transition and the target after its duration', () => {
    const stable = build();
    stable.setSupplies(2, { hay: true, water: true }, { animate: true });
    expect(isNull(mesh(stable, 'stable-hay'), 1)).toBe(true);
    for (let i = 0; i < 3; i += 1) stable.update(0.1);
    const hay = instanceBox(mesh(stable, 'stable-hay'), 1).max.y;
    expect(hay).toBeGreaterThan(0.62);
    expect(hay).toBeLessThan(hayShape(1).top);
    const water = instanceBox(mesh(stable, 'stable-water'), 1).max.y;
    expect(water).toBeGreaterThan(waterShape(0).gauge.top);
    expect(water).toBeLessThan(waterShape(1).gauge.top);
    for (let i = 0; i < 5; i += 1) stable.update(0.1);
    expect(instanceBox(mesh(stable, 'stable-hay'), 1).max.y).toBeCloseTo(hayShape(1).top, 3);
    expect(instanceBox(mesh(stable, 'stable-water'), 1).max.y).toBeCloseTo(
      waterShape(1).gauge.top,
      3,
    );
    stable.dispose();
  });
});

describe('state of the box', () => {
  it.each(['dirty', 'mucked', 'clean'])('shows %s in one box and leaves the others', (state) => {
    const stable = build();
    stable.setBoxState(1, 'mucked');
    const check = without(stable, ['stable-bedding', 'stable-manure', 'stable-straw'], 5);
    stable.setBoxState(5, state);
    expect(innerHeight(mesh(stable, 'stable-bedding'), 4)).toBeCloseTo(
      beddingLook(state).height,
      4,
    );
    const heaps = [0, 1, 2, 3, 4].map((i) => isNull(mesh(stable, 'stable-manure'), 20 + i));
    expect(heaps.every(Boolean)).toBe(state !== 'dirty');
    expect(stable.boxInfo(5).state).toBe(state);
    check();
    stable.dispose();
  });

  it('shows three boxes in three states', () => {
    const stable = build();
    stable.setBoxState(2, 'dirty');
    stable.setBoxState(4, 'mucked');
    stable.setBoxState(6, 'clean');
    const bedding = mesh(stable, 'stable-bedding');
    expect(innerHeight(bedding, 1)).toBeCloseTo(0.09, 4);
    expect(innerHeight(bedding, 3)).toBeCloseTo(0.03, 4);
    expect(innerHeight(bedding, 5)).toBeCloseTo(0.12, 4);
    for (const b of [1, 3, 5, 7, 8]) expect(stable.boxInfo(b).state).toBe('clean');
    stable.dispose();
  });

  it('changes with a transition: mucked to clean grows the bedding over a second', () => {
    const stable = build();
    stable.setBoxState(3, 'mucked');
    stable.setBoxState(3, 'clean', { animate: true });
    const bedding = mesh(stable, 'stable-bedding');
    expect(innerHeight(bedding, 2)).toBeCloseTo(0.03, 4);
    for (let i = 0; i < 5; i += 1) stable.update(0.1);
    const mid = innerHeight(bedding, 2);
    expect(mid).toBeGreaterThan(0.03);
    expect(mid).toBeLessThan(0.12);
    for (let i = 0; i < 6; i += 1) stable.update(0.1);
    expect(innerHeight(bedding, 2)).toBeCloseTo(0.12, 4);
    stable.dispose();
  });

  it('lets the manure go away when a dirty box is mucked, with a transition', () => {
    const stable = build();
    stable.setBoxState(1, 'dirty');
    stable.setBoxState(1, 'mucked', { animate: true });
    stable.update(0.1);
    stable.update(0.1);
    const manure = mesh(stable, 'stable-manure');
    expect(isNull(manure, 0)).toBe(false);
    for (let i = 0; i < 8; i += 1) stable.update(0.1);
    expect(isNull(manure, 0)).toBe(true);
    stable.dispose();
  });
});

describe('effects', () => {
  it.each([
    { x: 2, y: 0.3, z: 1 },
    { x: 14, y: 1.0, z: -1.5 },
    { x: 30.5, y: 0.5, z: 3 },
  ])('shows dust, straws and water at %o', (point) => {
    for (const kind of ['dust', 'straw', 'water']) {
      const stable = build();
      stable.burst(kind, point, 0.5, { from: { x: point.x, y: 1.2, z: point.z + 0.5 } });
      stable.update(0.05);
      if (kind === 'straw') expect(mesh(stable, 'stable-fx-straw').count).toBeGreaterThan(0);
      else expect(mesh(stable, 'stable-fx-points').geometry.drawRange.count).toBeGreaterThan(0);
      run(stable, 2);
      expect(mesh(stable, 'stable-fx-points').geometry.drawRange.count).toBe(0);
      expect(mesh(stable, 'stable-fx-straw').count).toBe(0);
      stable.dispose();
    }
  });
});

describe('the same parts on every level', () => {
  const parts = (stable) => {
    const out = {};
    stable.scene.traverse((o) => {
      if (o.isMesh || o.isPoints) out[o.name] = o.isInstancedMesh ? o.instanceMatrix.count : 1;
    });
    return out;
  };

  it('has the same meshes and instance counts, except the straws and the effect pools', () => {
    const low = parts(build('low'));
    for (const level of ['medium', 'high']) {
      const other = parts(build(level));
      expect(Object.keys(other).sort()).toEqual(Object.keys(low).sort());
      for (const name of Object.keys(low)) {
        if (name === 'stable-straw' || name === 'stable-fx-straw') continue;
        expect(other[name], name).toBe(low[name]);
      }
    }
  });

  it('changes the straws and the effect pools with the level and releases the old ones', () => {
    const released = [];
    const stable = build('low', { release: (o) => (released.push(o), o.dispose?.()) });
    const straw = mesh(stable, 'stable-straw');
    expect(straw.count).toBe(8 * 6);
    stable.setQuality(QUALITY_PRESETS.high, { gpu: true });
    expect(mesh(stable, 'stable-straw').count).toBe(8 * 16);
    expect(mesh(stable, 'stable-fx-points').geometry.attributes.position.count).toBe(192);
    expect(released).toContain(straw);
    const textures = collectGpuObjects(stable.scene).filter((o) => o.isTexture);
    // the fixed 32 px sprite of the effects is the only texture that does not follow the level
    const levelTextures = textures.filter((t) => !t.isDataTexture);
    expect(levelTextures.length).toBeGreaterThan(0);
    expect(levelTextures.every((t) => t.image.width === 512)).toBe(true);
    stable.dispose();
  });

  it('keeps the states over a level change', () => {
    const stable = build('low');
    stable.setBoxState(2, 'dirty');
    stable.setSupplies(3, { hay: true, water: true });
    stable.setFront(4, false);
    stable.setDoor(5, true);
    stable.setQuality(QUALITY_PRESETS.medium, { gpu: true });
    expect(stable.boxInfo(2).state).toBe('dirty');
    expect(innerHeight(mesh(stable, 'stable-bedding'), 1)).toBeCloseTo(0.09, 4);
    expect(isNull(mesh(stable, 'stable-hay'), 2)).toBe(false);
    expect(isNull(mesh(stable, 'stable-front-wood'), 6)).toBe(true);
    expect(stable.boxInfo(5).door).toBe(true);
    stable.dispose();
  });

  it('builds the same scene for the same seed', () => {
    const a = build('medium');
    const b = build('medium');
    expect(snapshot(a)).toEqual(snapshot(b));
    const c = createStableScene(renderer(), {
      quality: QUALITY_PRESETS.medium,
      rng: createRng(99),
    });
    expect(snapshot(c)['stable-straw']).not.toEqual(snapshot(a)['stable-straw']);
  });
});

describe('the building is free in the aisle', () => {
  it('keeps every mesh out of the aisle, also with all doors open', () => {
    const stable = build();
    for (const b of BOXES) stable.setDoor(b, true);
    const region = new THREE.Box3(
      new THREE.Vector3(0.05, 0.02, 0.15),
      new THREE.Vector3(28.75, 2.6, 3.85),
    );
    const offenders = [];
    stable.scene.traverse((o) => {
      // the merged meshes are checked triangle by triangle below
      if (!o.isInstancedMesh || o.name === 'stable-fx-straw') return;
      for (let i = 0; i < o.count; i += 1) {
        if (!isNull(o, i) && instanceBox(o, i).intersectsBox(region))
          offenders.push(`${o.name} ${i}`);
      }
    });
    expect(offenders).toEqual([]);
    // the merged meshes: every triangle lies in a part box (and the part boxes keep out of the aisle)
    const parts = stableParts();
    const shell = mesh(stable, 'stable-shell').geometry.attributes.position;
    const v = new THREE.Vector3();
    const inside = (p) =>
      parts.some(
        (part) =>
          p.x >= part.min.x - 1e-4 &&
          p.x <= part.max.x + 1e-4 &&
          p.y >= part.min.y - 1e-4 &&
          p.y <= part.max.y + 1e-4 &&
          p.z >= part.min.z - 1e-4 &&
          p.z <= part.max.z + 1e-4,
      );
    for (let i = 0; i < shell.count; i += 1)
      expect(inside(v.fromBufferAttribute(shell, i))).toBe(true);
    stable.dispose();
  });
});

describe('view into a box', () => {
  const cameras = (l) =>
    [1.3, 1.7].flatMap((y) => [2.5, 3.9].map((z) => new THREE.Vector3(l.center.x, y, z)));

  function firstHit(stable, from, to) {
    const direction = to.clone().sub(from);
    const distance = direction.length();
    const ray = new THREE.Raycaster(from, direction.normalize(), 0, distance + 0.05);
    const hits = ray
      .intersectObjects(stable.scene.children, true)
      .filter((h) => !h.object.isPoints && !h.object.isLight);
    return hits[0] ?? null;
  }

  /** The point of the surface of the bedding above (x, z): the cushion rises towards its rim. */
  function beddingPoint(stable, x, z) {
    const ray = new THREE.Raycaster(new THREE.Vector3(x, 1, z), new THREE.Vector3(0, -1, 0), 0, 2);
    const hit = ray
      .intersectObjects(stable.scene.children, true)
      .find((h) => h.object.name === 'stable-bedding');
    expect(hit, `no bedding at ${x}, ${z}`).toBeDefined();
    return hit.point;
  }

  it('shows the inside of a box without its front, from the aisle', () => {
    const stable = build();
    stable.setSupplies(3, { water: true });
    stable.setFront(3, false);
    stable.scene.updateMatrixWorld(true);
    const l = boxLayout(3);
    const bed = l.bedding;
    const targets = [
      // the near rim of the manger (its inside is hidden behind it from the aisle)
      new THREE.Vector3(l.manger.center.x, l.manger.rim, l.manger.max.z - 0.02),
      // the far half of the water surface (the near rim hides the near half from shallow views)
      new THREE.Vector3(l.trough.center.x, waterShape(1).y, l.trough.center.z - 0.08),
      // the four corners of the bedding, 0.1 m and 0.15 m from the walls, on the surface of the
      // cushion (the point is found by a ray from above: the rim rises towards the walls)
      ...[0.1, 0.15].flatMap((d) =>
        [
          [bed.min.x + d, bed.min.z + d],
          [bed.max.x - d, bed.min.z + d],
          [bed.min.x + d, bed.max.z - d],
          [bed.max.x - d, bed.max.z - d],
        ].map(([x, z]) => beddingPoint(stable, x, z)),
      ),
      new THREE.Vector3(l.x0, 1.0, l.center.z),
      new THREE.Vector3(l.x1, 1.0, l.center.z),
      new THREE.Vector3(l.center.x, 1.5, -3.5),
    ];
    for (const camera of cameras(l)) {
      for (const target of targets) {
        const hit = firstHit(stable, camera, target);
        expect(hit, `nothing hit towards ${target.toArray()}`).not.toBeNull();
        expect(
          hit.point.distanceTo(target),
          `${hit.object.name} from ${camera.toArray()} at ${hit.point.toArray()} towards ${target.toArray()}`,
        ).toBeLessThanOrEqual(0.05);
      }
    }
    stable.dispose();
  });

  it('sees the far part of the water also when there is only a little, from 1.7 m', () => {
    const stable = build();
    stable.setFront(3, false);
    stable.scene.updateMatrixWorld(true);
    const l = boxLayout(3);
    const target = new THREE.Vector3(l.trough.center.x, waterShape(0).y, l.trough.center.z - 0.14);
    for (const z of [2.5, 3.9]) {
      const hit = firstHit(stable, new THREE.Vector3(l.center.x, 1.7, z), target);
      expect(hit.object.name).toBe('stable-water');
      expect(hit.point.distanceTo(target)).toBeLessThanOrEqual(0.05);
    }
    stable.dispose();
  });

  it('shows full water with at least three times the blue of a little water, from the aisle', () => {
    const stable = build();
    stable.setFront(3, false);
    const l = boxLayout(3);
    const t = l.trough;
    /** Counts the rays of a grid over the trough and the rear wall above it that hit the water. */
    const blue = (camera) => {
      stable.scene.updateMatrixWorld(true);
      let count = 0;
      for (let ix = 0; ix < 40; ix += 1) {
        for (let iy = 0; iy < 50; iy += 1) {
          const target = new THREE.Vector3(
            t.center.x - 0.25 + (ix / 39) * 0.5,
            0.7 + (iy / 49) * 0.45,
            t.center.z - 0.3,
          );
          const hit = firstHit(stable, camera, target);
          if (hit && hit.object.name === 'stable-water') count += 1;
        }
      }
      return count;
    };
    for (const camera of cameras(l)) {
      stable.setSupplies(3, { water: false });
      const little = blue(camera);
      stable.setSupplies(3, { water: true });
      const full = blue(camera);
      expect(little, `little water from ${camera.toArray()}`).toBeGreaterThan(0);
      expect(
        full / little,
        `${full} against ${little} from ${camera.toArray()}`,
      ).toBeGreaterThanOrEqual(3);
    }
    stable.dispose();
  }, 30_000);

  it('stops the view at the front while it stands', () => {
    const stable = build();
    stable.scene.updateMatrixWorld(true);
    const l = boxLayout(3);
    const target = new THREE.Vector3(l.center.x, 0.13, l.center.z);
    for (const camera of cameras(l)) {
      const hit = firstHit(stable, camera, target);
      expect(['stable-front-wood', 'stable-door']).toContain(hit.object.name);
    }
    stable.dispose();
  });
});

describe('give back, restore and loss', () => {
  const slotActivation = (stable, preset) => {
    stable.setQuality(preset, { gpu: true });
    stable.restoreAfterContextLoss();
    stable.syncAnisotropy(preset);
  };

  function setStates(stable) {
    stable.setBoxState(1, 'dirty');
    stable.setBoxState(2, 'mucked');
    stable.setSupplies(3, { hay: true, water: true });
    stable.setSupplies(4, { hay: true });
    stable.setFront(5, false);
    stable.setDoor(6, true);
    stable.setFront(7, false);
    stable.setDoor(7, true);
  }

  it('keeps every state over evictGpu and an activation like the slot does it', () => {
    const stable = build('medium');
    setStates(stable);
    const before = snapshot(stable);
    const graph = [];
    stable.scene.traverse((o) => graph.push(o.name));
    stable.evictGpu();
    slotActivation(stable, QUALITY_PRESETS.medium);
    expect(snapshot(stable)).toEqual(before);
    const after = [];
    stable.scene.traverse((o) => after.push(o.name));
    expect(after).toEqual(graph);
    stable.dispose();
  });

  it('puts running transitions on their target when the GPU side is given back', () => {
    const stable = build();
    stable.setFront(2, false, { animate: true });
    stable.setDoor(3, true, { animate: true });
    stable.setSupplies(4, { hay: true, water: true }, { animate: true });
    stable.setBoxState(5, 'dirty', { animate: true });
    stable.update(0.1);
    stable.evictGpu();
    expect(isNull(mesh(stable, 'stable-front-wood'), 2)).toBe(true);
    expect(
      instanceBox(mesh(stable, 'stable-door'), 2).max.x - boxLayout(3).door.closedX,
    ).toBeGreaterThan(1.2);
    expect(instanceBox(mesh(stable, 'stable-hay'), 3).max.y).toBeCloseTo(hayShape(1).top, 3);
    expect(innerHeight(mesh(stable, 'stable-bedding'), 4)).toBeCloseTo(0.09, 4);
    stable.dispose();
  });

  it('survives the loss of the context with the states unchanged', () => {
    const epoch = createGpuEpoch();
    const stable = build('low', { release: epoch.release });
    setStates(stable);
    const before = snapshot(stable);
    epoch.contextLost([]);
    detachFromLostContext(stable.gpuObjects());
    epoch.contextRestored();
    stable.restoreAfterContextLoss();
    expect(snapshot(stable)).toEqual(before);
    stable.evictGpu();
    expect(snapshot(stable)).toEqual(before);
    stable.dispose();
  });

  it('lists the GPU objects of its scene', () => {
    const stable = build();
    const listed = new Set(stable.gpuObjects());
    for (const o of collectGpuObjects(stable.scene)) expect(listed.has(o)).toBe(true);
    stable.dispose();
  });
});

// --- textures and the free asset files (STA-025a) ---------------------------------------------

describe('texture files and stand-ins', () => {
  const ids = (level) => stableAssetPlan(level).map((e) => e.id);
  const fileTexture = (id) => {
    const t = new THREE.Texture({ width: 8, height: 8 });
    t.userData = { id };
    return t;
  };
  /** What a successful preparation or `loadTier` answers for a level. */
  const answer = (level, failed = []) => ({
    level,
    textures: Object.fromEntries(
      ids(level)
        .filter((id) => !failed.includes(id))
        .map((id) => [id, fileTexture(id)]),
    ),
    failed,
  });
  /** A `loadTier` that waits: `resolve(level)` answers the oldest open request. */
  const slowTier = () => {
    const open = [];
    const calls = [];
    return {
      calls,
      load: (level) =>
        new Promise((resolve) => {
          calls.push(level);
          open.push({ level, resolve });
        }),
      answer(index, value) {
        open[index].resolve(value ?? answer(open[index].level));
      },
    };
  };
  const warnings = () => {
    const seen = [];
    const original = console.warn;
    console.warn = (...args) => seen.push(args[0]);
    return { seen, restore: () => (console.warn = original) };
  };
  const mapOf = (stable, name) => mesh(stable, name).material.map;
  const flush = () => new Promise((resolve) => setTimeout(resolve, 0));
  const meshSummary = (stable) => {
    const out = [];
    stable.scene.traverse((o) => {
      if (o.isMesh)
        out.push([
          o.name,
          o.isInstancedMesh ? o.count : 1,
          o.geometry.attributes.position.count,
          o.visible,
        ]);
    });
    return JSON.stringify(out);
  };

  it('shows each surface with the texture of its id on every level, and plaster only from medium up', () => {
    for (const level of LEVELS) {
      const stable = build(level, { assets: answer(level) });
      expect(mapOf(stable, 'stable-wood').userData.id).toBe('stable-wood');
      expect(mapOf(stable, 'stable-front-wood').userData.id).toBe('stable-wood');
      expect(mapOf(stable, 'stable-door').userData.id).toBe('stable-wood');
      expect(mapOf(stable, 'stable-bedding').userData.id).toBe('stable-straw');
      expect(mapOf(stable, 'stable-hay').userData.id).toBe('stable-straw');
      expect(mapOf(stable, 'stable-paving').userData.id).toBe('stable-paving');
      expect(mapOf(stable, 'stable-brick').userData.id).toBe('stable-brick');
      if (level === 'low') {
        expect(mapOf(stable, 'stable-shell')).toBeNull();
        expect(mesh(stable, 'stable-tiles').visible).toBe(false);
        expect(mesh(stable, 'stable-rubber').visible).toBe(false);
      } else {
        expect(mapOf(stable, 'stable-shell').userData.id).toBe('stable-plaster');
        expect(mapOf(stable, 'stable-tiles').userData.id).toBe('stable-tiles');
        expect(mapOf(stable, 'stable-rubber').userData.id).toBe('stable-rubber');
        expect(mesh(stable, 'stable-tiles').visible).toBe(true);
        expect(mesh(stable, 'stable-rubber').visible).toBe(true);
      }
      stable.dispose();
    }
  });

  it('builds the full stable without assets and without loadTier, with stand-ins on every surface', () => {
    for (const level of LEVELS) {
      const bare = build(level, { assets: null, loadTier: null });
      const loaded = build(level, { assets: answer(level) });
      expect(meshSummary(bare), level).toBe(meshSummary(loaded));
      expect(bare.debugState().assets).toEqual({
        requested: ids(level),
        loaded: [],
        failed: ids(level),
        pending: 0,
      });
      expect(mapOf(bare, 'stable-wood').userData.fallback).toBe(true);
      bare.dispose();
      loaded.dispose();
    }
  });

  it('reports loaded ids and failed ids, one warning for each failed id, and the stand-in on its surface', () => {
    const w = warnings();
    try {
      const stable = build('medium', {
        assets: answer('medium', ['stable-brick', 'stable-tiles']),
      });
      expect(stable.debugState().assets).toEqual({
        requested: ids('medium'),
        loaded: ids('medium').filter((id) => !['stable-brick', 'stable-tiles'].includes(id)),
        failed: ['stable-brick', 'stable-tiles'],
        pending: 0,
      });
      expect(w.seen).toEqual([
        'Stable asset "stable-brick" failed, using the built-in shape',
        'Stable asset "stable-tiles" failed, using the built-in shape',
      ]);
      expect(mapOf(stable, 'stable-brick').userData.fallback).toBe(true);
      expect(mapOf(stable, 'stable-wood').userData.fallback).toBeUndefined();
      stable.dispose();
    } finally {
      w.restore();
    }
  });

  it('keeps meshes, materials, triangles and the random parts the same with and without a failed file', () => {
    const w = warnings();
    try {
      for (const level of LEVELS) {
        const a = build(level, { assets: answer(level) });
        const b = build(level, { assets: answer(level, ['stable-straw', 'stable-wood']) });
        expect(meshSummary(b), level).toBe(meshSummary(a));
        const hay = (s) => [...mesh(s, 'stable-hay').geometry.attributes.position.array];
        const manure = (s) => [...mesh(s, 'stable-manure').instanceMatrix.array];
        const straw = (s) => [...mesh(s, 'stable-straw').instanceMatrix.array];
        expect(hay(b)).toEqual(hay(a));
        expect(manure(b)).toEqual(manure(a));
        expect(straw(a).length).toBeGreaterThan(0);
        expect(straw(b)).toEqual(straw(a)); // the blades on the bedding
        a.dispose();
        b.dispose();
      }
    } finally {
      w.restore();
    }
  });

  it('draws the same random course whether files are there or not', () => {
    const one = createRng(STABLE_SEED);
    const two = createRng(STABLE_SEED);
    build('high', { assets: answer('high'), rng: one }).dispose();
    build('high', { assets: null, rng: two }).dispose();
    expect(one()).toBe(two());
  });

  it('counts the draw calls of the surfaces: 21 on low, 25 on medium and high (20 / 24 / 24 before the pasture of STA-033a)', () => {
    const calls = (stable) => {
      let n = 0;
      stable.scene.traverseVisible((o) => {
        if (o.isMesh) n += 1;
      });
      return n;
    };
    for (const [level, expected] of [
      ['low', 21],
      ['medium', 25],
      ['high', 25],
    ]) {
      const stable = build(level);
      expect(calls(stable), level).toBe(expected);
      stable.dispose();
    }
  });

  it('shows the new level at once, keeps the old texture of an id until the answer and gives it back after', async () => {
    const tier = slowTier();
    const stable = build('high', { assets: answer('high'), loadTier: tier.load });
    const wood512 = mapOf(stable, 'stable-wood');
    const disposed = [];
    wood512.addEventListener('dispose', () => disposed.push('wood512'));
    stable.setQuality(QUALITY_PRESETS.low, { gpu: true });
    expect(tier.calls).toEqual(['low']);
    // geometry at once: no tiles, no rubber, plain shell
    expect(mesh(stable, 'stable-tiles').visible).toBe(false);
    expect(mapOf(stable, 'stable-shell')).toBeNull();
    // the id that is still in the plan keeps its texture, the old edge
    expect(mapOf(stable, 'stable-wood')).toBe(wood512);
    expect(stable.debugState().assets.pending).toBe(4);
    expect(stable.debugState().assets.failed).toEqual([]);
    tier.answer(0);
    await flush();
    expect(mapOf(stable, 'stable-wood')).not.toBe(wood512);
    expect(mapOf(stable, 'stable-wood').userData.edge).toBe(128);
    expect(disposed).toEqual(['wood512']);
    expect(stable.debugState().assets).toEqual({
      requested: ids('low'),
      loaded: ids('low'),
      failed: [],
      pending: 0,
    });
    stable.dispose();
  });

  it('starts ids that were not in the old plan as stand-ins and swaps in the files on the answer', async () => {
    const tier = slowTier();
    const stable = build('low', { assets: answer('low'), loadTier: tier.load });
    stable.setQuality(QUALITY_PRESETS.medium, { gpu: true });
    expect(mapOf(stable, 'stable-tiles').userData.fallback).toBe(true);
    expect(mapOf(stable, 'stable-shell').userData.fallback).toBe(true);
    expect(mesh(stable, 'stable-tiles').visible).toBe(true);
    tier.answer(0);
    await flush();
    for (const [name, id] of [
      ['stable-tiles', 'stable-tiles'],
      ['stable-shell', 'stable-plaster'],
      ['stable-rubber', 'stable-rubber'],
      ['stable-wood', 'stable-wood'],
    ]) {
      expect(mapOf(stable, name).userData.fallback, name).toBeUndefined();
      expect(mapOf(stable, name).userData.id, name).toBe(id);
      expect(mapOf(stable, name).userData.edge, name).toBe(256);
    }
    stable.dispose();
  });

  it('works in every direction and leaves exactly the textures of the plan plus none else', async () => {
    const tier = slowTier();
    const stable = build('low', { assets: answer('low'), loadTier: tier.load });
    let index = 0;
    for (const level of ['medium', 'high', 'low', 'high', 'medium', 'low']) {
      stable.setQuality(QUALITY_PRESETS[level], { gpu: true });
      tier.answer(index);
      index += 1;
      await flush();
      const textures = new Set(collectGpuObjects(stable.scene).filter((o) => o.isTexture));
      // the plan of the level, nothing else (the effect sprite is a texture of the particles)
      const own = [...textures].filter((t) => t.userData.id);
      expect(own.length, level).toBe(ids(level).length);
      expect(stable.debugState().assets.failed, level).toEqual([]);
    }
    stable.dispose();
  });

  /** Every texture of the scene, with a record of which ones were told to free their GPU memory. */
  const watchTextures = (stable) => {
    const textures = collectGpuObjects(stable.scene).filter((o) => o.isTexture);
    const freed = new Set();
    for (const t of textures) t.addEventListener('dispose', () => freed.add(t));
    return { textures, freed };
  };

  it('frees every texture on evictGpu, files and stand-ins alike, and has the plan plus one', () => {
    for (const level of LEVELS) {
      for (const assets of [answer(level), null]) {
        const stable = build(level, { assets });
        const { textures, freed } = watchTextures(stable);
        // the textures of the plan (files or stand-ins) and the sprite of the effects
        expect(textures.length, `${level} ${assets ? 'files' : 'stand-ins'}`).toBe(
          ids(level).length + 1,
        );
        stable.evictGpu();
        expect(freed.size, `${level} ${assets ? 'files' : 'stand-ins'}`).toBe(textures.length);
        stable.dispose();
      }
    }
  });

  it('frees every texture on dispose, also after a change of the level', async () => {
    const tier = slowTier();
    const stable = build('low', { assets: answer('low'), loadTier: tier.load });
    stable.setQuality(QUALITY_PRESETS.high, { gpu: true });
    tier.answer(0);
    await flush();
    const { textures, freed } = watchTextures(stable);
    expect(textures.length).toBe(ids('high').length + 1);
    stable.evictGpu();
    expect(freed.size).toBe(textures.length);
    freed.clear();
    stable.setQuality(QUALITY_PRESETS.medium, { gpu: true });
    tier.answer(1);
    await flush();
    const second = watchTextures(stable);
    expect(second.textures.length).toBe(ids('medium').length + 1);
    stable.dispose();
    expect(second.freed.size).toBe(second.textures.length);
  });

  it('shows stand-ins and warns once per id when loadTier reports a failure', async () => {
    const w = warnings();
    try {
      const tier = slowTier();
      const stable = build('low', { assets: answer('low'), loadTier: tier.load });
      stable.setQuality(QUALITY_PRESETS.medium, { gpu: true });
      tier.answer(0, answer('medium', ['stable-plaster', 'stable-wood']));
      await flush();
      expect(w.seen).toEqual([
        'Stable asset "stable-wood" failed, using the built-in shape',
        'Stable asset "stable-plaster" failed, using the built-in shape',
      ]);
      expect(mapOf(stable, 'stable-wood').userData.fallback).toBe(true);
      expect(mapOf(stable, 'stable-wood').userData.edge).toBe(256);
      expect(mapOf(stable, 'stable-shell').userData.fallback).toBe(true);
      expect(stable.debugState().assets.failed).toEqual(['stable-wood', 'stable-plaster']);
      stable.dispose();
    } finally {
      w.restore();
    }
  });

  it('does not throw when loadTier rejects against its contract or is missing', async () => {
    const w = warnings();
    try {
      for (const loadTier of [() => Promise.reject(new Error('boom')), null]) {
        const stable = build('low', { assets: answer('low'), loadTier });
        expect(() => stable.setQuality(QUALITY_PRESETS.medium, { gpu: true })).not.toThrow();
        await flush();
        expect(mapOf(stable, 'stable-tiles').userData.fallback).toBe(true);
        expect(stable.debugState().assets.failed).toEqual(ids('medium'));
        // exactly one warning per affected id
        expect(w.seen.sort()).toEqual(
          ids('medium')
            .map((id) => `Stable asset "${id}" failed, using the built-in shape`)
            .sort(),
        );
        w.seen.length = 0;
        stable.dispose();
      }
    } finally {
      w.restore();
    }
  });

  it('frees the textures of a late answer: after a further change and after dispose', async () => {
    const tier = slowTier();
    const stable = build('low', { assets: answer('low'), loadTier: tier.load });
    stable.setQuality(QUALITY_PRESETS.medium, { gpu: true });
    stable.setQuality(QUALITY_PRESETS.high, { gpu: true });
    const late = answer('medium');
    let freed = 0;
    for (const t of Object.values(late.textures)) t.addEventListener('dispose', () => (freed += 1));
    tier.answer(0, late);
    await flush();
    expect(freed).toBe(Object.keys(late.textures).length);
    expect(stable.debugState().assets.pending).toBe(ids('high').length);
    const last = answer('high');
    tier.answer(1, last);
    await flush();
    expect(stable.debugState().assets.loaded).toEqual(ids('high'));
    // after dispose
    stable.setQuality(QUALITY_PRESETS.low, { gpu: true });
    const afterDispose = answer('low');
    let freedLate = 0;
    for (const t of Object.values(afterDispose.textures)) {
      t.addEventListener('dispose', () => (freedLate += 1));
    }
    stable.dispose();
    tier.answer(2, afterDispose);
    await flush();
    expect(freedLate).toBe(Object.keys(afterDispose.textures).length);
  });

  it('keeps the same number of shader programs per level with and without files', () => {
    const w = warnings();
    try {
      for (const level of LEVELS) {
        const keys = (stable) => {
          const set = new Set();
          stable.scene.traverseVisible((o) => {
            if (!o.isMesh) return;
            for (const m of [o.material].flat()) {
              set.add(
                [
                  m.type,
                  m.customProgramCacheKey?.() ?? '',
                  Boolean(m.map),
                  m.vertexColors,
                  m.side,
                  o.isInstancedMesh,
                ].join('|'),
              );
            }
          });
          return set;
        };
        const a = build(level, { assets: answer(level) });
        const b = build(level, { assets: null });
        expect([...keys(a)].sort()).toEqual([...keys(b)].sort());
        a.dispose();
        b.dispose();
      }
    } finally {
      w.restore();
    }
  });

  it('gives back every texture on dispose and sets the canvas of a stand-in to size 0', () => {
    const stable = build('medium', { assets: null });
    const stand = mapOf(stable, 'stable-wood');
    const canvas = stand.image;
    stable.dispose();
    expect(canvas.width).toBe(0);
    expect(canvas.height).toBe(0);
    expect(stand.image).toBeNull();
  });

  it('puts every texture of the plan on the anisotropy of the preset, also a late one', async () => {
    const tier = slowTier();
    const stable = build('low', { assets: answer('low'), loadTier: tier.load });
    stable.syncAnisotropy({ anisotropy: 4 });
    for (const id of ids('low')) {
      const t = collectGpuObjects(stable.scene).find((o) => o.isTexture && o.userData.id === id);
      expect(t.anisotropy, id).toBe(4);
    }
    stable.setQuality(QUALITY_PRESETS.medium, { gpu: true });
    tier.answer(0);
    await flush();
    for (const t of collectGpuObjects(stable.scene).filter((o) => o.isTexture && o.userData.id)) {
      expect(t.anisotropy, t.userData.id).toBe(4);
    }
    stable.dispose();
  });
});

// --- STA-025b: details, decoration and light ----------------------------------------------------------

describe('details of the stable (STA-025b)', () => {
  const STATIC = {
    shell: 'stable-shell',
    wood: 'stable-wood',
    metal: 'stable-metal',
    light: 'stable-lamps',
    paving: 'stable-paving',
    brick: 'stable-brick',
    tiles: 'stable-tiles',
    rubber: 'stable-rubber',
    bales: 'stable-bales',
    glow: 'stable-glow',
  };
  const triangles = (m) =>
    (m.geometry.index ? m.geometry.index.count : (m.geometry.attributes.position?.count ?? 0)) / 3;
  const emptyScene = (level) => ({
    level,
    textures: {},
    failed: stableAssetPlan(level).map((e) => e.id),
  });

  it('shows bales and glow from medium up and dust on high only; the other meshes are on every level', () => {
    for (const [level, shown] of [
      ['low', { 'stable-bales': false, 'stable-glow': false, 'stable-dust': false }],
      ['medium', { 'stable-bales': true, 'stable-glow': true, 'stable-dust': false }],
      ['high', { 'stable-bales': true, 'stable-glow': true, 'stable-dust': true }],
    ]) {
      const stable = build(level);
      for (const [name, visible] of Object.entries(shown)) {
        expect(mesh(stable, name), `${level} ${name}`).toBeTruthy();
        expect(mesh(stable, name).visible, `${level} ${name}`).toBe(visible);
      }
      expect(mesh(stable, 'stable-front-decor').visible).toBe(true);
      stable.dispose();
    }
  });

  it('follows the level: the meshes appear and go with it', () => {
    const stable = build('low');
    stable.setQuality(QUALITY_PRESETS.high, { gpu: true });
    expect(mesh(stable, 'stable-bales').visible).toBe(true);
    expect(mesh(stable, 'stable-dust').visible).toBe(true);
    stable.setQuality(QUALITY_PRESETS.low, { gpu: true });
    expect(mesh(stable, 'stable-bales').visible).toBe(false);
    expect(mesh(stable, 'stable-glow').visible).toBe(false);
    expect(mesh(stable, 'stable-dust').visible).toBe(false);
    stable.dispose();
  });

  it('has in every merged mesh exactly the triangles of the parts of its level', () => {
    for (const level of LEVELS) {
      const stable = build(level);
      const expected = buildPartGeometries([...stableParts(level), ...decorParts(level)], level, {
        shapes: DECOR_SHAPES,
      });
      for (const [key, name] of Object.entries(STATIC)) {
        const count = (expected[key].attributes.position?.count ?? 0) / 3;
        expect(triangles(mesh(stable, name)), `${level} ${name}`).toBe(count);
      }
      stable.dispose();
    }
  });

  it('builds the same meshes and triangles with and without texture files', () => {
    for (const level of LEVELS) {
      const a = build(level, { assets: null });
      const b = build(level, { assets: emptyScene(level) });
      const sizes = (s) => {
        const out = {};
        s.scene.traverse((o) => {
          if (o.isMesh || o.isPoints) out[o.name] = [triangles(o), o.visible];
        });
        return out;
      };
      expect(sizes(b), level).toEqual(sizes(a));
      a.dispose();
      b.dispose();
    }
  });

  it('is the same for the same seed (dust, bales, decoration)', () => {
    const a = build('high');
    const b = build('high');
    for (const name of ['stable-dust', 'stable-bales', 'stable-metal', 'stable-front-decor']) {
      expect(Array.from(mesh(a, name).geometry.attributes.position.array), name).toEqual(
        Array.from(mesh(b, name).geometry.attributes.position.array),
      );
    }
    a.dispose();
    b.dispose();
  });

  describe('the aisle stays free', () => {
    // from the entrance to the wash bay, 0.15 m from the fronts and 0.15 m from the wall: nothing
    // between 0.02 m and 2.6 m (flat things on the floor and the lamps under the ceiling pass)
    const AISLE = { x0: 0.05, x1: 28.75, z0: 0.15, z1: 3.85, y0: 0.02, y1: 2.6 };
    // visible in the picture: the object and every parent (the leader hides as a group)
    const shown = (o) => {
      for (let n = o; n; n = n.parent) if (!n.visible) return false;
      return true;
    };
    const stray = (stable) => {
      stable.scene.updateMatrixWorld(true);
      const found = [];
      const v = new THREE.Vector3();
      const matrix = new THREE.Matrix4();
      stable.scene.traverse((o) => {
        if (!(o.isMesh || o.isPoints) || !shown(o) || o.name.startsWith('stable-fx')) return;
        if (o.name === 'stable-dust') return;
        const { position } = o.geometry.attributes;
        const copies = o.isInstancedMesh ? o.count : 1;
        for (let i = 0; i < copies; i += 1) {
          if (o.isInstancedMesh) o.getMatrixAt(i, matrix);
          else matrix.identity();
          if (matrix.elements.slice(0, 15).every((e) => e === 0)) continue;
          for (let k = 0; k < position.count; k += 1) {
            v.fromBufferAttribute(position, k).applyMatrix4(matrix);
            if (
              v.x > AISLE.x0 &&
              v.x < AISLE.x1 &&
              v.z > AISLE.z0 &&
              v.z < AISLE.z1 &&
              v.y > AISLE.y0 &&
              v.y < AISLE.y1
            ) {
              found.push(`${o.name}[${i}] ${v.toArray().map((n) => n.toFixed(3))}`);
              break;
            }
          }
        }
      });
      return found;
    };

    it.each(LEVELS)('has no vertex of any mesh in it on %s, with every door open', (level) => {
      const stable = build(level);
      for (const b of BOXES) stable.setDoor(b, true);
      expect(stray(stable)).toEqual([]);
      stable.dispose();
    });

    it.each(LEVELS)('keeps it free when the boxes change on %s', (level) => {
      const stable = build(level);
      for (const b of BOXES) {
        stable.setSupplies(b, { hay: true, water: true });
        stable.setBoxState(b, b % 2 ? 'dirty' : 'mucked');
      }
      expect(stray(stable)).toEqual([]);
      stable.dispose();
    });
  });

  describe('decoration of the fronts', () => {
    const decor = (stable) => mesh(stable, 'stable-front-decor');

    it('has one instance per box at the left plate and the same geometry for every box', () => {
      const stable = build('low');
      expect(decor(stable).count).toBe(8);
      for (const b of BOXES) {
        expect(
          new THREE.Vector3().setFromMatrixPosition(matrixAt(decor(stable), b - 1)).x,
        ).toBeCloseTo(boxLayout(b).x0, 5);
      }
      stable.dispose();
    });

    it('puts the name board in the window of the anchor: x0 + 0.40 .. 0.70, y 1.90 .. 2.12, z < 0.10', () => {
      const stable = build('low');
      const g = decor(stable).geometry;
      const { position } = g.attributes;
      const board = [];
      for (let i = 0; i < position.count; i += 1) {
        if (position.getY(i) > 1.85)
          board.push([position.getX(i), position.getY(i), position.getZ(i)]);
      }
      expect(board.length).toBeGreaterThan(0);
      for (const [x, y, z] of board) {
        expect(x).toBeGreaterThanOrEqual(0.4 - 1e-6);
        expect(x).toBeLessThanOrEqual(0.7 + 1e-6);
        expect(y).toBeGreaterThanOrEqual(1.9 - 1e-6);
        expect(y).toBeLessThanOrEqual(2.12 + 1e-6);
        expect(z).toBeLessThan(0.1);
      }
      // the same in box 1 and box 8 (relative to x0)
      for (const b of [1, 8]) {
        const world = board.map(([x]) => x + boxLayout(b).x0);
        expect(Math.min(...world) - boxLayout(b).x0).toBeGreaterThanOrEqual(0.4 - 1e-6);
      }
      stable.dispose();
    });

    it('goes with the front: null matrix when hidden, dithered in between', () => {
      const stable = build('low');
      const aReveal = decor(stable).geometry.attributes.aReveal;
      stable.setFront(3, false);
      expect(isNull(decor(stable), 2)).toBe(true);
      expect(aReveal.getX(2)).toBe(0);
      expect(isNull(decor(stable), 1)).toBe(false);
      stable.setFront(3, true, { animate: true });
      run(stable, 0.2);
      expect(aReveal.getX(2)).toBeGreaterThan(0);
      expect(aReveal.getX(2)).toBeLessThan(1);
      expect(isNull(decor(stable), 2)).toBe(false);
      run(stable, 1);
      expect(aReveal.getX(2)).toBe(1);
      stable.dispose();
    });

    it('gives every mesh with the reveal material its own aTint and aTintMask', () => {
      for (const level of LEVELS) {
        const stable = build(level);
        const revealed = [];
        stable.scene.traverse((o) => {
          if (o.isMesh && o.material.customProgramCacheKey?.() === REVEAL_KEY) revealed.push(o);
        });
        expect(revealed.map((o) => o.name).sort()).toEqual(
          [
            'stable-bars',
            'stable-door',
            'stable-front-decor',
            'stable-front-wood',
            'stable-rails',
          ].sort(),
        );
        for (const o of revealed) {
          const tint = o.geometry.getAttribute('aTint');
          const mask = o.geometry.getAttribute('aTintMask');
          expect(tint?.isInstancedBufferAttribute, `${level} ${o.name} aTint`).toBe(true);
          expect(tint.itemSize).toBe(3);
          expect(tint.count).toBe(o.count);
          expect(mask?.isInstancedBufferAttribute ?? false, `${level} ${o.name} aTintMask`).toBe(
            false,
          );
          expect(mask.itemSize).toBe(1);
          expect(mask.count).toBe(o.geometry.getAttribute('position').count);
          const tints = Array.from(tint.array);
          const masks = new Set(Array.from(mask.array));
          if (o.name === 'stable-front-decor') {
            // the halter colours differ from white; the mask is 0 and 1
            expect(tints.some((v) => v !== 1)).toBe(true);
            expect([...masks].sort()).toEqual([0, 1]);
          } else {
            expect(
              tints.every((v) => v === 1),
              `${o.name} tint`,
            ).toBe(true);
            expect([...masks], `${o.name} mask`).toEqual([0]);
          }
        }
        stable.dispose();
      }
    });

    it('gives every box its own halter colour and leaves the geometry alone', () => {
      const stable = build('low');
      const tint = decor(stable).geometry.attributes.aTint;
      const seen = new Set();
      for (let b = 0; b < 8; b += 1) seen.add([tint.getX(b), tint.getY(b), tint.getZ(b)].join());
      expect(seen.size).toBe(8);
      stable.dispose();
    });

    it('does not change with the state of the box, the supplies or the door', () => {
      const stable = build('high');
      const names = [...Object.values(STATIC), 'stable-front-decor', 'stable-dust'];
      const before = Object.fromEntries(
        names.map((n) => [n, Array.from(mesh(stable, n).geometry.attributes.position.array)]),
      );
      const decorMatrices = Array.from(decor(stable).instanceMatrix.array);
      for (const b of BOXES) {
        stable.setBoxState(b, 'dirty');
        stable.setSupplies(b, { hay: true, water: true });
        stable.setDoor(b, true);
      }
      stable.setBoxState(2, 'mucked');
      for (const n of names) {
        if (n === 'stable-dust') continue;
        expect(Array.from(mesh(stable, n).geometry.attributes.position.array), n).toEqual(
          before[n],
        );
      }
      expect(Array.from(decor(stable).instanceMatrix.array)).toEqual(decorMatrices);
      stable.dispose();
    });

    it('moves the dust only in update and keeps it above 2.7 m', () => {
      const stable = build('high');
      const p = mesh(stable, 'stable-dust').geometry.attributes.position;
      const before = Array.from(p.array);
      expect(p.count).toBe(50);
      run(stable, 5);
      expect(Array.from(p.array)).not.toEqual(before);
      for (let i = 0; i < p.count; i += 1) expect(p.getY(i)).toBeGreaterThanOrEqual(2.7);
      stable.dispose();
    });
  });

  it('needs no new shader program except the one of the glow (12 / 13 / 13 by the key of the program)', () => {
    for (const [level, expected] of [
      ['low', 12],
      ['medium', 13],
      ['high', 13],
    ]) {
      const stable = build(level);
      const keys = new Set();
      stable.scene.traverseVisible((o) => {
        if (!(o.isMesh || o.isPoints)) return;
        for (const m of [o.material].flat()) {
          keys.add(
            [
              m.type,
              m.customProgramCacheKey?.() ?? '',
              Boolean(m.map),
              m.vertexColors,
              m.side,
              o.isInstancedMesh,
              m.transparent,
              m.blending,
            ].join('|'),
          );
        }
      });
      expect(keys.size, level).toBe(expected);
      stable.dispose();
    }
  });

  describe('light and resources', () => {
    it('has no point lights, no spot lights, no fog and no environment map', () => {
      const stable = build('high');
      stable.scene.traverse((o) => {
        expect(o.isPointLight || o.isSpotLight || o.isRectAreaLight, o.name).toBeFalsy();
      });
      expect(stable.scene.fog).toBeNull();
      expect(stable.scene.environment).toBeNull();
      stable.dispose();
    });

    it('lists the new geometries and the shared material among the GPU objects and frees them on dispose', () => {
      const stable = build('high');
      const listed = new Set(stable.gpuObjects());
      for (const name of ['stable-front-decor', 'stable-dust', 'stable-glow', 'stable-bales']) {
        expect(listed.has(mesh(stable, name).geometry), name).toBe(true);
      }
      expect(listed.has(mesh(stable, 'stable-glow').material)).toBe(true);
      const disposed = [];
      mesh(stable, 'stable-dust').geometry.addEventListener('dispose', () => disposed.push('dust'));
      mesh(stable, 'stable-front-decor').geometry.addEventListener('dispose', () =>
        disposed.push('decor'),
      );
      stable.dispose();
      expect(disposed.sort()).toEqual(['decor', 'dust']);
    });

    it('gives the old geometries of the meshes back when the level changes', () => {
      const released = [];
      const stable = build('low', { release: (o) => released.push(o) });
      const oldBales = mesh(stable, 'stable-bales').geometry;
      stable.setQuality(QUALITY_PRESETS.high, { gpu: true });
      expect(released).toContain(oldBales);
      expect(mesh(stable, 'stable-bales').geometry).not.toBe(oldBales);
      stable.dispose();
    });
  });
});

// --- horses, camera, sequences and the state for tests (STA-013a) ---------------------------------

describe('horses, camera and sequences (STA-013a)', () => {
  const HORSE_BOXES = [1, 2, 3, 4, 5, 6, 7, 8];
  const spotsOf = () => Object.fromEntries(SPOTS.map((spot) => [spot, 0]));
  const view = (box, extra = {}) => ({
    box,
    size: 'horse',
    coat: 'bay',
    marking: 'star',
    open: [],
    spotDirt: spotsOf(),
    boxState: 'clean',
    blanket: false,
    ...extra,
  });
  const roster = (extra = {}, boxes = HORSE_BOXES) =>
    boxes.map((box) => ({ box, condition: null, horse: view(box, extra) }));
  const lens = () => new THREE.PerspectiveCamera(58, 1280 / 800, 0.1, 900);
  const tick = (stable, camera, seconds, dt = 1 / 60) => {
    for (let t = 0; t < seconds - 1e-9; t += dt) stable.update(dt, camera);
  };
  const arrive = (stable, camera) => {
    for (let i = 0; i < 400 && stable.debugState().cameraMoving; i += 1)
      stable.update(1 / 60, camera);
  };
  const buildH = (level = 'low', extra = {}) =>
    createStableScene(
      {
        shadowMap: { enabled: true },
        capabilities: { getMaxAnisotropy: () => 8 },
        getSize: (v) => v.set(1280, 800),
      },
      { quality: QUALITY_PRESETS[level], rng: createRng(STABLE_SEED), ...extra },
    );
  const at = (camera) => ({ x: camera.position.x, y: camera.position.y, z: camera.position.z });
  const near = (a, b, tol = 1e-6) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z) < tol;

  describe('setRoster', () => {
    it('stands the horses in their boxes and shows the state of every box (R4, R15, R21)', () => {
      const stable = buildH('low');
      stable.setRoster([
        { box: 1, condition: null, horse: view(1, { boxState: 'dirty', open: ['hunger'] }) },
        { box: 2, condition: null, horse: view(2, { boxState: 'mucked', open: ['thirst'] }) },
        { box: 3, condition: null, horse: view(3) },
      ]);
      const { boxes, horses } = stable.debugState();
      expect(boxes[1]).toEqual({ state: 'dirty', hay: false, water: true });
      expect(boxes[2]).toEqual({ state: 'mucked', hay: true, water: false });
      expect(boxes[3]).toEqual({ state: 'clean', hay: true, water: true });
      expect(Object.keys(horses)).toEqual(['1', '2', '3']);
      expect(stable.horse(4)).toBeNull();
      expect(boxes[4]).toEqual({ state: 'clean', hay: false, water: false });
    });

    it('shows a free box clean with an empty manger and little water, also after it was occupied (R33)', () => {
      const stable = buildH('medium');
      stable.setRoster(roster({ boxState: 'dirty', open: ['hunger', 'thirst'] }, [1, 2]));
      expect(stable.debugState().boxes[2].state).toBe('dirty');
      stable.setRoster([{ box: 1, condition: null, horse: view(1) }]);
      expect(stable.debugState().boxes[2]).toEqual({ state: 'clean', hay: false, water: false });
      expect(stable.horse(2)).toBeNull();
      expect(stable.debugState().horses[2]).toBeUndefined();
      expect(stable.scene.children.length).toBeGreaterThan(0);
    });

    it('sets supplies and state on every level, also for calm horses', () => {
      for (const level of LEVELS) {
        const stable = buildH(level);
        stable.setRoster(roster({ boxState: 'dirty', open: ['hunger'] }));
        for (const box of HORSE_BOXES) {
          expect(stable.debugState().boxes[box], `${level} ${box}`).toEqual({
            state: 'dirty',
            hay: false,
            water: true,
          });
        }
      }
    });

    it('follows a changed roster without opening the stable anew (R15, R21, R22)', () => {
      const stable = buildH('high');
      stable.setRoster(roster({ open: ['hunger', 'thirst', 'sweaty'], boxState: 'dirty' }, [1, 2]));
      expect(stable.horse(1).careState().sweat).toBe(1);
      stable.setRoster([
        {
          box: 1,
          condition: null,
          horse: view(1, {
            open: ['thirst'],
            boxState: 'mucked',
            blanket: true,
            spotDirt: { ...spotsOf(), head: 0.5 },
          }),
        },
        {
          box: 2,
          condition: null,
          horse: view(2, { open: ['hunger', 'thirst', 'sweaty'], boxState: 'dirty' }),
        },
      ]);
      const one = stable.horse(1).careState();
      expect(one.sweat).toBe(0);
      expect(one.dirt.head).toBeCloseTo(0.5, 6);
      expect(one.blanket).toBe(true);
      expect(one.head).toBe('trough');
      expect(stable.debugState().boxes[1]).toEqual({ state: 'mucked', hay: true, water: false });
      expect(stable.debugState().horses[1].blanketVisible).toBe(true);
      // the blanket goes again and the box is bedded anew
      stable.setRoster([
        { box: 1, condition: null, horse: view(1, { blanket: false, boxState: 'clean' }) },
      ]);
      expect(stable.horse(1).careState().blanket).toBe(false);
      expect(stable.debugState().horses[1].blanketVisible).toBe(false);
      expect(stable.debugState().boxes[1]).toEqual({ state: 'clean', hay: true, water: true });
    });

    it('reports size and tier per horse, and the bounds only on request (STA-024)', () => {
      const stable = buildH('low');
      stable.setRoster(roster({}, [1, 2, 3]));
      stable.setFocus(2, 'aisle', { immediate: true });
      const lean = stable.debugState().horses;
      expect(lean[2].bounds).toBeUndefined();
      expect(lean[2]).toMatchObject({ size: 'horse', tier: 'full' });
      const { horses } = stable.debugState({ bounds: true });
      expect(horses[1].tier).toBe('calm');
      expect(horses[2].bounds.max[1]).toBeGreaterThan(horses[2].bounds.min[1]);
    });

    it('fills manger and trough of a box that gets a horse while the stable is open (P4)', () => {
      const stable = buildH('medium');
      stable.setRoster(roster({}, [1, 2, 3]));
      expect(stable.debugState().boxes[4]).toEqual({ state: 'clean', hay: false, water: false });
      expect(stable.horse(4)).toBeNull();
      stable.setRoster([
        ...roster({}, [1, 2, 3]),
        {
          box: 4,
          condition: null,
          horse: view(4, { size: 'pony', coat: 'dun', marking: 'blaze' }),
        },
      ]);
      expect(stable.horse(4).size).toBe('pony');
      expect(stable.debugState().boxes[4]).toEqual({ state: 'clean', hay: true, water: true });
      expect(Object.keys(stable.debugState().horses)).toEqual(['1', '2', '3', '4']);
    });

    it('changes size, coat and marking of one horse and leaves the others alone (P3)', () => {
      const stable = buildH('low');
      stable.setRoster(roster());
      const objects = HORSE_BOXES.map((box) => stable.horse(box).object);
      const states = HORSE_BOXES.map((box) => JSON.stringify(stable.horse(box).careState()));
      const next = roster();
      next[4] = {
        box: 5,
        condition: null,
        horse: view(5, { size: 'pony', coat: 'grey', marking: 'blaze' }),
      };
      stable.setRoster(next);
      expect(stable.horse(5).size).toBe('pony');
      for (const box of HORSE_BOXES) {
        expect(stable.horse(box).object).toBe(objects[box - 1]);
        if (box !== 5) expect(JSON.stringify(stable.horse(box).careState())).toBe(states[box - 1]);
      }
    });

    it('does not touch a running saddling', () => {
      const stable = buildH('high');
      stable.setRoster(roster({}, [1, 2]));
      stable.setFocus(1, 'aisle', { immediate: true });
      const run = stable.play('saddleUp', 1);
      stable.update(0.3);
      stable.setRoster(roster({ open: ['hunger'] }, [1, 2]));
      expect(stable.debugState().runPlaying).toBe(true);
      run.cancel();
    });

    it('takes the horse away from a box and cancels its saddling', async () => {
      const stable = buildH('high');
      stable.setRoster(roster({}, [1, 2]));
      const run = stable.play('saddleUp', 2);
      stable.setRoster(roster({}, [1]));
      expect(stable.debugState().runPlaying).toBe(false);
      await expect(run.done).resolves.toEqual({ cancelled: true });
    });
  });

  describe('setFocus (K1 to K8, S1, S2, S4)', () => {
    it('glides to the aisle shot in front of the box and tells when it arrives (K1, K2)', () => {
      const stable = buildH('low');
      const camera = lens();
      stable.setRoster(roster({}, [1, 3]));
      const settled = vi.fn();
      stable.onSettled(settled);
      stable.update(1 / 60, camera);
      stable.setFocus(3, 'aisle');
      expect(stable.debugState().cameraMoving).toBe(true);
      stable.update(1 / 60, camera);
      expect(settled).not.toHaveBeenCalled();
      arrive(stable, camera);
      expect(settled).toHaveBeenCalledTimes(1);
      expect(stable.debugState().cameraMoving).toBe(false);
      expect(near(at(camera), aisleShot(STABLE_LAYOUT, 3).position)).toBe(true);
      expect(camera.fov).toBe(58);
      // a free box has an aisle shot too
      stable.setFocus(6, 'aisle');
      arrive(stable, camera);
      expect(near(at(camera), aisleShot(STABLE_LAYOUT, 6).position)).toBe(true);
      expect(settled).toHaveBeenCalledTimes(2);
    });

    it('a repeated aisle request after a resize starts no glide (K1)', () => {
      let width = 1280;
      const stable = createStableScene(
        {
          shadowMap: { enabled: true },
          capabilities: { getMaxAnisotropy: () => 8 },
          getSize: (v) => v.set(width, 800),
        },
        { quality: QUALITY_PRESETS.low, rng: createRng(STABLE_SEED) },
      );
      const camera = lens();
      stable.setRoster(roster({}, [1, 3]));
      stable.setFocus(3, 'aisle');
      arrive(stable, camera);
      width = 900;
      stable.setFocus(3, 'aisle');
      expect(stable.debugState().cameraMoving).toBe(false);
    });

    it('in the aisle horse and pony are seen over the wood wall, not through it (S1)', () => {
      const stable = buildH('low');
      const camera = lens();
      stable.setRoster(
        HORSE_BOXES.map((box) => ({
          box,
          condition: null,
          horse: view(box, { size: box % 2 ? 'horse' : 'pony' }),
        })),
      );
      for (const box of HORSE_BOXES) {
        stable.setFocus(box, 'aisle', { immediate: true });
        stable.update(1 / 60, camera);
        arrive(stable, camera);
        stable.scene.updateMatrixWorld(true);
        const animal = stable.horse(box).object;
        const mouth = stable.anchors(box).mouth;
        const from = new THREE.Vector3(...Object.values(at(camera)));
        const to = new THREE.Vector3(mouth.x, mouth.y, mouth.z);
        const dir = to.clone().sub(from).normalize();
        // it crosses the front plane above the wood
        const crossing = from.y + dir.y * ((0 - from.z) / dir.z);
        expect(crossing, `box ${box} crossing height`).toBeGreaterThan(
          STABLE_LAYOUT.front.woodHeight,
        );
        // and, bars of the grid apart (the animal is seen through them), the first thing it
        // meets is the animal itself and not the wood
        const hits = new THREE.Raycaster(from, dir, 0, from.distanceTo(to) + 0.5)
          .intersectObjects(stable.scene.children, true)
          .filter((h) => h.object.visible && h.object.name !== 'stable-bars');
        const first = hits[0]?.object;
        let owner = first;
        while (owner && owner !== animal) owner = owner.parent;
        expect(owner, `box ${box} first hit ${first?.name}`).toBe(animal);
      }
    });

    it('the same request twice starts nothing, a stop unsubscribes', () => {
      const stable = buildH('low');
      const camera = lens();
      const settled = vi.fn();
      const off = stable.onSettled(settled);
      stable.setFocus(2, 'aisle');
      arrive(stable, camera);
      stable.setFocus(2, 'aisle');
      expect(stable.debugState().cameraMoving).toBe(false);
      off();
      stable.setFocus(4, 'aisle');
      arrive(stable, camera);
      expect(settled).toHaveBeenCalledTimes(1);
    });

    it('with immediate the camera is there at once and onSettled comes with the next update', () => {
      const stable = buildH('low');
      const camera = lens();
      const settled = vi.fn();
      stable.onSettled(settled);
      stable.setFocus(5, 'aisle', { immediate: true });
      expect(stable.debugState().cameraMoving).toBe(false);
      expect(settled).not.toHaveBeenCalled();
      stable.update(1 / 60, camera);
      expect(near(at(camera), aisleShot(STABLE_LAYOUT, 5).position)).toBe(true);
      expect(settled).toHaveBeenCalledTimes(1);
    });

    it('fades the front of the shown box out in the close view and the others stay (S2, S4)', () => {
      const stable = buildH('low');
      const camera = lens();
      stable.setRoster(roster({}, [2, 3]));
      stable.setFocus(2, 'close', { immediate: true });
      const fronts = () => BOXES.map((b) => stable.boxInfo(b).front);
      expect(fronts()).toEqual([true, false, true, true, true, true, true, true]);
      stable.setFocus(3, 'close');
      expect(fronts()).toEqual([true, true, false, true, true, true, true, true]);
      stable.setFocus(3, 'aisle');
      expect(fronts().every(Boolean)).toBe(true);
      arrive(stable, camera);
      expect(stable.debugState().cameraMoving).toBe(false);
    });

    it('frames a pony from the distance of a horse with cameraSize "horse" (D2)', () => {
      const stable = buildH('low');
      const camera = lens();
      stable.setRoster(roster({ size: 'pony' }, [4]));
      const rect = TEST_RECTS[0];
      stable.setFocus(4, 'close', { viewRect: rect, cameraSize: 'horse' });
      arrive(stable, camera);
      expect(near(at(camera), closeShot(STABLE_LAYOUT, 4, 'horse', rect).position)).toBe(true);
      expect(near(at(camera), closeShot(STABLE_LAYOUT, 4, 'pony', rect).position)).toBe(false);
      // leaving the editor frames the pony by its own size again
      stable.setFocus(4, 'close', { viewRect: rect });
      arrive(stable, camera);
      expect(near(at(camera), closeShot(STABLE_LAYOUT, 4, 'pony', rect).position)).toBe(true);
    });

    it('glides to the close shot of the horse of the box (K3)', () => {
      const stable = buildH('low');
      const camera = lens();
      stable.setRoster(roster({ size: 'pony' }, [4]));
      const rect = TEST_RECTS[0];
      stable.setFocus(4, 'close', { viewRect: rect });
      arrive(stable, camera);
      const shot = closeShot(STABLE_LAYOUT, 4, 'pony', rect);
      expect(near(at(camera), shot.position)).toBe(true);
      stable.setFocus(4, 'aisle');
      arrive(stable, camera);
      expect(near(at(camera), aisleShot(STABLE_LAYOUT, 4).position)).toBe(true);
    });

    describe('walking round the horse (STA-031)', () => {
      const closeUp = (reduced = false) => {
        const stable = buildH('low', { reducedMotion: () => reduced });
        const camera = lens();
        stable.setRoster(roster({}, [2, 3, 6]));
        stable.setFocus(2, 'close', { viewRect: TEST_RECTS[0], immediate: true });
        stable.update(1 / 60, camera);
        return { stable, camera };
      };
      const clipped = (stable) => {
        const found = new Map();
        stable.scene.traverse((o) => {
          if (!o.isMesh) return;
          for (const m of [o.material].flat()) found.set(o.name || o.uuid, m.clippingPlanes);
        });
        return found;
      };

      it('enables local clipping and puts the one plane on the building from the start', () => {
        const flags = {};
        const stable = createStableScene(
          {
            ...flags,
            shadowMap: { enabled: true },
            capabilities: { getMaxAnisotropy: () => 8 },
          },
          { quality: QUALITY_PRESETS.low, rng: createRng(STABLE_SEED) },
        );
        const planes = clipped(stable);
        const shared = planes.get('stable-shell');
        expect(shared).toHaveLength(1);
        for (const name of ['stable-wood', 'stable-metal', 'stable-brick', 'stable-tiles']) {
          expect(planes.get(name)[0], name).toBe(shared[0]);
        }
        // the floor is never cut: it carries another plane that stays off (the same shader programs)
        for (const name of ['stable-paving', 'stable-rubber']) {
          const own = planes.get(name);
          expect(own, name).toHaveLength(1);
          expect(own[0], name).not.toBe(shared[0]);
          expect(own[0].constant, name).toBeGreaterThan(1000);
        }
      });

      it('puts the off plane on every material of the scene, the horses and the leader included (one program per look)', () => {
        // the plane count is part of the shader program: horses, leader, rope and the building share
        // programs only when all of them are drawn with the same count (the budget of a led run)
        const { stable, camera } = closeUp();
        const check = () => {
          let meshes = 0;
          stable.scene.traverse((o) => {
            if (!o.isMesh) return;
            meshes += 1;
            for (const m of [o.material].flat()) {
              expect(m.clippingPlanes, o.name || o.uuid).toHaveLength(1);
            }
          });
          return meshes;
        };
        expect(check()).toBeGreaterThan(0);
        // horses that come later and the tier changes bring new materials: the next frame has them too
        stable.setRoster(roster({}, [1, 2, 3, 4, 5, 6, 7, 8]));
        expect(check()).toBeGreaterThan(0);
        stable.setFocus(5, 'close', { viewRect: TEST_RECTS[0], immediate: true });
        stable.update(1 / 60, camera);
        expect(check()).toBeGreaterThan(0);
      });

      it('sets localClippingEnabled on the renderer', () => {
        const target = {
          shadowMap: { enabled: true },
          capabilities: { getMaxAnisotropy: () => 8 },
        };
        createStableScene(target, { quality: QUALITY_PRESETS.low, rng: createRng(STABLE_SEED) });
        expect(target.localClippingEnabled).toBe(true);
      });

      it('starts on the aisle side with nothing cut and the neighbours shown', () => {
        const { stable } = closeUp();
        expect(stable.orbitYaw()).toBe(0);
        const { orbit } = stable.debugState();
        expect(orbit).toMatchObject({ yaw: 0, cut: false, hiddenHorses: [], turning: false });
      });

      it('follows setOrbit at once: the camera is on the orbit shot of that yaw', () => {
        const { stable, camera } = closeUp();
        stable.setOrbit(Math.PI);
        stable.update(1 / 60, camera);
        const shot = orbitShot(STABLE_LAYOUT, 2, 'horse', TEST_RECTS[0], Math.PI);
        expect(near(at(camera), shot.position)).toBe(true);
        expect(stable.orbitYaw()).toBe(Math.PI);
      });

      it('cuts the walls on the camera side and leaves out the horse beyond it', () => {
        const { stable, camera } = closeUp();
        stable.setOrbit(Math.PI);
        stable.update(1 / 60, camera);
        const { orbit } = stable.debugState();
        expect(orbit.cut).toBe(true);
        const [plane] = clipped(stable).get('stable-shell');
        const eye = camera.position;
        expect(plane.normal.x * eye.x + plane.normal.z * eye.z + plane.constant).toBeLessThan(0);
        // back at the aisle side: nothing is cut and every horse is shown again
        stable.setOrbit(0);
        stable.update(1 / 60, camera);
        expect(stable.debugState().orbit).toMatchObject({ cut: false, hiddenHorses: [] });
        expect(stable.horse(3).object.visible).toBe(true);
      });

      it('hides the horses on the camera side only while it is there', () => {
        const { stable, camera } = closeUp();
        stable.setOrbit(Math.PI / 2);
        stable.update(1 / 60, camera);
        const hidden = stable.debugState().orbit.hiddenHorses;
        for (const box of hidden) expect(stable.horse(box).object.visible).toBe(false);
        for (const box of [2, 3, 6].filter((b) => !hidden.includes(b))) {
          expect(stable.horse(box).object.visible).toBe(true);
        }
        expect(hidden).not.toContain(2);
      });

      it('glides to the nearest whole round with animate and sets it at once without', () => {
        const { stable, camera } = closeUp();
        stable.setOrbit(2 * Math.PI + 0.4);
        stable.setOrbit(0, { animate: true });
        expect(stable.debugState().orbit.turning).toBe(true);
        stable.update(0.1, camera);
        const mid = stable.orbitYaw();
        expect(mid).toBeLessThan(2 * Math.PI + 0.4);
        expect(mid).toBeGreaterThan(2 * Math.PI);
        run(stable, 1);
        expect(stable.orbitYaw()).toBeCloseTo(2 * Math.PI, 9);
        // without animate a running glide ends where it is asked to
        stable.setOrbit(1.2, { animate: true });
        stable.setOrbit(0.5);
        stable.update(0.1, camera);
        expect(stable.orbitYaw()).toBe(0.5);
      });

      it('glides in the reduced time with reduced motion', () => {
        const { stable, camera } = closeUp(true);
        stable.setOrbit(1);
        stable.setOrbit(0, { animate: true });
        for (let i = 0; i < 12; i += 1) stable.update(1 / 60, camera);
        expect(stable.orbitYaw()).toBeCloseTo(0, 9);
      });

      it('keeps the number of shader programs and the yaw out of the aisle view', () => {
        const { stable, camera } = closeUp();
        const programs = () => {
          const keys = new Set();
          stable.scene.traverse((o) => {
            if (!o.isMesh) return;
            for (const m of [o.material].flat()) {
              keys.add([m.type, m.vertexColors, m.side, m.clippingPlanes?.length ?? 0].join('|'));
            }
          });
          return keys.size;
        };
        const before = programs();
        stable.setOrbit(Math.PI);
        stable.update(1 / 60, camera);
        expect(programs()).toBe(before);
        // another box or the aisle starts again on the aisle side
        stable.setFocus(3, 'close', { viewRect: TEST_RECTS[0], immediate: true });
        expect(stable.orbitYaw()).toBe(0);
        stable.setOrbit(1);
        stable.setFocus(3, 'aisle', { immediate: true });
        expect(stable.orbitYaw()).toBe(0);
      });

      it('keeps the cut and the hidden neighbours while the camera glides back to the aisle (no wall pops in)', () => {
        const { stable, camera } = closeUp();
        stable.setOrbit(Math.PI / 2);
        stable.update(1 / 60, camera);
        expect(stable.debugState().orbit.cut).toBe(true);
        // Back or Esc twice at a side view: the view leaves the close view with a glide
        stable.setFocus(2, 'aisle');
        tick(stable, camera, 0.1);
        expect(stable.orbitYaw()).toBe(0);
        expect(stable.debugState().cameraMoving).toBe(true);
        expect(stable.debugState().orbit.cut).toBe(true);
        expect(stable.debugState().orbit.hiddenHorses.length).toBeGreaterThan(0);
        arrive(stable, camera);
        stable.update(1 / 60, camera);
        expect(stable.debugState().orbit).toMatchObject({ cut: false, hiddenHorses: [] });
      });

      it('retargets a running glide when the yaw is reset in it (resize glide, then the selection closes)', () => {
        const { stable, camera } = closeUp();
        stable.setOrbit(Math.PI);
        stable.update(1 / 60, camera);
        // a resize starts a glide to the shot at the new free area (yaw kept)
        stable.setFocus(2, 'close', { viewRect: TEST_RECTS[1] });
        expect(stable.debugState().cameraMoving).toBe(true);
        expect(stable.setOrbit(0, { animate: true })).toBe(true);
        expect(stable.orbitYaw()).toBe(0);
        arrive(stable, camera);
        stable.update(1 / 60, camera);
        const shot = orbitShot(STABLE_LAYOUT, 2, 'horse', TEST_RECTS[1], 0);
        expect(near(at(camera), shot.position)).toBe(true);
        expect(stable.debugState().orbit).toMatchObject({ yaw: 0, cut: false, hiddenHorses: [] });
      });

      // frames of a run: the camera position after each update, for the "no jump, never the chord" checks
      const frames = (stable, camera, seconds) => {
        const out = [at(camera)];
        for (let t = 0; t < seconds - 1e-9; t += 1 / 60) {
          stable.update(1 / 60, camera);
          out.push(at(camera));
        }
        return out;
      };
      // a half turn round a horse in stopGlideS is about 0.65 m per frame at its fastest; a teleport is 8 m or more
      const MAX_FRAME_STEP_M = 1.5;
      const maxStep = (list) =>
        Math.max(
          ...list
            .slice(1)
            .map((p, i) => Math.hypot(p.x - list[i].x, p.y - list[i].y, p.z - list[i].z)),
        );
      // the camera of a side view is behind the horse (z < 0); the aisle (z 0.5..3.8) is the other side of the wall
      const staysBehind = (list, limit) => list.every((p) => p.z < limit);

      it('keeps the side of the horse on a resize at a side view (no jump into the aisle, no chord)', () => {
        const { stable, camera } = closeUp();
        stable.setOrbit(Math.PI);
        stable.update(1 / 60, camera);
        const start = at(camera);
        expect(start.z).toBeLessThan(-3);
        stable.setFocus(2, 'close', { viewRect: TEST_RECTS[1] });
        expect(stable.debugState().cameraMoving).toBe(true);
        const list = frames(stable, camera, 3);
        expect(maxStep(list)).toBeLessThan(MAX_FRAME_STEP_M);
        expect(staysBehind(list, 0)).toBe(true);
        const shot = orbitShot(STABLE_LAYOUT, 2, 'horse', TEST_RECTS[1], Math.PI);
        expect(near(at(camera), shot.position)).toBe(true);
      });

      it('walks round the horse on the circle back to the aisle side when the view leaves the close view', () => {
        const { stable, camera } = closeUp();
        stable.setOrbit(Math.PI);
        stable.update(1 / 60, camera);
        const centre = horseCentre(2, stable.horse(2).size);
        const radius = (p) => Math.hypot(p.x - centre.x, p.z - centre.z);
        const r0 = radius(at(camera));
        stable.setFocus(2, 'aisle');
        const arc = frames(stable, camera, 0.55);
        expect(maxStep(arc)).toBeLessThan(MAX_FRAME_STEP_M);
        // on the circle the distance to the horse stays (the chord would cut through its middle)
        for (const p of arc) expect(radius(p)).toBeGreaterThan(r0 * 0.9);
        const rest = frames(stable, camera, 4);
        expect(maxStep(rest)).toBeLessThan(MAX_FRAME_STEP_M);
        arrive(stable, camera);
        expect(near(at(camera), aisleShot(STABLE_LAYOUT, 2).position)).toBe(true);
      });

      it('does not jump when Back is pressed twice within the glide back (yaw glide, then the aisle)', () => {
        const { stable, camera } = closeUp();
        stable.setOrbit(Math.PI);
        stable.update(1 / 60, camera);
        stable.setOrbit(0, { animate: true }); // the first Back: the whole way round to the aisle side
        const first = frames(stable, camera, 0.3);
        stable.setFocus(2, 'aisle'); // the second Back, while the yaw still glides
        const second = frames(stable, camera, 5);
        const list = [...first, ...second];
        expect(maxStep(list)).toBeLessThan(MAX_FRAME_STEP_M);
        // never from the side straight into the aisle: the camera passes the aisle side of the horse
        const centre = horseCentre(2, stable.horse(2).size);
        const nearest = Math.min(...second.map((p) => Math.hypot(p.x - centre.x, p.z - centre.z)));
        expect(nearest).toBeGreaterThan(1);
        arrive(stable, camera);
        expect(near(at(camera), aisleShot(STABLE_LAYOUT, 2).position)).toBe(true);
      });

      // the cut of every frame of a run, and the frames after the arc (the walk back to the aisle side)
      const cutFrames = (stable, camera, seconds) => {
        const out = [];
        for (let t = 0; t < seconds - 1e-9; t += 1 / 60) {
          stable.update(1 / 60, camera);
          out.push(stable.debugState().orbit.cut);
        }
        return out;
      };

      it.each([
        ['normal motion', false, 0.6],
        ['reduced motion', true, 0.2],
      ])(
        'keeps the cut off in every frame after the arc ends (%s)',
        (_name, reduced, arcSeconds) => {
          const { stable, camera } = closeUp(reduced);
          stable.setOrbit(Math.PI);
          stable.update(1 / 60, camera);
          expect(stable.debugState().orbit.cut).toBe(true);
          stable.setFocus(2, 'aisle');
          const frameCount = Math.ceil(arcSeconds * 60) + 2;
          cutFrames(stable, camera, frameCount / 60);
          expect(stable.debugState().cameraMoving).toBe(true);
          // the walls are back for good: the plane does not jump in front of the camera
          const after = [];
          for (let i = 0; i < 20 && stable.debugState().cameraMoving; i += 1) {
            stable.update(1 / 60, camera);
            after.push(stable.debugState().orbit);
          }
          expect(after.length).toBeGreaterThan(0);
          for (const o of after) expect(o).toMatchObject({ cut: false, hiddenHorses: [] });
        },
      );

      // setFocus while the arc runs: carried on, no jump through the wall
      it.each([
        [3, 'aisle'],
        [2, 'close'],
        [3, 'close'],
      ])('carries the arc on when setFocus(%i, %s) comes while it runs (no jump)', (box, mode) => {
        const { stable, camera } = closeUp();
        stable.setOrbit(Math.PI);
        stable.update(1 / 60, camera);
        stable.setFocus(2, 'aisle');
        const first = frames(stable, camera, 12 / 60);
        stable.setFocus(box, mode, { viewRect: TEST_RECTS[0] });
        const second = frames(stable, camera, 6);
        const list = [...first, ...second];
        expect(maxStep(list)).toBeLessThan(MAX_FRAME_STEP_M);
        // the camera walks round on the circle: it never passes through the horse (the chord)
        const centre = horseCentre(2, stable.horse(2).size);
        const nearest = Math.min(...second.map((p) => Math.hypot(p.x - centre.x, p.z - centre.z)));
        expect(nearest).toBeGreaterThan(1);
        arrive(stable, camera);
        const shot =
          mode === 'aisle'
            ? aisleShot(STABLE_LAYOUT, box)
            : orbitShot(STABLE_LAYOUT, box, 'horse', TEST_RECTS[0], 0);
        expect(near(at(camera), shot.position)).toBe(true);
      });

      it('carries an arc that started in a resize glide on when the rect changes again', () => {
        const { stable, camera } = closeUp();
        stable.setOrbit(Math.PI);
        stable.update(1 / 60, camera);
        stable.setFocus(2, 'close', { viewRect: TEST_RECTS[1] });
        const early = frames(stable, camera, 0.1);
        expect(stable.setOrbit(0, { animate: true })).toBe(true);
        const arcFrames = frames(stable, camera, 0.2);
        stable.setFocus(2, 'close', { viewRect: TEST_RECTS[2] });
        const rest = frames(stable, camera, 5);
        const list = [...early, ...arcFrames, ...rest];
        expect(maxStep(list)).toBeLessThan(MAX_FRAME_STEP_M);
        const centre = horseCentre(2, stable.horse(2).size);
        const nearest = Math.min(...rest.map((p) => Math.hypot(p.x - centre.x, p.z - centre.z)));
        expect(nearest).toBeGreaterThan(1);
        arrive(stable, camera);
        const shot = orbitShot(STABLE_LAYOUT, 2, 'horse', TEST_RECTS[2], 0);
        expect(near(at(camera), shot.position)).toBe(true);
      });

      it('starts the arc after a reset in a resize glide from the pose of the camera (no step)', () => {
        const { stable, camera } = closeUp();
        stable.setOrbit(Math.PI);
        stable.update(1 / 60, camera);
        stable.setFocus(2, 'close', { viewRect: TEST_RECTS[1] });
        const early = frames(stable, camera, 0.15);
        expect(stable.setOrbit(0, { animate: true })).toBe(true);
        const after = frames(stable, camera, 1);
        // no frame is more than the speed of the walk round (about 0.65 m per frame), not a 1.3 m step
        expect(maxStep([early[early.length - 1], ...after])).toBeLessThan(0.9);
      });

      it('keeps the cut of the left side view when another view is asked for while the cut fades', () => {
        const { stable, camera } = closeUp();
        stable.setOrbit(Math.PI / 2);
        stable.update(1 / 60, camera);
        stable.setFocus(2, 'aisle');
        tick(stable, camera, 0.1);
        expect(stable.debugState().orbit.cut).toBe(true);
        // a second setFocus (a resize of the aisle view, Back twice) must not drop the hold
        stable.setFocus(3, 'aisle');
        stable.update(1 / 60, camera);
        expect(stable.debugState().orbit.cut).toBe(true);
        arrive(stable, camera);
        stable.update(1 / 60, camera);
        expect(stable.debugState().orbit).toMatchObject({ cut: false, hiddenHorses: [] });
      });

      it('tells the centre of the horse and the middle of each of its 14 spots (the hint)', () => {
        const { stable } = closeUp();
        const { centre, spots } = stable.orbitSpots(2);
        expect(Object.keys(spots).sort()).toEqual([...SPOTS].sort());
        expect(centre).toEqual(horseCentre(2, stable.horse(2).size));
        // the left legs stand on the aisle side (z grows to the aisle), the right ones on the wall side
        expect(spots.legFL.z).toBeGreaterThan(centre.z);
        expect(spots.legFR.z).toBeLessThan(centre.z);
        expect(stable.orbitSpots(1)).toEqual({ centre: null, spots: {} });
      });

      it('ignores setOrbit outside the close view and keeps yaw on a change of the free area', () => {
        const stable = buildH('low');
        const camera = lens();
        stable.setRoster(roster({}, [2]));
        stable.setFocus(2, 'aisle', { immediate: true });
        stable.setOrbit(1);
        expect(stable.orbitYaw()).toBe(0);
        stable.setFocus(2, 'close', { viewRect: TEST_RECTS[0], immediate: true });
        stable.update(1 / 60, camera);
        stable.setOrbit(1);
        stable.setFocus(2, 'close', { viewRect: TEST_RECTS[1], immediate: true });
        expect(stable.orbitYaw()).toBe(1);
        stable.update(1 / 60, camera);
        const shot = orbitShot(STABLE_LAYOUT, 2, 'horse', TEST_RECTS[1], 1);
        expect(near(at(camera), shot.position)).toBe(true);
      });
    });

    it('takes a new target in the middle of a glide without a jump (K5)', () => {
      const stable = buildH('low');
      const camera = lens();
      stable.setFocus(1, 'aisle', { immediate: true });
      stable.update(1 / 60, camera);
      stable.setFocus(8, 'aisle');
      tick(stable, camera, 0.4);
      const dist = (p, q) => Math.hypot(p.x - q.x, p.y - q.y, p.z - q.z);
      const earlier = at(camera);
      stable.update(1 / 60, camera);
      const before = at(camera);
      const step = dist(before, earlier); // the speed of the glide in metres per frame
      expect(step).toBeGreaterThan(0.005);
      stable.setFocus(3, 'aisle');
      stable.update(1 / 60, camera);
      // the speed carries over: the next step is no bigger than the one before, plus a little
      expect(dist(at(camera), before)).toBeLessThan(step + 0.03);
      arrive(stable, camera);
      expect(near(at(camera), aisleShot(STABLE_LAYOUT, 3).position)).toBe(true);
    });

    it('adapts the close view to a new size of the horse in a glide (K7, R12)', () => {
      const stable = buildH('low');
      const camera = lens();
      const rect = TEST_RECTS[3];
      stable.setRoster(roster({}, [2]));
      stable.setFocus(2, 'close', { viewRect: rect });
      arrive(stable, camera);
      expect(near(at(camera), closeShot(STABLE_LAYOUT, 2, 'horse', rect).position)).toBe(true);
      stable.setRoster(roster({ size: 'pony' }, [2]));
      expect(stable.debugState().cameraMoving).toBe(true);
      arrive(stable, camera);
      expect(near(at(camera), closeShot(STABLE_LAYOUT, 2, 'pony', rect).position)).toBe(true);
      expect(stable.boxInfo(2).front).toBe(false);
    });

    it('draws the pony clearly smaller than the horse in the close view and the horse big again (STA-017)', () => {
      const stable = buildH('low');
      const camera = lens();
      const rect = TEST_RECTS[3];
      // the projected height of the neck above the bedding relative to the fixed manger height does
      // not depend on the zoom of the close view
      const relativeHeight = () => {
        const a = stable.anchors(1);
        const y = (point) => stable.project(point).y;
        return (y(a.bedding) - y(a.pet)) / (y(a.bedding) - y(a.manger));
      };
      const show = (size) => {
        stable.setRoster(roster({ size }, [1]));
        arrive(stable, camera);
        tick(stable, camera, 0.1);
        return relativeHeight();
      };
      stable.setRoster(roster({}, [1]));
      stable.setFocus(1, 'close', { viewRect: rect, immediate: true });
      tick(stable, camera, 0.1);
      const horse = relativeHeight();
      expect(show('pony'), 'the pony is clearly smaller').toBeLessThan(horse * 0.92);
      const again = show('horse');
      expect(again).toBeGreaterThan(horse * 0.97);
      expect(again).toBeLessThan(horse * 1.03);
    });

    it('goes back to the aisle when the horse of the close view leaves', () => {
      const stable = buildH('low');
      const camera = lens();
      stable.setRoster(roster({}, [2]));
      stable.setFocus(2, 'close', { immediate: true });
      stable.setRoster([]);
      arrive(stable, camera);
      expect(stable.boxInfo(2).front).toBe(true);
      expect(near(at(camera), aisleShot(STABLE_LAYOUT, 2).position)).toBe(true);
    });

    it('with reduced motion the glide is very short and the front changes without a transition (K8)', () => {
      const stable = buildH('low', { reducedMotion: () => true });
      const camera = lens();
      stable.setRoster(roster({}, [2]));
      stable.setFocus(2, 'close');
      const wood = mesh(stable, 'stable-front-wood');
      expect(reveal(wood, 2 * 1)).toBe(0);
      tick(stable, camera, 0.2);
      expect(stable.debugState().cameraMoving).toBe(false);
      expect(near(at(camera), closeShot(STABLE_LAYOUT, 2, 'horse', undefined).position, 1e-6)).toBe(
        true,
      );
    });

    it('refuses the views it does not know and a close view of a free box', () => {
      const stable = buildH('low');
      stable.setRoster(roster({}, [2]));
      expect(() => stable.setFocus(3, 'close')).toThrow();
      expect(() => stable.setFocus(2, 'run')).toThrow();
      expect(() => stable.setFocus(9, 'aisle')).toThrow();
      expect(stable.debugState().cameraMoving).toBe(false);
    });
  });

  describe('the tiers follow the focus and the level (D1, D2, D3)', () => {
    it('keeps only the horse in front of the camera full on low and medium, before the glide ends', () => {
      for (const level of ['low', 'medium']) {
        const stable = buildH(level);
        stable.setRoster(roster());
        stable.setFocus(5, 'aisle');
        for (const box of HORSE_BOXES)
          expect(stable.horse(box).tier).toBe(box === 5 ? 'full' : 'calm');
        stable.setFocus(2, 'close');
        for (const box of HORSE_BOXES)
          expect(stable.horse(box).tier).toBe(box === 2 ? 'full' : 'calm');
      }
    });

    it('shows every horse full on high and changes the detail with a level change', () => {
      const stable = buildH('high');
      stable.setRoster(roster());
      stable.setFocus(3, 'aisle');
      for (const box of HORSE_BOXES) expect(stable.horse(box).tier).toBe('full');
      stable.setQuality(QUALITY_PRESETS.low);
      for (const box of HORSE_BOXES)
        expect(stable.horse(box).tier).toBe(box === 3 ? 'full' : 'calm');
    });
  });

  describe('play (A1, T7)', () => {
    it('saddles the horse of a box and runs as an own sequence', async () => {
      const stable = buildH('high');
      const camera = lens();
      stable.setRoster(roster({ blanket: true }, [3]));
      stable.setFocus(3, 'aisle', { immediate: true });
      const run = stable.play('saddleUp', 3);
      expect(stable.debugState().runPlaying).toBe(true);
      expect(stable.debugState().horses[3]).toMatchObject({ saddled: true, blanketVisible: false });
      tick(stable, camera, 2);
      expect(stable.debugState().runPlaying).toBe(false);
      await expect(run.done).resolves.toEqual({ cancelled: false });
      expect(stable.horse(3).careState().tack).toBe(1);
      run.cancel();
      expect(stable.debugState().horses[3]).toMatchObject({ saddled: false, blanketVisible: true });
    });

    it('refuses an unknown kind, a free box, a moveIn without a look and a second run, and changes nothing (T7)', () => {
      const stable = buildH('high');
      stable.setRoster(roster({}, [3, 4]));
      const before = JSON.stringify(stable.debugState());
      for (const kind of ['nonsense', undefined]) {
        expect(() => stable.play(kind, 3), String(kind)).toThrow();
      }
      for (const kind of ['dryWalk', 'wash']) expect(() => stable.play(kind, 5), kind).toThrow();
      expect(() => stable.play('moveIn', 5)).toThrow();
      expect(() => stable.play('moveIn', 5, { appearance: { size: 'horse' } })).toThrow();
      expect(() => stable.play('saddleUp', 5)).toThrow();
      expect(JSON.stringify(stable.debugState())).toBe(before);
      stable.play('saddleUp', 3);
      expect(() => stable.play('saddleUp', 4)).toThrow();
    });
  });

  describe('the runs (STA-013b)', () => {
    const LOOK = { size: 'horse', coat: 'bay', marking: 'star' };
    const objects = (stable) => {
      const found = [];
      stable.scene.traverse((o) => {
        if (o.name === 'horse-body' || o.name === 'horse-calm') found.push(o);
      });
      return found;
    };
    const finish = (stable, camera, limit = 40) => {
      for (let t = 0; t < limit && stable.debugState().runPlaying; t += 1 / 60) {
        stable.update(1 / 60, camera);
      }
    };
    const origin = (stable, box) => {
      const o = stable.horse(box).object;
      return { x: o.position.x, z: o.position.z, heading: o.rotation.y };
    };

    it('walks the horse out, round the island and back in, with the camera on its close view at the end', async () => {
      const stable = buildH('high');
      const camera = lens();
      stable.setRoster(roster({}, [3]));
      stable.setFocus(3, 'close', { immediate: true });
      tick(stable, camera, 0.2);
      const run = stable.play('dryWalk', 3);
      expect(stable.debugState().run).toMatchObject({ kind: 'dryWalk', box: 3, jet: false });
      expect(stable.debugState().runPlaying).toBe(true);
      // all fronts are shown while it runs, the door is open
      stable.update(0.1, camera);
      for (let b = 1; b <= 8; b += 1) expect(stable.boxInfo(b).front, `front ${b}`).toBe(true);
      expect(stable.boxInfo(3).door).toBe(true);
      tick(stable, camera, 5);
      expect(origin(stable, 3).z).toBeGreaterThan(0.5); // in the aisle
      finish(stable, camera);
      await expect(run.done).resolves.toEqual({ cancelled: false });
      expect(stable.debugState().run).toBeNull();
      const place = horsePlace(3, 'horse');
      expect(origin(stable, 3).x).toBeCloseTo(place.x, 6);
      expect(origin(stable, 3).z).toBeCloseTo(place.z, 6);
      expect(
        near(
          at(camera),
          closeShot(STABLE_LAYOUT, 3, 'horse', stable.anchorsFocusRect?.()).position,
          1,
        ),
      ).toBe(true);
      expect(stable.boxInfo(3).front).toBe(false);
      expect(stable.boxInfo(3).door).toBe(false);
      expect(stable.boxInfo(4).front).toBe(true);
    });

    it('follows the horse with the camera and lets setFocus only change the view after the run', () => {
      const stable = buildH('high');
      const camera = lens();
      stable.setRoster(roster({}, [3, 5]));
      stable.setFocus(3, 'aisle', { immediate: true });
      tick(stable, camera, 0.2);
      stable.play('dryWalk', 3);
      tick(stable, camera, 5);
      const during = at(camera);
      stable.setFocus(5, 'aisle'); // changes nothing now ...
      stable.setFocus(3, 'run'); // ... and the focus of the run is allowed ...
      expect(() => stable.setFocus(5, 'run')).toThrow(); // ... for its box only
      tick(stable, camera, 0.1);
      expect(Math.abs(at(camera).x - during.x)).toBeLessThan(1); // still with the horse
      finish(stable, camera);
      tick(stable, camera, 2);
      expect(near(at(camera), aisleShot(STABLE_LAYOUT, 5).position, 1e-6)).toBe(true);
    });

    it('takes the horse of the box that runs as the one in full detail on every level (D1)', () => {
      for (const level of ['low', 'medium']) {
        const stable = buildH(level);
        stable.setRoster(roster());
        stable.setFocus(6, 'aisle');
        stable.play('dryWalk', 2);
        expect(stable.horse(2).tier).toBe('full');
        stable.dispose();
      }
    });

    it.each(['dryWalk', 'wash', 'moveIn'])(
      'lets the roster change the box of the horse in a %s only after the run (A12)',
      (kind) => {
        const box = kind === 'moveIn' ? 8 : 3;
        const run = (withRoster) => {
          const stable = buildH('high');
          const camera = lens();
          stable.setRoster(roster({}, kind === 'moveIn' ? [1] : [3]));
          if (kind === 'moveIn') stable.play('moveIn', 8, { appearance: LOOK });
          else {
            stable.setFocus(3, 'close', { immediate: true });
            stable.play(kind, 3);
          }
          const trace = [];
          for (let i = 0; i < 2400 && stable.debugState().runPlaying; i += 1) {
            stable.update(1 / 60, camera);
            if (withRoster && i === 200) {
              // another look and another need for the box that runs
              stable.setRoster([
                { box: 1, condition: null, horse: view(1) },
                {
                  box,
                  condition: null,
                  horse: view(box, { size: 'pony', coat: 'dun', open: ['hunger', 'sweaty'] }),
                },
              ]);
              expect(stable.horse(box).size).toBe('horse');
            }
            if (withRoster && i === 300) stable.setRoster([]); // the box is free: the horse stays
            if (withRoster && i === 400) stable.setRoster(roster({}, [1, box]));
            const horse = stable.debugState().horses[box];
            trace.push({ at: origin(stable, box), wet: horse?.wet ?? 0 });
          }
          return { stable, trace };
        };
        const twin = run(false);
        const changed = run(true);
        // the same way and the same wetness in every frame; only the last one may show the roster
        expect(changed.trace.slice(0, -1)).toEqual(twin.trace.slice(0, -1));
        expect(changed.trace).toHaveLength(twin.trace.length);
        expect(changed.stable.horse(box)).not.toBeNull();
        expect(changed.stable.debugState().runPlaying).toBe(false);
        // after the run the roster counts again: the free box takes the horse away
        changed.stable.setRoster([]);
        expect(changed.stable.horse(box)).toBeNull();
      },
    );

    it('dries the coat as before when the roster changes meanwhile (A9)', () => {
      const run = (withRoster) => {
        const stable = buildH('high');
        const camera = lens();
        stable.setRoster(roster({}, [2]));
        stable.play('wash', 2);
        finish(stable, camera);
        const trace = [];
        for (let i = 0; i < 600; i += 1) {
          stable.update(1 / 60, camera);
          if (withRoster && i % 100 === 50) {
            stable.setRoster(roster({ open: i % 200 === 50 ? ['hunger'] : ['sweaty'] }, [2]));
          }
          trace.push(stable.debugState().horses[2].wet);
        }
        return trace;
      };
      const twin = run(false);
      expect(twin[0]).toBeGreaterThan(0);
      expect(twin.at(-1)).toBeLessThan(twin[0]);
      expect(run(true)).toEqual(twin);
    });

    it('shows a veil in a cut of the wash and nothing outside it (no program of its own)', () => {
      const stable = buildH('high');
      const camera = lens();
      stable.setRoster(roster({}, [1]));
      stable.setFocus(1, 'close', { immediate: true });
      const veil = stable.scene.getObjectByName('stable-veil');
      expect(veil.visible).toBe(false);
      expect(veil.material.depthTest).toBe(false);
      const shadow = stable.scene.getObjectByName('stable-horse-shadow');
      expect(veil.material.vertexColors).toBe(shadow.material.vertexColors);
      expect(veil.material.transparent).toBe(shadow.material.transparent);
      stable.play('wash', 1);
      let seen = 0;
      let full = 0;
      for (let i = 0; i < 1200 && stable.debugState().runPlaying; i += 1) {
        stable.update(1 / 60, camera);
        const cover = stable.debugState().run?.veil ?? 0;
        expect(veil.visible, `frame ${i}`).toBe(cover > 0);
        if (cover > 0) {
          seen += 1;
          const alpha = veil.geometry.attributes.color.getW(0);
          expect(alpha).toBeCloseTo(cover, 6);
          // in front of the camera, behind the near plane + 0.05 m
          const m = new THREE.Matrix4();
          veil.getMatrixAt(0, m);
          const place = new THREE.Vector3().setFromMatrixPosition(m);
          expect(place.distanceTo(camera.position)).toBeCloseTo(camera.near + 0.05, 6);
        }
        if (cover === 1) full += 1;
      }
      expect(seen).toBeGreaterThan(30);
      expect(full).toBeGreaterThan(0);
      expect(veil.visible).toBe(false);
    });

    it('reports the jet and the wetness of the wash in debugState and onJet', () => {
      const stable = buildH('high');
      const camera = lens();
      stable.setRoster(roster({}, [2]));
      const run = stable.play('wash', 2);
      const events = [];
      run.onJet((e) => events.push(e));
      let jetSeen = false;
      let wetAtJet = 0;
      for (let i = 0; i < 1200 && stable.debugState().runPlaying; i += 1) {
        stable.update(1 / 60, camera);
        const state = stable.debugState();
        if (state.run?.jet) {
          jetSeen = true;
          wetAtJet = Math.max(wetAtJet, state.horses[2].wet);
        }
      }
      expect(jetSeen).toBe(true);
      expect(events).toEqual(['start', 'end']);
      expect(wetAtJet).toBeGreaterThan(0);
      expect(stable.debugState().horses[2].wet).toBeCloseTo(1, 6);
      tick(stable, camera, 30);
      expect(stable.debugState().horses[2].wet).toBe(0);
    });

    it('leads the horse through the yard in the move-in: leader, rope, halter, other horses away (STA-028)', async () => {
      const stable = buildH('high');
      const camera = lens();
      stable.setRoster(roster({}, [1, 2, 3]));
      expect(stable.debugState().leader).toBeNull();
      const run = stable.play('moveIn', 2, { appearance: LOOK });
      const seen = { leader: false, rope: false, outdoors: false, alone: false, halter: 0 };
      for (let i = 0; i < 3000 && stable.debugState().runPlaying; i += 1) {
        stable.update(1 / 60, camera);
        const state = stable.debugState();
        if (state.leader) seen.leader = true;
        if (mesh(stable, 'stable-rope').visible) {
          seen.rope = true;
          // the points where the halter ring and the hand are (the smoke test looks for the colours there)
          expect(Number.isFinite(state.lead.ring.y) && Number.isFinite(state.lead.hand.y)).toBe(
            true,
          );
        } else expect(state.lead).toBeNull();
        if (state.camera.outdoors) {
          seen.outdoors = true;
          if (!stable.horse(1).object.visible && stable.horse(2).object.visible) seen.alone = true;
        }
        seen.halter = Math.max(seen.halter, state.horses[2].halter);
      }
      await expect(run.done).resolves.toEqual({ cancelled: false });
      expect(seen).toEqual({ leader: true, rope: true, outdoors: true, alone: true, halter: 1 });
      // she walks on out of the picture after the run, then she is gone
      for (let i = 0; i < 300 && stable.debugState().leader; i += 1) stable.update(1 / 60, camera);
      const after = stable.debugState();
      expect(after.leader).toBeNull();
      expect(after.horses[2].halter).toBe(0);
      expect(mesh(stable, 'stable-rope').visible).toBe(false);
      expect(stable.horse(1).object.visible).toBe(true);
      stable.dispose();
    });

    it('ends her walk out at once when the view changes (STA-028, rule 38)', async () => {
      const stable = buildH('low');
      const camera = lens();
      stable.setRoster(roster({}, [1, 2, 3]));
      const run = stable.play('moveIn', 2, { appearance: LOOK });
      for (let i = 0; i < 3000 && stable.debugState().runPlaying; i += 1) {
        stable.update(1 / 60, camera);
      }
      await run.done;
      expect(stable.debugState().leader).not.toBeNull();
      stable.setFocus(5, 'aisle', { immediate: true });
      expect(stable.debugState().leader).toBeNull();
      stable.dispose();
    });

    it('puts leader, rope, halter and the other horses back when a led run is cancelled (STA-028)', async () => {
      const stable = buildH('low');
      const camera = lens();
      stable.setRoster(roster({}, [1, 2]));
      const run = stable.play('wash', 2);
      for (let i = 0; i < 3000 && !stable.debugState().leader; i += 1)
        stable.update(1 / 60, camera);
      expect(stable.debugState().leader).not.toBeNull();
      run.cancel();
      await expect(run.done).resolves.toEqual({ cancelled: true });
      stable.update(1 / 60, camera);
      expect(stable.debugState().leader).toBeNull();
      expect(mesh(stable, 'stable-rope').visible).toBe(false);
      expect(stable.horse(1).object.visible).toBe(true);
      expect(stable.debugState().horses[2].halter).toBe(0);
      stable.dispose();
    });

    it('moves a new horse in at the entrance and ends it in the box (P1, P2, P3)', async () => {
      const stable = buildH('high');
      const camera = lens();
      stable.setRoster(roster({}, [1, 2, 3, 4, 5, 6, 7])); // no horse in box 8
      expect(stable.horse(8)).toBeNull();
      stable.setFocus(8, 'aisle', { immediate: true });
      const look = { size: 'pony', coat: 'dun', marking: 'blaze' };
      const run = stable.play('moveIn', 8, { appearance: look });
      expect(stable.horse(8).size).toBe('pony');
      expect(origin(stable, 8).x).toBeCloseTo(-0.5, 6);
      expect(stable.boxInfo(8).door).toBe(true);
      finish(stable, camera, 60);
      await expect(run.done).resolves.toEqual({ cancelled: false });
      const place = horsePlace(8, 'pony');
      expect(origin(stable, 8).x).toBeCloseTo(place.x, 6);
      expect(origin(stable, 8).z).toBeCloseTo(place.z, 6);
      stable.setRoster(roster({ size: 'pony', coat: 'dun', marking: 'blaze' }, HORSE_BOXES));
      expect(origin(stable, 8).x).toBeCloseTo(place.x, 6);
      expect(stable.debugState().boxes[8]).toMatchObject({ hay: true, water: true });
      expect(objects(stable).filter((o) => o.visible).length).toBeGreaterThan(0);
    });

    it('takes over the horse that the roster has in the box (P4)', () => {
      const stable = buildH('high');
      const camera = lens();
      stable.setRoster(roster({}, [8]));
      const before = stable.horse(8);
      stable.play('moveIn', 8, { appearance: LOOK });
      expect(stable.horse(8)).toBe(before);
      expect(stable.boxInfo(8).door).toBe(true);
      // from the start it stands at the entrance of the aisle, not in the box
      const start = sampleWalk(moveInPlan(8, 'horse'), 0);
      expect(origin(stable, 8).x).toBeCloseTo(start.x, 6);
      expect(origin(stable, 8).z).toBeCloseTo(start.z, 6);
      const expected = () => Object.keys(stable.debugState().horses);
      expect(objects(stable)).toHaveLength(1);
      for (let i = 0; i < 1500 && stable.debugState().runPlaying; i += 1) {
        stable.update(1 / 60, camera);
        if (i === 100) stable.setRoster(roster({}, [8])); // the roster names the box meanwhile
        expect(objects(stable), `frame ${i}`).toHaveLength(1);
        expect(expected()).toEqual(['8']);
      }
      stable.setRoster(roster({}, [8]));
      expect(objects(stable)).toHaveLength(1);
      expect(stable.horse(8)).toBe(before);
    });

    it('shows a horse that is moved in only with play, not with the roster (P4)', () => {
      const stable = buildH('high');
      stable.setRoster(roster({}, [1]));
      expect(stable.horse(8)).toBeNull();
      const count = () => stable.debugState().horses;
      expect(Object.keys(count())).toEqual(['1']);
      stable.play('moveIn', 8, { appearance: LOOK });
      expect(Object.keys(count())).toEqual(['1', '8']);
    });

    it('refuses a moveIn without a look and changes nothing (P2)', () => {
      const stable = buildH('high');
      stable.setRoster(roster({}, [1]));
      const before = JSON.stringify(stable.debugState());
      expect(() => stable.play('moveIn', 8)).toThrow();
      expect(() =>
        stable.play('moveIn', 8, { appearance: { size: 'horse', coat: 'x', marking: 'star' } }),
      ).toThrow();
      expect(JSON.stringify(stable.debugState())).toBe(before);
      expect(stable.horse(8)).toBeNull();
    });

    it('cancel ends the run on the spot: horse at its place, door closed, camera on its goal (A4, A11)', async () => {
      const stable = buildH('high');
      const camera = lens();
      stable.setRoster(roster({}, [3]));
      stable.setFocus(3, 'close', { immediate: true });
      const run = stable.play('wash', 3);
      tick(stable, camera, 6);
      run.cancel();
      const place = horsePlace(3, 'horse');
      expect(origin(stable, 3).x).toBeCloseTo(place.x, 6);
      expect(origin(stable, 3).z).toBeCloseTo(place.z, 6);
      expect(stable.boxInfo(3).door).toBe(false);
      expect(stable.debugState().run).toBeNull();
      await expect(run.done).resolves.toEqual({ cancelled: true });
      stable.update(1 / 60, camera);
      expect(near(at(camera), closeShot(STABLE_LAYOUT, 3, 'horse', undefined).position, 1)).toBe(
        true,
      );
      const veil = stable.scene.getObjectByName('stable-veil');
      expect(veil.visible).toBe(false);
    });

    it('ends a run as cancelled on a lost context, an eviction and dispose', async () => {
      for (const how of ['restoreAfterContextLoss', 'evictGpu', 'dispose']) {
        const stable = buildH('high');
        const camera = lens();
        stable.setRoster(roster({}, [3]));
        const run = stable.play('dryWalk', 3);
        tick(stable, camera, 3);
        stable[how]();
        await expect(run.done, how).resolves.toEqual({ cancelled: true });
        if (how !== 'dispose') {
          expect(stable.debugState().run, how).toBeNull();
          const place = horsePlace(3, 'horse');
          expect(origin(stable, 3).x, how).toBeCloseTo(place.x, 6);
        }
      }
    });

    it('shows a wet coat dry when the same scene is opened again after leaving (A8)', () => {
      const stable = buildH('high');
      const camera = lens();
      stable.setRoster(roster({}, [2]));
      stable.play('wash', 2);
      finish(stable, camera);
      expect(stable.debugState().horses[2].wet).toBeGreaterThan(0.9);
      stable.evictGpu();
      stable.setRoster(roster({}, [2]));
      stable.update(1 / 60, camera);
      expect(stable.debugState().horses[2].wet).toBe(0);
    });

    it('keeps a wet coat when only the context is lost', () => {
      const stable = buildH('high');
      const camera = lens();
      stable.setRoster(roster({}, [2]));
      stable.play('wash', 2);
      finish(stable, camera);
      stable.restoreAfterContextLoss();
      expect(stable.debugState().horses[2].wet).toBeGreaterThan(0.9);
    });

    it('starts a new scene dry (A8)', () => {
      const first = buildH('high');
      const camera = lens();
      first.setRoster(roster({}, [2]));
      first.play('wash', 2);
      finish(first, camera);
      expect(first.debugState().horses[2].wet).toBeGreaterThan(0.9);
      first.dispose();
      const second = buildH('high');
      second.setRoster(roster({}, [2]));
      expect(second.debugState().horses[2].wet).toBe(0);
    });

    it('keeps the saddling as it was: setFocus moves the camera meanwhile', () => {
      const stable = buildH('high');
      stable.setRoster(roster({}, [3, 4]));
      stable.play('saddleUp', 3);
      stable.setFocus(4, 'aisle');
      expect(stable.debugState().cameraMoving).toBe(true);
    });
  });

  describe('debugState (T2)', () => {
    it('follows the picture also when gear and hoof are set directly on the horse', () => {
      const stable = buildH('high');
      stable.setRoster(roster({ blanket: true }, [2]));
      expect(stable.debugState()).toMatchObject({
        cameraMoving: false,
        runPlaying: false,
        horses: { 2: { saddled: false, blanketVisible: true, wet: 0, hoof: null } },
      });
      stable.horse(2).setTack(1);
      stable.horse(2).setCare({ hoof: 'hoofHL' });
      expect(stable.debugState().horses[2]).toEqual({
        saddled: true,
        blanketVisible: false,
        wet: 0,
        hoof: 'hoofHL',
        dirt: 0,
        sweat: 0,
        halter: 0,
        size: 'horse',
        tier: expect.any(String),
      });
      expect(Object.keys(stable.debugState().boxes)).toHaveLength(8);
      expect(stable.debugState().assets).toBeDefined();
    });
  });

  describe('anchors and project (T1)', () => {
    it('has anchors in every box, mouth and pet only with a horse', () => {
      const stable = buildH('high');
      stable.setRoster(roster({}, [2]));
      const free = stable.anchors(3);
      expect(free.mouth).toBeNull();
      expect(free.pet).toBeNull();
      for (const key of ['sign', 'door', 'manger', 'trough', 'bedding', 'closeTarget']) {
        expect(Number.isFinite(free[key].x + free[key].y + free[key].z), key).toBe(true);
      }
      const l = boxLayout(3);
      expect(free.manger).toEqual({
        x: l.manger.center.x,
        y: l.manger.center.y,
        z: l.manger.center.z,
      });
      const a = stable.anchors(2);
      expect(a.mouth).not.toBeNull();
      expect(a.pet).not.toBeNull();
      expect(a.pet.z).toBeGreaterThan(horsePlace(2, 'horse').z);
      expect(a.door.x).toBeCloseTo(boxLayout(2).door.closedX, 6);
      expect(a.bedding.y).toBeCloseTo(0.12, 6);
    });

    it('moves the door anchor with the door and the bedding anchor with the bedding', () => {
      const stable = buildH('low');
      stable.setDoor(2, true);
      expect(stable.anchors(2).door.x).toBeCloseTo(boxLayout(2).door.openX, 6);
      stable.setBoxState(2, 'mucked');
      expect(stable.anchors(2).bedding.y).toBeCloseTo(0.03, 6);
    });

    it('projects onto the screen with the camera of the last update', () => {
      const stable = buildH('low');
      const camera = lens();
      expect(stable.project({ x: 1, y: 1, z: 1 })).toEqual({
        x: Number.NaN,
        y: Number.NaN,
        visible: false,
      });
      stable.setRoster(roster({}, [2]));
      stable.setFocus(2, 'aisle', { immediate: true });
      stable.update(1 / 60, camera);
      const door = stable.project(stable.anchors(2).door);
      expect(door.visible).toBe(true);
      expect(door.x).toBeCloseTo(640, 0);
      expect(door.y).toBeGreaterThan(0);
      expect(door.y).toBeLessThan(800);
      expect(stable.project({ x: 1000, y: 1, z: 1 }).visible).toBe(false);
      expect(stable.project({ x: 8.8, y: 1, z: 20 }).visible).toBe(false);
      stable.setFocus(5, 'aisle', { immediate: true });
      stable.update(1 / 60, camera);
      expect(stable.project(stable.anchors(2).door).visible).toBe(false);
      expect(stable.project(stable.anchors(5).door).visible).toBe(true);
    });

    it('follows the horse: the mouth moves when the head moves', () => {
      const stable = buildH('high');
      const camera = lens();
      stable.setRoster(roster({}, [2]));
      stable.setFocus(2, 'aisle', { immediate: true });
      stable.update(1 / 60, camera);
      const before = stable.project(stable.anchors(2).mouth);
      stable.horse(2).bones.neck2.rotation.x += 0.3;
      stable.horse(2).object.updateMatrixWorld(true);
      const after = stable.project(stable.anchors(2).mouth);
      expect(Math.hypot(after.x - before.x, after.y - before.y)).toBeGreaterThan(1);
    });
  });

  describe('loss of the 3D picture (P5, K9)', () => {
    const snapshotOf = (stable) => ({
      debug: JSON.stringify(stable.debugState()),
      care: JSON.stringify(HORSE_BOXES.map((b) => stable.horse(b)?.careState() ?? null)),
      fronts: BOXES.map((b) => stable.boxInfo(b).front),
      shadows: [...mesh(stable, 'stable-horse-shadow').instanceMatrix.array].slice(0, 16 * 8),
      count: mesh(stable, 'stable-horse-shadow').count,
    });

    it('stands the same eight horses again without a new roster', () => {
      const stable = buildH('high');
      const camera = lens();
      const next = roster({ blanket: true }, HORSE_BOXES);
      next[1].horse.open = ['hunger', 'sweaty'];
      next[1].horse.spotDirt = { ...spotsOf(), croup: 0.7 };
      stable.setRoster(next);
      stable.setFocus(2, 'close', { immediate: true });
      stable.update(1 / 60, camera);
      stable.horse(2).setTack(0.8);
      stable.horse(3).setCare({ hoof: 'hoofFR' });
      const before = snapshotOf(stable);
      stable.evictGpu();
      stable.restoreAfterContextLoss();
      expect(snapshotOf(stable)).toEqual(before);
      expect(stable.horse(2).careState().head).toBe('manger');
      expect(stable.horse(3).careState().hoof).toBe('hoofFR');
      expect(stable.debugState().horses[2].saddled).toBe(true);
    });

    it('gives the tiers of the level that applies afterwards', () => {
      const stable = buildH('high');
      stable.setRoster(roster());
      stable.setFocus(4, 'aisle', { immediate: true });
      stable.evictGpu();
      stable.setQuality(QUALITY_PRESETS.medium);
      stable.restoreAfterContextLoss();
      for (const box of HORSE_BOXES)
        expect(stable.horse(box).tier).toBe(box === 4 ? 'full' : 'calm');
    });

    it('puts a glide in the aisle, in the close view and in the middle of a glide at its target (K9)', () => {
      for (const cases of [
        { mode: 'aisle', box: 3 },
        { mode: 'close', box: 3 },
      ]) {
        for (const step of [0, 0.1]) {
          const stable = buildH('low');
          const camera = lens();
          stable.setRoster(roster({}, [3, 4]));
          stable.setFocus(1, 'aisle', { immediate: true });
          stable.update(1 / 60, camera);
          stable.setFocus(cases.box, cases.mode);
          tick(stable, camera, step);
          const fronts = BOXES.map((b) => stable.boxInfo(b).front);
          stable.evictGpu();
          stable.restoreAfterContextLoss();
          expect(stable.debugState().cameraMoving).toBe(false);
          stable.update(1 / 60, camera);
          const target =
            cases.mode === 'aisle'
              ? aisleShot(STABLE_LAYOUT, cases.box)
              : closeShot(STABLE_LAYOUT, cases.box, 'horse', {
                  x: 0,
                  y: 0,
                  width: 1280,
                  height: 800,
                  viewWidth: 1280,
                  viewHeight: 800,
                });
          expect(near(at(camera), target.position, 1e-6)).toBe(true);
          expect(BOXES.map((b) => stable.boxInfo(b).front)).toEqual(fronts);
        }
      }
    });

    it('ends a running saddling at its target', async () => {
      const stable = buildH('high');
      stable.setRoster(roster({}, [2]));
      const run = stable.play('saddleUp', 2);
      stable.update(0.3);
      stable.restoreAfterContextLoss();
      expect(stable.debugState().runPlaying).toBe(false);
      expect(stable.horse(2).careState().tack).toBe(1);
      await expect(run.done).resolves.toEqual({ cancelled: false });
    });
  });

  describe('the shadow spots and the draw', () => {
    it('shows one spot per horse on every level and none in the empty stable', () => {
      for (const level of LEVELS) {
        const stable = buildH(level);
        expect(mesh(stable, 'stable-horse-shadow').visible).toBe(false);
        stable.setRoster(roster({}, [1, 5, 8]));
        stable.update(0.016);
        expect(mesh(stable, 'stable-horse-shadow').visible).toBe(true);
        expect(mesh(stable, 'stable-horse-shadow').count).toBe(3);
        stable.dispose();
      }
    });

    it('lets the horses draw nothing that casts a shadow and gives everything back on dispose', () => {
      const stable = buildH('high');
      stable.setRoster(roster());
      stable.scene.traverse((o) => {
        if (o.isMesh) expect(o.castShadow, o.name).toBe(false);
      });
      const disposed = [];
      for (const object of collectGpuObjects(stable.scene))
        object.addEventListener('dispose', () => disposed.push(object));
      stable.dispose();
      expect(disposed.length).toBeGreaterThan(10);
    });
  });
});

// --- box hits in the aisle and the ray of a screen point (STA-014a) -------------------------------

describe('box hits in the aisle (STA-014a)', () => {
  const L = STABLE_LAYOUT;
  const VIEWS = [TEST_RECTS[2], TEST_RECTS[5]];
  const p = (x, y, z) => ({ x, y, z });
  const spotsOf = () => Object.fromEntries(SPOTS.map((spot) => [spot, 0]));
  const horseView = (box, size) => ({
    box,
    size,
    coat: 'bay',
    marking: 'star',
    open: [],
    spotDirt: spotsOf(),
    boxState: 'clean',
    blanket: false,
  });
  // horses in 1, 3, 5, 7, ponies in 2, 6, free 4 and 8
  const ROSTER = [
    ...[1, 3, 5, 7].map((box) => ({ box, condition: null, horse: horseView(box, 'horse') })),
    ...[2, 6].map((box) => ({ box, condition: null, horse: horseView(box, 'pony') })),
  ];
  const buildRoster = (level = 'low', roster = ROSTER) => {
    const stable = createStableScene(
      { ...renderer(), getSize: (v) => v.set(1280, 800) },
      { quality: QUALITY_PRESETS[level], rng: createRng(STABLE_SEED) },
    );
    stable.setRoster(roster);
    return stable;
  };
  const toward = (from, to) => ({
    origin: from,
    direction: p(to.x - from.x, to.y - from.y, to.z - from.z),
  });
  const shot = (box) => aisleShot(L, box);
  const inView = (pose, w, view) => {
    const px = projectToView(pose, w, view);
    return !!px && px.x >= 0 && px.x <= view.viewWidth && px.y >= 0 && px.y <= view.viewHeight;
  };
  /** The box that the ray reaches through the plane z = 0.15 of the fronts, or null. */
  const reference = (ray) => {
    if (ray.direction.z >= 0) return null;
    const t = (0.15 - ray.origin.z) / ray.direction.z;
    const x = ray.origin.x + ray.direction.x * t;
    const y = ray.origin.y + ray.direction.y * t;
    for (const box of BOXES) {
      const v = boxVolume(box);
      if (x >= v.min.x && x < v.max.x && y >= v.min.y && y <= v.max.y) return box;
    }
    return null;
  };
  /**
   * The shots that see the point `w` of box `box` through the front of that box: its own and,
   * where the line of sight crosses the front plane inside this box, the neighbours (a point
   * behind the partition is hidden by the front of the neighbour box and hits that one).
   */
  const seeing = (box, w) =>
    [box - 1, box, box + 1].filter((from) => {
      if (from < 1 || from > 8) return false;
      const pose = shot(from);
      return inView(pose, w, VIEWS[0]) && reference(toward(pose.position, w)) === box;
    });
  const hitBox = (stable, ray) => {
    const hit = stable.pick(ray, 'box');
    return hit === null ? null : hit.box;
  };

  it('answers the box filter with { kind, box } or null, the filters of STA-014b with null', () => {
    const stable = buildRoster();
    const c = boxLayout(3).center.x;
    expect(stable.pick(toward(p(c, 1.6, 3.6), p(c, 1.2, 0)), 'box')).toEqual({
      kind: 'box',
      box: 3,
    });
    expect(stable.pick(toward(p(c, 1.6, 3.6), p(c, 0, 1)), 'box')).toBeNull();
    for (const filter of ['spot', 'pet', 'horse', 'mouth', 'trough', 'bedding']) {
      expect(stable.pick(toward(p(c, 1.6, 3.6), p(c, 1.2, 0)), filter), filter).toBeNull();
    }
    for (const bad of ['boxes', 'Box', '', undefined, null, 3]) {
      expect(() => stable.pick(toward(p(c, 1.6, 3.6), p(c, 1.2, 0)), bad)).toThrow(/filter/i);
    }
  });

  it('accepts a THREE.Ray', () => {
    const stable = buildRoster();
    const c = boxLayout(5).center.x;
    const ray = new THREE.Ray(new THREE.Vector3(c, 1.6, 3.6), new THREE.Vector3(0, -0.1, -1));
    expect(hitBox(stable, ray)).toBe(5);
  });

  describe('V1: exactly this box, occupied or free, also a neighbour half in the picture', () => {
    it('hits the box at the middle of its plates, its door and its bars', () => {
      const stable = buildRoster();
      for (const box of BOXES) {
        const l = boxLayout(box);
        const spots = [
          ...l.front.plates.map((pl) => p((pl.x0 + pl.x1) / 2, 0.6, 0.03)),
          ...l.front.plates.map((pl) => p((pl.x0 + pl.x1) / 2, 1.7, 0.03)),
          p(l.door.closedX, 1.0, 0.09),
          p(l.door.closedX, 1.7, 0.09),
        ];
        for (const w of spots) {
          expect(hitBox(stable, toward(shot(box).position, w)), `box ${box} ${w.x}`).toBe(box);
        }
      }
    });

    it('hits the neighbour at 8 px from the edge of the picture, none beyond the row', () => {
      const stable = buildRoster();
      for (const view of VIEWS) {
        for (const box of BOXES) {
          const pose = shot(box);
          const y = view.viewHeight / 2;
          const left = hitBox(stable, rayThroughPixel(pose, view, 8, y));
          const right = hitBox(stable, rayThroughPixel(pose, view, view.viewWidth - 8, y));
          expect(left, `box ${box} left`).toBe(box > 1 ? box - 1 : null);
          expect(right, `box ${box} right`).toBe(box < 8 ? box + 1 : null);
        }
      }
    });
  });

  describe('V2: the horse or pony in a box is a hit on this box', () => {
    it('hits the box at mouth, pet spot and body, from its own shot and the neighbours', () => {
      const stable = buildRoster();
      let neighbours = 0;
      for (const { box, horse } of ROSTER) {
        const place = horsePlace(box, horse.size);
        const body = p(place.x + 0.7, horse.size === 'pony' ? 1.25 : 1.3, place.z);
        const anchors = stable.anchors(box);
        for (const w of [anchors.mouth, anchors.pet, body]) {
          const froms = seeing(box, w);
          expect(froms).toContain(box);
          neighbours += froms.length - 1;
          for (const from of froms) {
            const ray = toward(shot(from).position, w);
            expect(hitBox(stable, ray), `box ${box} from ${from}`).toBe(box);
          }
        }
      }
      expect(neighbours).toBeGreaterThan(0);
    });
  });

  describe('V3: the place of the sign is a hit on its box', () => {
    it('hits the box at the sign, from its own shot and the neighbours', () => {
      const stable = buildRoster();
      let neighbours = 0;
      for (const box of BOXES) {
        const w = stable.anchors(box).sign;
        const froms = seeing(box, w);
        expect(froms).toContain(box);
        neighbours += froms.length - 1;
        for (const from of froms) {
          expect(hitBox(stable, toward(shot(from).position, w)), `box ${box} from ${from}`).toBe(
            box,
          );
        }
      }
      expect(neighbours).toBeGreaterThan(0);
    });
  });

  describe('V4: floor, roof and wash bay are no hit', () => {
    it('hits nothing on the floor of the aisle, the roof and in the wash bay', () => {
      const stable = buildRoster();
      const cx = boxLayout(8).center.x;
      const targets = [
        p(cx, 0, 1.0),
        p(cx, 0, 3.0),
        p(cx, 3.6, 2.0),
        p(cx, 3.6, -1.5),
        p(29.3, 0, 1.0),
        p(29.3, 1.5, 0),
      ];
      for (const w of targets) {
        expect(stable.pick(toward(shot(8).position, w), 'box'), `${w.x} ${w.y} ${w.z}`).toBeNull();
      }
    });
  });

  describe('V5: board, halter, hook and bolt of the front are a hit on their box', () => {
    // the bolt of the door (props.js, createFrontSet): x from -width/2 + 0.12 to + 0.42 of the
    // closed door, y 1.095 .. 1.125, z from door.z1 to door.z1 + 0.035
    const bolt = (box) => {
      const l = boxLayout(box);
      return p(l.door.closedX - l.door.width / 2 + 0.27, 1.11, l.door.z1 + 0.0175);
    };
    const middle = (part, x0) =>
      p(
        (part.min.x + part.max.x) / 2 + x0,
        (part.min.y + part.max.y) / 2,
        (part.min.z + part.max.z) / 2,
      );

    it('hits the box at every part of the front decoration and at the bolt', () => {
      const stable = buildRoster();
      let neighbours = 0;
      for (const box of BOXES) {
        const x0 = boxLayout(box).x0;
        const spots = [...frontDecorParts().map((part) => middle(part, x0)), bolt(box)];
        for (const w of spots) {
          const froms = seeing(box, w);
          expect(froms).toContain(box);
          neighbours += froms.length - 1;
          for (const from of froms) {
            const ray = toward(shot(from).position, w);
            expect(hitBox(stable, ray), `box ${box} from ${from}`).toBe(box);
          }
        }
      }
      expect(neighbours).toBeGreaterThan(0);
    });
  });

  describe('V6: the decoration has no effect of its own', () => {
    it('gives null or the reference box at the middle of every decoration part', () => {
      for (const level of LEVELS) {
        const stable = buildRoster(level);
        let checked = 0;
        for (const part of decorParts(level)) {
          const w = p(
            (part.min.x + part.max.x) / 2,
            (part.min.y + part.max.y) / 2,
            (part.min.z + part.max.z) / 2,
          );
          for (const box of BOXES) {
            const pose = shot(box);
            if (!inView(pose, w, VIEWS[0])) continue;
            const ray = toward(pose.position, w);
            const hit = stable.pick(ray, 'box');
            expect(hit === null || hit.kind === 'box', `${level} ${part.name}`).toBe(true);
            expect(hit === null ? null : hit.box, `${level} ${part.name} from ${box}`).toBe(
              reference(ray),
            );
            checked += 1;
          }
        }
        expect(checked, level).toBeGreaterThan(100);
      }
    });

    it('gives the same hits on every level and with other horses, on a grid of pixels', () => {
      const other = [1, 2, 3, 4, 5, 6, 7, 8].map((box) => ({
        box,
        condition: null,
        horse: horseView(box, box % 2 ? 'pony' : 'horse'),
      }));
      const grid = (stable) => {
        const out = [];
        for (const box of BOXES) {
          for (let i = 0; i < 24; i += 1) {
            for (let j = 0; j < 16; j += 1) {
              const view = TEST_RECTS[2];
              const ray = rayThroughPixel(
                shot(box),
                view,
                ((i + 0.5) * view.viewWidth) / 24,
                ((j + 0.5) * view.viewHeight) / 16,
              );
              out.push(hitBox(stable, ray));
            }
          }
        }
        return out;
      };
      const base = grid(buildRoster('low'));
      expect(base.some((b) => b !== null)).toBe(true);
      expect(base.some((b) => b === null)).toBe(true);
      expect(grid(buildRoster('medium'))).toEqual(base);
      expect(grid(buildRoster('high'))).toEqual(base);
      expect(grid(buildRoster('high', other))).toEqual(base);
      expect(grid(buildRoster('low', []))).toEqual(base);
    });
  });

  describe('the volume holds the front', () => {
    const RAIL_OVERHANG = 0.13;
    it('holds every instance of the front meshes with its door closed, on every level', () => {
      for (const level of LEVELS) {
        const stable = buildRoster(level);
        stable.scene.updateMatrixWorld(true);
        let seen = 0;
        for (const name of [
          'stable-front-wood',
          'stable-door',
          'stable-bars',
          'stable-rails',
          'stable-front-decor',
        ]) {
          const m = mesh(stable, name);
          for (let i = 0; i < m.count; i += 1) {
            if (isNull(m, i)) continue;
            const b = instanceBox(m, i);
            const centre = (b.min.x + b.max.x) / 2;
            const box = BOXES.find(
              (k) => centre >= boxVolume(k).min.x && centre < boxVolume(k).max.x,
            );
            expect(box, `${level} ${name} ${i}`).toBeDefined();
            const v = boxVolume(box);
            const at = `${level} ${name} ${i} in box ${box}`;
            expect(b.min.x, at).toBeGreaterThanOrEqual(v.min.x - 1e-5);
            // the running rail reaches over the partition by the travel of the door (0.13 m, a sliver
            // at the top; a tap on it hits the neighbour, behind box 8 nothing)
            const overhang = name === 'stable-rails' ? RAIL_OVERHANG : 0;
            expect(b.max.x, at).toBeLessThanOrEqual(v.max.x + overhang + 1e-5);
            expect(b.min.y, at).toBeGreaterThanOrEqual(v.min.y - 1e-5);
            expect(b.max.y, at).toBeLessThanOrEqual(v.max.y + 1e-5);
            expect(b.min.z, at).toBeGreaterThanOrEqual(v.min.z - 1e-5);
            expect(b.max.z, at).toBeLessThanOrEqual(v.max.z + 1e-5);
            seen += 1;
          }
        }
        expect(seen, level).toBeGreaterThan(100);
      }
    });
  });

  describe('rayAt', () => {
    const lens = () => new THREE.PerspectiveCamera(58, 1280 / 800, 0.1, 900);
    const distanceToRay = (ray, w) => {
      const d = p(w.x - ray.origin.x, w.y - ray.origin.y, w.z - ray.origin.z);
      const along = d.x * ray.direction.x + d.y * ray.direction.y + d.z * ray.direction.z;
      return Math.hypot(
        d.x - along * ray.direction.x,
        d.y - along * ray.direction.y,
        d.z - along * ray.direction.z,
      );
    };

    it('is null before the first update', () => {
      expect(buildRoster().rayAt(100, 100)).toBeNull();
    });

    it('goes through a point that project() puts at the pixel, with a unit direction', () => {
      const stable = buildRoster();
      const camera = lens();
      stable.setFocus(3, 'aisle', { immediate: true });
      stable.update(0.016, camera);
      for (const w of [p(8.5, 1.2, 0), p(7.3, 0.5, -1), p(10, 2, 0.1), p(9, 1.4, -2.3)]) {
        const px = stable.project(w);
        expect(px.visible).toBe(true);
        const ray = stable.rayAt(px.x, px.y);
        expect(Math.hypot(ray.direction.x, ray.direction.y, ray.direction.z)).toBeCloseTo(1, 9);
        expect(distanceToRay(ray, w)).toBeLessThan(1e-4);
      }
    });

    it('starts at the camera and serves pick: the middle of the picture hits the shown box', () => {
      const stable = buildRoster();
      const camera = lens();
      stable.setFocus(5, 'aisle', { immediate: true });
      stable.update(0.016, camera);
      const ray = stable.rayAt(640, 400);
      expect(ray.origin).toEqual({
        x: camera.position.x,
        y: camera.position.y,
        z: camera.position.z,
      });
      expect(stable.pick(ray, 'box')).toEqual({ kind: 'box', box: 5 });
    });

    it('uses the size of the renderer', () => {
      const stable = createStableScene(
        { ...renderer(), getSize: (v) => v.set(568, 320) },
        { quality: QUALITY_PRESETS.low, rng: createRng(STABLE_SEED) },
      );
      const camera = new THREE.PerspectiveCamera(58, 568 / 320, 0.1, 900);
      stable.setFocus(2, 'aisle', { immediate: true });
      stable.update(0.016, camera);
      const w = p(5.5, 1, 0);
      const px = stable.project(w);
      expect(distanceToRay(stable.rayAt(px.x, px.y), w)).toBeLessThan(1e-4);
    });
  });
});

// --- hits at the horse in the close view (STA-014b) ----------------------------------------------
// The answers of the volumes themselves (all filters, H1 to H16) are tested in hit-volumes.test.js.

describe('hits at the horse (STA-014b)', () => {
  const rect = TEST_RECTS[2];
  const FILTERS = ['spot', 'pet', 'horse', 'mouth', 'trough', 'bedding'];
  const spotsOf = () => Object.fromEntries(SPOTS.map((spot) => [spot, 0]));
  const horseView = (box, size) => ({
    box,
    size,
    coat: 'bay',
    marking: 'star',
    open: [],
    spotDirt: spotsOf(),
    boxState: 'clean',
    blanket: false,
  });
  const ROSTER = [
    { box: 1, condition: null, horse: horseView(1, 'horse') },
    { box: 2, condition: null, horse: horseView(2, 'pony') },
  ];
  const lens = () => new THREE.PerspectiveCamera(58, 568 / 320, 0.1, 900);
  const build568 = () => {
    const stable = createStableScene(
      { ...renderer(), getSize: (v) => v.set(568, 320) },
      { quality: QUALITY_PRESETS.low, rng: createRng(STABLE_SEED) },
    );
    stable.setRoster(ROSTER);
    return stable;
  };
  const close = (stable, box) => {
    stable.setFocus(box, 'close', { viewRect: rect, immediate: true });
    stable.update(0, lens());
  };
  const through = (stable, point) => {
    const px = stable.project(point);
    return stable.rayAt(px.x, px.y);
  };

  it('answers the six filters with null in the aisle and before the first setFocus', () => {
    const stable = build568();
    stable.update(0, lens());
    const pet = stable.anchors(1).pet;
    for (const filter of FILTERS) {
      expect(stable.pick(through(stable, pet), filter, { box: undefined }), filter).toBeNull();
    }
    stable.setFocus(1, 'aisle', { immediate: true });
    stable.update(0, lens());
    for (const filter of FILTERS) {
      expect(stable.pick(through(stable, pet), filter), filter).toBeNull();
    }
  });

  it('answers with the box of the close view, { kind, spot, box, point }', () => {
    const stable = build568();
    close(stable, 1);
    const anchors = stable.anchors(1);
    const hit = stable.pick(through(stable, anchors.pet), 'pet');
    expect(hit).toMatchObject({ kind: 'pet', spot: 'neckShoulder', box: 1 });
    expect(Object.keys(hit.point).sort()).toEqual(['x', 'y', 'z']);
    expect(stable.pick(through(stable, anchors.mouth), 'mouth')).toMatchObject({
      kind: 'mouth',
      spot: null,
      box: 1,
    });
    expect(stable.pick(through(stable, anchors.trough), 'trough')).toMatchObject({
      kind: 'trough',
      box: 1,
    });
    expect(stable.pick(through(stable, anchors.bedding), 'bedding')).toMatchObject({
      kind: 'bedding',
      box: 1,
    });
  });

  it('takes an explicit box as it is, also in the aisle and before the first setFocus', () => {
    const stable = build568();
    stable.update(0, lens());
    const ray = through(stable, stable.anchors(1).pet);
    expect(stable.pick(ray, 'pet')).toBeNull();
    expect(stable.pick(ray, 'pet', { box: 1 })).toMatchObject({ kind: 'pet', box: 1 });
    stable.setFocus(1, 'aisle', { immediate: true });
    stable.update(0, lens());
    expect(stable.pick(ray, 'pet')).toBeNull();
    expect(stable.pick(ray, 'pet', { box: 1 })).toMatchObject({ kind: 'pet', box: 1 });
  });

  it('takes the box of the option instead of the close view, and checks it', () => {
    const stable = build568();
    close(stable, 1);
    const ray = through(stable, stable.anchors(1).pet);
    expect(stable.pick(ray, 'pet', { box: 1 })).not.toBeNull();
    // the pony stands in box 2, far away from this ray
    expect(stable.pick(ray, 'horse', { box: 2 })).toBeNull();
    expect(() => stable.pick(ray, 'pet', { box: 9 })).toThrow(/box/i);
  });

  it('answers trough and bedding of a free box, and the horse filters with null', () => {
    const stable = build568();
    stable.update(0, lens());
    const l = boxLayout(4);
    stable.setFocus(1, 'close', { viewRect: rect, immediate: true });
    stable.update(0, lens());
    const aim = (point) => ({
      origin: { x: l.center.x, y: 1.5, z: 3 },
      direction: { x: point.x - l.center.x, y: point.y - 1.5, z: point.z - 3 },
    });
    expect(stable.pick(aim(stable.anchors(4).trough), 'trough', { box: 4 })).toMatchObject({
      kind: 'trough',
      box: 4,
    });
    expect(stable.pick(aim(stable.anchors(4).bedding), 'bedding', { box: 4 })).toMatchObject({
      kind: 'bedding',
      box: 4,
    });
    for (const filter of ['spot', 'pet', 'horse', 'mouth']) {
      expect(stable.pick(aim(stable.anchors(4).bedding), filter, { box: 4 }), filter).toBeNull();
    }
  });

  it('limits spot to the tool, and an unknown tool throws like an unknown filter', () => {
    const stable = build568();
    close(stable, 1);
    const ray = through(stable, stable.spotPoints(1).legFL);
    expect(stable.pick(ray, 'spot', { tool: 'dandy' })).toMatchObject({ spot: 'legFL' });
    expect(stable.pick(ray, 'spot', { tool: 'sponge' })).toBeNull();
    expect(stable.pick(ray, 'spot')).toMatchObject({ spot: 'legFL' });
    expect(() => stable.pick(ray, 'spot', { tool: 'whip' })).toThrow(/tool/i);
    stable.setFocus(1, 'aisle', { immediate: true });
    expect(() => stable.pick(ray, 'spot', { tool: 'whip' })).toThrow(/tool/i);
  });

  it('passes the open spots of the tool on: an open far leg behind the near one wins', () => {
    const stable = build568();
    close(stable, 1);
    let changed = 0;
    for (let y = 2; y < 320; y += 4) {
      for (let x = 2; x < 568; x += 4) {
        const ray = stable.rayAt(x, y);
        const plain = stable.pick(ray, 'spot', { box: 1, tool: 'dandy' });
        const allOpen = stable.pick(ray, 'spot', { box: 1, tool: 'dandy', open: TOOL_SPOTS.dandy });
        // with all spots open the near-core rule may move a pixel only within the front or the hind
        // limbs (the near leg keeps its core against the leg or hoof behind it); where the plain pick
        // is empty (a far hoof the tool does not brush) the pick without a tool names that hoof
        if ((allOpen?.spot ?? null) !== (plain?.spot ?? null)) {
          const pair = (s) => /^(?:leg|hoof)([FH])[LR]$/.exec(s ?? '')?.[1] ?? s ?? null;
          const before = plain ?? stable.pick(ray, 'spot', { box: 1 });
          expect(allOpen?.spot, `${x},${y}`).toMatch(/^leg[FH][LR]$/);
          expect(pair(allOpen?.spot), `${x},${y}`).toBe(pair(before?.spot));
        }
        const farOpen = stable.pick(ray, 'spot', { box: 1, tool: 'dandy', open: ['legFR'] });
        if (plain?.spot === 'legFL' && farOpen?.spot === 'legFR') changed += 1;
      }
    }
    expect(changed).toBeGreaterThanOrEqual(15); // the far leg takes over a real share of the near leg
  });

  it('keeps the box filter as it was, also in the close view', () => {
    const stable = build568();
    close(stable, 1);
    const c = boxLayout(1).center.x;
    const ray = { origin: { x: c, y: 1.6, z: 3.6 }, direction: { x: 0, y: -0.1, z: -1 } };
    expect(stable.pick(ray, 'box')).toEqual({ kind: 'box', box: 1 });
    expect(stable.pick(ray, 'box', { box: 5 })).toEqual({ kind: 'box', box: 1 });
  });

  it('answers null for all six filters while a run plays', () => {
    const stable = build568();
    close(stable, 1);
    const ray = through(stable, stable.anchors(1).pet);
    expect(stable.pick(ray, 'pet')).not.toBeNull();
    const run = stable.play('dryWalk', 1);
    stable.update(0.1, lens());
    for (const filter of FILTERS) expect(stable.pick(ray, filter), filter).toBeNull();
    run.cancel();
  });

  it('gives spotPoints for all 14 spots in a close view and nulls before the first update', () => {
    const stable = createStableScene(
      { ...renderer(), getSize: (v) => v.set(568, 320) },
      { quality: QUALITY_PRESETS.low, rng: createRng(STABLE_SEED) },
    );
    stable.setRoster(ROSTER);
    stable.setFocus(1, 'close', { viewRect: rect, immediate: true });
    const before = stable.spotPoints(1);
    expect(Object.keys(before).sort()).toEqual([...SPOTS].sort());
    expect(Object.values(before).every((v) => v === null)).toBe(true);
    stable.update(0, lens());
    const points = stable.spotPoints(1);
    expect(Object.values(points).every((v) => v !== null)).toBe(true);
    for (const spot of SPOTS) {
      expect(stable.pick(through(stable, points[spot]), 'spot', { box: 1 })).toMatchObject({
        spot,
      });
    }
  });

  it('gives null spotPoints for a free box and throws for a number that is no box', () => {
    const stable = build568();
    close(stable, 1);
    const free = stable.spotPoints(4);
    expect(Object.keys(free)).toHaveLength(14);
    expect(Object.values(free).every((v) => v === null)).toBe(true);
    expect(() => stable.spotPoints(0)).toThrow(/box/i);
  });

  it('keeps the points of a box in the free area of the view and not of a neighbour', () => {
    const stable = build568();
    close(stable, 1);
    for (const point of Object.values(stable.spotPoints(1))) {
      const px = stable.project(point);
      expect(px.visible).toBe(true);
      expect(px.x).toBeGreaterThanOrEqual(rect.x + 4);
      expect(px.x).toBeLessThanOrEqual(rect.x + rect.width - 4);
    }
  });
});

describe('the feeding place in the scene (STA-032b)', () => {
  const spots = Object.fromEntries(SPOTS.map((spot) => [spot, 0]));
  const horse = (box) => ({
    box,
    size: 'horse',
    coat: 'bay',
    marking: 'star',
    open: [],
    spotDirt: spots,
    boxState: 'clean',
    blanket: false,
  });
  const make = (extra = {}) => {
    const stable = createStableScene(
      { ...renderer(), getSize: (v) => v.set(1280, 800) },
      { quality: QUALITY_PRESETS.low, rng: createRng(STABLE_SEED), ...extra },
    );
    stable.setRoster([{ box: 1, condition: null, horse: horse(1) }]);
    return stable;
  };
  const meshes = (stable) => {
    const out = [];
    stable.scene.traverse((o) => {
      if (o.isMesh) out.push(o);
    });
    return out;
  };
  /** Plays the walk to the feeding place until it waits at the trough. */
  const toTrough = (stable) => {
    const run = stable.play('feedWalk', 1);
    for (let i = 0; i < 4000 && stable.debugState().run?.phase !== 'choice'; i += 1) {
      stable.update(0.05);
    }
    expect(stable.debugState().run.phase).toBe('choice');
    return run;
  };

  it('swaps only the geometry of the yard mesh for a portion: same meshes, same materials, the old geometry is freed', () => {
    const release = vi.fn();
    const stable = make({ release });
    const run = toTrough(stable); // the leader and the rope of the walk are in the scene by now
    const before = meshes(stable);
    const geometries = new Map(before.map((m) => [m, m.geometry]));
    const materials = new Map(before.map((m) => [m, m.material]));
    const yard = mesh(stable, 'stable-outdoor');
    const bare = yard.geometry;
    release.mockClear();

    run.choose('oats');
    const after = meshes(stable);
    expect(after).toEqual(before); // no mesh added or removed: no new draw call
    expect(mesh(stable, 'stable-outdoor')).toBe(yard);
    expect(yard.geometry).not.toBe(bare);
    expect(stable.debugState().portion).toBe('oats');
    expect(release).toHaveBeenCalledWith(bare);
    for (const m of after) {
      expect(m.material, m.name).toBe(materials.get(m)); // no new program
      if (m !== yard) expect(m.geometry, m.name).toBe(geometries.get(m));
    }

    // when the walk is over the trough is bare again and the geometry of the portion is freed
    const withPortion = yard.geometry;
    release.mockClear();
    run.cancel();
    expect(stable.debugState().portion).toBeNull();
    expect(release).toHaveBeenCalledWith(withPortion);
  });

  it('keeps the portion across a level change', () => {
    const stable = make();
    toTrough(stable).choose('muesli');
    stable.setQuality(QUALITY_PRESETS.medium);
    expect(stable.debugState().portion).toBe('muesli');
  });

  it('gives no hit for any filter on the trough, the roof or the posts of the yard', () => {
    const stable = make();
    const { x, trough, roof, postZ } = FEED_STAND;
    const aims = [
      [x, trough.rim - 0.1, trough.z],
      [x, roof.y0 + 0.05, (roof.z0 + roof.z1) / 2],
      [x + roof.halfWidth - 0.1, 1, postZ],
    ];
    for (const [ax, ay, az] of aims) {
      const ray = { origin: { x: ax, y: ay + 3, z: az }, direction: { x: 0, y: -1, z: 0 } };
      expect(stable.pick(ray, 'box'), 'box').toBeNull();
      for (const filter of PICK_FILTERS) {
        expect(stable.pick(ray, filter, { box: 1 }), filter).toBeNull();
      }
    }
  });
});

describe('the pasture in the scene (STA-033a)', () => {
  const spots = Object.fromEntries(SPOTS.map((spot) => [spot, 0]));
  const horse = (box) => ({
    box,
    size: box % 2 ? 'horse' : 'pony',
    coat: 'bay',
    marking: 'star',
    open: [],
    spotDirt: spots,
    boxState: 'clean',
    blanket: false,
  });
  const roster = (boxes) => boxes.map((box) => ({ box, condition: null, horse: horse(box) }));
  const entries = (boxes) =>
    boxes.map((box) => ({
      box,
      appearance: { size: horse(box).size, coat: 'bay', marking: 'star' },
      blanket: false,
    }));
  const ALL = [1, 2, 3, 4, 5, 6, 7, 8];
  const QUALITY_LEVELS = ['low', 'medium', 'high'];
  const make = (level = 'low') =>
    createStableScene(
      { ...renderer(), getSize: (v) => v.set(1280, 800) },
      { quality: QUALITY_PRESETS[level], rng: createRng(STABLE_SEED) },
    );
  const leaf = (stable, box) => {
    const { position } = mesh(stable, 'stable-pasture').geometry.attributes;
    const first = mesh(stable, 'stable-pasture').geometry.userData.leafFirst;
    const from = (first + (box - 1) * 36) * 3;
    return Array.from(position.array.slice(from, from + 36 * 3));
  };

  it('has the mesh of the pasture: one more draw call, always shown, unculled, no shadow', () => {
    const stable = make();
    const pasture = mesh(stable, 'stable-pasture');
    expect(pasture.isMesh).toBe(true);
    expect(pasture.visible).toBe(true);
    expect(pasture.frustumCulled).toBe(false);
    expect(pasture.castShadow).toBe(false);
    stable.dispose();
  });

  it('keeps every paddock door shut at the start and opens and shuts it like a door of the scene', () => {
    const stable = make();
    for (const box of ALL) expect(stable.boxInfo(box).pastureDoor).toBe(false);
    const shut = leaf(stable, 3);
    const others = leaf(stable, 4);
    stable.setPastureDoor(3, true);
    expect(stable.boxInfo(3).pastureDoor).toBe(true);
    expect(leaf(stable, 3)).not.toEqual(shut);
    expect(leaf(stable, 4)).toEqual(others);
    stable.setPastureDoor(3, false);
    expect(leaf(stable, 3)).toEqual(shut);
    expect(() => stable.setPastureDoor(9, true)).toThrow();
    stable.dispose();
  });

  it('runs the door with a transition: half open in the middle of it, open at its end', () => {
    const stable = make();
    const shut = leaf(stable, 2);
    stable.setPastureDoor(2, true, { animate: true });
    expect(leaf(stable, 2)).toEqual(shut);
    for (let t = 0; t < TRANSITION_S.door / 2; t += 0.05) stable.update(0.05);
    const half = leaf(stable, 2);
    expect(half).not.toEqual(shut);
    run(stable, TRANSITION_S.door);
    const open = leaf(stable, 2);
    expect(open).not.toEqual(half);
    expect(stable.boxInfo(2).pastureDoor).toBe(true);
    stable.dispose();
  });

  it('keeps the state of the doors over a change of the level', () => {
    const stable = make('low');
    stable.setPastureDoor(5, true);
    const open = leaf(stable, 5);
    stable.setQuality(QUALITY_PRESETS.high);
    expect(leaf(stable, 5)).toEqual(open);
    stable.dispose();
  });

  it('draws the horses on the pasture only from the yard and in the pasture view, not in the aisle (rule 44)', () => {
    const stable = make();
    stable.setRoster(roster([1, 2]));
    stable.setPastureHorses(entries([3, 4, 5]));
    stable.setFocus(1, 'aisle', { immediate: true });
    run(stable, 1);
    const info = () => stable.debugState().pasture;
    expect(info().horses.map((h) => h.box)).toEqual([3, 4, 5]);
    expect(info().shown).toBe(false);
    expect(stable.horse(1).object.visible).toBe(true);
    // the pasture view: the horses of the boxes are off, the horses on the pasture are on
    stable.setPastureView(true, { immediate: true });
    run(stable, 1);
    expect(info().view).toBe(true);
    expect(info().shown).toBe(true);
    expect(stable.horse(1).object.visible).toBe(false);
    expect(stable.horse(2).object.visible).toBe(false);
    // a view of the stable gives the boxes back and puts the pasture away again
    stable.setFocus(2, 'aisle', { immediate: true });
    run(stable, 1);
    expect(info().view).toBe(false);
    expect(info().shown).toBe(false);
    expect(stable.horse(1).object.visible).toBe(true);
    stable.dispose();
  });

  it('draws the pasture horses while the camera is outdoors (the led run in the yard)', () => {
    const stable = make();
    stable.setRoster(roster([1, 2]));
    stable.setPastureHorses(entries([5, 6, 7]));
    const run1 = stable.play('moveIn', 2, {
      appearance: { size: 'horse', coat: 'bay', marking: 'star' },
    });
    const seen = { outdoors: 0, shownOutdoors: 0, shownIndoors: 0 };
    for (let i = 0; i < 4000 && stable.debugState().runPlaying; i += 1) {
      stable.update(0.05);
      const state = stable.debugState();
      if (state.camera.outdoors) {
        seen.outdoors += 1;
        if (state.pasture.shown) seen.shownOutdoors += 1;
      } else if (state.pasture.shown) seen.shownIndoors += 1;
    }
    expect(seen.outdoors).toBeGreaterThan(10);
    expect(seen.shownOutdoors).toBe(seen.outdoors);
    expect(seen.shownIndoors).toBe(0);
    run1.cancel();
    stable.dispose();
  });

  /** The outdoor frames of a run: calls `onFrame(state)` after each update of the camera outdoors. */
  const outdoorFrames = (stable, onFrame) => {
    const camera = new THREE.PerspectiveCamera(58, 1280 / 800, 0.1, 900);
    let frames = 0;
    for (let i = 0; i < 6000 && stable.debugState().runPlaying; i += 1) {
      stable.update(0.05, camera);
      const state = stable.debugState();
      if (!state.camera.outdoors) continue;
      frames += 1;
      onFrame(state);
    }
    return frames;
  };
  const ledRun = (stable, kind) => {
    const appearance = { size: 'horse', coat: 'bay', marking: 'star' };
    if (kind === 'rideLead') {
      stable.play('saddleUp', 6, { bridle: false });
      stable.horse(6).setTack(1);
    }
    return stable.play(kind, 6, { appearance });
  };

  // frames of the led round (431 outdoors) with a horse of the pasture in the picture that was drawn, measured
  // before STA-033d (docs/specs/pferdestall/STA-033-koppel.md, appendix)
  const DRAWN_BASELINE = { low: 308, medium: 271, high: 274 };
  it.each(QUALITY_LEVELS)(
    'has horses of the pasture in the picture on the led round in the yard on %s (rule 44)',
    (level) => {
      const stable = make(level);
      stable.setRoster(roster([1, 2, 3, 4, 5, 6]));
      stable.setPastureHorses(entries([1, 2, 3, 4, 5, 7, 8]));
      const run1 = ledRun(stable, 'leadYard');
      const seen = { withHorse: 0, withDrawnHorse: 0 };
      const frames = outdoorFrames(stable, (state) => {
        const visible = state.pasture.horses.filter(
          (h) => stable.project({ x: h.x, y: 1.0, z: h.z }).visible,
        );
        if (visible.length > 0) seen.withHorse += 1;
        // the horses in the picture are drawn, not only left out to fit the budget
        if (visible.some((h) => h.drawn)) seen.withDrawnHorse += 1;
      });
      // measured: about two thirds of the frames of the round (frustum only, the building may cover them)
      expect(frames).toBeGreaterThan(100);
      expect(seen.withHorse / frames).toBeGreaterThan(0.3);
      expect(seen.withDrawnHorse / frames).toBeGreaterThan(0.3);
      // STA-033d must not take horses out of the picture: at least as many frames with a drawn horse of the
      // pasture as before it
      expect(seen.withDrawnHorse).toBeGreaterThanOrEqual(DRAWN_BASELINE[level]);
      run1.cancel();
      stable.dispose();
    },
    120_000,
  );

  // a horse in plain view does not pop on and off (hysteresis of the budget, pasture-horses.js `cull`): one
  // that is drawn is never dropped while it is in the picture; one that is in the picture but did not fit
  // the budget comes in at most MOST_APPEARING times per run, when room frees up (another horse leaves)
  const MOST_APPEARING = 2;
  it.each(QUALITY_LEVELS.flatMap((level) => ['leadYard', 'rideLead'].map((kind) => [level, kind])))(
    'does not switch a horse in the picture on and off on %s during %s',
    (level, kind) => {
      const stable = make(level);
      stable.setRoster(roster([1, 2, 3, 4, 5, 6]));
      stable.setPastureHorses(entries([1, 2, 3, 4, 5, 7, 8]));
      const run1 = ledRun(stable, kind);
      const last = new Map();
      const switches = { dropped: 0, appeared: 0 };
      const frames = outdoorFrames(stable, (state) => {
        for (const h of state.pasture.horses) {
          const inPicture = stable.project({ x: h.x, y: 1.0, z: h.z }).visible;
          const before = last.get(h.box);
          if (before?.inPicture && inPicture && before.drawn !== h.drawn) {
            switches[h.drawn ? 'appeared' : 'dropped'] += 1;
          }
          last.set(h.box, { inPicture, drawn: h.drawn });
        }
      });
      expect(frames).toBeGreaterThan(100);
      expect(switches.dropped).toBe(0);
      expect(switches.appeared).toBeLessThanOrEqual(MOST_APPEARING);
      run1.cancel();
      stable.dispose();
    },
    120_000,
  );

  it('shows no horse in the box of a horse that is on the pasture, and gives it back when it comes in', () => {
    const stable = make();
    stable.setRoster(roster([1, 2, 3]));
    run(stable, 0.5);
    expect(stable.horse(2)).not.toBeNull();
    stable.setPastureHorses(entries([2]));
    run(stable, 0.5);
    expect(stable.horse(2)).toBeNull();
    expect(stable.horse(1)).not.toBeNull();
    // a roster that comes later lists the horse again: its box still shows none
    stable.setRoster(roster([1, 2, 3]));
    expect(stable.horse(2)).toBeNull();
    stable.setPastureHorses([]);
    run(stable, 0.5);
    expect(stable.horse(2)).not.toBeNull();
    stable.dispose();
  });

  it('shows nothing of the pasture without a horse on it, also in the pasture view', () => {
    const stable = make();
    stable.setPastureView(true, { immediate: true });
    run(stable, 0.5);
    expect(stable.debugState().pasture).toEqual({
      view: true,
      shown: false,
      passes: [],
      horses: [],
    });
    stable.setPastureHorses(entries([1]));
    run(stable, 0.5);
    expect(stable.debugState().pasture.shown).toBe(true);
    stable.dispose();
  });

  it('puts the camera of the pasture view at the viewpoint, at once or with a glide', () => {
    const stable = make();
    const camera = new THREE.PerspectiveCamera(58, 1280 / 800, 0.1, 900);
    const wanted = pastureShot(STABLE_LAYOUT, {
      x: 0,
      y: 0,
      width: 1280,
      height: 800,
      viewWidth: 1280,
      viewHeight: 800,
    });
    stable.setPastureView(true, { immediate: true });
    stable.update(0.1, camera);
    expect(camera.position.x).toBeCloseTo(wanted.position.x, 6);
    expect(camera.position.y).toBeCloseTo(wanted.position.y, 6);
    expect(camera.position.z).toBeCloseTo(wanted.position.z, 6);
    stable.setFocus(1, 'aisle', { immediate: true });
    stable.update(0.1, camera);
    expect(camera.position.z).toBeGreaterThan(0);
    stable.setPastureView(true);
    expect(stable.debugState().cameraMoving).toBe(true);
    for (let i = 0; i < 200 && stable.debugState().cameraMoving; i += 1)
      stable.update(0.05, camera);
    expect(stable.debugState().cameraMoving).toBe(false);
    expect(camera.position.z).toBeCloseTo(wanted.position.z, 6);
    stable.dispose();
  });

  it('is not hit by a tap: no trough, shelter, fence or door of the pasture is a target', () => {
    const stable = make();
    stable.setRoster(roster(ALL));
    stable.setPastureView(true, { immediate: true });
    stable.update(0.1, new THREE.PerspectiveCamera(58, 1280 / 800, 0.1, 900));
    const t = PASTURE.trough;
    const door = boxLayout(3).pastureDoor;
    for (const to of [
      { x: t.x, y: 0.7, z: t.z },
      { x: (PASTURE.shelter.x0 + PASTURE.shelter.x1) / 2, y: 2, z: PASTURE.shelter.z1 },
      { x: (door.x0 + door.x1) / 2, y: 1.2, z: -3.6 },
    ]) {
      const from = stable.rayAt(640, 400).origin;
      const d = { x: to.x - from.x, y: to.y - from.y, z: to.z - from.z };
      const len = Math.hypot(d.x, d.y, d.z);
      const ray = { origin: from, direction: { x: d.x / len, y: d.y / len, z: d.z / len } };
      for (const filter of PICK_FILTERS) expect(stable.pick(ray, filter), filter).toBeNull();
    }
    stable.dispose();
  });

  // STA-033d (rule 42): the tufts of grass and the flowers are one mesh of their own that only the pasture view
  // draws; it shares the material of the pasture (no new shader program) and costs one draw call
  describe('the tufts and flowers of the pasture (STA-033d)', () => {
    const details = (stable) => mesh(stable, 'stable-pasture-details');

    it.each(QUALITY_LEVELS)(
      'draws them in the pasture view only, with the material of the pasture and one more draw call on %s',
      (level) => {
        const stable = make(level);
        expect(details(stable).isMesh).toBe(true);
        expect(details(stable).material).toBe(mesh(stable, 'stable-pasture').material);
        expect(details(stable).castShadow).toBe(false);
        expect(details(stable).visible).toBe(false);
        const callsOff = sceneStats(stable.scene).calls;
        stable.setPastureView(true, { immediate: true });
        run(stable, 0.3);
        expect(details(stable).visible).toBe(true);
        expect(sceneStats(stable.scene).calls - callsOff).toBe(1);
        // a view of the stable puts them away again
        stable.setFocus(1, 'aisle', { immediate: true });
        run(stable, 0.3);
        expect(details(stable).visible).toBe(false);
        expect(sceneStats(stable.scene).calls).toBe(callsOff);
        stable.dispose();
      },
    );

    it('does not draw them while the camera is outdoors (the led run in the yard, rule 44)', () => {
      const stable = make();
      stable.setRoster(roster([1, 2, 3, 4, 5, 6]));
      stable.setPastureHorses(entries([1, 2, 3, 4, 5, 7, 8]));
      const run1 = stable.play('leadYard', 6, {
        appearance: { size: 'horse', coat: 'bay', marking: 'star' },
      });
      let outdoors = 0;
      for (let i = 0; i < 4000 && stable.debugState().runPlaying; i += 1) {
        stable.update(0.05);
        if (stable.debugState().camera.outdoors) {
          outdoors += 1;
          expect(details(stable).visible).toBe(false);
        }
      }
      expect(outdoors).toBeGreaterThan(10);
      run1.cancel();
      stable.dispose();
    });

    it('has fewer tufts and flowers on low than on medium, and on medium at most as many as on high', () => {
      const triangles = QUALITY_LEVELS.map((level) => {
        const stable = make(level);
        const count = details(stable).geometry.attributes.position.count / 3;
        stable.dispose();
        return count;
      });
      expect(triangles[0]).toBeLessThan(triangles[1]);
      expect(triangles[1]).toBeLessThanOrEqual(triangles[2]);
    });

    it('follows a change of the level and keeps the doors and the view', () => {
      const stable = make('low');
      stable.setPastureDoor(5, true);
      stable.setPastureView(true, { immediate: true });
      const low = details(stable).geometry.attributes.position.count;
      stable.setQuality(QUALITY_PRESETS.high);
      expect(details(stable).geometry.attributes.position.count).toBeGreaterThan(low);
      expect(details(stable).visible).toBe(true);
      expect(stable.boxInfo(5).pastureDoor).toBe(true);
      stable.dispose();
    });

    it('gives no hit for any filter on the tree, gate, hay rack, salt lick or hedges (AC 9)', () => {
      const stable = make();
      stable.setRoster(roster(ALL));
      stable.setPastureView(true, { immediate: true });
      stable.update(0.1, new THREE.PerspectiveCamera(58, 1280 / 800, 0.1, 900));
      const { tree, rack, lick, gate, surround } = PASTURE;
      const aims = [
        [tree.trunk.x, 1.5, tree.trunk.z],
        [tree.crown[0].x, tree.crown[0].y, tree.crown[0].z],
        [(gate.x0 + gate.x1) / 2, 0.7, PASTURE.area.z0],
        [(rack.x0 + rack.x1) / 2, rack.y1, (rack.z0 + rack.z1) / 2],
        [lick.x, lick.holder + 0.1, lick.z],
        [10, 0.7, surround.north.z0 + 0.5],
        [surround.east.x0 + 0.5, 0.7, -20],
      ];
      // straight down from above, as the feed stand test does: a hit would show here
      for (const [ax, ay, az] of aims) {
        const ray = { origin: { x: ax, y: ay + 3, z: az }, direction: { x: 0, y: -1, z: 0 } };
        expect(stable.pick(ray, 'box'), `box at ${ax}, ${az}`).toBeNull();
        for (const filter of PICK_FILTERS) {
          expect(stable.pick(ray, filter, { box: 1 }), `${filter} at ${ax}, ${az}`).toBeNull();
        }
      }
      stable.dispose();
    });

    it('draws the pasture meshes first in the pasture view only: from the yard the building comes first', () => {
      const stable = make();
      stable.setRoster(roster([1, 2, 3, 4, 5, 6]));
      stable.setPastureHorses(entries([1, 2, 3, 4, 5, 7, 8]));
      const order = () => [
        mesh(stable, 'stable-pasture').renderOrder,
        mesh(stable, 'stable-pasture-details').renderOrder,
      ];
      expect(order()).toEqual([0, 0]);
      stable.setPastureView(true, { immediate: true });
      run(stable, 0.3);
      expect(order()).toEqual([PASTURE_RENDER_ORDER, PASTURE_RENDER_ORDER]);
      expect(PASTURE_RENDER_ORDER).toBeLessThan(mesh(stable, 'stable-outdoor').renderOrder);
      stable.setFocus(1, 'aisle', { immediate: true });
      run(stable, 0.3);
      expect(order()).toEqual([0, 0]);
      // the led round in the yard: no view of the pasture, so the order of the scene
      const run1 = stable.play('leadYard', 6, {
        appearance: { size: 'horse', coat: 'bay', marking: 'star' },
      });
      let outdoors = 0;
      for (let i = 0; i < 4000 && stable.debugState().runPlaying; i += 1) {
        stable.update(0.05);
        if (stable.debugState().camera.outdoors) {
          outdoors += 1;
          expect(order()).toEqual([0, 0]);
        }
      }
      expect(outdoors).toBeGreaterThan(10);
      run1.cancel();
      stable.dispose();
    });
  });

  it('frees the horses on the pasture with the scene', () => {
    const release = vi.fn();
    const stable = createStableScene(
      { ...renderer(), getSize: (v) => v.set(1280, 800) },
      { quality: QUALITY_PRESETS.low, rng: createRng(STABLE_SEED), release },
    );
    stable.setPastureHorses(entries(ALL));
    release.mockClear();
    stable.dispose();
    expect(release).toHaveBeenCalled();
    expect(stable.scene.getObjectByName('pasture-horses')?.children.length ?? 0).toBe(0);
  });
  describe('the passes through the paddock door (STA-033b)', () => {
    it('leads a horse out: the door opens, the horse of the box leaves, a horse of the pasture stands outside', async () => {
      const stable = make();
      stable.setRoster(roster([1, 2, 3]));
      run(stable, 0.5);
      const handle = stable.paddockPass('out', 2);
      expect(stable.passBoxes()).toEqual([2]);
      run(stable, 1.5);
      expect(stable.boxInfo(2).pastureDoor).toBe(true);
      expect(stable.horse(2)).not.toBeNull();
      expect(stable.horse(2).object.position.z).toBeLessThan(-1);
      run(stable, 6);
      await expect(handle.done).resolves.toEqual({ done: true });
      expect(stable.passBoxes()).toEqual([]);
      expect(stable.horse(2)).toBeNull();
      expect(stable.debugState().pasture.horses.map((h) => h.box)).toEqual([2]);
      // the save data follows later: the entry of the pasture is listed, the roster still lists the horse
      stable.setPastureHorses(entries([2]));
      stable.setRoster(roster([1, 2, 3]));
      expect(stable.horse(2)).toBeNull();
      expect(stable.horse(1)).not.toBeNull();
      // the door closes a little after the horse is out
      run(stable, 4);
      expect(stable.boxInfo(2).pastureDoor).toBe(false);
      stable.dispose();
    });

    it('shows no second horse for a horse that is in its pass out, whatever the entries say', async () => {
      const stable = make();
      stable.setRoster(roster([1, 2]));
      run(stable, 0.5);
      const handle = stable.paddockPass('out', 2);
      // the save data is written at the start of the pass: the entry of the pasture is there at once
      stable.setPastureHorses(entries([2]));
      expect(stable.debugState().pasture.horses).toEqual([]);
      run(stable, 7);
      await expect(handle.done).resolves.toEqual({ done: true });
      stable.setPastureHorses(entries([2]));
      expect(stable.debugState().pasture.horses.map((h) => h.box)).toEqual([2]);
      stable.dispose();
    });

    it('puts the camera at the pasture view in the middle of a blink when it is asked with the veil', () => {
      const stable = make();
      stable.setRoster(roster([1]));
      stable.setPastureHorses(entries([1]));
      run(stable, 0.5);
      stable.setPastureView(true, { veil: true });
      expect(stable.debugState().pasture.view).toBe(false);
      run(stable, 0.4);
      expect(stable.debugState().pasture.view).toBe(true);
      stable.dispose();
    });

    it('keeps the state of the box and the supplies of a box whose horse is out (rule 43)', () => {
      const stable = make();
      const dirty = (box) => ({
        box,
        condition: null,
        horse: { ...horse(box), boxState: 'dirty', open: ['hunger'] },
      });
      stable.setRoster([dirty(1), dirty(2)]);
      stable.setPastureHorses(entries([2]));
      stable.setRoster([dirty(1), dirty(2)]);
      expect(stable.horse(2)).toBeNull();
      expect(stable.debugState().boxes[2]).toEqual({ state: 'dirty', hay: false, water: true });
      stable.dispose();
    });

    it('brings a horse in: it comes to its door, walks in and stands at its place', async () => {
      const stable = make();
      stable.setRoster(roster([1, 2]));
      stable.setPastureHorses(entries([2]));
      run(stable, 0.5);
      expect(stable.horse(2)).toBeNull();
      const handle = stable.paddockPass('in', 2);
      // the save data still says "pasture": the horse is not shown twice
      stable.setPastureHorses(entries([2]));
      stable.setRoster(roster([1, 2]));
      run(stable, 14);
      await expect(handle.done).resolves.toEqual({ done: true });
      expect(stable.passBoxes()).toEqual([]);
      expect(stable.debugState().pasture.horses).toEqual([]);
      const place = horsePlace(2, 'pony');
      const o = stable.horse(2).object;
      expect([o.position.x, o.position.z]).toEqual([
        expect.closeTo(place.x, 6),
        expect.closeTo(place.z, 6),
      ]);
      stable.setPastureHorses([]);
      stable.setRoster(roster([1, 2]));
      expect(stable.horse(2)).not.toBeNull();
      run(stable, 4);
      expect(stable.boxInfo(2).pastureDoor).toBe(false);
      stable.dispose();
    });

    it('settles every pass at once (the 3D picture was lost) and ends in the state of the save data', async () => {
      const stable = make();
      stable.setRoster(roster([1, 2, 3]));
      stable.setPastureHorses(entries([3]));
      const out = stable.paddockPass('out', 1);
      const into = stable.paddockPass('in', 3);
      run(stable, 1);
      stable.settlePasses();
      await expect(Promise.all([out.done, into.done])).resolves.toEqual([
        { done: true },
        { done: true },
      ]);
      expect(stable.passBoxes()).toEqual([]);
      expect(stable.debugState().pasture.horses.map((h) => h.box)).toEqual([1]);
      expect(stable.horse(3)).not.toBeNull();
      stable.dispose();
    });

    it('does nothing for a box without a horse for the pass and rejects unknown kinds and boxes', async () => {
      const stable = make();
      await expect(stable.paddockPass('out', 4).done).resolves.toEqual({ done: false });
      await expect(stable.paddockPass('in', 4).done).resolves.toEqual({ done: false });
      expect(() => stable.paddockPass('sideways', 1)).toThrow();
      expect(() => stable.paddockPass('out', 9)).toThrow();
      stable.dispose();
    });

    it('runs the passes of two boxes at the same time', async () => {
      const stable = make();
      stable.setRoster(roster([1, 5]));
      const a = stable.paddockPass('out', 1);
      const b = stable.paddockPass('out', 5);
      expect(stable.passBoxes()).toEqual([1, 5]);
      run(stable, 8);
      await expect(Promise.all([a.done, b.done])).resolves.toEqual([
        { done: true },
        { done: true },
      ]);
      expect(stable.debugState().pasture.horses.map((h) => h.box)).toEqual([1, 5]);
      stable.dispose();
    });
  });
});
