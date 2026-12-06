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
// `rng` is the seeded generator of the scene (see SCENES.stable); the stand-in textures of missing
// files take seeds of their own, so no file changes the random course of the scene.
//
// Textures (STA-025a): `assets` ({ level, textures, failed }, the result of the preparation of the
// slot) holds the free texture files of the level; every texture the plan of the level names
// (stable-asset-plan.js) is such a file or, where it is missing, its built-in stand-in. A change of
// the level shows the geometry of the new level at once and asks `loadTier(level)` for the files
// (never rejects; the answer only swaps `map`).
//
//   debugState()     { assets: { requested, loaded, failed, pending } } (the test hook of STA-025)
//
// Decoration (STA-025b): the fixed things of decor-plan.js (decorParts(level)) are merged into the
// meshes of their material (`stable-bales` for the bales, `stable-glow` for the additive light on
// the floor and round the lamps; the rest in the meshes of the building). The halter, the hook and
// the name board of every front are one instanced mesh, `stable-front-decor`, that follows the
// front (hidden with it). `stable-dust` (motes of dust in the light of the entrance) is shown on
// 'high' only; the other things follow the level by their priority (A on every level, B from
// 'medium', C on 'high').
import * as THREE from 'three';
import { collectGpuObjects, releaseNow } from '../resilience.js';
import { BOX_COUNT } from '../../../domain/stable/boxes.js';
import { beddingLook, createBeddingSet, mixLook } from './bedding.js';
import { DECOR_SHAPES, createDust, createFrontDecor } from './decor.js';
import { decorParts } from './decor-plan.js';
import { STABLE_LAYOUT, checkBox, stableParts } from './layout.js';
import { createParticles } from './particles.js';
import {
  TEXTURE_USERS,
  buildPartGeometries,
  createFallbackTexture,
  createFittings,
  createFrontSet,
  createStableMaterials,
  createStableTextures,
  setTextureRepeat,
} from './props.js';
import { stableAssetPlan } from './stable-asset-plan.js';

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
  hemisphere: Object.freeze({ sky: 0xffe8c4, ground: 0xa88760, intensity: 2.0 }),
  ambient: Object.freeze({ color: 0xffffff, intensity: 0.4 }),
  directional: Object.freeze([
    // warm, from the windows of the aisle and from above
    Object.freeze({ color: 0xffe6c0, intensity: 1.0, position: Object.freeze([2, 8, 7]) }),
    // cool fill from the entrance
    Object.freeze({ color: 0xdce8ff, intensity: 0.55, position: Object.freeze([-10, 3, -4]) }),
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

const smooth = (t) => t * t * (3 - 2 * t);

/** A value that runs from `from` to `target` (see aim, advance and settle). */
function createTween(initial) {
  return { value: initial, from: initial, target: initial, t: 1, seconds: 0 };
}

/** Starts a run from `from` to `target`; without `animate` the target is shown at once. */
function restart(tween, from, target, seconds, animate) {
  tween.from = from;
  tween.target = target;
  tween.seconds = seconds;
  tween.t = animate ? 0 : 1;
  tween.value = animate ? from : target;
}

function aim(tween, target, seconds, animate) {
  if (tween.target === target) return false;
  restart(tween, tween.value, target, seconds, animate);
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

/** The merged meshes of the fixed building: the part material → the name of its mesh. */
const PART_MESHES = Object.freeze({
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
});

/** Levels that show the motes of dust in the light of the entrance (decoration C). */
const DUST_LEVELS = Object.freeze(['high']);

const isFile = (texture) => Boolean(texture) && !texture.userData.fallback;

export function createStableScene(
  renderer,
  { quality, release = releaseNow, rng, assets = null, loadTier = null },
) {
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

  // textures by id: files where there are some, stand-ins elsewhere (see the header)
  let disposed = false;
  let anisotropy = 1;
  let tierToken = 0; // only the answer to the last request counts
  let pending = 0;
  const warned = new Set();
  const warnFailed = (id) => {
    console.warn(`Stable asset "${id}" failed, using the built-in shape`);
    warned.add(id);
  };
  let textures = createStableTextures(level, assets);
  for (const { id, edge } of stableAssetPlan(level)) {
    if (isFile(textures[id])) textures[id].userData.edge = edge;
  }
  for (const id of assets?.failed ?? []) {
    if (!isFile(textures[id]) && textures[id]) warnFailed(id);
  }
  const materials = createStableMaterials(textures);

  const named = (name, geometry, material) => {
    const m = new THREE.Mesh(geometry, material);
    m.name = name;
    m.frustumCulled = false;
    return m;
  };
  const partMeshes = {};
  for (const [key, name] of Object.entries(PART_MESHES)) {
    partMeshes[key] = named(
      name,
      new THREE.BufferGeometry(),
      materials[key === 'light' ? 'lamps' : key],
    );
  }
  /** Builds the fixed building of the level and swaps it in; a mesh without triangles is hidden. */
  function buildParts() {
    const built = buildPartGeometries([...stableParts(level), ...decorParts(level)], level, {
      shapes: DECOR_SHAPES,
    });
    for (const [key, mesh] of Object.entries(partMeshes)) {
      const old = mesh.geometry;
      mesh.geometry = built[key];
      mesh.visible = (built[key].attributes.position?.count ?? 0) > 0;
      release(old);
    }
  }
  buildParts();
  scene.add(...Object.values(partMeshes));

  const fronts = createFrontSet(materials);
  const fittings = createFittings(materials, rng);
  const bedding = createBeddingSet({ materials, rng, level, release });
  const effects = createParticles({ level, rng, release });
  const frontDecor = createFrontDecor(materials);
  const dust = createDust(effects.pointMaterial);
  dust.points.visible = DUST_LEVELS.includes(level);
  scene.add(
    ...fronts.meshes,
    frontDecor.mesh,
    ...fittings.meshes,
    bedding.group,
    effects.group,
    dust.points,
  );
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
    frontDecor.apply(box, b.front.value);
    fittings.setHay(box, b.hay.value);
    fittings.setWater(box, b.water.value);
    bedding.apply(box, shownLook(b));
  }
  for (let box = 1; box <= BOX_COUNT; box += 1) show(box);

  /** Gives the canvas of a stand-in texture back (a file texture has no canvas of its own). */
  function freeCanvas(texture) {
    if (texture.userData.fallback && texture.image && 'width' in texture.image) {
      texture.image.width = texture.image.height = 0;
    }
  }

  /** Releases a texture that is not used any more and gives its canvas back. */
  function retire(texture) {
    release(texture);
    freeCanvas(texture);
  }

  const applyAnisotropy = (texture) => {
    if (texture.anisotropy !== anisotropy) {
      texture.anisotropy = anisotropy;
      texture.needsUpdate = true;
    }
  };

  /** Puts the textures on the materials; a map that appears or goes changes the shader program. */
  function bindTextures() {
    for (const [id, users] of Object.entries(TEXTURE_USERS)) {
      const texture = textures[id] ?? null;
      for (const key of users) {
        const material = materials[key];
        const changesProgram = Boolean(material.map) !== Boolean(texture);
        material.map = texture;
        if (changesProgram) material.needsUpdate = true;
      }
    }
  }

  /** Asks `loadTier` for the files of the level and swaps them in when the answer is still wanted. */
  async function requestTier() {
    const mine = (tierToken += 1);
    const plan = stableAssetPlan(level);
    const needed = plan.filter(
      ({ id, edge }) => !(isFile(textures[id]) && textures[id].userData.edge === edge),
    );
    if (!needed.length) {
      pending = 0;
      return;
    }
    pending = needed.length;
    let answer;
    try {
      answer = loadTier ? await loadTier(level) : null;
    } catch {
      answer = null; // no answer counts as: every file failed
    }
    const given = answer?.textures ?? {};
    if (disposed || mine !== tierToken) {
      for (const texture of Object.values(given)) release(texture);
      return;
    }
    pending = 0;
    for (const { id, edge } of plan) {
      const have = textures[id];
      const incoming = given[id];
      const current = isFile(have) && have.userData.edge === edge;
      if (incoming && !current) {
        incoming.userData.id = id;
        incoming.userData.edge = edge;
        setTextureRepeat(id, incoming);
        applyAnisotropy(incoming);
        if (have) retire(have);
        textures[id] = incoming;
      } else if (incoming) {
        release(incoming);
      } else if (!current) {
        // warn once per id; again only when a file that was shown is lost
        if (!warned.has(id) || isFile(have)) warnFailed(id);
        if (!have || isFile(have) || have.userData.edge !== edge) {
          const stand = createFallbackTexture(id, edge);
          applyAnisotropy(stand);
          if (have) retire(have);
          textures[id] = stand;
        }
      }
    }
    bindTextures();
  }

  function applyLevel(preset) {
    renderer.shadowMap.enabled = false;
    const next = preset?.level ?? level;
    if (next === level) return;
    level = next;
    buildParts();
    // what the new plan names stays (in its old edge until the answer), new ids start as stand-ins
    const kept = {};
    for (const { id, edge } of stableAssetPlan(level)) {
      if (textures[id]) {
        kept[id] = textures[id];
      } else {
        kept[id] = createFallbackTexture(id, edge);
        applyAnisotropy(kept[id]);
      }
    }
    for (const [id, texture] of Object.entries(textures)) if (!kept[id]) retire(texture);
    textures = kept;
    bindTextures();
    bedding.setLevel(level);
    dust.points.visible = DUST_LEVELS.includes(level);
    scene.traverse(fixBounds);
    effects.setLevel(level);
    requestTier();
  }

  function settleAll() {
    boxes.forEach((b, i) => {
      for (const tween of [b.front, b.door, b.hay, b.water, b.look]) settle(tween);
      show(i + 1);
    });
  }

  const gpuObjects = () => collectGpuObjects(scene);
  // files prepared for another level than the one that is built: fetch the right ones
  if (assets && assets.level !== level) requestTier();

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
      anisotropy = Math.min(preset?.anisotropy ?? 1, renderer.capabilities.getMaxAnisotropy());
      for (const t of Object.values(textures)) applyAnisotropy(t);
    },
    /** The state of the texture files, for the test hook `__zhfTest.stable()`. */
    debugState() {
      const plan = stableAssetPlan(level).map(({ id }) => id);
      const loaded = plan.filter((id) => isFile(textures[id]));
      return {
        assets: {
          requested: plan,
          loaded,
          failed: pending > 0 ? [] : plan.filter((id) => !loaded.includes(id)),
          pending,
        },
      };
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
      restart(b.look, 0, 1, TRANSITION_S.boxState, animate);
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
      if (dust.points.visible) dust.update(step);
    },

    dispose() {
      disposed = true;
      tierToken += 1;
      effects.dispose();
      for (const object of gpuObjects()) object.dispose();
      for (const t of Object.values(textures)) {
        t.dispose();
        freeCanvas(t);
        t.image = null;
      }
    },
  };
}
