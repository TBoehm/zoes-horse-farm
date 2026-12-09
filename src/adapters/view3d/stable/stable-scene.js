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
// Horses and camera (STA-013a, docs/specs/pferdestall/STA-013a-stall-pferde-kamera.md):
//
//   setRoster(boxes, { animate })      StableView.boxes → horses, box states and supplies
//   setFocus(box, 'aisle' | 'close', { viewRect, immediate })   the camera glides, the front of the
//                                      shown box fades out in the close view
//   onSettled(fn) → off                the camera arrived (at the end of the update)
//   horse(box)                         the stable horse of the box or null
//   play(kind, box, opts) → { done, cancel() }   kind: 'saddleUp' | 'dryWalk' | 'wash' | 'moveIn'
//                                      (STA-013b; wash also gives onJet(fn), moveIn needs opts.appearance)
//   anchors(box)                       { sign, door, manger, trough, bedding, mouth, pet, closeTarget }
//   project(point)                     { x, y, visible } on the screen (CSS pixels from the top left)
//   debugState({ bounds })             also: cameraMoving, runPlaying, run, horses (per horse also size,
//                                      tier and, with `bounds: true`, the world box: skinned meshes make it costly), boxes
//
// The runs (STA-013b, docs/specs/pferdestall/STA-013b-stall-ablaeufe.md): `play` leads the horse along
// the way of walk-path.js and takes the camera (followShot); `setFocus` during a run only changes the
// view that comes after it, `setFocus(box, 'run')` is allowed for the box of the run and does nothing.
// A veil (`stable-veil`, one instance in front of the camera, no program of its own) hides a cut.
//
// Hits (STA-014a, docs/specs/pferdestall/STA-014a-zeiger-box-treffer.md):
//
//   pick(ray, filter, { box, tool })   'box' → { kind: 'box', box } or null (pick-math.js: one cuboid
//                                      per box, independent of view, horses and decoration); any
//                                      other unknown filter throws
//   pick, STA-014b (hit-volumes.js; docs/specs/pferdestall/STA-014b-koerperstellen-treffer.md):
//                                      'spot', 'pet', 'horse', 'mouth', 'trough', 'bedding' → { kind,
//                                      spot, box, point } or null, computed against capsules on the
//                                      bones of the horse and cuboids of trough and bedding; the box
//                                      is `box` (an explicit box is taken as it is, whatever the camera
//                                      shows; in a run: null) or the one of the close view (null in
//                                      the aisle and before the first setFocus: every filter gives null);
//                                      `tool` (an id of TOOLS, unknown → throws) limits 'spot' to its
//                                      spots; front, walls, manger and decoration never count
//   spotPoints(box)                    { [spot]: point | null }: a point per spot where a tap meets
//                                      exactly that spot (camera of the last update; null before the
//                                      first update and in a free box)
//   rayAt(x, y)                        { origin, direction } through a point of the canvas (CSS
//                                      pixels from the top left) with the camera of the last
//                                      update, direction a unit vector; null before the first update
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
import { STABLE_LAYOUT, boxLayout, checkBox, stableParts } from './layout.js';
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
import { CAMERA_FOV, aisleShot, closeShot, glidePose, glideSeconds } from './stable-camera.js';
import { createStableHorses, rosterTargets } from './stable-horses.js';
import {
  PICK_FILTERS,
  fixtureVolumes,
  horseVolumes,
  pickHit,
  spotPointsFrom,
} from './hit-volumes.js';
import { pickBox } from './pick-math.js';
import { createSequences } from './sequences.js';
import { SPOTS } from '../../../domain/stable/grooming.js';

/** Margin (CSS pixels) that a point of `spotPoints` keeps from the border of the free area. */
const SPOT_POINT_MARGIN = 4;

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
/** The colour of the veil and its distance behind the near plane of the camera (m). */
const VEIL_COLOR = 0xfff6e8;
const VEIL_AHEAD_M = 0.05;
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

const prefersReducedMotion = () =>
  globalThis.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches ?? false;

/** The pose at the start, before the first setFocus: in front of box 1. */
const START_POSE = () => ({
  ...aisleShot(STABLE_LAYOUT, 1),
  velocity: null,
});
const ZERO_VELOCITY = Object.freeze({
  position: Object.freeze({ x: 0, y: 0, z: 0 }),
  target: Object.freeze({ x: 0, y: 0, z: 0 }),
});
const FALLBACK_SIZE = Object.freeze({ width: 1280, height: 800 });

/** Identity of a camera request; only the close shot depends on the size and the free area. */
const focusKey = (mode, box, size, rect) =>
  mode === 'close' ? `close/${box}/${size}/${JSON.stringify(rect)}` : `aisle/${box}`;

export function createStableScene(
  renderer,
  {
    quality,
    release = releaseNow,
    rng,
    assets = null,
    loadTier = null,
    reducedMotion = prefersReducedMotion,
  },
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
  // the horses and their sequences (STA-013a); the shadow spot lies on the bedding that is shown
  const horses = createStableHorses({
    level,
    release,
    bedHeight: (box) => shownLook(boxes[box - 1]).height,
  });
  const sequences = createSequences({
    horse: horses.horse,
    lead: (box, walk) => horses.lead(box, walk),
    admit: (box, appearance) => horses.admit(box, appearance),
    door: (box, open, { animate }) =>
      api.setDoor(box, open, { animate: animate && !reducedMotion() }),
    front: (box, shown, { animate }) =>
      api.setFront(box, shown, { animate: animate && !reducedMotion() }),
    burst: (kind, point, strength, options) => effects.burst(kind, point, strength, options),
    clearWater: () => effects.clear('water'),
    veil: (cover) => setVeil(cover),
    camera: {
      current: () => ({ position: cam.pose.position, target: cam.pose.target }),
      after: () => afterRun(),
      set: (pose) => (pose ? followCamera(pose) : endRunCamera()),
    },
    doorSeconds: TRANSITION_S.door,
  });
  // the veil of the cuts (STA-013b): one instance of a quad with colours with alpha; it is made like
  // the shadow spots (the same shader program), without depth test, and drawn last
  const veilGeometry = new THREE.PlaneGeometry(1, 1);
  const veilColor = new THREE.Color(VEIL_COLOR);
  veilGeometry.setAttribute(
    'color',
    new THREE.BufferAttribute(
      new Float32Array(4 * 4).map((_, i) => [veilColor.r, veilColor.g, veilColor.b, 0][i % 4]),
      4,
    ),
  );
  const veilMaterial = new THREE.MeshBasicMaterial({
    vertexColors: true,
    transparent: true,
    depthWrite: false,
    depthTest: false,
  });
  veilMaterial.name = 'stable-veil';
  const veilMesh = new THREE.InstancedMesh(veilGeometry, veilMaterial, 1);
  veilMesh.name = 'stable-veil';
  veilMesh.frustumCulled = false;
  veilMesh.renderOrder = 1000;
  veilMesh.visible = false;
  let veilCoverNow = 0;
  const setVeil = (cover) => {
    veilCoverNow = Math.min(1, Math.max(0, cover));
    if (veilCoverNow <= 0) veilMesh.visible = false;
  };
  const veilMatrix = new THREE.Matrix4();
  const veilScale = new THREE.Vector3();
  const veilPlace = new THREE.Vector3();
  const veilForward = new THREE.Vector3();
  /** Puts the quad in front of the camera so that it covers the whole picture. */
  function placeVeil(camera) {
    const distance = camera.near + VEIL_AHEAD_M;
    const height = 2 * distance * Math.tan(((camera.fov ?? CAMERA_FOV) * Math.PI) / 360) * 1.2;
    camera.getWorldDirection(veilForward);
    veilPlace.setFromMatrixPosition(camera.matrixWorld).addScaledVector(veilForward, distance);
    veilScale.set(height * (camera.aspect ?? 2), height, 1);
    veilMatrix.compose(veilPlace, camera.quaternion, veilScale);
    veilMesh.setMatrixAt(0, veilMatrix);
    veilMesh.instanceMatrix.needsUpdate = true;
    veilGeometry.attributes.color.array.forEach((_, i) => {
      if (i % 4 === 3) veilGeometry.attributes.color.array[i] = veilCoverNow;
    });
    veilGeometry.attributes.color.needsUpdate = true;
    veilMesh.visible = true;
  }
  scene.add(
    veilMesh,
    ...fronts.meshes,
    frontDecor.mesh,
    ...fittings.meshes,
    bedding.group,
    effects.group,
    dust.points,
    horses.group,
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
    horses.setLevel(level);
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
    if (cam.glide) arrive();
    sequences.settle();
  }

  // --- camera (STA-013a) -------------------------------------------------------------------
  // `pose` is what is shown now (with its velocity), `glide` the run to the target pose
  const cam = {
    pose: START_POSE(),
    glide: null, // { from, to, t, seconds }
    focus: null, // { box, mode, rect } of the last setFocus
    key: null, // what the last setFocus asked for (the same request starts nothing new)
    arrivedPending: false,
    lastCamera: null,
  };
  const settledListeners = new Set();
  const viewSize = () => {
    const size = renderer.getSize?.(new THREE.Vector2());
    return size && size.x > 0 && size.y > 0
      ? { width: size.x, height: size.y }
      : { ...FALLBACK_SIZE };
  };
  const wholeView = () => {
    const { width, height } = viewSize();
    return { x: 0, y: 0, width, height, viewWidth: width, viewHeight: height };
  };
  const plain = (p) => ({ x: p.x, y: p.y, z: p.z });

  /**
   * The box that the close-view filters of `pick` look at: null in a run; an explicit `box` is taken
   * as it is (the caller names the box, also while the camera is elsewhere); else the box of the
   * close view, null in the aisle and before the first setFocus.
   */
  function hitBox(box) {
    if (walkRunning()) return null;
    if (box !== null) {
      checkBox(box);
      return box;
    }
    return cam.focus && cam.focus.mode === 'close' ? cam.focus.box : null;
  }

  /** Capsules of the horse of the box and the cuboids of its trough, bedding and manger (world). */
  function hitVolumes(box) {
    const horse = horses.horse(box);
    return [
      ...(horse ? horseVolumes(horse) : []),
      ...fixtureVolumes(box, shownLook(boxes[box - 1]).height),
    ];
  }

  function targetPose(box, mode, rect) {
    if (mode === 'aisle') return aisleShot(STABLE_LAYOUT, box);
    const size = horses.horse(box)?.size ?? 'horse';
    return closeShot(STABLE_LAYOUT, box, size, rect);
  }

  function arrive() {
    cam.pose = {
      position: cam.glide.to.position,
      target: cam.glide.to.target,
      velocity: ZERO_VELOCITY,
    };
    cam.glide = null;
    cam.arrivedPending = true;
  }

  function fireSettled() {
    cam.arrivedPending = false;
    for (const fn of [...settledListeners]) fn();
  }

  /** Both fronts of the close view: the shown box open, every other front back (R6). */
  function cutAway(box, mode, animate) {
    for (let b = 1; b <= BOX_COUNT; b += 1) {
      api.setFront(b, !(mode === 'close' && b === box), { animate });
    }
  }

  // --- the runs (STA-013b): what the camera does while one plays and what shows after it ---------
  let after = null; // { box, mode, rect } of the view after the run (setFocus changes it meanwhile)
  const walkRunning = () => {
    const run = sequences.state;
    return run !== null && run.kind !== 'saddleUp';
  };

  /** The view after the run: the close view of the box (aisle shot without a horse) or the aisle shot. */
  function afterRun() {
    const f = after;
    const mode = f.mode === 'close' && horses.horse(f.box) ? 'close' : 'aisle';
    return {
      pose: targetPose(f.box, mode, f.rect),
      cutBox: mode === 'close' ? f.box : null,
    };
  }

  function followCamera(pose) {
    cam.glide = null;
    cam.pose = { position: pose.position, target: pose.target, velocity: ZERO_VELOCITY };
  }

  /** The run is over: the camera is on the view after it, which counts as the last setFocus. */
  function endRunCamera() {
    const { pose, cutBox } = afterRun();
    const mode = cutBox === null ? 'aisle' : 'close';
    followCamera(pose);
    cam.arrivedPending = true;
    cam.focus = { box: after.box, mode, rect: after.rect };
    const size = mode === 'close' ? (horses.horse(after.box)?.size ?? 'horse') : '-';
    cam.key = focusKey(mode, after.box, size, after.rect);
    horses.setFocus(after.box);
    after = null;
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

  const api = {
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
    /** The state of the picture for the test hook and the harness page (read only). */
    debugState({ bounds = false } = {}) {
      const plan = stableAssetPlan(level).map(({ id }) => id);
      const loaded = plan.filter((id) => isFile(textures[id]));
      return {
        cameraMoving: cam.glide !== null,
        runPlaying: sequences.playing,
        run: sequences.state,
        horses: Object.fromEntries(
          horses.boxes().map((box) => [box, horses.debug(box, { bounds })]),
        ),
        boxes: Object.fromEntries(
          boxes.map((_, i) => {
            const { state, hay, water } = api.boxInfo(i + 1);
            return [i + 1, { state, hay, water }];
          }),
        ),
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
      sequences.dryAll(); // leaving the stable: a wet coat is dry when it is opened again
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

    /**
     * Shows the horses of `StableView.boxes` (the only way the state of the savegame gets into the
     * scene): horses, dirt, sweat, blanket and head; box state and supplies of every box.
     */
    setRoster(roster, { animate = false } = {}) {
      const targets = rosterTargets(roster);
      targets.forEach((t, i) => {
        const box = i + 1;
        if (!t.horse && horses.horse(box)) sequences.abortFor(box);
        api.setBoxState(box, t.boxState, { animate });
        api.setSupplies(box, { hay: t.hay, water: t.water }, { animate });
      });
      horses.apply(targets);
      // the close view follows the animal: another size → another shot, a horse that left → the aisle
      // (a run keeps the camera and looks at the view after it when it ends)
      const f = cam.focus;
      if (!walkRunning() && f && f.mode === 'close') {
        const now = horses.horse(f.box);
        if (!now) api.setFocus(f.box, 'aisle');
        else if (cam.key !== focusKey(f.mode, f.box, now.size, f.rect)) {
          api.setFocus(f.box, 'close', { viewRect: f.rect });
        }
      }
    },
    /**
     * The camera glides to the aisle shot or the close shot of `box` (a free box has no close
     * shot). `viewRect` is the free area of the screen (see stable-camera.js); without it the whole
     * view counts. `immediate` puts the camera there at once.
     */
    setFocus(box, mode = 'aisle', { viewRect = null, immediate = false } = {}) {
      checkBox(box);
      if (mode === 'run') {
        // the focus of a run: only for the box that runs, and it changes nothing
        if (walkRunning() && sequences.state.box === box) return;
        throw new Error(`Box ${box} has no run`);
      }
      if (mode !== 'aisle' && mode !== 'close') throw new Error(`Unknown view "${String(mode)}"`);
      if (mode === 'close' && !horses.horse(box)) throw new Error(`Box ${box} has no horse`);
      const rect = viewRect ?? wholeView();
      if (walkRunning()) {
        after = { box, mode, rect }; // the camera stays with the horse; this is where it goes after
        return;
      }
      const size = mode === 'close' ? horses.horse(box).size : '-';
      // the aisle shot does not depend on the free area, so a resize must not start a glide
      const key = focusKey(mode, box, size, rect);
      if (key === cam.key && !immediate) return;
      const quick = reducedMotion();
      const animate = !quick && !immediate;
      const to = targetPose(box, mode, rect);
      horses.setFocus(box);
      cam.key = key;
      cam.focus = { box, mode, rect };
      cutAway(box, mode, animate);
      if (immediate) {
        cam.glide = null;
        cam.pose = { position: to.position, target: to.target, velocity: ZERO_VELOCITY };
        cam.arrivedPending = true;
        return;
      }
      const from = {
        position: cam.pose.position,
        target: cam.pose.target,
        velocity: cam.pose.velocity ?? ZERO_VELOCITY,
      };
      cam.glide = {
        from,
        to,
        t: 0,
        seconds: glideSeconds(from.position.x, box, { reducedMotion: quick }),
      };
    },
    /** Calls `fn` when the camera has arrived (at the end of the update); returns the way to stop. */
    onSettled(fn) {
      settledListeners.add(fn);
      return () => settledListeners.delete(fn);
    },
    horse(box) {
      checkBox(box);
      return horses.horse(box);
    },
    /**
     * Starts a sequence ('saddleUp', 'dryWalk', 'wash', 'moveIn' with `opts.appearance`); throws for
     * anything else, a box without a horse (moveIn aside), a second run, and changes nothing then.
     */
    play(kind, box, opts = {}) {
      if (kind === 'saddleUp') return sequences.play(kind, box);
      const before = after;
      const f = cam.focus;
      const rect = f?.mode === 'close' ? f.rect : wholeView();
      after = { box, mode: kind === 'moveIn' ? 'aisle' : 'close', rect };
      try {
        const handle = sequences.play(kind, box, opts);
        horses.setFocus(box);
        return handle;
      } catch (error) {
        after = before;
        throw error;
      }
    },
    /** Where things of a box are in the world (plain { x, y, z }); mouth and pet are null in a free box. */
    anchors(box) {
      checkBox(box);
      const l = boxLayout(box);
      const b = boxes[box - 1];
      const leaf = l.door.closedX + (l.door.openX - l.door.closedX) * b.door.value;
      const spots = horses.anchors(box);
      const focus = cam.focus?.rect ?? wholeView();
      return {
        sign: plain(l.sign),
        door: { x: leaf, y: l.door.height / 2, z: (l.door.z0 + l.door.z1) / 2 },
        manger: plain(l.manger.center),
        trough: plain(l.trough.center),
        bedding: {
          x: (l.bedding.min.x + l.bedding.max.x) / 2,
          y: shownLook(b).height,
          z: (l.bedding.min.z + l.bedding.max.z) / 2,
        },
        mouth: spots.mouth && plain(spots.mouth),
        pet: spots.pet && plain(spots.pet),
        closeTarget: plain(targetPose(box, 'close', focus).target),
      };
    },
    /** A point on the screen with the camera of the last update (CSS pixels from the top left). */
    project(point) {
      const camera = cam.lastCamera;
      if (!camera) return { x: Number.NaN, y: Number.NaN, visible: false };
      const { width, height } = viewSize();
      const p = new THREE.Vector3(point.x, point.y, point.z).project(camera);
      return {
        x: ((p.x + 1) / 2) * width,
        y: ((1 - p.y) / 2) * height,
        visible: Math.abs(p.x) <= 1 && Math.abs(p.y) <= 1 && p.z >= -1 && p.z <= 1,
      };
    },

    /** What a ray hits for a filter, see the header: 'box' (aisle) and the filters of the close view. */
    pick(ray, filter, { box = null, tool } = {}) {
      if (filter === 'box') {
        const hit = pickBox(ray);
        return hit === null ? null : { kind: 'box', box: hit };
      }
      if (!PICK_FILTERS.includes(filter)) throw new Error(`Unknown pick filter ${String(filter)}`);
      const target = hitBox(box);
      // the tool is checked for every call, whether or not there is a box to look at
      if (target === null) return pickHit([], ray, filter, { tool });
      const hit = pickHit(hitVolumes(target), ray, filter, { tool });
      return hit && { kind: hit.kind, spot: hit.spot, box: target, point: hit.point };
    },

    /** A point per spot at which a tap meets exactly that spot (see the header), or null. */
    spotPoints(box) {
      checkBox(box);
      const none = () => Object.fromEntries(SPOTS.map((spot) => [spot, null]));
      const camera = cam.lastCamera;
      const horse = horses.horse(box);
      if (!camera || !horse) return none();
      const f = cam.focus;
      const rect = f && f.mode === 'close' && f.box === box ? f.rect : wholeView();
      const eye = new THREE.Vector3().setFromMatrixPosition(camera.matrixWorld);
      const inView = (point) => {
        const px = api.project(point);
        return (
          px.visible &&
          px.x >= rect.x + SPOT_POINT_MARGIN &&
          px.x <= rect.x + rect.width - SPOT_POINT_MARGIN &&
          px.y >= rect.y + SPOT_POINT_MARGIN &&
          px.y <= rect.y + rect.height - SPOT_POINT_MARGIN
        );
      };
      return spotPointsFrom(hitVolumes(box), plain(eye), inView);
    },

    /** The ray through a point of the canvas with the camera of the last update, or null. */
    rayAt(x, y) {
      const camera = cam.lastCamera;
      if (!camera) return null;
      const { width, height } = viewSize();
      const origin = new THREE.Vector3().setFromMatrixPosition(camera.matrixWorld);
      const far = new THREE.Vector3((2 * x) / width - 1, 1 - (2 * y) / height, 0.5).unproject(
        camera,
      );
      const direction = far.sub(origin).normalize();
      return { origin: plain(origin), direction: plain(direction) };
    },

    update(dt, camera) {
      const step = Math.min(Math.max(dt, 0), MAX_STEP_S);
      boxes.forEach((b, i) => {
        let moved = advance(b.front, step);
        moved = advance(b.door, step) || moved;
        moved = advance(b.hay, step) || moved;
        moved = advance(b.water, step) || moved;
        moved = advance(b.look, step) || moved;
        if (moved) show(i + 1);
      });
      sequences.update(step);
      horses.update(step);
      effects.update(step);
      if (dust.points.visible) dust.update(step);
      if (cam.glide) {
        cam.glide.t = Math.min(1, cam.glide.t + step / cam.glide.seconds);
        if (cam.glide.t >= 1) arrive();
        else {
          const { from, to, t, seconds } = cam.glide;
          cam.pose = glidePose(from, to, t, seconds);
        }
      }
      if (camera) {
        camera.position.set(cam.pose.position.x, cam.pose.position.y, cam.pose.position.z);
        camera.lookAt(cam.pose.target.x, cam.pose.target.y, cam.pose.target.z);
        camera.updateMatrixWorld();
        cam.lastCamera = camera;
        if (veilCoverNow > 0) placeVeil(camera);
      }
      if (cam.arrivedPending) fireSettled();
    },

    dispose() {
      disposed = true;
      tierToken += 1;
      sequences.settle();
      sequences.dryAll();
      horses.dispose();
      effects.dispose();
      for (const object of gpuObjects()) object.dispose();
      for (const t of Object.values(textures)) {
        t.dispose();
        freeCanvas(t);
        t.image = null;
      }
    },
  };
  return api;
}
