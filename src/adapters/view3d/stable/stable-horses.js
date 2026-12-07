// The horses of the stable (STA-013a; docs/specs/pferdestall/STA-013a-stall-pferde-kamera.md):
// the map from the roster of the stable view to what the scene shows, and the horses themselves.
//
//   rosterTargets(boxes)        pure: the eight targets { horse | null, boxState, hay, water } of
//                               StableView.boxes (a free or missing box: no horse, clean, empty
//                               manger, little water)
//   createStableHorses({ level, release, bedHeight, makeHorse })
//     .group                    the horses and their shadow spot (one object for the scene)
//     .apply(targets)           creates, changes and removes horses; only what changed is set
//     .horse(box) / .boxes()    the StableHorse of a box (or null) / the occupied boxes
//     .setFocus(box | null), .setLevel(level)   tiers and detail by stable-lod.js
//     .update(dt)               the animation (the other horses at half rate on 'high'), shadow spots
//     .anchors(box)             { mouth, pet } in world space, or nulls for a free box
//     .debug(box)               { saddled, blanketVisible, wet, hoof, dirt, sweat } or null (dirt:
//                               the strongest dirt of a spot on the coat, 0..1)
//     .shadow                   the instanced soft shadow spot 'stable-horse-shadow'
//     .dispose()
//
// A StableHorse wraps a horse of horse/index.js (care look on): it remembers `head`, `eating` and
// `hoof` of setCare, merges the given fields and calls the hook of the horse with the whole state
// (a calm horse gets the quiet state, its remembered values stay). setRoster never sets wetness,
// the raised hoof or the saddle.
import * as THREE from 'three';
import { releaseNow } from '../resilience.js';
import { BOX_COUNT } from '../../../domain/stable/boxes.js';
import { createGeometryCache } from '../horse/geometry-cache.js';
import { bitRingPoint } from '../horse/geometry.js';
import { createHorse } from '../horse/index.js';
import { profileFor, restPoint } from '../horse/profile.js';
import { STABLE_LAYOUT, horsePlace } from './layout.js';
import { SHADOW_TRIANGLES } from './stable-budget.js';
import { horseTier } from './stable-lod.js';

/** The quiet state that the horse is updated with: standing. */
export const HORSE_CARE_IDLE = Object.freeze({
  speed: 0,
  gait: 'halt',
  turnRate: 0,
  y: 0,
  jump: null,
  hop: null,
  refusal: null,
});
/** What the care hook of a calm horse gets: nothing to show. */
export const CALM_CARE = Object.freeze({ head: null, eating: false, hoof: null });

/**
 * The soft shadow spot: an ellipse of 2.6 x 1.0 m for a horse (a pony is smaller by the same factor
 * as its body), its middle 0.85 m behind the forefeet; alpha 0.35 in the middle, 0 at the rim.
 */
export const SHADOW_ELLIPSE = Object.freeze({
  length: 2.6,
  width: 1.0,
  behind: 0.85,
  alpha: 0.35,
  color: 0x2b2118,
  lift: 0.008,
  triangles: SHADOW_TRIANGLES,
});

const SHADOW_CAPACITY = BOX_COUNT;

// --- the roster → the scene -------------------------------------------------------------------

const FREE = Object.freeze({ horse: null, boxState: 'clean', hay: false, water: false });

/** The target of one occupied box. */
function targetOf(view) {
  const open = view.open ?? [];
  const hunger = open.includes('hunger');
  const thirst = open.includes('thirst');
  let head = null;
  if (hunger) head = 'manger';
  else if (thirst) head = 'trough';
  return {
    horse: {
      appearance: { size: view.size, coat: view.coat, marking: view.marking },
      dirt: { ...view.spotDirt },
      sweat: open.includes('sweaty') ? 1 : 0,
      blanket: Boolean(view.blanket),
      care: { head, eating: !hunger },
    },
    boxState: view.boxState,
    hay: !hunger,
    water: !thirst,
  };
}

/** The eight targets of `StableView.boxes`; a box without an entry or without a horse is free. */
export function rosterTargets(boxes) {
  const byBox = new Map();
  for (const entry of boxes ?? []) if (entry?.horse) byBox.set(entry.box, entry.horse);
  return Array.from({ length: BOX_COUNT }, (_, i) => {
    const view = byBox.get(i + 1);
    return view ? targetOf(view) : { ...FREE };
  });
}

// --- the stable horse -------------------------------------------------------------------------

function createStableHorse(raw) {
  const kept = { head: null, eating: false, hoof: null };
  let detail = 'low';
  const pushCare = () => raw.setCare(raw.tier === 'calm' ? { ...CALM_CARE } : { ...kept });
  return {
    get object() {
      return raw.object;
    },
    get bones() {
      return raw.bones;
    },
    get size() {
      return raw.size;
    },
    get tier() {
      return raw.tier;
    },
    get detail() {
      return detail;
    },
    setAppearance: (a) => raw.setAppearance(a),
    /** Detail level first, then the tier (the order that horse/index.js asks for). */
    setLevelAndTier(nextDetail, nextTier) {
      detail = nextDetail;
      raw.setQuality(nextDetail);
      raw.setTier(nextTier);
      pushCare();
    },
    setTier(next) {
      raw.setTier(next);
      pushCare();
    },
    setLook: (look) => raw.setLook(look),
    setBlanket: (on) => raw.setBlanket(on),
    setTack: (t) => raw.setTack(t),
    setCare(care = {}) {
      for (const key of ['head', 'eating', 'hoof'])
        if (care[key] !== undefined) kept[key] = care[key];
      pushCare();
    },
    emote: (kind) => raw.emote(kind),
    careState: () => ({ ...raw.careState(), ...kept }),
    update: (dt) => raw.update(dt, HORSE_CARE_IDLE),
  };
}

// --- the shadow spot --------------------------------------------------------------------------

function shadowGeometry() {
  const { triangles, length, width, alpha, color } = SHADOW_ELLIPSE;
  const rgb = new THREE.Color(color);
  const positions = [0, 0, 0];
  const colors = [rgb.r, rgb.g, rgb.b, alpha];
  for (let i = 0; i < triangles; i += 1) {
    const a = (i / triangles) * Math.PI * 2;
    positions.push((Math.cos(a) * width) / 2, 0, (Math.sin(a) * length) / 2);
    colors.push(rgb.r, rgb.g, rgb.b, 0);
  }
  const index = [];
  for (let i = 0; i < triangles; i += 1) index.push(0, 1 + ((i + 1) % triangles), 1 + i);
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 4));
  geometry.setIndex(index);
  return geometry;
}

// --- anchors ----------------------------------------------------------------------------------

/** The pet spot in the rest space: neck and shoulder on the left side (+x, the aisle side), at the bone neck1. */
export const PET_REST_POINT = Object.freeze([0.26, 1.32, 0.7]);

/** Mouth (middle of the two bit rings, in the frame of the head bone) and pet spot (neck bone). */
function anchorOffsets(size) {
  const profile = profileFor(size);
  const ring = (side) => new THREE.Vector3(...restPoint(profile, bitRingPoint(side).toArray()));
  const mouth = ring(1).add(ring(-1)).multiplyScalar(0.5);
  // the spot of neck and shoulder on the left side of the horse (+x, the side of the aisle)
  const pet = new THREE.Vector3(...restPoint(profile, [...PET_REST_POINT]));
  return { mouth, pet };
}

// --- the horses of the stable -----------------------------------------------------------------

export function createStableHorses({
  level: level0 = 'low',
  release = releaseNow,
  bedHeight = () => 0,
  makeHorse = createHorse,
} = {}) {
  let level = level0;
  let focusBox = null;
  let frame = 0;
  const group = new THREE.Group();
  group.name = 'stable-horses';
  const cache = createGeometryCache({ release, retain: true });
  const horses = new Map(); // box → { stable, last, owed }
  const offsets = new Map(); // size → anchor offsets

  const material = new THREE.MeshBasicMaterial({
    vertexColors: true,
    transparent: true,
    depthWrite: false,
  });
  material.name = 'stable-horse-shadow';
  const shadow = new THREE.InstancedMesh(shadowGeometry(), material, SHADOW_CAPACITY);
  shadow.name = 'stable-horse-shadow';
  shadow.frustumCulled = false;
  shadow.count = 0;
  shadow.visible = false;
  group.add(shadow);

  const place = (box, stable) => {
    const p = horsePlace(box, stable.size);
    stable.object.position.set(p.x, 0, p.z);
    stable.object.rotation.y = p.heading;
  };

  function retier(box, entry) {
    const { tier, detail } = horseTier({ level, box, focusBox });
    const s = entry.stable;
    if (s.detail !== detail || s.tier !== tier) s.setLevelAndTier(detail, tier);
  }

  function create(box, target) {
    const { tier, detail } = horseTier({ level, box, focusBox });
    const raw = makeHorse({
      size: target.appearance.size,
      coat: target.appearance.coat,
      marking: target.appearance.marking,
      quality: detail,
      tier,
      geometryCache: cache,
      cull: true,
      rider: false,
      tack: false,
      care: true,
      castShadow: false,
      seed: 100 + box,
      release,
    });
    const stable = createStableHorse(raw);
    stable.setLevelAndTier(detail, tier);
    place(box, stable);
    group.add(stable.object);
    const entry = { stable, raw, last: null, owed: 0 };
    horses.set(box, entry);
    return entry;
  }

  function remove(box) {
    const entry = horses.get(box);
    if (!entry) return;
    horses.delete(box);
    entry.raw.dispose();
  }

  function sync(box, target) {
    const entry = horses.get(box) ?? create(box, target);
    const prev = entry.last;
    entry.last = target;
    const s = entry.stable;
    const a = target.appearance;
    if (prev && a.size !== prev.appearance.size) {
      s.setAppearance({ size: a.size });
      place(box, s);
    }
    if (!prev || a.coat !== prev.appearance.coat || a.marking !== prev.appearance.marking) {
      s.setAppearance({ coat: a.coat, marking: a.marking });
    }
    const look = {};
    if (!prev || JSON.stringify(prev.dirt) !== JSON.stringify(target.dirt)) look.dirt = target.dirt;
    if (!prev || prev.sweat !== target.sweat) look.sweat = target.sweat;
    if (Object.keys(look).length) s.setLook(look);
    if (!prev || prev.blanket !== target.blanket) s.setBlanket(target.blanket);
    if (!prev || prev.care.head !== target.care.head || prev.care.eating !== target.care.eating) {
      s.setCare(target.care);
    }
  }

  const api = {
    group,
    shadow,
    apply(targets) {
      for (let box = 1; box <= BOX_COUNT; box += 1) {
        const target = targets[box - 1]?.horse ?? null;
        if (target) sync(box, target);
        else remove(box);
      }
      writeShadow();
    },
    horse: (box) => horses.get(box)?.stable ?? null,
    boxes: () => [...horses.keys()].sort((a, b) => a - b),
    setFocus(box) {
      focusBox = Number.isInteger(box) ? box : null;
      for (const [b, entry] of horses) retier(b, entry);
    },
    setLevel(next) {
      level = next;
      for (const [b, entry] of horses) retier(b, entry);
    },
    update(dt) {
      frame += 1;
      const everyFrame = level !== 'high';
      for (const [box, entry] of horses) {
        entry.owed += dt;
        if (everyFrame || box === focusBox || frame % 2 === 0) {
          entry.stable.update(entry.owed);
          entry.owed = 0;
        }
      }
      writeShadow();
    },
    anchors(box) {
      const entry = horses.get(box);
      if (!entry) return { mouth: null, pet: null };
      const { stable } = entry;
      if (!offsets.has(stable.size)) offsets.set(stable.size, anchorOffsets(stable.size));
      const local = offsets.get(stable.size);
      stable.object.updateMatrixWorld(true);
      const bones = stable.bones;
      return {
        mouth: bones.head.localToWorld(local.mouth.clone().sub(bones.head.userData.rest)),
        pet: bones.neck1.localToWorld(local.pet.clone().sub(bones.neck1.userData.rest)),
      };
    },
    debug(box) {
      const entry = horses.get(box);
      if (!entry) return null;
      const state = entry.stable.careState();
      return {
        saddled: state.tack > 0,
        blanketVisible: state.blanketVisible,
        wet: state.wet,
        hoof: state.hoof,
        dirt: Math.max(0, ...Object.values(state.dirt ?? {})),
        sweat: state.sweat,
      };
    },
    dispose() {
      for (const box of [...horses.keys()]) remove(box);
      writeShadow();
      group.removeFromParent();
      release(shadow.geometry);
      release(material);
      release(shadow);
      cache.dispose();
    },
  };

  const matrix = new THREE.Matrix4();
  const position = new THREE.Vector3();
  const quaternion = new THREE.Quaternion();
  const scale = new THREE.Vector3();
  const up = new THREE.Vector3(0, 1, 0);

  /** One spot per horse: under the body, flat on the bedding, following the horse. */
  function writeShadow() {
    let i = 0;
    for (const box of api.boxes()) {
      const { stable } = horses.get(box);
      const s = stable.size === 'pony' ? STABLE_LAYOUT.ponyScale : 1;
      const yaw = stable.object.rotation.y;
      const back = -SHADOW_ELLIPSE.behind * s;
      position.set(
        stable.object.position.x + back * Math.sin(yaw),
        bedHeight(box) + SHADOW_ELLIPSE.lift,
        stable.object.position.z + back * Math.cos(yaw),
      );
      quaternion.setFromAxisAngle(up, yaw);
      scale.set(s, 1, s);
      shadow.setMatrixAt(i, matrix.compose(position, quaternion, scale));
      i += 1;
    }
    shadow.count = i;
    shadow.visible = i > 0;
    shadow.instanceMatrix.needsUpdate = true;
  }

  return api;
}
