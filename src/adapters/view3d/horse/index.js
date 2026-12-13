// Procedural 3D horse (three.js adapter). Pure computations live in motion.js (+ legs.js, gaits.js,
// poses.js), ik.js, life.js (hair springs, blink, breathing; + spring.js, schedule.js), seat.js and
// coats.js; this file turns them into bone rotations and shader uniforms.
//
//   const horse = createHorse({ coat: 'bay', marking: 'star', quality: 'medium' });
//   scene.add(horse.object);          // origin on the ground below the forelegs, faces +Z
//   horse.update(dt, sim.horse);      // gait, jump, hop and refusal animation
//   horse.footfalls                   // footfalls of the last update (for dust and sound), see below
//
// Footfalls: after update(), `horse.footfalls` lists what touched the ground in this frame (the
// array and its events are reused by the next update, so copy what you keep):
// { kind: 'step' | 'landing', leg: 0..3 (LF, RF, LH, RH),
// gait, strength: 0..1, x, y, z } with the contact point in the local frame of horse.object
// (y = the ground level there). 'landing' events come in pairs per jump: forelegs (strength 1) and
// hindlegs (0.65). horse.footfallWorld(event, out) converts a point to world space with the
// CURRENT position and heading of horse.object, so call it after the object has been placed.
// `onFootfall(gait, leg)` is still called for 'step' events (sound).
//
// Stable additions (STA-005, see docs/specs/pferdestall/architecture.md); a horse without them is
// the riding horse, as before:
//   createHorse({ tier: 'full' | 'calm', geometryCache, cull: false, size })
//   tier       'calm' = one static mesh 'horse-calm' in a fixed pose (no animation work, culled outside
//              the view); horse.setTier(tier) changes it: full → calm glides for 0.4 s (needs
//              update(dt) calls), calm → full is immediate. Call setQuality(level) before setTier.
//   geometryCache  shared geometry per (part, detail, size), see geometry-cache.js; without one the
//              horse keeps a private cache. The owner of a shared cache disposes it after the horses.
//   cull       body and tack are frustum-culled with the fixed horse.boundingSphere
//   size       'horse' (default) or 'pony' (STA-009, profile.js): the pony is built from the same
//              tables through the `place` map of its profile, with the leg meters, the cadence and
//              the jump poses of its size, and the rider's seat lower; horse.size tells what is
//              shown. horse.setAppearance({ size }) changes the size at once: bones, binding,
//              rigs, seat, anchors and geometry follow, and the animal stands calm in the new size
//              (a calm horse is baked again, a glide into the calm pose ends); coat and marking stay.
//   horse.bones (name → bone), horse.boundingSphere, horse.tier
//   care hooks: setCare and emote(kind) work only with `care` (below); the riding horse and the horses
//   of the paddock ignore them and emote returns 0.
//
// Care look of the stable horse (STA-010, docs/specs/pferdestall/STA-010-pflege-optik.md): only with
// createHorse({ care: true }); without `care` the hooks below do nothing (riding horse, paddock).
//   setLook({ dirt, sweat, wet })  dirt per spot (SPOTS of domain/stable/grooming.js), sweat, wet fur
//   setBlanket(on)                 blanket on the barrel ('horse-blanket'; 'horse-calm-blanket' when calm)
//   setTack(t)                     0..1: saddle gear fades in (t > 0 takes the 'tack' geometry and makes
//                                  the reins, t = 0 gives it back); blanket and saddle gear never show
//                                  together. With `care`, the option `tack` only gives the first t.
//   setTack(t, { bridle })         with `bridle: false` the saddle gear shows without bridle and reins
//                                  (STA-028, the horse that is led in the halter); default true
//   setHalter(t)                   0..1: the strong red halter fades in on the head (made when it is
//                                  first shown, t = 0 gives it back); anchor `halterRing` for the
//                                  lead rope; the halter does not need the saddle gear
//   gearState()                    { bridle, halter, fade, bridleFade }: what is set and the dither
//                                  values of saddle part and bridle part
//   shine()                        starts the short shine; it runs with update(dt), not when calm
//   careState()                    copy of the state: dirt, sweat, wet, shine, blanket, tack,
//                                  blanketVisible, tackVisible
//   setCare({ doze, groom })       STA-033c: the doze (head and neck low, ears to the side, eyes half shut, a
//                                  hind leg rested on its toe) and the groom (the neck turned to the side:
//                                  1 the partner stands on the left, −1 on the right, 0 none; the lips nibble)
//   setCare({ head, eating, hoof })  the care posture (STA-011, care-motion.js): head 'manger' | 'trough' |
//                                  'camera' | null (the head turns to the target), eating (now and then a
//                                  round at the hay), hoof 'hoofFL' | 'hoofFR' | 'hoofHL' | 'hoofHR' | null
//                                  (the leg is raised and held); only the given fields change; a horse
//                                  that stands calm only remembers them
//   eatFor(seconds)                a round of eating that takes `seconds` starts now (STA-032b; the head goes
//                                  down to the hay target, one bite, chewing, up); needs `eating` in setCare
//   emote(kind)                    'content' | 'nudge' | 'snort' | 'whinny' | 'full' | 'chew' | 'drink':
//                                  a short movement; returns its duration in s (0 for anything else, and
//                                  without `care`); a calm horse names the duration but does not move;
//                                  'content' calls shine() once
// With `care` the horse has no gestures of motion.js (no scraping, no head shaking: they would look
// like impatience); head turns and ear play come from care-motion.js, blinking, breathing, mane and
// tail go on. The bone `jaw` (lower jaw) turns only for chewing and neighing.
// The values stay across calm, quality and size changes and loss of the 3D context (they live in
// uniforms). Calm: the plain low coat program (no dirt, sweat, wetness, shine), the baked blanket.
//
// Height: the integration puts sim.horse.y on object.position.y; the model does not apply y again
// but keeps stance hooves on the ground (ground = −y in model space).
import * as THREE from 'three';
import { createRider } from '../rider.js';
import { buildBlanketGeometry } from './blanket.js';
import { createRng } from '../textures.js';
import { normalizeAppearance } from './coats.js';
import { bakeSkinnedGeometry } from './calm-geometry.js';
import {
  createLook,
  createShine,
  gearVisibility,
  sanitizeLook,
  startShine,
  stepShine,
  stopShine,
  tackFade,
  unit,
} from './care-look.js';
import { SIZES } from '../../../domain/horse/appearance.js';
import { createGeometryCache } from './geometry-cache.js';
import {
  bitRingPoint,
  buildBodyGeometry,
  buildHalterGeometry,
  buildTackGeometry,
  halterRingPoint,
} from './geometry.js';
import {
  angD,
  hindSweep,
  makeFrontRig,
  makeHindRig,
  scapulaSlide,
  solveFront,
  solveHind,
} from './ik.js';
import {
  applyAppearance,
  applyCareLook,
  createCoatMaterial,
  createCoatUniforms,
  createVertexColorMaterial,
} from './material.js';
import { createJointLimiter, limitJoint } from './joint-limit.js';
import { clamp, lerp, smoothstep } from './math.js';
import {
  createCareMotion,
  reactionDuration,
  setCareWant,
  startEatRound,
  startReaction,
  stepCareMotion,
} from './care-motion.js';
import { NECK_POSE_SPLIT } from './care-neck.js';
import { solveAllGoals, solveGoal } from './care-solve.js';
import { createLife, gestureHead, stepLife } from './life.js';
import { createMotion, neckCarriage, stepMotion } from './motion.js';
import {
  LEG_OFFSET,
  POSE_KEYS,
  POSE_SIZE,
  CONTACT_LEGS,
  CLEARANCE,
  TAKEOFF_CLEAR,
  applyDeep,
  clearanceRaise,
  deepOf,
  holdBackStep,
  holdWeight,
  hoofOfBody,
  applyContact,
  createContactState,
  jumpParam,
  posesFor,
  resetContactState,
  samplePoses,
} from './poses.js';
import { profileFor, restPoint } from './profile.js';
import { EAR_ANCHOR, EYE, createSkeletonBones } from './skeleton.js';
import { reinBoneRest, reinDrape } from './rein-drape.js';
import { createReins } from './reins.js';
import { GRAPHICS_LEVELS } from '../../../application/graphics-levels.js';
import { releaseNow } from '../resilience.js';

const LEG_PREFIX = ['L', 'R', 'L', 'R'];

// Bounding sphere of a horse in the frame of its rig (the horse moves its head down to the grass, so
// it is larger than the standing horse): the skinned meshes are culled with it when `cull` is set.
// Measured: the farthest body vertex is 2.113 m from the centre (stand with gestures, grazing,
// walk, turns).
const BOUNDS = Object.freeze({ center: [0, 1.0, 0], radius: 2.3 });
// Seconds that a horse takes to glide into the calm pose when it changes from 'full' to 'calm'
const CALM_SETTLE_S = 0.4;
// the longest step of one update (s): a long frame (a tab in the background) does not jump
const MAX_DT = 0.1;
const frameDt = (dt) => clamp(dt || 0, 0, MAX_DT);
// The state of the calm pose: standing on four hooves
const HALT = Object.freeze({ gait: 'halt', speed: 0, turnRate: 0, y: 0 });
const TIERS = Object.freeze(['full', 'calm']);

// Dust strength of a footfall per gait (a landing after a jump is always stronger)
const STEP_STRENGTH = { walk: 0.12, trot: 0.5, canter: 0.8, back: 0.1 };
// the free hair on the right side of the neck cannot be pressed into the neck by more than this (rad)
const MANE_PRESS = 0.1;
// … and it cannot swing further along the neck than this (rad)
const MANE_SWING = 0.6;
// Grazing (state.graze 0..1): neck (per neck bone) and head down to the grass, chewing now and
// then; the muzzle ends up about 0.15 m above the ground, 0.55 m in front of the forefeet
const GRAZE = Object.freeze({ neck: [1.0, 0.5, 0.15], head: -0.85, chew: 0.03, chewRate: 1.7 });
const GRAZE_NECK_SUM = GRAZE.neck[0] + GRAZE.neck[1] + GRAZE.neck[2];
// Soft zone of the leg reach (m), see softReach in ik.js. On the ground a small one: a straight
// leg bends by 0.3 rad for the first 3 cm that the hoof lifts, and the hoof path of a long stride
// ends at the full stretch, where a hard limit locks the leg and lets it snap on the next frame.
// In the air a bigger one: the ground target of a hoof is out of reach during a jump, and the leg
// must not lock straight and bend in a single frame when the target comes back. The zone widens
// when the body has risen by AIRBORNE_RAMP (m), so that there is no switch in one frame.
const GROUND_SOFT_REACH = 0.03;
const AIRBORNE_SOFT_REACH = 0.16;
const AIRBORNE_RAMP = 0.15;
const AIRBORNE_RATE = 10; // 1/s, how fast the soft zone follows
// Limit of the leg joints (see joint-limit.js): 0.33 rad per frame and 0.25 rad per frame and
// frame at 60 fps. It smooths the IK kinks of every canter stride (an error of up to about 0.15
// rad). A hoof on the ground gets twice the room: limiting it would make it slide over the ground.
const LEG_JOINT_LIMIT = Object.freeze({ speed: 20, accel: 900 });
const STANCE_LIMIT_FACTOR = 2;
const PI = POSE_KEYS.reduce((o, k, i) => ((o[k] = i), o), {});

function rigPoint(a, parent) {
  return { y: a[1] - parent[1], z: a[2] - parent[2] };
}

/** Occasional ear flick (0 most of the time), k = ear index. */
function earFlick(t, k) {
  const s = Math.sin(t * (0.7 + 0.13 * k) + k * 2.1);
  return s > 0.96 ? (s - 0.96) * 12 : 0;
}

const NO_NECK = Object.freeze([0, 0, 0, 0]);
// the height of the root of the horse: the sinking of a lying pony is in the same proportion
const REST_ROOT_HORSE = profileFor('horse').rest.root[1];
const lieV = new THREE.Vector3();
const HAIR_BONE = /^(tail|mane|forelock)/;
const PROBE_DIRECTIONS = [];
for (let x = -1; x <= 1; x++)
  for (let y = -1; y <= 1; y++)
    for (let z = -1; z <= 1; z++)
      if (x || y || z) PROBE_DIRECTIONS.push(new THREE.Vector3(x, y, z).normalize());

/**
 * The vertices that find the lowest point of a lying body: for every bone, the vertices that reach farthest in
 * 26 directions (in the rest pose, in the frame of the bone), hair excepted.
 */
function makeLieProbes(mesh) {
  const geometry = mesh.geometry;
  const { position, skinIndex, skinWeight } = geometry.attributes;
  if (!position || !skinIndex) return Object.assign([], { geometry });
  const bones = mesh.skeleton.bones;
  const best = new Map(); // bone index → { score[26], vertex[26] }
  const v = new THREE.Vector3();
  for (let i = 0; i < position.count; i++) {
    let dominant = -1;
    let weight = -1;
    for (let k = 0; k < 4; k++) {
      const w = skinWeight.getComponent(i, k);
      if (w > weight) {
        weight = w;
        dominant = skinIndex.getComponent(i, k);
      }
    }
    if (dominant < 0 || HAIR_BONE.test(bones[dominant]?.name ?? '')) continue;
    // in the frame of the bone (the rest position of the bone is its offset in the bind pose)
    v.fromBufferAttribute(position, i).sub(bones[dominant].userData.rest ?? new THREE.Vector3());
    let entry = best.get(dominant);
    if (!entry) {
      entry = {
        score: PROBE_DIRECTIONS.map(() => -Infinity),
        vertex: PROBE_DIRECTIONS.map(() => -1),
      };
      best.set(dominant, entry);
    }
    for (let d = 0; d < PROBE_DIRECTIONS.length; d++) {
      const score = v.dot(PROBE_DIRECTIONS[d]);
      if (score > entry.score[d]) {
        entry.score[d] = score;
        entry.vertex[d] = i;
      }
    }
  }
  const indices = new Set();
  for (const entry of best.values()) for (const i of entry.vertex) if (i >= 0) indices.add(i);
  return Object.assign([...indices], { geometry });
}

export function createHorse(options = {}) {
  // `release` frees GPU objects that are replaced on a quality change (see createGpuEpoch)
  const {
    quality: q0 = 'medium',
    rider: withRider = true,
    // saddle, bridle and reins; a grazing horse has none (see grazing.js)
    tack: withTack = true,
    release = releaseNow,
    rng = createRng(options.seed ?? 7),
    // cast shadows (default: from medium up); the horses of the paddock do not
    castShadow = null,
    // STA-005: shared geometry (the owner calls geometryCache.dispose() after the horses), frustum
    // culling with a fixed bounding sphere, size and tier; without them a horse is the riding horse
    geometryCache = null,
    cull = false,
    tier: tier0 = 'full',
    // STA-010: the stable horse with the care look (dirt, sweat, wetness, shine, blanket, saddle gear)
    care: withCare = false,
  } = options;
  const care = withCare === true;
  // the shown size (profile.js); the geometry keys carry it
  let profile = profileFor(options.size);
  let size = profile.size;
  // distance body centre → simulation reference point (ground below the forelegs)
  let originOffset = profile.rest.front.hoof[2];
  let poses = posesFor(profile); // key poses and hoof reference points of the size
  const ownCache = !geometryCache;
  const cache = geometryCache ?? createGeometryCache({ release });
  let tier = TIERS.includes(tier0) ? tier0 : 'full'; // the tier that was asked for last
  // what is shown: 'full', 'settle' (full → calm glide) or 'calm'
  let phase = 'full';
  let level = GRAPHICS_LEVELS.includes(q0) ? q0 : 'medium';
  let appearance = normalizeAppearance(options);

  const object = new THREE.Group();
  object.name = 'horse';
  const rig = new THREE.Group();
  rig.name = 'horse-rig';
  rig.position.z = -originOffset;
  object.add(rig);

  const skel = createSkeletonBones(profile);
  const B = skel.bones;
  rig.add(skel.root);
  object.updateMatrixWorld(true);
  const skeleton = new THREE.Skeleton(skel.list);

  // the care look: what the caller set, whether the blanket is wanted, how much of the saddle gear is
  // there (0..1; with `care` the option `tack` only gives the first value) and the shine
  let look = createLook();
  let blanketWanted = false;
  let tackT = care && withTack ? 1 : 0;
  const shine = createShine();
  let bridleWanted = true; // the bridle (with the reins) belongs to the saddle gear that shows
  const fade = { uFade: { value: tackFade(tackT) }, uBridle: { value: tackFade(tackT) } };
  // the halter (STA-028): its own dither, it shows without the saddle gear
  let halterT = 0;
  const halterFade = { uFade: { value: 0 }, uBridle: { value: 0 } };

  const uniforms = createCoatUniforms({ care });
  applyAppearance(uniforms, appearance);
  // the geometry of a mesh that draws nothing (not bound yet, or the horse is calm); never drawn
  const emptyGeometry = new THREE.BufferGeometry();
  const body = new THREE.SkinnedMesh(emptyGeometry, new THREE.MeshBasicMaterial());
  body.name = 'horse-body';
  // bandages are part of the tack geometry, so a horse without tack has none
  // (the stable horse makes it when the saddle gear shows for the first time, see ensureTack)
  let tack =
    withTack && !care ? new THREE.SkinnedMesh(emptyGeometry, new THREE.MeshBasicMaterial()) : null;
  if (tack) tack.name = 'horse-tack';
  const addToRig = (m) => {
    m.frustumCulled = cull;
    if (cull)
      m.boundingSphere = new THREE.Sphere(new THREE.Vector3(...BOUNDS.center), BOUNDS.radius);
    rig.add(m);
  };
  addToRig(body);
  if (tack) addToRig(tack);
  // the shared geometries that this horse holds (cache keys), null = none
  const held = {
    body: null,
    tack: null,
    calm: null,
    blanket: null,
    calmBlanket: null,
    halter: null,
  };
  const cacheKey = (part, detail) => ({ part, detail, size });
  let materialLevel = null; // the level that the materials of body and tack were made for
  let calmMesh = null; // 'horse-calm', made when the horse is calm for the first time
  // care gear (STA-010): the meshes are made when they are needed the first time
  let blanketMesh = null; // 'horse-blanket', skinned, full and blend tier
  let calmBlanketMesh = null; // 'horse-calm-blanket', baked, calm tier
  let tackOn = withTack && !care; // the saddle gear holds its geometry and is drawn
  let blanketSkinned = false; // the skinned blanket holds its geometry and is drawn
  let tackMaterialLevel = null;
  let halterMesh = null; // made when the halter shows for the first time (ensureHalter)
  let halterOn = false; // the halter holds its geometry and is drawn
  let halterMaterialLevel = null;
  let blanketMaterialLevel = null;

  // leg rigs in the local frames of spineFront / spineRear
  let frontRig = null;
  let hindRig = null;
  const legX = [0, 0, 0, 0];
  const legZ = [0, 0, 0, 0];
  /** Rigs and hoof positions from the rest pose of the profile (made again on a size change). */
  function makeRigs() {
    const R = profile.rest;
    const F = R.front;
    const H = R.hind;
    frontRig = makeFrontRig(
      rigPoint(F.scapula, R.spineFront),
      rigPoint(F.shoulder, R.spineFront),
      rigPoint(F.elbow, R.spineFront),
      rigPoint(F.knee, R.spineFront),
      rigPoint(F.fetlock, R.spineFront),
      rigPoint(F.hoof, R.spineFront),
    );
    hindRig = makeHindRig(
      rigPoint(H.hip, R.spineRear),
      rigPoint(H.stifle, R.spineRear),
      rigPoint(H.hock, R.spineRear),
      rigPoint(H.fetlock, R.spineRear),
      rigPoint(H.hoof, R.spineRear),
    );
    legX[0] = F.hoof[0];
    legX[1] = -F.hoof[0];
    legX[2] = H.hoof[0];
    legX[3] = -H.hoof[0];
    legZ[0] = legZ[1] = F.hoof[2];
    legZ[2] = legZ[3] = H.hoof[2];
  }
  makeRigs();
  const legBones = [0, 1, 2, 3].map((i) => {
    const p = LEG_PREFIX[i];
    return i < 2
      ? [B[`${p}scapula`], B[`${p}humerus`], B[`${p}forearm`], B[`${p}fcannon`], B[`${p}fpastern`]]
      : [B[`${p}femur`], B[`${p}tibia`], B[`${p}hcannon`], B[`${p}hpastern`]];
  });
  // femur: counter-roll about z first, then the IK swing about x (see the pelvis in update)
  legBones[2][0].rotation.order = 'ZYX';
  legBones[3][0].rotation.order = 'ZYX';

  // rider on the saddle (the seat of the size)
  let rider = null;
  const seatRider = () => {
    const [sx, sy, sz] = profile.seat;
    const r = profile.rest.root;
    rider.object.position.set(sx - r[0], sy - r[1], sz - r[2]);
  };
  if (withRider) {
    rider = createRider({ quality: level, release });
    seatRider();
    B.root.add(rider.object);
  }

  // ear anchor (rider view), looking forward
  const earAnchor = new THREE.Object3D();
  earAnchor.name = 'horse-ear-anchor';
  B.head.add(earAnchor);
  // the ring of the halter under the chin (lead rope), in the frame of the head bone
  const halterRing = new THREE.Object3D();
  halterRing.name = 'horse-halter-ring';
  B.head.add(halterRing);

  // reins (dynamic, bit → hands or neck)
  let reins = withTack && !care ? createReins() : null;
  if (reins) rig.add(reins.mesh);
  const bitLocal = [new THREE.Vector3(), new THREE.Vector3()];
  // no rider: the rein of each side is draped over the neck (rein-drape.js), each control point
  // carried by its bone: { bone, local } with `local` relative to the rest position of the bone
  const drape = [1, -1].map((s) =>
    reinDrape(s).map(({ bone }) => ({ bone, local: new THREE.Vector3() })),
  );
  const drapeWorld = reinDrape(1).map(() => new THREE.Vector3());
  const placed = (v) => new THREE.Vector3(...restPoint(profile, v.toArray()));
  /** Anchors that are given in the reference space: ear anchor, bit rings, resting point of the reins. */
  function placeAnchors() {
    const head = new THREE.Vector3(...profile.rest.head);
    earAnchor.position.copy(placed(EAR_ANCHOR()).sub(head));
    halterRing.position.copy(placed(halterRingPoint()).sub(head));
    [1, -1].forEach((s, i) => {
      bitLocal[i].copy(placed(bitRingPoint(s))).sub(head);
      reinDrape(s).forEach(({ point, bone }, k) => {
        drape[i][k].local
          .copy(placed(point))
          .sub(new THREE.Vector3(...reinBoneRest(profile.rest, bone)));
      });
    });
  }
  placeAnchors();

  /** Takes the geometry of `part` for the current level; the old one is given back first. */
  function swapGeometry(mesh, part, build) {
    if (held[part]) cache.release(held[part]);
    held[part] = cacheKey(part, level);
    mesh.geometry = cache.acquire(held[part], build);
  }

  /** Takes the geometry of the saddle gear (when asked), its material of the level, and binds it. */
  function applyTack(geometry) {
    if (geometry) swapGeometry(tack, 'tack', () => buildTackGeometry(skel.index, level, profile));
    if (tackMaterialLevel !== level) {
      release(tack.material);
      tack.material = createVertexColorMaterial(level, 0.55, care ? { fade } : undefined);
      reins.setMaterial(tack.material);
      tackMaterialLevel = level;
    }
    tack.bind(skeleton, bindMatrix);
  }

  /** The same for the halter (its own material and dither). */
  function applyHalter(geometry) {
    if (geometry) {
      swapGeometry(halterMesh, 'halter', () => buildHalterGeometry(skel.index, level, profile));
    }
    if (halterMaterialLevel !== level) {
      release(halterMesh.material);
      halterMesh.material = createVertexColorMaterial(level, 0.55, { fade: halterFade });
      halterMaterialLevel = level;
    }
    halterMesh.bind(skeleton, bindMatrix);
  }

  /** The same for the skinned blanket. */
  function applyBlanket(geometry) {
    if (geometry) {
      swapGeometry(blanketMesh, 'blanket', () => buildBlanketGeometry(skel.index, level, profile));
    }
    if (blanketMaterialLevel !== level) {
      release(blanketMesh.material);
      blanketMesh.material = createVertexColorMaterial(level, 0.8);
      blanketMaterialLevel = level;
    }
    blanketMesh.bind(skeleton, bindMatrix);
  }

  function applyQuality({ geometry = true } = {}) {
    const remake = materialLevel !== level;
    if (geometry) swapGeometry(body, 'body', () => buildBodyGeometry(skel.index, level, profile));
    if (remake) {
      release(body.material);
      body.material = createCoatMaterial(level, uniforms, { care });
    }
    // Always bind with the rest-pose matrix: the object may have been moved since (quality change)
    body.bind(skeleton, bindMatrix);
    if (tack && tackOn) applyTack(geometry);
    if (halterMesh && halterOn) applyHalter(geometry);
    if (blanketMesh && blanketSkinned) applyBlanket(geometry);
    materialLevel = level;
    const shadows = shadowsFor(level);
    for (const m of [body, blanketMesh]) if (m) m.castShadow = shadows;
    applyGearShadows();
    rider?.setQuality(level);
  }
  // bind matrices in the rest pose (object not transformed yet)
  object.updateMatrixWorld(true);
  const bindMatrix = body.matrixWorld.clone();
  applyQuality({ geometry: tier !== 'calm' });

  // the stable horse: no gestures of motion.js, its own chance for the care motion (STA-011)
  const careRng = createRng((options.seed ?? 7) * 31 + 17);
  const careWant = { head: null, eating: false, hoof: null, doze: false, groom: 0 };
  const makeCareMotion = () => {
    if (!care) return null;
    // the poses of the head are solved here, when the horse is built (and not in a frame of the animation)
    solveAllGoals(size);
    const c = createCareMotion({ size, rng: careRng, goal: (name) => solveGoal(size, name).dof });
    setCareWant(c, careWant);
    return c;
  };
  let careMotion = makeCareMotion();
  let calmPosing = false; // the calm pose is computed: no care motion
  // the pose of a horse that lies down, rolls and gets up (STA-033c, lying-pose.js); null: it stands
  let lying = null;
  let lieProbes = null; // the vertices that find the lowest point of the body while it lies
  let motion = createMotion({ rng: care ? null : rng, profile });
  let life = createLife({ rng });
  const footfalls = [];
  const footfallPool = []; // the event objects, reused every frame
  let footfallCount = 0;
  let airborne = 0; // 0..1, smoothed: how much the soft reach is used
  const headGesture = { yaw: 0, pitch: 0, neck: 0 };
  const maneBones = [1, 2, 3, 4, 5].map((k) => B[`mane${k}`]);
  const lidBones = [B.Llid, B.Rlid];
  const qTmp = new THREE.Quaternion();
  const eTmp = new THREE.Euler();
  const pose = new Array(POSE_SIZE).fill(0);
  const tmpPose = new Array(POSE_SIZE).fill(0);
  const contactState = createContactState();
  const mFront = new THREE.Matrix4();
  const mRear = new THREE.Matrix4();
  const inv = new THREE.Matrix4();
  const mHip = new THREE.Matrix4();
  const mHipRoll = new THREE.Matrix4();
  const hipPivot = new THREE.Vector3();
  const hipRoll = [0, 0]; // roll of the left and right femur about the hip (rad)
  const v3 = new THREE.Vector3();
  const hoofTmp = { along: 0, height: 0 };
  const raiseNow = [0, 0, 0, 0]; // the raise of each hoof over the standing poles (m)
  // Clean take-off from close to a pole (rule 23): the deep take-off share of the running jump (-1:
  // not decided yet), the last shown body pitch, and per foreleg the hold behind the nearest pole
  // (m) with the rendered front and lowest point of the leg of the previous frame
  let deep = -1;
  let lastPitch = null;
  const holdBack = [0, 0];
  const holdPole = [null, null]; // { along, top } of the pole a foreleg is held behind
  const rendered = [0, 1].map(() => ({ valid: false, front: 0, low: 0 }));
  const hoofRest = profile.rest.front;
  const hoofFromFetlock = [0, 1].map(
    (i) =>
      new THREE.Vector3(
        (i === 0 ? 1 : -1) * (hoofRest.hoof[0] - hoofRest.fetlock[0]),
        hoofRest.hoof[1] - hoofRest.fetlock[1],
        hoofRest.hoof[2] - hoofRest.fetlock[2],
      ),
  );
  const probe = new THREE.Vector3();
  const probeKnee = new THREE.Vector3();
  const down = new THREE.Vector3();
  const rotOut = new Array(5);
  const legLimiters = legBones.map((bones) => bones.map(() => createJointLimiter()));
  const riderCtx = {}; // reused every frame
  const tailBones = [1, 2, 3, 4, 5].map((k) => B[`tail${k}`]);
  const qObj = new THREE.Quaternion();
  const qHead = new THREE.Quaternion();
  const qWant = new THREE.Quaternion();
  const eX = new THREE.Euler();
  const mInvRig = new THREE.Matrix4();
  const tmpA = new THREE.Vector3();
  const tmpB = new THREE.Vector3();
  const objMatrix = new THREE.Matrix4();

  const boundingSphere = new THREE.Sphere(
    new THREE.Vector3(BOUNDS.center[0], BOUNDS.center[1], BOUNDS.center[2] - originOffset),
    BOUNDS.radius,
  );

  const api = {
    object,
    earAnchor,
    halterRing,
    onFootfall: null,
    rider,
    footfalls,
    update,
    /** The shown size ('horse' | 'pony'), see the size note above. */
    get size() {
      return size;
    },
    /** The tier that was asked for last ('full' | 'calm'); a change to 'calm' glides first. */
    get tier() {
      return tier;
    },
    /** Name → bone of the skeleton (read only; STA-014 hangs the hit volumes on them). */
    bones: B,
    /** Fixed bounding sphere in the frame of `object` that holds the horse in every pose. */
    boundingSphere,
    /** Contact point of a footfall event in world space (uses the current object transform). */
    footfallWorld(ev, out = new THREE.Vector3()) {
      objMatrix.compose(object.position, object.quaternion, object.scale);
      return out.set(ev.x, ev.y, ev.z).applyMatrix4(objMatrix);
    },
    setAppearance(a) {
      // coat and marking go to the shader at once; a size change rebuilds the animal (see applySize)
      const rest = { ...a };
      delete rest.size;
      appearance = applyAppearance(uniforms, { ...appearance, ...rest });
      if (a && a.size !== undefined) applySize(SIZES.includes(a.size) ? a.size : 'horse');
    },
    setQuality(l) {
      if (!GRAPHICS_LEVELS.includes(l) || l === level) return;
      level = l;
      // a calm horse only remembers the level; its geometry and materials follow with 'full'
      if (phase === 'calm') rider?.setQuality(level);
      else applyQuality();
    },
    /** 'full' (animated) or 'calm' (static); order for callers: setQuality first, then setTier. */
    setTier(next) {
      if (!TIERS.includes(next) || next === tier) return;
      tier = next;
      if (next === 'calm') {
        if (phase === 'full') beginSettle();
      } else if (phase === 'calm') {
        leaveCalm();
      }
      // (while the horse glides into the calm pose, the glide runs to its end; see settle)
    },
    // --- care look (STA-010): only with `care`, otherwise these do nothing ----------------------
    /** Dirt per spot, sweat and wet fur; a field that is not given stays (see sanitizeLook). */
    setLook(next) {
      if (!care) return;
      look = sanitizeLook(look, next);
      applyCareLook(uniforms, look);
    },
    /** The blanket on or off; it shows while the saddle gear does not. */
    setBlanket(on) {
      if (!care) return;
      blanketWanted = Boolean(on);
      refreshGear();
    },
    /**
     * 0..1: how much of saddle, bridle and reins is there (0 none; not a number is 0). With
     * `bridle: false` the bridle and the reins stay away (the horse is led in the halter).
     */
    setTack(t, { bridle = true } = {}) {
      if (!care) return;
      tackT = unit(t);
      bridleWanted = bridle !== false;
      refreshGear();
    },
    /** 0..1: how much of the halter is there (0 none; takes the geometry only when shown). */
    setHalter(t) {
      if (!care) return;
      halterT = unit(t);
      refreshGear();
    },
    /** What is set for the saddle gear and the halter, and the dither values that follow. */
    gearState() {
      return {
        bridle: bridleWanted,
        halter: halterT,
        fade: fade.uFade.value,
        bridleFade: fade.uBridle.value,
      };
    },
    /** Starts the shine (again from the level it has); it runs with update(dt) until it ends. */
    shine() {
      if (care && phase !== 'calm') startShine(shine);
    },
    /**
     * A copy of what is set and what shows (for tests and the images). The riding horse (no `care`)
     * has no care look; it reports its saddle gear (always drawn when `tack` is on).
     */
    careState() {
      const vis = care ? currentVisibility() : { blanket: false, tack: withTack };
      return {
        dirt: { ...look.dirt },
        sweat: look.sweat,
        wet: look.wet,
        shine: shine.level,
        blanket: blanketWanted,
        tack: care ? tackT : Number(withTack),
        blanketVisible: vis.blanket,
        tackVisible: vis.tack,
      };
    },
    /**
     * The pose of a horse that lies down, rolls and gets up (STA-033c, see lying-pose.js): the frame of
     * lying-pose.js, or null when the horse stands. Only with `care`; the next update poses the bones, and the
     * object is moved so that the body rests on the ground.
     */
    setLying(frame) {
      if (!care) return;
      lying = frame && typeof frame === 'object' ? frame : null;
    },
    /** Care posture: head, eating, hoof; only the given fields change (STA-011). */
    setCare(next) {
      if (!care || !next || typeof next !== 'object') return;
      for (const key of ['head', 'eating', 'hoof', 'doze', 'groom'])
        if (next[key] !== undefined) careWant[key] = next[key];
      setCareWant(careMotion, next);
    },
    /**
     * A reaction (see the header); returns its duration in seconds, 0 without `care` and for a kind
     * that is none of the seven. A calm horse (or one that glides into the calm pose) names the
     * duration and does not move.
     */
    emote(kind) {
      if (!care) return 0;
      const duration = reactionDuration(kind);
      if (!duration) return 0;
      if (kind === 'content') api.shine();
      if (phase === 'full') startReaction(careMotion, kind);
      return duration;
    },
    /**
     * A round of eating that takes `seconds` starts now (the feeding place, STA-032b; needs `care`
     * and `setCare({ eating: true })`); returns the seconds, 0 without `care`. A calm horse names
     * the time and does not move.
     */
    eatFor(seconds) {
      if (!care) return 0;
      if (phase === 'full') return startEatRound(careMotion, seconds);
      return Number.isFinite(seconds) && seconds > 0 ? seconds : 0;
    },
    dispose() {
      // through `release`, so that objects of a lost context are not freed with GL calls
      for (const part of ['body', 'tack', 'calm', 'blanket', 'calmBlanket', 'halter'])
        dropGeometry(part);
      release(emptyGeometry);
      release(body.material);
      release(tack?.material);
      release(halterMesh?.material);
      release(calmMesh?.material);
      release(blanketMesh?.material);
      release(calmBlanketMesh?.material);
      reins?.dispose(release);
      rider?.dispose();
      release(skeleton.boneTexture);
      object.removeFromParent();
      if (ownCache) cache.dispose();
    },
  };

  // --- tiers: 'full' animates every frame, 'calm' is a static mesh in one fixed pose -------------
  // (STA-005; details in docs/specs/pferdestall/STA-005-pferde-darstellung.md)

  /** The animation state of a new horse: the next calm pose does not depend on what came before. */
  function resetAnimation() {
    motion = createMotion({ rng: care ? null : rng, profile });
    life = createLife({ rng });
    careMotion = makeCareMotion();
    for (const limiters of legLimiters) {
      for (const limiter of limiters) {
        limiter.x = 0;
        limiter.v = 0;
        limiter.primed = false;
      }
    }
    airborne = 0;
    resetContactState(contactState);
  }

  const bones = skeleton.bones;
  const poseBuffer = () => ({
    position: bones.map(() => new THREE.Vector3()),
    quaternion: bones.map(() => new THREE.Quaternion()),
    scale: bones.map(() => new THREE.Vector3()),
    blink: 0,
    flare: 0,
  });
  const settleStart = poseBuffer();
  const settleTarget = poseBuffer();
  let settleTime = 0;

  function readBones(into) {
    bones.forEach((bone, i) => {
      into.position[i].copy(bone.position);
      into.quaternion[i].copy(bone.quaternion);
      into.scale[i].copy(bone.scale);
    });
    into.blink = uniforms.uBlink.value;
    into.flare = uniforms.uFlare.value;
  }

  function writeBones(from) {
    bones.forEach((bone, i) => {
      bone.position.copy(from.position[i]);
      bone.quaternion.copy(from.quaternion[i]);
      bone.scale.copy(from.scale[i]);
    });
    uniforms.uBlink.value = from.blink;
    uniforms.uFlare.value = from.flare;
  }

  /** Fresh animation state, then one step of zero length at a halt: the calm pose. */
  function poseCalm() {
    resetAnimation();
    calmPosing = true;
    animate(0, HALT, false);
    calmPosing = false;
  }

  /** full → calm: remembers where the bones are, computes the calm pose and glides there. */
  function beginSettle() {
    readBones(settleStart);
    poseCalm();
    readBones(settleTarget);
    writeBones(settleStart);
    object.updateMatrixWorld(true);
    settleTime = 0;
    phase = 'settle';
  }

  /** One step of the glide into the calm pose; ends in the pose exactly. */
  function settle(dtIn) {
    footfalls.length = 0;
    footfallCount = 0;
    settleTime += frameDt(dtIn);
    if (settleTime >= CALM_SETTLE_S) {
      writeBones(settleTarget);
    } else {
      const k = smoothstep(0, 1, settleTime / CALM_SETTLE_S);
      bones.forEach((bone, i) => {
        bone.position.lerpVectors(settleStart.position[i], settleTarget.position[i], k);
        bone.quaternion.slerpQuaternions(settleStart.quaternion[i], settleTarget.quaternion[i], k);
        bone.scale.lerpVectors(settleStart.scale[i], settleTarget.scale[i], k);
      });
      uniforms.uBlink.value = lerp(settleStart.blink, settleTarget.blink, k);
      uniforms.uFlare.value = lerp(settleStart.flare, settleTarget.flare, k);
    }
    object.updateMatrixWorld(true);
    updateReins();
    if (settleTime >= CALM_SETTLE_S) {
      if (tier === 'calm') enterCalm();
      else phase = 'full'; // asked for 'full' again meanwhile: the animation goes on from the pose
    }
    return footfalls;
  }

  /** The low body of the horse baked in the pose it has now (a cache entry: 'calmBody'). */
  function bakeCalmBody() {
    object.updateMatrixWorld(true);
    const key = cacheKey('body', 'low');
    const template = cache.acquire(key, () => buildBodyGeometry(skel.index, 'low', profile));
    const baked = bakeSkinnedGeometry(template, body);
    cache.release(key);
    return baked;
  }

  /** The bones are in the calm pose: show the baked mesh only and let go of everything else. */
  function enterCalm() {
    if (held.calmBlanket) {
      // a baked blanket of the pose before (size change): bake it again
      calmBlanketMesh.geometry = emptyGeometry;
      dropGeometry('calmBlanket');
    }
    held.calm = cacheKey('calmBody', 'low');
    const geometry = cache.acquire(held.calm, bakeCalmBody);
    for (const part of ['body', 'tack']) dropGeometry(part);
    body.geometry = emptyGeometry;
    if (tack) tack.geometry = emptyGeometry;
    // three.js makes a new bone texture when a skinned mesh is drawn again
    release(skeleton.boneTexture);
    skeleton.boneTexture = null;
    if (!calmMesh) {
      calmMesh = new THREE.Mesh(geometry, createCoatMaterial('low', uniforms));
      calmMesh.name = 'horse-calm';
      calmMesh.frustumCulled = true;
      calmMesh.castShadow = castShadow ?? false;
      rig.add(calmMesh);
    }
    calmMesh.geometry = geometry;
    calmMesh.visible = true;
    setPartsVisible(false);
    phase = 'calm';
    if (care) {
      // no shine in the calm pose
      stopShine(shine);
      uniforms.uShine.value = 0;
    }
    refreshGear();
  }

  /** The low blanket baked in the pose of the body now (a cache entry: 'calmBlanket'). */
  function bakeCalmBlanket() {
    object.updateMatrixWorld(true);
    const key = cacheKey('blanket', 'low');
    const template = cache.acquire(key, () => buildBlanketGeometry(skel.index, 'low', profile));
    const baked = bakeSkinnedGeometry(template, body);
    cache.release(key);
    return baked;
  }

  /** The saddle gear of the stable horse: its mesh and the reins, made when they are needed. */
  function ensureTack() {
    if (tack) return;
    tack = new THREE.SkinnedMesh(emptyGeometry, new THREE.MeshBasicMaterial());
    tack.name = 'horse-tack';
    addToRig(tack);
    reins = createReins();
    rig.add(reins.mesh);
  }

  /** The halter of the stable horse: its mesh, made when it is needed. */
  function ensureHalter() {
    if (halterMesh) return;
    halterMesh = new THREE.SkinnedMesh(emptyGeometry, new THREE.MeshBasicMaterial());
    halterMesh.name = 'horse-halter';
    addToRig(halterMesh);
  }

  function dropGeometry(part) {
    if (held[part]) cache.release(held[part]);
    held[part] = null;
  }

  /** What blanket and saddle gear ask for now (the gear rules of care-look.js). */
  function currentVisibility() {
    return gearVisibility({
      blanket: blanketWanted,
      t: tackT,
      tier: phase === 'calm' ? 'calm' : 'full',
    });
  }

  /** Whether the meshes cast shadows on a level (the option, else from medium up). */
  function shadowsFor(forLevel) {
    return castShadow ?? forLevel !== 'low';
  }

  /**
   * The saddle gear casts its shadow only when it is complete: the shadow pass has no dither, so a
   * shadow while the gear is only partly there would show the whole gear in one frame (and a
   * shadow of gear that cannot be seen at all). A horse that is not a stable horse keeps the rule
   * of its level.
   */
  function applyGearShadows() {
    if (halterMesh) halterMesh.castShadow = shadowsFor(level) && halterFade.uFade.value >= 1;
    if (!tack) return;
    const casts = shadowsFor(level) && (!care || fade.uFade.value >= 1);
    tack.castShadow = casts;
    if (reins) reins.mesh.castShadow = casts && bridleWanted;
  }

  /**
   * Shows what blanket and saddle gear ask for (gearVisibility) and holds the geometry only for
   * what is shown: the skinned blanket and the saddle gear in the full and blend tier, the baked
   * blanket when calm. The leg wraps and the fade of the saddle gear follow t.
   */
  function refreshGear() {
    if (!care) return;
    const calm = phase === 'calm';
    const vis = currentVisibility();
    const shadows = shadowsFor(level);
    if (vis.tack && !tackOn) {
      ensureTack();
      tackOn = true;
      applyTack(true);
      tack.visible = true;
      object.updateMatrixWorld(true);
      updateReins();
    } else if (!vis.tack && tackOn) {
      tackOn = false;
      tack.visible = false;
      reins.mesh.visible = false;
      tack.geometry = emptyGeometry;
      dropGeometry('tack');
    }
    fade.uFade.value = tackFade(tackT);
    fade.uBridle.value = bridleWanted ? fade.uFade.value : 0;
    uniforms.uWraps.value = vis.tack ? fade.uFade.value : 0;
    if (reins) reins.mesh.visible = tackOn && bridleWanted;
    refreshHalter(calm);
    applyGearShadows();

    const wantSkinned = vis.blanket && !calm;
    if (wantSkinned && !blanketSkinned) {
      if (!blanketMesh) {
        blanketMesh = new THREE.SkinnedMesh(emptyGeometry, new THREE.MeshBasicMaterial());
        blanketMesh.name = 'horse-blanket';
        addToRig(blanketMesh);
      }
      blanketSkinned = true;
      applyBlanket(true);
      blanketMesh.castShadow = shadows;
      blanketMesh.visible = true;
    } else if (!wantSkinned && blanketSkinned) {
      blanketSkinned = false;
      blanketMesh.visible = false;
      blanketMesh.geometry = emptyGeometry;
      dropGeometry('blanket');
    }

    const wantBaked = vis.blanket && calm;
    if (wantBaked && !held.calmBlanket) {
      held.calmBlanket = cacheKey('calmBlanket', 'low');
      const geometry = cache.acquire(held.calmBlanket, bakeCalmBlanket);
      if (!calmBlanketMesh) {
        calmBlanketMesh = new THREE.Mesh(geometry, createVertexColorMaterial('low', 0.8));
        calmBlanketMesh.name = 'horse-calm-blanket';
        calmBlanketMesh.frustumCulled = true;
        calmBlanketMesh.castShadow = shadowsFor('low');
        rig.add(calmBlanketMesh);
      }
      calmBlanketMesh.geometry = geometry;
      calmBlanketMesh.visible = true;
    } else if (!wantBaked && held.calmBlanket) {
      calmBlanketMesh.visible = false;
      calmBlanketMesh.geometry = emptyGeometry;
      dropGeometry('calmBlanket');
    }
  }

  /** Shows the halter (t > 0, not in the calm tier) and holds its geometry only then. */
  function refreshHalter(calm) {
    halterFade.uFade.value = halterT;
    halterFade.uBridle.value = halterT;
    const want = halterT > 0 && !calm;
    if (want && !halterOn) {
      ensureHalter();
      halterOn = true;
      applyHalter(true);
      halterMesh.visible = true;
    } else if (!want && halterOn) {
      halterOn = false;
      halterMesh.visible = false;
      halterMesh.geometry = emptyGeometry;
      dropGeometry('halter');
    }
  }

  /** calm → full: at once, the animation goes on from the calm pose. */
  function leaveCalm() {
    calmMesh.visible = false;
    calmMesh.geometry = emptyGeometry;
    cache.release(held.calm);
    held.calm = null;
    applyQuality(); // geometry, and the materials if the level changed meanwhile
    setPartsVisible(true);
    phase = 'full';
    refreshGear();
  }

  function setPartsVisible(visible) {
    body.visible = visible;
    if (tack) tack.visible = visible && tackOn;
    if (reins) reins.mesh.visible = visible && tackOn && bridleWanted;
    if (halterMesh) halterMesh.visible = visible && halterOn;
    if (rider) rider.object.visible = visible;
  }

  if (tier === 'calm') {
    // a calm horse never holds the full geometries: pose (no motion has run yet), bake, switch
    poseCalm();
    enterCalm();
  }
  refreshGear(); // the stable horse that starts with saddle gear (the option `tack`)

  // --- size change -------------------------------------------------------------------------------

  /**
   * Shows the horse in another size (profile.js) at once: bones in the rest pose of the size, new
   * inverse bind matrices and binding (the object counts as a unit while they are computed), rigs,
   * hoof positions, seat of the rider, anchors, bounding sphere, then the geometry (the old keys are
   * given back, the new ones taken), and last the calm pose of the new size from a fresh animation
   * state. A calm horse is baked again; a glide into the calm pose ends at once. Nothing happens
   * for the size that is shown.
   */
  function applySize(next) {
    if (next === size) return;
    profile = profileFor(next);
    size = next;
    poses = posesFor(profile);
    originOffset = profile.rest.front.hoof[2];

    // bones: rest pose of the new size (the hierarchy and the names are the same)
    const fresh = createSkeletonBones(profile);
    skel.list.forEach((bone, i) => {
      const f = fresh.list[i];
      bone.position.copy(f.position);
      bone.quaternion.copy(f.quaternion);
      bone.scale.set(1, 1, 1);
      bone.userData.rest.copy(f.userData.rest);
      if (f.userData.restQuaternion) bone.userData.restQuaternion.copy(f.userData.restQuaternion);
    });
    rig.position.z = -originOffset;
    // binding: world matrices of the rest pose with the object as a unit, as when it was made
    // the Euler angles, not the quaternion: a quaternion round trip turns a yaw beyond 90 degrees
    // into x = z = pi, and callers that set only rotation.y would then see a mirrored horse
    const { position, rotation, scale } = object;
    const saved = [position.clone(), rotation.clone(), scale.clone()];
    object.position.set(0, 0, 0);
    object.rotation.set(0, 0, 0);
    object.scale.set(1, 1, 1);
    object.updateMatrixWorld(true);
    skeleton.calculateInverses();
    bindMatrix.copy(body.matrixWorld);
    body.bind(skeleton, bindMatrix);
    tack?.bind(skeleton, bindMatrix);
    halterMesh?.bind(skeleton, bindMatrix);
    blanketMesh?.bind(skeleton, bindMatrix);
    object.position.copy(saved[0]);
    object.rotation.copy(saved[1]);
    object.scale.copy(saved[2]);
    object.updateMatrixWorld(true);

    makeRigs();
    if (rider) seatRider();
    placeAnchors();
    boundingSphere.center.z = BOUNDS.center[2] - originOffset;

    // geometry and pose
    if (phase === 'calm') {
      cache.release(held.calm);
      held.calm = null;
      poseCalm();
      enterCalm();
    } else {
      // 'full' or gliding into the calm pose: the glide ends here
      phase = 'full';
      applyQuality();
      poseCalm();
      if (tier === 'calm') enterCalm();
    }
  }

  // Which legs keep out of the standing poles (rule 23): the hind legs always; the forelegs only in
  // a jump that is not knocked, because the knocked jump decides at the take-off and the forelegs
  // that were raised over the pole before it would not reach its top in time (SRT-018).
  function clearsPoles(leg, state) {
    return leg >= 2 || (!!state.jump && !state.jump.contact);
  }

  // The deep take-off share (0..1) of a jump that starts now: 0 for a knocked jump (its hanging
  // leg reaches the rail from the front) and without a pole ahead
  function deepAtTakeoff(state) {
    if (state.jump.contact || !state.poles) return 0;
    let gap = Infinity;
    for (const p of state.poles) if (p.along > -0.05) gap = Math.min(gap, p.along);
    return gap === Infinity ? 0 : deepOf(gap);
  }

  // The rendered front and lowest point of the forelegs (hoof and knee) in the frame of the horse,
  // read after the bones are posed: the hold of the next frame works on what is on the screen, not
  // on the IK target, which the joint limiter lags behind (a jump over poles only)
  function readRenderedForelegs() {
    for (let leg = 0; leg < 2; leg++) {
      const r = rendered[leg];
      probe.copy(hoofFromFetlock[leg]).applyMatrix4(legBones[leg][4].matrixWorld);
      object.worldToLocal(probe);
      legBones[leg][3].getWorldPosition(probeKnee);
      object.worldToLocal(probeKnee);
      r.front = Math.max(probe.z, probeKnee.z);
      r.low = Math.min(probe.y, probeKnee.y);
      r.valid = true;
    }
  }

  function limitLeg(leg, k, target, dt, planted) {
    const f = planted ? STANCE_LIMIT_FACTOR : 1;
    return limitJoint(
      legLimiters[leg][k],
      target,
      dt,
      LEG_JOINT_LIMIT.speed * f,
      LEG_JOINT_LIMIT.accel * f,
    );
  }

  function addPose(src, w) {
    if (w <= 1e-4) return 0;
    for (let i = 0; i < POSE_SIZE; i++) pose[i] += src[i] * w;
    return w;
  }

  /**
   * The animation core: poses the bones, the shader uniforms, the rider and the reins for a step
   * of `dt` and returns the footfalls of the step (indices of the legs). `withRider = false`
   * leaves the rider alone (computing the calm pose must not move a rider).
   */
  function animate(dtIn, state, withRider = true) {
    const dt = frameDt(dtIn);
    const m = motion;
    const falls = stepMotion(m, dt, state);
    const t = m.time;
    const y = state.y || 0;
    // the care motion of the stable horse (not for the calm pose, which is the pose of rest)
    const cm = careMotion && !calmPosing ? stepCareMotion(careMotion, dt) : null;
    const careLeg = cm && cm.leg.index >= 0 && cm.leg.lift > 1e-4 ? cm.leg.index : -1;
    if (careLeg >= 0) liftHoof(m.legs[careLeg], cm.leg);
    const still = cm ? 1 - cm.engage : 1;

    // --- blend poses (jump, hop, refusal) ------------------------------------------------
    pose.fill(0);
    let W = 0;
    let contactGroup = null; // the group of legs held at the pole of a knocked jump
    if (m.jumpWeight > 1e-3) {
      samplePoses(poses.jumpKeys, m.jumpJ, tmpPose);
      // clean jump from close to a pole: rock back (decided once, at the first frame of the jump)
      if (state.jump && deep < 0) deep = deepAtTakeoff(state);
      if (deep > 0) applyDeep(tmpPose, m.jumpJ, deep);
      // knocked jump: the touching hooves go to the pole (rule 23)
      const j = state.jump;
      if (j && j.contact && j.contactAt) {
        applyContact(
          tmpPose,
          {
            group: j.contact,
            J: m.jumpJ,
            Jc: jumpParam(j.contactAt),
            top: j.contactTop,
            y,
            offset: j.contactOffset,
            w: m.jumpWeight,
          },
          { state: contactState, dt, fallen: !!j.fallen },
          poses,
        );
        contactGroup = j.contact;
      } else {
        resetContactState(contactState);
      }
      W += addPose(tmpPose, m.jumpWeight);
    }
    if (!state.jump) {
      deep = -1;
      holdBack[0] = holdBack[1] = 0;
    }
    if (m.hopWeight > 1e-3) {
      samplePoses(poses.jumpKeys, m.hopJ, tmpPose);
      const hw = m.hopWeight * (1 - m.jumpWeight);
      // hop = small jump: 40 % pose amplitude
      for (let i = 0; i < POSE_SIZE; i++) if (i !== PI.pivot) tmpPose[i] *= 0.4;
      W += addPose(tmpPose, hw);
    }
    if (m.stopWeight > 1e-3) W += addPose(poses.stopPose, m.stopWeight * (1 - Math.min(1, W)));
    if (W > 1) {
      for (let i = 0; i < POSE_SIZE; i++) pose[i] /= W;
      W = 1;
    }
    // pivot of the body pitch: weighted like the rest of the pose, so it never jumps with W
    const pivotZ = pose[PI.pivot];
    const G = 1 - W; // gait share

    // --- body ----------------------------------------------------------------------------
    const breath = life.breath; // breathing cycle of the previous step (one frame behind: fine)
    const lie = lying && !calmPosing ? lying : null;
    let pitch = m.body.pitch * G + pose[PI.pitch] + (lie ? lie.pitch : 0);
    if (deep > 0 && lastPitch !== null) {
      // the rock back of a deep take-off must not turn the trunk faster than the other jumps do
      const slew = TAKEOFF_CLEAR.pitchSlew * dt;
      pitch = lastPitch + clamp(pitch - lastPitch, -slew, slew);
    }
    lastPitch = pitch;
    const lift =
      m.body.bob * G +
      pose[PI.dy] +
      m.weights.halt * 0.004 * breath +
      (lie ? lie.lift * (profile.rest.root[1] / REST_ROOT_HORSE) : 0);
    const roll =
      m.lean + m.body.roll * G + m.runoutWeight * m.runoutDir * -0.1 + (lie ? lie.roll : 0);
    const root = B.root;
    const ry = profile.rest.root[1] + lift;
    const dz0 = -pivotZ;
    // rotation about (y = 0, z = pivotZ)
    root.position.set(
      lie ? 0 : -Math.sin(roll) * profile.rest.root[1],
      ry * Math.cos(pitch) - dz0 * Math.sin(pitch),
      pivotZ + ry * Math.sin(pitch) + dz0 * Math.cos(pitch),
    );
    root.rotation.set(pitch, 0, roll, 'XZY');
    const bend = pose[PI.bend];
    const turnBend = m.bend + m.runoutWeight * m.runoutDir * 0.4;
    B.spineFront.rotation.set(bend * 0.55, turnBend * 0.3, 0);
    // pelvis: tilts and rolls with the gait. The hind legs counter-roll at the hip (below), so
    // their IK plane stays vertical and the hooves do not swing sideways.
    const pelvisRoll = m.body.pelvisRoll * G;
    B.spineRear.rotation.set(-bend * 0.45 + m.body.pelvisPitch * G, -turnBend * 0.22, pelvisRoll);
    for (let leg = 2; leg < 4; leg++) {
      // The roll turns about the pelvis bone, which sits above the hip joints, so each hip also
      // moves sideways by dx. The leg abducts a little more so that its hoof stays under the
      // shifted hip (planar IK cannot correct a sideways offset).
      const hp = legBones[leg][0].position;
      const dx = hp.x * (Math.cos(pelvisRoll) - 1) - hp.y * Math.sin(pelvisRoll);
      hipRoll[leg - 2] = -pelvisRoll + Math.asin(clamp(-dx / profile.rest.hind.hip[1], -1, 1));
      legBones[leg][0].rotation.z = hipRoll[leg - 2];
    }
    B.belly.scale.set(1 + 0.014 * breath, 1 + 0.01 * breath, 1);

    // --- neck, head, ears, tail ----------------------------------------------------------
    gestureHead(m.gesture?.state, headGesture);
    const graze = clamp(state.graze || 0, 0, 1);
    const chew =
      graze *
      GRAZE.chew *
      Math.sin(t * 2 * Math.PI * GRAZE.chewRate) *
      (0.5 + 0.5 * Math.sin(t * 0.35));
    const lazy =
      still * m.weights.halt * (0.05 * Math.sin(t * 0.37) + 0.03 * Math.sin(t * 0.91 + 1));
    const neckPose =
      (neckCarriage(m.weights) + m.body.neck + lazy) * G +
      pose[PI.neck] +
      -pitch * 0.35 * G +
      m.runoutWeight * -0.1 +
      headGesture.neck;
    const neck =
      neckPose + graze * GRAZE_NECK_SUM + (cm ? cm.neckX[0] + cm.neckX[1] + cm.neckX[2] : 0);
    // a lying horse sets its neck and head itself (the four angles of lying-pose.js, added to the posture)
    const ln = lie ? lie.neck : NO_NECK;
    B.neck1.rotation.set(
      neckPose * NECK_POSE_SPLIT[0] + graze * GRAZE.neck[0] + (cm ? cm.neckX[0] : 0) + ln[0],
      turnBend * 0.33 + headGesture.yaw * 0.25 + (cm ? cm.neckY[0] : 0) + (lie ? lie.neckYaw : 0),
      lie ? lie.neckRoll : 0,
    );
    B.neck2.rotation.set(
      neckPose * NECK_POSE_SPLIT[1] + graze * GRAZE.neck[1] + (cm ? cm.neckX[1] : 0) + ln[1],
      turnBend * 0.33 + headGesture.yaw * 0.3 + (cm ? cm.neckY[1] : 0),
      0,
    );
    B.neck3.rotation.set(
      neckPose * NECK_POSE_SPLIT[2] + graze * GRAZE.neck[2] + (cm ? cm.neckX[2] : 0) + ln[2],
      turnBend * 0.3 + headGesture.yaw * 0.35 + (cm ? cm.neckY[2] : 0),
      0,
    );
    B.head.rotation.set(
      pose[PI.head] +
        m.body.neck * 0.3 * G -
        lazy * 0.5 +
        headGesture.pitch +
        graze * GRAZE.head +
        chew +
        (cm ? cm.headX : 0) +
        ln[3],
      turnBend * 0.2 +
        still * m.weights.halt * 0.08 * Math.sin(t * 0.23) +
        headGesture.yaw * 0.6 +
        (cm ? cm.headY : 0),
      0,
    );
    if (cm) {
      // the ears of the stable horse are played by the care motion (stance, pointing, reactions)
      B.Lear.rotation.set(cm.ear[0], cm.ear[1], cm.ear[2]);
      B.Rear.rotation.set(cm.ear[3], cm.ear[4], cm.ear[5]);
      B.jaw.rotation.set(cm.jaw, 0, cm.jawSide);
    } else {
      // no care motion (riding horse, or the calm pose is computed): the lower jaw is at rest, so the
      // calm pose never keeps the mouth of the last full frame
      B.jaw.rotation.set(0, 0, 0);
      const earBack = m.stopWeight * 0.6;
      B.Lear.rotation.set(
        -0.1 - earBack - earFlick(t, 1) * 0.5 * m.weights.halt,
        0.15 * Math.sin(t * 0.3),
        0,
      );
      B.Rear.rotation.set(
        -0.1 - earBack - earFlick(t, 2) * 0.5 * m.weights.halt,
        -0.15 * Math.sin(t * 0.27 + 1),
        0,
      );
    }
    const motionLift = m.weights.trot * 0.15 + m.weights.canter * 0.35;
    const tailLift = motionLift + pose[PI.tail];

    // --- life signs: spring-driven tail, mane and forelock, blink, nostrils -----------------
    const alert = state.jump || state.hop ? 1 : m.weights.canter * 0.6;
    stepLife(life, dt, {
      speed: state.speed || 0,
      turnRate: state.turnRate || 0,
      bodyY: y + lift,
      neckAngle: neck,
      weights: m.weights,
      alert,
    });
    // a lying horse: the hair lies on the ground and does not swing (`hair` 0..1 takes the springs away)
    const hairSwing = lie ? 1 - lie.hair : 1;
    for (let k = 0; k < 5; k++) {
      const seg = life.tail.segments[k];
      tailBones[k].rotation.set(
        (k === 0 ? 0.15 + tailLift * 0.7 : tailLift * (0.25 - k * 0.04)) +
          seg.pitch.x * hairSwing +
          (lie ? lie.tail[k] : 0),
        0,
        seg.sway.x * hairSwing + turnBend * 0.2 * (k === 0 ? 1 : 0.5),
      );
    }
    for (let k = 0; k < maneBones.length; k++) {
      const seg = life.mane.segments[k];
      const bone = maneBones[k];
      // + sway presses the hair into the neck: only a little room for that
      const sway =
        (seg.sway.x > 0 ? MANE_PRESS * Math.tanh(seg.sway.x / MANE_PRESS) : seg.sway.x) * hairSwing;
      const pitch = MANE_SWING * Math.tanh(seg.pitch.x / MANE_SWING) * hairSwing;
      qTmp.setFromEuler(eTmp.set(pitch, 0, sway));
      bone.quaternion.copy(bone.userData.restQuaternion).multiply(qTmp);
    }
    const fl = life.forelock.segments[0];
    B.forelock.rotation.set(fl.pitch.x, 0, fl.sway.x);
    uniforms.uFlare.value = cm ? Math.max(life.flare, cm.flare) : life.flare;
    // the eyes of a dozing horse stay half shut (care motion), the blink goes on above that
    const lidClosure = cm ? Math.max(life.blinkClosure, cm.lid) : life.blinkClosure;
    uniforms.uBlink.value = lidClosure;
    for (const lid of lidBones) {
      lid.quaternion.setFromAxisAngle(lid.userData.axis, -lidClosure * EYE.closeAngle);
    }

    // --- legs (IK) -----------------------------------------------------------------------
    root.updateMatrix();
    B.spineFront.updateMatrix();
    B.spineRear.updateMatrix();
    mFront.multiplyMatrices(root.matrix, B.spineFront.matrix);
    mRear.multiplyMatrices(root.matrix, B.spineRear.matrix);
    // Airborne (a jump): the ground target of a hoof is out of reach, and the IK must not lock the
    // leg straight and bend it in a single frame when the target comes back (see softReach)
    airborne += (smoothstep(0, AIRBORNE_RAMP, y) - airborne) * (1 - Math.exp(-AIRBORNE_RATE * dt));
    if (airborne < 1e-3) airborne = 0;
    const soft = lerp(GROUND_SOFT_REACH, AIRBORNE_SOFT_REACH, airborne) * profile.softReach;
    for (let leg = 0; leg < 4; leg++) {
      const front = leg < 2;
      const rigL = front ? frontRig : hindRig;
      if (front) {
        inv.copy(mFront).invert();
      } else {
        // rig frame of a hind leg: the pelvis frame counter-rolled about the hip joint
        hipPivot.copy(legBones[leg][0].position);
        inv
          .copy(mRear)
          .multiply(mHip.makeTranslation(hipPivot.x, hipPivot.y, hipPivot.z))
          .multiply(mHipRoll.makeRotationZ(hipRoll[leg - 2]))
          .multiply(mHip.makeTranslation(-hipPivot.x, -hipPivot.y, -hipPivot.z))
          .invert();
      }
      const L = m.legs[leg];
      const planted = L.stance && !L.squaring && W < 0.02 && y <= 1e-3 && leg !== careLeg;
      // gait target in rig space (ground = −y because the integration lifts the object by y)
      const o = LEG_OFFSET + leg * 4;
      // The legs keep out of the poles that still stand (rule 23): the hoof of this frame is the
      // blend of the gait and the pose, and what it needs to clear the poles is added to both. A
      // planted hoof stays where it is (the legs of a hoof on the ground do not lean into a pole).
      let target = 0;
      const poles = state.poles;
      const contactLeg = !!contactGroup && CONTACT_LEGS[contactGroup].includes(leg);
      if (
        poles &&
        poles.length > 0 &&
        !contactLeg &&
        clearsPoles(leg, state) &&
        (!planted || state.jump)
      ) {
        let along = poses.restZ[leg] - poses.originZ + L.dz;
        let height = L.y;
        if (W > 1e-3) {
          const Wj = Math.max(W, 1e-4);
          const jp = hoofOfBody(
            leg,
            pose[o] / Wj,
            pose[o + 1] / Wj,
            pose[PI.pitch],
            pivotZ,
            hoofTmp,
            poses,
          );
          along = lerp(along, jp.along, W);
          height = lerp(height, y + jp.height, W);
        }
        target = clearanceRaise(along, height, poles, state.speed || 0);
        if (front && state.jump) {
          // the pole this foreleg is held behind: the nearest one that is not behind it
          let pole = null;
          for (const p of poles) {
            if (p.along - along > -0.02 && (!pole || p.along < pole.along)) pole = p;
          }
          holdPole[leg] = pole;
        }
      }
      // A raise goes away at a limited speed (a hoof that has just been planted comes down instead
      // of dropping). A foreleg of a clean jump is raised at a limited speed too, so that its target
      // does not jump; a leg that touches the falling pole follows its contact at once (it must be
      // at the pole).
      const riseCap = front && !contactLeg ? raiseNow[leg] + TAKEOFF_CLEAR.riseRate * dt : Infinity;
      const raise = (raiseNow[leg] = contactLeg
        ? target
        : Math.max(Math.min(target, riseCap), raiseNow[leg] - CLEARANCE.release * dt));
      // hold of the rendered foreleg behind the pole until it is above the top
      let back = 0;
      const held = front ? holdPole[leg] : null;
      holdPole[leg] = null;
      if (held && state.jump && rendered[leg].valid) {
        holdBack[leg] = holdBackStep(
          holdBack[leg],
          rendered[leg].front,
          held.along,
          state.speed || 0,
          dt,
        );
        back = holdWeight(rendered[leg].low + y, held.top) * holdBack[leg];
      }
      v3.set(legX[leg], -y + L.y + raise, legZ[leg] + L.dz - back).applyMatrix4(inv);
      down.set(0, -1, 0).transformDirection(inv);
      const a = angD(down.z, down.y);
      // The legs at the pole of a knocked jump follow the pose by the contact envelope even while
      // the jump weight of the body is still coming in (a close take-off touches the pole within
      // a few frames); the envelope starts at 0, so nothing pops.
      const Wl =
        contactGroup && CONTACT_LEGS[contactGroup].includes(leg) ? W + (1 - W) * contactState.e : W;
      const Wn = Math.max(W, 1e-4);
      const hz = lerp(v3.z, rigL.H.z + pose[o] / Wn - back, Wl);
      const hy = lerp(v3.y, rigL.H.y + pose[o + 1] / Wn + raise, Wl);
      const fold = CLEARANCE.fold[front ? 'front' : 'hind'];
      const flex =
        (L.flex + fold[0] * raise) * (1 - Wl) + (pose[o + 2] / Wn + fold[0] * raise) * Wl;
      const pastFold =
        (L.past + fold[1] * raise) * (1 - Wl) + (pose[o + 3] / Wn + fold[1] * raise) * Wl;
      const past = rigL.t4 + a * (1 - 0.7 * Wl) + L.sink * 6 * (1 - Wl) - pastFold;
      if (front) {
        const scap = scapulaSlide(hz - rigL.H.z);
        solveFront(rigL, hz, hy, past, flex, scap, rotOut, soft);
        const bones = legBones[leg];
        for (let k = 0; k < 5; k++) bones[k].rotation.x = limitLeg(leg, k, rotOut[k], dt, planted);
      } else {
        const sweep = hindSweep(rigL, hz, hy, past);
        const cannon = rigL.t3 + 0.85 * (sweep - a) + a - flex;
        solveHind(rigL, hz, hy, past, cannon, rotOut, soft);
        const bones = legBones[leg];
        for (let k = 0; k < 4; k++) bones[k].rotation.x = limitLeg(leg, k, rotOut[k], dt, planted);
      }
    }

    if (lie) poseLyingLegs(lie);

    // --- rider ---------------------------------------------------------------------------
    if (rider && withRider) {
      riderCtx.weights = m.weights;
      riderCtx.phi = m.phi;
      riderCtx.lead = m.leadBlend;
      riderCtx.jumpWeight = m.jumpWeight;
      riderCtx.jumpJ = m.jumpJ;
      riderCtx.hopWeight = m.hopWeight;
      riderCtx.stopWeight = m.stopWeight;
      riderCtx.pitch = pitch;
      riderCtx.neck = neck;
      riderCtx.speed = m.speed;
      rider.update(dt, state, riderCtx);
    }

    // --- world matrices, ear anchor, reins -----------------------------------------------
    object.updateMatrixWorld(true);
    if (state.poles && state.poles.length > 0) readRenderedForelegs();
    else rendered[0].valid = rendered[1].valid = false;
    if (withRider) rider?.lateUpdate(dt);
    object.matrixWorld.decompose(tmpA, qObj, tmpB);
    B.head.matrixWorld.decompose(tmpA, qHead, tmpB);
    eX.set(pitch * 0.4, 0, -roll * 0.5);
    qWant.setFromEuler(eX);
    earAnchor.quaternion.copy(qHead.invert().multiply(qObj).multiply(qWant));
    earAnchor.updateMatrixWorld(true);
    updateReins();
    if (lie) groundLying();
    return falls;
  }

  /**
   * The legs of a lying horse: the angles of the frame (lying-pose.js) replace what the leg IK solved, by the
   * weight `fold` of the pair (0: the hooves on the ground as the IK has them, 1: the legs folded by hand).
   */
  function poseLyingLegs(lie) {
    for (let leg = 0; leg < 4; leg++) {
      const front = leg < 2;
      const w = front ? lie.fold.front : lie.fold.hind;
      if (w <= 0) continue;
      const side = leg % 2 === 0 ? 'L' : 'R';
      const a = (front ? lie.front : lie.hind)[side];
      const bones = legBones[leg];
      const mix = (from, to) => from + (to - from) * w;
      if (front) {
        bones[0].rotation.x = mix(bones[0].rotation.x, a.scapula);
        bones[1].rotation.x = mix(bones[1].rotation.x, a.shoulder);
        bones[1].rotation.z = mix(bones[1].rotation.z, a.splay);
        bones[2].rotation.x = mix(bones[2].rotation.x, a.elbow);
        bones[3].rotation.x = mix(bones[3].rotation.x, a.knee);
        bones[4].rotation.x = mix(bones[4].rotation.x, a.fetlock);
      } else {
        bones[0].rotation.x = mix(bones[0].rotation.x, a.hip);
        bones[0].rotation.z = mix(bones[0].rotation.z, a.splay);
        bones[1].rotation.x = mix(bones[1].rotation.x, a.stifle);
        bones[2].rotation.x = mix(bones[2].rotation.x, a.hock);
        bones[3].rotation.x = mix(bones[3].rotation.x, a.fetlock);
      }
    }
  }

  /**
   * The lying body rests on the ground: the object is moved so that the lowest vertex of the body (the hair
   * excepted: it lies on the grass) is at ground level. Only a few vertices are looked at (the extremes of
   * every bone in 26 directions), so this is cheap.
   */
  function groundLying() {
    if (!lieProbes || lieProbes.geometry !== body.geometry) lieProbes = makeLieProbes(body);
    body.skeleton.update();
    let low = Infinity;
    for (const i of lieProbes) {
      body.getVertexPosition(i, lieV).applyMatrix4(body.matrixWorld);
      if (lieV.y < low) low = lieV.y;
    }
    if (low === Infinity) return;
    object.position.y -= low;
    object.updateMatrixWorld(true);
  }

  /** The raised leg of the care motion: the hoof goes up, the joints fold (like the scraping of motion.js). */
  function liftHoof(leg, lift) {
    leg.y += lift.y;
    leg.flex += lift.flex;
    leg.past += lift.past;
  }

  /** Bit → hands (or the neck without a rider): the reins follow the head and the rider. */
  function updateReins() {
    if (!reins || !tackOn || !bridleWanted) return;
    mInvRig.copy(rig.matrixWorld).invert();
    const handTargets = rider ? rider.hands : null;
    for (let s = 0; s < 2; s++) {
      if (handTargets) {
        const bit = tmpA.copy(bitLocal[s]).applyMatrix4(B.head.matrixWorld).applyMatrix4(mInvRig);
        const hand = tmpB.setFromMatrixPosition(handTargets[s].matrixWorld).applyMatrix4(mInvRig);
        reins.setRein(s, bit, hand, 0.06);
      } else {
        drape[s].forEach(({ bone, local }, k) => {
          drapeWorld[k].copy(local).applyMatrix4(B[bone].matrixWorld).applyMatrix4(mInvRig);
        });
        reins.setReinPath(s, drapeWorld);
      }
    }
    reins.commit();
  }

  /** Moves the shine on (full and blend tier) and gives the level to the shader. */
  function stepShineFrame(dt) {
    if (!care || !shine.active) return;
    stepShine(shine, frameDt(dt));
    uniforms.uShine.value = shine.level;
  }

  function update(dtIn, state = {}) {
    if (phase !== 'calm') stepShineFrame(dtIn);
    if (phase === 'calm') {
      footfalls.length = 0;
      footfallCount = 0;
      return footfalls;
    }
    if (phase === 'settle') return settle(dtIn);
    const falls = animate(dtIn, state);
    const m = motion;
    // --- footfalls (dust, sound) ---------------------------------------------------------
    footfalls.length = 0;
    footfallCount = 0;
    const groundY = -(state.y || 0) || 0; // (−0 → 0)
    const strength = STEP_STRENGTH[state.gait] ?? 0.3;
    for (let i = 0; i < falls.length; i++) {
      const leg = falls[i];
      pushFootfall(
        'step',
        leg,
        state.gait,
        strength,
        legX[leg],
        groundY,
        legZ[leg] + m.legs[leg].dz - originOffset,
      );
    }
    pushLanding(0, m.landing.front, 0.12, state.gait, groundY);
    pushLanding(2, m.landing.hind, 0.1, state.gait, groundY);
    if (api.onFootfall) {
      for (let i = 0; i < footfalls.length; i++) {
        if (footfalls[i].kind === 'step') api.onFootfall(state.gait, footfalls[i].leg);
      }
    }
    return footfalls;
  }

  /** Adds an event to `footfalls`; the event objects are reused from frame to frame. */
  function pushFootfall(kind, leg, gait, strength, x, y, z) {
    let e = footfallPool[footfallCount];
    if (!e) e = footfallPool[footfallCount] = {};
    footfallCount++;
    e.kind = kind;
    e.leg = leg;
    e.gait = gait;
    e.strength = strength;
    e.x = x;
    e.y = y;
    e.z = z;
    footfalls.push(e);
  }

  /** Landing of the legs first and first + 1 (strength 0 = nothing). */
  function pushLanding(first, power, reach, gait, groundY) {
    if (power <= 0) return;
    for (let leg = first; leg < first + 2; leg++) {
      pushFootfall(
        'landing',
        leg,
        gait,
        power,
        legX[leg],
        groundY,
        legZ[leg] + reach - originOffset,
      );
    }
  }

  return api;
}
