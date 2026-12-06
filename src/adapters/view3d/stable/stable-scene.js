// The stable as a scene module of the engine (STA-012; see docs/specs/pferdestall/architecture.md,
// "Stall-Szene" and "Engine: Szenen-Slots"): a straight aisle, eight boxes and a wash bay, bright,
// without real-time shadows, everything made at run time. The switches of a box are:
//
//   setBoxState(box, 'dirty' | 'mucked' | 'clean', { animate })
//   setSupplies(box, { hay, water }, { animate })   booleans, only the given fields change
//   setFront(box, shown, { animate })                wood, bars and door of the front
//   setDoor(box, open, { animate })                  independent of the front
//   burst('dust' | 'straw' | 'water', point, strength, { from })
//   boxInfo(box)                                     { state, hay, water, front, door } (the targets)
//
// Without `animate: true` the change is shown at once. A transition runs in update(dt, camera)
// (dt capped at 0.1 s). Defaults: clean, manger empty, little water, front shown, door closed.
// `rng` is the seeded generator of the scene (see SCENES.stable); there is no other source of chance.
import * as THREE from 'three';
import { collectGpuObjects, releaseNow } from '../resilience.js';
import { BOX_COUNT } from '../../../domain/stable/boxes.js';
import { beddingLook, createBeddingSet, mixLook } from './bedding.js';
import { STABLE_LAYOUT, stableParts } from './layout.js';
import { createParticles } from './particles.js';
import {
  buildPartGeometries,
  createFittings,
  createFrontSet,
  createStableMaterials,
  createStableTextures,
} from './props.js';

/** Seconds of the transitions (a presentation value, no game value). */
export const TRANSITION_S = Object.freeze({
  front: 0.4,
  door: 0.8,
  hay: 0.6,
  water: 0.8,
  boxState: 1.0,
});

/** Light of the stable: bright, soft, no shadows. Directions point from the surface to the light. */
export const STABLE_LIGHTS = Object.freeze({
  background: 0xdfeef7,
  hemisphere: Object.freeze({ sky: 0xfff4e0, ground: 0xb89a6a, intensity: 1.9 }),
  ambient: Object.freeze({ color: 0xffffff, intensity: 0.5 }),
  directional: Object.freeze([
    // from the aisle and from above
    Object.freeze({ color: 0xffffff, intensity: 1.2, position: Object.freeze([3, 9, 6]) }),
    // from the entrance
    Object.freeze({ color: 0xfff0dc, intensity: 0.5, position: Object.freeze([-10, 3, -9]) }),
  ]),
});

const MAX_STEP_S = 0.1;
// the instanced meshes are never culled and their bounds must not go stale when instances change
const BOUNDS = (() => {
  const { washBay, aisle, ceiling, box } = STABLE_LAYOUT;
  const min = new THREE.Vector3(0, 0, -box.depth);
  const max = new THREE.Vector3(washBay.x1, ceiling, aisle.z1);
  return new THREE.Box3(min, max).getBoundingSphere(new THREE.Sphere());
})();

const checkBox = (box) => {
  if (!Number.isInteger(box) || box < 1 || box > BOX_COUNT) {
    throw new Error(`Unknown box ${String(box)}`);
  }
};

const smooth = (t) => t * t * (3 - 2 * t);

/** A value that runs from `from` to `target` (see aim, advance and settle). */
function createTween(initial) {
  return { value: initial, from: initial, target: initial, t: 1, seconds: 0 };
}

function aim(tween, target, seconds, animate) {
  if (tween.target === target) return false;
  tween.from = tween.value;
  tween.target = target;
  tween.seconds = seconds;
  tween.t = animate ? 0 : 1;
  if (!animate) tween.value = target;
  return true;
}

function advance(tween, dt) {
  if (tween.t >= 1) return false;
  tween.t = Math.min(1, tween.t + dt / tween.seconds);
  tween.value =
    tween.t >= 1 ? tween.target : tween.from + (tween.target - tween.from) * smooth(tween.t);
  return true;
}

function settle(tween) {
  tween.t = 1;
  tween.value = tween.target;
}

export function createStableScene(renderer, { quality, release = releaseNow, rng }) {
  let level = quality?.level ?? 'low';
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(STABLE_LIGHTS.background);

  // light (no shadows)
  const hemi = STABLE_LIGHTS.hemisphere;
  scene.add(new THREE.HemisphereLight(hemi.sky, hemi.ground, hemi.intensity));
  scene.add(new THREE.AmbientLight(STABLE_LIGHTS.ambient.color, STABLE_LIGHTS.ambient.intensity));
  for (const d of STABLE_LIGHTS.directional) {
    const light = new THREE.DirectionalLight(d.color, d.intensity);
    light.position.set(...d.position);
    light.castShadow = false;
    scene.add(light);
  }

  let textures = createStableTextures(level, rng);
  const materials = createStableMaterials(textures);

  const built = buildPartGeometries(stableParts());
  const named = (name, geometry, material) => {
    const m = new THREE.Mesh(geometry, material);
    m.name = name;
    m.frustumCulled = false;
    return m;
  };
  scene.add(
    named('stable-shell', built.shell, materials.shell),
    named('stable-wood', built.wood, materials.wood),
    named('stable-metal', built.metal, materials.metal),
    named('stable-lamps', built.light, materials.lamps),
  );

  const fronts = createFrontSet(materials);
  const fittings = createFittings(materials, rng);
  const bedding = createBeddingSet({ materials, rng, level, release });
  const effects = createParticles({ level, rng, release });
  scene.add(...fronts.meshes, ...fittings.meshes, bedding.group, effects.group);
  const fixBounds = (object) => {
    if (object.isInstancedMesh) object.boundingSphere = BOUNDS.clone();
  };
  scene.traverse(fixBounds);

  // state of the boxes: what is shown now (tweens) and what it runs to
  const boxes = Array.from({ length: BOX_COUNT }, () => ({
    front: createTween(1),
    door: createTween(0),
    hay: createTween(0),
    water: createTween(0),
    state: 'clean',
    fromLook: beddingLook('clean'),
    toLook: beddingLook('clean'),
    look: createTween(1),
  }));

  const shownLook = (b) => (b.look.t >= 1 ? b.toLook : mixLook(b.fromLook, b.toLook, b.look.value));

  function show(box) {
    const b = boxes[box - 1];
    fronts.apply(box, { reveal: b.front.value, door: b.door.value });
    fittings.setHay(box, b.hay.value);
    fittings.setWater(box, b.water.value);
    bedding.apply(box, shownLook(b));
  }
  for (let box = 1; box <= BOX_COUNT; box += 1) show(box);

  function applyLevel(preset) {
    renderer.shadowMap.enabled = false;
    const next = preset?.level ?? level;
    if (next === level) return;
    level = next;
    const old = textures;
    textures = createStableTextures(level, rng);
    materials.wood.map = textures.wood;
    materials.frontWood.map = textures.wood;
    materials.hay.map = textures.straw;
    materials.bedding.map = textures.straw;
    release(old.wood);
    release(old.straw);
    bedding.setLevel(level);
    scene.traverse(fixBounds);
    effects.setLevel(level);
  }

  function settleAll() {
    boxes.forEach((b, i) => {
      for (const tween of [b.front, b.door, b.hay, b.water, b.look]) settle(tween);
      show(i + 1);
    });
  }

  const gpuObjects = () => collectGpuObjects(scene);

  const compileRoot = {
    traverse(fn) {
      scene.traverseVisible(fn);
    },
    // the lights are the scene's (see world.js: compileRoot)
    traverseVisible() {},
  };

  return {
    kind: 'stable',
    scene,
    compileRoot,
    layout: STABLE_LAYOUT,

    setQuality(preset) {
      applyLevel(preset);
    },
    applyQualityStage(_id, preset) {
      applyLevel(preset);
    },
    syncAnisotropy(preset) {
      const anisotropy = Math.min(
        preset?.anisotropy ?? 1,
        renderer.capabilities.getMaxAnisotropy(),
      );
      for (const t of [textures.wood, textures.straw]) {
        if (t.anisotropy !== anisotropy) {
          t.anisotropy = anisotropy;
          t.needsUpdate = true;
        }
      }
    },
    /** Transitions end at once; three.js uploads everything again from the CPU data. */
    restoreAfterContextLoss() {
      settleAll();
    },
    evictGpu() {
      settleAll();
      for (const object of gpuObjects()) release(object);
    },
    gpuObjects,

    setBoxState(box, state, { animate = false } = {}) {
      checkBox(box);
      const target = beddingLook(state);
      const b = boxes[box - 1];
      if (b.state === state) return;
      b.fromLook = shownLook(b);
      b.toLook = target;
      b.state = state;
      b.look.value = 0;
      b.look.from = 0;
      b.look.target = 1;
      b.look.seconds = TRANSITION_S.boxState;
      b.look.t = animate ? 0 : 1;
      if (!animate) b.look.value = 1;
      show(box);
    },
    setSupplies(box, supplies, { animate = false } = {}) {
      checkBox(box);
      const { hay, water } = supplies ?? {};
      const b = boxes[box - 1];
      let changed = false;
      if (hay !== undefined)
        changed = aim(b.hay, hay ? 1 : 0, TRANSITION_S.hay, animate) || changed;
      if (water !== undefined)
        changed = aim(b.water, water ? 1 : 0, TRANSITION_S.water, animate) || changed;
      if (changed) show(box);
    },
    setFront(box, shown, { animate = false } = {}) {
      checkBox(box);
      if (aim(boxes[box - 1].front, shown ? 1 : 0, TRANSITION_S.front, animate)) show(box);
    },
    setDoor(box, open, { animate = false } = {}) {
      checkBox(box);
      if (aim(boxes[box - 1].door, open ? 1 : 0, TRANSITION_S.door, animate)) show(box);
    },
    burst(kind, point, strength, options) {
      effects.burst(kind, point, strength, options);
    },
    /** What was asked for last (the targets of the transitions). */
    boxInfo(box) {
      checkBox(box);
      const b = boxes[box - 1];
      return {
        state: b.state,
        hay: b.hay.target === 1,
        water: b.water.target === 1,
        front: b.front.target === 1,
        door: b.door.target === 1,
      };
    },

    update(dt) {
      const step = Math.min(Math.max(dt, 0), MAX_STEP_S);
      boxes.forEach((b, i) => {
        let moved = advance(b.front, step);
        moved = advance(b.door, step) || moved;
        moved = advance(b.hay, step) || moved;
        moved = advance(b.water, step) || moved;
        moved = advance(b.look, step) || moved;
        if (moved) show(i + 1);
      });
      effects.update(step);
    },

    dispose() {
      effects.dispose();
      for (const object of gpuObjects()) object.dispose();
      for (const t of [textures.wood, textures.straw]) t.dispose();
    },
  };
}
