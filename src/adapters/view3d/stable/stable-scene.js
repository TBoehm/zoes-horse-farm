// The stable as a scene module of the engine (STA-012; see docs/specs/pferdestall/architecture.md,
// "Stall-Szene" and "Engine: Szenen-Slots"): a straight aisle, eight boxes and a wash bay, bright,
// without real-time shadows, everything made at run time. Reasons and details of the parts below are
// in the mini-specs STA-012, STA-013a/b, STA-014a/b and STA-025a/b (docs/specs/pferdestall/).
//
// Boxes (without `animate: true` a change shows at once; with it it runs in update(dt, camera)):
//   setBoxState(box, 'dirty' | 'mucked' | 'clean', { animate })     setSupplies(box, { hay, water }, ...)
//   setFront(box, shown, { animate })     setDoor(box, open, { animate })     boxInfo(box)
//   setPastureDoor(box, open, { animate })   the paddock door in the rear wall (STA-033a; pasture.js)
//   burst('dust' | 'straw' | 'water', point, strength, { from })
// Horses and camera (STA-013a/b):
//   setRoster(boxes, { animate })         StableView.boxes → horses, box states and supplies
//   setFocus(box, 'aisle' | 'close', { viewRect, immediate, cameraSize })
//   onSettled(fn) → off                   horse(box)        anchors(box)       project(point)
//   play(kind, box, opts) → { done, cancel() }   'saddleUp' ({ bridle: false }) | 'halterOn' | 'dryWalk' | 'wash' (onJet) | 'moveIn' | 'feedWalk' (STA-032b: onArrive, choose(kind), onEaten)
//                                              | 'rideLead' (skip(); done: { cancelled, arrived })
// Hits (STA-014a/b; pick-math.js, hit-volumes.js):
//   pick(ray, filter, { box, tool, open })  'box' or 'spot' | 'pet' | 'horse' | 'mouth' | 'trough' | 'bedding'
//   spotPoints(box)                       { [spot]: point | null }        rayAt(x, y)
// Walking round the horse (STA-031; orbit-cut.js): setOrbit(yaw, { animate }) → bool, orbitYaw(), orbitSpots(box);
//   debugState().orbit = { yaw, cut, hiddenHorses }
// The pasture (STA-033a): setPastureHorses(entries) [{ box, appearance, blanket }] puts horses on it,
//   setPastureView(on, { viewRect, immediate, veil }) the camera at the viewpoint (the horses of the boxes are off),
//   pastureInfo(); debugState().pasture = { view, shown, horses }
// Test hooks: debugState({ bounds }) (assets, camera, run, portion, horses, boxes).
// Decoration and textures (STA-025a/b): decor-plan.js, `assets` ({ level, textures, failed }) and
// `rng` (the seeded generator of the scene, see SCENES.stable).
import * as THREE from 'three';
import { collectGpuObjects, releaseNow } from '../resilience.js';
import { BOX_COUNT } from '../../../domain/stable/boxes.js';
import { beddingLook, createBeddingSet, mixLook } from './bedding.js';
import { DECOR_SHAPES, createDust, createFrontDecor } from './decor.js';
import { decorParts } from './decor-plan.js';
import { STABLE_LAYOUT, boxLayout, checkBox, stableParts } from './layout.js';
import { createParticles } from './particles.js';
import { levelRules } from './stable-levels.js';
import { buildOutdoorGeometry } from './outdoor.js';
import { createPasture } from './pasture-mesh.js';
import { createPastureHorses } from './pasture-horses.js';
import { createPaddockPasses } from './paddock-pass.js';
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
import {
  CAMERA_FOV,
  FULL_VIEW,
  GLIDE,
  aisleShot,
  glidePose,
  glideSeconds,
  horseCentre,
  orbitShot,
  pastureShot,
} from './stable-camera.js';
import { UNCUT_MATERIALS, blendedCutPlane, cutEngage, hiddenBoxes } from './orbit-cut.js';
import { TUNING } from '../../../domain/sim/tuning.js';
import { createLeader } from './leader.js';
import { ropeCurve, ROPE_POINTS } from './lead-rope.js';
import { createRopeMesh } from './rope-mesh.js';
import { createStableHorses, rosterTargets } from './stable-horses.js';
import { createRng } from '../textures.js';
import { STABLE_LIMITS } from './stable-budget.js';
import { visibleTriangles } from './visible-triangles.js';
import { pastureShown } from './stable-lod.js';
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

/** A plane constant that keeps every point of the stable on the shown side: nothing is cut. */
const CUT_OFF = 1e4;
/** The materials of the bedding and what lies on it: the camera never gets in the way of those. */
const BEDDING_MATERIALS = Object.freeze(['bedding', 'manure', 'straw']);
const TWO_PI = 2 * Math.PI;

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
  // walking round the horse (STA-031): the one plane that cuts away what stands between the camera and
  // the horse. It sits on the materials of the building from the start (so no shader program appears
  // later) and cuts nothing until the camera leaves the aisle side.
  const hadLocalClipping = renderer.localClippingEnabled;
  renderer.localClippingEnabled = true;
  const cutPlane = new THREE.Plane(new THREE.Vector3(0, 0, 1), CUT_OFF);
  // the materials the plane never cuts get a plane that stays off, so that they use the same shader
  // programs as the cut ones (the program depends on the number of clipping planes)
  const offPlane = new THREE.Plane(new THREE.Vector3(0, 0, 1), CUT_OFF);
  for (const [key, material] of Object.entries(materials)) {
    const cut = !UNCUT_MATERIALS.includes(key) && !BEDDING_MATERIALS.includes(key);
    material.clippingPlanes = [cut ? cutPlane : offPlane];
  }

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
  // the yard in front of the entrance (STA-028): one mesh of its own, rebuilt with the level
  const outdoorMesh = named('stable-outdoor', buildOutdoorGeometry(level), materials.lamps);
  scene.add(outdoorMesh);
  // the pasture behind the stable (STA-033a): a mesh of its own (one more draw call), with the paddock doors
  const pasture = createPasture({ level, material: materials.lamps, release });
  scene.add(pasture.mesh, pasture.details);
  // the feed that lies in the trough of the feeding place (STA-032b): another geometry of the same mesh
  let portion = null;
  function setPortion(kind) {
    if (kind === portion) return;
    portion = kind;
    const old = outdoorMesh.geometry;
    outdoorMesh.geometry = buildOutdoorGeometry(level, portion);
    release(old);
  }

  const fronts = createFrontSet(materials);
  const fittings = createFittings(materials, rng);
  const bedding = createBeddingSet({ materials, rng, level, release });
  const effects = createParticles({ level, rng, release });
  const frontDecor = createFrontDecor(materials);
  const dust = createDust(effects.pointMaterial);
  dust.points.visible = levelRules(level).dust;
  // the horses and their sequences (STA-013a); the shadow spot lies on the bedding that is shown
  const horses = createStableHorses({
    level,
    release,
    bedHeight: (box) => shownLook(boxes[box - 1]).height,
  });
  // the horses on the pasture (STA-033a): drawn from the yard and in the pasture view
  const pastureHorses = createPastureHorses({
    level,
    release,
    rng: createRng(Math.floor(rng() * 0x7fffffff)),
  });
  pastureHorses.setShown(false);
  let pastureView = false;
  // the passes through the paddock doors (STA-033b): a horse goes out or is brought in; they run beside the
  // sequences (no leader, no camera) and may run in several boxes at once
  const passes = createPaddockPasses({
    horses,
    pasture: {
      seen: () => pastureHorses.group.visible,
      look: (box) => pastureHorses.look(box),
      call: (box, point) => pastureHorses.call(box, point),
      called: (box) => pastureHorses.called(box),
      jump: (box, point) => pastureHorses.jump(box, point),
      putAt(entry, pose, walkTo) {
        const ok = pastureHorses.putAt(entry, pose, walkTo);
        refreshPasture();
        return ok;
      },
      take(box) {
        const taken = pastureHorses.take(box);
        refreshPasture();
        return taken;
      },
    },
    door: (box, open) => api.setPastureDoor(box, open, { animate: true }),
    onJump: () => {
      blink = { t: 0 };
    },
  });
  // the veil over the jump of a horse that was called too far (a triangle: closed in the middle)
  let blink = null;
  const BLINK_S = 0.6;
  // the leader and her lead rope (STA-028): one figure and one band for the scene, shown only while a
  // wash or a move-in runs (the sequences set them)
  const leader = createLeader({ level, release });
  const rope = createRopeMesh();
  rope.mesh.visible = false;
  const ropePoints = Array.from({ length: ROPE_POINTS }, () => ({ x: 0, y: 0, z: 0 }));
  let ledBox = null; // the box of the horse that she leads
  let ropeOn = false;
  const sequences = createSequences({
    horse: horses.horse,
    leader: (pose) => {
      const floor = pose && ledBox ? horses.floor(ledBox, pose.z) : 0;
      leader.setPose(pose && { ...pose, floor });
      horses.setLeaderSpot(pose, floor);
    },
    halter: (box, t) => {
      ledBox = box;
      horses.setHalter(box, t);
    },
    rope: (on) => {
      ropeOn = on;
      if (!on) rope.setVisible(false);
    },
    portion: (kind) => setPortion(kind),
    eat: (box, on, seconds) => horses.setEating(box, on, seconds),
    outdoors: (on) => horses.showOnly(on ? (sequences.state?.box ?? null) : null),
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
    reducedMotion,
  });
  scene.add(leader.object, rope.mesh);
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
    pastureHorses.group,
  );
  const fixBounds = (object) => {
    if (object.isInstancedMesh) object.boundingSphere = BOUNDS.clone();
  };
  scene.traverse(fixBounds);
  // every other material of the stable gets the off plane too: one clipping setup in the stable, so the
  // materials that look alike keep sharing a shader program (the plane count is part of the program).
  for (const child of scene.children) {
    if (child === horses.group || child === pastureHorses.group) continue;
    child.traverse((object) => {
      for (const material of [object.material ?? []].flat()) {
        if (!material.clippingPlanes) material.clippingPlanes = [offPlane];
      }
    });
  }
  // The horses are never cut, but their materials (made by the horse module, new ones with every tier
  // change or new horse) carry the off plane too: the leader, the rope and the horses are made of the same
  // material kinds and share their shader programs, which only works with the same plane count.
  const keepOff = (object) => {
    if (!object.material) return;
    for (const material of [object.material].flat()) {
      if (!material.clippingPlanes) material.clippingPlanes = [offPlane];
    }
  };
  const clipHorses = () => {
    horses.group.traverse(keepOff);
    pastureHorses.group.traverse(keepOff);
  };
  clipHorses();

  // state of the boxes: what is shown now (tweens) and what it runs to
  const boxes = Array.from({ length: BOX_COUNT }, () => ({
    front: createTween(1),
    door: createTween(0),
    pastureDoor: createTween(0),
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
    const oldOutdoor = outdoorMesh.geometry;
    outdoorMesh.geometry = buildOutdoorGeometry(level, portion);
    release(oldOutdoor);
    pasture.setLevel(level);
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
    pastureHorses.setLevel(level);
    leader.setLevel(level);
    dust.points.visible = levelRules(level).dust;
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
    focus: null, // { box, mode, rect, cameraSize } of the last setFocus
    key: null, // what the last setFocus asked for (the same request starts nothing new)
    arrivedPending: false,
    lastCamera: null,
  };
  const settledListeners = new Set();
  // the camera's walk round the horse of the close view (STA-031); `yaw` is never saved
  // glide: { from, to, t, seconds }; hold: { box, size, yaw }, the cut of a view that the camera leaves
  // by a glide (kept, fading out over the glide, so that no wall pops in while the camera is behind it)
  const orbit = { yaw: 0, glide: null, cut: false, hidden: [], posed: 0, hold: null };
  const resetOrbit = () => {
    orbit.yaw = 0;
    orbit.glide = null;
  };
  /** The cut that is in effect now, as the hold of a camera glide that is about to start (or null). */
  const holdOfCut = () => {
    const f = cam.focus;
    if (!orbit.cut || f?.mode !== 'close') return null;
    return { box: f.box, size: shotSize(f.box, f.cameraSize), yaw: orbit.yaw };
  };
  const viewSize = () => {
    const size = renderer.getSize?.(new THREE.Vector2());
    return size && size.x > 0 && size.y > 0
      ? { width: size.x, height: size.y }
      : { width: FULL_VIEW.width, height: FULL_VIEW.height };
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

  /** The size the close shot is made for: the animal's own, or `cameraSize` when the caller fixes it. */
  const shotSize = (box, cameraSize) => cameraSize ?? horses.horse(box)?.size ?? 'horse';

  function targetPose(box, mode, rect, cameraSize = null) {
    if (mode === 'aisle') return aisleShot(STABLE_LAYOUT, box);
    const yaw = cam.focus?.box === box && cam.focus.mode === 'close' ? orbit.yaw : 0;
    return orbitShot(STABLE_LAYOUT, box, shotSize(box, cameraSize), rect, yaw);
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
    return run !== null && run.kind !== 'saddleUp' && run.kind !== 'halterOn';
  };

  /** The view after the run: the close view of the box (aisle shot without a horse) or the aisle shot. */
  function afterRun() {
    const f = after;
    const mode = f.mode === 'close' && horses.horse(f.box) ? 'close' : 'aisle';
    return {
      pose: targetPose(f.box, mode, f.rect, f.cameraSize),
      cutBox: mode === 'close' ? f.box : null,
    };
  }

  function followCamera(pose) {
    cam.glide = null;
    cam.pose = { position: pose.position, target: pose.target, velocity: ZERO_VELOCITY };
  }

  /** The run is over: the camera is on the view after it, which counts as the last setFocus. */
  function endRunCamera() {
    resetOrbit();
    const { pose, cutBox } = afterRun();
    const mode = cutBox === null ? 'aisle' : 'close';
    followCamera(pose);
    cam.arrivedPending = true;
    cam.focus = { box: after.box, mode, rect: after.rect, cameraSize: after.cameraSize };
    const size = mode === 'close' ? shotSize(after.box, after.cameraSize) : '-';
    cam.key = focusKey(mode, after.box, size, after.rect);
    horses.setFocus(after.box);
    after = null;
  }

  /** The nearest whole round of a yaw (the aisle side). */
  const nearestRound = (yaw) => Math.round(yaw / TWO_PI) * TWO_PI;
  /** True when the camera stands (or turns) away from the aisle side of the close view. */
  const atSide = (yaw) => Math.abs(yaw - nearestRound(yaw)) > 1e-6;

  /**
   * The first leg of a glide that starts at a side view: the camera walks round the horse back to the
   * aisle side on the circle (the pose of `orbitShot` in each frame), never on the chord through the
   * wall; the glide to its target starts from where it ends. `focus` is the close view that is left.
   */
  function arcLeg(focus, yaw) {
    const size = shotSize(focus.box, focus.cameraSize);
    // where the camera is now differs from the shot at its yaw while it is still in a glide (a resize):
    // the difference fades out over the arc, so the first frame does not step
    const shot = orbitShot(STABLE_LAYOUT, focus.box, size, focus.rect, yaw);
    const gap = (now, wanted) => ({
      x: now.x - wanted.x,
      y: now.y - wanted.y,
      z: now.z - wanted.z,
    });
    return {
      offset: {
        position: gap(cam.pose.position, shot.position),
        target: gap(cam.pose.target, shot.target),
      },
      box: focus.box,
      size,
      rect: focus.rect,
      from: yaw,
      to: nearestRound(yaw),
      yaw,
      t: 0,
      seconds: reducedMotion() ? GLIDE.reduced : TUNING.stable.orbit.stopGlideS,
    };
  }

  function stepArc(step) {
    const g = cam.glide;
    const arc = g.arc;
    arc.t = Math.min(1, arc.t + step / arc.seconds);
    arc.yaw =
      arc.t >= 1 ? arc.to : arc.from + (arc.to - arc.from) * (arc.t * arc.t * (3 - 2 * arc.t));
    const shot = orbitShot(STABLE_LAYOUT, arc.box, arc.size, arc.rect, arc.yaw);
    const left = 1 - arc.t * arc.t * (3 - 2 * arc.t); // the share of the gap to the shot that is left
    const shifted = (point, gap) => ({
      x: point.x + gap.x * left,
      y: point.y + gap.y * left,
      z: point.z + gap.z * left,
    });
    cam.pose = {
      position: shifted(shot.position, arc.offset.position),
      target: shifted(shot.target, arc.offset.target),
      velocity: ZERO_VELOCITY,
    };
    if (arc.t >= 1) {
      g.arc = null;
      // the camera is at the aisle side now: the cut of the side view is over (the hold would bring
      // it back at full strength for the rest of the glide)
      orbit.hold = null;
      g.from = { position: shot.position, target: shot.target, velocity: ZERO_VELOCITY };
    }
  }

  /** The yaw one step on, the pose of the orbit shot, the cut plane and the horses that are left out. */
  function stepOrbit(step) {
    const f = cam.focus;
    const active = f?.mode === 'close' && !walkRunning();
    if (orbit.glide) {
      const g = orbit.glide;
      g.t = Math.min(1, g.t + step / g.seconds);
      orbit.yaw = g.t >= 1 ? g.to : g.from + (g.to - g.from) * (g.t * g.t * (3 - 2 * g.t));
      if (g.t >= 1) orbit.glide = null;
    }
    if (!cam.glide) orbit.hold = null;
    const hold = orbit.hold;
    const engage = hold
      ? cutEngage(cam.glide.arc ? cam.glide.arc.yaw : hold.yaw) * (1 - cam.glide.t)
      : active
        ? cutEngage(orbit.yaw)
        : 0;
    if (active && !cam.glide && orbit.yaw !== orbit.posed) {
      const shot = targetPose(f.box, 'close', f.rect, f.cameraSize);
      cam.pose = { position: shot.position, target: shot.target, velocity: ZERO_VELOCITY };
    }
    orbit.posed = active ? orbit.yaw : 0;
    let hidden = [];
    if (engage > 0) {
      const cutBox = hold ? hold.box : f.box;
      const size = hold ? hold.size : shotSize(f.box, f.cameraSize);
      const full = blendedCutPlane(cam.pose, cutBox, size, engage);
      cutPlane.normal.set(full.normal.x, 0, full.normal.z);
      cutPlane.constant = full.constant;
      const sizes = Object.fromEntries(horses.boxes().map((b) => [b, horses.horse(b).size]));
      hidden = hiddenBoxes(cam.pose, cutBox, size, sizes);
    } else {
      cutPlane.normal.set(0, 0, 1);
      cutPlane.constant = CUT_OFF;
    }
    orbit.cut = engage > 0;
    if (hidden.join() !== orbit.hidden.join()) {
      orbit.hidden = hidden;
      horses.setHidden(hidden);
    }
  }

  const gpuObjects = () => collectGpuObjects(scene);
  // files prepared for another level than the one that is built: fetch the right ones
  if (assets && assets.level !== level) requestTier();

  /** Leader and rope after the horses moved: the ring of the halter is where her right hand goes. */
  function updateLeader(step) {
    const ring = ropeOn && ledBox ? horses.ring(ledBox) : null;
    leader.setRing(ring);
    leader.update(step);
    if (ring && leader.state()) {
      const { right, left } = leader.hands();
      ropeCurve(ring, right, left, ropePoints);
      rope.setCurve(ropePoints);
      rope.setVisible(true);
    } else rope.setVisible(false);
  }

  /** The ring of the halter and the hand on the rope while the rope is drawn, else null. */
  function leadPoints() {
    if (!ropeOn || !ledBox || !leader.state() || !rope.mesh.visible) return null;
    const ring = horses.ring(ledBox);
    const hand = leader.hands()?.right;
    if (!ring || !hand) return null;
    const plain = ({ x, y, z }) => ({ x, y, z });
    return { ring: plain(ring), hand: plain(hand) };
  }

  const compileRoot = {
    traverse(fn) {
      clipHorses();
      scene.traverseVisible(fn);
      // the leader and her rope are hidden most of the time: their programs are built with the
      // rest, not with the first step outdoors (STA-028)
      if (!leader.object.visible) leader.object.traverse(fn);
      if (!rope.mesh.visible) fn(rope.mesh);
      // the horses on the pasture are drawn later: their programs are built with the rest (without
      // a horse there is nothing to build; horses that come later share the programs of the horses
      // in the boxes: stable-budget.test.js checks that for every level, STA-033b)
      if (!pastureHorses.group.visible && pastureHorses.boxes().length > 0) {
        pastureHorses.group.traverse(fn);
      }
    },
    // the lights are the scene's (see world.js: compileRoot)
    traverseVisible() {},
  };

  let lastRoster = null; // the last roster that setRoster was given (see setPastureHorses)
  const pastureFrustum = new THREE.Frustum();
  const pastureMatrix = new THREE.Matrix4();
  /**
   * From the yard only the horses in the picture are drawn, as many as the limit holds (STA-033a): what is
   * left of `pastureTriangles` after everything else that is drawn (the stable, the yard, the pasture, the
   * led horse with its real tack and blanket, the leader, the rope). Every frame, so the tack and the
   * blanket of the led horse count as they are. The camera is the one of this frame (placed before the pasture is culled).
   */
  function pastureCullView(withCamera) {
    const camera = withCamera ? cam.lastCamera : null;
    if (!camera || !pastureHorses.group.visible) return null;
    let allowance = Infinity;
    if (!pastureView) {
      pastureHorses.group.visible = false;
      allowance = (STABLE_LIMITS[level]?.pastureTriangles ?? Infinity) - visibleTriangles(scene);
      pastureHorses.group.visible = true;
    }
    pastureMatrix.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    pastureFrustum.setFromProjectionMatrix(pastureMatrix);
    return { frustum: pastureFrustum, allowance };
  }

  /** The horses on the pasture are drawn from the yard and in the pasture view (rule 44). */
  function refreshPasture() {
    // the tufts and flowers are for the pasture view; from the yard the horses of the pasture come first (rule 44)
    pasture.setDetailsShown(pastureView);
    // and the pasture is drawn first only there: the grass would else be filled over the meadow twice
    pasture.setDrawnFirst(pastureView);
    pastureHorses.setShown(
      pastureShown({ outdoors: cam.pose.position.x < 0, pastureView }) &&
        pastureHorses.boxes().length > 0,
    );
  }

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
        orbit: {
          yaw: orbit.yaw,
          cut: orbit.cut,
          hiddenHorses: [...orbit.hidden],
          turning: orbit.glide !== null,
        },
        camera: { outdoors: cam.pose.position.x < 0 },
        pasture: {
          view: pastureView,
          shown: pastureHorses.group.visible,
          passes: [...passes.boxes()].sort((a, b) => a - b),
          // `screen`: where the body centre (1 m high) is on the screen (CSS pixels), for the browser test
          horses: pastureHorses
            .debug()
            .map((h) => ({ ...h, screen: api.project({ x: h.x, y: 1.0, z: h.z }) })),
        },
        leader: leader.state(),
        // the ring of the halter and the right hand on the rope (world points) while the rope is shown
        lead: leadPoints(),
        runPlaying: sequences.playing,
        run: sequences.state,
        // the kind of concentrate feed shown in the trough of the feeding place, or null
        portion,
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
    /** The paddock door in the rear wall of `box` (STA-033a): opens out to the pasture. */
    setPastureDoor(box, open, { animate = false } = {}) {
      checkBox(box);
      const tween = boxes[box - 1].pastureDoor;
      if (aim(tween, open ? 1 : 0, TRANSITION_S.door, animate)) pasture.setDoor(box, tween.value);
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
        pastureDoor: b.pastureDoor.target === 1,
      };
    },

    /**
     * Shows the horses of `StableView.boxes` (the only way the state of the savegame gets into the
     * scene): horses, dirt, sweat, blanket and head; box state and supplies of every box.
     */
    setRoster(rosterIn, { animate = false } = {}) {
      lastRoster = rosterIn;
      // a horse that is on the pasture, or on its way through the paddock door, is not in its box (rule 43):
      // the box shows no horse but keeps its state (dirt, hay, water) and its name sign
      const out = new Set([...pastureHorses.boxes(), ...passes.comingIn()]);
      const targets = rosterTargets(rosterIn).map((t, i) =>
        out.has(i + 1) ? { ...t, horse: null } : t,
      );
      targets.forEach((t, i) => {
        const box = i + 1;
        if (!t.horse && horses.horse(box) && !out.has(box)) sequences.abortFor(box);
        api.setBoxState(box, t.boxState, { animate });
        api.setSupplies(box, { hay: t.hay, water: t.water }, { animate });
      });
      horses.apply(targets);
      clipHorses();
      // the close view follows the animal: another size → another shot, a horse that left → the aisle
      // (a run keeps the camera and looks at the view after it when it ends)
      const f = cam.focus;
      if (!walkRunning() && f && f.mode === 'close') {
        const now = horses.horse(f.box);
        if (!now) api.setFocus(f.box, 'aisle');
        else if (cam.key !== focusKey(f.mode, f.box, shotSize(f.box, f.cameraSize), f.rect)) {
          api.setFocus(f.box, 'close', { viewRect: f.rect, cameraSize: f.cameraSize });
        }
      }
    },
    /**
     * The camera glides to the aisle shot or the close shot of `box` (a free box has no close
     * shot). `viewRect` is the free area of the screen (see stable-camera.js); without it the whole
     * view counts. `immediate` puts the camera there at once. `cameraSize` ('horse') frames a pony
     * from the distance of a horse (the appearance editor, so the size difference shows).
     */
    setFocus(box, mode = 'aisle', { viewRect = null, immediate = false, cameraSize = null } = {}) {
      checkBox(box);
      if (mode === 'run') {
        // the focus of a run: only for the box that runs, and it changes nothing
        if (walkRunning() && sequences.state.box === box) return;
        throw new Error(`Box ${box} has no run`);
      }
      if (mode !== 'aisle' && mode !== 'close') throw new Error(`Unknown view "${String(mode)}"`);
      if (mode === 'close' && !horses.horse(box)) throw new Error(`Box ${box} has no horse`);
      const fromPasture = pastureView;
      if (pastureView) {
        pastureView = false;
        horses.setSuppressed(false);
      }
      const rect = viewRect ?? wholeView();
      if (walkRunning()) {
        after = { box, mode, rect, cameraSize }; // the camera stays with the horse; this is where it goes after
        return;
      }
      const size = mode === 'close' ? shotSize(box, cameraSize) : '-';
      // the aisle shot does not depend on the free area, so a resize must not start a glide
      const key = focusKey(mode, box, size, rect);
      if (key === cam.key && !immediate) return;
      const left = cam.focus;
      const leftYaw = orbit.yaw;
      // an arc that still runs (Back twice, a resize in the walk back) is carried on into the new glide
      let arc = immediate ? null : (cam.glide?.arc ?? null);
      if (mode !== 'close' || left?.box !== box || left.mode !== 'close') {
        const hold = immediate ? null : (orbit.hold ?? holdOfCut());
        if (!immediate && !arc && left?.mode === 'close' && atSide(leftYaw)) {
          arc = arcLeg(left, leftYaw);
        }
        resetOrbit();
        orbit.hold = hold;
      }
      sequences.endTail(); // a new view: the leader is seen only in the sequences (rule 38)
      const quick = reducedMotion();
      const animate = !quick && !immediate;
      const to = targetPose(box, mode, rect, cameraSize);
      horses.setFocus(box);
      cam.key = key;
      cam.focus = { box, mode, rect, cameraSize };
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
      // a resize at a side view stays on its circle: the corridor of the aisle does not apply there
      const free =
        fromPasture ||
        (!arc && mode === 'close' && left?.box === box && left.mode === 'close' && atSide(leftYaw));
      cam.glide = {
        from,
        to,
        t: 0,
        seconds: glideSeconds(from.position.x, box, { reducedMotion: quick }),
        arc,
        free,
      };
    },
    /**
     * The horses on the pasture (STA-033a): `entries` is [{ box, appearance: { size, coat, marking }, blanket }];
     * they graze, walk and drink by themselves (pasture-motion.js), and are drawn from the yard (the camera
     * outdoors) and in the pasture view. A horse on the pasture is not in its box (rule 43): the box
     * shows no horse as long as the horse is out, whatever the roster says, and gets it back when it is not.
     */
    setPastureHorses(entries) {
      // a horse in a pass belongs to the pass (it goes out or comes in through its door): no copy of it here
      const inPass = new Set(passes.boxes());
      pastureHorses.set(
        (entries ?? []).filter((e) => !inPass.has(e.box)),
        { keep: inPass },
      );
      refreshPasture();
      // the boxes of the horses that went out show no horse, those of the horses that came back do
      if (lastRoster) api.setRoster(lastRoster);
    },
    /**
     * A pass through the paddock door of `box` (STA-033b, rules 42 and 43): 'out' leads the horse of the box
     * out to the pasture (it is a horse of the pasture at the end), 'in' fetches the horse of the pasture
     * to its box. Returns `{ done: Promise<{ done: boolean }> }`; `done: false`: there was no horse for the
     * pass. The save data is not touched: the caller writes the place of the horse when the pass starts.
     */
    paddockPass(kind, box) {
      checkBox(box);
      if (kind !== 'out' && kind !== 'in') throw new Error(`Unknown pass "${String(kind)}"`);
      const handle = passes.start(kind, box);
      return handle;
    },
    /** Brings every pass to its end at once (the context was lost, or the app is not shown). */
    settlePasses() {
      passes.settleAll();
      if (lastRoster) api.setRoster(lastRoster);
    },
    /** The boxes with a pass that runs. */
    passBoxes: () => [...passes.boxes()].sort((a, b) => a - b),
    /**
     * The camera of the pasture view (STA-033a): it glides to the viewpoint that shows the whole pasture
     * (`viewRect` is the free area of the screen), the horses in the boxes are off; `immediate` puts it
     * there at once. `setPastureView(false)` only gives the horses of the boxes back: the camera goes on
     * with the next setFocus. Nothing happens during a run.
     */
    setPastureView(on, { viewRect = null, immediate = false, veil = false } = {}) {
      if (on && veil && !reducedMotion() && !walkRunning()) {
        // the cut from the paddock door to the pasture view: the picture closes, the camera is there at the
        // middle of the blink, the picture opens (no glide through the wall)
        blink = { t: 0, onMid: () => api.setPastureView(true, { viewRect, immediate: true }) };
        return;
      }
      if (!on) {
        pastureView = false;
        horses.setSuppressed(false);
        refreshPasture();
        return;
      }
      if (walkRunning()) return;
      pastureView = true;
      horses.setSuppressed(true);
      refreshPasture();
      resetOrbit();
      orbit.hold = null;
      sequences.endTail();
      const animate = !reducedMotion() && !immediate;
      for (let b = 1; b <= BOX_COUNT; b += 1) api.setFront(b, true, { animate });
      cam.key = null; // the next setFocus starts its glide
      cam.focus = null;
      horses.setFocus(null);
      const to = pastureShot(STABLE_LAYOUT, viewRect ?? wholeView());
      if (!animate) {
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
      cam.glide = { from, to, t: 0, seconds: GLIDE.max, arc: null, free: true };
    },
    /**
     * Walks the camera round the horse of the close view to `yaw` (rad, 0 the aisle side, growing to
     * the left, unbounded). With `animate` it glides there (the whole way back for 0: to the nearest
     * round), else it is there at once and a running glide ends. While the camera glides (a resize,
     * a new box) the yaw is there at once and the glide is retargeted to the shot at that yaw; the cut
     * of the old yaw fades out over the rest of the glide. Returns false and changes nothing outside
     * the close view and during a run.
     */
    setOrbit(yaw, { animate = false } = {}) {
      const f = cam.focus;
      if (!f || f.mode !== 'close' || walkRunning()) return false;
      if (cam.glide) {
        const g = cam.glide;
        const wasYaw = orbit.yaw;
        const toRound = !atSide(yaw);
        // a glide that flies in from the aisle side (or another box) cannot take a side view: the
        // camera would cross the wall on the chord
        if (!g.free && !toRound) return false;
        const hold = orbit.hold ?? holdOfCut();
        orbit.glide = null;
        orbit.yaw = yaw;
        g.to = targetPose(f.box, 'close', f.rect, f.cameraSize);
        if (g.free && toRound) {
          if (atSide(wasYaw)) g.arc = arcLeg(f, wasYaw);
          g.free = false;
        }
        orbit.hold = hold && cutEngage(orbit.yaw) === 0 ? hold : null;
        return true;
      }
      if (!animate) {
        orbit.glide = null;
        orbit.yaw = yaw;
        return true;
      }
      const to = yaw === 0 ? Math.round(orbit.yaw / TWO_PI) * TWO_PI : yaw;
      const seconds = reducedMotion() ? GLIDE.reduced : TUNING.stable.orbit.stopGlideS;
      orbit.glide = to === orbit.yaw ? null : { from: orbit.yaw, to, t: 0, seconds };
      return true;
    },
    /** The yaw of the camera round the horse now (0 on the aisle side). */
    orbitYaw() {
      return orbit.yaw;
    },
    /**
     * Where the horse of `box` stands for the hint of the walk round it: `centre` ({ x, z }, the
     * middle of its hull) and the world point of each of its 14 spots (the middle of its capsule).
     */
    orbitSpots(box) {
      checkBox(box);
      const horse = horses.horse(box);
      if (!horse) return { centre: null, spots: {} };
      const spots = {};
      for (const v of horseVolumes(horse)) {
        if (v.owner !== 'spot') continue;
        spots[v.spot] = {
          x: (v.a.x + v.b.x) / 2,
          y: (v.a.y + v.b.y) / 2,
          z: (v.a.z + v.b.z) / 2,
        };
      }
      return { centre: horseCentre(box, horse.size), spots };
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
      if (kind === 'saddleUp' || kind === 'halterOn') return sequences.play(kind, box, opts);
      const before = after;
      const f = cam.focus;
      const rect = f?.mode === 'close' ? f.rect : wholeView();
      after = {
        box,
        mode: kind === 'moveIn' ? 'aisle' : 'close',
        rect,
        cameraSize: f?.cameraSize ?? null,
      };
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
        closeTarget: plain(
          targetPose(box, 'close', focus, cam.focus?.box === box ? cam.focus.cameraSize : null)
            .target,
        ),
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
    pick(ray, filter, { box = null, tool, open } = {}) {
      if (filter === 'box') {
        const hit = pickBox(ray);
        return hit === null ? null : { kind: 'box', box: hit };
      }
      if (!PICK_FILTERS.includes(filter)) throw new Error(`Unknown pick filter ${String(filter)}`);
      const target = hitBox(box);
      // the tool is checked for every call, whether or not there is a box to look at
      if (target === null) return pickHit([], ray, filter, { tool, open });
      const hit = pickHit(hitVolumes(target), ray, filter, { tool, open });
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
        if (advance(b.pastureDoor, step)) pasture.setDoor(i + 1, b.pastureDoor.value);
        moved = advance(b.hay, step) || moved;
        moved = advance(b.water, step) || moved;
        moved = advance(b.look, step) || moved;
        if (moved) show(i + 1);
      });
      sequences.update(step);
      passes.update(step);
      if (blink) {
        blink.t += step;
        const u = blink.t / BLINK_S;
        if (u >= 0.5 && blink.onMid) {
          const onMid = blink.onMid;
          blink.onMid = null;
          onMid();
        }
        if (u >= 1) {
          blink = null;
          setVeil(0);
        } else setVeil(1 - Math.abs(2 * u - 1));
      }
      horses.update(step);
      // the camera of this frame is placed first: the pasture is shown and culled for the picture that is
      // drawn (not for the one before)
      if (cam.glide) {
        if (cam.glide.arc) stepArc(step);
        else {
          cam.glide.t = Math.min(1, cam.glide.t + step / cam.glide.seconds);
          if (cam.glide.t >= 1) arrive();
          else {
            const { from, to, t, seconds, free } = cam.glide;
            cam.pose = glidePose(from, to, t, seconds, { corridor: !free });
          }
        }
      }
      stepOrbit(step);
      if (camera) {
        camera.position.set(cam.pose.position.x, cam.pose.position.y, cam.pose.position.z);
        camera.lookAt(cam.pose.target.x, cam.pose.target.y, cam.pose.target.z);
        camera.updateMatrixWorld();
        cam.lastCamera = camera;
        if (veilCoverNow > 0) placeVeil(camera);
      }
      refreshPasture();
      clipHorses();
      updateLeader(step);
      // the horses of the pasture are culled before they are animated (no old pose on the first frame
      // that a horse is drawn again) and after all else is placed: the picture of this frame.
      // The allowance is measured before `effects.update`, so straw bursts count one frame late; straw is
      // not used outdoors today, so the lag is accepted.
      pastureHorses.update(step, cam.pose.position, () => pastureCullView(Boolean(camera)));
      effects.update(step);
      if (dust.points.visible) dust.update(step);
      if (cam.arrivedPending) fireSettled();
    },

    dispose() {
      disposed = true;
      tierToken += 1;
      sequences.settle();
      sequences.dryAll();
      renderer.localClippingEnabled = hadLocalClipping;
      horses.dispose();
      pastureHorses.dispose();
      leader.dispose();
      rope.dispose(release);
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
